/* app.js — แกนของหน้า: โหลดราคา, ตามราคาสด, ย้อนเวลา, สั่ง AI วาด, การ์ดสรุป และปุ่มทั้งหมด
 * แผงรายละเอียดอยู่ใน panel.js · ทุกอย่างอิงเวลา S.time ("ตอนนี้" ของกราฟ) และเห็นเฉพาะแท่งที่ปิดแล้ว ณ เวลานั้น
 */
(function () {
'use strict';
const E = window.Engine, { COL, clamp, MON } = window.UI, { critter, TEAM, Build, Panel, Live, News, Mind } = window;
const $ = id => document.getElementById(id), sleep = ms => new Promise(r => setTimeout(r, ms));

const SITE = 'https://blackwingx007.github.io/Claude_god_graph/';      // เว็บที่มีราคาสด
const SYM = Object.assign({}, window.List), FILE = Date.UTC(2027, 0, 1) / 1000;      // เหรียญกับหุ้นทั้งหมดจาก list.js บวกไฟล์ของผู้ใช้ · FILE = เวลาที่ไฟล์ราคาแนบมาจบ
const has = s => !!SYM[s] && (Live.can || !SYM[s].web);        // หน้าใน Claude ไม่มีเน็ต เปิดได้เฉพาะตัวที่มีไฟล์แนบ
const TF = { 60: ['1m', '1 นาที'], 300: ['5m', '5 นาที'], 900: ['15m', '15 นาที'], 1800: ['30m', '30 นาที'], 3600: ['1h', '1 ชั่วโมง'], 14400: ['4h', '4 ชั่วโมง'], 86400: ['1D', '1 วัน'], 604800: ['1W', '1 สัปดาห์'] }, DAY = 86400, WEEK = 604800;
const SPEED = [1, 3, 10];

const S = { sym: 'xau', tf: 300, time: FILE, live: false, ind: { rsi: true, news: true }, spread: { xau: 0.3 }, venue: {}, fee: {}, star: ['xau', 'btc'], tabs: ['xau', 'btc', 'eth', 'nvda', 'sol'], off: {}, lot: { bal: '1000', risk: '1' }, view: 'plan', open: false, wide: false, bar: false, speed: 1, bell: false, hear: false, mind: { ring: [], note: [] }, cut: 'utc', ses: 'ny' };      // bell = เปิดเสียงเตือนอยู่ hear = เปิดไว้ครั้งก่อน, mind = ราคาที่ตั้งเตือนกับไม้ที่จด (mind.js), cut = ทองกับเหรียญตัดวันแบบไหน, ses = หุ้นนับสูงต่ำของวันเฉพาะตอนตลาดเปิด (ny) หรือทั้ง 24 ชั่วโมง (utc)
const DB = {};                                                 // DB[สินทรัพย์] = { base แท่ง 5 นาที, one แท่ง 1 นาที, day แท่งวัน, big, year }
let G = null;                                                  // ชุดที่แสดงอยู่: { D, K, end }
let A = null;                                                  // ผลงาน AI ที่อยู่บนกราฟ: { kind: 'ai' | 'wave' | 'fork' | 'twin', … }
let V = null, timer = 0, job = 0, chart, show;

/* ---------- ตัวช่วยแสดงผล ---------- */
const sym = () => SYM[S.sym];
/* แถบบนหัว: โชว์ตัวที่ใช้ล่าสุดเท่าที่จอมีที่ ตัวที่เพิ่งเลือกเข้าแทนตัวที่ไม่ได้ใช้นานสุด ตรงตำแหน่งเดิม แท็บอื่นจึงไม่ขยับ */
const used = {}; let turn = 0;
const room = () => desk() ? innerWidth < 720 ? 1 : innerWidth < 1080 ? 2 : innerWidth < 1280 ? 3 : innerWidth < 1500 ? 4 : 5 : innerWidth < 350 ? 1 : 2, tabs = () => S.tabs.filter(has).slice(0, room());
function front(s) {
  used[s] = ++turn; const L = S.tabs = S.tabs.filter(has), n = Math.min(room(), Math.max(L.length, 1)), i = L.indexOf(s); if (i >= 0 && i < n) return;
  const age = k => used[L[k]] || -k; let k = 0; for (let j = 1; j < n; j++) if (age(j) < age(k)) k = j;
  const was = L[k]; if (i >= 0) L[i] = was; else if (was) L.splice(n, 0, was); L[k] = s; L.length = Math.min(L.length, 5);
}
const px = (p, comma) => p.toLocaleString('en-US', { minimumFractionDigits: sym().dec, maximumFractionDigits: sym().dec, useGrouping: comma !== false });
const tx = p => px(p, false);
const signed = v => { const t = Math.abs(v).toFixed(2), z = !+t; return [(z ? '' : v < 0 ? '−' : '+') + t + '%', z ? '' : v < 0 ? 'down' : 'up']; };      // เปอร์เซ็นต์พร้อมเครื่องหมายกับสี ปัดแล้วเป็นศูนย์ไม่มีทั้งสองอย่าง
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
/* ข้อความล่างจอ: ที่ตอบการกดขึ้นทันที ที่แอปเตือนเอง (shout) ต่อคิวกัน มาพร้อมกันกี่เรื่องก็ได้อ่านครบ
 * พับหน้าหรือสลับแท็บอยู่ ค้างไว้จนกลับมาดู · คิวยาวเกิน 4 ทิ้งเรื่องเก่าสุด */
let toastT = 0, loudAt = null; const queue = [];                 // loudAt = คำเตือนที่ขึ้นอยู่ตอนนี้
const toast = (s, go, t2, own) => {                              // go = มีปุ่มให้กดไปดูต่อ จึงค้างไว้นานกว่า · t2 = คำบนปุ่ม · own = แอปเตือนเอง
  const t = $('toast'), hide = () => { clearTimeout(toastT); t.hidden = true; loudAt = null; const q = queue.shift(); if (q) toast(...q, true); };
  const fade = (ms, full) => { clearTimeout(toastT); toastT = setTimeout(() => document.hidden ? fade(1000, full || ms) : full ? fade(full) : hide(), ms); };
  if (loudAt && !own && performance.now() - loudAt.t < 4000) queue.unshift(loudAt.a);      // คำตอบการกดมาทับคำเตือนที่เพิ่งขึ้น เดี๋ยวขึ้นให้ใหม่
  loudAt = own ? { a: [s, go, t2], t: performance.now() } : null;
  t.replaceChildren(el('span', {}, s), go ? el('button', { onclick: () => { hide(); go(); } }, t2 || 'เปิดดู') : ''); t.hidden = false; fade(go ? 12000 : 3400);
};
const shout = (s, go, t2) => { ring(s); if (!loudAt) return toast(s, go, t2, true); queue.push([s, go, t2]); if (queue.length > 4) queue.shift(); };
// เปิดครั้งแรก: บอกครั้งเดียวว่าป้ายบนกราฟแตะอ่านได้ · เบราว์เซอร์ที่ไม่ให้จำอะไรก็ไม่บอก จะได้ไม่ขึ้นทุกครั้งที่เปิด
function hint() { const k = 'songgraph-tip'; try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); if (!localStorage.getItem(k)) return; } catch (e) { return; } if ($('toast').hidden) toast(`${matchMedia('(hover:hover)').matches ? 'คลิก' : 'แตะ'}ป้ายไหนบนกราฟก็ได้ เพื่ออ่านความหมาย`); }
/* ตอนปิดหรือพับหน้า เก็บแค่ว่าเฝ้าถึงแท่งไหนแล้ว ไม่แตะค่าอื่นที่แท็บอื่นอาจเพิ่งเปลี่ยน
 * stored = ของที่เก็บไว้ เฉพาะเมื่อปรับราคาให้ตรงโบรกไว้เท่ากัน (ราคาที่ตั้งเตือนเก็บเป็นหน่วยหลังปรับ เอามาปนกันไม่ได้) */
const stored = () => { try { const o = JSON.parse(localStorage.getItem('songgraph')); return o && JSON.stringify(o.off || {}) === JSON.stringify(S.off) ? o : null; } catch (e) { return null; } };
const jotted = () => { const o = (S.mind.ring.length || S.mind.note.length) && stored(); if (o) try { o.mind = S.mind; localStorage.setItem('songgraph', JSON.stringify(o)); } catch (e) { /* ไม่มีที่เก็บก็ใช้งานได้ */ } };
const save = () => { try { const { sym: a, tf, ind, spread, venue, fee, star, tabs, lot, off, wide, cut, ses, hear, mind } = S; localStorage.setItem('songgraph', JSON.stringify({ v: 4, sym: SYM[a].file ? 'xau' : a, tf: SYM[a].file ? 300 : tf, ind, spread, venue, fee, star, tabs: tabs.filter(k => k !== 'csv'), lot, off, wide, cut, ses, hear, mind })); } catch (e) { /* ไม่มีที่เก็บก็ใช้งานได้ */ } };

/* ---------- ค่าเทรด ----------
 * Binance คิดค่าธรรมเนียมเป็น % ของมูลค่าไม้ ทั้งขาเข้าและขาออก · โบรก MT4 MT5 คิดเป็นสเปรด (หน่วยราคา)
 * อัตราคนทั่วไปแบบกดซื้อขายทันที: เหรียญ 0.05% ต่อข้าง · ทองกับหุ้น 0.04% (โปรที่ยังไม่มีกำหนดเลิก ดูเมื่อ 27 ธ.ค. 2026)
 *   https://www.binance.com/en/support/faq/detail/360033544231 · https://www.binance.com/en/support/announcement/detail/4f406308840549ffb8fdaac9873c25a8 */
const FEE = { coin: 0.05, gold: 0.04, stock: 0.04 }, group = s => SYM[s || S.sym].group;
const venue = s => S.venue[group(s)] || (group(s) === 'gold' || group(s) === 'file' ? 'bro' : 'bin'), fee = s => S.fee[group(s)] != null ? S.fee[group(s)] : FEE[group(s)] || 0.05;
const flat = s => venue(s) === 'bro' && S.spread[s || S.sym] != null ? S.spread[s || S.sym] : null;      // สเปรดที่ผู้ใช้ใส่ไว้ · null = คิดเป็น % ของราคา
const cost = (p, s) => { const k = flat(s); return k != null ? k : p * fee(s) / 50; };                   // ค่าเทรดไปกลับหนึ่งไม้ที่ราคา p เป็นหน่วยราคา
/* ค่าเทรดกินกี่ส่วนของระยะ SL · ครึ่งหนึ่งขึ้นไปไม่เสนอเป็นแผน (บอกเหตุผลไว้ และยังกดดูได้): ย้อนเทรดปี 2024–2026 ไม้แบบนี้ก่อนหักค่าเทรดได้พอๆ กับไม้อื่น จึงขาดทุนตามค่าเทรดทุกกลุ่ม
 * เช่น แผนรอย่อแท่ง 5 นาที คิดค่าเทรด 0.1% ไปกลับ: BTC ETH ทอง 6,306 จาก 11,993 ไม้ อีก 40 เหรียญ 11,570 จาก 149,398 ไม้ หุ้น 25,608 จาก 59,266 ไม้ เฉลี่ยเสียตั้งแต่ 0.5R ขึ้นไปต่อไม้ */
const tight = (p, s) => cost(p.entry, s) / p.risk, dear = (p, s) => tight(p, s) >= 0.5, offer = (plans, s) => E.best(plans.filter(p => !dear(p, s)));

