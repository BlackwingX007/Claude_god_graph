/* lab.js — ส่วนต่อของ Engine: อินดิเคเตอร์, นับคลื่น Elliott, เทียบอดีต, ฉากทัศน์, ทดสอบ SL/TP
 * กติกาเดิม: ทุกฟังก์ชันรับ end และใช้เฉพาะแท่งที่ ≤ end
 */
(function (root) {
'use strict';
const E = root.Engine || require('./engine.js');
const F = n => new Float64Array(n);
const bell = (x, mid, w) => Math.exp(-0.5 * ((x - mid) / w) ** 2);

/* ---------- แข่งแตะ: ราคาแตะ +up หรือ −dn ก่อนกัน (หน่วยราคา) ---------- */
E.race = function (D, i, s, up, dn, max, stop) {
  const c = D.c[i], hiT = c + (s > 0 ? up : dn), loT = c - (s > 0 ? dn : up), last = Math.min(stop == null ? D.n - 1 : stop, i + max);
  for (let j = i + 1; j <= last; j++) {
    const H = D.h[j] >= hiT, L = D.l[j] <= loT;
    if (H && L) return 0;                       // แท่งเดียวแตะทั้งสองฝั่ง: ไม่รู้ลำดับ ไม่นับ
    if (H) return s > 0 ? 1 : -1;
    if (L) return s > 0 ? -1 : 1;
  }
  return 0;
};
// ความแม่นของสัญญาณ: หลังสัญญาณ ราคาไปถูกทาง 1.5 ATR ก่อนผิดทาง 1.5 ATR กี่ครั้ง (โยนเหรียญ = 50%)
E.hitRate = function (K, list, end) {
  let w = 0, n = 0;
  for (const s of list) {
    if (s.i >= end) break;
    const r = E.race(K.D, s.i, s.s, 1.5 * K.A[s.i], 1.5 * K.A[s.i], 200, end);
    if (r) { n++; if (r > 0) w++; }
  }
  return { n, w, p: n ? w / n : 0 };
};

/* ---------- อินดิเคเตอร์ ---------- */
E.ribbon = K => [8, 11, 15, 20, 26, 33, 41, 50, 60, 72].map(n => E.ema(K.D.c, n));

// เส้นเทรนด์หลัก + ป้าย Buy/Sell เมื่อราคาย่อสวนเส้นแล้วกลับตัว
E.trendBand = function (K) {
  const D = K.D, n = D.n, base = E.ema(E.ema(D.c, 90), 12), dir = new Int8Array(n), e8 = E.ema(D.c, 8), sig = [];
  let d = 0, cool = -99, dip = -99;
  for (let i = 0; i < n; i++) {
    const sl = i > 6 ? (base[i] - base[i - 6]) / K.A[i] : 0;
    if (sl > 0.1) d = 1; else if (sl < -0.1) d = -1;
    dir[i] = d;
    if (d && (D.c[i] - e8[i]) * d < -0.8 * K.A[i]) dip = i;
    if (d && i > 120 && i - dip <= 4 && i > dip && (D.c[i] - e8[i]) * d > 0 && (D.c[i] - D.o[i]) * d > 0 && i - cool > 10) { sig.push({ i, s: d }); cool = i; dip = -99; }
  }
  return { base, dir, sig, w: E.sma(K.A, 60) };
};

// คลื่นขอบบน/ล่าง: ราคาแทงออกนอกขอบแล้วปิดกลับเข้ามา = สัญญาณ
E.waves = function (K) {
  const D = K.D, n = D.n, mid = E.ema(E.ema(D.c, 18), 9), w = E.sma(K.A, 60), up = F(n), dn = F(n), sig = [];
  let cs = -99, cb = -99;
  for (let i = 0; i < n; i++) {
    up[i] = mid[i] + 2.3 * w[i]; dn[i] = mid[i] - 2.3 * w[i];
    if (i < 60) continue;
    if (D.h[i] > up[i] && D.c[i] < up[i] && D.c[i] < D.o[i] && i - cs > 8) { sig.push({ i, s: -1 }); cs = i; }
    if (D.l[i] < dn[i] && D.c[i] > dn[i] && D.c[i] > D.o[i] && i - cb > 8) { sig.push({ i, s: 1 }); cb = i; }
  }
  return { mid, up, dn, w, sig };
};

// โปรไฟล์วอลุ่มของช่วงที่เห็น แยกแรงซื้อ/แรงขาย
E.profile = function (D, from, to, rows) {
  let hi = -Infinity, lo = Infinity;
  for (let i = from; i <= to; i++) { hi = Math.max(hi, D.h[i]); lo = Math.min(lo, D.l[i]); }
  const buy = F(rows), sell = F(rows), st = (hi - lo) / rows || 1;
  for (let i = from; i <= to; i++) {
    const a = Math.max(0, Math.floor((D.l[i] - lo) / st)), b = Math.min(rows - 1, Math.floor((D.h[i] - lo) / st)), k = b - a + 1;
    for (let r = a; r <= b; r++) { buy[r] += D.b[i] / k; sell[r] += (D.v[i] - D.b[i]) / k; }
  }
  let poc = 0, max = 0;
  for (let r = 0; r < rows; r++) if (buy[r] + sell[r] > max) { max = buy[r] + sell[r]; poc = r; }
  return { lo, st, rows, buy, sell, max, poc: lo + (poc + 0.5) * st };
};

/* ---------- นับคลื่น Elliott ----------
 * ลองซิกแซกหลายขนาด ทุกจุดเริ่มที่เป็นไปได้ ตัดชุดที่ผิดกฎทิ้ง แล้วให้คะแนนตามสัดส่วน Fibonacci
 * กฎ: คลื่น 2 ห้ามย่อเกินต้นคลื่น 1 · คลื่น 3 ห้ามสั้นสุด · คลื่น 4 ห้ามทับยอดคลื่น 1
 * ความยาวคลื่นวัดเป็นเปอร์เซ็นต์ของราคา (log) ตามหนังสือ Elliott Wave Principle ไม่ใช่เป็นดอลลาร์ กรอบเล็กแทบไม่ต่างกัน แต่กรอบวันกับสัปดาห์ต่างมาก และเป้าขาลงไม่มีทางติดลบ
 */
E.elliott = function (K, end) {
  const D = K.D, from = Math.max(0, end - 900), all = [];
  const cut = k => D[k].slice(from, end + 1), d = E.series(cut('t'), cut('o'), cut('h'), cut('l'), cut('c'), cut('v'), cut('b')), A = K.A.slice(from, end + 1), n = d.n - 1;
  for (const k of [2.4, 3, 3.8, 4.8, 6, 7.5, 9.5, 12]) {
    const P = E.zigzag(d, A, k); if (P.length < 3) continue;
    P.push(Object.assign(E.tail(d, P[P.length - 1], n), { live: true }));
    for (let s = Math.max(0, P.length - 9); s <= P.length - 4; s++) {
      const Q = P.slice(s, s + 6), dir = Math.sign(Q[1].p - Q[0].p), w = [];
      for (let j = 1; j < Q.length; j++) w.push(Math.abs(Math.log(Q[j].p / Q[j - 1].p)));
      const N = w.length, rest = P.slice(s + 6), up = (a, b) => (a - b) * dir > 0;
      if (w[1] >= w[0] || !up(Q[2].p, Q[0].p)) continue;                                  // กฎคลื่น 2
      if (!up(Q[3].p, Q[1].p)) continue;                                                   // คลื่น 3 ต้องผ่านยอดคลื่น 1
      if (N >= 4 && !up(Q[4].p, Q[1].p)) continue;                                         // กฎคลื่น 4
      if (N >= 5 && (w[2] < w[0] && w[2] < w[4])) continue;                                // กฎคลื่น 3
      if (N >= 5 && !up(Q[5].p, Q[3].p) && !Q[5].live) continue;                           // คลื่น 5 จบแล้วต้องทำจุดใหม่
      if (rest.length > 3) continue;
      const sc = [bell(w[1] / w[0], 0.6, 0.18), Math.max(bell(w[2] / w[0], 1.62, 0.5), bell(w[2] / w[0], 2.62, 0.6))];
      if (N >= 4) sc.push(bell(w[3] / w[2], 0.4, 0.15));
      if (N >= 5 && up(Q[5].p, Q[3].p)) sc.push(Math.max(bell(w[4] / w[0], 1, 0.3), bell(w[4] / (w[0] + w[2] - w[1]), 0.62, 0.2)));
      const span = Q[Q.length - 1].i - Q[0].i, size = Math.abs(Q[Q.length - 1].p - Q[0].p) / A[n];
      let abc = null;
      if (rest.length) {                                                                    // หลังคลื่น 5: A-B-C
        abc = rest; const t = Q[5].p;
        if (rest.some(r => up(r.p, t) || up(Q[0].p, r.p))) continue;                       // ต้องอยู่ระหว่างต้นคลื่น 1 กับยอดคลื่น 5
        if (rest.length >= 3) sc.push(bell(Math.log(rest[2].p / rest[1].p) / Math.log(rest[0].p / t), 1, 0.35));
      }
      const fit = sc.reduce((a, b) => a + b, 0) / sc.length;
      all.push({ k, dir, pts: Q.concat(abc || []), n: N, abc: abc ? abc.length : 0, fit, rank: fit + Math.min(0.25, size / 80) + Math.min(0.15, span / 900) + (N >= 4 ? 0.1 : 0) });
    }
  }
  if (!all.length) return null;
  all.sort((a, b) => b.rank - a.rank);
  const W = all[0], Q = W.pts, dir = W.dir, live = Q[Q.length - 1].live;
  W.pts = Q.map(q => ({ i: q.i + from, p: q.p, s: q.s, live: !!q.live }));
  const len = (a, b) => Math.abs(Math.log(Q[a].p / Q[b].p)), go = (p, k) => p * Math.exp(k);      // go = เดินจากราคา p ไปอีก k (หน่วย log)
  // เป้าคลื่น 5 เทียบคลื่น 1 · ถ้าคลื่น 3 สั้นกว่าคลื่น 1 คลื่น 5 ต้องสั้นกว่าคลื่น 3 ไม่งั้นคลื่น 3 จะกลายเป็นคลื่นที่สั้นสุดซึ่งผิดกฎ
  const five = p => { const w1 = len(0, 1), w3 = len(2, 3); let a = 0.8 * w1, b = 1.2 * w1; if (w3 < w1) { b = w3; a = Math.min(a, 0.618 * w1); if (a > 0.95 * b) a = 0.8 * b; } return [go(p, dir * a), go(p, dir * b)]; };
  // เป้าคลื่น 4: ย่อ 0.3–0.5 ของคลื่น 3 แต่ไม่ล้ำเข้าเขตคลื่น 1
  const four = () => { const lim = Q[1].p, f = k => go(Q[3].p, -dir * k * len(2, 3)), in1 = p => (p - lim) * dir <= 0, a = f(0.3), b = f(0.5); return [in1(a) ? Math.sqrt(Q[3].p * lim) : a, in1(b) ? lim : b]; };
  // คลื่นที่กำลังเดินอยู่ เป้า และจุดที่ทำให้การนับนี้ผิด
  if (W.abc) {
    const top = Q[5].p, whole = len(0, 5);
    W.now = 'ABC'[W.abc - 1]; W.bad = top;
    if (W.abc === 1) { W.zone = [go(top, -dir * 0.382 * whole), go(top, -dir * 0.618 * whole)]; W.next = -dir; }
    else if (W.abc === 2) { W.zone = [go(Q[6].p, dir * 0.5 * len(5, 6)), go(Q[6].p, dir * 0.786 * len(5, 6))]; W.next = dir; W.then = [go(Q[7].p, -dir * 0.8 * len(5, 6)), go(Q[7].p, -dir * 1.2 * len(5, 6))]; }
    else { W.zone = [go(Q[7].p, -dir * 0.8 * len(5, 6)), go(Q[7].p, -dir * 1.2 * len(5, 6))]; W.bad = Q[7].p; W.next = -dir; }
    W.done = (Q[Q.length - 1].p - W.zone[0]) * W.next >= 0;
  } else if (W.n === 5) { W.now = '5'; W.zone = five(Q[4].p); W.bad = Q[4].p; W.next = dir; W.done = (Q[5].p - W.zone[0]) * dir >= 0; }
  else if (W.n === 4) { W.now = '4'; W.zone = four(); W.bad = Q[1].p; W.next = -dir; W.done = (W.zone[0] - Q[4].p) * dir >= 0; W.then = five(Q[4].p); }
  else { W.now = '3'; W.zone = [go(Q[2].p, dir * 1.3 * len(0, 1)), go(Q[2].p, dir * 1.8 * len(0, 1))]; W.bad = Q[2].p; W.next = dir; W.done = (Q[3].p - W.zone[0]) * dir >= 0; }
  W.live = live;
  const alt = all.find(a => a !== W && (a.dir !== W.dir || a.n !== W.n || a.abc !== W.abc));
  if (alt) W.alt = { dir: alt.dir, now: alt.abc ? 'ABC'[alt.abc - 1] : String(alt.n), fit: alt.fit };
  return W;
};

/* ---------- เทียบอดีต: ช่วงที่หน้าตาเหมือนตอนนี้ แล้วหลังจากนั้นเกิดอะไรขึ้น ----------
 * ระยะวัดเป็นเปอร์เซ็นต์ของราคาเทียบกับ ATR เป็นเปอร์เซ็นต์ (far) แล้วแปลงกลับเป็นราคาด้วย at() กรอบเล็กเท่ากับวัดเป็นดอลลาร์ กรอบใหญ่ราคาไม่มีทางติดลบ
 */
const far = (p, c, a) => Math.log(p / c) * c / a, near = (x, c, a) => c * Math.exp(x * a / c); E.far = far;
E.similar = function (K, end, o) {
  o = Object.assign({ len: 48, ahead: 36, top: 40 }, o);
  const D = K.D, L = o.len, x = F(L), a0 = K.A[end], c0 = D.c[end], list = [];
  if (end < L + 300) return null;
  for (let j = 0; j < L; j++) x[j] = far(D.c[end - L + 1 + j], c0, a0);
  for (let e = L + 60; e <= end - L - o.ahead; e++) {
    const a = K.A[e], c = D.c[e]; let d = 0;
    for (let j = 0; j < L; j++) { const v = far(D.c[e - L + 1 + j], c, a) - x[j]; d += v * v * (0.4 + 0.6 * j / L); }
    list.push([d, e]);
  }
  list.sort((p, q) => p[0] - q[0]);
  const hit = [];
  for (const [d, e] of list) {
    if (hit.length >= o.top) break;
    if (hit.some(h => Math.abs(h.e - e) < L / 2)) continue;
    const p = F(o.ahead + 1); for (let j = 1; j <= o.ahead; j++) p[j] = far(D.c[e + j], D.c[e], K.A[e]);
    let sx = 0, sy = 0, sxy = 0, sxx = 0, syy = 0;
    for (let j = 0; j < L; j++) { const u = x[j], v = far(D.c[e - L + 1 + j], D.c[e], K.A[e]); sx += u; sy += v; sxy += u * v; sxx += u * u; syy += v * v; }
    const cor = (L * sxy - sx * sy) / Math.sqrt((L * sxx - sx * sx) * (L * syy - sy * sy));
    hit.push({ e, d, cor, p });
  }
  // ขอบบน ขอบล่าง และค่ากลาง: ตำแหน่ง r(n+1) โอกาสที่ครั้งใหม่จบต่ำกว่าจึงเป็น r พอดีไม่ว่ามีกี่ช่วง (เดิมหยิบตัวที่ r·n ตอนมีแค่ 6 ช่วง ขอบ 80% ถูกจริงแค่ 72%)
  const q = r => { const y = F(o.ahead + 1); for (let j = 1; j <= o.ahead; j++) { const s = hit.map(h => h.p[j]).sort((m, n) => m - n); const h = Math.max(0, Math.min(s.length - 1, r * (s.length + 1) - 1)), i = Math.floor(h); y[j] = s[i] + (h - i) * ((i + 1 < s.length ? s[i + 1] : s[i]) - s[i]); } return y; };
  const up = hit.filter(h => h.p[o.ahead] > 0).length;
  return { hit, n: hit.length, up, ahead: o.ahead, len: L, lo: q(0.2), mid: q(0.5), hi: q(0.8), pool: list.length, at: v => near(v, c0, a0) };
};

/* ---------- สามฉากทัศน์: ด่านบน ด่านล่าง และในกรอบ พร้อมโอกาสที่สอบกับราคาจริงแล้ว ---------- */
E.levelsAt = function (K, end, r, more) {
  const c = K.D.c[end], a = K.A[end], up = [], dn = [];
  const add = (p, tag) => { if (p > c + 0.8 * a) up.push({ p, tag }); else if (p < c - 0.8 * a) dn.push({ p, tag }); };
  r.liq.bsl.forEach(x => add(x.p, 'BSL')); r.liq.ssl.forEach(x => add(x.p, 'SSL'));
  r.zones.forEach(z => add(z.s < 0 ? z.bot : z.top, z.s < 0 ? 'Supply' : 'Demand'));
  r.gaps.forEach(g => add((g.top + g.bot) / 2, 'FVG'));
  if (r.leg) [0.382, 0.5, 0.618].forEach(f => add(r.leg.at(f), 'Fibo ' + f)); (more || []).forEach(q => add(q.p, q.tag));      // more = แนวของวันก่อนและสัปดาห์ก่อน
  up.sort((x, y) => x.p - y.p); dn.sort((x, y) => y.p - x.p); return { up, dn };      // ใกล้ไปไกล
};
/* แตะด่านไหนก่อน: ที่นับจากทุกช่วงในอดีต ผสมกับสูตรจากระยะ (ด่านที่ใกล้กว่าถึงก่อนบ่อยกว่า) อดีตยิ่งยาวยิ่งให้น้ำหนักกับที่นับได้
 * ค่า 80, 5.10 และ 3.02 เลือกจากราคาก่อนปี 2024 แล้วสอบกับทอง BTC ETH ปี 2024–2026 ด้วยแท่งย้อนหลังเท่าที่หน้านี้มี 3,323 จังหวะ: ที่บอก 26 36 45 54 63% เกิดจริง 23 38 45 54 60%
 * แท่ง 5 นาทีกับ 1 วันก็ตรง (36 45 54% เกิดจริง 34–35 45 53–54%) · ของเดิมนับเฉพาะ 40 ช่วงที่กราฟคล้ายตอนนี้ บอก 24 34 44 53 64 79% แต่เกิดจริง 37 42 47 49 50 53% · du dd = ระยะถึงด่านบนกับด่านล่าง หน่วย ATR */
E.blend = function (b, du, dd, max) {
  const n = b.n * 7 / max, w = n / (n + 80), hit = b.up + b.dn, q = dd / (du + dd), u = w * (hit ? b.up / hit : q) + (1 - w) * q;
  const flat = w * b.flat + (1 - w) / (1 + Math.exp(5.1 - 3.02 * Math.log(Math.sqrt(du * dd)))), up = u * (1 - flat), dn = (1 - u) * (1 - flat), U = Math.round(up * 100), N = Math.round(dn * 100);
  return { n: b.n, up, dn, flat, say: { up: U, dn: N, flat: 100 - U - N } };      // say = เลขเต็มที่รวมกันได้ 100 พอดี
};
E.scenarios = function (K, end, r, sim, more) {
  const a = K.A[end], c = K.D.c[end], L = E.levelsAt(K, end, r, more);
  // แนวแรกตั้งแต่ราคา p ออกไป รวมชื่อของแนวที่อยู่ถัดไปไม่เกิน 0.6 ATR
  const get = (A, s, p) => { const l = A.find(q => (q.p - p) * s >= 0); return l && { p: l.p, tag: [...new Set(A.filter(q => (q.p - l.p) * s >= 0 && (q.p - l.p) * s < 0.6 * a).map(q => q.tag))].join(' + ') }; };
  const pick = (A, s) => {
    const x = get(A, s, c + s * 1.5 * a) || get(A, s, c) || { p: near(s * 3, c, a), tag: '3 ATR' };
    return [x, get(A, s, x.p + s * 1.2 * a) || { p: x.p * near(s * 2.5, c, a) / c, tag: '+2.5 ATR' }];
  };
  const U = pick(L.up, 1), N = pick(L.dn, -1), du = far(U[0].p, c, a), dd = far(N[0].p, c, a), max = 48;
  const count = es => { let u = 0, d = 0, f = 0; for (const e of es) { const v = K.D.c[e], x = E.race(K.D, e, 1, near(du, v, K.A[e]) - v, v - near(dd, v, K.A[e]), max, end); if (x > 0) u++; else if (x < 0) d++; else f++; } const n = es.length || 1; return { n: es.length, up: u / n, dn: d / n, flat: f / n }; };
  const every = []; for (let e = 300; e < end - max; e += 7) every.push(e);
  const base = count(every); return { up: U, dn: N, max, like: count(sim ? sim.hit.map(h => h.e) : []), base, odds: E.blend(base, (U[0].p - c) / a, (c - N[0].p) / a, max) };
};

/* ---------- ลอง SL/TP 36 แบบ กับจุดเข้าจริงในอดีต ----------
 * avg = กำไรเฉลี่ยต่อไม้ (หน่วย R) ก่อนหักค่าเทรด · inv = ค่าเฉลี่ยของ 1/ความเสี่ยง · rel = ค่าเฉลี่ยของราคาเข้า/ความเสี่ยง → หลังหัก = avg − สเปรด × inv หรือ avg − ค่าธรรมเนียมไปกลับ × rel
 */
E.SLS = [1, 1.5, 2, 3, 4, 6];                                  // แผนตามแรงคือ SL 4 คู่กับ TP 8 (TP1) และ 20 (TP2)
E.TPS = [2, 4, 6, 8, 12, 20];
E.grid = function (K, trades) {
  const D = K.D;
  return E.SLS.map(sl => E.TPS.map(tp => {
    let s = 0, w = 0, n = 0, v = 0, u = 0;
    for (const x of trades) {
      const a = K.A[x.i], risk = sl * a, S = x.entry - x.s * risk, T = x.entry + x.s * tp * a; let r = null;
      for (let j = x.fill, m = Math.min(D.n - 1, x.fill + E.HOLD); j <= m; j++) {
        if (x.s > 0 ? D.l[j] <= S : D.h[j] >= S) { r = -1; break; }
        if ((j > x.fill || x.now) && (x.s > 0 ? D.h[j] >= T : D.l[j] <= T)) { r = tp / sl; w++; break; }
        if (j === m) r = (D.c[j] - x.entry) * x.s / risk;
      }
      if (r != null) { s += r; v += 1 / risk; u += x.entry / risk; n++; }
    }
    return { sl, tp, avg: n ? s / n : 0, inv: n ? v / n : 0, rel: n ? u / n : 0, win: n ? w / n : 0, n };
  }));
};

/* ---------- ปฏิทินของกราฟ ----------
 * ปกติวันเริ่ม 00:00 UTC (07:00 น. ไทย) และสัปดาห์เริ่มวันจันทร์ เหมือนแท่ง 1d กับ 1w ของ Binance
 * แบบนิวยอร์ก: วันเริ่มตอนนิวยอร์กปิด 17:00 น. ซึ่งตรงกับ 00:00 ของเซิร์ฟเวอร์โบรก GMT+2/+3
 */
const NYF = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric' }), nyMemo = new Map();
E.ny = t => {                                                  // นิวยอร์กช้ากว่า UTC กี่วินาที ณ เวลานั้น (ตามเวลาออมแสงให้เอง)
  const h = Math.floor(t / 3600); let v = nyMemo.get(h);
  if (v == null) { const p = {}; for (const x of NYF.formatToParts(h * 3.6e6)) p[x.type] = +x.value; v = h * 3600 - Date.UTC(p.year, p.month - 1, p.day, p.hour) / 1000; nyMemo.set(h, v); }
  return v;
};
const easter = y => {                                          // วันอาทิตย์อีสเตอร์ (สูตร Meeus/Jones/Butcher)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - c % 4) % 7, q = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return Date.UTC(y, Math.floor(q / 31) - 1, q % 31 + 1) / 1000;
};
// วันที่ตลาดทองหลัก (COMEX) ไม่เปิดเลย: เสาร์ อาทิตย์ ปีใหม่ Good Friday คริสต์มาส (คริสต์มาสตรงวันเสาร์หยุดวันศุกร์ก่อนหน้า ตรงวันอาทิตย์หยุดวันจันทร์ ปีใหม่ตรงวันอาทิตย์หยุดวันจันทร์) · p = เที่ยงคืนของวันนั้น
E.off = p => {
  const d = new Date(p * 1000), m = d.getUTCMonth(), n = d.getUTCDate(), w = d.getUTCDay();
  return w % 6 === 0 || m === 0 && (n === 1 || n === 2 && w === 1) || m === 11 && (n === 25 || n === 24 && w === 5 || n === 26 && w === 1) || w === 5 && (m === 2 || m === 3) && p === easter(d.getUTCFullYear()) - 172800;
};
// ตลาดทองหลักปิดอยู่ไหม: ปิด 17:00 น. นิวยอร์กก่อนวันหยุด (วันก่อนคริสต์มาสปิด 13:45) เปิดอีกที 18:00 น. ของคืนก่อนวันทำการถัดไป
E.shut = t => {
  const p = t - E.ny(t), n = E.slot(p, 86400), s = p - n, x = E.off(n + 86400), d = new Date((n + 86400) * 1000), m = d.getUTCDate();      // x = พรุ่งนี้หยุด
  return s >= 64800 ? x : E.off(n) || x && s >= (d.getUTCMonth() === 11 && (m === 25 || m === 24 && d.getUTCDay() === 5) ? 49500 : 61200);
};
/* ---------- ตลาดหุ้นสหรัฐ ----------
 * วันหยุดตามปฏิทินของ NYSE (ตรวจกับประกาศปี 2026–2029): ตรงวันเสาร์หยุดวันศุกร์ก่อนหน้า ตรงวันอาทิตย์หยุดวันจันทร์ ยกเว้นปีใหม่ที่ตรงวันเสาร์ไม่หยุดแทน · p = เที่ยงคืนของวันนั้น
 *   https://www.nyse.com/trade/hours-calendars */
E.nyse = p => {
  const d = new Date(p * 1000), m = d.getUTCMonth(), n = d.getUTCDate(), w = d.getUTCDay(), nth = Math.ceil(n / 7), on = (a, b) => m === a && (n === b || n === b - 1 && w === 5 || n === b + 1 && w === 1);
  return w % 6 === 0 || m === 0 && (n === 1 || n === 2 && w === 1) || w === 1 && nth === 3 && m < 2 || w === 5 && (m === 2 || m === 3) && p === easter(d.getUTCFullYear()) - 172800 || m === 4 && w === 1 && n > 24 || on(5, 19) || on(6, 4) || m === 8 && w === 1 && n < 8 || m === 10 && w === 4 && nth === 4 || on(11, 25);
};
// ปิดเร็ว 13:00 น. นิวยอร์ก: วันหลังขอบคุณพระเจ้า 3 ก.ค. และ 24 ธ.ค. ที่ตรงกับวันทำการ
const early = p => { const d = new Date(p * 1000), m = d.getUTCMonth(), n = d.getUTCDate(), w = d.getUTCDay(); return m === 10 && w === 5 && n > 22 && n < 30 || w > 0 && w < 5 && (m === 6 && n === 3 || m === 11 && n === 24); };
E.rth = t => { const p = t - E.ny(t), n = E.slot(p, 86400), s = p - n; return s >= 34200 && s < (early(n) ? 46800 : 57600) && !E.nyse(n); };      // ช่วงซื้อขายปกติ 9:30–16:00 น. นิวยอร์ก
E.bell = t => { for (let n = E.slot(t - E.ny(t), 86400), k = 0; k < 10; k++, n += 86400) { const o = n + 34200, u = o + E.ny(o + 18000); if (u > t && !E.nyse(n)) return u; } return 0; };      // ตลาดหุ้นเปิดรอบถัดไปเมื่อไร
/* ---------- กรอบราคา ----------
 * ราคาน่าจะแกว่งไปได้ไกลแค่ไหนก่อนจบรอบ: ความผันผวนล่าสุดของตัวนั้น × ความแรงของช่วงเวลาที่เหลือ · บอกระยะ ไม่ได้บอกทิศ
 * หุ้น: รอบจบตอนตลาดหุ้นปิด · BEAT = วันทำการหนึ่งวันตามเวลานิวยอร์ก แบ่งช่วงละ 5 นาที แต่ละช่วงกินความผันผวนกี่ส่วนใน 100,000 (เปิดตลาด 9:30 แรงสุด) · REST = เสาร์กับวันหยุด และวันอาทิตย์ แบ่งเป็นชั่วโมง
 *   วัดจากหุ้น 79 ตัวบน Binance ม.ค.–ส.ค. 2026 แล้วล็อก ก่อนเปิดสอบ ก.ย.–ธ.ค. 2026 (69,825 ครั้ง): กรอบ 80% ครอบราคาปิดได้จริง 77.5% โอกาสแตะเทียบกับแนวจริง 252,150 แนวที่แอปวาด คลาดไม่เกิน 3 จุด
 * FAR = [แท่งไม่เกินกี่วินาที, ดูไปกี่วันทำการ, ครึ่งความกว้างของกรอบ 80% กับ 50% เป็นกี่ sigma, โอกาส (%) ที่ราคาไปแตะแนวซึ่งห่าง GAPS เท่าของ sigma]
 *   5 20 60 วันทำการ วัดจากหุ้นในดัชนี S&P 500 ปี 1996–2019 แล้วสอบปี 2020–2026: ครอบได้ 79.6% 79.2% 80.9% · สัญญาบน Binance ปี 2026 ได้ 79.2% ที่ 5 วัน 78.8% ที่ 20 วัน
 * ช่องท้ายของแต่ละแถว = ใช้ความผันผวนย้อนหลังกี่วันมาเฉลี่ยแบบเรขาคณิต, 1 = รวมของแท่งวัน 60 วันด้วย (วัดจากสูงกับต่ำแบบ Parkinson)
 * เหรียญ: รอบจบ 00:00 UTC (07:00 น. ไทย) · นาฬิกา 168 ชั่วโมงของสัปดาห์ตามเวลานิวยอร์ก จาก BTC กับ ETH ปี 2020–2023 · ความกว้างจาก BTC ETH ADA BNB DOGE LINK LTC SOL XRP ก่อนปี 2024 แล้วสอบปี 2024–2026
 *   กรอบ 80% ครอบได้จริง BTC ETH 79.0% ในวัน 77.7% ที่ 7 วัน · อีก 40 เหรียญ 79.8% กับ 80.1% · 28 กับ 84 วันสอบไม่ผ่าน จึงไม่มีกรอบบนกราฟสัปดาห์
 * ทอง: รอบจบตอนตลาดทองหลักปิด 17:00 น. นิวยอร์กของวันทำการ · นาฬิกาจาก XAUUSDT ม.ค.–ส.ค. 2026 · ความกว้างจากทองของโบรกปี 2012–2022 แล้วสอบ: XAUUSDT ปี 2026 ครอบได้ 82.3% กับ 81.7% ที่ 5 วันทำการ, PAXG ปี 2024–2025 ได้ 81.3% กับ 83.2% */
E.JOLT = { main: 0.64, alt: 0.2, gold: 0.57 };                   // ข่าว CPI NFP FOMC หนึ่งครั้งเพิ่มความผันผวนกี่เท่าของหนึ่งวันเฉลี่ย (main = BTC ETH) · ไม่เผื่อข่าว รอบที่มีข่าวคั่นจบในกรอบ 80% แค่ 71 76 71% เผื่อแล้วสอบข้ามปี (ตั้งจากสองปี สอบปีที่เหลือ) ได้ 80.1 79.6 80.2%
const BEAT = '135 115 93 110 114 94 115 112 91 93 98 93 172 125 141 144 131 114 161 131 116 124 120 120 145 129 131 115 116 100 161 114 126 119 98 125 245 177 148 113 123 113 113 96 105 99 83 96 681 381 314 312 290 228 220 201 164 171 151 145 276 168 194 142 129 138 189 141 140 121 127 130 268 249 181 187 190 267 246 236 182 188 170 181 699 386 244 224 201 200 290 253 215 240 194 191 363 284 260 247 247 260 668 342 255 249 257 237 355 312 257 254 279 2461 9416 3964 3129 2493 2162 1713 1681 1433 1390 1296 1130 1086 1020 960 852 900 877 717 715 685 639 504 600 494 504 474 444 426 463 403 488 423 386 394 374 327 351 365 357 343 334 270 353 301 276 285 259 307 287 278 257 264 255 243 459 337 264 276 246 211 271 284 288 275 228 246 386 350 272 302 304 303 384 345 334 310 760 920 633 735 451 483 320 243 260 223 203 181 164 158 240 213 202 174 148 181 180 131 122 136 114 114 221 157 146 119 112 97 101 110 85 105 97 93 115 87 101 90 86 84 94 81 88 115 86 101 472 293 289 228 209 177 226 170 182 167 167 157 268 202 190 169 150 135 285 204 174 214 183 146 163 136 167 175 140 122 150 127 118 131 136 111 145 127 130 146 119 126 162 119 97 130 121 93'.split(' ').map(Number);
const REST = [[88, 101, 69, 67, 63, 59, 52, 46, 57, 65, 63, 59, 52, 53, 57, 48, 56, 71, 58, 59, 68, 64, 65, 54], [58, 42, 44, 47, 59, 51, 50, 48, 49, 60, 72, 58, 63, 52, 56, 46, 49, 105, 140, 337, 537, 236, 156, 107]];
const GAPS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4], FAR = { stock: [
  [3600, 1, 1.24, 0.619, [100, 90.4, 82, 73.5, 65.6, 57.9, 51, 38.8, 29.1, 20, 13.4, 5.8, 2.6, 1.2, 0.3], [2, 5, 20]],
  [14400, 5, 1.294, 0.642, [100, 88.3, 81.4, 73.8, 66.3, 59, 52.2, 40.3, 30.6, 21.3, 14.6, 7, 3.5, 1.9, 0.6], [2, 5, 20]],
  [86400, 20, 1.335, 0.673, [100, 90.9, 83.2, 75.5, 68, 60.8, 54.2, 42.3, 32.5, 22.9, 15.9, 7.7, 3.8, 2, 0.7], [2, 5, 20]],
  [Infinity, 60, 1.374, 0.697, [100, 91.7, 83.9, 76.4, 69.1, 62.1, 55.6, 43.9, 34.1, 24.4, 17.2, 8.5, 4.3, 2.3, 0.8], [2, 5, 20]]],
  coin: [[3600, 1, 1.096, 0.506, [100, 90, 80.4, 71.1, 62.4, 54.2, 46.9, 34.6, 25.6, 17.5, 12.2, 6.3, 3.4, 2, 0.9], [1, 5, 20]],
    [86400, 7, 1.128, 0.513, [100, 89.7, 79.6, 70.4, 61.6, 53.5, 46.1, 34.3, 25.3, 17.6, 12.6, 6.9, 4.3, 2.8, 1.3], [20], 1]],
  gold: [[3600, 1, 1.156, 0.543, [100, 90.3, 80.8, 72.1, 63.6, 55.7, 48.4, 36.2, 26.9, 18.4, 12.5, 6.2, 3.1, 1.6, 0.5], [5, 20], 1],
    [86400, 5, 1.3, 0.648, [100, 91.2, 82.9, 74.9, 67.1, 59.6, 52.9, 40.9, 30.8, 21, 14.3, 6.1, 2.8, 1.7, 0.6], [5, 20], 1]] };
const WEEK = { coin: '71 76 102 96 86 110 93 92 119 176 178 151 161 126 120 110 132 106 107 129 141 100 94 100 58 69 58 83 84 80 85 96 133 131 228 188 145 153 121 115 96 89 83 90 105 85 92 82 73 54 72 83 111 77 87 103 155 173 199 135 142 131 193 189 167 115 138 120 146 92 108 76 61 49 66 115 93 87 105 102 176 158 210 202 180 153 122 120 121 108 88 133 140 94 120 67 72 61 78 107 101 82 86 77 117 143 194 155 122 81 90 98 102 97 68 94 72 49 49 36 75 44 42 57 65 71 48 53 54 56 57 69 70 79 55 69 60 62 66 74 86 59 46 65 59 48 45 42 42 51 71 51 66 65 70 92 88 78 71 85 99 88 177 120 138 144 102 68', gold: '78 152 172 152 91 80 112 161 184 206 190 176 81 82 90 80 49 16 106 66 171 163 93 47 72 114 99 55 81 46 128 147 191 260 240 161 82 90 81 134 85 26 91 126 167 164 114 66 47 95 103 65 110 62 87 99 276 374 315 124 101 123 306 271 97 29 176 118 196 236 146 75 79 145 151 99 124 47 62 81 280 273 371 270 184 174 68 133 78 24 68 77 146 247 84 72 53 91 89 102 133 74 60 66 276 202 432 231 156 116 97 54 39 16 8 9 9 6 4 6 5 20 8 9 11 22 27 14 6 5 5 7 11 8 7 6 9 9 5 7 6 7 5 7 5 6 4 5 4 4 4 6 6 7 11 27 9 11 7 41 23 63 363 204 366 261 154 68' }; for (const k in WEEK) WEEK[k] = WEEK[k].split(' ').map(Number);      // ชั่วโมงที่ 0 = วันจันทร์เที่ยงคืนนิวยอร์ก · 100 = ชั่วโมงเฉลี่ยของสัปดาห์
const hour = (t, g) => WEEK[g][Math.floor(((t - E.ny(t) + 259200) % 604800) / 3600)];
const sort = new Map(), beat = (t, g) => {                     // ความแรงของช่วง 5 นาทีที่มีเวลา t
  if (WEEK[g]) return hour(t, g);
  const p = t - E.ny(t), n = E.slot(p, 86400), s = p - n; let k = sort.get(n); if (k == null) sort.set(n, k = new Date(n * 1000).getUTCDay() === 0 ? 2 : E.nyse(n) ? 1 : 0); return k ? REST[k - 1][Math.floor(s / 3600)] : BEAT[Math.floor(s / 300)];
};
// รอบที่ k นับจาก t จบเมื่อไหร่ (รอบที่เหลือไม่ถึงครึ่งชั่วโมงไม่นับ เพราะสอบถึงแค่นั้น): หุ้น = ตลาดหุ้นปิด, เหรียญ = 00:00 UTC, ทอง = ตลาดทองหลักปิด 17:00 น. นิวยอร์ก
E.gong = (t, k = 1, g) => {
  if (g === 'coin') { const u = E.slot(t, 86400); return u + 86400 * (k + (k === 1 && u + 86400 - t < 1800)); }
  if (g === 'gold') for (let n = E.slot(t - E.ny(t), 86400); ; n += 86400) { if (E.off(n)) continue; const u = n + 61200 + E.ny(n + 79200); if (u - t >= 1800 && !--k) return u; }
  for (let n = E.slot(t - E.ny(t), 86400); ; n += 86400) { if (E.nyse(n)) continue; const o = n + (early(n) ? 46800 : 57600), u = o + E.ny(o + 18000); if (u - t >= 1800 && !--k) return u; }
};
const TIDE = new WeakMap(), tide = (D, g) => {                      // ผลรวมสะสมของความผันผวนจริง (ผลตอบแทน 30 นาที) กับของนาฬิกา ทีละแท่ง 5 นาที
  let x = TIDE.get(D); if (x) return x; const n = D.n, r = new Float64Array(n + 1), w = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) { const a = i < 6 ? 0 : Math.log(D.c[i] / D.c[i - 6]) ** 2 / 6; r[i + 1] = r[i] + (a > 0.02 ? 0 : a); w[i + 1] = w[i] + beat(D.t[i], g); }
  TIDE.set(D, x = { r, w }); return x;
};
const YARD = new WeakMap(), yard = (Y, now) => {               // ความผันผวนต่อวันจากแท่งวัน 60 วันล่าสุดที่ปิดแล้ว (Parkinson: กำลังสองของ ln(สูง/ต่ำ) หาร 4 ln 2) · วันไม่ครบหรือค้างอยู่คืน 0
  let s = YARD.get(Y); if (!s) { s = new Float64Array(Y.n + 1); for (let i = 0; i < Y.n; i++) s[i + 1] = s[i] + Math.log(Y.h[i] / Y.l[i]) ** 2 / (4 * Math.LN2); YARD.set(Y, s); }
  const d = E.slot(now, 86400), x = E.from(Y, d); return x < 60 || d - Y.t[x - 1] > 259200 ? 0 : (s[x] - s[x - 60]) / 60;
};
/* D = แท่ง 5 นาที · now = เวลาที่ดูอยู่ (ใช้เฉพาะแท่งที่ปิดแล้ว) · tf = ขนาดแท่งของกราฟ บอกว่าดูไปไกลแค่ไหน · end = เวลาจบ ถ้าไม่เอาตามขนาดแท่ง · g = stock coin gold · Y = แท่งวัน
 * jolt = ข่าวใหญ่หนึ่งครั้งเพิ่มความผันผวนกี่เท่าของหนึ่งวันเฉลี่ย, news(a, b) = เวลาข่าวใหญ่ในช่วง [a, b) · ใช้เฉพาะกรอบในวันของทองกับเหรียญ (ดู JOLT)
 * คืน sd = ความกว้างหนึ่ง sigma (หน่วย log ราคา) ตอนจบ, path = [เวลา, sigma ถึงเวลานั้น] · ต้องมีราคา 20 วันก่อนหน้า (บางแถวต้องมีแท่งวัน 60 วันด้วย) ไม่ครบคืน null */
