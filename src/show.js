/* show.js — ทีมเอเจนต์: ลูกแก้วส่องกราฟ → แยกย้ายไปวาด → จอดพัก
 * item = งานวาด 1 ชิ้น: { ag เจ้าของ, at เริ่ม(ms), ms นาน, cur(k) ตำแหน่งเคอร์เซอร์, draw(c,ch,k), pills(ch) }
 */
(function () {
'use strict';
const { COL, FONT, TAU, clamp, ease, rr, MON } = window.UI;
const out = t => 1 - Math.pow(1 - t, 3), mix = (a, b, k) => a + (b - a) * k;

const TEAM = {
  swing: { name: 'สวิง', col: '#c9ef52' }, liq: { name: 'สภาพคล่อง', col: '#62c6ff' }, zone: { name: 'โซน', col: '#ff9f4d' },
  gap: { name: 'ช่องว่าง', col: '#b1a0ff' }, fibo: { name: 'ฟีโบ', col: '#ffd45e' }, trend: { name: 'เส้นเทรนด์', col: '#62e6da' },
  plan: { name: 'วางแผน', col: '#ff83b3' }, wave: { name: 'นับคลื่น', col: '#c9ef52' }, twin: { name: 'เทียบอดีต', col: '#b1a0ff' }, fork: { name: 'ฉากทัศน์', col: '#ff9f4d' },
  time: { name: 'ไทม์ไลน์', col: '#a9bdd6' }, reach: { name: 'กรอบราคา', col: '#f7d9bd' }, rsi: { name: 'RSI', col: COL.rsi }, claude: { name: 'Claude', col: '#f4ead2' }
};

/* ---------- ตัวละคร: แว่นขยายมีชีวิต รูปทรงบอกหน้าที่ ---------- */
const SHAPE = {                                                  // วาดทุกชิ้นตามเข็มนาฬิกา ไม่งั้นส่วนที่ซ้อนกันจะเป็นรู
  swing(c) { c.arc(0, 0, 0.8, 0, TAU); c.moveTo(-0.06, -0.78); c.lineTo(-0.06, -1.12); c.lineTo(0.06, -1.12); c.lineTo(0.06, -0.78); c.moveTo(0.2, -1.2); c.arc(0, -1.2, 0.2, 0, TAU); },
  liq(c) { c.moveTo(0, -1.25); c.bezierCurveTo(0.22, -0.72, 0.84, -0.32, 0.84, 0.16); c.arc(0, 0.16, 0.84, 0, Math.PI); c.bezierCurveTo(-0.84, -0.32, -0.22, -0.72, 0, -1.25); },
  zone(c) { rr2(c, -0.86, -0.7, 1.72, 1.5, 0.34); c.moveTo(-0.72, -0.66); c.lineTo(-0.5, -1.06); c.lineTo(-0.12, -0.66); c.moveTo(0.12, -0.66); c.lineTo(0.5, -1.06); c.lineTo(0.72, -0.66); },
  gap(c) { c.arc(0, -0.06, 0.84, Math.PI * 0.97, Math.PI * 2.03); c.lineTo(0.84, 0.26); c.lineTo(-0.84, 0.26); c.closePath(); c.moveTo(0.8, 0.44); c.lineTo(-0.8, 0.44); c.bezierCurveTo(-0.66, 1.0, 0.66, 1.0, 0.8, 0.44); },
  fibo(c) { c.arc(0.12, 0, 0.82, 0, TAU); c.moveTo(-0.62, 0.56); c.lineTo(0.7, 0.56); c.lineTo(0.7, 0.8); c.lineTo(-0.62, 0.8); },
  trend(c) { c.moveTo(-0.16, -0.98); c.quadraticCurveTo(0, -1.24, 0.16, -0.98); c.lineTo(0.98, 0.5); c.quadraticCurveTo(1.08, 0.82, 0.74, 0.84); c.lineTo(-0.74, 0.84); c.quadraticCurveTo(-1.08, 0.82, -0.98, 0.5); c.closePath(); },
  plan(c) { c.arc(0, 0.04, 0.82, 0, TAU); c.moveTo(-0.8, -0.1); c.lineTo(-0.74, -1.06); c.lineTo(-0.16, -0.72); c.moveTo(0.16, -0.72); c.lineTo(0.74, -1.06); c.lineTo(0.8, -0.1); },
  wave(c) { c.moveTo(-0.84, 0.8); c.lineTo(-0.84, -0.5); c.lineTo(-0.56, -1.02); c.lineTo(-0.28, -0.56); c.lineTo(0, -1.18); c.lineTo(0.28, -0.56); c.lineTo(0.56, -1.02); c.lineTo(0.84, -0.5); c.lineTo(0.84, 0.8); c.closePath(); },
  time(c) { rr2(c, -0.84, -1.12, 1.68, 0.3, 0.13); c.moveTo(-0.7, -0.86); c.lineTo(0.7, -0.86); c.bezierCurveTo(0.7, -0.3, 0.5, -0.02, 0.34, 0.1); c.bezierCurveTo(0.5, 0.2, 0.7, 0.42, 0.7, 0.84); c.lineTo(-0.7, 0.84); c.bezierCurveTo(-0.7, 0.42, -0.5, 0.2, -0.34, 0.1); c.bezierCurveTo(-0.5, -0.02, -0.7, -0.3, -0.7, -0.86); rr2(c, -0.84, 0.8, 1.68, 0.3, 0.13); },
  reach(c) { c.moveTo(-0.8, -0.5); c.lineTo(0.62, -0.98); c.quadraticCurveTo(0.92, -1.06, 0.92, -0.76); c.lineTo(0.92, 0.76); c.quadraticCurveTo(0.92, 1.06, 0.62, 0.98); c.lineTo(-0.8, 0.5); c.quadraticCurveTo(-1.02, 0.4, -1.02, 0.16); c.lineTo(-1.02, -0.16); c.quadraticCurveTo(-1.02, -0.4, -0.8, -0.5); c.closePath(); },
  rsi(c) { c.moveTo(-0.2, -1); c.quadraticCurveTo(0, -1.2, 0.2, -1); c.lineTo(1, -0.2); c.quadraticCurveTo(1.2, 0, 1, 0.2); c.lineTo(0.2, 1); c.quadraticCurveTo(0, 1.2, -0.2, 1); c.lineTo(-1, 0.2); c.quadraticCurveTo(-1.2, 0, -1, -0.2); c.closePath(); },
  claude(c) { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 0.62 : 1.05; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); }
};
SHAPE.twin = SHAPE.gap; SHAPE.fork = SHAPE.trend;
function rr2(c, x, y, w, h, r) { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); }
const cache = {};
function sprite(id) {                                             // แสงเรืองวาดครั้งเดียวแล้วเก็บเป็นภาพ
  if (cache[id]) return cache[id];
  const S = 168, k = 42, v = document.createElement('canvas'), c = v.getContext('2d'), col = TEAM[id].col; v.width = v.height = S;
  c.translate(S / 2 + 4, S / 2 + 2); c.scale(k, k);
  for (const g of [0.5, 0.22, 0]) {
    c.shadowColor = col; c.shadowBlur = g * k; c.fillStyle = c.strokeStyle = col;
    if (id !== 'claude') { c.lineCap = 'round'; c.lineWidth = 0.3; c.beginPath(); c.moveTo(-0.62, 0.62); c.lineTo(-1.14, 1.16); c.stroke(); }
    c.beginPath(); (SHAPE[id] || SHAPE.swing)(c); c.fill();
  }
  c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,.34)'; c.beginPath(); c.ellipse(-0.3, -0.42, 0.26, 0.13, -0.6, 0, TAU); c.fill();
  if (id === 'fibo') { c.strokeStyle = 'rgba(70,46,0,.5)'; c.lineWidth = 0.11; c.beginPath(); for (let a = 0; a < 9.2; a += 0.2) { const r = 0.06 * Math.exp(a * 0.27); c.lineTo(0.2 + Math.cos(a) * r, 0.02 + Math.sin(a) * r); } c.stroke(); }
  return (cache[id] = v);
}
function critter(c, id, x, y, s, t, a) {
  if (s < 1) return; c.save(); c.globalAlpha *= a == null ? 1 : a; c.translate(x, y); const k = s / 2;
  c.drawImage(sprite(id), -84 / 42 * k - 4 / 42 * k, -84 / 42 * k - 2 / 42 * k, 4 * k, 4 * k);
  const bl = (t / 1000 + id.length * 0.7) % 3.4 < 0.13 ? 0.12 : 1, ex = id === 'fibo' ? -0.02 : 0, ey = id === 'liq' ? 0.14 : id === 'trend' ? 0.24 : id === 'gap' ? -0.18 : id === 'time' ? -0.42 : id === 'wave' ? 0.02 : 0.02;
  c.fillStyle = '#0c0f10'; for (const q of [-0.27, 0.27]) { c.beginPath(); c.ellipse((q + ex) * k, ey * k, 0.125 * k, 0.17 * k * bl, 0, 0, TAU); c.fill(); }
  c.restore();
}

/* ---------- ลูกแก้ว ---------- */
const N = 720, DOTS = []; { const g = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < N; i++) { const y = 1 - i / (N - 1) * 2, r = Math.sqrt(1 - y * y), a = g * i; DOTS.push([Math.cos(a) * r, y, Math.sin(a) * r, Math.random(), 1.6 + Math.random() * 2.6]); } }
const FORM = 850, SCAN = 1500, BURST = 420;
/* หาที่ให้ป้ายข่าวใน chart.kept = [x, y, X, Y, ข้อความ, แบบป้าย, ข่าว, ที่ที่ลองได้ตามลำดับ [[ซ้าย, กลาง], …], x ของเส้นข่าว, ไม่มีที่ว่าง]
 * put = กล่องที่ห้ามทับ · ไม่มีที่ว่างก็ไม่เขียนชื่อ เหลือแค่เส้นที่แตะได้ เว้นป้ายข่าวถัดไปที่เกาะขอบ (pin) ต้องเห็นเสมอ */