/* ---------- ข้อมูลราคา ---------- */
const VER = '';                                                // ตัวสร้างเว็บใส่เลขรุ่นของไฟล์ราคาตรงนี้ (?d=…)
async function get(url, say) {                                 // window.EARLY = ไฟล์แรกที่หัวหน้าเว็บขอไว้ก่อนโค้ดพวกนี้มาถึง
  const u = url + VER, e = window.EARLY, r = await (e && e.u === u ? (window.EARLY = null, e.r.then(r => r.ok ? r : fetch(u), () => fetch(u))) : fetch(u)); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body) return r.text();
  const rd = r.body.getReader(), dec = new TextDecoder(); let s = '', n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) return s + dec.decode(); n += value.length; s += dec.decode(value, { stream: true }); if (say) say(n); }
}
/* ไฟล์ของหน้านี้: บรรทัดแรกบอกเวลาเริ่ม ขนาดแท่ง และจำนวนทศนิยมของราคากับวอลุ่ม แล้วหนึ่งคอลัมน์ต่อบรรทัดเป็นจำนวนเต็ม
 * เปิด−ปิดแท่งก่อน · ไส้บน · ไส้ล่าง · ปิด−เปิด · วอลุ่ม · วอลุ่มฝั่งซื้อ (เก็บเป็นส่วนต่าง ไฟล์เล็กลงเกือบครึ่ง) · ไม่มีช่วงที่ขาด จึงไม่ต้องเก็บเวลา */
function parse(s) {
  const [h, ...L] = s.split('\n'), g = k => +new RegExp(` ${k}=(\\d+)`).exec(h)[1], t0 = g('start'), step = g('step'), P = 10 ** g('dec'), V = 10 ** g('vol');
  const [o, u, d, b, v, w] = L.map(x => x.split(',')), n = o.length, C = [0, 1, 2, 3, 4, 5, 6].map(() => new Float64Array(n));
  for (let i = 0, p = 0; i < n; i++) { const x = p + +o[i], c = x + +b[i]; C[0][i] = t0 + i * step; C[1][i] = x / P; C[2][i] = (Math.max(x, c) + +u[i]) / P; C[3][i] = (Math.min(x, c) - d[i]) / P; C[4][i] = c / P; C[5][i] = v[i] / V; C[6][i] = w[i] / V; p = c; }
  return { D: E.series(...C), step };
}
// แท่งวันที่ใช้บอกทิศ 28 วัน: ต้องมาจากแหล่งเดียวกับแท่งเล็กและเวลาต่อกัน ไม่มีก็คืน null ไม่เดา · ไฟล์ของผู้ใช้รวมแท่งวันจากไฟล์นั้นเอง
const daily = b => b.of ? joined(b.of) ? DB[b.of].day.D : null : b.step > DAY ? null : b.step === DAY ? b.D : b.dd || (b.dd = E.resample(b.D, DAY));
const ready = (b, D) => { const K = E.prepare(D); K.day = () => daily(b); return K; };
const prep = b => { if (b.of && SYM[b.of].group === 'stock') b.cut = E.unsplit(b.D); b.K = ready(b, b.D); b.tf = {}; b.an = b.rec = null; return b; };
const forget = d => { for (const b of [d.base, d.one, d.day]) if (b) { b.st = b.an = null; for (const k in b.tf) b.tf[k].an = null; } };      // แท่งวันเพิ่งมาหรือเปลี่ยน ผลที่คิดไว้ก่อนหน้าต้องคิดใหม่
const COLS = ['t', 'o', 'h', 'l', 'c', 'v', 'b'], fin = b => b.D.t[b.D.n - 1] + b.step, part = (D, i, j) => E.series(...COLS.map(k => D[k].slice(i, j))), rowsOf = D => D.t.map((t, i) => COLS.map(k => D[k][i]));      // fin = เวลาที่แท่งสุดท้ายปิด
const move = (b, k) => { if (k) { for (const f of ['o', 'h', 'l', 'c']) { const a = b.D[f]; for (let i = 0; i < a.length; i++) a[i] += k; } b.D = E.series(...COLS.map(f => b.D[f])); } return b; };      // ขยับราคาทั้งชุดให้ตรงโบรก · D ตัวใหม่ ผลที่จำไว้ตาม D เดิมจึงไม่ถูกใช้ต่อ
const kb = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.round(n / 1e3) + ' KB';
const blank = (s, step, src) => ({ step, src, of: s, D: E.series(...COLS.map(() => new Float64Array(0))) }), stale = () => Live.can && Live.now() - FILE > 55 * DAY;      // stale = ไฟล์แนบเก่าจนต้องโหลดใหม่ทั้งช่วงอยู่ดี
async function fetched(s, step) { const r = await Live.grab(s, step, KEEP[step]), b = blank(s, step, r.src.id); push(b, r.rows.map(x => shift(x, s, r.src.id))); return b; }      // แท่งล่าสุดจาก Binance ใช้กับตัวที่ไม่มีไฟล์แนบ
async function need(what, say, s) {                            // โหลดเฉพาะตอนที่ต้องใช้
  s = s || S.sym; const d = DB[s] || (DB[s] = {}), m = SYM[s], f = 'data/' + s, fit = b => { b.src = 'fut'; b.of = s; b.file = true; return prep(move(b, S.off[s])); };
  const load = async (file, step) => { if (m.web || !file) return fetched(s, step); if (stale()) try { return await fetched(s, step); } catch (e) { /* ต่อไม่ได้ก็ใช้ไฟล์ */ } return fit(parse(await get(f + file, say))); };
  if (what === 'base' && !d.base) { const b = await load('-5m.txt', 300); d.base = d.base || b; d.first = d.base.file ? d.base.D.t[0] : null; }
  if (what === 'one' && !d.one) { const b = await load(m.full && '-1m.txt', 60); d.one = d.one || b; }
  if (what === 'big' && !d.big) d.big = !m.full || Live.src && Live.src.id === 'spot' ? [] : (await get(f + '-big.csv', say)).trim().split('\n').slice(1).map(l => { const [t, p, q, s_] = l.split(',').map(Number); return { t, p: p + (S.off[s] || 0), q, s: s_ }; });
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
      const t = d.base.src, m = SYM[s]; let b;
      if (t === 'spot' || m.web) { b = blank(s, DAY, t); push(b, (await Live.bars(s, DAY, t === 'spot' ? m.day0 : m.first, t)).map(x => shift(x, s, t))); }
      else { b = move(parse(await get(`data/${s}-1d.txt`, say)), off(s, t)); b.src = t; b.of = s; prep(b); } d.day = b;
    }
    if (!roll(d.day, d.base)) { const t = d.day.src; push(d.day, (await Live.bars(s, DAY, fin(d.day), t)).map(x => shift(x, s, t))); }
    if (SYM[s].group === 'stock' && Live.can) await mend(s, d.day);
  })();
  try { await d.wait; } finally { d.wait = null; forget(d); }
}
async function mend(s, y) {                                    // หุ้นแตกพาร์กลางวัน: แท่งของวันนั้นมีราคาสองหน่วยปนกัน ต้องรวมใหม่จากแท่ง 5 นาทีของวันนั้น
  const seen = y.seen || (y.seen = new Set()); let hit = false;
  for (let i = y.D.n - 1; i >= 0; i--) {
    const D = y.D, t = D.t[i]; if (D.h[i] < 1.35 * D.l[i] || seen.has(t)) continue; seen.add(t);
    try { const r = await Live.bars(s, 300, t, y.src, t + DAY); if (r.length > 1 && E.mend(D, i, E.series(...COLS.map((_, k) => Float64Array.from(r, x => x[k]))))) hit = true; }
    catch (e) { seen.delete(t); if (E.split(D.o[i], D.c[i])) { y.D = part(D, i + 1, D.n); prep(y); throw e; } }      // ซ่อมไม่ได้ ตัดช่วงก่อนแตกพาร์ทิ้ง ดีกว่าใช้ราคาคนละหน่วย
  }
  if (hit) prep(y);
}
async function refill(s, ok) {                                  // แท่ง 5 นาทีของ s ที่ปิดไปแล้วจนถึงตอนนี้ จากแหล่งที่ใช้อยู่ · ขาดเกิน 60 วันหรือคนละแหล่ง = เอาชุดใหม่ทั้งชุด
  const d = DB[s], b = d.base, at = () => (Live.best(s) || {}).id, t = at(); if (!t) throw new Error('ยังไม่ได้ต่อ'); if (b.src === t && Live.now() < fin(b) + 302) return;      // แท่งถัดไปยังไม่ปิด
  const lo = E.slot(Live.now(), 300) - KEEP[300] * 300, a = b.src === t ? Math.max(fin(b), lo) : lo, r = await Live.bars(s, 300, a, t); if (!ok() || at() !== t) return;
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
// ขนาดแท่งที่ตัวนี้เปิดได้: แท่ง 1 นาทีของตัวที่ไม่มีไฟล์ต้องต่อเน็ต · กราฟสัปดาห์ต้องมีแท่งวันอย่างน้อยหนึ่งปี (หุ้นเพิ่งเริ่มมีราคาบน Binance ปี 2026)
const aged = s => DB[s] && DB[s].day ? DB[s].day.D.n : ((Live.can ? Live.now() : FILE) - SYM[s].first) / DAY;
const steps = s => { s = s || S.sym; if (s !== 'csv') return [60, 300, 900, 3600, 14400, DAY, WEEK].filter(x => !(x === 60 && !Live.can && !SYM[s].full) && !(x === WEEK && aged(s) < 365)); const { D, step } = DB.csv.base; return [step, ...[60, 300, 900, 3600, 14400, DAY, WEEK].filter(x => x > step && x % step === 0 && (x < DAY || D.t[D.n - 1] - D.t[0] > 25 * x))]; };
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
    const old = move(parse(await get(`data/${s}-5m-old.txt`, n => say('โหลดแล้ว ' + kb(n)))), S.off[s]).D, D = d.base.D, join = k => { const r = new Float64Array(old.n + D.n); r.set(old[k]); r.set(D[k], old.n); return r; };
    d.all = E.series(...COLS.map(join));
  }
  say('กำลังทดสอบทีละแท่ง');
  d.year[tf] = await new Promise(ok => {
    const day = joined(s) ? d.day.D : null, local = () => setTimeout(() => { const K = E.prepare(tf === 300 ? d.all : E.resample(d.all, tf)), Y = day || E.resample(d.all, DAY); K.day = () => Y; ok(E.study(K)); }, 30);
    try {
      const w = new Worker('worker.js'); w.onerror = () => { w.terminate(); local(); };
      w.onmessage = e => { if (e.data.done) { w.terminate(); ok(e.data.done); } else say(`ทดสอบไปแล้ว ${Math.round(e.data.p * 100)}%`); };
      w.postMessage({ id: 1, D: d.all, sec: tf, step: 300, day });
    } catch (e) { local(); }
  });
}

/* ---------- ผลหลังล็อกกฎ ----------
 * จุดเข้า SL และเป้าของแผนไม่ได้แก้อีกเลยตั้งแต่วันก่อน LOCK ไม้ที่เกิดตั้งแต่ LOCK จึงเป็นของที่กฎไม่เคยเห็น · นับทุกแผนที่แอปเสนอบนตัวที่ติดดาวกับตัวที่เปิดอยู่ ทีละหนึ่งไม้ต่อกราฟ ไม่เลือก
 * คำนวณครั้งละไม่เกินเวลา ms หน้าจอจะได้ไม่ค้าง left = เหลืออีกกี่กราฟ เรียกซ้ำจนหมด */
