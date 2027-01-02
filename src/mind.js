/* mind.js — เฝ้าให้: ดังเมื่อราคาแตะที่ตั้งไว้ กับตามไม้ที่จดไว้จนรู้ผล
 * ทำงานในเครื่องทั้งหมด ไม่มีเซิร์ฟเวอร์และไม่ใช้ Claude จึงดังได้เฉพาะตอนเปิดหน้านี้อยู่
 * ช่วงที่ปิดหน้าไป พอเปิดใหม่จะขอแท่ง 5 นาทีย้อนหลังมาไล่ดูให้ตั้งแต่ครั้งสุดท้ายที่ดู จึงไม่ตกหล่น แค่รู้ช้า
 * ราคาที่เก็บเป็นหน่วยที่เห็นบนกราฟ (ปรับให้ตรงโบรกแล้ว) · แท่งหนึ่งแท่ง = [เวลาเปิด, open, high, low, close, …]
 */
(function () {
'use strict';
const E = window.Engine, Live = window.Live, MAX = 30, NOTES = 60, STEP = 300, FAR = 60 * 86400;      // FAR = ไล่ดูย้อนหลังได้ไกลสุดเท่านี้
const app = () => window.App, mind = () => app().S.mind, live = x => !x.end;      // end = เวลาที่แตะหรือจบแล้ว
const all = () => { const m = mind(); return [...m.ring, ...m.note]; }, half = s => 0.5 * 10 ** -app().SYM[s].dec;      // half = ครึ่งของทศนิยมตัวสุดท้ายที่โชว์
let busy = null, id = 0; const key = () => Date.now().toString(36) + (id++ % 36).toString(36);

/* ---------- เตือนราคา ---------- */
const open = (p, s = app().S.sym) => mind().ring.find(x => x.s === s && live(x) && Math.abs(x.p - p) < half(s)) || null;      // ที่ตั้งไว้แล้วตรงราคานี้
// ตั้งเตือนที่ราคา p ของตัวที่เปิดอยู่ n = ชื่อแนว · คืนข้อความเมื่อตั้งไม่ได้
function ring(p, n) {
  const a = app(), L = mind().ring, r = a.bar(), s = a.S.sym; if (!r) return 'ราคายังไม่สด ลองใหม่เมื่อด้านบนขึ้นว่า สด';
  const c = r[4]; if (!(p > 0)) return 'ใส่ราคาเป็นตัวเลข'; if (!(p / c > 0.1 && p / c < 10)) return `ไกลจากราคาตอนนี้ (${a.tx(c)}) มาก ตรวจตัวเลขอีกครั้ง`;
  if (Math.abs(p - c) < half(s)) return 'ราคาอยู่ตรงนั้นพอดี ตั้งให้ห่างจากราคาตอนนี้'; if (open(p)) return 'ราคานี้ตั้งเตือนไว้แล้ว'; if (L.filter(live).length >= MAX) return `ตั้งได้ไม่เกิน ${MAX} จุด ลบอันที่ไม่ใช้ก่อน`;
  L.push({ id: key(), s, p, d: p > c ? 1 : -1, n: n || '', t: Live.now(), b: [r[0], r[2], r[3]], seen: r[0] });      // b = แท่งที่กำลังวิ่งตอนตั้ง สูงต่ำก่อนหน้านั้นไม่นับ
  const old = L.filter(x => x.end).sort((x, y) => x.end - y.end); while (old.length > 20) L.splice(L.indexOf(old.shift()), 1); a.save(); return '';
}
function drop(x) { const m = mind(); for (const L of [m.ring, m.note]) { const i = L.indexOf(x); if (i >= 0) L.splice(i, 1); } app().save(); }

// แท็บอื่นของหน้านี้เพิ่งบันทึกรายการ m: รับมาใช้ด้วย จะได้ไม่เขียนทับกัน · อันที่เราไล่ไปไกลกว่าหรือรู้ผลแล้วคงของเราไว้
function adopt(m) {
  for (const k of ['ring', 'note']) {
    const L = mind()[k], was = new Map(L.map(x => [x.id, x])), N = (m && Array.isArray(m[k]) ? m[k] : []).filter(x => x && app().SYM[x.s]);
    L.splice(0, L.length, ...N.map(x => { const o = was.get(x.id); return !o ? x : !o.end && (x.end || (x.seen || 0) > (o.seen || 0)) ? Object.assign(o, x) : o; }));
  }
  app().fresh(); hush();
}

/* ---------- จดไม้ ----------
 * กติกาเดียวกับหน้าสถิติ: แผนรอย่อรอได้ E.WAIT แท่ง ถือได้ไม่เกิน E.HOLD แท่ง แท่งเดียวโดนทั้ง SL กับ TP นับว่าโดน SL ก่อน · เดินด้วยแท่ง 5 นาที จึงรู้ลำดับละเอียดกว่าแท่งของกราฟ */
function note(p, t, rows) {                                    // p = แผน, t = เวลาที่แผนเกิด (แท่งเพิ่งปิด), rows = แท่งตั้งแต่ตอนนั้นถึงตอนนี้
  const a = app(), L = mind().note; if (L.length >= NOTES) { const i = L.findIndex(x => x.end); if (i < 0) return `จดไว้ครบ ${NOTES} ไม้แล้ว ลบอันที่ไม่ใช้ก่อน`; L.splice(i, 1); }
  const x = { id: key(), s: a.S.sym, tf: a.S.tf, k: p.now ? 'rsi' : 'wait', d: p.s, e: p.entry, sl: p.sl, tp1: p.tp1, tp2: p.tp2, risk: p.risk, fee: a.cost(p.entry), t, at: Live.now(), f: p.now ? t : 0, t1: 0, st: p.now ? 'in' : 'wait', seen: t, c: p.entry };
  L.push(x); for (const r of rows) step_(x, r, STEP, r[0] + STEP <= Live.now()); a.save(); return '';
}
// แผนนี้จดไว้แล้วหรือยัง · เปิดหน้าใหม่แล้ว AI คิดได้แผนเดิม เวลาเกิดจะต่างไปแต่ราคาตรงกัน นับเป็นไม้เดียวกัน
const noted = (s, tf, t, p) => mind().note.find(x => x.s === s && x.tf === tf && x.d === p.s && (x.t === t || live(x) && Math.abs(x.e - p.entry) < half(s) && Math.abs(x.sl - p.sl) < half(s))) || null;
function finish(x, st, t, p) { x.st = st; x.end = t; if (p != null) x.c = p; return st; }
function walk(x, r, step, shut) {                              // คืนชื่อขั้นใหม่เมื่อไม้เปลี่ยนขั้น · shut = แท่งนี้ปิดแล้ว
  const s = x.d, adv = s > 0 ? r[3] : r[2], fav = s > 0 ? r[2] : r[3]; let say = ''; x.c = r[4];
  if (!x.f) {
    if ((adv - x.e) * s <= 0) { x.f = r[0]; x.st = say = 'in'; } else if ((fav - x.tp2) * s >= 0) return finish(x, 'ran', r[0]); else return shut && r[0] + step >= x.t + E.WAIT * x.tf ? finish(x, 'miss', r[0] + step) : '';
  }
  if ((adv - x.sl) * s <= 0) return finish(x, 'sl', r[0], x.sl);
  if (r[0] > x.f || x.k === 'rsi') { if (!x.t1 && (fav - x.tp1) * s >= 0) { x.t1 = r[0]; x.st = say = 'tp1'; } if ((fav - x.tp2) * s >= 0) return finish(x, 'tp2', r[0], x.tp2); }      // แท่งที่เพิ่งได้เข้า ไม่รู้ว่าถึงเป้าก่อนหรือหลังเข้า จึงไม่นับ
  return shut && r[0] + step >= E.slot(x.f, x.tf) + (E.HOLD + 1) * x.tf ? finish(x, 'time', r[0] + step) : say;
}
// เดินไม้ไปหนึ่งแท่ง เฉพาะแท่งที่ต่อจากที่ดูไปแล้ว ถ้ามีช่วงขาดจะรอ patrol มาเติมก่อน ลำดับจึงไม่สลับ · seen = เริ่มแท่งแรกที่ยังดูไม่จบ
function step_(x, r, step, shut) { if (x.end || r[0] > x.seen || r[0] + step <= x.seen) return ''; const say = walk(x, r, step, shut); if (shut) x.seen = r[0] + step; return say; }
// ผลของไม้เป็น R หลังหักค่าเทรด: [ปิดที่ TP1, ถือถึง TP2] · ยังไม่จบ = กำไรขาดทุนตอนนี้ · null = ไม่ได้เข้า
function state(x) {
  if (!x.f) return null; const cut = x.fee / x.risk, R = p => (p - x.e) * x.d / x.risk - cut, now = R(x.c); return [x.t1 || x.st === 'tp2' ? R(x.tp1) : now, now];
}

/* ---------- ไล่ดูแท่งราคา ---------- */
// สูงสุดต่ำสุดของแท่ง r นับเฉพาะหลังตั้งเตือน · แท่งที่เริ่มก่อนนั้นนับแค่สูงต่ำที่ทำใหม่กับราคาล่าสุด
const since = (x, r) => { if (r[0] >= x.t) return [r[2], r[3]]; const b = x.b && x.b[0] === r[0] ? x.b : null; return [b && r[2] > b[1] ? r[2] : r[4], b && r[3] < b[2] ? r[3] : r[4]]; };
function see(s, rows, step, done) {                            // แท่งใหม่ของตัว s เรียงจากเก่าไปใหม่ · แท่งท้ายอาจยังไม่ปิด เว้นแต่ done · ไม้ที่จดเดินด้วยแท่งไม่เกิน 5 นาทีเท่านั้น
  const L = all().filter(x => x.s === s && live(x)); if (!L.length || !rows.length) return; const now = Live.now(), stock = app().group(s) === 'stock', hit = [], news = []; let prev = null;
  for (const r of rows) {
    const shut = done || r[0] + step <= now, k = stock && prev ? E.split(prev[4], r[1]) : 0; prev = r; if (k) for (const x of L) if (r[0] >= x.t && !x.end) rescale(x, k);      // หุ้นแตกพาร์: ราคาที่ตั้งไว้แตกตาม ไม่งั้นดังเพราะหน่วยเปลี่ยน
    for (const x of L) {
      if (x.end || r[0] + step <= x.t) continue;
      if (x.p == null) { if (step > STEP) continue; const st = step_(x, r, step, shut); if (st) news.push([x, st, x.end || (st === 'tp1' ? x.t1 : x.f)]); continue; }
      const [h, l] = since(x, r); if (x.d > 0 ? h >= x.p : l <= x.p) { x.end = shut && !done ? r[0] : now; hit.push(x); } else if (shut && r[0] <= x.seen) x.seen = Math.max(x.seen, r[0] + step);
    }
  }
  if (hit.length || news.length) { app().save(); tell(hit, news); }
}
const rescale = (x, k) => { for (const f of ['p', 'e', 'sl', 'tp1', 'tp2', 'risk', 'fee', 'c']) if (x[f]) x[f] /= k; x.b = null; };
const SAY = { wait: 'รอราคามาถึงจุดเข้า', in: 'ถึงจุดเข้าแล้ว', tp1: 'ถึง TP1 แล้ว', tp2: 'ถึง TP2 จบไม้', sl: 'โดน SL จบไม้', ran: 'วิ่งไปเป้าโดยไม่ย่อมาให้เข้า', miss: 'รอครบแล้วไม่ได้เข้า ยกเลิก', time: 'ถือครบเวลา จบไม้' };
function tell(hit, news) {                                     // บอกรวมกันครั้งเดียว · แผนที่เปิดอยู่บนกราฟตอนนี้หน้าแผนบอกเองแล้ว ไม่บอกซ้ำ
  const a = app(), A = a.A, S = a.S, now = Live.now(), mine = x => S.live && A && A.kind === 'ai' && A.plan && S.sym === x.s && S.tf === x.tf && A.t === x.t && A.plan.s === x.d, ago = t => now - t > 420 ? ` ไปแล้วเมื่อ ${a.when(t)} น.` : '';
  const L = [...news.filter(([x]) => !mine(x)).map(([x, st, t]) => ['note', `ไม้ ${a.SYM[x.s].tab} ${a.tfName(x.tf)} ${x.d > 0 ? 'LONG' : 'SHORT'} ${SAY[st]}${ago(t)}`]), ...hit.map(x => ['ring', `${a.SYM[x.s].tab} แตะ ${price(x.p, x.s)}${x.n ? ` (${x.n})` : ''}${ago(x.end)}`])];
  if (L.length) { const [v, t] = L[L.length - 1], s = t + (L.length > 1 ? ` และอีก ${L.length - 1} รายการ` : ''); a.shout(s, () => a.open(v), 'ดูรายการ'); } a.fresh();
}
const price = (p, s) => { const d = app().SYM[s].dec; return p.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };

/* ไล่ดูตัวที่มีของเฝ้าอยู่ ตัวละหนึ่งคำขอ · ตัวที่เปิดอยู่ดูจากราคาสดแล้ว ขอเฉพาะเมื่อมีช่วงขาด (เพิ่งเปิดหน้า หรือเพิ่งกลับมาจากพักจอ) */
function patrol() {
  if (!Live.can) return Promise.resolve(); if (busy) return busy; const a = app(), now = Live.now(), on = a.line && a.line.step <= STEP && a.line.sym, L = [...new Set(all().filter(x => live(x) && a.SYM[x.s] && a.has(x.s) && (x.s !== on || x.seen < now - 660)).map(x => x.s))]; M.bad = '';
  return (busy = (async () => {
    for (const s of L) {
      const from = Math.max(E.slot(Math.min(...all().filter(x => x.s === s && live(x)).map(x => x.seen)), STEP), E.slot(now - FAR, STEP));
      try {
        const { src, rows } = await Live.since(s, STEP, from), R = rows.map(r => a.shift(r, s, src.id)); if (!R.length) continue;
        for (const x of all()) if (x.s === s && live(x) && x.seen < R[0][0]) x.seen = R[0][0]; see(s, R, STEP);      // เก่าเกินกว่าจะไล่ได้ เริ่มจากแท่งแรกที่ได้มา
      } catch (e) { M.bad = s; }                                // เน็ตหลุด รอบหน้าไล่ต่อจากที่เดิม
      await new Promise(r => setTimeout(r, 60));
    }
    if (L.length) { a.save(); a.fresh(); }
  })().finally(() => { busy = null; }));
}
// ผู้ใช้ปรับราคาให้ตรงโบรก ของที่ตั้งไว้เลื่อนตามเท่ากัน
function move(s, k) { for (const x of all()) if (x.s === s) { for (const f of ['p', 'e', 'sl', 'tp1', 'tp2', 'c']) if (x[f]) x[f] += k; if (x.b) { x.b[1] += k; x.b[2] += k; } } }

/* ---------- จอไม่ดับระหว่างเฝ้า ---------- */
let lock = null, asking = false;
async function hush() {                                        // เปิดเสียงเตือนอยู่และหน้านี้อยู่บนจอ = ขอไม่ให้จอดับ เพราะพอจอดับมือถือจะหยุดหน้านี้
  if (!(Live.can && app().S.bell && !document.hidden)) { const k = lock; lock = null; if (k) k.release().catch(() => {}); return; }
  if (lock || asking || !navigator.wakeLock) return; asking = true;
  try { const k = await navigator.wakeLock.request('screen'); k.addEventListener('release', () => { if (lock === k) lock = null; }); lock = k; } catch (e) { /* แบตใกล้หมด เครื่องอาจไม่ให้ */ } finally { asking = false; } if (lock && !app().S.bell) hush();
}
const M = window.Mind = { adopt, MAX, SAY, bad: '', ring, open, drop, note, noted, state, see, patrol, move, price, hush, get on() { return all().filter(live).length; }, get awake() { return !!lock; }, can: !!navigator.wakeLock };
})();