E.reach = function (D, now, tf, end, { g = 'stock', Y, jolt, news } = {}) {
  const x = E.from(D, now - 299), F = (FAR[g] || []).find(q => tf <= q[0]); if (!F || x < 5766) return null;
  const [, days, q8, q5, T, back, far60] = F, { r, w } = tide(D, g), L = back.map(d => (r[x] - r[x - 288 * d]) / (w[x] - w[x - 288 * d])); if (far60) L.push(Y ? yard(Y, now) / 28800 : 0);      // 28800 = น้ำหนักนาฬิกาของหนึ่งวันเฉลี่ย (288 ช่อง ช่องละ 100)
  const v = L.length === 3 ? Math.cbrt(L[0] * L[1] * L[2]) : Math.sqrt(L[0] * L[1]); if (!(v > 0)) return null;
  end = end || E.gong(now, days, g); const ev = jolt && days === 1 && news ? news(now, end) : [], path = [[now, 0]], by = Math.max(300, Math.min(tf, 86400)); let s = 0, k = 0;
  for (let t = now; t < end;) { const u = Math.min(end, E.slot(t, 300) + 300); s += beat(t, g) * (u - t) / 300; while (k < ev.length && ev[k] < u) { s += jolt * 28800; k++; } t = u; if (t === end || E.slot(t, by) === t) path.push([t, Math.sqrt(v * s)]); }
  const sd = Math.sqrt(v * s), hit = d => { let i = 1; while (i < GAPS.length && GAPS[i] < d) i++; return i === GAPS.length ? 0 : (T[i - 1] + (T[i] - T[i - 1]) * (d - GAPS[i - 1]) / (GAPS[i] - GAPS[i - 1])) / 100; };
  return { g, now, end, days, sd, q8, q5, path, ev, at: (p, q) => p * Math.exp(q * sd), touch: (p, c) => hit(Math.abs(Math.log(p / c)) / sd) };      // at(ราคาตอนนี้, กี่ sigma) = ขอบของกรอบ · touch(แนว, ราคาตอนนี้) = โอกาสแตะก่อนจบ
};
// วันทำการที่ผ่านมาในข้อมูล: เวลาเปิดกับปิด ราคาเปิด สูง ต่ำ ปิด เฉพาะช่วงตลาดเปิด (วันที่แท่งขาดไม่เอา)
const SES = new WeakMap(); E.sessions = D => {
  let L = SES.get(D); if (L) return L; L = []; if (D.n) for (let n = E.slot(D.t[0] - E.ny(D.t[0]), 86400), z = D.t[D.n - 1]; n < z; n += 86400) {
    if (E.nyse(n)) continue; const o = n + 34200 + E.ny(n + 52200), c = n + (early(n) ? 46800 : 57600) + E.ny(n + 64800), a = E.from(D, o), b = E.from(D, c); if (D.t[a] !== o || b <= a) continue;
    let h = -Infinity, l = Infinity; for (let i = a; i < b; i++) { if (D.h[i] > h) h = D.h[i]; if (D.l[i] < l) l = D.l[i]; } L.push({ n, a, b, open: o, close: c, o: D.o[a], h, l, c: D.c[b - 1], full: D.t[b - 1] + 300 === c });
  }
  SES.set(D, L); return L;
};
/* รอบที่ผ่านมาในข้อมูล ต่อกันไปเรื่อยๆ: [เริ่ม, จบ, ราคาตอนเริ่ม, ราคาตอนจบ, ครบไหม] · หุ้น = จากตลาดปิดรอบก่อนถึงปิดรอบนี้, เหรียญ = วันละรอบ, ทอง = ปิดถึงปิดของวันทำการ (เสาร์อาทิตย์รวมกับวันจันทร์)
 * รอบสุดท้ายที่ยังไม่จบ จบ = เวลาที่จะจบ ราคาตอนจบ = ราคาล่าสุด */
