/* live.js — ราคาสดจาก Binance ใช้ได้เมื่อเปิดหน้านี้นอก Claude (หน้าใน Claude ต่อเน็ตออกไปเองไม่ได้)
 * 1) เติมแท่งที่ปิดแล้วผ่าน REST จนถึงปัจจุบัน
 * 2) ตามแท่งที่กำลังวิ่งผ่าน WebSocket ถ้าต่อไม่ได้จะถาม REST ทุก 3 วินาทีแทน
 * 3) หลุดหรือเงียบผิดปกติ: ต่อใหม่ แล้วเติมช่วงที่ขาดก่อนเดินต่อ แท่งจึงเรียงติดกันเสมอ
 * แท่งหนึ่งแท่ง = [เวลาเปิด (วินาที), open, high, low, close, volume, ฝั่งซื้อ]
 */
(function () {
'use strict';
const SRC = [
  { id: 'fut', name: 'Binance Futures', rest: 'https://fapi.binance.com/fapi/v1/', max: 1500, ws: 'wss://fstream.binance.com/market/stream?streams=' },
  { id: 'spot', name: 'Binance Spot', rest: 'https://data-api.binance.vision/api/v3/', max: 1000, ws: 'wss://data-stream.binance.vision/stream?streams=' }
];
const LIST = window.List, NAME = { 60: '1m', 300: '5m', 86400: '1d' };
const code = (src, s) => src.id === 'fut' ? LIST[s].code : LIST[s].spot;      // ชื่อของตัวนี้ในแหล่งนั้น ว่าง = แหล่งนั้นไม่มี
const per = (src, s) => src.id === 'fut' ? 1 : LIST[s].mul;                   // สัญญาบางตัวนับทีละ 1,000 เหรียญ ส่วน Spot นับทีละเหรียญ จึงแปลงให้เป็นหน่วยเดียวกัน
const order = () => [...SRC].sort((a, b) => (a.ok === false) - (b.ok === false));      // แหล่งที่เพิ่งต่อไม่ได้ไปอยู่ท้าย
const best = s => SRC.find(x => x.ok && code(x, s)) || null;                  // แหล่งแรกที่ต่อได้แล้วและมีตัวนี้
const soft = t => Object.assign(new Error(t), { soft: true }), fail = (src, e) => { if (!e.soft && e.message !== 'HTTP 400') src.ok = false; };      // soft กับ 400 = ปัญหาเฉพาะตัวนั้น ไม่ใช่ทั้งแหล่ง
let cur = null, gen = 0, ws = null, got = false, beat = 0, tries = 0, again = 0, poll = 0, skew = 0, tape = null, wantTape = false;

const L = window.Live = {
  can: !window.claude && !/(^|\.)(claude|claudeusercontent|anthropic)\.(ai|com)$/.test(location.hostname), state: 'off', src: null, bar: null,
  on: { tick() {}, close() {}, state() {}, big() {} },
  now: () => Math.floor((Date.now() + skew) / 1000), follow, bars, since, grab, quotes, code, best, stop, wake, trades
};
const set = s => { if (L.state !== s) { L.state = s; L.on.state(s); } };

/* ---------- REST ---------- */
async function ask(url, ms) {
  const r = await fetch(url, AbortSignal.timeout ? { signal: AbortSignal.timeout(ms || 9000) } : {}); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
}
// นาฬิกาเครื่องอาจเพี้ยน จึงเทียบกับเซิร์ฟเวอร์ครั้งเดียวต่อแหล่ง และใช้เช็กไปด้วยว่าแหล่งนี้ติดต่อได้
async function clock(src) { if (src.ok) return; const a = Date.now(), { serverTime: t } = await ask(src.rest + 'time', 4000); skew = Math.round(t - (a + Date.now()) / 2); src.ok = true; }
async function klines(src, sym, step, from, to) {
  const jobs = [], out = [], c = code(src, sym), m = per(src, sym); if (!c) throw soft('แหล่งนี้ไม่มีตัวนี้'); for (let a = from; a < to; a += src.max * step) jobs.push(a); let n = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (n < jobs.length) { const k = n++, a = jobs[k], z = Math.min(to, a + src.max * step); out[k] = await ask(`${src.rest}klines?symbol=${c}&interval=${NAME[step]}&startTime=${a * 1000}&endTime=${z * 1000 - 1}&limit=${Math.min(src.max, Math.ceil((z - a) / step) + 1)}`); } }));
  return out.flat().map(x => [x[0] / 1000, x[1] * m, x[2] * m, x[3] * m, x[4] * m, x[5] / m, x[9] / m]);
}
// แยกแท่งที่ปิดแล้วออกจากแท่งที่กำลังวิ่ง (เผื่อ 2 วินาทีให้เซิร์ฟเวอร์ปิดแท่งให้เสร็จ)
function split(rows, step) { const e = rows[rows.length - 1], open = e && e[0] + step + 2 > L.now(); return { done: open ? rows.slice(0, -1) : rows, live: open ? e : null }; }
const edge = step => Math.floor(L.now() / step) * step + step;