const LOCK = Date.UTC(2026, 11, 28) / 1000, FRAMES = [300, 900, 3600, 14400];
function record(ms) {
  const stop_ = performance.now() + ms, who = [], off = []; let T = [], from = LOCK, at = 0, left = 0;
  for (const s of crew()) {
    const b = s !== 'csv' && DB[s] && DB[s].base; if (!b || !DB[s].day) { if (s !== 'csv') off.push(s); continue; } who.push(s); at = Math.max(at, fin(b));
    for (const tf of FRAMES) {
      const X = full(b, tf), D = X.D, n = closed(D, tf, fin(b)) + 1, k = [n, flat(s), fee(s)].join(), i = Math.max(E.from(D, LOCK - tf), E.start(n));
      if (!X.rec || X.rec.k !== k) {
        if (performance.now() > stop_) { left++; continue; } const K = n < D.n ? Object.assign({}, X.K, { D: Object.assign({}, D, { n }) }) : X.K;
        X.rec = { k, t0: i < n ? D.t[i] + tf : at, T: E.backtest(K, { from: i, to: n - 1, pick: r => offer(r.plans, s) }).map(x => Object.assign(x, { sym: s, tf, t: D.t[x.i] + tf, end: D.t[x.exit] + tf, fee: cost(x.entry, s) / x.risk, open: x.res === 'time' && x.fill + E.HOLD > n - 1 })) };
      }
      from = Math.max(from, X.rec.t0); T = T.concat(X.rec.T);
    }
  }
  return { T: T.filter(x => x.t >= from).sort((a, b) => b.t - a.t), from, at, left, who, off };
}

/* ---------- แชร์ ----------
 * วาดภาพกราฟที่เห็นอยู่พร้อมชื่อ เวลา แผน และที่อยู่เว็บ ทำในเครื่องทั้งหมด ส่งออกเมื่อผู้ใช้กดแชร์เท่านั้น */
let shot = null;
function photo() {
  closePop(); chart.cross = null; const now = performance.now(); chart.paint(now); chart.paintOver(now);
  const k = chart.dpr, W = chart.base.width, H = chart.base.height, T = Math.round(56 * k), B = Math.round(32 * k), m = 14 * k, c = document.createElement('canvas'), g = c.getContext('2d'), p = A && A.kind === 'ai' && A.plan; c.width = W; c.height = T + H + B;
  const say = (s, x, y, size, col, bold, right) => { g.font = `${bold ? 600 : 500} ${size * k}px ${UI.FONT}`; g.fillStyle = col; g.textAlign = right ? 'right' : 'left'; g.fillText(s, x, y); return g.measureText(s).width; };
  g.fillStyle = UI.COL.bg; g.fillRect(0, 0, W, c.height); g.drawImage(chart.base, 0, T); g.drawImage(chart.over, 0, T); g.textBaseline = 'middle';
  say(`${sym().tab} ${tfName(S.tf)}`, m, 20 * k, 17, UI.COL.ivory, 1); say(px(lastPx()), W - m, 20 * k, 17, UI.COL.ivory, 1, 1);
  const w = say(`${when(S.time)} น.`, m, 42 * k, 12.5, UI.COL.dim), s = p ? `${p.s > 0 ? 'LONG' : 'SHORT'} เข้า ${tx(p.entry)} SL ${tx(p.sl)} TP1 ${tx(p.tp1)}` : ''; g.font = `600 ${12.5 * k}px ${UI.FONT}`; if (s && g.measureText(s).width + w < W - 3 * m) say(s, W - m, 42 * k, 12.5, UI.COL.ink, 1, 1);
  critter(g, 'swing', m + 8 * k, T + H + B / 2, 9 * k, 999, 1); say('ส่องกราฟ AI', m + 22 * k, T + H + B / 2, 12.5, UI.COL.ink, 1); say(location.host + location.pathname.replace(/\/$/, ''), W - m, T + H + B / 2, 12, UI.COL.dim, 0, 1); return c;
}
async function share() {
  stop(); if (show.busy) show.finish(); if (shot) { URL.revokeObjectURL(shot.url); shot = null; } if (!docked() && S.open) { S.open = false; layout(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); chart.resize(); }      // มือถือ: ถ่ายตอนกราฟเต็มจอ
  const blob = await new Promise(r => photo().toBlob(r, 'image/png')), name = `${S.sym}-${tfName(S.tf)}-${new Date((S.time + 25200) * 1000).toISOString().slice(0, 16).replace(/[T:]/g, '-')}.png`; if (!blob) return toast('ทำรูปไม่สำเร็จ ลองอีกครั้ง');
  let can = false, file = null; try { file = new File([blob], name, { type: 'image/png' }); can = !!navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* เครื่องนี้ใช้บันทึกรูปแทน */ }
  shot = { url: URL.createObjectURL(blob), name, file, can, link: linkTo(location.origin + location.pathname, true), text: `${sym().say} ${tfName(S.tf, 1)} ${when(S.time)} น.` }; open('share');
}
async function send() { try { await navigator.share({ files: [shot.file], text: `${shot.text}\n${shot.link}` }); } catch (e) { if (e.name !== 'AbortError') toast('แชร์ไม่สำเร็จ ลองบันทึกรูปแทน'); } }

/* ---------- ราคาสด (เฉพาะเมื่อเปิดนอก Claude) ----------
 * แท่งที่ปิดแล้วต่อท้าย base/one แล้ววิเคราะห์ได้ตามปกติ ส่วนแท่งที่กำลังวิ่งอยู่ใน Live.bar วาดทับและใช้ตามผลแผนเท่านั้น
 */
const KEEP = { 60: 7200, 300: 17280 };                         // จำนวนแท่งที่ควรมี: 1m = 5 วัน, 5m = 60 วัน
const STATE = { wait: 'กำลังต่อ', on: 'สด', poll: 'สด', lost: 'ต่อใหม่' };
let line = null, fat = null, alarm = null, seen = 0, fell = false;      // line = ชุดที่กำลังตาม { sym, step, b, src } · fell = อยากดูสดแต่ต่อไม่ได้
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
  if (me === job && S.tf >= DAY) await hist(S.sym); if (me !== job) return; if (bad) toast('ต่อราคาสดไม่ได้ ดูราคาย้อนหลังไปก่อน'); goto(Infinity, { ms: 400 }); fell = bad; view(); if (S.tf < DAY) await hist(S.sym);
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
  [z.textContent, z.className] = signed(k * 100); const t = S.live ? `${px(c)} ${sym().tab} · ส่องกราฟ AI` : 'ส่องกราฟ AI'; if (document.title !== t) document.title = t;
}
function pulse() {                                             // ปุ่มเวลา: "สด" หรือเวลาที่กำลังดูอยู่
  const b = $('when'), s = S.live || Live.state === 'wait' ? Live.state : '', y = when(S.time, 1), t = STATE[s] || (S.tf >= DAY && /\d{4}$/.test(y) ? y : when(S.time, 0, null, 1)); b.dataset.s = STATE[s] ? s : ''; b.lastElementChild.textContent = t;
  b.setAttribute('aria-label', STATE[s] ? `ราคา${t} แตะเพื่อย้อนเวลา` : `ย้อนเวลา ตอนนี้ดูอยู่ที่ ${t}`); document.body.classList.toggle('live', Live.can && S.sym !== 'csv');
}
const BELL = { in: 'ถึงจุดเข้าแล้ว', tp1: 'ถึง TP1 แล้ว', tp2: 'ถึง TP2 จบแผน', sl: 'โดน SL จบแผน', ran: 'วิ่งไปเป้าโดยไม่ย่อมาให้เข้า', miss: `ครบ ${E.WAIT} แท่งแล้วไม่ได้เข้า ยกเลิกแผน` }, OVER = ['tp2', 'sl', 'ran', 'miss'];
function watch() {                                             // แผนเปลี่ยนขั้นระหว่างดูสด: บอกครั้งเดียวต่อขั้น
  const t = track(); show.fade = t && (t.st === 'miss' || t.st === 'ran') ? 'plan' : null;                     // แผนที่ยกเลิกแล้วจางลง
  if (!t || !S.live) return; if (t.st === 'tp1' && !A.hit) A.hit = t.t1; if (OVER.includes(t.st)) A.done = t;       // จบแล้วคือจบ ไม่เปลี่ยนผลย้อนหลัง
  if (A.st && A.st !== t.st && BELL[t.st] && !(A.plan.now && t.st === 'in')) { const s = `${sym().tab} ${t.st === 'sl' && t.t1 ? 'ถึง TP1 แล้วกลับมาโดน SL' : BELL[t.st]}`; shout(s); } A.st = t.st;
}
// ดูสดอยู่แล้วยังไม่มีแผน หรือแผนเดิมจบไปแล้ว: แท่งปิดทีไรคิดใหม่เงียบๆ เจอแผนใหม่ค่อยบอก ไม่วาดทับกราฟที่กำลังดูอยู่
function seek() {
  if (!S.live || !A || A.kind !== 'ai' || !A.ready || A.plan && !A.done) return; const p = offer(E.analyze(G.K, G.end).plans), was = A.next; A.next = p;
  if (p && !(was && was.s === p.s)) { const s = `${sym().tab} มีแผนใหม่ ${p.s > 0 ? 'LONG' : 'SHORT'}`; shout(s); }
  if (!p !== !was && shown() && S.view === 'plan' && !$('view').contains(document.activeElement)) view();
}
// iPhone ปิดเสียงเว็บตามสวิตช์โหมดเงียบ ตอนดังจึงขอเล่นแบบเสียงสื่อ (Safari 17 ขึ้นไป) เสร็จแล้วคืน เพลงที่เปิดอยู่จะได้เล่นต่อ
const loud = on => { try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (e) { /* ใช้แบบปกติ */ } };
function ring(s) {
  if (!S.bell) return; if (alarm) { loud(true); setTimeout(loud, 1500, false); if (alarm.state !== 'running') alarm.resume(); chime(alarm); }
  try { if (s && document.hidden && window.Notification && Notification.permission === 'granted') new Notification(s, { tag: s }); } catch (e) { /* บางเครื่องไม่รองรับ */ }
}
function chime(c) {
  const t0 = c.currentTime;
  [880, 1175, 1568].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = t0 + i * 0.16; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.36); });
}
const voice = () => { try { alarm = alarm || new (window.AudioContext || window.webkitAudioContext)(); alarm.resume(); return true; } catch (e) { return false; } };
function bell(on) {                                            // ต้องเริ่มจากการกดปุ่ม เบราว์เซอร์จึงยอมให้มีเสียง
  S.bell = S.hear = on; save(); Mind.hush(); if (!on) return; if (!voice()) { S.bell = S.hear = false; save(); Mind.hush(); return toast('เครื่องนี้เล่นเสียงเตือนไม่ได้'); }
  ring(''); try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* ไม่มีก็ใช้เสียงอย่างเดียว */ }
}
function match(v) {                                            // v = ราคาที่เห็นในโบรกตอนนี้, null = เลิกปรับ
  const s = S.sym, src = base().src, was = off(s, src), raw = line && line.sym === s && Live.bar && Live.bar[4]; let k = 0;
  if (v != null) { if (!raw) return 'ราคายังไม่สด ลองใหม่เมื่อด้านบนขึ้นว่า สด'; if (!(Math.abs(v / raw - 1) < 0.02)) return `ไกลจากราคาตลาด (${tx(raw)}) เกินไป ตรวจตัวเลขอีกครั้ง`; k = +(v - raw).toFixed(sym().dec); }
  S.off[tag(s, src)] = k; Mind.move(s, k - was); const d = DB[s], kind = A && A.kind; for (const b of [d.base, d.one, d.day]) if (b && b.src === src) { move(b, k - was); b.st = null; prep(b); } if (d.big) for (const x of d.big) x.p += k - was; d.all = null; d.year = {}; save();
  seen = 0; goto(S.live ? Infinity : S.time); if (RUN[kind]) RUN[kind]({ quick: true, stay: true }); return '';
}
Live.on.state = () => { pulse(); if (G) { legend(null); if (S.view === 'about') view(); } };
Live.on.close = rows => { if (!line) return; push(line.b, rows.map(x => shift(x, line.sym))); Mind.see(line.sym, rows.map(x => shift(x, line.sym)), line.step, true); const d = DB[line.sym]; if (line.b.cut > 1 || line.b.cut < 1) { if (tied()) drop(); }      // เพิ่งแตกพาร์ เส้นที่ AI วาดไว้เป็นราคาหน่วยเก่า
  if (line.b === d.one) roll(d.base, d.one); roll(d.day, d.base); if (tied()) { if (S.live) goto(Infinity, { step: true }); else { build(); draw(); } } if (armed && fin(line.b) % 300 === 0) setTimeout(look2, 3000, true); };      // รอ 3 วินาทีให้ Binance ปิดแท่งของอีกสินทรัพย์เสร็จ