const LAPS = new WeakMap(); E.laps = (D, g = 'stock') => {
  let L = LAPS.get(D); if (L) return L; L = []; const z = D.n ? D.t[D.n - 1] + 300 : 0;
  if (g === 'stock') { const S = E.sessions(D); for (let i = 1; i < S.length; i++) if (S[i - 1].full) L.push({ t: S[i - 1].close, end: S[i].close, c: S[i - 1].c, p: S[i].c, full: S[i].full }); const q = S[S.length - 1]; if (q && q.full) L.push({ t: q.close, end: 0, c: q.c, p: D.c[D.n - 1], full: false }); }
  else if (D.n) for (let t = E.gong(D.t[0] - 1800, 1, g); t <= z;) { const e = E.gong(t + 3600, 1, g), a = E.from(D, t), b = E.from(D, e); if (a && D.t[a - 1] + 300 === t) L.push({ t, end: e, c: D.c[a - 1], p: D.c[b - 1], full: D.t[b - 1] + 300 === e }); t = e; }
  LAPS.set(D, L); return L;
};
// กรอบของแต่ละรอบที่ผ่านมา คิดตอนรอบเริ่มโดยไม่รู้อนาคต: ใช้วาดย้อนหลังและนับว่าตัวนี้จบในกรอบ 80% ได้กี่รอบ
E.framed = (g, tf) => { const q = (FAR[g] || []).find(q => tf <= q[0]); return q ? q[1] : 0; };      // กรอบราคาของกลุ่มนี้บนแท่งขนาดนี้ดูไปกี่วัน (0 = ไม่มีกรอบ)
const PAST = new WeakMap(); E.tides = (D, o = {}) => {
  let M = PAST.get(D); if (M && M.Y === o.Y) return M.L; const L = [];
  for (const q of E.laps(D, o.g)) { if (!q.end) continue; const R = E.reach(D, q.t, 3600, q.end, o); if (R) L.push({ R, c: q.c, end: q.end, p: q.p, ok: q.full && Math.abs(Math.log(q.p / q.c)) < R.q8 * R.sd, full: q.full }); }
  PAST.set(D, { Y: o.Y, L }); return L;
};
/* ช่องว่างตอนเปิดตลาดล่าสุด: ราคาปิดรอบก่อน (p) เทียบราคาเปิด (o) · k = กว้างกี่เท่าของที่แกว่งปกติต่อวัน (ATR 14 วันทำการ) · done = ราคากลับไปถึงราคาปิดรอบก่อนแล้ว (นับเฉพาะตอนตลาดเปิด) */
E.jump = function (D, now) {
  const L = E.sessions(D).filter(s => s.open + 300 <= now), m = L.length - 1; if (m < 15 || !L[m - 1].full) return null;
  const s = L[m], p = L[m - 1].c; let a = 0; for (let i = m - 14; i < m; i++) a += Math.max(L[i].h, L[i - 1].c) - Math.min(L[i].l, L[i - 1].c);
  let done = false; for (let i = s.a; i < s.b && D.t[i] + 300 <= now; i++) if (s.o > p ? D.l[i] <= p : D.h[i] >= p) { done = true; break; }
  return { p, o: s.o, t: s.open, from: L[m - 1].close, k: Math.abs(s.o - p) / (a / 14), pc: s.o / p - 1, done };
};
/* หุ้นแตกพาร์: Binance ไม่ปรับราคาเก่าให้ จึงเห็นเป็นราคากระโดดระหว่างแท่งที่ติดกัน · ใช้กับหุ้นเท่านั้น เหรียญร่วงแรงขนาดนี้จริงได้
 * E.split(a, b) = ปิดที่ a แล้วแท่งถัดไปเปิดที่ b เท่ากับแตกกี่ส่วน (รวมพาร์ได้ค่าต่ำกว่า 1) 0 = ไม่ใช่การแตกพาร์ */
