/* app.js — แกนของหน้า: โหลดราคา, ตามราคาสด, ย้อนเวลา, สั่ง AI วาด, การ์ดสรุป และปุ่มทั้งหมด
 * แผงรายละเอียดอยู่ใน panel.js · ทุกอย่างอิงเวลา S.time ("ตอนนี้" ของกราฟ) และเห็นเฉพาะแท่งที่ปิดแล้ว ณ เวลานั้น
 */
(function () {
'use strict';
const E = window.Engine, { COL, clamp, MON } = window.UI, { critter, TEAM, Build, Panel, Live, News } = window;
const $ = id => document.getElementById(id), sleep = ms => new Promise(r => setTimeout(r, ms));

const CLIP = Date.UTC(2026, 11, 24, 18, 40) / 1000;            // 25 ธ.ค. 01:40 น. จังหวะเดียวกับในคลิปต้นทาง
const SYM = {
  xau: { tab: 'ทอง', name: 'ทองคำ', sub: 'ทองคำ / ดอลลาร์สหรัฐ', code: 'XAUUSDT', dec: 2, tz: 7, spread: 0.3, size: 100, unit: 'ออนซ์', big: 'ออนซ์', rest: true, day0: Date.UTC(2021, 6, 5) / 1000 },      // rest = ตลาดหลักมีวันหยุด · day0 = วันแรกที่ขอจาก Spot (ก่อนกลางปี 2021 ราคา PAXG เคยห่างจากทองหลายเปอร์เซ็นต์)
  btc: { tab: 'BTC', name: 'บิตคอยน์', sub: 'บิตคอยน์ / ดอลลาร์สหรัฐ', code: 'BTCUSDT', dec: 1, tz: 7, spread: 5, size: 1, unit: 'BTC', big: 'BTC', day0: Date.UTC(2020, 0, 6) / 1000 }
};
const TF = { 60: ['1m', '1 นาที'], 300: ['5m', '5 นาที'], 900: ['15m', '15 นาที'], 1800: ['30m', '30 นาที'], 3600: ['1h', '1 ชั่วโมง'], 14400: ['4h', '4 ชั่วโมง'], 86400: ['1D', '1 วัน'], 604800: ['1W', '1 สัปดาห์'] }, DAY = 86400, WEEK = 604800;
const SPEED = [1, 3, 10];

const S = { sym: 'xau', tf: 300, time: CLIP, live: false, ind: { rsi: true, news: true }, spread: { xau: 0.3, btc: 5 }, off: {}, lot: { bal: '1000', risk: '1' }, view: 'plan', open: false, wide: false, bar: false, speed: 1, bell: false, cut: 'utc' };
const DB = {};                                                 // DB[สินทรัพย์] = { base แท่ง 5 นาที, one แท่ง 1 นาที, day แท่งวัน, big, year }
let G = null;                                                  // ชุดที่แสดงอยู่: { D, K, end }
let A = null;                                                  // ผลงาน AI ที่อยู่บนกราฟ: { kind: 'ai' | 'wave' | 'fork' | 'twin', … }
let V = null, timer = 0, job = 0, chart, show;

/* ---------- ตัวช่วยแสดงผล ---------- */
const sym = () => SYM[S.sym];
const px = (p, comma) => p.toLocaleString('en-US', { minimumFractionDigits: sym().dec, maximumFractionDigits: sym().dec, useGrouping: comma !== false });
const tx = p => px(p, false);
const when = (ts, day, tz, bare) => {                                // บอกปีด้วยเมื่อไม่ใช่ปีเดียวกับแท่งล่าสุด
  const d = new Date((ts + (tz == null ? sym().tz : tz) * 3600) * 1000), q = n => String(n).padStart(2, '0'), b = (DB[S.sym] || {}).base, y = d.getUTCFullYear(), now = new Date((b ? fin(b) : Live.now()) * 1000).getUTCFullYear();
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}` + (y === now || bare ? '' : ' ' + y) + (day ? '' : ` ${q(d.getUTCHours())}:${q(d.getUTCMinutes())}`);
};
const barAt = t => S.tf >= DAY ? when(t, 1) : when(t);           // ชื่อของแท่งที่เริ่มเวลา t: แท่งวันกับแท่งสัปดาห์บอกแค่วันที่
const el = (t, a, ...k) => {
  const e = document.createElement(t);
  for (const x in a || {}) { const v = a[x]; if (v == null) continue; if (x.startsWith('aria-')) { e.setAttribute(x, String(v)); continue; } if (v === false) continue; if (x === 'class') e.className = v; else if (x.startsWith('on')) e.addEventListener(x.slice(2), v); else e.setAttribute(x, v === true ? '' : v); }
  e.append(...k.flat(9).filter(c => c != null && c !== false)); return e;
};
const face = (id, s) => { const c = el('canvas', { width: s * 3, height: s * 3, 'aria-hidden': 'true' }), g = c.getContext('2d'); g.scale(3, 3); critter(g, id, s * 0.53, s * 0.52, s * 0.62, 999, 1); return c; };
let toastT = 0; const toast = (s, go) => {                        // go = มีปุ่มให้กดไปดูต่อ จึงค้างไว้นานกว่า
  const t = $('toast'), hide = () => { t.hidden = true; }; t.replaceChildren(el('span', {}, s), go ? el('button', { onclick: () => { hide(); go(); } }, 'เปิดดู') : ''); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(hide, go ? 12000 : 3400);
};
const save = () => { try { const { sym: a, tf, ind, spread, lot, off, wide, cut } = S; localStorage.setItem('songgraph', JSON.stringify({ v: 3, sym: SYM[a].file ? 'xau' : a, tf: SYM[a].file ? 300 : tf, ind, spread, lot, off, wide, cut })); } catch (e) { /* ไม่มีที่เก็บก็ใช้งานได้ */ } };

/* ---------- ข้อมูลราคา ---------- */
async function get(url, say) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body) return r.text();
  const rd = r.body.getReader(), dec = new TextDecoder(); let s = '', n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) return s + dec.decode(); n += value.length; s += dec.decode(value, { stream: true }); if (say) say(n); }
}
// ไฟล์ของหน้านี้: บรรทัดแรกบอกเวลาเริ่มกับขนาดแท่ง ไม่มีช่วงที่ขาด จึงไม่ต้องเก็บคอลัมน์เวลา
function parse(s) {
  const L = s.split('\n'), m = /start=(\d+) step=(\d+)/.exec(L[0]), step = +m[2]; while (!L[L.length - 1]) L.pop();
  const n = L.length - 2, C = [0, 1, 2, 3, 4, 5, 6].map(() => new Float64Array(n));
  for (let i = 0; i < n; i++) { const a = L[i + 2].split(','); C[0][i] = +m[1] + i * step; for (let k = 0; k < 6; k++) C[k + 1][i] = +a[k]; }
  return { D: E.series(...C), step };
}
// แท่งวันที่ใช้บอกทิศ 28 วัน: ต้องมาจากแหล่งเดียวกับแท่งเล็กและเวลาต่อกัน ไม่มีก็คืน null ไม่เดา · ไฟล์ของผู้ใช้รวมแท่งวันจากไฟล์นั้นเอง
const daily = b => b.of ? joined(b.of) ? DB[b.of].day.D : null : b.step > DAY ? null : b.step === DAY ? b.D : b.dd || (b.dd = E.resample(b.D, DAY));
const ready = (b, D) => { const K = E.prepare(D); K.day = () => daily(b); return K; };
const prep = b => { b.K = ready(b, b.D); b.tf = {}; b.an = null; return b; };
const forget = d => { for (const b of [d.base, d.one, d.day]) if (b) { b.st = b.an = null; for (const k in b.tf) b.tf[k].an = null; } };      // แท่งวันเพิ่งมาหรือเปลี่ยน ผลที่คิดไว้ก่อนหน้าต้องคิดใหม่
const COLS = ['t', 'o', 'h', 'l', 'c', 'v', 'b'], fin = b => b.D.t[b.D.n - 1] + b.step, part = (D, i, j) => E.series(...COLS.map(k => D[k].slice(i, j))), rowsOf = D => D.t.map((t, i) => COLS.map(k => D[k][i]));      // fin = เวลาที่แท่งสุดท้ายปิด
const move = (b, k) => { if (k) for (const f of ['o', 'h', 'l', 'c']) { const a = b.D[f]; for (let i = 0; i < a.length; i++) a[i] += k; } return b; };      // ขยับราคาทั้งชุดให้ตรงโบรก
const kb = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.round(n / 1e3) + ' KB';
async function need(what, say, s) {                            // โหลดเฉพาะตอนที่ต้องใช้
  s = s || S.sym; const d = DB[s] || (DB[s] = {}), f = 'data/' + s, fit = b => { b.src = 'fut'; b.of = s; return prep(move(b, S.off[s])); };
  if (what === 'base' && !d.base) { d.base = fit(parse(await get(f + '-5m.csv', say))); d.first = d.base.D.t[0]; }
  if (what === 'one' && !d.one) d.one = fit(parse(await get(f + '-1m.csv', say)));
  if (what === 'big' && !d.big) d.big = Live.src && Live.src.id === 'spot' ? [] : (await get(f + '-big.csv', say)).trim().split('\n').slice(1).map(l => { const [t, p, q, s_] = l.split(',').map(Number); return { t, p: p + (S.off[s] || 0), q, s: s_ }; });
  return d;
}
// เติมแท่งใหญ่ y ที่ปิดครบแล้วจากแท่งเล็ก b ที่ต่อเวลากันพอดี (ผลเท่ากับแท่งทางการ) · false = เวลาไม่ต่อกัน ต้องไปขอมา
function roll(y, b) {
  if (!y || !b || y.src !== b.src || b.D.t[0] > fin(y)) return false; const a = fin(y), z = E.slot(fin(b), y.step);
  if (z > a) push(y, rowsOf(E.resample(part(b.D, E.from(b.D, a), E.from(b.D, z)), y.step))); return true;
}
/* แท่งวัน: ไฟล์ของหน้านี้ (Spot ขอทั้งชุดจาก Binance) แล้วเติมวันที่ปิดไปหลังจากนั้น แหล่งเดียวกับแท่ง 5 นาทีเสมอ
 * ตามแท่ง 1 นาทีอยู่ ชุด 5 นาทีจะค้าง จึงเติมให้ทันก่อน */
async function days(s, say) {
  const d = DB[s]; if (s === 'csv') return; while (d.wait) await d.wait.catch(() => {}); if (fresh(s)) return;
  const live = line && line.sym === s;
  d.wait = (async () => {
    if (live && line.b === d.one && !roll(d.base, d.one)) await refill(s, () => true);
    if (!d.day || d.day.src !== d.base.src) {
      const t = d.base.src, b = t === 'spot' ? { D: E.series(...COLS.map(() => new Float64Array(0))), step: DAY } : move(parse(await get(`data/${s}-1d.csv`, say)), off(s, t));
      if (t === 'spot') { const r = await Live.bars(s, DAY, SYM[s].day0); push(b, r.map(x => shift(x, s, t))); } b.src = t; b.of = s; d.day = prep(b);
    }
    if (!roll(d.day, d.base)) { const r = await Live.bars(s, DAY, fin(d.day)); push(d.day, r.map(x => shift(x, s, d.day.src))); }
  })();
  try { await d.wait; } finally { d.wait = null; forget(d); }
}
async function refill(s, ok) {                                  // แท่ง 5 นาทีของ s ที่ปิดไปแล้วจนถึงตอนนี้ จากแหล่งที่ใช้อยู่ · ขาดเกิน 60 วันหรือคนละแหล่ง = เอาชุดใหม่ทั้งชุด
  const d = DB[s], b = d.base, t = Live.src && Live.src.id; if (b.src === t && Live.now() < fin(b) + 302) return;      // แท่งถัดไปยังไม่ปิด
  const lo = E.slot(Live.now(), 300) - KEEP[300] * 300, a = b.src === t ? Math.max(fin(b), lo) : lo, r = await Live.bars(s, 300, a); if (!ok() || Live.src.id !== t) return;
  const join = b.src === t && fin(b) >= a, rows = r.filter(x => !join || x[0] >= fin(b)).map(x => shift(x, s, t)); if (!join && rows.length < 60) throw new Error('แท่งไม่พอ'); if (b.src !== t && d.big) d.big = []; if (rows.length || !join) push(b, rows, !join); b.src = t;
}
const fresh = s => { const { base: b, one, day } = DB[s]; return (!(line && line.b === one && one) || roll(b, one)) && roll(day, b); };
const hist = async (s, say, tf) => {                               // กราฟวัน/สัปดาห์ต้องมีแท่งวันก่อน ส่วนกรอบเล็กใช้บอกทิศ 28 วัน จึงรอให้ไม่เกิน 3 วินาที มาช้ากว่านั้นค่อยเติม
  if (s === 'csv') return; const p = days(s, say); let late = false;
  if ((tf || S.tf) < DAY) { await Promise.race([p.then(() => { if (late) caught(s); }, () => {}), sleep(3000)]); late = true; return; }
  try { await p; } catch (e) { toast('โหลดแท่งวันย้อนหลังไม่ครบ แสดงเท่าที่มี'); }
};
function caught(s) {                                             // แท่งวันมาถึงหลังวิเคราะห์ไปแล้ว
  if (S.sym !== s) return; const X = A && A.kind === 'ai' && A.time && timeline(); if (X && X.span.length > A.time.span.length) { A.time.span = X.span; A.text = Panel.team(A); chart.redraw(); }      // กราฟ 1 นาที: เพิ่งมีแท่งพอจะบอกแนวของสัปดาห์ก่อน
  if (X && A.end === G.end && A.r.plans.some(p => p.now && !p.wind)) ai({ quick: true, stay: true, side: A.side });      // แผนตามแรงเพิ่งรู้ทิศ 28 วัน อาจกลายเป็นสวนทิศ
  else if (S.view === 'plan' && !(show.busy && A && !A.ready) && !$('view').contains(document.activeElement)) view();      // เติมสถิติของเส้นวันก่อนทันที
}
// ชุดแท่งของสินทรัพย์ s กรอบเวลา tf (ไม่ใส่ = กราฟที่เปิดอยู่)
const small = (s = S.sym, tf = S.tf) => tf === 60 && DB[s].one ? DB[s].one : DB[s].base;                    // แท่งเล็กสุดที่ใช้อยู่
const joined = (s = S.sym) => { const { day: y, base: b } = DB[s]; return !!y && y.src === b.src && b.D.t[0] <= fin(y); };      // แท่งวันกับแท่ง 5 นาทีมาจากแหล่งเดียวกันและเวลาต่อกัน
const base = (s = S.sym, tf = S.tf) => tf >= DAY && joined(s) ? DB[s].day : small(s, tf), tied = () => !!line && line.sym === S.sym && line.b === small();
const steps = s => { if ((s || S.sym) !== 'csv') return [60, 300, 900, 3600, 14400, DAY, WEEK]; const { D, step } = DB.csv.base; return [step, ...[60, 300, 900, 3600, 14400, DAY, WEEK].filter(x => x > step && x % step === 0 && (x < DAY || D.t[D.n - 1] - D.t[0] > 25 * x))]; };
const tfName = (s, long) => (TF[s] || [s % 3600 ? s / 60 + 'm' : s / 3600 + 'h', s % 3600 ? s / 60 + ' นาที' : s / 3600 + ' ชั่วโมง'])[long ? 1 : 0];
function closed(D, step, time) { let a = 0, b = D.n - 1; while (a < b) { const m = (a + b + 1) >> 1; if (D.t[m] + step <= time) a = m; else b = m - 1; } return a; }
function range(s = S.sym, tf = S.tf) {                         // ช่วงที่ย้อนเวลาได้ · กราฟวันกับสัปดาห์มีตำแหน่ง "ตอนนี้" ต่อท้ายอีกหนึ่ง เมื่อวันนี้ยังไม่ปิด
  const b = base(s, tf), k = small(s, tf), { D, step } = b, z = fin(k), n = D.n - 1, more = b !== k && z > D.t[n] + step ? 1 : 0, lo = Math.min(n, Math.max(Math.min(400, D.n >> 1), Math.floor(D.n * 0.12), tf === WEEK && step === DAY ? 210 : 0));
  return { lo, hi: n + more, at: i => i > n ? z : D.t[i] + step, of: t => more && t >= z ? n + 1 : closed(D, step, t) };
}

// ชุดเต็มของกรอบเวลา tf คำนวณครั้งเดียว ใช้ได้กับทุกเวลาเพราะเครื่องวิเคราะห์ไม่มองไปข้างหน้า
function full(b, tf) {
  if (tf === b.step) return b;
  if (!b.tf[tf]) { let D = E.resample(b.D, tf); if (D.t[0] < b.D.t[0] && D.n > 50) D = part(D, 1, D.n); b.tf[tf] = { D, K: ready(b, D) }; }      // ข้อมูลเริ่มกลางแท่ง: แท่งแรกไม่ครบ ไม่เอา
  return b.tf[tf];
}
// end = แท่งที่ปิดแล้วล่าสุด AI ใช้ถึงแค่นี้ทุกกรอบเวลา ส่วนแท่งที่ยังไม่ปิดอยู่ใน chart.now
function build() { const X = full(base(), S.tf); G = { D: X.D, K: X.K, end: closed(X.D, S.tf, S.time) }; }
// สถิติย้อนหลังของกรอบเวลานี้ (คำนวณครั้งเดียว) ไม่รวมแท่งสุดท้ายที่ยังไม่ครบ
function study() {
  const b = base(); b.st = b.st || {};
  if (!b.st[S.tf]) { const { D, K } = full(b, S.tf), n = closed(D, S.tf, fin(b)) + 1, k = n < D.n ? Object.assign({}, K, { D: Object.assign({}, D, { n }) }) : K; b.st[S.tf] = Object.assign(E.study(k), { K }); }
  return (DB[S.sym].year || {})[S.tf] || b.st[S.tf];
}
const short = () => { const b = base(); return b.st && b.st[S.tf]; };
async function year(say) {                                     // ทั้งปี: โหลดไฟล์เก่าเพิ่ม แล้วคำนวณใน Worker
  const s = S.sym, tf = S.tf, d = DB[s]; d.year = d.year || {}; await days(s).catch(() => {});
  if (!d.all) {
    const old = move(parse(await get(`data/${s}-5m-old.csv`, n => say('โหลดแล้ว ' + kb(n)))), S.off[s]).D, D = d.base.D, join = k => { const r = new Float64Array(old.n + D.n); r.set(old[k]); r.set(D[k], old.n); return r; };
    d.all = E.series(...COLS.map(join));
  }
  say('กำลังทดสอบทีละแท่ง');
  d.year[tf] = await new Promise(ok => {
    const day = joined(s) ? d.day.D : null, local = () => setTimeout(() => { const K = E.prepare(tf === 300 ? d.all : E.resample(d.all, tf)), Y = day || E.resample(d.all, DAY); K.day = () => Y; ok(E.study(K)); }, 30);
    try {
      const w = new Worker('worker.js?v=80324658'); w.onerror = () => { w.terminate(); local(); };
      w.onmessage = e => { if (e.data.done) { w.terminate(); ok(e.data.done); } else say(`ทดสอบไปแล้ว ${Math.round(e.data.p * 100)}%`); };
      w.postMessage({ id: 1, D: d.all, sec: tf, step: 300, day });
    } catch (e) { local(); }
  });
}

/* ---------- ราคาสด (เฉพาะเมื่อเปิดนอก Claude) ----------
 * แท่งที่ปิดแล้วต่อท้าย base/one แล้ววิเคราะห์ได้ตามปกติ ส่วนแท่งที่กำลังวิ่งอยู่ใน Live.bar วาดทับและใช้ตามผลแผนเท่านั้น
 */
const KEEP = { 60: 7200, 300: 17280 };                         // จำนวนแท่งที่ควรมี: 1m = 5 วัน, 5m = 60 วัน
const STATE = { wait: 'กำลังต่อ', on: 'สด', poll: 'สด', lost: 'ต่อใหม่' };
let line = null, fat = null, alarm = null, seen = 0;           // line = ชุดที่กำลังตาม { sym, step, b, src }
// ส่วนต่างจากโบรกเก็บแยกตามแหล่งราคา เพราะ PAXG กับ XAUUSDT ห่างกันได้หลายสิบดอลลาร์
const tag = (s, src) => src === 'spot' ? s + '@' : s, off = (s, src) => S.off[tag(s, src)] || 0;
const baseStep = tf => tf === 60 ? 60 : 300, shift = (r, s, src) => { const k = off(s, src || line.src.id); return k ? [r[0], r[1] + k, r[2] + k, r[3] + k, r[4] + k, r[5], r[6]] : r; };
function push(b, rows, fresh) {
  const n = fresh ? 0 : b.D.n; if (fresh) b.st = null;
  b.D = E.series(...COLS.map((f, j) => { const a = new Float64Array(n + rows.length); if (n) a.set(b.D[f]); rows.forEach((r, i) => { a[n + i] = r[j]; }); return a; })); prep(b);
}
function hang() { Live.stop(); line = null; S.live = false; }
let want = null; const goal = () => want || S;                 // want = สินทรัพย์กับกรอบเวลาที่กำลังเปลี่ยนไป ระหว่างนั้นกราฟเดิมยังอยู่ครบ
const claim = () => { want = null; $('load').hidden = true; return ++job; };      // งานใหม่แทนงานที่ค้างอยู่
async function connect(s, tf) {                                // เติมแท่งที่ขาดจนถึงตอนนี้ แล้วตามต่อ
  const step = baseStep(tf); if (!Live.can || s === 'csv') return false; if (line && line.sym === s && line.step === step) return true;
  const b = step === 60 ? DB[s].one : DB[s].base, r = await Live.follow(s, step, { src: b.src, next: fin(b) }, KEEP[step]); if (!r) return false;
  const add = r.join ? r.rows.filter(x => x[0] >= fin(b)) : r.rows; if (add.length) push(b, add.map(x => shift(x, s, r.src.id)), !r.join); if (b.src !== r.src.id && DB[s].big) DB[s].big = []; b.src = r.src.id; line = { sym: s, step, b, src: r.src }; return true;
}
async function goLive() {                                      // ไปแท่งล่าสุด ถ้ายังไม่ได้ต่อราคาสดจะต่อให้
  stop(); if (!Live.can || S.sym === 'csv') return goto(Infinity, { ms: 400 });
  const me = claim(); let bad = false; try { const p = connect(S.sym, S.tf); card(); await p; } catch (e) { bad = true; }
  if (me === job && S.tf >= DAY) await hist(S.sym); if (me !== job) return; if (bad) toast('ต่อราคาสดไม่ได้ ดูราคาย้อนหลังไปก่อน'); goto(Infinity, { ms: 400 }); view(); if (S.tf < DAY) await hist(S.sym);
}
function tip(s = S.sym, tf = S.tf, T = S.time, end = G.end) {    // แท่งที่ยังไม่ปิด ณ เวลา T: รวมจากแท่งเล็กที่ปิดแล้ว บวกราคาสดถ้ากำลังตามอยู่
  const own = line && line.sym === s, run = S.live && own && Live.bar ? shift(Live.bar, s) : null, one = own && line.b === DB[s].one ? line.b : null, src = [...new Set([base(s, tf), small(s, tf), one])].filter(Boolean); let t = E.slot(T, tf), at = t, q = null;
  const put = (o, h, l, c) => { if (q) { q.h = Math.max(q.h, h); q.l = Math.min(q.l, l); q.c = c; } else q = { i: end + 1, t, o, h, l, c }; };
  for (const { D, step } of src) { if (D.t[0] > at) continue; for (let i = E.from(D, at); i < D.n && D.t[i] + step <= T; i++) { put(D.o[i], D.h[i], D.l[i], D.c[i]); at = D.t[i] + step; } }
  if (run && run[0] >= at) { const n = E.slot(run[0], tf); if (n > t) { t = n; q = null; } put(run[1], run[2], run[3], run[4]); }
  return q;
}
const left = () => { const now = Live.now(), k = E.slot(now, S.tf) + S.tf - now, q = n => String(n).padStart(2, '0'), h = Math.floor(k / 3600); return h > 99 ? `${Math.floor(h / 24)}d ${h % 24}h` : (h ? h + ':' : '') + q(Math.floor(k / 60) % 60) + ':' + q(k % 60); };
function price() {                                             // ราคาตัวใหญ่ด้านบน กับเปลี่ยนแปลงใน 24 ชั่วโมง
  const c = chart.now ? chart.now.c : G.D.c[G.end], t0 = (S.live ? Live.now() : S.time) - DAY, b = small().D.t[0] < t0 ? small() : base(), k = c / b.D.c[closed(b.D, b.step, t0)] - 1, [p, z] = $('price').children;
  p.textContent = px(c); p.className = !S.live || !seen ? '' : c > seen ? 'up' : c < seen ? 'down' : p.className; seen = c;
  z.textContent = `${k < 0 ? '−' : '+'}${Math.abs(k * 100).toFixed(2)}%`; z.className = k < 0 ? 'down' : 'up'; const t = S.live ? `${px(c)} ${sym().tab} · ส่องกราฟ AI` : 'ส่องกราฟ AI'; if (document.title !== t) document.title = t;
}
function pulse() {                                             // ปุ่มเวลา: "สด" หรือเวลาที่กำลังดูอยู่
  const b = $('when'), s = S.live || Live.state === 'wait' ? Live.state : '', y = when(S.time, 1), t = STATE[s] || (S.tf >= DAY && /\d{4}$/.test(y) ? y : when(S.time, 0, null, 1)); b.dataset.s = STATE[s] ? s : ''; b.lastElementChild.textContent = t;
  b.setAttribute('aria-label', STATE[s] ? `ราคา${t} แตะเพื่อย้อนเวลา` : `ย้อนเวลา ตอนนี้ดูอยู่ที่ ${t}`); document.body.classList.toggle('live', Live.can && S.sym !== 'csv');
}
const BELL = { in: 'ถึงจุดเข้าแล้ว', tp1: 'ถึง TP1 แล้ว', tp2: 'ถึง TP2 จบแผน', sl: 'โดน SL จบแผน', ran: 'วิ่งไปเป้าโดยไม่ย่อมาให้เข้า', miss: `ครบ ${E.WAIT} แท่งแล้วไม่ได้เข้า ยกเลิกแผน` }, OVER = ['tp2', 'sl', 'ran', 'miss'];
function watch() {                                             // แผนเปลี่ยนขั้นระหว่างดูสด: บอกครั้งเดียวต่อขั้น
  const t = track(); show.fade = t && (t.st === 'miss' || t.st === 'ran') ? 'plan' : null;                     // แผนที่ยกเลิกแล้วจางลง
  if (!t || !S.live) return; if (t.st === 'tp1' && !A.hit) A.hit = t.t1; if (OVER.includes(t.st)) A.done = t;       // จบแล้วคือจบ ไม่เปลี่ยนผลย้อนหลัง
  if (A.st && A.st !== t.st && BELL[t.st] && !(A.plan.now && t.st === 'in')) { const s = `${sym().name} ${t.st === 'sl' && t.t1 ? 'ถึง TP1 แล้วกลับมาโดน SL' : BELL[t.st]}`; toast(s); ring(s); } A.st = t.st;
}
// ดูสดอยู่แล้วยังไม่มีแผน หรือแผนเดิมจบไปแล้ว: แท่งปิดทีไรคิดใหม่เงียบๆ เจอแผนใหม่ค่อยบอก ไม่วาดทับกราฟที่กำลังดูอยู่
function seek() {
  if (!S.live || !A || A.kind !== 'ai' || !A.ready || A.plan && !A.done) return; const p = E.analyze(G.K, G.end).plan, was = A.next; A.next = p;
  if (p && !(was && was.s === p.s)) { const s = `${sym().name} มีแผนใหม่ ${p.s > 0 ? 'LONG' : 'SHORT'}`; toast(s); ring(s); }
  if (!p !== !was && shown() && S.view === 'plan' && !$('view').contains(document.activeElement)) view();
}
function ring(s) {
  if (!S.bell || !alarm) return; const c = alarm, t0 = c.currentTime;
  [880, 1175, 1568].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = t0 + i * 0.16; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.36); });
  try { if (document.hidden && window.Notification && Notification.permission === 'granted') new Notification(s, { tag: 'songgraph' }); } catch (e) { /* บางเครื่องไม่รองรับ */ }
}
function bell(on) {                                            // ต้องเริ่มจากการกดปุ่ม เบราว์เซอร์จึงยอมให้มีเสียง
  S.bell = on; if (!on) return; try { alarm = alarm || new (window.AudioContext || window.webkitAudioContext)(); alarm.resume(); } catch (e) { S.bell = false; return toast('เครื่องนี้เล่นเสียงเตือนไม่ได้'); }
  ring(''); try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* ไม่มีก็ใช้เสียงอย่างเดียว */ }
}
function match(v) {                                            // v = ราคาที่เห็นในโบรกตอนนี้, null = เลิกปรับ
  const s = S.sym, src = base().src, was = off(s, src), raw = line && line.sym === s && Live.bar && Live.bar[4]; let k = 0;
  if (v != null) { if (!raw) return 'ราคายังไม่สด ลองใหม่เมื่อด้านบนขึ้นว่า สด'; if (!(Math.abs(v / raw - 1) < 0.02)) return `ไกลจากราคาตลาด (${tx(raw)}) เกินไป ตรวจตัวเลขอีกครั้ง`; k = +(v - raw).toFixed(sym().dec); }
  S.off[tag(s, src)] = k; const d = DB[s], kind = A && A.kind; for (const b of [d.base, d.one, d.day]) if (b && b.src === src) { move(b, k - was); b.st = null; prep(b); } if (d.big) for (const x of d.big) x.p += k - was; d.all = null; d.year = {}; save();
  seen = 0; goto(S.live ? Infinity : S.time); if (RUN[kind]) RUN[kind]({ quick: true, stay: true }); return '';
}
Live.on.state = () => { pulse(); if (G) { legend(null); if (S.view === 'about') view(); } };
Live.on.close = rows => { if (!line) return; push(line.b, rows.map(x => shift(x, line.sym))); const d = DB[line.sym]; if (line.b === d.one) roll(d.base, d.one); roll(d.day, d.base); if (tied()) { if (S.live) goto(Infinity, { step: true }); else { build(); draw(); } } if (armed && fin(line.b) % 300 === 0) setTimeout(look2, 3000, true); };      // รอ 3 วินาทีให้ Binance ปิดแท่งของอีกสินทรัพย์เสร็จ
Live.on.big = (s, o, first) => { const L = DB[s] && DB[s].big; if (!L) return; if (first || !fat) L.push(fat = { t: o.t, s: o.s }); fat.p = o.p + off(s, line && line.src.id); fat.q = o.q; if (S.live) chart.redraw(); };
Live.on.tick = () => {
  if (!line || !S.live) return; chart.now = tip(); chart.scale(false); chart.redraw(); if (!chart.cross) legend(null); price(); watch(); if (judge() && A.kind === S.view) view(); card(); if (A && A.kind === 'ai' && shown() && S.view === 'plan') Panel.fate();
};
setInterval(() => { if (chart && S.live && !document.hidden) chart.redraw(); }, 1000);      // ตัวนับถอยหลังเดินแม้ราคานิ่ง

/* ---------- เรดาร์: ไล่ดูทุกกราฟว่าที่ไหนมีแผนที่ยังเข้าได้ ----------
 * ใช้แท่ง กฎ และแท่งที่ยังไม่ปิดชุดเดียวกับหน้ากราฟ แผนที่บอกจึงเป็นแผนเดียวกับที่เห็นเมื่อเปิดกราฟนั้น · คำนวณในเครื่องทั้งหมด
 * สินทรัพย์ที่ไม่ได้เปิดอยู่โหลดตามหลังเมื่อวิเคราะห์ครั้งแรกเสร็จ ตอนสดเติมทุก 5 นาทีด้วยคำขอเดียว
 */
const PAIR = ['xau', 'btc'], told = new Set(), mate = () => PAIR.find(s => s !== S.sym);
let armed = false, found = { L: [], off: [], n: 0, T: 0, busy: false }, wingJob = null;      // found = ผลล่าสุด: L แผนที่เจอ, off สินทรัพย์ที่ยังไม่มีราคาล่าสุด, n จำนวนกราฟที่ดู, T ข้อมูลถึงเวลาไหน, busy กำลังโหลด
function scan() {
  const L = [], off = []; let n = 0, at = Infinity;
  for (const s of S.sym === 'csv' ? ['csv'] : PAIR) {
    const b = DB[s] && DB[s].base, T = b && (S.live && s !== S.sym ? fin(b) : S.time); if (!b || (S.live ? Live.now() - T : T - fin(b)) > 900) { off.push(s); continue; }      // ช้าเกิน 15 นาทีไม่เอามาบอก
    at = Math.min(at, T);
    for (const tf of steps(s)) {
      if (tf > DAY || tf < 300 && s !== 'csv') continue; const r = range(s, tf); if (T < r.at(r.lo)) continue;
      const X = full(base(s, tf), tf), end = closed(X.D, tf, T); if (!X.an || X.an.end !== end) X.an = { end, plans: E.analyze(X.K, end).plans }; n++;
      const p = E.best(alive(X.an.plans, tip(s, tf, T, end))); if (p) L.push({ s, tf, p, t: X.D.t[end] + tf, atr: X.K.A[end] });
    }
  }
  L.forEach(x => Object.assign(x, Panel.rate(x))); L.sort((a, b) => b.ok - a.ok || b.avg - a.avg || b.tf - a.tf); return { L, off, n, T: n ? at : 0, busy: !!wingJob };
}
function sweep(news) {                                         // news = แท่งเพิ่งปิด ถ้ามีแผนตามแรงเกิดใหม่ที่กราฟอื่นให้บอก
  if (!armed || !G) return; found = scan(); marks2(); Panel.radar(); if (!news || !S.live) return;
  const L = found.L.filter(x => { const k = [x.s, x.tf, x.t].join(), old = told.has(k); told.add(k); return !old && x.p.now && x.ok && x.tf >= 900 && Live.now() - x.t < 420 && !(x.s === S.sym && x.tf === S.tf); }); if (!L.length) return;
  const x = L[0], s = `${SYM[x.s].name} ${tfName(x.tf, 1)} มีแผนตามแรง ${x.p.s > 0 ? 'LONG' : 'SHORT'}` + (L.length > 1 ? ` และอีก ${L.length - 1} กราฟ` : ''); toast(s, () => L.length > 1 ? open('radar') : visit(x.s, x.tf)); ring(s);
}
function marks2() {                                            // จุดเล็กบนปุ่มขนาดแท่งและปุ่มสินทรัพย์: กราฟนั้นมีแผนที่ผลสอบได้กำไร
  const L = A && A.kind === 'quiz' ? [] : found.L.filter(x => x.ok), me = goal().sym, put = (b, v, t) => { b.dataset.p = v; b.setAttribute('aria-label', t); };
  for (const b of $('tf').children) { const x = L.find(x => x.s === me && x.tf === +b.dataset.k); put(b, x ? x.p.s > 0 ? 'L' : 'S' : '', tfName(+b.dataset.k, 1) + (x ? ` มีแผน ${x.p.s > 0 ? 'LONG' : 'SHORT'}` : '')); }
  for (const b of $('sym').children) { const x = b.dataset.k !== me && L.find(x => x.s === b.dataset.k); put(b, x ? 'any' : '', SYM[b.dataset.k].tab + (x ? ` มีแผนที่กราฟ ${tfName(x.tf, 1)}` : '')); }
}
function wing() {                                              // ราคาของสินทรัพย์ที่ไม่ได้เปิดอยู่ ให้พอสำหรับเรดาร์
  const s = mate(); if (S.sym === 'csv') return Promise.resolve(); if (wingJob) return wingJob;
  return (wingJob = (async () => { try { await need('base', null, s); if (Live.can && Live.src) await refill(s, () => !(line && line.sym === s)); await days(s); } finally { wingJob = null; } })());
}
const look2 = news => wing().then(() => sweep(news), () => sweep(news));
function arm(all) { armed = true; const job = (all || !(navigator.connection && navigator.connection.saveData)) && look2(); sweep(); return job; }      // โหมดประหยัดเน็ต: โหลดอีกสินทรัพย์เมื่อเปิดหน้าเรดาร์เท่านั้น
async function visit(s, tf) {                                  // ไปกราฟที่เรดาร์บอก แล้ววิเคราะห์ทันที
  S.view = 'plan'; if (!docked()) S.open = false; layout(); if (s === S.sym && tf === S.tf) ai({ quick: true }); else await pick(s, tf, { ai: true });
}
function heads() {                                             // ข่าวแรงในอีกไม่เกิน 15 นาที: บอกครั้งเดียว
  const now = Live.now(), q = News.next(now); if (!S.ind.news || !q || q.t - now > 900 || told.has(q.t)) return; told.add(q.t); const m = Math.round((q.t - now) / 60);
  const s = `${m ? `อีก ${m} นาที ` : 'กำลังจะ'}ประกาศ${News.KIND[q.k].name} (${q.k}) ราคามักแกว่งแรง`; toast(s, () => open('news')); ring(s);
}
setInterval(() => { if (S.live) { sweep(); heads(); } }, 15000);      // ราคาขยับ แผนบางอันใช้ไม่ได้แล้ว

/* ---------- แสดงกราฟ ---------- */
const MAKE = { ribbon: E.ribbon, trend: E.trendBand, waves: E.waves };
const series = k => { const s = G.K.ser || (G.K.ser = {}); return s[k] || (s[k] = MAKE[k](G.K)); };
function feed() {
  const K = G.K, s = { atr: K.A, zones: e => E.zonesAt(K, e).slice(0, 8), profile: (f, g) => E.profile(G.D, f, g, clamp(Math.round(chart.ph / 7), 24, 70)) };
  for (const k in MAKE) if (S.ind[k]) s[k] = series(k);
  if (S.ind.rsi) s.rsi = K.rsi;
  if (S.ind.time) s.time = (c, ch) => { if (!(A && A.kind === 'ai' && show.on)) Build.lines(c, ch, timeline(), tx); };      // AI วาดเส้นชุดนี้อยู่แล้วไม่ต้องวาดซ้ำ
  if (S.ind.news && S.tf < DAY && S.sym !== 'csv') s.news = (c, ch, top) => Build.news(c, ch, News.from(ch.time(Math.floor(ch.l)), ch.time(Math.ceil(ch.r)) + S.tf), S.live ? Live.now() : S.time, top);
  chart.series = s; chart.ind = S.ind; chart.panes(); chart.big = S.ind.big && DB[S.sym].big || [];
}
function draw() {
  const m = sym(), code = tied() ? line.src.code[S.sym] : m.code; feed(); chart.now = tip(); chart.left = S.live ? left : null;
  chart.set(G.D, G.end, { name: code + ', ' + tfName(S.tf), sub: m.sub, dec: m.dec, tz: m.tz, step: S.tf });
  legend(null); pulse(); price();
  if (S.bar) { const r = range(), s = $('scrub'); s.min = r.lo; s.max = r.hi; s.value = r.of(S.time); s.setAttribute('aria-valuetext', when(S.time)); }
}
function shape(back, room) {                                   // จัดกรอบ: back แท่งก่อนหน้า + ที่ว่างด้านขวา room พิกเซล
  const w = chart.pw || 320; back = Math.min(back, G.end + 3); const fut = Math.max(3, Math.ceil(room / ((w - room) / back)));      // ประวัติสั้น (เช่นกราฟสัปดาห์ของทอง) ไม่เว้นซ้ายว่าง
  return (V = { from: G.end - back + 1, to: G.end + fut, fut, wide: w > 620 });
}
const plain = () => shape(chart.pw > 620 ? 170 : 92, chart.pw > 620 ? 70 : 30);
function look(ms) { chart.manual = null; chart.home = () => [V.from, V.to]; chart.frame(V.from, V.to, ms); }
const DOT = { time: ['วันและสัปดาห์', TEAM.time.col], ribbon: ['ริบบิ้น EMA', '#f4ead2'], trend: ['เส้นเทรนด์หลัก', '#3ae8cd'], waves: ['คลื่นขอบ', '#f23446'], zones: ['โซนแรงซื้อขาย', '#26c08d'], profile: ['โปรไฟล์วอลุ่ม', '#8fa39c'], big: ['ไม้ใหญ่', '#f078d7'] };
function legend(i) {
  const D = G.D, k = i == null ? chart.last : i, w = chart.now && chart.now.i === k ? chart.now : { o: D.o[k], h: D.h[k], l: D.l[k], c: D.c[k] }, c = w.c, ch = (c / (k ? D.c[k - 1] : w.o) - 1) * 100, q = (n, p) => el('span', {}, el('span', { class: 'dim', style: 'margin-right:3px' }, n), tx(p));
  const on = Object.keys(DOT).filter(k => S.ind[k]);
  $('legend').replaceChildren(el('div', { 'data-w': 'ohlc' }, q('O', w.o), q('H', w.h), q('L', w.l), q('C', c), el('span', { class: ch < 0 ? 'down' : 'up' }, (ch < 0 ? '−' : '+') + Math.abs(ch).toFixed(2) + '%')),
    on.length ? el('div', {}, on.map(k => el('span', { 'data-w': 'ind-' + k }, el('i', { style: 'background:' + DOT[k][1] }), DOT[k][0]))) : '',
    shutGold() ? el('div', { class: 'dim' }, 'ตลาดทองหลักปิดอยู่ ราคาขยับน้อย') : '',
    Live.can && Live.state === 'off' && S.sym !== 'csv' ? el('button', { onclick: goLive }, 'ราคาไม่สด แตะเพื่อต่อใหม่') : '');
  const s = A && A.plan && A.plan.s, k2 = [on, shutGold(), Live.state === 'off', chart.pw, chart.ph, s].join();      // วัดใหม่เฉพาะตอนจำนวนแถว ขนาดจอ หรือฝั่งของแผนเปลี่ยน
  if (k2 !== legend.key) { legend.key = k2; chart.head = ($('legend').offsetHeight + 8) / chart.u; chart.setGaps(Math.round(chart.head) + (s < 0 ? 36 : 24), s > 0 ? 38 : 16); }      // เผื่อที่ให้ป้าย SL กับชื่อแผนที่ปลายกราฟ
}

/* ---------- เส้นวันและสัปดาห์ ---------- */
// กราฟเล็กกว่าวันใช้วันกับสัปดาห์ กราฟวันใช้สัปดาห์กับเดือน กราฟสัปดาห์ใช้เดือนกับปี · เส้นแบ่งแนวตั้งแบบเดียวกับ MT5
let memo = {};
function timeline() {
  const d = DB[S.sym], big = S.tf >= DAY, src = big ? base() : S.tf === 60 && d.one && fin(d.base) < S.time - 300 ? d.one : d.base, key = [S.sym, S.tf, S.time, S.cut, src.src, src.D.n, src.D.c[0], G.end].join();
  if (memo.key === key) return memo.v; if (src.step > DAY) return null;
  const file = S.sym === 'csv', ny = S.cut === 'ny' && !big && !file, cal = E.cal(ny), rest = !file ? sym().rest && E.off : src.D.t.slice(-9000).some(t => new Date(t * 1000).getUTCDay() === 6) ? null : (p, a, z) => new Date(p * 1000).getUTCDay() % 6 === 0 || E.from(src.D, a) === E.from(src.D, z);      // ไฟล์ของผู้ใช้: ข้ามเสาร์อาทิตย์กับวันที่ไม่มีแท่ง
  const span = (big ? S.tf < WEEK ? ['W', 'M'] : ['M', 'Y'] : ['D', 'W']).map(u => E.span(src.D, src.step, S.time, u, cal, rest, ny && rest ? E.idle : null)).filter(Boolean);      // แบบนิวยอร์กต้องตรงกับโบรก จึงไม่นับช่วงที่ตลาดทองหลักปิด
  return (memo = { key, v: { ny, span, cal, u: S.tf <= 3600 ? 'D' : S.tf < DAY ? 'W' : S.tf < WEEK ? 'M' : 'Y' } }).v;
}
// ทิศของกรอบเวลาที่ใหญ่กว่า จากแท่งวัน/สัปดาห์ที่ปิดแล้ว ณ เวลานี้ (dir = null คือแท่งไม่พอ)
function above() {
  const y = S.sym === 'csv' ? DB.csv.base : joined() && DB[S.sym].day; if (!y) return [];
  return [DAY, WEEK].filter(x => x > S.tf && x > y.step - 1 && (x === y.step || x % y.step === 0)).map(tf => { const X = full(y, tf), e = closed(X.D, tf, S.time); return { tf, dir: e < 50 ? null : E.trendAt(X.K, e).dir }; });
}

// เส้นของวันก่อน (D) หรือสัปดาห์ก่อน (W) เคยรับอยู่แค่ไหน นับถึงเวลาที่ดูอยู่เท่านั้น
function held(u) {
  const y = S.sym !== 'csv' && joined() && DB[S.sym].day; if (!y) return null; const tf = u === 'D' ? DAY : WEEK, X = full(y, tf);
  return E.held(X.D, X.D.t[0] + tf > S.time ? -1 : closed(X.D, tf, S.time), u === 'D' && sym().rest ? E.off : null);
}

/* ---------- แตะป้ายบนกราฟ: ป๊อปอัปบอกความหมาย ----------
 * ข้อความอยู่ใน panel.js คำนวณในเครื่อง ไม่ใช้ Claude · ปิดเมื่อแตะที่อื่น กด Esc หรือเริ่มขยับกราฟ
 */
let pop = null, popDown = false;                               // ป้ายที่เปิดคำอธิบายอยู่ (กล่องจาก chart.find) และนิ้วเริ่มกดที่ป๊อปอัปหรือเปล่า
const closePop = () => { if (pop) { pop = null; $('word').hidden = true; } };
function openPop(g) {
  const box = $('word'), S = $('stage').getBoundingClientRect(), pad = getComputedStyle(document.body), u = chart.u, m = 8, L = S.left + g.x * u, R = L + g.w * u, T = S.top + g.y * u, B = T + g.h * u;
  pop = g; popDown = false; box.replaceChildren(el('button', { class: 'ico', 'aria-label': 'ปิดคำอธิบาย' }, icon('<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>')), ...Panel.words(g.word));
  box.hidden = false; box.scrollTop = 0; const w = box.offsetWidth, h = box.offsetHeight, page = { left: parseFloat(pad.paddingLeft) || 0, right: innerWidth - (parseFloat(pad.paddingRight) || 0), top: 0, bottom: innerHeight }; let to = null;
  for (const F of [S, page]) {                                  // ใต้ป้าย เหนือ ซ้าย ขวา ให้อยู่ในกราฟก่อน ไม่พอค่อยล้ำออกไป จะได้ไม่บังป้ายที่แตะ
    const l = F.left + m, t = F.top + m, r = F.right - m - w, b = F.bottom - m - h, x = clamp((L + R - w) / 2, l, Math.max(l, r)), y = clamp((T + B - h) / 2, t, Math.max(t, b));
    to = to || [[x, B + m], [x, T - m - h], [L - m - w, y], [R + m, y]].find(q => q[0] >= l && q[0] <= r && q[1] >= t && q[1] <= b) || (F === page ? [x, y] : null);
  }
  box.style.left = Math.round(to[0]) + 'px'; box.style.top = Math.round(to[1]) + 'px';
}
function tap(p, pad) {                                         // แตะป้าย = เปิด (แตะซ้ำ = ปิด) · ระหว่างที่ AI วาด แตะตรงไหนก็ได้เพื่อข้ามไปตอนจบ
  const was = pop, near = (q, c) => Math.hypot(q.x + q.w / 2 - c.x - c.w / 2, q.y + q.h / 2 - c.y - c.h / 2), is = (q, c) => q.word[0][0] === c.word[0][0]; let g = chart.find(p, pad); closePop();
  if (show.busy) { show.finish(); if (g) { chart.paintOver(performance.now()); g = chart.hits.flat().filter(q => is(q, g)).sort((a, b) => near(a, g) - near(b, g))[0] || g; } }      // วาดจบแล้วป้ายอาจขยับที่ หาอันเดิมให้เจอก่อน
  if (g && !(was && is(was, g) && near(was, g) < 24)) openPop(g);
}

/* ---------- AI: วิเคราะห์ นับคลื่น ฉากทัศน์ เทียบอดีต ---------- */
function drop() { A = null; show.clear(); chart.keep = []; closePop(); }
function pickPlan(r, side) { return side ? (side > 0 ? r.long : r.short) : r.plan; }
const chase = p => p.entry + p.s * 0.25 * p.risk;                // แผนตามแรง: ราคาวิ่งเลยตรงนี้ไปแล้วไม่ไล่ เพราะได้ต่อเสียเริ่มไม่คุ้ม
// แท่งที่ยังไม่ปิด (q) ทำให้แผนใช้ไม่ได้แล้วหรือยัง: แผนรอย่อต้องยังไม่ถูกแตะ แผนตามแรงต้องยังไม่โดน SL ไม่ถึงเป้า และราคายังไม่วิ่งเลยไป
function gone(p, q) {
  const back = (p.s > 0 ? q.l : q.h), far = p.s > 0 ? q.h : q.l, by = (a, b) => (a - b) * p.s;
  return p.now ? by(back, p.sl) <= 0 ? 'sl' : by(far, p.tp1) >= 0 || by(q.c, chase(p)) > 0 ? 'ran' : '' : by(back, p.entry) <= 0 ? 'hit' : by(far, p.tp2) >= 0 ? 'ran' : '';
}
const alive = (plans, q) => q ? plans.filter(p => !gone(p, q)) : plans;
function ai(o) {
  o = o || {}; const r = E.analyze(G.K, G.end, true), w = chart.pw > 620, q = tip();
  if (q) {                                                     // แผนคิดจากแท่งที่ปิดแล้ว ถ้าแท่งที่ยังไม่ปิดทำให้ใช้ไม่ได้ไปแล้ว ใช้แผนถัดไปที่ยังใช้ได้
    const L = alive(r.plans, q), was = r.plan, one = s => L.find(p => p.s === s) || null; r.long = one(1); r.short = one(-1); r.plan = E.best(L);
    if (was && !r.plan) r.gone = { p: was, how: gone(was, q) };
  }
  const p = pickPlan(r, o.side); A = { kind: 'ai', r, plan: p, side: o.side || 0, end: G.end, t: G.D.t[G.end] + S.tf, said: new Set(), ready: !!o.quick, mid: !!q }; A.wind = E.wind(G.K.day(), A.t); A.time = timeline(); legend(null);
  const leg = r.leg ? G.end - r.leg.a.i + 6 : 0; shape(clamp(leg, w ? 120 : 70, w ? 200 : 112), w ? 205 : 112); look(o.quick ? 260 : 650);
  chart.keep = p ? [p.entry, p.sl, p.tp1, p.tp2] : [];
  const I = Build.analysis(chart, r, { plan: p, fut: V.fut, from: V.from, wide: w, tx, time: A.time, now: q }); A.pick = I.pick;
  if (o.swap) for (const it of I) it.at = it.ag === 'plan' ? it.at - 2350 : it.at - 1e5;           // สลับฝั่ง: เล่นเฉพาะแผน
  A.text = Panel.team(A);
  const me = A; show.play(I, { orb: !o.quick, path: { from: V.from, to: G.end }, say: it => { me.said.add(it.say); me.now = it.say; if (A === me) { card(); Panel.said(it.say); } }, done: () => { me.ready = true; if (A === me) { card(); view(); } } });
  after(o, 'plan');
}
function wave(o) {
  const w = E.elliott(G.K, G.end); A = { kind: 'wave', w, end: G.end, t: S.time, ready: true }; legend(null);
  if (!w) { show.clear(); chart.keep = []; plain(); look(300); return after(o || {}, 'wave'); }
  shape(Math.max(60, G.end - w.pts[0].i + 8), chart.pw > 620 ? 190 : 104); look(600);
  chart.keep = [...w.zone, ...(w.then || []), w.bad, ...w.pts.map(p => p.p)];
  while (judge()); show.play(Build.elliott(chart, w, { end: G.end, fut: V.fut, tx }), { orb: false }); after(o || {}, 'wave');
}
// ราคาเดินต่อจากตอนที่นับคลื่นหรือกางฉากทัศน์: แตะเป้าก่อนหรือแตะจุดที่ทำให้นับผิดก่อน (ดูแท่งที่ยังไม่ปิดด้วย) · true = เพิ่งรู้ผล
function judge() {
  const k = A && A.kind, w = k === 'wave' ? A.w : k === 'fork' ? A.f : null; if (!w || w.off || w.hit) return false;
  const D = G.D, c = D.c[A.end], q = chart.now, to = (p, h, l) => p > c ? h >= p : l <= p, past = k === 'wave' && 'B4'.includes(w.now);      // คลื่น 4 กับ B: จุดที่นับผิดอยู่เลยเป้าไปทางเดียวกัน ถึงเป้าแล้วก็ยังผิดได้
  const see = (h, l) => {
    if (k === 'fork') { const H = h >= w.up[0].p, L = l <= w.dn[0].p; w.hit = H && L ? 9 : H ? 1 : L ? -1 : 0; return !!w.hit; }
    if ((!w.done || past) && to(w.bad, h, l)) return (w.off = true); return !w.done && to(w.zone[0], h, l) && (w.done = true);
  };
  for (let i = A.end + 1; i <= G.end; i++) if (see(D.h[i], D.l[i])) return true; return !!q && q.i > G.end && see(q.h, q.l);
}
function fork(o) {
  const X = timeline(), near = X ? Build.levels(X).filter(q => !q.open).map(q => ({ p: q.p, tag: q.text })) : [];      // สูงต่ำของช่วงก่อนหน้าก็เป็นด่านด้วย
  const r = E.analyze(G.K, G.end), sim = E.similar(G.K, G.end), f = E.scenarios(G.K, G.end, r, sim, near); A = { kind: 'fork', f, sim, end: G.end, t: S.time, ready: true }; legend(null);
  judge(); shape(chart.pw > 620 ? 130 : 64, chart.pw > 620 ? 330 : 150); look(600); chart.keep = [...f.up, ...f.dn].map(l => l.p);
  show.play(Build.fork(chart, f, { end: G.end, fut: V.fut, tx }), { orb: false }); after(o || {}, 'fork');
}
function twin(o) {
  const m = E.similar(G.K, G.end); A = { kind: 'twin', m, end: G.end, t: S.time, ready: true }; legend(null);
  if (!m) { show.clear(); chart.keep = []; return after(o || {}, 'twin'); }
  V = { from: G.end - m.len - 10, to: G.end + m.ahead + 3, fut: m.ahead, wide: chart.pw > 620 }; look(600);
  const n = m.ahead; chart.keep = [m.at(m.lo[n] * 1.25), m.at(m.hi[n] * 1.25)];
  show.play(Build.fan(chart, m, { end: G.end }), { orb: false }); after(o || {}, 'twin');
}
function quiz(q) {
  A = { kind: 'quiz', end: G.end, t: S.time, ready: true }; legend(null); shape(chart.pw > 620 ? 110 : 66, chart.pw > 620 ? 280 : 130); look(250); chart.keep = [q.up, q.dn];
  show.play(Build.race(q, G.end, V), { orb: false }); after({}, 'quiz');
}
const RUN = { ai, wave, fork, twin };
function after(o, v) { closePop(); if (!o.stay) S.view = v; if (o.open) S.open = true; layout(); view(); card(); marks2(); }

/* ---------- ตามผลแผน: ใช้กติกาเดียวกับตอนทดสอบย้อนหลัง ---------- */
function track() {
  const p = A && A.kind === 'ai' && A.plan, now = p && S.live && line && Live.bar ? shift(Live.bar, line.sym) : null; if (!p || (S.time <= A.t && !now)) return null; if (A.done) return A.done;
  const b = small().D.t[0] <= A.t ? small() : base(), D = b.D, s = p.s, end = closed(D, b.step, S.time), stop = A.t + E.WAIT * S.tf; let f = p.now ? A.t : 0, t1 = 0, c = D.c[end];      // เดินทีละแท่งเล็กสุดที่มี เก็บเป็นเวลา · แผนตามแรงเข้าตั้งแต่แท่งปิด
  for (let i = E.from(D, A.t); i <= end + (now ? 1 : 0); i++) {
    const run = i > end, t = run ? now[0] : D.t[i], H = run ? now[2] : D.h[i], L = run ? now[3] : D.l[i], new_ = !f; if (run) c = now[4];
    if (new_) {
      if (s > 0 ? L <= p.entry : H >= p.entry) f = t;
      else if (s > 0 ? H >= p.tp2 : L <= p.tp2) return { st: 'ran' };
      else if (t + b.step >= stop && !run) return { st: 'miss' };
      if (!f) continue;
    }
    if (!t1 && A.hit === t) t1 = t;                              // ดูสดอยู่: เห็นถึง TP1 ก่อนจริงในแท่งนี้
    if (((s > 0 ? L : H) - p.sl) * s <= 0) return { st: 'sl', f, t1, x: t, p: p.sl };
    if (!new_) { const v = s > 0 ? H : L; if (!t1 && (v - p.tp1) * s >= 0) t1 = t; if ((v - p.tp2) * s >= 0) return { st: 'tp2', f, t1, x: t, p: p.tp2 }; }
  }
  return !f ? { st: 'wait', left: Math.ceil((stop - S.time) / S.tf) } : { st: t1 ? 'tp1' : p.now && S.time < A.t + S.tf && (chase(p) - c) * s >= 0 ? 'now' : 'in', f, t1, s, lim: chase(p), r: (c - p.entry) * s / p.risk };      // now = แท่งแรกหลังสัญญาณ ราคายังไม่วิ่งหนี
}
const tight = p => (S.spread[S.sym] || 0) / p.risk;             // สเปรดกินกี่ส่วนของระยะ SL
const shutGold = () => S.live && S.sym === 'xau' && E.shut(Live.now());
const FATE = {
  wait: t => `รอราคามาถึงจุดเข้า (อีก ${t.left} แท่งยกเลิก)`, ran: () => 'ราคาวิ่งไปเป้าโดยไม่ย่อมาให้เข้า', miss: () => `ครบ ${E.WAIT} แท่งแล้วไม่ได้เข้า ยกเลิก`,
  now: t => `ยังเข้าได้ถึงราคา ${tx(t.lim)}`,
  in: t => `เข้าแล้ว ตอนนี้ ${t.r < 0 ? '−' : '+'}${Math.abs(t.r).toFixed(1)}R`, tp1: t => `ถึง TP1 แล้ว ตอนนี้ ${t.r < 0 ? '−' : '+'}${Math.abs(t.r).toFixed(1)}R`,
  tp2: () => 'ถึง TP2 แล้ว จบแผน', sl: t => t.t1 ? 'ถึง TP1 ก่อน แล้วกลับมาโดน SL' : 'โดน SL จบแผน'
};
const marks = {                                                // แท่งใหม่ลอยเหนือกล่องแผน และจุดเข้า–ออกจริง ตอนเล่นย้อนเวลา
  paint(c, ch) {
    if (A && (G.end > A.end || ch.now)) { c.save(); c.beginPath(); c.rect(0, 0, ch.pw, ch.ph); c.clip(); if (G.end > A.end) ch.candles(c, A.end + 1, G.end); ch.forming(c); c.restore(); }
    const t = track(); if (!t || !t.f) return false; const p = A.plan, dot = (ts, v, col) => { const i = ch.slot(ts); c.fillStyle = COL.bg; c.beginPath(); c.arc(ch.X(i), ch.Y(v), 6, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(ch.X(i), ch.Y(v), 4, 0, 7); c.fill(); };
    c.save(); c.beginPath(); c.rect(0, 0, ch.pw, ch.ph); c.clip(); dot(t.f, p.entry, '#fff');
    if (t.t1) dot(t.t1, p.tp1, COL.upInk); if (t.p) dot(t.x, t.p, t.st === 'sl' ? COL.down : COL.upInk); c.restore(); return false;
  }
};

/* ---------- การ์ดสรุปใต้กราฟ (มือถือ) ---------- */
const HIT = { 1: 'ราคาแตะด่านบนก่อน', [-1]: 'ราคาแตะด่านล่างก่อน', 9: 'แตะทั้งสองด่านในแท่งเดียว' };
const ARROW = '<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>', icon = h => { const t = document.createElement('template'); t.innerHTML = h; return t.content.firstChild; };
function card() {
  const c = $('card'), set = (left, big, small) => { const k = [left.textContent, big, small].join('|'); if (c.dataset.k === k && !c.hidden) return; c.dataset.k = k; c.hidden = false; c.replaceChildren(left, el('div', {}, el('b', {}, big), small ? el('small', {}, small) : ''), icon(ARROW)); };
  const badge = (t, k) => el('span', { class: 'badge ' + (k || '') }, t);
  if (!A && Live.state === 'wait') return set(face('swing', 36), 'กำลังต่อราคาสด', 'แล้วทีม AI จะเริ่มอ่านกราฟให้');
  if (!A) return set(face('plan', 36), 'ให้ทีม AI อ่านกราฟตรงนี้', 'กด AI วิเคราะห์ แล้วดูเขาวาดทีละชิ้น');
  if (A.kind === 'ai') {
    const p = A.plan, t = track(), T = A.r.trend.dir, dir = T < 0 ? 'เทรนด์ขาลง' : T > 0 ? 'เทรนด์ขาขึ้น' : 'ไม่มีเทรนด์ชัด';
    if (!A.ready && !show.busy) A.ready = true;
    if (!A.ready) return A.now ? set(face(A.now, 36), TEAM[A.now].name, A.text[A.now]) : set(face('swing', 36), `กำลังส่อง${sym().name} ${tfName(S.tf, 1)}`, S.tf < DAY && S.time === CLIP && S.sym === 'xau' ? 'จังหวะเดียวกับในคลิป 25 ธ.ค. 01:40 น.' : S.tf >= DAY ? `จากแท่ง${S.tf === WEEK ? 'สัปดาห์' : 'วัน'}ที่ปิดล่าสุด เริ่ม ${when(A.t - S.tf, 1)}` : 'จากแท่งที่ปิดล่าสุด ' + when(A.t) + ' น.');
    const side = p => badge(p.s > 0 ? 'LONG' : 'SHORT', p.s > 0 ? 'L' : 'S'), b = A.r.plans.find(p => !p.now), next = A.next, open = !t || t.st === 'wait' || t.st === 'now';
    if (next) return set(side(next), `มีแผนใหม่ เข้า ${tx(next.entry)}`, 'แตะเพื่อให้ทีม AI วิเคราะห์ใหม่');
    const warn = Panel.warn(), far = !p && found.L.find(x => x.ok && !(x.s === S.sym && x.tf === S.tf)), at = far && `${far.s === S.sym ? '' : SYM[far.s].name + ' '}${tfName(far.tf, 1)}`;
    const lost = A.r.gone && 'แผนล่าสุด' + { ran: 'ราคาวิ่งไปแล้ว', hit: 'ถูกแตะไปแล้ว', sl: 'โดน SL ไปแล้ว' }[A.r.gone.how];
    if (far) return set(badge('รอ'), lost || 'กราฟนี้ยังไม่มีจุดเข้า', `แต่กราฟ ${at} มีแผน ${far.p.s > 0 ? 'LONG' : 'SHORT'} แตะเพื่อดู` + (warn && ' · ' + warn));
    if (!p) return set(badge('รอ'), lost || 'ยังไม่มีจุดเข้าที่ผ่านเกณฑ์', (lost ? 'รอแท่งนี้ปิดแล้ววิเคราะห์ใหม่' : b ? `ใกล้สุดคือ ${b.s > 0 ? 'LONG' : 'SHORT'} ผ่าน ${b.score} จาก 8 ข้อ ต้อง ${E.MIN_SCORE} ข้อ` : dir) + (warn && ' · ' + warn));
    return set(side(p), `เข้า ${tx(p.entry)} · SL ${tx(p.sl)}`, tight(p) >= 0.5 && open ? 'SL แคบเกินไปเมื่อเทียบกับสเปรด ใช้จริงไม่ได้' : [t ? FATE[t.st](t) : p.now ? `ตามแรง RSI ${p.rsi.toFixed(0)}` : `${p.s > 0 ? 'รอย่อ' : 'รอเด้ง'} ผ่าน ${p.score} จาก 8 ข้อ`, open && Panel.chance(p), warn].filter(Boolean).join(' · '));
  }
  if (A.kind === 'wave') return A.w ? set(badge('คลื่น ' + A.w.now), `ชุดขา${A.w.dir > 0 ? 'ขึ้น' : 'ลง'} อยู่คลื่น ${A.w.now}`, A.w.off ? `นับผิดแล้ว ราคาผ่าน ${tx(A.w.bad)}` : A.w.done ? `ถึงเป้าคลื่น ${A.w.now} แล้ว` : `ผิดทางถ้าผ่าน ${tx(A.w.bad)}`) : set(face('wave', 36), 'นับไม่ลงตัว', 'ช่วงนี้ไม่มีชุดคลื่นที่ผ่านกฎครบ');
  if (A.kind === 'fork') { const f = A.f.like; if (A.f.hit) return set(face('fork', 36), HIT[A.f.hit], 'กดเพื่อกางใหม่จากราคาล่าสุด'); if (!f.n) return set(face('fork', 36), 'กางด่านบนกับด่านล่างแล้ว', 'แท่งย้อนหลังไม่พอจะบอกว่าไปทางไหนบ่อยกว่า'); const few = f.n < 20, v = x => few ? Math.round(x * f.n) : Math.round(x * 100) + '%'; return set(face('fork', 36), `ขึ้น ${v(f.up)} · ลง ${v(f.dn)} · แกว่ง ${v(f.flat)}` + (few ? ' ครั้ง' : ''), `จากอดีตที่คล้ายกัน ${f.n} ครั้ง` + (few ? ' น้อยเกินจะเชื่อได้' : '')); }
  if (A.kind === 'quiz') return set(face('swing', 36), 'ฝึกทายทาง', 'แตะเพื่อเปิดคำถาม');
  return A.m ? set(face('twin', 36), `เคยขึ้นต่อ ${A.m.up} ลงต่อ ${A.m.n - A.m.up}`, `จากช่วงที่คล้ายตอนนี้ที่สุด ${A.m.n} ครั้ง`) : set(face('twin', 36), 'ข้อมูลย้อนหลังไม่พอ', 'ลองกรอบเวลาที่เล็กลง');
}

/* ---------- แผงรายละเอียด ---------- */
const desk = () => getComputedStyle($('close')).display === 'none', docked = () => desk() && !S.wide, shown = () => desk() ? !S.wide : S.open;      // desk = จอคอม แผงอยู่ขวา, wide = ซ่อนแผงไว้
function layout() {
  document.body.classList.toggle('open', S.open); document.body.classList.toggle('wide', S.wide); $('play').hidden = !S.bar; $('when').setAttribute('aria-expanded', S.bar); $('dock').setAttribute('aria-pressed', !S.wide);
  const on = shown(), lab = Panel.LAB.includes(S.view), root = ['lab', 'ind', 'wave'].includes(S.view);
  $('wave').setAttribute('aria-pressed', !!A && A.kind === 'wave'); $('big').setAttribute('aria-pressed', !!S.ind.big);
  $('ind').setAttribute('aria-pressed', on && S.view === 'ind'); $('lab').setAttribute('aria-pressed', on && lab);
  for (const b of $('sym').children) b.setAttribute('aria-pressed', b.dataset.k === goal().sym); for (const b of $('tf').children) b.setAttribute('aria-pressed', +b.dataset.k === goal().tf);
  $('back').hidden = S.view === 'plan' || root && !desk(); $('wipe').hidden = !A;
}
let last = '';
function view() {
  if (!shown()) { last = ''; return; }
  const v = $('view'), top = last === S.view ? v.scrollTop : 0; $('title').textContent = Panel.title(S.view); v.replaceChildren(...Panel.view(S.view).filter(Boolean)); v.scrollTop = top; last = S.view;
}
function wipe() { stop(); drop(); if (['wave', 'fork', 'twin', 'quiz'].includes(S.view)) S.view = 'plan'; plain(); look(300); draw(); card(); layout(); view(); }   // ล้างเส้นที่ AI วาด
function open(v) { S.view = v; S.open = true; if (desk()) S.wide = false; layout(); view(); }
const shut = () => { S.open = false; layout(); };
function dock() { S.wide = !S.wide; save(); layout(); view(); }

/* ---------- ย้อนเวลา ---------- */
function goto(time, o) {
  o = o || {}; const r = range(), t = clamp(time, r.at(r.lo), r.at(r.hi)), ahead = t > S.time; S.time = t; S.live = tied() && t >= r.at(r.hi); build();
  if (A && !(o.step && ahead && G.end >= A.end)) { drop(); }
  draw();
  if (o.step && chart.fit) { const [f, z] = chart.fit, d = G.end + (A && A.kind === 'ai' ? 3 : 6) - z; if (d > 0) { V.from += d; V.to += d; chart.frame(f + d, z + d); } else if (G.end < f + 20) { plain(); look(); } }
  else if (!o.step) { plain(); look(o.ms); }
  watch(); if (o.step) seek(); if (judge() && A.kind === S.view) view(); card(); if (A) { if (A.kind === 'ai' && shown() && S.view === 'plan') Panel.fate(); } else if (['plan', 'wave', 'fork', 'twin'].includes(S.view)) view();
  layout(); sweep();
}
// สุ่มเวลาปิดแท่งสักเวลา โดยเหลือแท่งข้างหน้าไว้ room แท่ง (ข้อมูลสั้นเหลือไว้หนึ่งในสาม)
function dice(room) { const r = range(), w = r.hi - r.lo, i = r.lo + Math.floor(Math.random() * Math.max(1, w - Math.min(room * S.tf / base().step, w / 3))), t = r.at(i), z = E.slot(t, S.tf); return z < r.at(r.lo) ? z + S.tf : z; }
function step(n) {
  const { D } = base(), i = E.from(D, S.time), r = range(); let t = n > 0 ? E.slot(S.time, S.tf) + n * S.tf : E.slot(S.time - 1, S.tf) + (n + 1) * S.tf;      // ไปหยุดที่เวลาปิดแท่งเสมอ
  if (n > 0 && i < D.n) t = Math.max(t, E.slot(D.t[i], S.tf) + S.tf);                                                     // ข้ามช่วงตลาดปิดของไฟล์ที่นำเข้า
  goto(t, { step: true }); if (S.time >= r.at(r.hi) && n > 0) { stop(); toast(S.live ? 'ถึงปัจจุบันแล้ว ต่อด้วยราคาสด' : 'ถึงแท่งสุดท้ายของข้อมูลแล้ว'); }
}
function stop() { clearInterval(timer); timer = 0; const g = $('go'); g.setAttribute('aria-pressed', false); g.setAttribute('aria-label', 'เล่น'); g.firstElementChild.innerHTML = '<path d="M7 4.5 19 12 7 19.5z"/>'; }
function play() {
  if (timer) return stop(); show.finish(); if (!S.bar) { S.bar = true; layout(); draw(); }
  const g = $('go'); g.setAttribute('aria-pressed', true); g.setAttribute('aria-label', 'หยุด'); g.firstElementChild.innerHTML = '<path d="M8 5v14M16 5v14"/>'; step(1); timer = setInterval(() => step(1), 1000 / (SPEED[S.speed] * 1.7));
}

/* ---------- เปลี่ยนสินทรัพย์ / กรอบเวลา ---------- */
async function pick(s, tf, o) {
  o = o || {}; stop(); const live = S.live || !!(want && want.live) || (Live.can && S.sym === 'csv'), me = claim(), L = steps(s), to = L.includes(tf) ? tf : L[s === 'csv' ? 0 : 1], name = SYM[s].name; want = { sym: s, tf: to, live }; layout();
  const tell = t => { if (me === job) $('loadtext').textContent = t; }, slow = setTimeout(() => { if (me === job) { $('load').hidden = false; tell(`กำลังโหลด${name}`); } }, 120), end = () => { clearTimeout(slow); if (me === job) { want = null; $('load').hidden = true; } };
  if (s !== 'csv') {
    const say = n => tell(`กำลังโหลด${name} ${tfName(to, 1)} ${kb(n)}`);
    try { await need('base', say, s); if (to === 60) await need('one', say, s); if (S.ind.big) await need('big', null, s); }
    catch (e) { end(); if (me === job) { toast('โหลดราคาไม่สำเร็จ ลองอีกครั้ง'); layout(); } return; }                 // ยังอยู่กราฟเดิม ไม่มีอะไรเปลี่ยน
    if (me !== job) return end(); if (line && (line.sym !== s || line.step !== baseStep(to))) hang();                      // เลิกตามชุดเดิมก่อน
    if (live) { tell(`กำลังต่อราคาสด${name}`); try { await connect(s, to); } catch (e) { if (me === job) toast('ต่อราคาสดไม่ได้ ดูราคาย้อนหลังไปก่อน'); } }
    if (me === job) await hist(s, null, to);
  } else if (line) hang();
  if (me !== job) return end(); S.sym = s; S.tf = to; seen = 0; if (o.time) S.time = o.time; end(); menus();
  const r = range(); if (live && s !== 'csv') S.time = r.at(r.hi); S.live = tied() && S.time >= r.at(r.hi); if (S.time < r.at(r.lo) || S.time > r.at(r.hi)) { S.time = clamp(S.time, r.at(r.lo), r.at(r.hi)); toast(`ข้อมูลแท่ง ${tfName(S.tf, 1)} ชุดนี้เริ่ม ${when(base().D.t[0], 1)} ย้ายไป ${when(S.time, S.tf >= DAY)}`); }
  const was = o.ai ? 'ai' : A && A.kind; build(); drop(); draw(); plain(); look(); if (RUN[was] && !o.fresh) RUN[was]({ quick: true, stay: true }); else { card(); view(); } layout(); save(); if (armed) sweep(), look2();
}
function menus() {
  $('sym').replaceChildren(...Object.keys(SYM).map(k => el('button', { 'data-k': k, onclick: () => k !== goal().sym && pick(k, goal().tf) }, SYM[k].tab)));
  $('tf').replaceChildren(...steps().map(k => el('button', { 'data-k': k, 'aria-label': tfName(k, 1), onclick: () => k !== goal().tf && pick(goal().sym, k) }, tfName(k)))); marks2(); layout();
}
async function toggle(k, on) {
  on = on == null ? !S.ind[k] : on; if (on) S.ind[k] = true; else delete S.ind[k]; closePop(); layout(); save();
  if (on && k === 'big') { try { await need('big'); } catch (e) { toast('โหลดไม้ใหญ่ไม่สำเร็จ'); delete S.ind.big; layout(); return; } if (S.live) toast('จะขึ้นเมื่อมีออเดอร์ใหญ่เข้ามา'); else if (S.time - 3600 < (DB[S.sym].big[0] || { t: 0 }).t) toast('ไม้ใหญ่มีข้อมูลตั้งแต่ ' + when(DB[S.sym].big[0].t, 1)); }
  if (k === 'big') Live.trades(!!S.ind.big); if (on) chart.wipe[k] = performance.now(); draw(); if (S.view === 'ind') view();
}
function addCsv(name, D, stepSec, dec, tz) {                       // กราฟจากไฟล์ของผู้ใช้
  SYM.csv = { tab: 'ไฟล์', name: name, sub: 'ไฟล์ของคุณ', code: name.slice(0, 14), dec, tz, spread: 0, size: /xau|gold/i.test(name) ? 100 : 1, unit: 'หน่วย', big: '', file: true };
  if (S.spread.csv == null) S.spread.csv = /xau|gold/i.test(name) ? 0.3 : 0; DB.csv = { base: prep({ D, step: stepSec }), big: [] }; delete S.ind.big; return pick('csv', stepSec, { fresh: true, time: D.t[D.n - 1] + stepSec });
}

/* ---------- ปุ่มและเริ่มต้น ---------- */
function wire() {
  $('ai').onclick = () => { stop(); if (!docked()) S.open = false; layout(); ai(); };
  $('wave').onclick = () => { stop(); if (A && A.kind === 'wave') wipe(); else wave(); }; $('wipe').onclick = wipe;
  $('big').onclick = () => toggle('big'); $('ind').onclick = () => S.view === 'ind' && shown() ? (desk() ? open('plan') : shut()) : open('ind'); $('lab').onclick = () => open('lab'); $('keys').onclick = () => { if (S.view === 'keys' && shown()) return open(from); from = S.view; open('keys'); };
  $('back').onclick = () => open(['lab', 'ind', 'wave'].includes(S.view) ? 'plan' : 'lab'); $('close').onclick = shut; $('dock').onclick = dock;
  $('card').onclick = () => { if (show.busy) show.finish(); else if (!A || A.next) ai(); else open({ ai: 'plan' }[A.kind] || A.kind); };
  $('when').onclick = () => { S.bar = !S.bar; if (!S.bar) stop(); layout(); draw(); }; $('stop').onclick = () => { stop(); S.bar = false; layout(); };
  $('go').onclick = play; $('next').onclick = () => { stop(); show.finish(); step(1); }; $('prev').onclick = () => { stop(); step(-1); }; $('last').onclick = goLive;
  $('rand').onclick = () => { stop(); goto(dice(60), { ms: 300 }); };
  const spd = () => $('speed').textContent = '×' + SPEED[S.speed]; spd(); $('speed').onclick = () => { S.speed = (S.speed + 1) % SPEED.length; spd(); if (timer) { stop(); play(); } };
  let raf = 0; $('scrub').oninput = e => { stop(); const i = +e.target.value; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => goto(range().at(i))); };
  $('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) Panel.readCsv(f); };
  chart.onHover = legend; chart.onSize = () => { closePop(); if (G && !chart.cross) legend(null); }; chart.onTap = tap; chart.onGrab = closePop;
  chart.extra = p => p.y > chart.head ? [] : [...$('legend').querySelectorAll('[data-w]')].map(e => { const r = e.getBoundingClientRect(), s = $('stage').getBoundingClientRect(), u = chart.u; return { x: (r.left - s.left) / u, y: (r.top - s.top) / u, w: r.width / u, h: r.height / u, word: [[e.dataset.w]] }; }).filter(q => q.w);      // แถบราคามุมบนก็แตะได้
  addEventListener('pointerdown', e => { if (pop && e.target.closest && !e.target.closest('#stage,#word')) closePop(); });
  $('word').onpointerdown = () => { popDown = true; };
  $('word').onclick = e => { if (!e.detail || popDown && (e.target.closest('button') || !String(getSelection()))) closePop(); popDown = false; };      // แตะที่ป๊อปอัปก็ปิด เว้นคลิกหลงจากนิ้วที่เพิ่งแตะป้ายบนกราฟ (นิ้วนั้นไม่ได้เริ่มกดที่นี่)
  let from = 'plan';                                           // หน้าที่เปิดอยู่ก่อนดูคีย์ลัด
  // คีย์ลัดดูจากตำแหน่งปุ่ม (e.code) จึงใช้ได้ทั้งตอนเปิดแป้นไทยและอังกฤษ
  const KEY = { KeyA: 'ai', KeyW: 'wave', KeyB: 'big', KeyI: 'ind', KeyL: 'lab', KeyP: 'dock', KeyR: 'when', End: 'last', Delete: 'wipe', Backspace: 'wipe', Slash: 'keys' };
  addEventListener('keydown', e => {
    const k = e.code, t = e.target; if (e.ctrlKey || e.metaKey || e.altKey || !$('load').hidden || (t.closest && t.closest('input,textarea,select'))) return;
    if (k === 'Escape' && pop) { closePop(); return e.preventDefault(); }
    if (k === 'Space' || k === 'Enter') { if (k === 'Enter' || (t.closest && t.closest('button,summary'))) return; play(); }
    else if (KEY[k]) { if (e.repeat || $(KEY[k]).hidden) return; $(KEY[k]).click(); }
    else if (k === 'KeyM') { if (!e.repeat) toggle('rsi'); }
    else if (k === 'KeyD' || k === 'KeyN') { if (!e.repeat) open(k === 'KeyD' ? 'radar' : 'news'); }
    else if (k === 'KeyS') { const L = Object.keys(SYM), n = L[(L.indexOf(goal().sym) + 1) % L.length]; if (!e.repeat) pick(n, goal().tf); }
    else if (/^(Digit|Numpad)[1-9]$/.test(k)) { const n = steps()[k.slice(-1) - 1]; if (n && n !== goal().tf) pick(goal().sym, n); }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { const d = k === 'ArrowLeft' ? -1 : 1; if (S.bar) { stop(); if (d > 0) show.finish(); step(d); } else { chart.l += d * chart.pw / chart.bw * 0.1; chart.fit = null; chart.bound(); chart.scale(false); chart.redraw(); } }
    else if (k === 'Equal' || k === 'NumpadAdd') chart.zoom(chart.pw, 1.2); else if (k === 'Minus' || k === 'NumpadSubtract') chart.zoom(chart.pw, 1 / 1.2); else if (k === 'Digit0' || k === 'Numpad0' || k === 'Home') chart.auto();
    else if (k === 'Escape') { if (show.busy) show.finish(); else if (timer) stop(); else if (!desk() && S.open) shut(); else if (S.view === 'keys') open(from); else if (shown() && !$('back').hidden) $('back').click(); else return; }
    else return; closePop(); e.preventDefault();
  });
  addEventListener('click', e => { const b = e.detail && document.activeElement; if (b && b.tagName === 'BUTTON' && matchMedia('(hover:hover)').matches) b.blur(); });      // คลิกด้วยเมาส์แล้วเว้นวรรคต้องเล่นกราฟ ไม่ใช่กดปุ่มเดิมซ้ำ
  addEventListener('online', () => { if (Live.can && !line && Live.state === 'off' && !S.bar) goLive(); });
  addEventListener('resize', () => { layout(); view(); });
}
function logo(id, s) { const g = $(id).getContext('2d'); critter(g, 'swing', s * 0.54, s * 0.55, s * 0.6, 999, 1); }

async function start(d) {
  try { const p = JSON.parse(localStorage.getItem('songgraph') || '{}'); if (p.v > 1) S.ind = p.v > 2 ? {} : { news: true }; for (const k of ['tf', 'sym', 'ind', 'spread', 'lot', 'off', 'wide', 'cut']) if (p[k] != null) S[k] = typeof p[k] === 'object' ? Object.assign(S[k], p[k]) : p[k]; } catch (e) { /* ใช้ค่าเริ่มต้น */ }
  if (d && d.S) Object.assign(S, d.S, d.S.sym === 'csv' ? { sym: 'xau', tf: 300 } : {}); if (!SYM[S.sym]) S.sym = 'xau'; delete S.ind.quiz; S.live = S.bell = false; if (!Live.can) S.off = {}; Live.trades(!!S.ind.big);
  logo('logo', 102); logo('loadpic', 288);
  chart = new window.Chart($('stage'), $('base'), $('over')); chart.setGaps(50, 16); show = new window.Show(chart); chart.painters.push(marks);
  Object.assign(window.App, { chart, show }); wire(); menus(); let h;
  try { await need('base', n => $('loadtext').textContent = `กำลังโหลดราคาจริงย้อนหลัง 60 วัน ${kb(n)}`); if (S.tf === 60) await need('one'); if (S.ind.big) await need('big'); h = hist(S.sym); if (S.tf >= DAY) await h; }
  catch (e) { $('loadtext').textContent = 'โหลดราคาไม่สำเร็จ '; $('loadtext').append(el('button', { class: 'btn main', onclick: () => location.reload() }, 'ลองอีกครั้ง')); return; }
  if (!steps().includes(S.tf)) S.tf = 300; const r = range(); S.time = Live.can ? r.at(r.hi) : clamp(S.time, r.at(r.lo), r.at(r.hi)); build(); draw(); plain(); look(); $('load').hidden = true; card(); layout(); view();
  if (document.fonts) document.fonts.ready.then(() => chart.redraw());
  const kind = d && d.kind, first = () => { if (!A) (RUN[kind] || ai)({ stay: !!kind || S.view !== 'plan', quick: !!kind }); };      // เปิดหน้าอื่นไว้ก่อนวิเคราะห์ครั้งแรกเสร็จ ไม่ดึงกลับมาหน้าแผน
  if (Live.can) { const p = goLive(); await Promise.race([p, sleep(5000)]); first(); p.then(first); } else { await Promise.all([h, sleep(document.hidden ? 0 : 350)]); first(); } Panel.findClaude(); setTimeout(arm, 1500);
}
window.App = { S, DB, SYM, TEAM, E, arm, sweep, visit, get found() { return found; }, get armed() { return armed; }, get G() { return G; }, get A() { return A; }, get V() { return V; }, sym, px, tx, when, el, face, icon, toast, save, kb, tfName, base, range, study, short, year, series, ai, wave, fork, twin, quiz, drop, track, timeline, above, held, barAt, FATE, HIT, chase, dice, goto, step, play, stop, get playing() { return !!timer; }, pick, toggle, addCsv, open, view, card, layout, desk, docked, look, plain, draw, goLive, bell, match, off: () => off(S.sym, base().src), get line() { return line; }, $ };
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ S: Object.assign({}, S), kind: A && A.kind }));
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data || {});
})();