Live.on.big = (s, o, first) => { const L = DB[s] && DB[s].big; if (!L) return; if (first || !fat) L.push(fat = { t: o.t, s: o.s }); fat.p = o.p + off(s, line && line.src.id); fat.q = o.q; if (S.live) chart.redraw(); };
let peek = 0; Live.on.tick = () => {                                // peek = กรอบราคากับโอกาสแตะคิดใหม่จากราคาสดล่าสุดเมื่อไร (ทุก 4 วินาทีก็พอ)
  if (!line) return; if (Live.bar) Mind.see(line.sym, [shift(Live.bar, line.sym)], line.step); if (!S.live) return; const fresh = performance.now() - peek > 4000; chart.now = tip(); if (fresh) { peek = performance.now(); follow(true); } chart.scale(false); chart.redraw(); if (!chart.cross) legend(null); price(); watch(); if (judge() && A.kind === S.view) view(); card(); if (A && A.kind === 'ai' && shown() && S.view === 'plan') { Panel.fate(); if (fresh) Panel.far(); }
};
setInterval(() => { if (chart && S.live && !document.hidden) chart.redraw(); }, 1000);      // ตัวนับถอยหลังเดินแม้ราคานิ่ง

/* ---------- เรดาร์: ไล่ดูทุกกราฟว่าที่ไหนมีแผนที่ยังเข้าได้ ----------
 * ใช้แท่ง กฎ และแท่งที่ยังไม่ปิดชุดเดียวกับหน้ากราฟ แผนที่บอกจึงเป็นแผนเดียวกับที่เห็นเมื่อเปิดกราฟนั้น · คำนวณในเครื่องทั้งหมด
 * ดูตัวที่ติดดาวไว้กับตัวที่เปิดอยู่ ตัวที่ไม่ได้เปิดโหลดตามหลังทีละตัวเมื่อวิเคราะห์ครั้งแรกเสร็จ ตอนสดเติมทุก 5 นาทีตัวละหนึ่งคำขอ
 */