const PARTS = [1.5, 2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 25, 30, 40, 50];
E.split = (a, b) => { const r = a / b, q = Math.max(r, 1 / r); if (!(q >= 1.4)) return 0; const k = PARTS.reduce((m, x) => Math.abs(Math.log(q / x)) < Math.abs(Math.log(q / m)) ? x : m); return Math.abs(q / k - 1) > 0.15 ? 0 : r > 1 ? k : 1 / k; };
const rescale = (D, end, k) => { for (let j = 0; j < end; j++) { D.o[j] /= k; D.h[j] /= k; D.l[j] /= k; D.c[j] /= k; D.v[j] *= k; D.b[j] *= k; } };
E.unsplit = D => { let all = 1; for (let i = D.n - 1; i > 0; i--) { const k = E.split(D.c[i - 1], D.o[i]); if (k) { rescale(D, i, k); all *= k; } } return all; };      // ปรับแท่งก่อนแตกพาร์ให้เทียบกับราคาล่าสุดได้ คืนตัวคูณรวม (1 = ไม่มี)
E.mend = (Y, i, M) => {                                        // แท่งวันที่ i แตกพาร์กลางวัน จึงมีราคาสองหน่วยปนกัน: รวมใหม่จากแท่งเล็ก M ของวันนั้น
  const k = E.unsplit(M); if (k === 1) return false; rescale(Y, i, k); Y.o[i] = M.o[0]; Y.c[i] = M.c[M.n - 1]; Y.h[i] = Math.max(...M.h); Y.l[i] = Math.min(...M.l); Y.v[i] = M.v.reduce((a, b) => a + b, 0); Y.b[i] = M.b.reduce((a, b) => a + b, 0); return true;
};
E.idle = t => E.shut(t) || new Date((t - E.ny(t)) * 1000).getUTCHours() === 17;      // รวมช่วงพักทุกวัน 17:00–18:00 น. นิวยอร์ก ซึ่งโบรกไม่มีแท่งราคา
E.cal = function (ny) {
  const off = t => ny ? 25200 - E.ny(t) : 0, back = p => p - off(p - off(p));      // p = เวลาบนนาฬิกาที่วันเริ่ม 00:00 พอดี
  const ymd = (p, y, m) => { const d = new Date(p * 1000); return Date.UTC(d.getUTCFullYear() + y, m == null ? 0 : d.getUTCMonth() + m, 1) / 1000; };
  const lo = { D: p => E.slot(p, 86400), W: p => E.slot(p, 604800), M: p => ymd(p, 0, 0), Y: p => ymd(p, 0) }, hi = { D: p => p + 86400, W: p => p + 604800, M: p => ymd(p, 0, 1), Y: p => ymd(p, 1) };
  return (t, u) => { const p = lo[u](t + off(t)); return { p, t: back(p), end: back(hi[u](p)) }; };      // ช่วง u (วัน สัปดาห์ เดือน ปี) ที่เวลา t อยู่
};
const from = (D, t) => { let a = 0, b = D.n; while (a < b) { const m = (a + b) >> 1; if (D.t[m] < t) a = m + 1; else b = m; } return a; };      // แท่งแรกที่เริ่มตั้งแต่ t
E.from = from;
// แนวของช่วงเวลา: สูงสุดกับต่ำสุดของช่วงก่อนหน้าที่จบแล้ว และราคาเปิดของช่วงนี้ ใช้เฉพาะแท่งที่ปิดแล้ว ณ now
// rest(p, t, end) = วันนั้นตลาดหลักหยุด "วันก่อนหน้า" ของวันจันทร์จึงเป็นวันศุกร์ · skip(t) = แท่งที่ไม่นับ · ข้อมูลไม่ครบช่วง = ไม่ตอบ
E.span = function (D, step, now, u, cal, rest, skip) {
  const cur = cal(now, u); let z = from(D, now - step + 1), pre = cal(cur.t - 1, u); while (rest && u === 'D' && pre.end > D.t[0] && rest(pre.p, pre.t, pre.end)) pre = cal(pre.t - 1, u);
  const a = from(D, pre.t), b = Math.min(z, from(D, pre.end)), no = i => !!skip && skip(D.t[i]); let i0 = from(D, cur.t); if (!z || D.t[0] > pre.t || b <= a) return null;
  const H = { s: 1, p: -Infinity, t: 0 }, L = { s: -1, p: Infinity, t: 0 }; let up = -Infinity, dn = Infinity;
  for (let i = a; i < b; i++) { if (no(i)) continue; if (D.h[i] > H.p) { H.p = D.h[i]; H.t = D.t[i]; } if (D.l[i] < L.p) { L.p = D.l[i]; L.t = D.t[i]; } }
  for (let i = b; i < z; i++) if (!no(i)) { up = Math.max(up, D.h[i]); dn = Math.min(dn, D.l[i]); }
  while (i0 < z && no(i0)) i0++; if (!H.t) return null;
  const c = D.c[z - 1]; for (const q of [H, L]) q.st = (q.s > 0 ? up > q.p : dn < q.p) ? ((c - q.p) * q.s > 0 ? 2 : 1) : 0;      // 0 ยังไม่ผ่าน · 1 ผ่านไปแล้วกลับเข้ามา · 2 อยู่เลยเส้น
  return { u, cur, pre, hi: H, lo: L, c, open: i0 < z ? { p: D.o[i0], t: D.t[i0] } : null };
};
// ที่ผ่านมา แท่งที่ไปเลยสูง/ต่ำของแท่งก่อนหน้าปิดอยู่นอกเส้นได้กี่ครั้ง: [ไปเลย, ปิดนอกเส้น] · ใช้แค่สูง ต่ำ ปิด ของแท่งที่ปิดแล้ว จึงไม่ต้องเดาลำดับในแท่ง
// เกณฑ์เทียบคือ 50%: ถ้าราคาเดินสุ่ม หลังแตะเส้นแล้วมีโอกาสปิดเหนือกับใต้เส้นเท่ากัน (reflection principle)
E.held = function (D, end, off) {
  const r = { n: 0, up: [0, 0], dn: [0, 0] }; let j = -1;
  for (let i = 0; i <= end; i++) {
    if (off && off(D.t[i])) continue;
    if (j >= 0) { r.n++; if (D.h[i] > D.h[j]) { r.up[0]++; if (D.c[i] > D.h[j]) r.up[1]++; } if (D.l[i] < D.l[j]) { r.dn[0]++; if (D.c[i] < D.l[j]) r.dn[1]++; } }
    j = i;
  }
  return r;
};
// จุดเริ่มช่วงใหม่ที่ตกอยู่ในแท่ง a ถึง z: i เป็นตำแหน่งขอบซ้ายของช่วง (มีเศษได้ถ้าช่วงเริ่มกลางแท่ง)
E.cuts = function (D, step, a, z, u, cal) {
  const r = [], last = D.t[z] + step; let q = cal(D.t[a], u); if (q.t < D.t[a]) q = cal(q.end, u);
  for (; q.t <= last && r.length < 400; q = cal(q.end, u)) { const i = Math.min(z + 1, from(D, q.t)), j = i - 1; r.push({ p: q.p, t: q.t, i: q.t === last ? z + 1 : j >= a && q.t < D.t[j] + step ? j + (q.t - D.t[j]) / step : i }); }
  return r;
};

// งานคำนวณชุดใหญ่ชุดเดียวจบ: ใช้ทั้งในหน้าเว็บและใน worker.js
E.study = function (K, progress) {
  const T = E.backtest(K, { cost: 0, progress }), n = K.D.n;
  return { T, grid: E.grid(K, T), from: K.D.t[Math.min(E.start(n), n - 1)], to: K.D.t[n - 1] };      // from to = ช่วงที่นับไม้จริง
};

if (typeof module !== 'undefined') module.exports = E;
})(typeof self !== 'undefined' ? self : globalThis);
