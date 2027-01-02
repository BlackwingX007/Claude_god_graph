/* engine.js — เครื่องวิเคราะห์กราฟ (ไม่มี UI, ใช้ได้ทั้งในหน้าเว็บ, Web Worker และ Node)
 *
 * หลักการ: ทุกอย่างที่ตรวจเจอ (จุดสวิง, FVG, โซน, สภาพคล่อง) เก็บเป็น "เหตุการณ์"
 * ที่มีเวลาเกิด (at) และเวลาตาย (dead) เสมอ analyze(K, end) จึงเห็นเฉพาะสิ่งที่รู้ได้
 * จริง ณ แท่งที่ end เท่านั้น ใช้โค้ดชุดเดียวกันทั้งบนกราฟและตอนย้อนทดสอบ
 */
(function (root) {
'use strict';
const E = {};
const F = n => new Float64Array(n);

/* ---------- ข้อมูลและค่าพื้นฐาน ---------- */
E.series = (t, o, h, l, c, v, b) => ({ t, o, h, l, c, v, b, n: t.length });

// เวลาเริ่มของแท่งขนาด sec ที่เวลา t อยู่ · สัปดาห์เริ่มวันจันทร์ 00:00 UTC เหมือนแท่ง 1w ของ Binance (1 ม.ค. 1970 เป็นวันพฤหัส จึงเลื่อน 4 วัน)
E.slot = (t, sec) => { const o = sec % 604800 ? 0 : 345600; return Math.floor((t - o) / sec) * sec + o; };

// รวมแท่งเล็กเป็นแท่งใหญ่ (sec = วินาทีต่อแท่งใหม่)
E.resample = function (D, sec) {
  const t = [], o = [], h = [], l = [], c = [], v = [], b = [];
  let k = -1, cur = NaN;
  for (let i = 0; i < D.n; i++) {
    const s = E.slot(D.t[i], sec);
    if (s !== cur) {
      cur = s; k++;
      t.push(s); o.push(D.o[i]); h.push(D.h[i]); l.push(D.l[i]); c.push(D.c[i]); v.push(D.v[i]); b.push(D.b[i]);
    } else {
      if (D.h[i] > h[k]) h[k] = D.h[i];
      if (D.l[i] < l[k]) l[k] = D.l[i];
      c[k] = D.c[i]; v[k] += D.v[i]; b[k] += D.b[i];
    }
  }
  return E.series(t, o, h, l, c, v, b);
};

E.ema = function (src, len) {
  const r = F(src.length), a = 2 / (len + 1);
  r[0] = src[0];
  for (let i = 1; i < src.length; i++) r[i] = r[i - 1] + a * (src[i] - r[i - 1]);
  return r;
};
E.sma = function (src, len) {
  const r = F(src.length); let s = 0;
  for (let i = 0; i < src.length; i++) {
    s += src[i]; if (i >= len) s -= src[i - len];
    r[i] = s / Math.min(i + 1, len);
  }
  return r;
};
/* RSI ของ Wilder: ค่าเฉลี่ยแรกคือค่าเฉลี่ยธรรมดาของ len แท่ง จากนั้น (เดิม × (len − 1) + ใหม่) ÷ len
 * v = ค่า RSI (NaN จนกว่าแท่งจะครบ), g กับ l = ค่าเฉลี่ยขาขึ้นกับขาลง ไว้คิดค่าของแท่งที่ยังไม่ปิด */
const strength = (g, l) => l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l);
E.rsi = function (src, len) {
  const n = src.length, r = { len, v: F(n).fill(NaN), g: F(n), l: F(n) }; let g = 0, l = 0;
  for (let i = 1; i < n; i++) {
    const d = src[i] - src[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0);
    if (i <= len) { g += u / len; l += w / len; } else { g += (u - g) / len; l += (w - l) / len; }
    r.g[i] = g; r.l[i] = l; if (i >= len) r.v[i] = strength(g, l);
  }
  return r;
};
// ถ้าแท่งหน้าปิดห่างจากแท่ง i ไป d ค่า RSI จะเป็นเท่าไร · และกลับกัน: ต้องปิดห่างไปเท่าไร RSI จึงจะเป็น v พอดี
E.rsiNext = (R, i, d) => strength((R.g[i] * (R.len - 1) + Math.max(d, 0)) / R.len, (R.l[i] * (R.len - 1) + Math.max(-d, 0)) / R.len);
E.rsiMove = (R, i, v) => { const k = R.len - 1, q = v / (100 - v), u = k * (q * R.l[i] - R.g[i]); return u >= 0 ? u : k * (R.l[i] - R.g[i] / q); };
E.atr = function (D, len) {
  const r = F(D.n); let a = D.h[0] - D.l[0];
  r[0] = a;
  for (let i = 1; i < D.n; i++) {
    const tr = Math.max(D.h[i], D.c[i - 1]) - Math.min(D.l[i], D.c[i - 1]);
    a += (tr - a) / Math.min(i + 1, len);
    r[i] = a;
  }
  return r;
};

/* ---------- จุดสวิง: ซิกแซก ----------
 * ขาหนึ่งจบเมื่อราคาย้อนกลับ k เท่าของ ATR หรือผ่านสวิงก่อนหน้า สวิงจึงเป็นจุดสูงสุดหรือต่ำสุดของขานั้นเสมอ
 * แท่งเดียวบอกไม่ได้ว่าไปสูงหรือต่ำก่อน ใช้กติกาเดียวกับ TradingView: ราคาเปิดใกล้ฝั่งไหนไปฝั่งนั้นก่อน (เทียบกับแท่งเล็กจริงแล้วถูกราว 80% และเกิน 90% ในแท่งใหญ่ที่มีผล)
 */
const tip = (D, i, s) => s > 0 ? D.h[i] : D.l[i], upFirst = (D, i) => D.h[i] - D.o[i] < D.o[i] - D.l[i];
const after = (D, i, s) => (s > 0) === upFirst(D, i);          // ในแท่ง i ปลายอีกฝั่งเกิดหลังปลายฝั่ง s ไหม
// ปลายของขาใหม่ที่เริ่มจากสวิง z ดูถึงแท่ง end
E.tail = function (D, z, end) {
  const s = -z.s; let b = after(D, z.i, z.s) ? z.i : Math.min(end, z.i + 1);
  for (let j = b + 1; j <= end; j++) if ((tip(D, j, s) - tip(D, b, s)) * s >= 0) b = j;
  return { i: b, p: tip(D, b, s), s };
};
E.zigzag = function (D, A, k) {
  const P = []; let dir = 0, e = 0, hi = 0, lo = 0, z = null;     // dir = ทิศของขาที่กำลังเดิน, e = แท่งที่เป็นปลายขา, z = สวิงล่าสุด
  for (let i = 1; i < D.n; i++) {
    const th = k * A[i], u = upFirst(D, i) ? 1 : -1;
    for (let q = u, n = 0; n < 2; n++, q = -q) {                 // เดินทีละปลายของแท่ง ตามลำดับที่เกิด
      const p = tip(D, i, q);
      if (!dir) {
        if (q > 0) { if (p >= D.h[hi]) hi = i; if (i > lo && p - D.l[lo] >= th) { dir = -1; e = lo; } }
        else { if (p <= D.l[lo]) lo = i; if (i > hi && D.h[hi] - p >= th) { dir = 1; e = hi; } }
        if (!dir) continue;
      }
      if (q === dir) { if ((p - tip(D, e, q)) * q >= 0) e = i; continue; }
      if (i > e && (tip(D, e, dir) - p) * dir >= th || z && (z.p - p) * dir > 0) {
        P.push(z = { i: e, p: tip(D, e, dir), s: dir, at: i }); dir = q; e = E.tail(D, z, i).i;
      }
    }
  }
  return P;
};

// จำนวนเหตุการณ์ที่ "รู้แล้ว" ณ แท่ง end (รายการเรียงตาม at)
E.known = function (list, end) {
  let a = 0, b = list.length;
  while (a < b) { const m = (a + b) >> 1; if (list[m].at <= end) a = m + 1; else b = m; }
  return a;
};

/* ---------- เตรียมข้อมูลครั้งเดียวต่อชุดราคา ---------- */
E.RSI = { len: 14, top: 75, low: 25, warm: 50, back: 50, sl: 4, room: 0.15 };        // top low = แรงสุดขั้วที่ใช้ตามแรง, warm = จำนวนแท่งก่อนที่ค่าจะนิ่งพอให้เชื่อ, back = นับว่า "เพิ่งสุดขั้ว" กี่แท่ง
/* ทิศ 28 วัน ณ เวลา t: ราคาปิดของวันล่าสุดที่จบแล้ว เทียบกับ 28 แท่งวันก่อนหน้า · Y = ชุดแท่งวัน
 * คืน { s: ทิศ, k: เปลี่ยนไปเท่าไร } หรือ null เมื่อแท่งวันไม่พอหรือเก่าเกินไป (ยังไม่ได้เติมถึงเวลานั้น) */
E.WIND = 28;
E.wind = function (Y, t) {
  if (!Y || Y.n <= E.WIND) return null; let a = 0, b = Y.n; while (a < b) { const m = (a + b) >> 1; if (Y.t[m] + 86400 <= t) a = m + 1; else b = m; }
  if (--a < E.WIND || t - Y.t[a] > 6 * 86400) return null; const k = Y.c[a] / Y.c[a - E.WIND] - 1; return { s: Math.sign(k), k };
};
const stepOf = D => { const m = new Map(); let best = 0, n = 0; for (let i = 1; i < D.n && i < 500; i++) { const d = D.t[i] - D.t[i - 1], k = (m.get(d) || 0) + 1; m.set(d, k); if (k > n) { n = k; best = d; } } return best; };      // ขนาดแท่ง = ระยะห่างที่เจอบ่อยสุด (ไฟล์ของผู้ใช้มีช่วงตลาดปิด)
// RSI ของกรอบเวลาที่ใหญ่กว่า รวมจากแท่งของกราฟนี้เอง ค่าที่แท่ง i มาจากแท่งใหญ่ที่ปิดไปแล้วเท่านั้น
const UPPER = [[3600, [3600, 14400]], [14400, [14400, 86400]], [86400, [86400]], [604800, [604800]]];
function upper(D, step) {
  return (UPPER.find(x => step < x[0]) || [0, []])[1].map(sec => {
    const X = E.resample(D, sec), r = E.rsi(X.c, E.RSI.len).v, v = F(D.n).fill(NaN); let j = -1;
    for (let i = 0; i < D.n; i++) { while (j + 1 < X.n && X.t[j + 1] + sec <= D.t[i] + step) j++; if (j >= 20) v[i] = r[j]; }
    return { sec, v };
  });
}
E.prepare = function (D, opt) {
  const o = Object.assign({ minor: 2.4, major: 5 }, opt);
  const raw = E.atr(D, 14), slow = E.sma(raw, 240), n = D.n, A = F(n);
  for (let i = 0; i < n; i++) A[i] = Math.max(raw[i], 0.8 * slow[i]);   // ตลาดเงียบ (วันหยุด/ตีสาม) ไม่ทำให้เกณฑ์เล็กจนเป็นสัญญาณหลอก
  const K = { D, A, opt: o, e20: E.ema(D.c, 20), e50: E.ema(D.c, 50), e200: E.ema(D.c, 200), rsi: E.rsi(D.c, E.RSI.len), step: stepOf(D) };
  K.up = upper(D, K.step);
  // แท่งล่าสุดที่ RSI สุดขั้ว ณ แต่ละแท่ง: hot = เลขแท่ง, side = ทิศ (0 = ยังไม่เคย)
  K.hot = new Int32Array(n).fill(-1); K.side = new Int8Array(n);
  for (let i = 0, k = -1, s = 0; i < n; i++) { const v = K.rsi.v[i]; if (v >= E.RSI.top) { k = i; s = 1; } else if (v <= E.RSI.low) { k = i; s = -1; } K.hot[i] = k; K.side[i] = s; }

  // สวิงย่อย: ใช้ติดป้าย HH/HL/LH/LL และหาสภาพคล่อง
  const sw = K.sw = E.zigzag(D, A, o.minor);
  let ph = null, pl = null;
  for (const p of sw) {
    p.dead = Infinity;
    if (p.s > 0) { p.tag = ph ? (p.p > ph.p ? 'HH' : 'LH') : 'H'; ph = p; }
    else { p.tag = pl ? (p.p < pl.p ? 'LL' : 'HL') : 'L'; pl = p; }
  }
  K.SW = E.zigzag(D, A, o.major);

  // เดินทีละแท่ง: การเบรกโครงสร้าง, การกวาดสภาพคล่อง, FVG, โซน
  const br = K.breaks = [], gaps = K.gaps = [], zones = K.zones = [];
  const hs = [], ls = [];               // สวิงที่ยังไม่ถูกกวาด (เป็น stack เรียงราคาเสมอ)
  let ag = [], az = [], q = 0, H = null, L = null, tr = 0;
  const broke = i => {
    if (H && D.c[i] > H.p) { br.push({ i: H.i, p: H.p, at: i, s: 1, kind: tr < 0 ? 'CHoCH' : 'BOS' }); tr = 1; H = null; }
    if (L && D.c[i] < L.p) { br.push({ i: L.i, p: L.p, at: i, s: -1, kind: tr > 0 ? 'CHoCH' : 'BOS' }); tr = -1; L = null; }
  };
  for (let i = 0; i < n; i++) {
    // 1) สิ่งที่มีอยู่แล้วถูกราคาแท่งนี้ทำลายหรือไม่
    while (hs.length && D.h[i] > hs[hs.length - 1].p) hs.pop().dead = i;
    while (ls.length && D.l[i] < ls[ls.length - 1].p) ls.pop().dead = i;
    if (ag.length) ag = ag.filter(g => {
      if (g.s > 0) { if (D.l[i] < g.top) g.hit.push([i, D.l[i]]); if (D.l[i] <= g.bot) { g.dead = i; return false; } }
      else { if (D.h[i] > g.bot) g.hit.push([i, D.h[i]]); if (D.h[i] >= g.top) { g.dead = i; return false; } }
      return i - g.i < 600;
    });
    if (az.length) az = az.filter(z => {
      if (z.s < 0) { if (D.h[i] >= z.bot) z.touch.push(i); if (D.c[i] > z.top) { z.dead = i; return false; } }
      else { if (D.l[i] <= z.top) z.touch.push(i); if (D.c[i] < z.bot) { z.dead = i; return false; } }
      return i - z.i < 1500;
    });
    // 2) ปิดทะลุสวิงล่าสุด = BOS (ตามเทรนด์) หรือ CHoCH (กลับเทรนด์)
    broke(i);
    // 3) สวิงที่เพิ่งยืนยันที่แท่งนี้ → สภาพคล่อง + โซน
    for (; q < sw.length && sw[q].at === i; q++) {
      const p = sw[q];
      if (p.s > 0) H = p; else L = p;
      if ((tip(D, i, p.s) - p.p) * p.s > 0) p.dead = i; else (p.s > 0 ? hs : ls).push(p);      // แท่งที่ยืนยันสวิงนี้อาจผ่านมันไปแล้วในแท่งเดียวกัน
      const z = zoneFrom(D, A, p);
      if (z) { zones.push(z); az.push(z); }
      broke(i);
    }
    // 4) FVG สามแท่ง
    if (i > 1) {
      const a = A[i - 1], body = D.c[i - 1] - D.o[i - 1];      // แท่งกลางต้องพุ่งไปทางเดียวกับช่องว่าง
      let g = null;
      if (D.l[i] - D.h[i - 2] >= 0.25 * a && body >= 0.7 * a) g = { s: 1, top: D.l[i], bot: D.h[i - 2] };
      else if (D.l[i - 2] - D.h[i] >= 0.25 * a && -body >= 0.7 * a) g = { s: -1, top: D.l[i - 2], bot: D.h[i] };
      if (g) { g.i = i - 1; g.at = i; g.dead = Infinity; g.hit = []; gaps.push(g); ag.push(g); }
    }
  }
  // กวาดสภาพคล่อง = ไส้ทะลุสวิง แล้วปิดกลับมาฝั่งเดิมในแท่งนั้นหรืออีกไม่เกินสองแท่ง (back = แท่งที่ปิดกลับ) ปิดค้างอีกฝั่งนานกว่านั้นคือเบรก ไม่ใช่กวาด
  for (const p of sw) { p.back = Infinity; for (let i = p.dead; i < n && i <= p.dead + 2; i++) if ((D.c[i] - p.p) * p.s < 0) { p.back = i; break; } }
  return K;
};

// โซน supply/demand: แท่งสวนตัวสุดท้ายก่อนราคาพุ่งออกจากสวิง
function zoneFrom(D, A, p) {
  const a = A[p.i], far = Math.min(p.i + 8, p.at);
  let run = 0;
  for (let j = after(D, p.i, p.s) ? p.i : p.i + 1; j <= far; j++) run = Math.max(run, (p.p - tip(D, j, -p.s)) * p.s);
  if (run < 2 * a) return null;
  let q = p.i;
  for (let j = p.i; j >= Math.max(0, p.i - 3); j--) if ((D.c[j] - D.o[j]) * p.s >= 0) { q = j; break; }
  let top, bot;
  if (p.s > 0) { top = p.p; bot = Math.min(D.o[q], D.c[q]); bot = Math.max(top - 1.5 * a, Math.min(bot, top - 0.4 * a)); }
  else { bot = p.p; top = Math.max(D.o[q], D.c[q]); top = Math.min(bot + 1.5 * a, Math.max(top, bot + 0.4 * a)); }
  return { s: -p.s, top, bot, i: q, at: p.at, dead: Infinity, touch: [], run: run / a };
}

/* ---------- อ่านกราฟ ณ แท่ง end ---------- */
const alive = (x, end) => x.at <= end && x.dead > end;

E.trendAt = function (K, end) {
  const k = E.known(K.breaks, end), last = k ? K.breaks[k - 1] : null;
  const m = Math.max(0, end - 10), c = K.D.c[end];
  const vote = [
    last ? last.s : 0,
    end < 49 ? 0 : Math.sign(K.e50[end] - K.e50[m]),
    end < 199 ? 0 : Math.sign(c - K.e200[end])                 // แท่งยังไม่ครบ 200 ค่า EMA200 ยังไม่มีความหมาย
  ];
  const dir = vote[0] && (vote[1] === vote[0] || vote[2] === vote[0]) ? vote[0] : 0;   // โครงสร้างนำ และ EMA อย่างน้อยหนึ่งเส้นเห็นด้วย
  return { dir, vote, last };
};

E.liquidityAt = function (K, end, back) {
  const r = { bsl: [], ssl: [] }, from = end - (back || 500);
  for (let k = E.known(K.sw, end) - 1; k >= 0 && K.sw[k].i >= from; k--) {
    const p = K.sw[k];
    if (p.dead > end) (p.s > 0 ? r.bsl : r.ssl).push(p);   // เรียงจากใกล้ราคาไปไกลเสมอ
  }
  return r;
};

// ช่องว่างที่เหลืออยู่จริง ณ end (หักส่วนที่ถูกเติมไปแล้ว)
function gapAt(g, end) {
  let e = g.s > 0 ? g.top : g.bot;
  for (const [i, p] of g.hit) { if (i > end) break; e = g.s > 0 ? Math.min(e, p) : Math.max(e, p); }
  return g.s > 0 ? { top: e, bot: g.bot } : { top: g.top, bot: e };
}
E.gapsAt = function (K, end, back) {
  const r = [], a = K.A[end];
  for (let k = E.known(K.gaps, end) - 1; k >= 0 && K.gaps[k].i >= end - (back || 200); k--) {
    const g = K.gaps[k];
    if (g.dead <= end) continue;
    const z = gapAt(g, end);
    if (z.top - z.bot < 0.12 * a) continue;
    r.push({ s: g.s, i: g.i, at: g.at, top: z.top, bot: z.bot, full: [g.top, g.bot], fresh: !g.hit.length || g.hit[0][0] > end });
  }
  return r;
};
E.zonesAt = function (K, end, back) {
  const r = [];
  for (let k = E.known(K.zones, end) - 1; k >= 0 && K.zones[k].i >= end - (back || 400); k--) {
    const z = K.zones[k];
    if (z.dead <= end) continue;
    let n = 0, prev = -9;
    for (const i of z.touch) { if (i > end) break; if (i - prev > 3) n++; prev = i; }
    r.push({ s: z.s, i: z.i, at: z.at, top: z.top, bot: z.bot, run: z.run, tests: n });
  }
  return r;
};

// ขาหลักสำหรับลาก Fibonacci: ขาล่าสุดที่ใหญ่พอ (≥ 7 ATR) และราคายังอยู่ข้างใน ถ้าไม่มีใช้ขาที่ยาวสุด
E.legAt = function (K, end) {
  const D = K.D, k = E.known(K.SW, end), a = K.A[end];
  if (!k) return null;
  const P = K.SW.slice(Math.max(0, k - 4), k), last = P[P.length - 1];
  P.push(Object.assign(E.tail(D, last, end), { live: true }));
  let best = null;
  for (let j = 1; j < P.length; j++) {
    const A0 = P[j - 1], B0 = P[j], size = Math.abs(A0.p - B0.p), c = D.c[end];
    if (c > Math.max(A0.p, B0.p) || c < Math.min(A0.p, B0.p)) continue;
    let ok = true;                                             // หลังจบขา ต้องไม่มีใครทะลุปลายขา
    for (let m = B0.i + 1; m <= end; m++) if (B0.s > 0 ? D.h[m] > B0.p : D.l[m] < B0.p) { ok = false; break; }
    if (!ok || size < 4 * a) continue;
    if (size >= 7 * a || !best || (best.size < 7 * a && size > best.size)) best = { a: A0, b: B0, size };
  }
  if (!best) return null;
  best.dir = Math.sign(best.b.p - best.a.p);
  best.at = r => best.b.p + (best.a.p - best.b.p) * r;         // 0 = ปลายขา, 1 = ต้นขา
  best.now = (D.c[end] - best.b.p) / (best.a.p - best.b.p);
  return best;
};

// เส้นเทรนด์: เส้นผ่านสวิงที่มีจุดแตะมากสุดและยังไม่ถูกปิดทะลุ
E.trendlineAt = function (K, end, dir, back) {
  const D = K.D, tol = 0.35 * K.A[end], P = [];
  for (let k = E.known(K.sw, end) - 1; k >= 0 && K.sw[k].i >= end - (back || 260); k--)
    if (K.sw[k].s === (dir < 0 ? 1 : -1)) P.unshift(K.sw[k]);
  let best = null;
  for (let x = 0; x < P.length; x++) for (let y = x + 1; y < P.length; y++) {
    const a = P[x], b = P[y], m = (b.p - a.p) / (b.i - a.i);
    if (b.i - a.i < 12 || m * dir <= 0) continue;
    const at = i => a.p + m * (i - a.i);
    if (Math.abs(at(end) - D.c[end]) > 9 * K.A[end]) continue;
    let bad = 0, hit = 0;
    for (let i = a.i; i <= end && bad < 3; i++) if ((D.c[i] - at(i)) * dir < -tol) bad++;
    if (bad > 1) continue;
    for (const c of P) if (c.i >= a.i && Math.abs(c.p - at(c.i)) <= tol) hit++;
    const sc = hit * 3 + (b.i - a.i) / 60 - Math.abs(at(end) - D.c[end]) / K.A[end] / 4;
    if (!best || sc > best.sc) best = { a, b, m, hit, sc, at, dir };
  }
  return best;
};

/* ---------- แผนเทรด ----------
 * ตามแรง (kind rsi): แท่งปิดที่ RSI ≥ 75 ซื้อตาม ≤ 25 ขายตาม เข้าทันที SL ห่าง 4 ATR (E.RSI.sl) เป้า 2R กับ 5R มาก่อนแผนอื่นเสมอ
 *   แผนขายที่ SL ห่างเกิน 15% ของราคาไม่เสนอ (E.RSI.room): TP1 ต้องให้ราคาลงเกิน 30% ก่อนปี 2024 ถึงเป้าแค่ 15 จาก 214 ไม้ เฉลี่ย −0.44R ช่วงสอบก็ขาดทุน
 *   ต้องไปทางเดียวกับทิศ 28 วัน (K.day = ฟังก์ชันที่คืนชุดแท่งวัน) ถ้าสวน against = true ไม่นับเป็นแผน · ไม่รู้ทิศ (wind = null) ใช้ RSI อย่างเดียว
 * รอย่อ (kind zone gap): ตั้งออเดอร์รอในโซนหรือ FVG ต้องผ่านอย่างน้อย 6 จาก 8 ข้อข้างล่าง ทิศ 28 วันไม่ช่วยแผนชนิดนี้จึงไม่ใช้
 * เลือกกฎจากราคาปี 2012–2023 แล้วสอบกับช่วงที่ไม่ได้ใช้เลือก ผลสอบอยู่ใน ODDS ของ panel.js แก้กฎแล้วต้องสอบใหม่
 */
E.REASONS = {
  gap: 'จุดเข้าอยู่ใน FVG',
  aged: 'FVG เปิดค้างมาแล้ว 6 แท่งขึ้นไป',
  stack: 'โซนกับ FVG ซ้อนกัน',
  near: 'ราคาอยู่ห่างจุดเข้าไม่เกิน 1 ATR',
  rsi: 'RSI เพิ่งสุดขั้วทางเดียวกัน (75/25 ใน 50 แท่ง)',
  big: 'RSI กรอบเวลาใหญ่แรงทางเดียวกัน (70/30)',
  calm: 'ราคาไม่ได้พุ่งสวนแผนอยู่',
  fresh: 'โซนถูกแตะไม่ถึง 2 ครั้ง (FVG ผ่านเสมอ)'
};
E.planAt = function (K, end, ctx) {
  const D = K.D, a = K.A[end], c = D.c[end], liq = ctx.liq, out = [];
  const hot = K.side[end], ago = end - K.hot[end], run = end < 12 ? NaN : (c - D.c[end - 12]) / (a * Math.sqrt(12));      // run = ราคาวิ่งไปแค่ไหนใน 12 แท่ง เทียบกับการเดินสุ่ม
  if (hot && !ago && end >= E.RSI.warm) {
    const risk = E.RSI.sl * a, at = k => c + hot * k * risk;
    if (risk > c * (hot < 0 ? E.RSI.room : 1 - E.FLOOR)) ctx.deep = { s: hot, rsi: K.rsi.v[end], part: risk / c };      // ราคาแกว่งแรงเกินไป ไม่เสนอ เก็บไว้บอกเหตุผล
    else { const wind = K.day ? E.wind(K.day(), D.t[end] + K.step) : null; out.push({ s: hot, kind: 'rsi', now: true, against: !!wind && wind.s === -hot, wind, entry: c, sl: at(-1), tp1: at(2), tp2: at(5), tpk: '5R', risk, rr: 5, why: [], score: 0, dist: 0, rsi: K.rsi.v[end] }); }
  }
  for (const s of [1, -1]) {
    const areas = ctx.zones.filter(z => z.s === s).map(z => ({ kind: 'zone', src: z, top: z.top, bot: z.bot }))
      .concat(ctx.gaps.filter(g => g.s === s).map(g => ({ kind: 'gap', src: g, top: g.top, bot: g.bot, mid: (g.full[0] + g.full[1]) / 2 })));
    for (const z of areas) {
      const entry = z.mid || (z.top + z.bot) / 2, dist = (c - entry) * s;      // FVG เข้าที่กึ่งกลางของช่องเต็ม (consequent encroachment)
      if (z.mid && (s > 0 ? z.top <= z.mid : z.bot >= z.mid)) continue;      // ราคาเคยเติมเลยกึ่งกลางไปแล้ว ช่องนี้ใช้เป็นจุดเข้าไม่ได้อีก
      if (dist < 0.05 * a || dist > 4 * a) continue;           // ต้องเป็นออเดอร์รอ ไม่ไล่ราคา
      let sl = (s > 0 ? z.bot : z.top) - s * 0.5 * a;
      const pool = s > 0 ? liq.ssl : liq.bsl;                  // มีสวิงอยู่ใต้โซนนิดเดียว → ซ่อน SL หลังสวิง
      for (const p of pool) if ((sl - p.p) * s > -0.5 * a && (sl - p.p) * s < a) { sl = p.p - s * 0.25 * a; break; }
      const risk = Math.abs(entry - sl);
      if (risk < 0.6 * a || risk > 3.2 * a) continue;
      let tp2 = NaN, tpk = '';
      for (const p of (s > 0 ? liq.bsl : liq.ssl)) if ((p.p - entry) * s >= 2.2 * risk && (p.p - c) * s >= 0.5 * a) { tp2 = p.p; tpk = s > 0 ? 'BSL' : 'SSL'; break; }
      if (!(Math.abs(tp2 - entry) <= 8 * risk)) { tp2 = entry + s * 3 * risk; tpk = '3R'; if ((tp2 - c) * s < 0.5 * a) continue; }      // เป้าที่ราคาผ่านไปแล้วหรือจ่อถึงอยู่ แผนจะตายทันที ไม่ต้องเสนอ
      const tp1 = entry + s * 2 * risk; if (Math.min(sl, tp1, tp2) < E.FLOOR * entry) continue;
      const gap = z.kind === 'gap', ok = {
        gap, aged: gap && end - z.src.i >= 6, stack: areas.some(q => q.kind !== z.kind && q.bot <= z.top && q.top >= z.bot), near: dist / a <= 1,
        rsi: hot === s && ago <= E.RSI.back, big: K.up.some(u => (u.v[end] - 50) * s >= 20), calm: run * s > -1 && !(hot === -s && ago <= 8), fresh: gap || z.src.tests < 2
      }, why = Object.keys(E.REASONS).filter(k => ok[k]);
      out.push({ s, kind: z.kind, area: z, entry, sl, tp1, tp2, tpk, risk, rr: Math.abs(tp2 - entry) / risk, why, score: why.length, dist: dist / a });
    }
  }
  const hit = p => p.now && !p.against ? 1 : 0; return out.sort((x, y) => hit(y) - hit(x) || y.score - x.score || x.dist - y.dist);
};
E.FLOOR = 0.2;                                                   // ทุกราคาในแผนต้องไม่ต่ำกว่า 20% ของจุดเข้า: เป้าที่ต้องให้ราคาลงเกิน 80% ไม่เคยถึงเลยตั้งแต่ปี 2018 (0 จาก 712 ไม้)
E.MIN_SCORE = 6; E.WAIT = 36; E.HOLD = 288;                      // WAIT = ออเดอร์รอได้กี่แท่ง, HOLD = ถือได้ไม่เกินกี่แท่ง
E.ready = p => p.now ? !p.against : p.score >= E.MIN_SCORE;      // ผ่านเกณฑ์พอจะเสนอเป็นแผนไหม
E.best = plans => plans.length && E.ready(plans[0]) ? plans[0] : null;

E.analyze = function (K, end, full) {
  const D = K.D, r = { end, c: D.c[end], atr: K.A[end] };
  r.trend = E.trendAt(K, end);
  r.liq = E.liquidityAt(K, end);
  r.gaps = E.gapsAt(K, end);
  r.zones = E.zonesAt(K, end);
  r.leg = E.legAt(K, end);
  const plans = r.plans = E.planAt(K, end, r);
  r.long = plans.find(p => p.s > 0) || null;
  r.short = plans.find(p => p.s < 0) || null;
  r.plan = E.best(plans);
  if (full) {
    const d = r.trend.dir || (r.leg ? r.leg.dir : 0) || 1;
    r.line = E.trendlineAt(K, end, d) || E.trendlineAt(K, end, -d);
    r.swings = K.sw.slice(0, E.known(K.sw, end)).filter(p => p.i > end - 320);
    r.breaks = K.breaks.slice(0, E.known(K.breaks, end)).filter(b => b.i > end - 320);
    const R = K.rsi, k = K.hot[end], to = v => D.c[end] + E.rsiMove(R, end, v);      // hot = RSI สุดขั้วครั้งล่าสุด, up down = แท่งหน้าต้องปิดที่ราคาไหน RSI จึงจะถึงเกณฑ์
    r.rsi = isNaN(R.v[end]) ? null : { v: R.v[end], hot: k >= 0 ? { i: k, s: K.side[end], v: R.v[k] } : null, big: K.up.map(u => ({ sec: u.sec, v: u.v[end] })).filter(u => !isNaN(u.v)), up: to(E.RSI.top), down: to(E.RSI.low) };
  }
  return r;
};

/* ---------- ย้อนทดสอบ ---------- */
// จำลอง 1 ไม้: คืนผลเป็นจำนวนเท่าของความเสี่ยง (R) หลังหักสเปรด · แผนตามแรงเข้าตั้งแต่เปิดแท่งถัดไป แผนรอย่อรอราคามาแตะ
E.simulate = function (D, end, p, o) {
  const s = p.s, wait = o.wait, hold = o.hold, cost = o.cost / p.risk;
  let i = end + 1, f = p.now && i < D.n ? i : -1;
  for (; f < 0 && i < D.n && i <= end + wait; i++) {
    if (s > 0 ? D.l[i] <= p.entry : D.h[i] >= p.entry) { f = i; break; }
    if (s > 0 ? D.h[i] >= p.tp2 : D.l[i] <= p.tp2) return { fill: -1, exit: i, r: 0, res: 'ran' };  // วิ่งไปเป้าก่อนย่อมาหา
  }
  if (f < 0) return { fill: -1, exit: Math.min(i, D.n - 1), r: 0, res: 'miss' };
  let t1 = -1, mfe = 0;
  for (i = f; i < D.n && i <= f + hold; i++) {
    const adv = s > 0 ? D.l[i] : D.h[i], fav = s > 0 ? D.h[i] : D.l[i];
    if ((adv - p.sl) * s <= 0) return { fill: f, exit: i, r1: t1 >= 0 ? 2 - cost : -1 - cost, r2: -1 - cost, t1, mfe, res: 'sl' };  // แท่งเดียวโดนทั้งคู่ = นับว่าโดน SL ก่อน
    if (i > f || p.now) {
      mfe = Math.max(mfe, (fav - p.entry) * s / p.risk);
      if (t1 < 0 && (fav - p.tp1) * s >= 0) t1 = i;
      if ((fav - p.tp2) * s >= 0) return { fill: f, exit: i, r1: 2 - cost, r2: p.rr - cost, t1, mfe, res: 'tp2' };
    }
  }
  i = Math.min(i, D.n - 1);
  const m = (D.c[i] - p.entry) * s / p.risk - cost;
  return { fill: f, exit: i, r1: t1 >= 0 ? 2 - cost : m, r2: m, t1, mfe, res: 'time' };
};

E.start = n => Math.max(60, Math.min(300, n >> 2));             // แท่งแรกที่เริ่มนับ: รอค่าต่างๆ นิ่งก่อน ประวัติสั้น (เช่นกราฟสัปดาห์) เริ่มเร็วขึ้น
E.backtest = function (K, o) {
  o = Object.assign({ from: E.start(K.D.n), to: K.D.n - 2, wait: E.WAIT, hold: E.HOLD, cost: 0, pick: null, progress: null }, o);
  const D = K.D, out = [];
  let i = o.from, tick = 0;
  while (i < o.to) {
    const r = E.analyze(K, i), p = o.pick ? o.pick(r, i, K) : r.plan;
    if (!p) { i++; continue; }
    const x = E.simulate(D, i, p, o);
    if (x.fill < 0) { i = Math.max(i + 1, Math.min(x.exit, i + 6)); continue; }   // ไม่ถูกเติม → คิดแผนใหม่
    out.push({ i, s: p.s, score: p.score, why: p.why, with: p.s === r.trend.dir, kind: p.kind, now: !!p.now, rr: p.rr, risk: p.risk, entry: p.entry, sl: p.sl, tp2: p.tp2, fill: x.fill, exit: x.exit, r1: x.r1, r2: x.r2, t1: x.t1, res: x.res });
    i = x.exit + 1;
    if (o.progress && (++tick & 15) === 0) o.progress((i - o.from) / (o.to - o.from));
  }
  return out;
};
E.stats = function (list, key) {
  const n = list.length; let w = 0, s = 0, s2 = 0, eq = 0, pk = 0, dd = 0;
  for (const x of list) { const r = x[key]; if (r > 0) w++; s += r; s2 += r * r; eq += r; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); }
  const m = n ? s / n : 0, sd = n > 1 ? Math.sqrt(Math.max(0, s2 / n - m * m)) : 0;
  return { n, win: n ? w / n : 0, avg: m, sum: s, se: n ? sd / Math.sqrt(n) : 0, dd };
};

root.Engine = E;
if (typeof module !== 'undefined') module.exports = E;
})(typeof self !== 'undefined' ? self : globalThis);