const told = new Set(), STARS = 8, crew = () => S.sym === 'csv' ? ['csv'] : [...new Set([S.sym, ...S.star.filter(has)])];
let armed = false, swept = 0, later = 0, found = { L: [], off: [], n: 0, dear: 0, T: 0, busy: false }, wingJob = null;      // found = ผลล่าสุด: L แผนที่เจอ, off สินทรัพย์ที่ยังไม่มีราคาล่าสุด, n จำนวนกราฟที่ดู, dear กี่กราฟที่แผนไม่คุ้มค่าเทรด, T ข้อมูลถึงเวลาไหน, busy กำลังโหลด
function scan() {
  const L = [], off = []; let n = 0, dear_ = 0, at = Infinity;
  for (const s of crew()) {
    const b = DB[s] && DB[s].base, T = b && (S.live && s !== S.sym ? fin(b) : S.time); if (!b || (S.live ? Live.now() - T : T - fin(b)) > 900) { off.push(s); continue; }      // ช้าเกิน 15 นาทีไม่เอามาบอก
    at = Math.min(at, T);
    for (const tf of steps(s)) {
      if (tf > DAY || tf < 300 && s !== 'csv') continue; const r = range(s, tf); if (T < r.at(r.lo)) continue;
      const X = full(base(s, tf), tf), end = closed(X.D, tf, T); if (!X.an || X.an.end !== end) X.an = { end, plans: E.analyze(X.K, end).plans }; n++;
      const P = alive(X.an.plans, tip(s, tf, T, end)), p = offer(P, s); if (!p && E.best(P)) dear_++; if (p) L.push({ s, tf, p, t: X.D.t[end] + tf, atr: X.K.A[end] });
    }
  }
  L.forEach(x => Object.assign(x, Panel.rate(x))); L.sort((a, b) => b.ok - a.ok || b.avg - a.avg || b.tf - a.tf); return { L, off, n, dear: dear_, T: n ? at : 0, busy: !!wingJob };
}
const soon = () => { const w = swept + 900 - performance.now(); if (w <= 0) sweep(); else if (!later) later = setTimeout(sweep, w); };      // เล่นย้อนเวลาเร็วๆ ไม่ต้องไล่ดูทุกกราฟทุกแท่ง
function sweep(news) {                                         // news = แท่งเพิ่งปิด ถ้ามีแผนตามแรงเกิดใหม่ที่กราฟอื่นให้บอก
  clearTimeout(later); later = 0; if (!armed || !G) return; found = scan(); swept = performance.now(); marks2(); Panel.radar(); if (news !== true || !S.live) return;
  const L = found.L.filter(x => { const k = [x.s, x.tf, x.t].join(), old = told.has(k); told.add(k); return !old && x.p.now && x.ok && x.tf >= 900 && Live.now() - x.t < 420 && !(x.s === S.sym && x.tf === S.tf); }); if (!L.length) return;
  const x = L[0], s = `${SYM[x.s].tab} ${tfName(x.tf, 1)} มีแผนตามแรง ${x.p.s > 0 ? 'LONG' : 'SHORT'}` + (L.length > 1 ? ` และอีก ${L.length - 1} กราฟ` : ''); shout(s, () => L.length > 1 ? open('radar') : visit(x.s, x.tf));
}
function marks2() {                                            // จุดเล็กบนปุ่มขนาดแท่งและปุ่มสินทรัพย์: กราฟนั้นมีแผนที่ผลสอบได้กำไร
  const L = A && A.kind === 'quiz' ? [] : found.L.filter(x => x.ok), me = goal().sym, put = (b, v, t) => { b.dataset.p = v; b.setAttribute('aria-label', t); };
  for (const b of $('tf').children) { const x = L.find(x => x.s === me && x.tf === +b.dataset.k); put(b, x ? x.p.s > 0 ? 'L' : 'S' : '', `${tfName(+b.dataset.k)} ${tfName(+b.dataset.k, 1)}` + (x ? ` มีแผน ${x.p.s > 0 ? 'LONG' : 'SHORT'}` : '')); }
  const see = [...$('sym').children]; for (const b of see) { const x = b.dataset.k !== me && L.find(x => x.s === b.dataset.k); put(b, x ? 'any' : '', SYM[b.dataset.k].tab + (x ? ` มีแผนที่กราฟ ${tfName(x.tf, 1)}` : '')); }
  const far = L.find(x => x.s !== me && !see.some(b => b.dataset.k === x.s)); put($('more'), far ? 'any' : '', 'เลือกเหรียญและหุ้น' + (far ? ` ${SYM[far.s].tab} มีแผนที่กราฟ ${tfName(far.tf, 1)}` : ''));
}
function wing(news) {                                          // ราคาของตัวที่ติดดาวแต่ไม่ได้เปิดอยู่ ให้พอสำหรับเรดาร์ โหลดทีละตัว ได้ตัวไหนขึ้นตัวนั้นก่อน
  if (S.sym === 'csv') return Promise.resolve(); if (wingJob) return wingJob; const done = new Set();
  return (wingJob = (async () => {
    try { for (let s; (s = crew().find(k => k !== S.sym && !done.has(k)));) { done.add(s); try { await need('base', null, s); if (Live.can && Live.best(s)) await refill(s, () => !(line && line.sym === s)); await days(s); } catch (e) { /* บอกในหน้าเรดาร์ว่าตัวไหนยังไม่มีราคา */ } sweep(news); await sleep(0); } }
    finally { wingJob = null; }
  })());
}
const look2 = news => wing(news).then(() => sweep(news), () => sweep(news));
function arm(all) { armed = true; const job = (all || !(navigator.connection && navigator.connection.saveData)) && look2(); sweep(); return job; }      // โหมดประหยัดเน็ต: โหลดตัวอื่นเมื่อเปิดหน้าเรดาร์เท่านั้น
function star(s) {                                             // ติดหรือเอาดาวออก · true = ทำแล้ว
  const on = !S.star.includes(s); if (on && S.star.filter(has).length >= STARS) { toast(`ติดดาวได้ไม่เกิน ${STARS} ตัว เอาดาวตัวอื่นออกก่อน`); return false; }
  S.star = on ? [...S.star, s] : S.star.filter(k => k !== s); save(); if (armed) { sweep(); look2(); } return true;
}
function tidy() {                                              // เก็บราคาไว้ในเครื่องไม่เกิน 10 ตัว ตัวที่ไม่ได้ใช้นานสุดออกก่อน
  const keep = [S.sym, 'csv', ...S.star, ...tabs()], L = Object.keys(DB).filter(k => !keep.includes(k) && !DB[k].wait).sort((a, b) => (used[a] || 0) - (used[b] || 0)); let n = Object.keys(DB).length; while (n-- > 10 && L.length) delete DB[L.shift()];
}
function take(s) { if (s !== goal().sym) return visit(s, goal().tf); S.view = 'plan'; if (!docked()) S.open = false; layout(); view(); }      // เลือกจากหน้าค้นหา
async function jump(s, tf, t) {                                // ไปกราฟนั้น ณ เวลานั้น แล้ววิเคราะห์ด้วยข้อมูลเท่าที่มีตอนนั้น
  S.view = 'plan'; if (!docked()) S.open = false; layout(); if (s !== S.sym || tf !== S.tf) await pick(s, tf, { fresh: true }); if (S.sym !== s || S.tf !== tf) return; S.bar = true; goto(t, { ms: 300 }); ai({ quick: true }); layout();
}
async function visit(s, tf) {                                  // ไปกราฟที่เรดาร์บอก แล้ววิเคราะห์ทันที
  S.view = 'plan'; if (!docked()) S.open = false; layout(); if (s === S.sym && tf === S.tf) ai({ quick: true }); else await pick(s, tf, { ai: true });
}
function heads() {                                             // ข่าวแรงในอีกไม่เกิน 15 นาที: บอกครั้งเดียว
  const now = Live.now(), q = News.next(now); if (!S.ind.news || !q || q.t - now > 900 || told.has(q.t)) return; told.add(q.t); const m = Math.round((q.t - now) / 60);
  const s = `${m ? `อีก ${m} นาที ` : 'กำลังจะ'}ประกาศ${News.KIND[q.k].name} (${q.k}) ราคามักแกว่งแรง`; shout(s, () => open('news'));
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
  if (S.ind.news && S.sym !== 'csv') s.news = (c, ch, top) => { const t = S.live ? Live.now() : S.time; Build.news(c, ch, top || S.tf > DAY ? [] : News.from(ch.time(Math.floor(ch.l)), ch.time(Math.ceil(ch.r)) + S.tf), t, News.next(t), top); };
  if (group() === 'stock' && S.tf <= 3600) s.open = (c, ch) => Build.hours(c, ch);
  if (S.ind.reach && framed()) s.reach = (c, ch) => { const m = ranged(); Build.tides(c, ch, E.tides(m.D, m.o), S.time, A && A.kind === 'ai' && show.on ? null : session(), tx); };      // กรอบที่ AI กางไว้ใช้แทนของรอบนี้
  if (Live.can) s.rings = S.mind.ring.filter(x => x.s === S.sym && !x.end);
  chart.series = s; chart.ind = S.ind; chart.panes(); chart.big = S.ind.big && DB[S.sym].big || [];
}
function draw() {
  const m = sym(), code = tied() ? Live.code(line.src, S.sym) : base().src === 'spot' ? m.spot : m.code; feed(); chart.now = tip(); chart.left = S.live ? left : null;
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
const DOT = { time: ['วันและสัปดาห์', TEAM.time.col], reach: ['กรอบราคา', TEAM.reach.col], ribbon: ['ริบบิ้น EMA', '#f4ead2'], trend: ['เส้นเทรนด์หลัก', '#3ae8cd'], waves: ['คลื่นขอบ', '#f23446'], zones: ['โซนแรงซื้อขาย', '#26c08d'], profile: ['โปรไฟล์วอลุ่ม', '#8fa39c'], big: ['ไม้ใหญ่', '#f078d7'] };
function legend(i) {
  const D = G.D, k = i == null ? chart.last : i, w = chart.now && chart.now.i === k ? chart.now : { o: D.o[k], h: D.h[k], l: D.l[k], c: D.c[k] }, c = w.c, ch = (c / (k ? D.c[k - 1] : w.o) - 1) * 100, q = (n, p) => el('span', {}, el('span', { class: 'dim', style: 'margin-right:3px' }, n), tx(p));
  const on = Object.keys(DOT).filter(k => S.ind[k] && (k !== 'reach' || framed())), R = Math.ceil((chart.AX + 12) * chart.u) + 'px', box = $('legend'); if (box.style.right !== R) box.style.right = R; box.classList.toggle('long', sym().dec > 4);
  box.replaceChildren(el('div', { 'data-w': 'ohlc' }, q('O', w.o), q('H', w.h), q('L', w.l), q('C', c), el('span', { class: signed(ch)[1] }, signed(ch)[0])),
    on.length ? el('div', {}, on.map(k => el('span', { 'data-w': 'ind-' + k }, el('i', { style: 'background:' + DOT[k][1] }), DOT[k][0]))) : '',
    asleep() ? el('div', { class: 'dim' }, asleep()) : '',
    Live.can && Live.state === 'off' && S.sym !== 'csv' ? el('button', { onclick: goLive }, 'ราคาไม่สด แตะเพื่อต่อใหม่') : '');
  const s = A && A.plan && A.plan.s, k2 = [on, asleep(), Live.state === 'off', chart.pw, chart.ph, s].join();      // วัดใหม่เฉพาะตอนจำนวนแถว ขนาดจอ หรือฝั่งของแผนเปลี่ยน
  if (k2 !== legend.key) { legend.key = k2; chart.head = ($('legend').offsetHeight + 8) / chart.u; chart.setGaps(Math.round(chart.head) + (s < 0 ? 36 : 24), s > 0 ? 38 : 16); }      // เผื่อที่ให้ป้าย SL กับชื่อแผนที่ปลายกราฟ
}

/* ---------- เส้นวันและสัปดาห์ ---------- */
// กราฟเล็กกว่าวันใช้วันกับสัปดาห์ กราฟวันใช้สัปดาห์กับเดือน กราฟสัปดาห์ใช้เดือนกับปี · เส้นแบ่งแนวตั้งแบบเดียวกับ MT5
let memo = {};
function timeline() {
  const d = DB[S.sym], stock = group() === 'stock', cut = stock ? S.ses : S.cut, big = S.tf >= DAY, src = big ? base() : S.tf === 60 && d.one && fin(d.base) < S.time - 300 ? d.one : d.base, key = [S.sym, S.tf, S.time, cut, src.src, src.D.n, src.D.c[0], G.end].join();
  if (memo.key === key) return memo.v; if (src.step > DAY) return null;
  const file = S.sym === 'csv', ny = cut === 'ny' && !big && !file, cal = E.cal(ny), rest = !file ? sym().off : src.D.t.slice(-9000).some(t => new Date(t * 1000).getUTCDay() === 6) ? null : (p, a, z) => new Date(p * 1000).getUTCDay() % 6 === 0 || E.from(src.D, a) === E.from(src.D, z);      // ไฟล์ของผู้ใช้: ข้ามเสาร์อาทิตย์กับวันที่ไม่มีแท่ง
  const span = (big ? S.tf < WEEK ? ['W', 'M'] : ['M', 'Y'] : ['D', 'W']).map(u => E.span(src.D, src.step, S.time, u, cal, rest, ny && sym().idle || null)).filter(Boolean);      // แบบนิวยอร์กต้องตรงกับโบรก จึงไม่นับช่วงที่ตลาดทองหลักปิด · หุ้นนับเฉพาะเวลาตลาดเปิด
  return (memo = { key, v: { ny, span, cal, u: S.tf <= 3600 ? 'D' : S.tf < DAY ? 'W' : S.tf < WEEK ? 'M' : 'Y', jump: stock && !big ? E.jump(d.base.D, S.time) : null } }).v;
}
/* ---------- กรอบราคา (วิธีคิดอยู่ใน lab.js) ---------- */
const big4 = (a, b) => News.from(a, b).filter(q => News.KIND[q.k].calm >= 3600).map(q => q.t), framed = () => E.framed(group(), S.tf);      // big4 = เวลาข่าวใหญ่ CPI NFP FOMC
let far = {};                                                  // กรอบที่คิดไว้แล้วของเวลากับขนาดแท่งนี้
function ranged() {
  const b = DB[S.sym].base, D = b.D, Y = daily(b), g = group(); if (far.D !== D || far.Y !== Y || far.T !== S.time || far.tf !== S.tf) far = { D, Y, T: S.time, tf: S.tf, o: { g, Y, jolt: g === 'stock' ? 0 : E.JOLT[g === 'gold' ? g : sym().cls || 'main'], news: big4 } }; return far;
}
function reach() { const m = ranged(); return m.R === undefined ? (m.R = E.reach(m.D, m.T, m.tf, 0, m.o)) : m.R; }      // กรอบนับจากเวลาที่ดูอยู่ · null = ไฟล์ของผู้ใช้ กราฟสัปดาห์ของทองกับเหรียญ หรือราคาก่อนหน้ายังไม่ครบ
const lastPx = () => chart.now ? chart.now.c : G.D.c[G.end];     // ราคาที่เห็นอยู่ตอนนี้
// กรอบจากตอนนี้กับราคาที่ใช้คิด: การ์ด ตาราง ป๊อปอัป และกรอบที่ AI วาดตอนดูสดใช้ก้อนเดียวกัน เลขจึงตรงกันทุกที่ · คิดใหม่ทุกแท่งที่ปิด ตอนสดทุก 4 วินาทีด้วย (fresh)
let nigh = {};
function around(fresh) { const R = reach(); if (!R) return null; if (fresh || nigh.R !== R) { const q = tip(); nigh = { R, c: q ? q.c : G.D.c[G.end] }; } return nigh; }
// ดูสด: กรอบที่วาดไว้ขยับตามราคากับเวลา · ย้อนเวลา: อยู่ที่เดิม ไว้ดูว่าราคาไปถึงไหน
async function glance(q) {                                     // เลื่อนกราฟไปดูตรงที่ข่าวออก ไม่ได้ย้อนเวลา · กดปุ่มหรือแตะกราฟสองครั้งก็กลับมาแท่งล่าสุด
  stop(); if (!S.ind.news) await toggle('news', true); show.finish(); closePop(); if (!desk()) shut();
  const i = closed(G.D, 0, q.t), n = chart.pw > 620 ? 150 : 76; chart.manual = null; chart.frame(i - n * 0.42, i + n * 0.58, 600); chart.fit = null; toast(`ช่วงข่าว ${q.k} ${when(q.t)} น.`, () => chart.auto(), 'กลับล่าสุด');
}
function follow(fresh, fit) {
  const F = S.live && A && A.far, Z = (F || fresh) && around(fresh); if (!F || !Z) return; Object.assign(F, Z); A.text.reach = Panel.range(F);
  if (fit) { const L = chart.keep.filter(v => !A.rim.includes(v)); chart.keep = L.concat(A.rim = rim(F, L)); }
}
function session() {                                           // กรอบของรอบนี้ วางไว้ตั้งแต่รอบก่อนจบ จึงเห็นว่าวันนี้ไปสุดกรอบหรือยัง · กราฟใหญ่กว่า 1 ชั่วโมงนับจากตอนนี้
  if (S.tf > 3600) return around();
  const m = ranged(); if (m.day === undefined) { const L = E.laps(m.D, m.o.g).filter(q => q.t <= m.T), p = L[L.length - 1], R = p && E.reach(m.D, p.t, m.tf, 0, m.o); m.day = R ? { R, c: p.c } : null; } return m.day;
}
// ทิศของกรอบเวลาที่ใหญ่กว่า จากแท่งวัน/สัปดาห์ที่ปิดแล้ว ณ เวลานี้ (dir = null คือแท่งไม่พอ)
function above() {
  const y = S.sym === 'csv' ? DB.csv.base : joined() && DB[S.sym].day; if (!y) return [];
  return [DAY, WEEK].filter(x => x > S.tf && x > y.step - 1 && (x === y.step || x % y.step === 0)).map(tf => { const X = full(y, tf), e = closed(X.D, tf, S.time); return { tf, dir: e < 50 ? null : E.trendAt(X.K, e).dir }; });
}

// เส้นของวันก่อน (D) หรือสัปดาห์ก่อน (W) เคยรับอยู่แค่ไหน นับถึงเวลาที่ดูอยู่เท่านั้น
function held(u) {
  const y = S.sym !== 'csv' && joined() && DB[S.sym].day; if (!y) return null; const tf = u === 'D' ? DAY : WEEK, X = full(y, tf);
  return E.held(X.D, X.D.t[0] + tf > S.time ? -1 : closed(X.D, tf, S.time), u === 'D' ? sym().off : null);
}

/* ---------- แตะป้ายบนกราฟ: ป๊อปอัปบอกความหมาย ----------
 * ข้อความอยู่ใน panel.js คำนวณในเครื่อง ไม่ใช้ Claude · ปิดเมื่อแตะที่อื่น กด Esc หรือเริ่มขยับกราฟ
 */
let pop = null, popDown = false;                               // ป้ายที่เปิดคำอธิบายอยู่ (กล่องจาก chart.find) และนิ้วเริ่มกดที่ป๊อปอัปหรือเปล่า
const closePop = () => { if (pop) { pop = null; $('word').hidden = true; } };
function openPop(g) {
  const box = $('word'); pop = g; popDown = false; box.replaceChildren(el('button', { class: 'ico', 'aria-label': 'ปิดคำอธิบาย' }, icon('<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>')), ...Panel.words(g.word));
  box.hidden = false; box.scrollTop = 0; seatPop();
}
function seatPop() {                                           // เรียกซ้ำเมื่อกล่องสูงขึ้นเอง เช่น ฟอนต์เพิ่งโหลดมาถึง
  if (!pop) return; const g = pop, box = $('word'), S = $('stage').getBoundingClientRect(), pad = getComputedStyle(document.body), u = chart.u, m = 8, L = S.left + g.x * u, R = L + g.w * u, T = S.top + g.y * u, B = T + g.h * u;
  const w = box.offsetWidth, h = box.offsetHeight, page = { left: parseFloat(pad.paddingLeft) || 0, right: innerWidth - (parseFloat(pad.paddingRight) || 0), top: 0, bottom: innerHeight }; let to = null;
  for (const F of [S, page]) {                                  // ใต้ป้าย เหนือ ซ้าย ขวา ให้อยู่ในกราฟก่อน ไม่พอค่อยล้ำออกไป จะได้ไม่บังป้ายที่แตะ
    const l = F.left + m, t = F.top + m, r = F.right - m - w, b = F.bottom - m - h, x = clamp((L + R - w) / 2, l, Math.max(l, r)), y = clamp((T + B - h) / 2, t, Math.max(t, b));
    to = to || [[x, B + m], [x, T - m - h], [L - m - w, y], [R + m, y]].find(q => q[0] >= l && q[0] <= r && q[1] >= t && q[1] <= b) || (F === page ? [x, y] : null);
  }
  box.style.left = Math.round(to[0]) + 'px'; box.style.top = Math.round(to[1]) + 'px';
}
const bar_ = () => line && line.sym === S.sym && Live.bar ? shift(Live.bar, S.sym) : null;      // แท่งที่กำลังวิ่งของตัวที่เปิดอยู่ ใช้ได้แม้กำลังย้อนเวลาดูอยู่
function mark(p, n) {                                          // ตั้งหรือเลิกเตือนที่ราคา p · คืนข้อความเมื่อตั้งไม่ได้
  const x = Mind.open(p); if (x) { Mind.drop(x); toast(`เลิกเตือนที่ ${tx(p)} แล้ว`); draw(); return ''; }
  const e = Mind.ring(p, n); if (e) return e; if (!S.bell) bell(true); draw(); toast(`จะเตือนเมื่อ${SYM[S.sym].say}แตะ ${tx(p)}`, () => open('ring'), 'ดูรายการ'); return '';
}
function jot() {                                               // จดแผนที่เปิดอยู่ แล้วตามผลให้
  const p = A && A.kind === 'ai' && A.plan, b = bar_(); if (!p || !S.live || !b) return 'ราคายังไม่สด ลองใหม่เมื่อด้านบนขึ้นว่า สด'; const D = DB[S.sym].base.D, L = []; for (let i = E.from(D, A.t); i < D.n; i++) L.push(COLS.map(k => D[k][i]));
  const e = Mind.note(p, A.t, L); if (e) return e; if (!S.bell) bell(true); Mind.see(S.sym, [b], line.step); toast('จดไม้แล้ว จะตามผลให้จนจบ', () => open('note'), 'ดูรายการ'); return '';
}
function reshow() { draw(); if (shown() && ['ring', 'note', 'lab'].includes(S.view) && !(document.activeElement && document.activeElement.tagName === 'INPUT')) view(); }
function tap(p, pad) {                                         // แตะป้าย = เปิด (แตะซ้ำ = ปิด) · ระหว่างที่ AI วาด แตะตรงไหนก็ได้เพื่อข้ามไปตอนจบ
  const was = pop, near = (q, c) => Math.hypot(q.x + q.w / 2 - c.x - c.w / 2, q.y + q.h / 2 - c.y - c.h / 2), is = (q, c) => q.word[0][0] === c.word[0][0]; let g = chart.find(p, pad); closePop();
  if (show.busy) { show.finish(); if (g) { chart.paintOver(performance.now()); g = chart.hits.flat().filter(q => is(q, g)).sort((a, b) => near(a, g) - near(b, g))[0] || g; } }      // วาดจบแล้วป้ายอาจขยับที่ หาอันเดิมให้เจอก่อน
  if (g && !(was && is(was, g) && near(was, g) < 24)) openPop(g);
}

/* ---------- AI: วิเคราะห์ นับคลื่น ฉากทัศน์ เทียบอดีต ---------- */
function drop() { A = null; show.clear(); chart.keep = []; closePop(); }
function pickPlan(r, side) { return side ? (side > 0 ? r.long : r.short) : r.plan; }
const chase = p => p.entry + p.s * p.risk / 8;                   // แผนตามแรง: ราคาวิ่งเลยตรงนี้ (0.5 ATR) ไปแล้วไม่ไล่ เพราะได้ต่อเสียเริ่มไม่คุ้ม
// แท่งที่ยังไม่ปิด (q) ทำให้แผนใช้ไม่ได้แล้วหรือยัง: แผนรอย่อต้องยังไม่ถูกแตะ แผนตามแรงต้องยังไม่โดน SL ไม่ถึงเป้า และราคายังไม่วิ่งเลยไป
function gone(p, q) {
  const back = (p.s > 0 ? q.l : q.h), far = p.s > 0 ? q.h : q.l, by = (a, b) => (a - b) * p.s;
  return p.now ? by(back, p.sl) <= 0 ? 'sl' : by(far, p.tp1) >= 0 || by(q.c, chase(p)) > 0 ? 'ran' : '' : by(back, p.entry) <= 0 ? 'hit' : by(far, p.tp2) >= 0 ? 'ran' : '';
}
// ราคาที่ต้องเห็นบนจอ: จุดเข้า SL TP1 เสมอ · TP2 ไกลจนแท่งเทียนเหลือนิดเดียวไม่ต้องอยู่ในจอ ป้ายจะเกาะขอบไว้พร้อมลูกศร (show.js)
const fits = (L, M) => {                                         // ให้ราคาใน M อยู่ในจอด้วยได้ไหม นอกจากแท่งเทียนกับราคาใน L ที่ต้องเห็นอยู่แล้ว
  const D = G.D; let hi = Math.max(...L), lo = Math.min(...L); for (let i = Math.max(0, Math.floor(V.from)); i <= G.end; i++) { if (D.h[i] > hi) hi = D.h[i]; if (D.l[i] < lo) lo = D.l[i]; }
  return (Math.max(hi, ...M) - Math.min(lo, ...M)) / (hi - lo) <= Math.max(1.25, chart.ph / 300);
};
function inView(p) { const L = [p.entry, p.sl, p.tp1]; return fits(L, [p.tp2]) ? L.concat(p.tp2) : L; }
const rim = ({ R, c }, L) => [R.q8, R.q5].map(q => [R.at(c, q), R.at(c, -q)]).find(M => fits(L, M)) || [];      // ขอบกรอบราคา 80% หรืออย่างน้อย 50% ถ้าแท่งเทียนไม่เล็กเกินไป
const alive = (plans, q) => q ? plans.filter(p => !gone(p, q)) : plans;
function ai(o) {
  o = o || {}; const r = E.analyze(G.K, G.end, true), w = chart.pw > 620, q = tip();
  // แผนคิดจากแท่งที่ปิดแล้ว ถ้าแท่งที่ยังไม่ปิดทำให้ใช้ไม่ได้ไปแล้ว ใช้แผนถัดไปที่ยังใช้ได้ · dear = ผ่านเกณฑ์แต่ค่าเทรดกินเกินครึ่งของระยะ SL จึงไม่เสนอ
  const L = alive(r.plans, q), was = r.plan, one = s => L.find(p => p.s === s) || null; r.long = one(1); r.short = one(-1); r.plan = offer(L); r.dear = r.plan ? null : E.best(L);
  if (was && !r.plan && !r.dear) r.gone = { p: was, how: gone(was, q) };
  const p = pickPlan(r, o.side); A = { kind: 'ai', r, plan: p, side: o.side || 0, end: G.end, t: G.D.t[G.end] + S.tf, said: new Set(), ready: !!o.quick, mid: !!q }; A.wind = E.wind(G.K.day(), A.t); A.time = timeline(); const Z = around(true); A.far = Z && { ...Z }; legend(null);
  const leg = r.leg ? G.end - r.leg.a.i + 6 : 0; shape(clamp(leg, w ? 120 : 70, w ? 200 : 112), w ? 205 : 112); look(o.quick ? 260 : 650);
  chart.keep = p ? inView(p) : []; A.rim = A.far ? rim(A.far, chart.keep) : []; chart.keep = chart.keep.concat(A.rim);
  const I = Build.analysis(chart, r, { plan: p, fut: V.fut, from: V.from, wide: w, tx, time: A.time, far: A.far, now: q }); A.pick = I.pick;
  if (o.swap) for (const it of I) it.at = it.ag === 'plan' ? it.at - 2350 : it.at - 1e5;           // สลับฝั่ง: เล่นเฉพาะแผน
  A.text = Panel.team(A);
  const me = A; show.play(I, { orb: !o.quick, path: { from: V.from, to: G.end }, say: it => { me.said.add(it.say); me.now = it.say; if (A === me) { card(); Panel.said(it.say); } }, done: () => { me.ready = true; if (A === me) { card(); view(); hint(); } } });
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
function priced() {                                            // ตั้งค่าเทรดใหม่: แผนที่เปิดอยู่อาจกลายเป็นไม่คุ้ม หรือแผนที่เคยข้ามกลับมาคุ้ม จึงเลือกใหม่ (เฉพาะตอนที่ยังไม่มีแท่งใหม่)
  save(); sweep(); const r = A && A.kind === 'ai' && A.ready && !A.side && A.end === G.end && A.r; if (r && (A.plan ? dear(A.plan) : r.dear && !dear(r.dear))) ai({ quick: true, stay: true }); else { view(); card(); }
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
const atrAt = tf => { const X = full(base(S.sym, tf), tf); return X.K.A[closed(X.D, tf, S.time)]; };      // ความกว้างแท่งปกติของขนาดแท่งอื่น ณ เวลาที่ดูอยู่
const asleep = () => !S.live ? '' : group() === 'gold' ? E.shut(Live.now()) ? 'ตลาดทองหลักปิดอยู่ ราคาขยับน้อย' : '' : group() === 'stock' && !E.rth(Live.now()) ? `ตลาดหุ้นสหรัฐปิดอยู่ เปิด ${when(E.bell(Live.now()))} น.` : '';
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
    if (!A.ready) return A.now ? set(face(A.now, 36), TEAM[A.now].name, A.text[A.now]) : set(face('swing', 36), `กำลังส่อง${sym().say} ${tfName(S.tf, 1)}`, S.tf >= DAY ? `จากแท่ง${S.tf === WEEK ? 'สัปดาห์' : 'วัน'}ที่ปิดล่าสุด เริ่ม ${when(A.t - S.tf, 1)}` : 'จากแท่งที่ปิดล่าสุด ' + when(A.t) + ' น.');
    const side = p => badge(p.s > 0 ? 'LONG' : 'SHORT', p.s > 0 ? 'L' : 'S'), b = A.r.plans.find(p => !p.now), next = A.next, open = !t || t.st === 'wait' || t.st === 'now';
    if (next) return set(side(next), `มีแผนใหม่ เข้า ${tx(next.entry)}`, 'แตะเพื่อให้ทีม AI วิเคราะห์ใหม่');
    const warn = Panel.warn(), far = !p && found.L.find(x => x.ok && !(x.s === S.sym && x.tf === S.tf)), at = far && `${far.s === S.sym ? '' : SYM[far.s].tab + ' '}${tfName(far.tf, 1)}`;
    const lost = A.r.gone && 'แผนล่าสุด' + { ran: 'ราคาวิ่งไปแล้ว', hit: 'ถูกแตะไปแล้ว', sl: 'โดน SL ไปแล้ว' }[A.r.gone.how];
    if (far) return set(badge('รอ'), lost || 'กราฟนี้ยังไม่มีจุดเข้า', `แต่กราฟ ${at} มีแผน ${far.p.s > 0 ? 'LONG' : 'SHORT'} แตะเพื่อดู` + (warn && ' · ' + warn));
    const big = !p && A.r.dear; if (big) return set(badge('รอ'), 'ยังไม่มีจุดเข้าที่คุ้มค่าเทรด', `ใกล้สุดคือ ${big.s > 0 ? 'LONG' : 'SHORT'} ที่ ${tx(big.entry)} แต่ค่าเทรดกิน ${Math.round(tight(big) * 100)}% ของระยะ SL` + (warn && ' · ' + warn));
    const Z = !p && A.far && around(); if (Z) return set(badge('รอ'), lost || 'ยังไม่มีจุดเข้าที่ผ่านเกณฑ์', Panel.ahead(Z, 1) + (warn && ' · ' + warn));
    const way = Panel.lean(A.r); if (!p) return set(badge('รอ'), lost || 'ยังไม่มีจุดเข้าที่ผ่านเกณฑ์', (lost ? 'รอแท่งนี้ปิดแล้ววิเคราะห์ใหม่' : way && way.s ? `RSI กราฟ ${tfName(way.tf, 1)} ${way.v.toFixed(0)} สุดขั้ว ราคามักไปต่อทาง${way.s > 0 ? 'ขึ้น' : 'ลง'} ถูก ${way.p}%` : b ? `ใกล้สุดคือ ${b.s > 0 ? 'LONG' : 'SHORT'} ผ่าน ${b.score} จาก 8 ข้อ ต้อง ${E.MIN_SCORE} ข้อ` : dir) + (warn && ' · ' + warn));
    return set(side(p), `เข้า ${tx(p.entry)} · SL ${tx(p.sl)}`, dear(p) && open ? `ค่าเทรดกิน ${Math.round(tight(p) * 100)}% ของระยะ SL ไม่คุ้มเข้า` : [t ? FATE[t.st](t) : p.now ? `ตามแรง RSI ${p.rsi.toFixed(0)}` : `${p.s > 0 ? 'รอย่อ' : 'รอเด้ง'} ผ่าน ${p.score} จาก 8 ข้อ`, open && Panel.chance(p), open && Panel.worth(p), warn].filter(Boolean).join(' · '));
  }
  if (A.kind === 'wave') return A.w ? set(badge('คลื่น ' + A.w.now), `ชุดขา${A.w.dir > 0 ? 'ขึ้น' : 'ลง'} อยู่คลื่น ${A.w.now}`, A.w.off ? `นับผิดแล้ว ราคาผ่าน ${tx(A.w.bad)}` : A.w.done ? `ถึงเป้าคลื่น ${A.w.now} แล้ว` : `ผิดทางถ้าผ่าน ${tx(A.w.bad)}`) : set(face('wave', 36), 'นับไม่ลงตัว', 'ช่วงนี้ไม่มีชุดคลื่นที่ผ่านกฎครบ');
  if (A.kind === 'fork') { const q = A.f.odds.say; return A.f.hit ? set(face('fork', 36), HIT[A.f.hit], 'กดเพื่อกางใหม่จากราคาล่าสุด') : set(face('fork', 36), `ขึ้น ${q.up}% · ลง ${q.dn}% · แกว่ง ${q.flat}%`, `โอกาสแตะด่านไหนก่อนใน ${A.f.max} แท่ง`); }
  if (A.kind === 'quiz') return set(face('swing', 36), 'ฝึกทายทาง', 'แตะเพื่อเปิดคำถาม');
  return A.m ? set(face('twin', 36), `เคยขึ้นต่อ ${A.m.up} ลงต่อ ${A.m.n - A.m.up}`, `จากช่วงที่คล้ายตอนนี้ที่สุด ${A.m.n} ครั้ง`) : set(face('twin', 36), 'ข้อมูลย้อนหลังไม่พอ', 'ลองกรอบเวลาที่เล็กลง');
}

/* ---------- แผงรายละเอียด ---------- */
const desk = () => getComputedStyle($('close')).display === 'none', docked = () => desk() && !S.wide, shown = () => desk() ? !S.wide : S.open;      // desk = จอคอม แผงอยู่ขวา, wide = ซ่อนแผงไว้
function layout() {
  document.body.classList.toggle('open', S.open); document.body.classList.toggle('tall', S.view === 'pick' && !desk()); document.body.classList.toggle('wide', S.wide); $('play').hidden = !S.bar; $('when').setAttribute('aria-expanded', S.bar); $('dock').setAttribute('aria-pressed', !S.wide);
  const on = shown(), lab = Panel.LAB.includes(S.view) && S.view !== 'pick', root = ['lab', 'ind', 'wave', 'pick'].includes(S.view);
  $('wave').setAttribute('aria-pressed', !!A && A.kind === 'wave'); $('big').setAttribute('aria-pressed', !!S.ind.big);
  $('ind').setAttribute('aria-pressed', on && S.view === 'ind'); $('lab').setAttribute('aria-pressed', on && lab); $('more').setAttribute('aria-expanded', on && S.view === 'pick');
  for (const b of $('sym').children) b.setAttribute('aria-pressed', b.dataset.k === goal().sym); for (const b of $('tf').children) b.setAttribute('aria-pressed', +b.dataset.k === goal().tf);
  $('back').hidden = S.view === 'plan' || root && !desk(); $('wipe').hidden = !A || S.view === 'pick'; $('send').hidden = !Live.can || S.sym === 'csv' || ['pick', 'share'].includes(S.view);
}
let last = '';
function view() {
  if (!shown()) { last = ''; return; } if (last === 'pick' && S.view === 'pick' && Panel.rows()) return;      // กำลังพิมพ์ค้นหาอยู่ ไม่สร้างช่องพิมพ์ใหม่
  const v = $('view'), top = last === S.view ? v.scrollTop : 0; $('title').textContent = Panel.title(S.view); v.replaceChildren(...Panel.view(S.view).filter(Boolean)); v.scrollTop = top; last = S.view;
}
function wipe() { stop(); drop(); if (['wave', 'fork', 'twin', 'quiz'].includes(S.view)) S.view = 'plan'; plain(); look(300); draw(); card(); layout(); view(); }   // ล้างเส้นที่ AI วาด
function seekSym() { open('pick'); if (matchMedia('(hover:hover) and (pointer:fine)').matches) $('find').focus(); }      // คอม: พิมพ์ได้เลย · มือถือไม่เปิดแป้นพิมพ์เอง
function open(v) { S.view = v; S.open = true; if (desk()) S.wide = false; layout(); view(); }
const shut = () => { S.open = false; layout(); };
function dock() { S.wide = !S.wide; save(); layout(); view(); }

/* ---------- ย้อนเวลา ---------- */
function goto(time, o) {
  o = o || {}; if (time < Infinity) fell = false; const r = range(), t = clamp(time, r.at(r.lo), r.at(r.hi)), ahead = t > S.time; S.time = t; S.live = tied() && t >= r.at(r.hi); build();
  if (A && !(o.step && ahead && G.end >= A.end)) { drop(); }
  follow(false, true); draw();
  if (o.step && chart.fit) { const [f, z] = chart.fit, d = G.end + (A && A.kind === 'ai' ? 3 : 6) - z; if (d > 0) { V.from += d; V.to += d; chart.frame(f + d, z + d); } else if (G.end < f + 20) { plain(); look(); } }
  else if (!o.step) { plain(); look(o.ms); }
  watch(); if (o.step) seek(); if (judge() && A.kind === S.view) view(); card(); if (A) { if (A.kind === 'ai' && shown() && S.view === 'plan') { Panel.fate(); Panel.far(); } } else if (['plan', 'wave', 'fork', 'twin'].includes(S.view)) view();
  layout(); if (o.step) soon(); else sweep();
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
  o = o || {}; stop(); const live = S.live || !!(want && want.live) || (Live.can && S.sym === 'csv') || fell && !!Live.best(s), me = claim(), L = steps(s), to = L.includes(tf) ? tf : s === 'csv' ? L[0] : tf > DAY ? DAY : 300, name = SYM[s].say, was_ = S.tabs; want = { sym: s, tf: to, live }; front(s); bar();
  const tell = t => { if (me === job) $('loadtext').textContent = t; }, slow = setTimeout(() => { if (me === job) { $('load').hidden = false; tell(`กำลังโหลด${name}`); } }, 120), end = () => { clearTimeout(slow); if (me === job) { want = null; $('load').hidden = true; } };
  if (s !== 'csv') {
    const say = n => tell(`กำลังโหลด${name} ${tfName(to, 1)} ${kb(n)}`);
    try { await need('base', say, s); if (to === 60) await need('one', say, s); if (S.ind.big) await need('big', null, s); }
    catch (e) { end(); if (me === job) { toast(!SYM[s].spot && (Live.best('btc') || {}).id === 'spot' ? `${SYM[s].tab} มีเฉพาะบน Binance Futures ซึ่งเน็ตนี้เข้าไม่ได้` : 'โหลดราคาไม่สำเร็จ ลองอีกครั้ง'); S.tabs = was_; front(S.sym); bar(); } return; }                 // ยังอยู่กราฟเดิม ไม่มีอะไรเปลี่ยน
    if (me !== job) return end(); if (line && (line.sym !== s || line.step !== baseStep(to))) hang();                      // เลิกตามชุดเดิมก่อน
    if (live) { tell(`กำลังต่อราคาสด${name}`); try { if (await connect(s, to)) fell = false; } catch (e) { if (me === job) { fell = true; toast('ต่อราคาสดไม่ได้ ดูราคาย้อนหลังไปก่อน'); } } }      // ตัวนี้ต่อไม่ได้ตัวเดียว ตัวถัดไปที่เลือกจะลองต่อสดให้เอง
    if (me === job) await hist(s, null, to);
  } else if (line) hang();
  if (me !== job) return end(); S.sym = s; S.tf = to; seen = 0; if (o.time) S.time = o.time; end(); menus();
  const r = range(); if (live && s !== 'csv') S.time = r.at(r.hi); S.live = tied() && S.time >= r.at(r.hi); if (S.time < r.at(r.lo) || S.time > r.at(r.hi)) { S.time = clamp(S.time, r.at(r.lo), r.at(r.hi)); toast(`ข้อมูลแท่ง ${tfName(S.tf, 1)} ชุดนี้เริ่ม ${when(base().D.t[0], 1)} ย้ายไป ${when(S.time, S.tf >= DAY)}`); }
  const was = o.ai ? 'ai' : A && A.kind; build(); drop(); draw(); plain(); look(); if (RUN[was] && !o.fresh) RUN[was]({ quick: true, stay: true }); else { card(); view(); } layout(); save(); tidy(); if (armed) sweep(), look2();
}
function bar() {                                               // แท็บของตัวที่ใช้ล่าสุด แตะตัวที่เปิดอยู่ = ไปหน้าเลือก
  $('sym').replaceChildren(...tabs().map(k => el('button', { 'data-k': k, onclick: () => k !== goal().sym ? pick(k, goal().tf) : open('pick') }, SYM[k].tab))); marks2(); layout();
}
function menus() {
  bar();
  $('tf').replaceChildren(...steps().map(k => el('button', { 'data-k': k, 'aria-label': `${tfName(k)} ${tfName(k, 1)}`, onclick: () => k !== goal().tf && pick(goal().sym, k) }, tfName(k)))); marks2(); layout();
}
async function toggle(k, on) {
  on = on == null ? !S.ind[k] : on; if (on) S.ind[k] = true; else delete S.ind[k]; closePop(); layout(); save();
  if (on && k === 'big') { try { await need('big'); } catch (e) { toast('โหลดไม้ใหญ่ไม่สำเร็จ'); delete S.ind.big; layout(); return; } const m = sym(); if (S.live) toast(`จะขึ้นเมื่อมีออเดอร์ตั้งแต่ ${m.min.toLocaleString('en-US')} ${m.unit}`); else if (!m.full) toast('ไม้ใหญ่ย้อนหลังมีเฉพาะทองกับ BTC'); else if (S.time - 3600 < (DB[S.sym].big[0] || { t: 0 }).t) toast('ไม้ใหญ่มีข้อมูลตั้งแต่ ' + when(DB[S.sym].big[0].t, 1)); }
  if (k === 'big') Live.trades(!!S.ind.big); if (on) chart.wipe[k] = performance.now(); draw(); if (S.view === 'ind') view();
}
function addCsv(name, D, stepSec, dec, tz) {                       // กราฟจากไฟล์ของผู้ใช้
  SYM.csv = { key: 'csv', tab: 'ไฟล์', name: name, say: ` ${name} `, sub: 'ไฟล์ของคุณ', code: name.slice(0, 14), dec, tz, size: /xau|gold/i.test(name) ? 100 : 1, unit: 'หน่วย', group: 'file', words: 'csv ไฟล์', file: true };
  if (S.spread.csv == null) S.spread.csv = /xau|gold/i.test(name) ? 0.3 : 0; DB.csv = { base: prep({ D, step: stepSec }), big: [] }; delete S.ind.big; return pick('csv', stepSec, { fresh: true, time: D.t[D.n - 1] + stepSec });
}

/* ---------- ปุ่มและเริ่มต้น ---------- */
function wire() {
  $('ai').onclick = () => { stop(); if (!docked()) S.open = false; layout(); ai(); };
  $('wave').onclick = () => { stop(); if (A && A.kind === 'wave') wipe(); else wave(); }; $('wipe').onclick = wipe; $('send').onclick = share;
  $('big').onclick = () => toggle('big'); $('ind').onclick = () => S.view === 'ind' && shown() ? (desk() ? open('plan') : shut()) : open('ind'); $('lab').onclick = () => open('lab'); $('keys').onclick = () => { if (S.view === 'keys' && shown()) return open(from); from = S.view; open('keys'); };
  $('more').onclick = () => S.view === 'pick' && shown() ? desk() ? open('plan') : shut() : seekSym(); $('back').onclick = () => open(['lab', 'ind', 'wave', 'pick'].includes(S.view) ? 'plan' : 'lab'); $('close').onclick = shut; $('dock').onclick = dock;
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
  $('word').onpointerdown = () => { popDown = true; }; if (window.ResizeObserver) new ResizeObserver(seatPop).observe($('word'));
  $('word').onclick = e => { const go = e.target.closest('[data-go]'), at = e.target.closest('[data-ring]'); if (!e.detail || popDown && (e.target.closest('button') || !String(getSelection()))) { closePop(); if (go) { stop(); open(go.dataset.go); } else if (at) { const t = mark(+at.dataset.ring, at.dataset.name); if (t) toast(t); } } popDown = false; };      // แตะที่ป๊อปอัปก็ปิด เว้นคลิกหลงจากนิ้วที่เพิ่งแตะป้ายบนกราฟ (นิ้วนั้นไม่ได้เริ่มกดที่นี่)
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
    else if (k === 'KeyF') { if (!e.repeat) seekSym(); }
    else if (k === 'KeyS') { const L = tabs(), n = L[(L.indexOf(goal().sym) + 1) % L.length]; if (!e.repeat && n !== goal().sym) pick(n, goal().tf); }
    else if (/^(Digit|Numpad)[1-9]$/.test(k)) { const n = steps()[k.slice(-1) - 1]; if (n && n !== goal().tf) pick(goal().sym, n); }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { const d = k === 'ArrowLeft' ? -1 : 1; if (S.bar) { stop(); if (d > 0) show.finish(); step(d); } else { chart.l += d * chart.pw / chart.bw * 0.1; chart.fit = null; chart.bound(); chart.scale(false); chart.redraw(); } }
    else if (k === 'Equal' || k === 'NumpadAdd') chart.zoom(chart.pw, 1.2); else if (k === 'Minus' || k === 'NumpadSubtract') chart.zoom(chart.pw, 1 / 1.2); else if (k === 'Digit0' || k === 'Numpad0' || k === 'Home') chart.auto();
    else if (k === 'Escape') { if (show.busy) show.finish(); else if (timer) stop(); else if (!desk() && S.open) shut(); else if (S.view === 'keys') open(from); else if (shown() && !$('back').hidden) $('back').click(); else return; }
    else return; closePop(); e.preventDefault();
  });
  addEventListener('click', e => { const b = e.detail && document.activeElement; if (b && b.tagName === 'BUTTON' && matchMedia('(hover:hover)').matches) b.blur(); });      // คลิกด้วยเมาส์แล้วเว้นวรรคต้องเล่นกราฟ ไม่ใช่กดปุ่มเดิมซ้ำ
  addEventListener('hashchange', async () => { const to = link(), s = to.s || S.sym, tf = to.tf || S.tf; if (!to.s && !to.tf && !to.t) return; if (s !== S.sym || tf !== S.tf) await pick(s, tf, { fresh: true }); if (to.t) { S.bar = true; goto(to.t, { ms: 300 }); } ai({ quick: true }); });      // แตะลิงก์กราฟตอนเปิดหน้านี้ค้างอยู่
  addEventListener('online', () => { if (Live.can && !line && Live.state === 'off' && !S.bar) goLive(); });
  // กลับมาที่หน้านี้: ไล่ดูช่วงที่หายไป ขอไม่ให้จอดับอีกครั้ง · กำลังจะไป: จำไว้ว่าดูถึงไหน
  document.addEventListener('visibilitychange', () => { if (document.hidden) jotted(); else if (Mind.on) setTimeout(Mind.patrol, 1500); Mind.hush(); }); addEventListener('pagehide', jotted);
  addEventListener('storage', e => { const o = e.key === 'songgraph' && stored(); if (o) Mind.adopt(o.mind); }); setInterval(() => { if (Mind.on) Mind.patrol(); }, 20000);
  const wake = () => { if (S.bell && !alarm) { voice(); Mind.hush(); } }; for (const k of ['pointerup', 'keydown']) addEventListener(k, wake, true);      // เปิดเสียงเตือนไว้ตั้งแต่ครั้งก่อน เบราว์เซอร์ยอมให้มีเสียงหลังแตะหน้าจอครั้งแรก
  let seats = room(); addEventListener('resize', () => { if (room() !== seats) { seats = room(); front(goal().sym); bar(); } layout(); const a = document.activeElement; if (!(a && a.tagName === 'INPUT' && $('view').contains(a))) view(); });      // แป้นพิมพ์บนมือถือบางรุ่นย่อหน้าจอ ห้ามสร้างช่องที่กำลังพิมพ์ใหม่
}
/* ลิงก์ตรงไปกราฟ: #btc/1h หรือ #btc/1h/เวลา (วินาทีแบบ Unix) ช่องที่เว้นว่างใช้ค่าที่จำไว้ · อ่านแล้วลบออกจากแถบที่อยู่ เปิดครั้งหน้าจะได้ไปกราฟล่าสุดที่ดู ไม่ใช่กราฟในลิงก์ */
function link() {
  let L = []; try { L = decodeURIComponent(location.hash.slice(1)).toLowerCase().split('/'); } catch (e) { /* ลิงก์เสีย */ }
  const [s, f, t] = L, k = s && Object.keys(SYM).find(k => !SYM[k].file && (k === s || SYM[k].code.toLowerCase() === s)), tf = f && Object.keys(TF).find(k => TF[k][0].toLowerCase() === f);
  const to = { s: k && has(k) ? k : null, tf: tf ? +tf : null, t: +t > 1e9 && +t < 1e10 ? Math.floor(+t) : null }; if (L.length > 1 || k) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* หน้าใน Claude ไม่ให้แก้ก็ไม่เป็นไร */ } return to;
}
const linkTo = (site = SITE, pin) => `${site}#${S.sym === 'csv' ? '' : S.sym}/${tfName(S.tf).toLowerCase()}${S.live && !pin ? '' : '/' + S.time}`;      // pin = เปิดที่เวลานี้เสมอ แม้ตอนแชร์กำลังดูสด
function logo(id, s) { const g = $(id).getContext('2d'); critter(g, 'swing', s * 0.54, s * 0.55, s * 0.6, 999, 1); }