// แท่งที่ปิดแล้วตั้งแต่ from จนถึง to (ไม่ใส่ = ตอนนี้) จากแหล่ง id ที่ต่อได้แล้ว
async function bars(sym, step, from, id, to) { const src = SRC.find(x => x.id === id); if (!src || !src.ok) throw new Error('ยังไม่ได้ต่อ'); return split(await klines(src, sym, step, from, to || edge(step)), step).done; }
// แท่งตั้งแต่ from ถึงตอนนี้ รวมแท่งที่ยังไม่ปิดด้วย จากแหล่งแรกที่ใช้ได้
async function since(sym, step, from) {
  let err = new Error('ไม่มีแหล่งราคา');
  for (const src of order()) { if (!code(src, sym)) continue; try { await clock(src); return { src, rows: await klines(src, sym, step, from, edge(step)) }; } catch (e) { err = e; fail(src, e); } }
  throw err;
}
// แท่งล่าสุด count แท่งของตัวที่ไม่มีไฟล์แนบมา จากแหล่งแรกที่ใช้ได้
async function grab(sym, step, count) {
  let err = new Error('ไม่มีแหล่งราคา');
  for (const src of order()) {
    if (!code(src, sym)) continue;
    try { await clock(src); const to = edge(step), { done } = split(await klines(src, sym, step, to - (count + 1) * step, to), step); if (done.length < 60) throw soft('แท่งไม่พอ'); return { src, rows: done }; } catch (e) { err = e; fail(src, e); }
  }
  throw err;
}
// ราคาล่าสุดกับการเปลี่ยนแปลงใน 24 ชั่วโมงของทุกตัวในรายการ: { ตัว: [ราคา, เปลี่ยนไปกี่ส่วน] } · คำขอเดียวได้ครบทุกตัว
async function quotes() {
  let err; for (const src of order()) {
    try {
      await clock(src); const at = {}, out = {}, all = src.rest + 'ticker/24hr'; for (const s in LIST) { const c = code(src, s); if (c) at[c] = s; } let R;
      if (src.id === 'fut') R = await ask(all); else try { R = await ask(`${all}?type=MINI&symbols=${encodeURIComponent(JSON.stringify(Object.keys(at)))}`); } catch (e) { if (e.message !== 'HTTP 400') throw e; R = await ask(all + '?type=MINI'); }      // มีตัวที่เลิกซื้อขายไปแล้ว ขอทั้งหมดแทน
      for (const q of R) { const s = at[q.symbol], p = +q.lastPrice; if (s && p > 0 && +q.openPrice > 0) out[s] = [p * per(src, s), p / q.openPrice - 1]; } return out;
    } catch (e) { err = e; fail(src, e); }
  }
  throw err;
}

/* ---------- เริ่มตาม: have = { src, next } คือแท่งที่หน้าเว็บมีอยู่แล้ว ---------- */
async function follow(sym, step, have, keep) {
  stop(); const me = gen; let err; set('wait');
  for (const src of order()) {
    if (!code(src, sym)) { err = err || soft('แหล่งนี้ไม่มีตัวนี้'); continue; }
    try {
      await clock(src); const to = edge(step), from = to - (keep + 1) * step, join = have.src === src.id && have.next >= from;
      const { done, live } = split(await klines(src, sym, step, join ? have.next : from, to), step); if (me !== gen) return null;
      if (!join && done.length < 60) throw soft('แท่งไม่พอ');
      cur = { src, sym, step, next: done.length ? done[done.length - 1][0] + step : have.next, busy: null }; L.src = src; L.bar = live; tries = 0; connect(false); return { src, rows: done, join };
    } catch (e) { err = e; fail(src, e); if (me !== gen) return null; }
  }
  set('off'); throw err;
}
function stop() { gen++; cur = null; L.bar = null; tape = null; cut(); clearTimeout(again); again = 0; polling(false); }
function cut() { const w = ws; ws = null; if (w) { w.onclose = w.onerror = w.onmessage = null; try { w.close(); } catch (e) { /* ปิดไปแล้ว */ } } }