const seat = (L, put) => { for (const r of L) { const w = r[2] - r[0], H = (r[3] - r[1]) / 2, q = r[7].find(([x, y]) => !put.some(z => x < z[2] + 3 && x + w > z[0] - 3 && y - H < z[3] + 1 && y + H > z[1] - 1)) || r[5].pin && r[7][0]; r[9] = !q; if (q) { r[0] = q[0]; r[1] = q[1] - H; r[2] = q[0] + w; r[3] = q[1] + H; put.push(r); } } };
const NUDGE = [0]; for (let d = 3; d <= 54; d += 3) NUDGE.push(-d, d);      // ระยะที่ป้ายขยับหาช่องว่างได้ ใกล้ก่อนไกล

class Show {
  constructor(chart) { this.ch = chart; this.items = []; this.crew = []; this.on = false; this.focus = null; this.t0 = 0; this.orb = false; this.done = null; chart.painters.push(this); }
  get calm() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }

  play(items, o) {
    o = o || {}; this.items = items; this.focus = this.fade = null; this.on = true; this.kind = o.kind || ''; this.done = o.done || null; this.say = o.say || null; this.said = new Set();
    this.orb = o.orb !== false && !this.calm; this.t0 = performance.now(); this.W0 = this.orb ? FORM + SCAN : 0; this.path = o.path || null;
    const ids = [...new Set(items.filter(x => x.ag && x.cur).map(x => x.ag))];
    this.crew = ids.map((id, n) => ({ id, n, jobs: items.filter(x => x.ag === id && x.cur).sort((a, b) => a.at - b.at), tail: [] }));
    this.last = Math.max(0, ...items.map(x => x.at + x.ms));
    if (this.calm || o.instant) this.t0 -= this.W0 + this.last + 9e4;
    this.ch.kick();
  }
  finish() { if (this.busy) { this.t0 = performance.now() - this.W0 - this.last - 1; this.crew.forEach(a => a.tail = []); this.ch.kick(); } }
  add(items) {
    if (!this.on) return this.play(items, { orb: false });
    const w = performance.now() - this.t0 - this.W0, base = Math.max(w, 0) + 60;
    for (const it of items) { it.at += base; this.items.push(it); this.last = Math.max(this.last, it.at + it.ms); }
    for (const id of new Set(items.map(x => x.ag))) { this.crew = this.crew.filter(g => g.id !== id); this.crew.push({ id, n: this.crew.length, jobs: items.filter(x => x.ag === id), tail: [] }); }
    this.ch.kick();
  }
  clear() { this.items = []; this.crew = []; this.on = false; this.orb = false; this.kind = ''; this.done = null; this.ch.keep = []; this.ch.redraw(); }
  get busy() { return this.on && performance.now() - this.t0 < this.W0 + this.last; }

  paint(c, ch, t) {
    if (!this.on) return false;
    const T = t - this.t0, w = T - this.W0;
    c.save(); c.beginPath(); c.rect(0, 0, ch.pw, ch.ph); c.clip();
    const tags = [];
    for (const it of this.items) {
      const k = clamp((w - it.at) / Math.max(1, it.ms), 0, 1); if (w < it.at) continue;
      if (this.say && it.say && !this.said.has(it)) { this.said.add(it); this.say(it); }
      const dim = this.focus && this.focus !== it.ag ? 0.14 : this.fade === it.ag ? 0.4 : 1;
      c.save(); c.globalAlpha = dim; it.draw(c, ch, it.lin ? k : out(k)); c.restore();
      if (it.pills) for (const p of it.pills(ch)) tags.push({ p, a: dim * clamp((k - (p.k == null ? 0.55 : p.k)) / 0.3, 0, 1), pri: p.pri || 0 });
    }
    this.layout(c, ch, tags);
    if (this.orb && T < this.W0 + BURST) this.drawOrb(c, ch, T, t);
    c.restore(); c.save(); c.beginPath(); c.rect(0, 0, ch.pw, ch.foot); c.clip();
    const crewOn = this.drawCrew(c, ch, T, w, t);
    c.restore();
    if (this.done && w >= this.last) { const f = this.done; this.done = null; f(); }
    return w < this.last || (this.orb && T < this.W0 + BURST) || crewOn;
  }

  // วางป้ายไม่ให้ทับกัน: ป้ายสำคัญได้ที่ก่อน ที่เหลือขยับขึ้นลงหาช่องว่าง · ป้ายข่าวหลีกให้ป้ายของแผน (pri 7 ขึ้นไป) แล้วป้ายที่เหลือหลีกป้ายข่าว
  // ch.held = ป้ายของอินดิเคเตอร์กรอบราคาบนชั้นฐาน ป้ายของ AI ต้องหลีก
  layout(c, ch, tags) {
    const put = ch.held.slice(), rows = {}; let seated = false; tags.sort((a, b) => b.pri - a.pri);
    for (const g of tags) {
      if (!seated && g.pri < 7) { seat(ch.kept, put); seated = true; }
      const p = g.p; c.font = `600 ${p.size || 11.5}px ${FONT}`;
      const w = p.free ? c.measureText(p.text).width + 4 : c.measureText(p.text).width + 14 + (p.dot ? 9 : 0), h = p.free ? 13 : 19;
      if (p.y < -4 || p.y > ch.ph + 4 || p.from > ch.r) continue;      // from = แท่งที่ของชิ้นนี้เริ่ม อยู่หลังขอบขวาแปลว่าเลื่อนไปดูอดีตอยู่ ไม่โชว์ป้ายลอยๆ
      let x = p.align === 'left' ? p.x : p.align === 'right' ? p.x - w : p.x - w / 2; if (x + w < 0 || x > ch.pw) continue; x = clamp(x, 3, ch.pw - w - 3);
      // ch.head = ความสูงของแถบราคาแท่งมุมบน ป้ายต้องอยู่ใต้แถบนั้น · p.lo p.hi = เขตที่ป้ายนี้ห้ามออก เช่น SL ต้องอยู่ถูกฝั่งของจุดเข้า
      const lid = (ch.head || 0) + h / 2 + 2, floor = ch.ph - h / 2 - 2, row = p.set ? rows[p.set] || (rows[p.set] = []) : [], y0 = clamp(p.y, lid, floor); let y = null;      // row = ป้ายชุดเดียวกันที่วางไปแล้ว [ตำแหน่งจริง, ที่วาง] หลบป้ายอื่นได้แต่ห้ามสลับลำดับกันเอง
      const lo = Math.max(lid, p.lo == null ? lid : p.lo, ...row.filter(r => r[0] < p.y).map(r => r[1])), hi = Math.min(floor, p.hi == null ? floor : p.hi, ...row.filter(r => r[0] > p.y).map(r => r[1]));
      const free = (u, q) => !put.some(r => u < r[2] + 2 && u + w > r[0] - 2 && q - h / 2 < r[3] + 1 && q + h / 2 > r[1] - 1);
      for (const u of p.alt == null ? [x] : [x, clamp(p.alt, 3, ch.pw - w - 3)]) {      // alt = ที่สำรอง ใช้เมื่อขยับขึ้นลงจากที่เดิมแล้วยังไม่มีช่อง
        const d = (p.free ? [0, p.dy || 0, 12, -12] : p.near ? [0, -10, 10, -20, 20] : NUDGE).find(d => y0 + d >= lo && y0 + d <= hi && free(u, y0 + d));
        if (d !== undefined) { x = u; y = y0 + d; break; }
      }
      if (y === null) continue; put.push([x, y - h / 2, x + w, y + h / 2]); row.push([p.y, y]);
      if (g.a <= 0) continue; if (g.a > 0.3) ch.spot(c, x, y - h / 2, w, h, p.word); c.save(); c.globalAlpha = g.a;
      if (p.free) { c.fillStyle = p.fg; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(p.text, x + 2, y); }
      else { if (Math.abs(y - p.y) > 12) { c.strokeStyle = p.line || p.fg || COL.ink; c.globalAlpha = g.a * 0.5; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 8, y); c.lineTo(x + 8, p.y); c.stroke(); c.globalAlpha = g.a; } ch.pill(c, x, y, p.text, Object.assign({}, p, { align: 'left' })); }
      c.restore();
    }
    if (!seated) seat(ch.kept, put);
  }

  orbAt(ch, T) {                                                  // ตำแหน่งลูกแก้ว: ก่อตัวแล้วไล่ส่องไปตามราคา
    const R = clamp(Math.min(ch.pw, ch.ph) * 0.19, 54, 104), k = ease(clamp((T - FORM * 0.9) / SCAN, 0, 1)), P = this.path;
    const a = P ? P.from : ch.l + 10, b = P ? P.to : ch.end, i = mix(a, b, 0.12 + 0.82 * k), j = clamp(Math.round(i), 0, ch.end);
    let s = 0, n = 0; for (let q = Math.max(0, j - 7); q <= Math.min(ch.end, j + 7); q++) { s += ch.D.c[q]; n++; }
    return { R, x: clamp(ch.X(i), R * 1.18, ch.pw - R * 0.75), y: clamp(ch.Y(s / n), R + 6, ch.ph - R - 6) };
  }
  drawOrb(c, ch, T, t) {
    const o = this.orbAt(ch, Math.min(T, this.W0)), R = o.R, form = out(clamp(T / FORM, 0, 1)), boom = clamp((T - this.W0) / BURST, 0, 1), d = ch.dpr;
    const vis = form * (1 - boom);
    if (vis > 0.02) {                                             // เลนส์: ขยายแท่งเทียนจริงที่อยู่ข้างใต้
      const z = mix(1, 1.75, form), r = R * (0.9 + 0.1 * form);
      c.save(); c.globalAlpha = vis; c.beginPath(); c.arc(o.x, o.y, r, 0, TAU); c.clip();
      c.fillStyle = COL.bg; c.fillRect(o.x - r, o.y - r, r * 2, r * 2);
      const q = r / z, sx = o.x - q, sy = o.y - q; c.drawImage(ch.base, sx * d, sy * d, q * 2 * d, q * 2 * d, o.x - r, o.y - r, r * 2, r * 2);
      const g = c.createRadialGradient(o.x, o.y, r * 0.35, o.x, o.y, r); g.addColorStop(0, 'rgba(7,9,10,.0)'); g.addColorStop(0.72, 'rgba(10,12,14,.36)'); g.addColorStop(1, 'rgba(244,234,210,.28)'); c.fillStyle = g; c.fillRect(o.x - r, o.y - r, r * 2, r * 2);
      c.restore();
      c.save(); c.globalAlpha = vis; c.strokeStyle = 'rgba(244,234,210,.16)'; c.lineWidth = 7; c.beginPath(); c.arc(o.x, o.y, r, 0, TAU); c.stroke(); c.strokeStyle = 'rgba(255,248,232,.85)'; c.lineWidth = 1.4; c.stroke(); c.restore();
    }
    const A = t * 0.0011, ca = Math.cos(A), sa = Math.sin(A), ct = Math.cos(0.42), st = Math.sin(0.42);
    for (const p of DOTS) {                                       // ฝุ่นแสงรวมตัวเป็นทรงกลม แล้วระเบิดออก
      const x = p[0] * ca + p[2] * sa, z0 = -p[0] * sa + p[2] * ca, y = p[1] * ct - z0 * st, z = p[1] * st + z0 * ct;
      const f = out(clamp((T / FORM - p[3] * 0.35) / 0.65, 0, 1)), sp = mix(p[4], 1.07, f) + boom * boom * (0.6 + p[3] * 2.4), al = Math.sqrt(f) * (1 - boom) * (0.26 + 0.66 * (z + 1) / 2);
      if (al < 0.03) continue; c.globalAlpha = al; c.fillStyle = z > 0.55 ? '#fff6e4' : '#cfd8d6'; const s = 1 + (z + 1) * 0.45; c.fillRect(o.x + x * R * sp - s / 2, o.y + y * R * sp - s / 2, s, s);
    }
    const ai = clamp((T - 180) / 420, 0, 1) * (1 - clamp((T - FORM * 1.02) / 420, 0, 1));   // คำว่า AI ค้างกลางแก้วก่อนเริ่มไล่ส่อง
    if (ai > 0) { c.globalAlpha = ai; c.font = `700 ${R * 0.62}px "Bai Jamjuree", ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#ffe9b8'; c.shadowBlur = 22; c.fillStyle = '#fffaf0'; c.fillText('AI', o.x, o.y + 2); c.fillText('AI', o.x, o.y + 2); c.shadowBlur = 0; }
    c.globalAlpha = 1;
  }

  drawCrew(c, ch, T, w, t) {
    let on = false; const at = (p) => [ch.X(p[0]), ch.Y(p[1])];
    for (const g of this.crew) {
      const J = g.jobs, first = J[0], end = J[J.length - 1], over = w - (end.at + end.ms); let x, y, cur = 1, size = 1, a = 1;
      if (over > 2600) continue; on = true;
      const orbit = TT => { const o = this.orbAt(ch, Math.min(TT, this.W0)), n = this.crew.length, q = g.n / n * TAU + TT * 0.0019, e = 1.36 + 0.06 * Math.sin(TT * 0.003 + g.n); return [o.x + Math.cos(q) * o.R * e, o.y + Math.sin(q) * o.R * e * 0.86]; };
      const lead = Math.min(620, first.at + 380), go = first.at - lead;
      if (w < go) {
        if (!this.orb) { continue; }
        const pop = clamp((T - 420 - g.n * 95) / 300, 0, 1); if (pop <= 0) continue; [x, y] = orbit(T); cur = 0; size = pop < 1 ? 1.25 * out(pop) - 0.25 * pop : 1;
      } else if (w < first.at) {
        const k = ease((w - go) / lead), s = this.orb ? orbit(this.W0 + go) : [ch.pw * 0.5, ch.ph * 0.5], e = at(first.cur(0)); x = mix(s[0], e[0], k); y = mix(s[1], e[1], k) - Math.sin(k * Math.PI) * 26; cur = clamp(k * 2.4, 0, 1);
      } else {
        let q = 0; while (q < J.length - 1 && w >= J[q + 1].at) q++;
        const it = J[q], k = clamp((w - it.at) / Math.max(1, it.ms), 0, 1), nx = J[q + 1];
        if (k < 1 || !nx) [x, y] = at(it.cur(it.lin ? k : out(k)));
        else { const s = at(it.cur(1)), e = at(nx.cur(0)), m = ease(clamp((w - it.at - it.ms) / Math.max(1, nx.at - it.at - it.ms), 0, 1)); x = mix(s[0], e[0], m); y = mix(s[1], e[1], m); }
        if (over > 0) { cur = 1 - clamp(over / 260, 0, 1); a = 1 - clamp((over - 2000) / 600, 0, 1); }
      }
      if (this.focus && this.focus !== g.id) a *= 0.2;
      x = clamp(x, 10, ch.pw - 12); y = clamp(y, 12, (g.id === 'rsi' ? ch.foot : ch.ph) - 8);
      const col = TEAM[g.id].col;
      if (cur > 0.02 && w > go) {
        g.tail.push([x, y]); if (g.tail.length > 11) g.tail.shift();
        c.lineCap = 'round'; for (let q = 1; q < g.tail.length; q++) { c.globalAlpha = a * cur * q / g.tail.length * 0.55; c.strokeStyle = col; c.lineWidth = q / g.tail.length * 2.4; c.beginPath(); c.moveTo(...g.tail[q - 1]); c.lineTo(...g.tail[q]); c.stroke(); }
        c.save(); c.globalAlpha = a * cur; c.translate(x, y);           // ลูกศร + ป้ายชื่อ
        c.fillStyle = '#fff'; c.strokeStyle = '#0a0d0e'; c.lineWidth = 1; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(3.6, 12.6); c.lineTo(6.6, 8.2); c.lineTo(11.8, 7.2); c.closePath(); c.fill(); c.stroke();
        c.font = `600 12px ${FONT}`; const nm = TEAM[g.id].name, tw = c.measureText(nm).width; const flip = x + tw + 44 > ch.pw ? -(tw + 48) : 0;
        c.fillStyle = col; rr(c, 10 + flip, 13, tw + 29, 20, 10); c.fill(); c.fillStyle = '#0c0f10'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(nm, 31 + flip, 23.5);
        critter(c, g.id, 20 + flip, 22.5, 19, t); c.restore();
      }
      if (cur < 0.98) critter(c, g.id, x + (over > 0 ? 0 : 0), y - (over > 0 ? 13 * clamp(over / 260, 0, 1) : 0), (over > 0 ? 19 : 25) * size * (1 - cur), t, a);
    }
    c.globalAlpha = 1; return on;
  }
}

/* ---------- ชิ้นงานวาด ---------- */
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
function glow(c, col, w, a) { c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = rgba(col, 0.14 * (a || 1)); c.lineWidth = w + 6; c.stroke(); c.strokeStyle = rgba(col, a || 1); c.lineWidth = w; c.stroke(); }
const hline = (c, ch, i0, i1, p, col, o) => {
  o = o || {}; const y = Math.round(ch.Y(p)) + 0.5, x0 = ch.X(i0), x1 = ch.X(i1), m = o.solid == null ? x1 : Math.min(x1, ch.X(o.solid));
  c.beginPath(); c.moveTo(x0, y); c.lineTo(Math.max(x0, m), y); glow(c, col, o.w || 1.3, o.a);
  if (x1 > m) { c.setLineDash([5, 4]); c.lineCap = 'butt'; c.strokeStyle = rgba(col, o.a || 1); c.lineWidth = o.w || 1.3; c.beginPath(); c.moveTo(m, y); c.lineTo(x1, y); c.stroke(); c.setLineDash([]); }
};
const dot = (c, x, y, r, col) => { c.fillStyle = col || '#fff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const area = (c, ch, z, i1, col, dash) => {
  const x = ch.X(z.i) - ch.bw / 2, x1 = ch.X(i1), y = ch.Y(z.top), h = Math.max(2.5, ch.Y(z.bot) - y); if (x1 <= x) return;
  const g = c.createLinearGradient(Math.max(0, x), 0, Math.max(x + 1, ch.pw), 0); g.addColorStop(0, rgba(col, 0.5)); g.addColorStop(0.45, rgba(col, 0.2)); g.addColorStop(1, rgba(col, 0.1));
  c.fillStyle = g; c.fillRect(x, y, x1 - x, h); c.strokeStyle = rgba(col, 0.85); c.lineWidth = 1; if (dash) c.setLineDash([4, 4]);
  c.beginPath(); c.moveTo(x, y + 0.5); c.lineTo(x1, y + 0.5); c.moveTo(x, y + h - 0.5); c.lineTo(x1, y + h - 0.5); c.stroke(); c.setLineDash([]);
};
// เส้นโค้งคาดการณ์ผ่านจุด [i,p]: ลื่นแบบ monotone ไม่แกว่งเกินจุด
function curve(ch, P) {
  const S = P.map(q => [ch.X(q[0]), ch.Y(q[1])]), n = S.length, m = []; for (let i = 0; i < n - 1; i++) m.push((S[i + 1][1] - S[i][1]) / (S[i + 1][0] - S[i][0]));
  const g = [m[0]]; for (let i = 1; i < n - 1; i++) g.push(m[i - 1] * m[i] <= 0 ? 0 : 2 / (1 / m[i - 1] + 1 / m[i])); g.push(m[n - 2]);
  const R = []; for (let i = 0; i < n - 1; i++) { const h = S[i + 1][0] - S[i][0]; for (let q = i ? 1 : 0; q <= 26; q++) { const u = q / 26, a = u * u * (3 - 2 * u), b = u * (1 - u) * (1 - u) * h, d = -u * u * (1 - u) * h; R.push([S[i][0] + u * h, S[i][1] * (1 - a) + S[i + 1][1] * a + b * g[i] + d * g[i + 1]]); } }
  return R;
}
function arrow(c, R, k, from, to, w) {
  const n = Math.max(2, Math.ceil(R.length * k)), A = R.slice(0, n), a = A[0], z = A[A.length - 1], q = A[Math.max(0, A.length - 4)];
  const g = c.createLinearGradient(a[0], a[1], z[0], z[1]); g.addColorStop(0, from); g.addColorStop(1, to); c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); A.forEach(p => c.lineTo(p[0], p[1])); c.strokeStyle = rgba(to, 0.16); c.lineWidth = w + 6; c.stroke(); c.strokeStyle = g; c.lineWidth = w; c.stroke(); dot(c, a[0], a[1], w + 0.6);
  if (k > 0.97) { const t = Math.atan2(z[1] - q[1], z[0] - q[0]); c.save(); c.translate(z[0], z[1]); c.rotate(t); c.fillStyle = to; c.beginPath(); c.moveTo(7, 0); c.lineTo(-5, -5.5); c.lineTo(-5, 5.5); c.fill(); c.restore(); }
}
const along = (R, k) => R[Math.min(R.length - 1, Math.floor(R.length * k))];

/* ---------- เส้นวันและสัปดาห์ ---------- */
const DAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'], LEVEL = { D: ['PDH', 'PDL', 'เปิดวัน'], W: ['PWH', 'PWL', 'เปิดสัปดาห์'], M: ['PMH', 'PML', 'เปิดเดือน'], Y: ['PYH', 'PYL', 'เปิดปี'] };
// เส้นแบ่งแนวตั้งที่เห็นอยู่บนจอ: เส้นหนาคือขึ้นสัปดาห์ใหม่ (กราฟวันคือขึ้นปีใหม่)
function cuts(h, X) {
  const a = clamp(Math.floor(h.l), 0, h.end), D = new Date(0); return window.Engine.cuts(h.D, h.meta.step, a, h.end, X.u, X.cal).filter(q => q.i <= h.last + 0.01).map(q => {
    D.setTime(q.p * 1000); const w = D.getUTCDay(), m = D.getUTCMonth(), big = X.u === 'D' ? w === 1 : X.u === 'M' ? m === 0 : X.u === 'Y';
    return { i: q.i, t: q.t, big, text: X.u === 'D' ? `${DAYS[w]} ${D.getUTCDate()}` : X.u === 'W' ? `จ. ${D.getUTCDate()} ${MON[m]}` : X.u === 'M' && m ? MON[m] : String(D.getUTCFullYear()) };
  });
}
// แนวนอน: สูงกับต่ำของช่วงก่อนหน้า และราคาเปิดของช่วงนี้ · big = ช่วงที่ใหญ่กว่า
const levels = X => X.span.flatMap((q, n) => { const big = n || X.span.length < 2 && q.u !== 'D', N = LEVEL[q.u]; return [{ p: q.hi.p, t: q.hi.t, text: N[0], big, q }, { p: q.lo.p, t: q.lo.t, text: N[1], big, q }].concat(q.open ? [{ p: q.open.p, t: q.open.t, text: N[2], big, q, open: true }] : []); });
const cutLine = (c, h, q, k) => { const x = Math.round(h.X(q.i) - h.bw / 2) + 0.5; c.strokeStyle = rgba(TEAM.time.col, q.big ? 0.6 : 0.34); c.lineWidth = q.big ? 1.3 : 1; c.setLineDash(q.big ? [] : [3, 4]); c.beginPath(); c.moveTo(x, h.ph); c.lineTo(x, h.ph * (1 - k)); c.stroke(); c.setLineDash([]); };
const levelLine = (c, h, q, k) => { const x0 = Math.max(-9, h.X(h.index(q.t))), x1 = mix(x0, h.pw + 9, k), y = Math.round(h.Y(q.p)) + 0.5; c.strokeStyle = rgba(TEAM.time.col, q.open ? 0.5 : 0.9); c.lineWidth = q.big && !q.open ? 1.5 : 1; c.setLineDash(q.open ? [1, 4] : q.big ? [9, 4] : [4, 4]); c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); c.setLineDash([]); };
// ป้ายราคา: แนวที่ชิดกันจนป้ายทับใช้ป้ายเดียว แต่บอกราคาของแต่ละแนวครบ · ราคาเปิดที่ไปชนแนวอื่นมีแต่เส้น ตัวเลขอยู่ในตาราง
function levelPills(h, X, tx) {
  const wide = h.pw > 560, G = [];
  for (const q of levels(X).filter(q => wide || !q.open).map(q => Object.assign({ y: h.Y(q.p), s: tx(q.p) }, q)).sort((a, b) => !!a.open - !!b.open || a.y - b.y)) {
    const g = G.find(g => Math.abs(g.y - q.y) < (q.open ? 11 : 5)); if (!g) G.push({ y: q.y, open: q.open, L: [q] }); else if (!q.open || g.L[0].s === q.s) g.L.push(q);
  }
  const text = L => { const m = new Map(); for (const q of L) m.set(q.s, (m.get(q.s) || []).concat(q.text)); return [...m].map(([s, n]) => n.join(' ') + (wide ? ' ' + s : '')).join(wide ? ' · ' : ' '); };
  return G.map(g => ({ word: g.L.map(q => [q.text, { p: q.p, q: q.q }]), from: Math.min(...g.L.map(q => h.index(q.t))), x: wide ? 8 : 44, y: g.y, text: text(g.L), fg: TEAM.time.col, line: rgba(TEAM.time.col, g.open ? 0.35 : 0.7), size: 10.5, align: 'left', near: true, pri: g.open ? 1.5 : 3.5 }));
}
const cutPills = (h, X) => { let x0 = -99; if (X.u === 'M' || X.u === 'Y') return [];      // แกนเวลาบอกเดือนกับปีตรงเส้นอยู่แล้ว
  return cuts(h, X).flatMap(q => { const x = h.X(q.i) - h.bw / 2; if (x - x0 < 46) return []; x0 = x; return [{ word: [['cut', { a: q.text, t: q.t, u: X.u }]], free: true, x: x + 3, y: h.ph - 9, text: q.text, fg: TEAM.time.col, size: 10.5, align: 'left', pri: q.big ? 1.2 : 1.1 }]; }); };

/* ---------- กรอบราคา ----------
 * Z = { R ผลจาก E.reach, c ราคาตอนเริ่มกรอบ } · แถบนอกคือ 80% แถบในคือ 50% กว้างขึ้นตามเวลา กว้างเร็วในชั่วโมงที่แกว่งแรง และกางออกตรงเวลาข่าวใหญ่ · เส้นตั้งคือเวลาที่รอบจบ */
function cone(c, h, Z, k, a, old) {
  const { R } = Z, col = TEAM.reach.col, x0 = h.XT(R.now), xe = h.XT(R.end), P = [], n = R.path.length - 1; if (xe < 0 || x0 > h.pw) return;
  for (let i = 0, last = -99; i <= n && last < h.pw + 4; i++) { const x = h.XT(R.path[i][0]); if (i && i < n && x - last < 1.5) continue; P.push([x, R.path[i][1]]); last = x; }
  const edge = q => P.forEach(([x, sd]) => c.lineTo(x, h.Y(Z.c * Math.exp(q * sd)))), y = q => h.Y(R.at(Z.c, q));
  c.save(); c.save(); c.beginPath(); c.rect(x0, 0, (xe - x0) * k, h.ph); c.clip(); c.lineJoin = 'round';
  for (const [q, f] of [[R.q8, 0.085], [R.q5, 0.085]]) { c.beginPath(); edge(q); P.reverse(); edge(-q); P.reverse(); c.closePath(); c.fillStyle = rgba(col, f * a); c.fill(); }
  c.strokeStyle = rgba(col, 0.62 * a); c.lineWidth = 1.2; for (const s of [1, -1]) { c.beginPath(); edge(s * R.q8); c.stroke(); }
  c.restore(); const n1 = P.length - 1;
  if (k > 0.98 && xe > h.pw && n1) {                             // จบนอกจอทางขวา: เส้นประพาจากขอบกรวยตรงขอบจอไปหาราคาตอนจบ
    const [a0, b0] = [P[n1 - 1], P[n1]], sd = mix(a0[1], b0[1], clamp((h.pw - a0[0]) / (b0[0] - a0[0]), 0, 1)); c.strokeStyle = rgba(col, 0.6 * a); c.lineWidth = 1.2; c.setLineDash([2, 3]);
    for (const s of [1, -1]) { c.beginPath(); c.moveTo(h.pw - 2, h.Y(Z.c * Math.exp(s * R.q8 * sd))); c.lineTo(h.pw - 2, y(s * R.q8)); c.stroke(); } c.setLineDash([]);
  }
  if (k > 0.98) for (const [q, w] of old ? [[R.q8, 1]] : [[R.q8, 1.4], [R.q5, 4]]) { c.strokeStyle = rgba(col, 0.85 * a); c.lineWidth = w; c.beginPath(); c.moveTo(xe, y(q)); c.lineTo(xe, y(-q)); c.stroke(); }
  c.restore();
}
// ป้ายขอบบนกับขอบล่างตอนจบ: จุดที่อยู่นอกจอ ป้ายเกาะขอบพร้อมลูกศรชี้ไปทางนั้น
const conePills = (h, Z, tx) => [1, -1].map(s => {
  const p = Z.R.at(Z.c, s * Z.R.q8), y = h.Y(p), top = (h.head || 0) + 14, low = h.ph - 14, xe = h.XT(Z.R.end), room = xe + 124 < h.pw, v = y < top ? 1 : y > low ? -1 : 0, u = xe > h.pw ? 1 : 0;
  return { word: [[s > 0 ? 'กรอบบน' : 'กรอบล่าง', { p, s, Z }]], from: h.index(Z.R.now), x: room ? xe + 7 : Math.min(xe - 5, h.pw - 3), y: clamp(y, top, low), text: `${s > 0 ? 'กรอบบน' : 'กรอบล่าง'} ${tx(p)}${v || u ? ' ' + (u ? { 1: '↗', 0: '→', '-1': '↘' } : { 1: '↑', '-1': '↓' })[v] : ''}`, fg: TEAM.reach.col, line: rgba(TEAM.reach.col, 0.6), size: h.pw < 480 ? 10.5 : 11.5, align: room ? 'left' : 'right', pri: 6.4 };
});
const sdAt = (R, t) => { const P = R.path; let i = 1; while (i < P.length - 1 && P[i][0] < t) i++; const [a, b] = [P[i - 1], P[i]]; return mix(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]), 0, 1)); };
/* ช่องว่างตอนเปิดตลาดที่ยังไม่ปิด: จากราคาปิดรอบก่อนถึงราคาเปิด (เล็กกว่าหนึ่งในสี่ของที่แกว่งปกติต่อวันไม่วาด) */
const jumped = X => X && X.jump && X.jump.k >= 0.25 && !X.jump.done ? X.jump : null;
const jumpBox = (c, h, J, k) => { const i = h.index(J.t); area(c, h, { i, top: Math.max(J.p, J.o), bot: Math.min(J.p, J.o) }, mix(i, Math.max(h.r, h.end) + 2, k), TEAM.time.col, true); };
const jumpPill = (h, J) => ({ word: [['Gap', { J, p: J.p }]], x: Math.max(6, h.X(h.index(J.t)) + 4), y: h.Y((J.p + J.o) / 2), text: `Gap ${J.pc < 0 ? '−' : '+'}${Math.abs(J.pc * 100).toFixed(1)}%`, fg: TEAM.time.col, line: rgba(TEAM.time.col, 0.7), size: 10.5, align: 'left', pri: 3.8 });

/* ---------- แปลงผลวิเคราะห์เป็นชุดงานวาด ---------- */
const Build = {
  levels,
  // เส้นวันและสัปดาห์แบบเปิดค้างไว้ (อินดิเคเตอร์) วาดบนชั้นฐานใต้แท่งเทียน
  lines(c, h, X, tx) {
    if (!X) return; const J = jumped(X); if (J) jumpBox(c, h, J, 1); cuts(h, X).forEach(q => cutLine(c, h, q, 1)); levels(X).forEach(q => levelLine(c, h, q, 1));
    const put = []; for (const p of (J ? [jumpPill(h, J)] : []).concat(levelPills(h, X, tx), cutPills(h, X))) { if (p.y < (h.head || 0) + 11 || p.y > h.ph || p.from > h.r || put.some(q => Math.abs(q - p.y) < 18) && !p.free) continue; if (p.free) { c.font = `600 10.5px ${FONT}`; c.fillStyle = p.fg; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(p.text, p.x, p.y); h.spot(c, p.x, p.y - 6.5, c.measureText(p.text).width, 13, p.word); } else { put.push(p.y); h.spot(c, p.x, p.y - 9.5, h.pill(c, p.x, p.y, p.text, p), 19, p.word); } }
  },
  /* เวลาข่าวแรง: เส้นตั้งตรงเวลาประกาศ (วาดในที่ว่างข้างหน้าด้วย) · กราฟวันบอกว่าแท่งไหนมีข่าว กราฟสัปดาห์บอกแค่ข่าวถัดไป
   * now = เวลาที่ดูอยู่ · next = ข่าวถัดไป ถ้าไม่ได้อยู่ในช่วงที่เห็น ป้ายจะเกาะขอบจอพร้อมลูกศร จะได้รู้เสมอว่าข่าวถัดไปเมื่อไหร่
   * ชั้นฐานวาดเส้นแล้วจองที่ป้ายไว้ใน h.kept (ดู seat) ชั้นบน (top) วาดป้าย · อันที่ใกล้ตอนนี้ได้ที่ก่อน อันที่ชนกันขึ้นไปแถวบน */
  news(c, h, L, now, next, top) {
    if (top) {
      for (const [, , , Y, , o, , , l, off] of h.kept) if (o.tiny) { c.strokeStyle = o.tick; c.lineWidth = 1; c.beginPath(); c.moveTo(l, off ? h.ph - 6 : Y); c.lineTo(l, h.ph); c.stroke(); }      // ขีดทั้งหมดก่อน ป้ายทีหลัง ขีดจึงไม่ทับชื่อ
      for (const [x, y, X, Y, s, o, q, , l, off] of h.kept) {
        if (off) { h.spot(c, l - 4, h.ph - 12, 8, 12, [['news', q]]); continue; }
        if (o.tiny) { c.fillStyle = 'rgba(7,9,10,.74)'; c.fillRect(x, y, X - x, Y - y); c.font = `600 10.5px ${FONT}`; c.fillStyle = o.fg; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(s, x + 2, (y + Y) / 2 + 0.5); } else h.pill(c, x, (y + Y) / 2, s, o);
        h.spot(c, x, y, X - x, Y - y, [['news', q]]);
      }
      return;
    }
    const step = h.meta.step, day = step >= 86400, lid = (h.head || 0) + 14, B = h.ph;
    const clock = t => { const d = new Date((t + h.meta.tz * 3600) * 1000), z = v => String(v).padStart(2, '0'); return [`${d.getUTCDate()} ${MON[d.getUTCMonth()]}`, `${z(d.getUTCHours())}:${z(d.getUTCMinutes())}`, DAYS[d.getUTCDay()]]; };
    if (next) {
      const X = h.XT(next.t), [d, t, w] = clock(next.t), side = X > h.pw ? 1 : X < 0 ? -1 : 0;
      if (side || step > 86400) {
        const s = `${side < 0 ? '← ' : ''}ข่าว ${next.k} ${w} ${d} ${t}${side > 0 ? ' →' : ''}`; c.font = `600 11.5px ${FONT}`; const W = c.measureText(s).width + 14, R = h.pw - W - 4, [x, z] = side < 0 ? [4, R] : [R, 4];
        h.kept.push([0, 0, W, 19, s, { fg: '#fff', line: 'rgba(255,255,255,.6)', align: 'left', pin: true }, next, [[x, B - 26], [x, B - 48], [x, B - 70], [x, lid], [x, lid + 22], [z, B - 26], [z, B - 48], [z, B - 70], [z, lid], [z, lid + 22]]]);
      }
    }
    if (step > 86400) return seat(h.kept, h.held.slice());
    const fits = q => !day || q === next || h.bw * 30 > (window.News.KIND[q.k].calm < 3600 ? 120 : 56);      // กราฟวันที่เดือนหนึ่งแคบเกินจะเขียนชื่อ เหลือแค่ขีด แตะดูได้เหมือนเดิม · ข่าวที่เบากว่า (PPI PCE) ต้องกว้างกว่าถึงจะเขียน · ข่าวถัดไปเขียนเสมอ
    for (const q of L.slice().sort((a, b) => Math.abs(a.t - now) - Math.abs(b.t - now))) {
      const on = q.t > now, i = h.index(q.t), X = day ? h.X(i < h.end ? i : i + Math.floor((q.t - h.D.t[i]) / step)) : h.XT(q.t), [d, t] = clock(q.t), s = on ? `${q.k} ${day ? d : t}` : q.k, l = Math.round(X) + 0.5; if (X < -40 || X > h.pw + 40) continue;
      c.font = `600 ${day ? 10.5 : 11.5}px ${FONT}`; const w = c.measureText(s).width + (day ? 4 : 14), x = clamp(X - w / 2, 3, h.pw - w - 3), named = fits(q) && X > -w / 2 && X < h.pw + w / 2, tick = on ? 'rgba(255,255,255,.62)' : day ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.3)';
      if (!day || !named) { c.lineWidth = 1; c.setLineDash(day ? [] : [2, 3]); c.strokeStyle = tick; c.beginPath(); c.moveTo(l, day ? B - 6 : (h.head || 0) + 4); c.lineTo(l, B); c.stroke(); c.setLineDash([]); }
      if (named) h.kept.push([0, 0, w, day ? 13 : 19, s, day ? { tiny: true, pin: q === next, tick, fg: on ? '#fff' : 'rgba(255,255,255,.72)' } : on ? { fg: '#14110a', bg: '#fff', align: 'left' } : { line: 'rgba(255,255,255,.45)', align: 'left' }, q, (!day ? [26, 48, 70, 92, B - lid] : q === next ? [14, 28, 42, 56, 70, 84, 98, 112, 126, B - lid] : [14, 28, 42, 56]).map(k => [x, B - k]), l]);
      else h.spot(c, X - 4, B - 12, 8, 12, [['news', q]]);
    }
    seat(h.kept, h.held.slice());
  },
  // แถบสว่างตรงช่วงตลาดหุ้นเปิด รวมรอบถัดไปในที่ว่างข้างหน้า
  hours(c, h) {
    const E = window.Engine, z = h.time(Math.ceil(h.r)) + h.meta.step;
    for (let t = E.bell(h.time(Math.floor(h.l)) - 43200); t && t < z; t = E.bell(t)) {
      const u = E.gong(t), x = h.XT(t), w = h.XT(u) - x; if (x + w < 0) continue; c.fillStyle = 'rgba(244,234,210,.05)'; c.fillRect(x, 0, w, h.ph); if (w < 56) continue;
      const s = w < 88 ? 'ตลาดเปิด' : `ตลาดเปิด ${h.stamp(t).slice(-5)}${w < 126 ? '' : '–' + h.stamp(u).slice(-5)}`; c.font = `600 10.5px ${FONT}`; c.fillStyle = 'rgba(244,234,210,.6)'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(s, x + 4, h.ph - 9); h.spot(c, x + 4, h.ph - 15.5, c.measureText(s).width, 13, [['hours', { t, u }]]);
    }
  },
  // กรอบของวันก่อนๆ ที่วางไว้ตั้งแต่ก่อนวันนั้นเริ่ม กับของรอบนี้ (Z) · จุด = ราคาปิดจริงของวันนั้น จุดกลวง = ปิดหลุดกรอบ
  tides(c, h, L, now, Z, tx) {
    const L2 = [], a = h.time(Math.floor(h.l)), z = h.time(Math.ceil(h.r)) + h.meta.step;
    if (h.meta.step <= 3600) for (const q of L) { if (!q.full || q.end > now || q.end < a || q.R.now > z) continue; cone(c, h, q, 1, 0.7, true); L2.push(q); }
    for (const q of L2) { const x = h.XT(q.end), y = h.Y(q.p); dot(c, x, y, 6, COL.bg); dot(c, x, y, 4.4, TEAM.reach.col); if (!q.ok) dot(c, x, y, 2.6, COL.bg); }
    if (!Z) return; cone(c, h, Z, 1, 1); for (const p of conePills(h, Z, tx)) { if (p.from > h.r) continue; const w = h.pill(c, p.x, p.y, p.text, p); h.spot(c, p.align === 'right' ? p.x - w : p.x, p.y - 9.5, w, 19, p.word); const x = p.align === 'right' ? p.x - w : p.x; h.held.push([x, p.y - 9.5, x + w, p.y + 9.5]); }
  },
  // o: { plan, fut (จำนวนแท่งอนาคตที่เว้นไว้), from, wide, tx(ราคา→ข้อความ), time เส้นวันและสัปดาห์, far กรอบราคา }
  analysis(ch, r, o) {
    const I = [], e = r.end, D = ch.D, R1 = e + o.fut, a = r.atr, p = o.plan, tx = o.tx, big = o.wide;
    const n0 = o.now ? o.now.i : e, c0 = o.now ? o.now.c : r.c;                                // แท่งกับราคาล่าสุดจริง รวมแท่งที่ยังไม่ปิด
    const Z = o.far; if (Z) { const te = Math.min(Z.R.end, ch.time(R1 - 1));                   // อยู่ใต้ทุกชิ้น จึงใส่ก่อน
      I.push({ ag: 'reach', at: 1500, ms: 760, say: 'reach', cur: k => { const t = mix(Z.R.now, te, k); return [ch.I(ch.XT(t)), clamp(Z.c * Math.exp(Z.R.q8 * sdAt(Z.R, t)), ch.P(ch.ph), ch.P((ch.head || 0) + 8))]; }, draw: (c, h, k) => cone(c, h, Z, k, 1), pills: h => conePills(h, Z, tx) }); }
    const sw = r.swings.filter(s => s.i >= o.from - 2).slice(big ? -14 : -9), UP = COL.upInk, DN = COL.downInk;
    if (sw.length) I.push({ ag: 'swing', at: 0, ms: 1150, lin: true, say: 'swing',
      cur: k => { const x = k * (sw.length - 1), n = Math.floor(x), f = ease(x - n), u = sw[n], v = sw[Math.min(sw.length - 1, n + 1)]; return [mix(u.i, v.i, f), mix(u.p, v.p, f)]; },
      draw: (c, h, k) => sw.forEach((s, n) => { if (k * (sw.length - 1) >= n - 0.02) dot(c, h.X(s.i), h.Y(s.p), 2.3); }),
      pills: h => sw.map((s, n) => ({ word: [[s.tag, { p: s.p }]], free: true, x: h.X(s.i), y: h.Y(s.p) + (s.s > 0 ? -11 : 12), dy: s.s > 0 ? -10 : 10, text: s.tag, fg: s.tag === 'HH' || s.tag === 'HL' ? UP : s.tag.length > 1 ? DN : COL.ink, k: clamp(n / sw.length - 0.02, 0, 0.7), pri: 1 })) });
    r.breaks.filter(b => b.i >= o.from - 10).slice(-2).forEach((b, n) => { const col = b.s > 0 ? COL.up : COL.down; I.push({ ag: 'swing', at: 1400 + n * 420, ms: 330, cur: k => [mix(b.i, b.at, k), b.p],
      draw: (c, h, k) => hline(c, h, b.i, mix(b.i, b.at, k), b.p, col, { solid: b.i, w: 1.5 }), pills: h => [{ word: [[b.kind, { p: b.p, s: b.s }]], x: (h.X(b.i) + h.X(b.at)) / 2, y: h.Y(b.p) + (b.s > 0 ? -1 : 1), text: b.kind, fg: b.s > 0 ? UP : DN, line: col, size: 10.5, pri: 2 }] }); });

    const pickL = (L, s) => (p && p.s === s && L.find(x => x.p === p.tp2)) || L.find(x => Math.abs(x.p - r.c) >= 1.2 * a) || L[0];
    [[pickL(r.liq.ssl, -1), 'SSL', 150], [pickL(r.liq.bsl, 1), 'BSL', 900]].forEach(([x, nm, at], n) => { if (x) I.push({ ag: 'liq', at, ms: 520, say: n ? null : 'liq', cur: k => [mix(x.i, R1 + 2, k), x.p],
      draw: (c, h, k) => { hline(c, h, x.i, mix(x.i, R1 + 40, k), x.p, COL.sky, { solid: e }); dot(c, h.X(x.i), h.Y(x.p), 2.4); }, pills: h => [{ word: [[nm, { p: x.p }]], from: x.i, x: Math.min(h.X(e) + 4, h.pw - 60), y: h.Y(x.p), text: nm, fg: COL.sky, line: COL.sky, dot: COL.sky, align: 'right', pri: 6 }] }); });

    const near = (L, f) => L.filter(f).sort((u, v) => Math.abs((u.top + u.bot) / 2 - r.c) - Math.abs((v.top + v.bot) / 2 - r.c))[0];
    const own = (L, s, kind) => p && p.kind === kind && p.s === s ? p.area.src : null;
    const sup = own(r.zones, -1, 'zone') || near(r.zones, z => z.s < 0 && z.top > r.c), dem = own(r.zones, 1, 'zone') || near(r.zones, z => z.s > 0 && z.bot < r.c);
    [[sup, 'Supply', COL.down, DN, 350], [dem, 'Demand', COL.up, UP, 1150]].forEach(([z, nm, col, fg, at], n) => { if (z) I.push({ ag: 'zone', at, ms: 560, say: n ? null : 'zone', cur: k => [mix(z.i, R1 - 1, k), z.bot],
      draw: (c, h, k) => area(c, h, z, mix(z.i, R1 + 40, k), col), pills: h => [{ word: [[nm, { z }]], from: z.i, x: Math.min(h.X(e) + 4, h.pw - 60), y: h.Y((z.top + z.bot) / 2), text: nm, fg, line: col, dot: col, align: 'right', pri: 5 }] }); });
    const gd = own(r.gaps, -1, 'gap') || near(r.gaps, z => z.s < 0 && z.top > r.c), gu = own(r.gaps, 1, 'gap') || near(r.gaps, z => z.s > 0 && z.bot < r.c);
    [[gd, 620], [gu, 1320]].forEach(([z, at], n) => { if (z) I.push({ ag: 'gap', at, ms: 460, say: n ? null : 'gap', cur: k => [mix(z.i, R1 - 3, k), z.bot],
      draw: (c, h, k) => area(c, h, z, mix(z.i, R1 + 40, k), COL.violet, true), pills: h => [{ word: [['FVG', { z }]], from: z.i, x: Math.min(h.X(e) + 4, h.pw - 60), y: h.Y((z.top + z.bot) / 2), text: 'FVG', fg: '#cfc5ff', line: COL.violet, dot: COL.violet, align: 'right', pri: 4 }] }); });

    const L = r.leg; if (L) { const FL = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
      I.push({ ag: 'fibo', at: 480, ms: 640, say: 'fibo', cur: k => [mix(L.a.i, L.b.i, k), mix(L.a.p, L.b.p, k)], draw: (c, h, k) => { c.setLineDash([2, 4]); c.beginPath(); c.moveTo(h.X(L.a.i), h.Y(L.a.p)); c.lineTo(h.X(mix(L.a.i, L.b.i, k)), h.Y(mix(L.a.p, L.b.p, k))); c.strokeStyle = rgba(COL.gold, 0.8); c.lineWidth = 1.4; c.stroke(); c.setLineDash([]); } });
      I.push({ ag: 'fibo', at: 1240, ms: 560, cur: k => [mix(L.a.i, e, k), L.at(mix(0.5, 0.786, k))],
        draw: (c, h, k) => { const x0 = h.X(L.a.i), x1 = h.X(mix(L.a.i, e + 1, k)), ya = h.Y(L.at(0.618)), yb = h.Y(L.at(0.786)); c.fillStyle = rgba(COL.gold, 0.055); c.fillRect(x0, Math.min(ya, yb), x1 - x0, Math.abs(ya - yb));
          for (const f of FL) { const y = Math.round(h.Y(L.at(f))) + 0.5, main = f === 0.5 || f === 0.618 || f === 0.786 || f === 1; c.strokeStyle = rgba(COL.gold, main ? 0.55 : 0.2); c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); } },
        pills: h => [0.5, 0.618, 0.786, 1].map(f => ({ word: [['Fibo', { a: String(f), f, p: L.at(f) }]], from: L.a.i, x: big ? Math.max(6, h.X(L.a.i) + 6) : 6, y: h.Y(L.at(f)), text: String(f), fg: COL.gold, line: rgba(COL.gold, 0.6), size: 10.5, align: 'left', set: 'fibo', pri: f === 0.618 ? 3 : 2 })) });
    }
    const X = o.time; if (X) {
      const C = cuts(ch, X), H = levels(X), q0 = C.length ? C[C.length - 1].i - 0.5 : e;
      I.push({ ag: 'time', at: 260, ms: 620, say: 'time', cur: k => [q0, ch.P(ch.ph * (1 - k))], draw: (c, h, k) => cuts(h, X).forEach(q => cutLine(c, h, q, k)), pills: h => cutPills(h, X) });
      if (H.length) I.push({ ag: 'time', at: 960, ms: 700, cur: k => [mix(o.from, R1, k), H[0].p], draw: (c, h, k) => levels(X).forEach(q => levelLine(c, h, q, k)), pills: h => levelPills(h, X, tx) });
      const J = jumped(X); if (J) I.push({ ag: 'time', at: 1700, ms: 420, cur: k => [mix(ch.index(J.t), e, k), J.p], draw: (c, h, k) => jumpBox(c, h, J, k), pills: h => [jumpPill(h, J)] });
    }
    const T = r.line; if (T) I.push({ ag: 'trend', at: 1050, ms: 720, say: 'trend', cur: k => { const i = mix(T.a.i, e + 8, k); return [i, T.at(i)]; }, draw: (c, h, k) => { const i = mix(T.a.i, e + 14, k); c.beginPath(); c.moveTo(h.X(T.a.i), h.Y(T.a.p)); c.lineTo(h.X(i), h.Y(T.at(i))); glow(c, COL.aqua, 1.6, 0.9); dot(c, h.X(T.a.i), h.Y(T.a.p), 2.3, COL.aqua); dot(c, h.X(T.b.i), h.Y(T.b.p), 2.3, COL.aqua); } });
    const Q = r.rsi, H = Q && Q.hot && Q.hot.i >= o.from - 2 ? Q.hot : null, i0 = H ? H.i : Math.max(o.from, e - 24); if (Q) {      // เปิดช่อง RSI อยู่: ไล่ตามเส้นในช่องนั้น · ปิดอยู่: ชี้ที่แท่งสุดขั้วล่าสุด
      const top = i => { const j = clamp(Math.round(i), 0, e); return H ? H.s > 0 ? D.h[H.i] : D.l[H.i] : D.c[j]; };
      I.push({ ag: 'rsi', at: 1600, ms: 620, say: 'rsi', lin: true, cur: k => { const i = mix(i0, n0, ease(k)), v = ch.ph < ch.foot ? ch.rsiAt(Math.round(i)) : NaN; return isNaN(v) ? [H ? H.i : i, top(i)] : [i, ch.P(ch.R(v))]; }, draw: () => {},
        pills: h => H ? [{ word: [['peak', { s: H.s, v: H.v, t: D.t[H.i] }]], x: h.X(H.i), y: h.Y(H.s > 0 ? D.h[H.i] : D.l[H.i]) - H.s * 26, text: `RSI ${H.v.toFixed(0)}`, fg: COL.rsi, line: COL.rsi, size: 10.5, pri: 2.5, k: 0.1 }] : [] });
    }
    if (p) Build.plan(I, r, p, o, 2350, ch);
    else I.push({ ag: 'plan', at: 2300, ms: 420, say: 'plan', cur: () => [n0 + 1, c0], draw: (c, h) => dot(c, h.X(n0), h.Y(c0), 3.4, TEAM.plan.col), pills: h => [{ word: [['wait', { a: r.gone ? 'รอแท่งนี้ปิด' : r.dear ? 'ยังไม่คุ้มค่าเทรด' : 'ยังไม่ผ่านเกณฑ์', gone: !!r.gone, dear: r.dear }]], x: h.X(n0) + 10, y: h.Y(c0), text: big ? r.gone ? `${{ ran: 'ราคาวิ่งไปแล้ว', hit: 'แผนถูกแตะไปแล้ว', sl: 'แผนโดน SL ไปแล้ว' }[r.gone.how]} รอแท่งนี้ปิด` : r.dear ? 'ยังไม่มีแผนที่คุ้มค่าเทรด' : 'ยังไม่มีแผนที่ผ่านเกณฑ์' : r.gone ? 'รอแท่งนี้ปิด' : r.dear ? 'ยังไม่คุ้มค่าเทรด' : 'ยังไม่ผ่านเกณฑ์', bg: '#f4ead2', fg: '#16130b', size: 13, align: 'left', pri: 10 }] });
    I.pick = { sup, dem, gd, gu, ssl: pickL(r.liq.ssl, -1), bsl: pickL(r.liq.bsl, 1) };       // ให้ข้อความในแผงพูดถึงชิ้นเดียวกับที่วาด
    return I;
  },

  plan(I, r, p, o, t0, ch) {
    const e = r.end, x0 = e + 1.6, x1 = e + o.fut - 2.5, up = p.s > 0, G = COL.up, Rd = COL.down, tx = o.tx;
    const box = (c, h, a, b, k, col, strong) => { const xa = h.X(x0), xb = h.X(x1), ya = h.Y(a), yb = h.Y(mix(a, b, k)), g = c.createLinearGradient(0, ya, 0, h.Y(b)); g.addColorStop(0, rgba(col, 0.1)); g.addColorStop(1, rgba(col, strong)); c.fillStyle = g; c.fillRect(xa, Math.min(ya, yb), xb - xa, Math.abs(yb - ya)); c.strokeStyle = rgba(col, 0.5); c.lineWidth = 1; c.strokeRect(xa, Math.min(ya, yb), xb - xa, Math.abs(yb - ya)); c.fillStyle = rgba(col, k); c.fillRect(xa, yb - 1, xb - xa, 2); };
    // TP2 อยู่นอกจอ (ไกลหรือผู้ใช้ซูม): กล่องกับลูกศรไปถึงขอบ ป้ายเกาะขอบไว้
    const lip = h => up ? (h.head || 0) + 14 : h.ph - 14, hid = h => { const v = h.P(lip(h)); return (p.tp2 - v) * p.s > 0 && (v - p.entry) * p.s > 0; }, goal = h => hid(h) ? h.P(lip(h)) : p.tp2, away = h => up ? h.Y(p.tp2) < (h.head || 0) : h.Y(p.tp2) > h.ph;
    const far = h => h.X(x1) - 5, alt = h => h.X(x1) + 6, inside = Math.abs(p.tp1 - p.entry) < Math.abs(p.tp2 - p.entry) * 0.94;
    I.push({ ag: 'plan', at: t0, ms: 340, say: 'plan', cur: k => [mix(x0, x1, k), p.entry], draw: (c, h, k) => hline(c, h, x0, mix(x0, x1, k), p.entry, '#ffffff', { w: 2 }), pills: h => [{ word: [['Entry', { p: p.entry, plan: p }]], x: far(h), alt: alt(h), y: h.Y(p.entry), text: 'Entry ' + tx(p.entry), fg: '#fff', line: '#fff', align: 'right', pri: 9 }] });
    I.push({ ag: 'plan', at: t0 + 430, ms: 360, cur: k => [x1, mix(p.entry, p.sl, k)], draw: (c, h, k) => box(c, h, p.entry, p.sl, k, Rd, 0.6), pills: h => [{ word: [['SL', { p: p.sl, plan: p }]], x: far(h), alt: alt(h), y: h.Y(p.sl) + (up ? 1 : -1) * 2, text: 'SL ' + tx(p.sl), fg: COL.downInk, line: Rd, align: 'right', pri: 8.6, [up ? 'lo' : 'hi']: h.Y(p.entry) + (up ? 10 : -10) }] });
    I.push({ ag: 'plan', at: t0 + 880, ms: 520, cur: k => [x1, mix(p.entry, goal(ch), k)], draw: (c, h, k) => { box(c, h, p.entry, p.tp2, k, G, 0.5); if (inside && k > 0.5) { c.globalAlpha *= (k - 0.5) * 2; const y = Math.round(h.Y(p.tp1)) + 0.5; c.setLineDash([5, 4]); c.strokeStyle = COL.upInk; c.lineWidth = 1.5; c.beginPath(); c.moveTo(h.X(x0), y); c.lineTo(h.X(x1), y); c.stroke(); c.setLineDash([]); } },
      pills: h => [{ word: [[inside ? 'TP2' : 'TP', { p: p.tp2, k: p.tpk, now: p.now }]], x: far(h), alt: alt(h), y: h.Y(goal(h)), text: (inside ? 'TP2 ' : 'TP ') + tx(p.tp2) + (away(h) ? up ? ' ↑' : ' ↓' : ''), fg: COL.upInk, line: G, align: 'right', pri: 8, [up ? 'hi' : 'lo']: h.Y(p.entry) + (up ? -10 : 10) }].concat(inside ? [{ word: [['TP1', { p: p.tp1 }]], x: far(h), alt: alt(h), y: h.Y(p.tp1), text: 'TP1 ' + tx(p.tp1), fg: COL.upInk, line: rgba(G, 0.7), align: 'right', pri: 7, [up ? 'hi' : 'lo']: h.Y(p.entry) + (up ? -10 : 10) }] : []) });
    const w = x1 - x0, c0 = o.now ? o.now.c : r.c, way = h => { const z = goal(h); return [[o.now ? e + 1 : e + 0.6, c0], p.now ? [x0 + w * 0.3, mix(c0, z, 0.4)] : [x0 + w * 0.3, p.entry],      // แผนตามแรงเข้าเลย เส้นจึงไม่แวะที่จุดเข้า
      [x0 + w * (o.wide ? 0.6 : 0.52), z - p.s * Math.abs(z - p.entry) * 0.03]]; };
    let R = null; I.push({ ag: 'plan', at: t0 + 1500, ms: 780, cur: k => { const [a, b, d] = way(ch); return k < 0.4 ? [mix(a[0], b[0], k / 0.4), mix(a[1], b[1], out(k / 0.4))] : [mix(b[0], d[0], (k - 0.4) / 0.6), mix(b[1], d[1], Math.pow((k - 0.4) / 0.6, 1.5))]; },
      draw: (c, h, k) => { R = curve(h, way(h)); arrow(c, R, k, '#ffffff', '#4df0b0', 2.4); }, pills: h => [{ word: [[up ? 'LONG' : 'SHORT', { rr: p.rr }]], x: h.X(x0) + 2, y: h.Y(p.sl) + (up ? 18 : -18), text: (up ? '▲ LONG' : '▼ SHORT') + ' 1:' + p.rr.toFixed(1), bg: up ? '#22b581' : '#e23a4b', fg: '#fff', align: 'left', k: 0.8, pri: 8.3, [up ? 'lo' : 'hi']: h.Y(p.sl) + (up ? -4 : 4) }] });
  },

  elliott(ch, w, o) {
    const I = [], P = w.pts, col = TEAM.wave.col, nm = n => n === 0 ? '0' : n <= 5 ? String(n) : 'ABC'[n - 6], e = o.end, tx = o.tx, D = ch.D; let at = 0;
    for (let n = 1; n < P.length; n++) { const a = P[n - 1], b = P[n], abc = n > 5, C = abc ? '#ff9f4d' : col; I.push({ ag: 'wave', at, ms: 420, say: n === 1 ? 'wave' : null, cur: k => [mix(a.i, b.i, k), mix(a.p, b.p, k)],
      draw: (c, h, k) => { c.beginPath(); c.moveTo(h.X(a.i), h.Y(a.p)); c.lineTo(h.X(mix(a.i, b.i, k)), h.Y(mix(a.p, b.p, k))); glow(c, C, 2, b.live ? 0.7 : 1); dot(c, h.X(a.i), h.Y(a.p), 2.6); if (k > 0.98) dot(c, h.X(b.i), h.Y(b.p), 2.6); },
      pills: h => [{ word: [['คลื่น ' + nm(n), { p: b.p, live: b.live }]], x: h.X(b.i), y: h.Y(b.p) + (b.s > 0 ? -17 : 17), text: nm(n) + (b.live ? ' ?' : ''), bg: C, fg: '#0c0f10', size: 13, pri: 8 }].concat(n === 1 ? [{ word: [['คลื่น 0', { p: a.p }]], x: h.X(a.i), y: h.Y(a.p) + (a.s > 0 ? -15 : 15), text: '0', fg: col, line: col, pri: 5, k: 0 }] : []) }); at += 480; }
    const [z0, z1] = w.zone, top = Math.max(z0, z1), bot = Math.min(z0, z1), up = w.next > 0;
    I.push({ ag: 'wave', at: at + 80, ms: 420, cur: k => [mix(e + 2, e + o.fut - 3, k), bot], draw: (c, h, k) => area(c, h, { i: e + 2, top, bot }, mix(e + 2, e + o.fut - 2, k), col, true), pills: h => [{ word: [['goal', { a: 'เป้าคลื่น ' + w.now, z: { top, bot }, done: w.done }]], x: h.X(e + o.fut - 2) - 4, y: h.Y((top + bot) / 2), text: (w.done ? 'ถึงเป้าคลื่น ' : 'เป้าคลื่น ') + w.now, fg: col, line: col, align: 'right', pri: 9 }] }); at += 560;
    if (w.then) { const [u, v] = w.then, t2 = Math.max(u, v), b2 = Math.min(u, v), nx = w.now === '4' ? '5' : 'C'; I.push({ ag: 'wave', at, ms: 420, cur: k => [mix(e + 2, e + o.fut - 3, k), b2], draw: (c, h, k) => area(c, h, { i: e + 2, top: t2, bot: b2 }, mix(e + 2, e + o.fut - 2, k), COL.aqua, true), pills: h => [{ word: [['goal', { a: 'เป้าคลื่น ' + nx, z: { top: t2, bot: b2 } }]], x: h.X(e + o.fut - 2) - 4, y: h.Y((t2 + b2) / 2), text: 'เป้าคลื่น ' + nx, fg: COL.aqua, line: COL.aqua, align: 'right', pri: 7 }] }); at += 520; }
    I.push({ ag: 'wave', at, ms: 420, cur: k => [mix(P[0].i, e + o.fut - 2, k), w.bad], draw: (c, h, k) => hline(c, h, P[0].i, mix(P[0].i, e + o.fut + 30, k), w.bad, COL.down, { solid: P[0].i, w: 1.4 }), pills: h => [{ word: [['bad', { a: w.off ? 'นับผิดแล้ว' : 'ผิดทาง', p: w.bad, off: w.off }]], x: h.X(e) + 2, y: h.Y(w.bad), text: (w.off ? 'นับผิดแล้ว ผ่าน ' : 'ผิดทางถ้าผ่าน ') + tx(w.bad), fg: COL.downInk, line: COL.down, align: 'right', pri: 8 }] });
    return I;
  },

  // เส้นที่ Claude ขอทำเครื่องหมาย และเส้นโจทย์ของโหมดฝึกทายทาง
  mark(p, label, e, V) {
    return [{ ag: 'claude', at: 0, ms: 620, cur: k => [mix(mix(V.from, V.to, 0.2), V.to - 2, k), p], draw: (c, h, k) => hline(c, h, h.l, mix(h.l, h.r + 1, k), p, '#f4ead2', { w: 1.6, solid: e }), pills: h => [{ word: [['mark', { a: label, p }]], x: 8, y: h.Y(p), text: label, bg: '#f4ead2', fg: '#16130b', size: 13, align: 'left', pri: 11 }] }];
  },
  race(q, e, V) {
    const L = (p, col, fg, text, at) => ({ ag: 'plan', at, ms: 360, cur: k => [mix(e - 12, V.to - 2, k), p], draw: (c, h, k) => hline(c, h, e - 12, mix(e - 12, h.r + 2, k), p, col, { w: 1.8 }), pills: h => [{ word: [['race', { a: text, p }]], x: h.pw - 6, y: h.Y(p), text, fg, line: col, size: 13, align: 'right', pri: 9 }] });
    return [L(q.up, COL.up, COL.upInk, 'ขึ้นถึงเส้นนี้ก่อน', 0), L(q.dn, COL.down, COL.downInk, 'ลงถึงเส้นนี้ก่อน', 420)];
  },

  fan(ch, m, o) {                                                // เทียบอดีต: พัดเส้นทางที่เคยเกิดขึ้นจริง
    const I = [], e = o.end, y = m.at, n = m.ahead, col = COL.violet, line = (c, h, p, k) => { c.beginPath(); const q = Math.max(1, Math.round(n * k)); for (let j = 0; j <= q; j++) c.lineTo(h.X(e + j), h.Y(y(p[j]))); };
    I.push({ ag: 'twin', at: 0, ms: 900, lin: true, say: 'twin', cur: k => [e - m.len * (1 - k), ch.D.c[Math.round(e - m.len * (1 - k))]], draw: (c, h, k) => { const i1 = Math.round(e - m.len * (1 - k)); c.beginPath(); for (let i = e - m.len + 1; i <= i1; i++) c.lineTo(h.X(i), h.Y(ch.D.c[i])); glow(c, col, 2.2, 0.95); } });
    I.push({ ag: 'twin', at: 1000, ms: 1100, lin: true, cur: k => [e + n * k, y(m.mid[Math.round(n * k)])], draw: (c, h, k) => {
      for (const x of m.hit) { line(c, h, x.p, k); c.strokeStyle = rgba(x.p[n] > 0 ? COL.up : COL.down, 0.22); c.lineWidth = 1; c.stroke(); }
      const q = Math.max(1, Math.round(n * k)); c.beginPath(); for (let j = 0; j <= q; j++) c.lineTo(h.X(e + j), h.Y(y(m.hi[j]))); for (let j = q; j >= 0; j--) c.lineTo(h.X(e + j), h.Y(y(m.lo[j]))); c.fillStyle = rgba(col, 0.14); c.fill(); line(c, h, m.mid, k); glow(c, '#ffffff', 2.4, 1); },
      pills: h => [{ word: [['past', { a: 'กลาง', p: y(m.mid[n]), n: m.n, len: n }]], x: h.X(e + n) - 2, y: h.Y(y(m.mid[n])), text: 'กลาง', fg: '#fff', line: '#fff', align: 'right', pri: 9 }, { word: [['past', { a: '80% ต่ำกว่านี้', s: 1, p: y(m.hi[n]), n: m.n, len: n }]], x: h.X(e + n) - 2, y: h.Y(y(m.hi[n])), text: '80% ต่ำกว่านี้', fg: '#cfc5ff', line: col, align: 'right', pri: 6 }, { word: [['past', { a: '80% สูงกว่านี้', s: -1, p: y(m.lo[n]), n: m.n, len: n }]], x: h.X(e + n) - 2, y: h.Y(y(m.lo[n])), text: '80% สูงกว่านี้', fg: '#cfc5ff', line: col, align: 'right', pri: 6 }] });
    return I;
  },

  fork(ch, s, o) {                                               // สามฉากทัศน์
    const I = [], U = s.up, N = s.dn, e = o.end, c0 = ch.D.c[e], x1 = e + o.fut - 3, w = x1 - e, tx = o.tx, q3 = s.odds.say, way = (v, d) => ({ v, s: d, n: s.odds.n, max: s.max, up: U[0].p - c0, dn: c0 - N[0].p });
    const mid = (U[0].p + N[0].p) / 2, amp = (U[0].p - N[0].p) / 2;
    const one = (at, P, col, text, lv, tag) => { lv.forEach((l, q) => I.push({ ag: 'fork', at: at + q * 120, ms: 300, cur: k => [mix(e - 30, x1, k), l.p], draw: (c, h, k) => hline(c, h, e - 40, mix(e - 40, x1 + 60, k), l.p, col, { solid: e - 40, a: q ? 0.5 : 0.95 }), pills: h => [{ word: [[tag[q], l]], x: h.X(e) - 2, y: h.Y(l.p), text: tag[q] + ' ' + tx(l.p), fg: col, line: col, align: 'right', pri: 6 - q }] }));
      I.push({ ag: 'fork', at: at + 460, ms: 640, say: at ? null : 'fork', cur: k => { const z = P[Math.min(P.length - 1, Math.floor(k * P.length))]; return z; }, draw: (c, h, k) => arrow(c, curve(h, P), k, '#ffffff', col, 2.4), pills: h => [{ word: [['way', Object.assign({ a: text }, way(tag[2] < 0 ? q3.up : q3.dn, tag[2] < 0 ? 1 : -1))]], x: h.X(P[P.length - 1][0]) - 2, y: h.Y(P[P.length - 1][1]) + (tag[2] || 0), text, bg: col, fg: '#0c0f10', size: 13, align: 'right', k: 0.75, pri: 10 }] }); };
    one(0, [[e + 0.5, c0], [e + w * 0.34, U[0].p], [e + w * 0.52, mix(U[0].p, c0, 0.25)], [x1 - w * 0.06, U[1].p]], '#3ddba2', `ขึ้น ${q3.up}%`, U, ['ด่านบน', 'เป้าบน', -20]);
    one(1300, [[e + 0.5, c0], [e + w * 0.34, N[0].p], [e + w * 0.52, mix(N[0].p, c0, 0.25)], [x1 - w * 0.06, N[1].p]], '#ff6271', `ลง ${q3.dn}%`, N, ['ด่านล่าง', 'เป้าล่าง', 20]);
    I.push({ ag: 'fork', at: 2700, ms: 620, cur: k => [e + w * k, mid], draw: (c, h, k) => arrow(c, curve(h, [[e + 0.5, c0], [e + w * 0.22, mid + amp * 0.62], [e + w * 0.45, mid - amp * 0.62], [e + w * 0.68, mid + amp * 0.5], [x1 - w * 0.02, mid - amp * 0.1]]), k, '#ffffff', '#f4ead2', 2), pills: h => [{ word: [['way', Object.assign({ a: `แกว่ง ${q3.flat}%` }, way(q3.flat, 0))]], x: h.X(x1), y: h.Y(mid - amp * 0.1), text: `แกว่ง ${q3.flat}%`, bg: '#f4ead2', fg: '#0c0f10', size: 13, align: 'right', k: 0.75, pri: 10 }] });
    return I;
  }
};

window.Show = Show; window.Build = Build; window.TEAM = TEAM; window.critter = critter;
})();