async function start(d) {
  try { const p = JSON.parse(localStorage.getItem('songgraph') || '{}'); if (p.v > 1) S.ind = p.v > 2 ? {} : { news: true }; for (const k of ['tf', 'sym', 'ind', 'spread', 'venue', 'fee', 'star', 'tabs', 'lot', 'off', 'wide', 'cut', 'ses', 'hear', 'mind']) if (p[k] != null) S[k] = Array.isArray(p[k]) ? p[k].filter(x => SYM[x]) : typeof p[k] === 'object' ? Object.assign(S[k], p[k]) : p[k];
    if (p.v < 4 && S.spread.btc != null) { if (S.spread.btc === 5) delete S.spread.btc; else S.venue.coin = 'bro'; } } catch (e) { /* ใช้ค่าเริ่มต้น */ }      // รุ่นก่อนเดาสเปรด BTC ไว้ที่ 5 ไม่ใช่ค่าที่ผู้ใช้ใส่
  if (d && d.S) Object.assign(S, d.S, d.S.sym === 'csv' ? { sym: 'xau', tf: 300 } : {}); const to = link(); if (to.s) S.sym = to.s; if (to.tf) S.tf = to.tf; if (!has(S.sym)) S.sym = 'xau'; if (!S.tabs.length) S.tabs = ['xau', 'btc']; front(S.sym); delete S.ind.quiz; for (const k of ['ring', 'note']) S.mind[k] = (Array.isArray(S.mind[k]) ? S.mind[k] : []).filter(x => x && SYM[x.s]); S.live = false; S.bell = Live.can && S.hear === true; if (!Live.can) S.off = {}; Live.trades(!!S.ind.big);
  logo('logo', 102); logo('loadpic', 288);
  chart = new window.Chart($('stage'), $('base'), $('over')); chart.setGaps(50, 16); show = new window.Show(chart); chart.painters.push(marks);
  Object.assign(window.App, { chart, show }); wire(); menus(); let h;
  const first_ = async () => { await need('base', n => $('loadtext').textContent = `กำลังโหลดราคาจริง ${kb(n)}`); if (S.tf === 60) await need('one'); if (S.ind.big) await need('big'); h = hist(S.sym); if (S.tf >= DAY) await h; };
  try { try { await first_(); } catch (e) { if (!SYM[S.sym].web) throw e; toast(`โหลด${SYM[S.sym].say}ไม่ได้ เปิดทองให้ก่อน`); S.sym = 'xau'; S.tf = 300; front('xau'); menus(); await first_(); } }      // ตัวที่ไม่มีไฟล์แนบต้องต่อ Binance ได้
  catch (e) { $('loadtext').textContent = 'โหลดราคาไม่สำเร็จ '; $('loadtext').append(el('button', { class: 'btn main', onclick: () => location.reload() }, 'ลองอีกครั้ง')); return; }
  if (!steps().includes(S.tf)) S.tf = 300; const r = range(); S.time = Live.can ? r.at(r.hi) : clamp(to.t || S.time, r.at(r.lo), r.at(r.hi)); build(); draw(); plain(); look(); $('load').hidden = true; card(); layout(); view();
  if (document.fonts) document.fonts.ready.then(() => chart.redraw());
  const kind = d && d.kind, first = () => { if (!A) (RUN[kind] || ai)({ stay: !!kind || S.view !== 'plan', quick: !!kind }); };      // เปิดหน้าอื่นไว้ก่อนวิเคราะห์ครั้งแรกเสร็จ ไม่ดึงกลับมาหน้าแผน
  if (Live.can) { const p = goLive().then(() => { if (to.t) { S.bar = true; goto(to.t, { ms: 300 }); } }); await Promise.race([p, sleep(5000)]); first(); p.then(first); p.then(Mind.patrol); } else { await Promise.all([h, sleep(document.hidden ? 0 : 350)]); first(); } Panel.findClaude(); setTimeout(arm, 1500);
}
window.App = { S, DB, SYM, TEAM, E, SITE, framed, ranged, arm, sweep, visit, take, star, crew, has, tabs, linkTo, link, priced, tight, dear, cost, fee, venue, flat, group, atrAt, last: async () => { const L = (await get('data/last.csv')).trim().split('\n').slice(2), q = {}; for (const l of L) { const [k, p, d] = l.split(','); q[k] = [+p, d / 100]; } return q; }, shown, FILE, get found() { return found; }, get armed() { return armed; }, get G() { return G; }, get A() { return A; }, get V() { return V; }, sym, px, tx, when, el, face, icon, toast, save, kb, tfName, signed, base, range, study, short, year, series, ai, wave, fork, twin, quiz, drop, track, timeline, reach, around, lastPx, above, held, barAt, glance, FATE, HIT, chase, dice, goto, step, play, stop, get playing() { return !!timer; }, pick, toggle, addCsv, open, view, card, layout, desk, docked, look, plain, draw, goLive, bell, record, share, send, jump, get shot() { return shot; }, match, mark, jot, fresh: reshow, shout, shift, bar: bar_, get alarm() { return alarm; }, off: () => off(S.sym, base().src), get line() { return line; }, $ };
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ S: Object.assign({}, S), kind: A && A.kind }));
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data || {});
})();