/* ---------- WebSocket ---------- */
function connect(gap) {
  const me = gen, c = code(cur.src, cur.sym), m = per(cur.src, cur.sym); let w; cut(); clearTimeout(again); again = 0; beat = Date.now(); got = false;
  try { w = ws = new WebSocket(`${cur.src.ws}${c.toLowerCase()}@kline_${NAME[cur.step]}${wantTape ? `/${c.toLowerCase()}@aggTrade` : ''}`); } catch (e) { return retry(); }
  w.onopen = () => { if (me !== gen || w !== ws) return; beat = Date.now(); if (!poll) set('on'); if (gap) sync(); };      // ตลาดเงียบอาจไม่มีข้อความเป็นสิบวินาที ต่อติดก็นับว่าสดแล้ว
  w.onmessage = e => {
    if (me !== gen || w !== ws) return; let d; try { d = JSON.parse(e.data); } catch (x) { return; } d = d.data || d; if (!d.e || (d.s && d.s !== c)) return; beat = Date.now();
    if (!got) { got = true; tries = 0; polling(false); set('on'); }
    if (d.e === 'kline') { const k = d.k; if (k.i === NAME[cur.step]) take([k.t / 1000, k.o * m, k.h * m, k.l * m, k.c * m, k.v / m, k.V / m], k.x); } else if (d.e === 'aggTrade') print(d, m);
  };
  w.onclose = w.onerror = () => { if (me === gen && w === ws) retry(); };
}
function retry() {
  cut(); tries++; if (L.state !== 'poll') set('lost'); if (tries >= 3) polling(true); clearTimeout(again); again = setTimeout(() => connect(true), Math.min(30, Math.pow(2, tries - 1)) * 1000);
}
function take(r, done) {
  const n = cur.next; if (r[0] < n) return; if (r[0] > n) { L.bar = r; L.on.tick(); return sync(); }                  // ขาดบางแท่ง ไปเติมก่อน
  if (!done) { L.bar = r; return L.on.tick(); }
  cur.next = n + cur.step; L.bar = [cur.next, r[4], r[4], r[4], r[4], 0, 0]; L.on.close([r]);
}
// เติมแท่งที่ขาดจาก REST ใช้ทั้งตอนต่อใหม่ ตอนตื่นจากพักหน้าจอ และตอนที่ WebSocket ใช้ไม่ได้
function sync() {
  const c = cur, me = gen, old = L.bar; if (!c) return Promise.resolve(); if (c.busy) return c.busy;
  return (c.busy = (async () => {
    try {
      const rows = await klines(c.src, c.sym, c.step, c.next, edge(c.step)), { done, live } = split(rows, c.step); if (me !== gen || c !== cur) return;
      const add = done.filter(r => r[0] >= c.next); if (live) L.bar = live; if (add.length) { c.next = add[add.length - 1][0] + c.step; if (!live || live[0] < c.next) { const p = add[add.length - 1][4]; L.bar = [c.next, p, p, p, p, 0, 0]; } L.on.close(add); }
      if (poll) set('poll'); if (L.bar) L.on.tick(); return !!old && rows.some(r => r[0] === old[0] ? r[5] > old[5] : r[0] > old[0] && r[5] > 0);       // จริง = มีซื้อขายที่เรายังไม่เห็น
    } catch (e) { if (me === gen && poll) set('lost'); } finally { c.busy = null; }
  })());
}
function polling(on) { if (on && !poll) { poll = setInterval(sync, 3000); sync(); } else if (!on && poll) { clearInterval(poll); poll = 0; } }
// เงียบเกิน 20 วินาที หรือเลยเวลาปิดแท่งแล้วยังไม่มีข่าว: ถาม REST ว่าตลาดเงียบจริงหรือสายตาย
setInterval(async () => {
  if (!cur || L.state !== 'on') return; const quiet = Date.now() - beat, late = L.now() > cur.next + cur.step + 3; if (quiet < (late ? 3000 : 20000)) return;
  const me = gen, w = ws; beat = Date.now() - 5000; if (!await sync()) return;
  await new Promise(r => setTimeout(r, 3000)); if (me !== gen || w !== ws || Date.now() - beat < 7500) return;            // มีซื้อขายจริง แต่สายไม่ส่งมาแม้รออีกสามวินาที
  if (got) { tries = 0; set('lost'); connect(true); } else retry();                                                      // สายที่ไม่เคยส่งอะไรเลย นับเป็นต่อไม่ติด ครบสามครั้งจะเปลี่ยนไปถามทุก 3 วินาที
}, 5000);
function wake() { if (cur && !document.hidden && (L.state !== 'on' || Date.now() - beat > 8000)) { tries = 0; sync(); connect(true); } }
document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', wake);

/* ---------- ไม้ใหญ่: รวมออเดอร์ฝั่งเดียวกันที่ห่างกันไม่เกิน 1 วินาที ---------- */
function trades(on) { if (on === wantTape) return; wantTape = on; tape = null; if (cur) connect(true); }
function print(d, m) {
  const s = d.m ? -1 : 1, q = d.q / m, p = d.p * m; if (tape && tape.s === s && d.T - tape.end <= 1000) { tape.q += q; tape.pq += p * q; tape.end = d.T; } else tape = { s, q, pq: p * q, t: d.T / 1000, end: d.T, out: null };
  if (tape.q < LIST[cur.sym].min) return; const first = !tape.out, o = tape.out || (tape.out = { t: tape.t, s, p: 0, q: 0 }); o.p = tape.pq / tape.q; o.q = Math.round(tape.q); L.on.big(cur.sym, o, first);
}
})();
