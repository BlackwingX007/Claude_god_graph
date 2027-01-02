/* chart.js — กราฟแท่งเทียนบน canvas สองชั้น
 * base = แท่งเทียน แกน อินดิเคเตอร์ · over = สิ่งที่ AI วาด แอนิเมชัน และเส้นเล็ง
 * พิกัดทุกอย่างอ้างอิง (เลขแท่ง, ราคา) แล้วแปลงด้วย X() Y() ตอนวาด จึงเลื่อน/ซูมได้ตลอดแม้แอนิเมชันกำลังเล่น
 */
(function () {
'use strict';
const COL = {
  bg: '#07090a', grid: 'rgba(255,255,255,.035)', axis: '#8d9a98', ink: '#e9efec', line: '#1c2325',
  up: '#26c08d', down: '#f2404f', upInk: '#5fe3b3', downInk: '#ff7480', ivory: '#f4ead2',
  sky: '#74c7ff', gold: '#e8c66a', violet: '#ab9bff', aqua: '#63e0d6', rsi: '#e6a3f5'
};
const FONT = '"IBM Plex Sans Thai", "Noto Sans Thai", system-ui, sans-serif';
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const slot = (t, s) => window.Engine.slot(t, s);
// ระยะห่างของเส้นแกนเวลา: ต่ำกว่าวันใช้วินาที ตั้งแต่สัปดาห์ขึ้นไปใช้ปฏิทินจริง (จันทร์, ต้นเดือน, ต้นไตรมาส, ต้นปี) · [วินาทีโดยประมาณ, เลขช่วงของเวลา t]
const mon = t => { const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
const TICK = [60, 300, 600, 900, 1800, 3600, 7200, 10800, 14400, 21600, 43200, 86400, 172800].map(s => [s, t => Math.floor(t / s)]).concat([[604800, t => slot(t, 604800)], [2592000, mon], [7776000, t => Math.floor(mon(t) / 3)], [15552000, t => Math.floor(mon(t) / 6)], [31536000, t => Math.floor(mon(t) / 12)], [63072000, t => Math.floor(mon(t) / 24)], [157680000, t => Math.floor(mon(t) / 60)]]);
const MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

class Chart {
  constructor(host, base, over) {
    Object.assign(this, { host, base, over, b: base.getContext('2d'), o: over.getContext('2d') });
    this.D = null; this.end = 0; this.l = 0; this.bw = 6;
    this.lo = 0; this.hi = 1; this.manual = null;         // manual = ช่วงราคาที่ผู้ใช้ลากแกนเอง
    this.keep = [];                                       // ราคาที่ต้องเห็นเสมอ เช่น TP/SL
    this.ind = {}; this.series = {}; this.big = [];
    this.meta = { name: '', sub: '', dec: 2, tz: 7, step: 300 };
    this.top = 14; this.gap = 14; this.AX = 58; this.AY = 26;
    this.cross = null; this.painters = []; this.tween = null; this.vel = 0;
    this.hits = [[], []]; this.kept = []; this.held = []; this.extra = this.onGrab = null;  // กล่องของป้ายที่แตะอ่านคำอธิบายได้ [ชั้นฐาน, ชั้นบน], ที่ที่ป้ายของ AI ห้ามทับ และกล่องเพิ่มจากหน้าเว็บ
    this.dirty = true; this.live = false; this.onView = null; this.onHover = null; this.onTap = null;
    this.wipe = {};                                       // เวลาเริ่มเผยอินดิเคเตอร์แต่ละตัว
    this.now = null; this.left = null;                    // แท่งที่ยังไม่ปิด { i, t, o, h, l, c } และตัวนับถอยหลัง (เฉพาะราคาสด)
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.bind(); this.resize();
  }

  /* ---------- พิกัด ---------- */
  X(i) { return (i - this.l + 0.5) * this.bw; }
  XT(t) { const i = this.index(t); return this.X(i) - this.bw / 2 + (t - this.D.t[i]) / this.meta.step * this.bw; }      // ตำแหน่งของเวลา t พอดี ใช้ได้ทั้งในแท่งและในที่ว่างข้างหน้า
  I(x) { return x / this.bw + this.l - 0.5; }
  Y(p) { return this.y0 + (this.hi - p) / (this.hi - this.lo) * (this.y1 - this.y0); }
  P(y) { return this.hi - (y - this.y0) / (this.y1 - this.y0) * (this.hi - this.lo); }
  get r() { return this.l + this.pw / this.bw; }          // เลขแท่งที่ขอบขวา

  resize() {
    const R = this.host.getBoundingClientRect(), u = R.width >= 1500 ? 1.2 : R.width >= 860 ? 1.1 : 1, d = Math.min(3, window.devicePixelRatio || 1) * u;
    if (!R.width || !R.height) return;
    const oldR = this.D ? this.r : 0;
    this.u = u; this.W = R.width / u; this.H = R.height / u; this.dpr = d;               // จอใหญ่: ขยายตัวอักษรกับเส้นทั้งภาพพร้อมกัน
    for (const c of [this.base, this.over]) { c.width = Math.round(R.width * d / u); c.height = Math.round(R.height * d / u); }
    const was = this.pw; this.AX = this.wide();
    this.pw = this.W - this.AX; this.y0 = this.top; this.panes();
    if (this.D && was && this.fit) this.frame(...this.fit, 0); else if (this.D && was) this.l = oldR - this.pw / this.bw;
    this.scale(true); this.redraw(); if (this.onSize) this.onSize();
  }
  // ความกว้างแกนราคา: ตัวที่ราคาต่ำมีทศนิยมยาว ต้องการที่มากขึ้น
  wide() {
    const a = this.W < 560 ? 54 : 62, d = this.meta.dec; if (d < 3 || !this.D) return a;
    this.b.font = `600 11.5px ${FONT}`; return Math.max(a, Math.ceil(this.b.measureText(this.D.c[this.end].toFixed(d)).width) + 12);
  }
  setGaps(top, bottom) { this.top = top; this.gap = bottom; this.y0 = top; this.y1 = this.ph - bottom; this.scale(true); this.redraw(); }
  // แบ่งความสูง: foot = เส้นแกนเวลา, ph = ขอบล่างของช่องราคา ที่เหลือข้างล่างเป็นช่อง RSI (เมื่อเปิดไว้)
  panes() { this.foot = this.H - this.AY; this.ph = this.foot - (this.ind.rsi ? Math.round(clamp(this.foot * 0.21, 44, 136)) : 0); this.y1 = this.ph - this.gap; }

  /* ---------- มุมมอง ---------- */
  frame(from, to, ms) {
    this.fit = [from, to];
    const bw = this.pw / (to - from), l = from;
    if (!ms) { this.l = l; this.bw = bw; this.tween = null; this.scale(true); this.redraw(); return; }
    this.tween = { t0: performance.now(), ms, l0: this.l, r0: this.r, l1: l, r1: to }; this.redraw();
  }
  scale(now) {
    if (!this.D) return;
    let hi = -Infinity, lo = Infinity;
    if (this.manual) { [lo, hi] = this.manual; }
    else {
      const a = clamp(Math.floor(this.l), 0, this.end), b = clamp(Math.ceil(this.r), 0, this.end), D = this.D;
      for (let i = a; i <= b; i++) { if (D.h[i] > hi) hi = D.h[i]; if (D.l[i] < lo) lo = D.l[i]; }
      if (b >= this.end - 2) for (const p of this.keep) { if (p > hi) hi = p; if (p < lo) lo = p; }
      if (this.now && this.r > this.now.i - 0.5) { hi = Math.max(hi, this.now.h); lo = Math.min(lo, this.now.l); }
      if (!(hi > lo)) { hi = D.c[this.end] * 1.001; lo = D.c[this.end] * 0.999; }
      const m = (hi - lo) * 0.05; hi += m; lo -= m;
    }
    this.tHi = hi; this.tLo = lo;
    if (now || !isFinite(this.hi) || this.hi === 1) { this.hi = hi; this.lo = lo; }
  }

  set(D, end, meta) {
    this.D = D; this.end = end; if (meta) Object.assign(this.meta, meta); if (this.W && this.wide() !== this.AX) this.resize();
    this.scale(false); this.redraw();
  }
  redraw() { this.dirty = true; this.kick(); }
  kick() { if (!this.raf) this.raf = requestAnimationFrame(t => this.tick(t)); }
  tick(t) {
    this.raf = 0;
    if (!this.D || !this.W) return;
    let more = false;
    if (this.tween) {
      const w = this.tween, k = clamp((t - w.t0) / w.ms, 0, 1), e = ease(k), l = w.l0 + (w.l1 - w.l0) * e, r = w.r0 + (w.r1 - w.r0) * e;
      this.l = l; this.bw = this.pw / (r - l); if (k >= 1) this.tween = null; this.scale(false); this.dirty = more = true;
    }
    if (Math.abs(this.vel) > 0.02 && !this.ptr.size) { this.l -= this.vel; this.vel *= 0.93; this.bound(); this.scale(false); this.dirty = more = true; }
    const dh = this.tHi - this.hi, dl = this.tLo - this.lo, span = this.tHi - this.tLo;
    if (Math.abs(dh) + Math.abs(dl) > span * 0.0008) { const f = this.manual ? 1 : 0.24; this.hi += dh * f; this.lo += dl * f; this.dirty = more = true; } else if (dh || dl) { this.hi = this.tHi; this.lo = this.tLo; this.dirty = true; }
    for (const k in this.wipe) { if (t - this.wipe[k] < 620) this.dirty = more = true; else delete this.wipe[k]; }
    if (this.dirty) { this.paint(t); this.dirty = false; if (this.onView) this.onView(); }
    if (this.paintOver(t)) more = true;
    if (more) this.kick();
  }

  /* ---------- วาดชั้นฐาน ---------- */
  paint(t) {
    const c = this.b, D = this.D, { pw, ph, W, H, dpr } = this;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); this.hits[0] = []; this.kept = []; this.held = [];
    c.fillStyle = COL.bg; c.fillRect(0, 0, W, H);
    this.watermark(c);
    this.axes(c);
    c.save(); c.beginPath(); c.rect(0, 0, pw, ph); c.clip();
    const a = clamp(Math.floor(this.l) - 1, 0, this.end), z = clamp(Math.ceil(this.r) + 1, 0, this.end);
    this.under(c, a, z, t);
    this.candles(c, a, z); this.forming(c);
    this.above(c, a, z, t);
    // เส้นราคาล่าสุด
    const q = this.now || { o: D.o[this.end], c: D.c[this.end] }, y = Math.round(this.Y(q.c)) + 0.5;
    c.strokeStyle = 'rgba(233,239,236,.28)'; c.lineWidth = 1; c.setLineDash([1, 3]); c.beginPath(); c.moveTo(0, y); c.lineTo(pw, y); c.stroke(); c.setLineDash([]);
    c.restore();
    if (this.ph < this.foot) this.rsi(c, a, z, t);
    this.bells(c);
    this.tag(c, q.c, q.c >= q.o ? '#168a62' : '#cf2f42', '#fff');
    const [, low] = this.tags(); if (low) this.tag(c, null, '#232c2f', COL.ink, this.left(), low);
  }
  // ที่ของป้ายราคาล่าสุดกับตัวนับถอยหลังบนแกนราคา เลขแกนที่ชนกับสองป้ายนี้ไม่เขียน
  tags() { const y = this.Y(this.now ? this.now.c : this.D.c[this.end]), a = clamp(y, 9, this.ph - 9); return this.now && this.left ? [a, a + (y > this.ph - 30 ? -19 : 19)] : [a]; }
  watermark(c) {
    const s = clamp(this.pw / 9, 34, 92), y = this.y0 + (this.y1 - this.y0) * 0.36;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = 'rgba(255,255,255,.05)';
    c.font = `600 ${s}px "Bai Jamjuree", ${FONT}`; c.fillText(this.meta.name, this.pw / 2, y);
    c.font = `500 ${s * 0.36}px ${FONT}`; c.fillText(this.meta.sub, this.pw / 2, y + s * 0.56);
  }
  fmt(p, dec) { return p.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  px(p) { return p.toFixed(this.meta.dec); }
  time(i) { const D = this.D, n = this.end; return i <= n && i >= 0 ? D.t[Math.round(i)] : i > n ? D.t[n] + Math.round(i - n) * this.meta.step : D.t[0] + Math.round(i) * this.meta.step; }
  stamp(ts, full) {
    const d = new Date((ts + this.meta.tz * 3600) * 1000), hm = String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
    const dm = d.getUTCDate() + ' ' + MON[d.getUTCMonth()];
    if (this.meta.step >= 86400) return dm + ' ' + d.getUTCFullYear();                      // แท่งวันกับแท่งสัปดาห์บอกวันที่เริ่มแท่งพร้อมปี
    return full ? dm + ' ' + hm : hm === '00:00' ? dm : hm;
  }
  axes(c) {
    const { pw, ph, foot, W } = this, span = this.hi - this.lo, h = this.y1 - this.y0;
    let st = Math.pow(10, Math.floor(Math.log10(span / Math.max(2, h / 52))));
    for (const m of [1, 2, 2.5, 5, 10, 20, 25, 50]) if (span / (st * m) <= Math.max(1.6, h / 46)) { st *= m; break; }      // กราฟเตี้ยมาก (จอเล็กเปิดแผงอยู่) ให้เหลือหนึ่งถึงสองเลข ไม่ให้ทับกัน
    let dec = 0; while (dec < 8 && Math.abs(st * 10 ** dec - Math.round(st * 10 ** dec)) > 1e-6) dec++;      // ทศนิยมเท่าที่ขั้นของแกนต้องใช้
    c.font = `500 11.5px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineWidth = 1; const tags = this.tags();
    for (let p = Math.ceil(this.P(ph) / st) * st; p <= this.P(0); p += st) {
      const y = Math.round(this.Y(p)) + 0.5; if (y < 8 || y > ph - 6) continue;
      c.strokeStyle = COL.grid; c.beginPath(); c.moveTo(0, y); c.lineTo(pw, y); c.stroke();
      if (tags.every(v => Math.abs(v - y) > 15)) { c.fillStyle = COL.axis; c.fillText(this.fmt(p, dec), pw + 7, y); }
    }
    // แกนเวลา
    const S = this.meta.step, tz = this.meta.tz * 3600, need = 64 / this.bw * S, [step, key] = TICK.find(x => x[0] >= need) || TICK[TICK.length - 1];
    c.textAlign = 'center'; c.textBaseline = 'middle';
    let prev = null, lastX = -99;
    for (let i = Math.floor(this.l) - 1; i <= this.r + 1; i++) {
      const t = this.time(i) + tz, k = key(t);
      if (prev !== null && k !== prev) {
        const x = this.X(i), d = new Date(t * 1000), jan = step >= 2592000 && Math.floor(mon(t) / 12) !== Math.floor(mon(this.time(i - 1) + tz) / 12), date = step >= 86400 || t % 86400 < S, day = step >= 2592000 ? jan : step >= 86400 ? d.getUTCMonth() !== new Date((this.time(i - 1) + tz) * 1000).getUTCMonth() : date;      // date = ป้ายเป็นวันที่, day = ตัวหนา
        if (x > 18 && x < pw - 14 && x - lastX > 40) {
          c.strokeStyle = COL.grid; c.beginPath(); c.moveTo(Math.round(x) + 0.5, 0); c.lineTo(Math.round(x) + 0.5, foot); c.stroke();
          c.font = `${day ? 600 : 500} 11.5px ${FONT}`; c.fillStyle = day ? COL.ink : COL.axis;
          c.fillText(step >= 2592000 ? jan || step >= 31536000 ? d.getUTCFullYear() : MON[d.getUTCMonth()] : date ? d.getUTCDate() + ' ' + MON[d.getUTCMonth()] : this.stamp(this.time(i)), x, foot + 14); lastX = x;
        }
      }
      prev = k;
    }
    c.strokeStyle = COL.line; c.beginPath(); for (const y of new Set([ph, foot])) { c.moveTo(0, y + 0.5); c.lineTo(W, y + 0.5); } c.moveTo(pw + 0.5, 0); c.lineTo(pw + 0.5, foot); c.stroke();
  }
  tag(c, p, bg, fg, text, at) {
    const y = at == null ? clamp(this.Y(p), 9, this.ph - 9) : at;
    c.fillStyle = bg; rr(c, this.pw + 1, y - 9, this.AX - 2, 18, 3); c.fill();
    c.fillStyle = fg; c.font = `600 11.5px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(text || this.fmt(p, Math.max(1, this.meta.dec)).replace(/,/g, this.AX < 60 ? '' : ','), this.pw + 5, y + 0.5);
  }
  // ราคาที่ตั้งเตือนไว้: เส้นประกับกระดิ่งตรงขอบแกนราคา แตะเพื่อดูหรือเลิกเตือน · อยู่ใต้ป้ายราคาล่าสุด
  bells(c) {
    const X = this.pw, W = this.AX; for (const q of this.series.rings || []) {
      const y = this.Y(q.p); if (y < 1 || y > this.ph - 1) continue; const v = clamp(y, 10, this.ph - 10), Y = Math.round(y) + 0.5;
      c.strokeStyle = 'rgba(244,234,210,.75)'; c.lineWidth = 1; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(0, Y); c.lineTo(X, Y); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#0d1213'; c.strokeStyle = COL.ivory; c.lineWidth = 1.1; rr(c, X - 7.5, v - 9, W + 5.5, 18, 5); c.fill(); c.stroke();
      c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(X - 4.2, v + 2.6); c.lineTo(X + 4.2, v + 2.6); c.quadraticCurveTo(X + 2.9, v + 1, X + 2.9, v - 1.4); c.arc(X, v - 1.4, 2.9, 0, Math.PI, true); c.quadraticCurveTo(X - 2.9, v + 1, X - 4.2, v + 2.6); c.moveTo(X - 1, v + 5); c.lineTo(X + 1, v + 5); c.stroke();
      c.fillStyle = COL.ivory; c.font = `600 11px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(this.fmt(q.p, Math.max(1, this.meta.dec)).replace(/,/g, W < 66 ? '' : ','), X + 7, v + 0.5, W - 11); this.spot(c, X - 8, v - 10, W + 7, 20, [['ring', q]]);
    }
  }
  get last() { return this.now ? this.now.i : this.end; }
  // แท่งที่กำลังวิ่ง: วาดแยกเสมอ จึงไม่ปนกับแท่งที่ปิดแล้วซึ่ง AI ใช้
  forming(c) {
    const q = this.now, d = this.dpr; if (!q || this.X(q.i) > this.pw + this.bw) return;
    const w = Math.max(1 / d, Math.round(this.bw * 0.68 * d) / d), wk = Math.max(1 / d, Math.min(1.4, Math.round(this.bw * 0.14 * d) / d)), x = this.X(q.i), a = this.Y(q.o), b = this.Y(q.c);
    c.fillStyle = q.c >= q.o ? COL.up : COL.down; c.fillRect(Math.round((x - wk / 2) * d) / d, this.Y(q.h), wk, Math.max(1, this.Y(q.l) - this.Y(q.h))); c.fillRect(Math.round((x - w / 2) * d) / d, Math.min(a, b), w, Math.max(1, Math.abs(a - b)));
  }
  candles(c, a, z) {
    const D = this.D, bw = this.bw, d = this.dpr; if (this.now && this.now.i === this.end) z = Math.min(z, this.end - 1);
    if (bw < 1.1) {                                             // ซูมออกมากๆ: รวมแท่งในพิกเซลเดียวกัน
      let col = null, h = 0, l = 0, o = 0, k = 0;
      const put = () => { c.fillStyle = k >= o ? COL.up : COL.down; c.fillRect(col, this.Y(h), 1, Math.max(1, this.Y(l) - this.Y(h))); };
      for (let i = a; i <= z; i++) {
        const x = Math.round(this.X(i)); if (x !== col) { if (col !== null) put(); col = x; h = D.h[i]; l = D.l[i]; o = D.o[i]; } else { h = Math.max(h, D.h[i]); l = Math.min(l, D.l[i]); }
        k = D.c[i];
      }
      if (col !== null) put(); return;
    }
    const w = Math.max(1 / d, Math.round(bw * 0.68 * d) / d), wk = Math.max(1 / d, Math.min(1.4, Math.round(bw * 0.14 * d) / d));
    for (const s of [1, 0]) {
      c.fillStyle = s ? COL.up : COL.down; c.beginPath();
      for (let i = a; i <= z; i++) {
        if ((D.c[i] >= D.o[i] ? 1 : 0) !== s) continue;
        const x = this.X(i), yo = this.Y(D.o[i]), yc = this.Y(D.c[i]), t = Math.min(yo, yc), b = Math.max(1, Math.abs(yo - yc)), xw = Math.round((x - wk / 2) * d) / d, xb = Math.round((x - w / 2) * d) / d;
        c.rect(xw, this.Y(D.h[i]), wk, this.Y(D.l[i]) - this.Y(D.h[i])); c.rect(xb, t, w, b);
      }
      c.fill();
    }
  }
  path(c, arr, a, z, off) {
    c.beginPath(); const st = Math.max(1, Math.floor(1 / this.bw)), k = off || 0;
    for (let i = a, f = 1; i <= z; i += st) { const x = this.X(i), y = this.Y(typeof k === 'function' ? arr[i] + k(i) : arr[i] + k); if (f) { c.moveTo(x, y); f = 0; } else c.lineTo(x, y); }
  }
  /* ---------- ช่อง RSI ----------
   * เส้นประ 70 กับ 30 คือเกณฑ์ที่ใช้กันทั่วไป ส่วนที่ระบายสีคือ 75 ขึ้นไปหรือ 25 ลงมา ซึ่งเป็นเกณฑ์ตามแรงของ AI
   * แท่งที่ปิดแล้วใช้ค่าจาก Engine.prepare แท่งที่ยังไม่ปิดคิดต่อจากราคาล่าสุด */
  R(v) { const m = this.ph < this.foot - 70 ? 7 : 5; return this.ph + m + (this.rTop - v) / (this.rTop - this.rLow) * (this.foot - this.ph - m * 2); }
  rsiAt(i) { const R = this.series.rsi, q = this.now; return !R || i < 0 ? NaN : i <= this.end ? R.v[i] : q && i === q.i ? window.Engine.rsiNext(R, this.end, q.c - this.D.c[this.end]) : NaN; }
  rsi(c, a, z, t) {
    const S = this.series.rsi, { ph, foot, pw } = this; if (!S) return; const { top, low, len } = window.Engine.RSI, V = [], step = Math.max(1, Math.floor(1 / this.bw)), end = this.last;
    let hi = 80, lo = 20; for (let i = Math.max(a, len); i <= Math.min(z + 1, end); i++) { const v = this.rsiAt(i); if (v > hi) hi = v; if (v < lo) lo = v; } this.rTop = Math.min(100, hi > 80 ? hi + 3 : 80); this.rLow = Math.max(0, lo < 20 ? lo - 3 : 20);
    for (let i = Math.max(a, len); i <= Math.min(z + 1, end); i += step) {      // ซูมออกมากๆ หลายแท่งอยู่พิกเซลเดียวกัน เก็บทั้งค่าสูงสุดและต่ำสุด จะได้ไม่พลาดจุดสุดขั้ว
      if (step < 2) { V.push([this.X(i), this.R(this.rsiAt(i))]); continue; } let u = -1, d = 101; for (let j = i; j < i + step && j <= end; j++) { const v = this.rsiAt(j); if (v > u) u = v; if (v < d) d = v; } if (u >= 0) V.push([this.X(i), this.R(u)], [this.X(i), this.R(d)]);
    }
    const lines = foot - ph < 62 ? [70, 30] : [70, 50, 30], line = () => { c.beginPath(); V.forEach(p => c.lineTo(p[0], p[1])); };
    c.save(); c.beginPath(); c.rect(0, ph + 1, pw, foot - ph - 1); c.clip(); c.lineWidth = 1;
    for (const v of lines) { const y = Math.round(this.R(v)) + 0.5; c.strokeStyle = v === 50 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.2)'; c.setLineDash(v === 50 ? [] : [4, 4]); c.beginPath(); c.moveTo(0, y); c.lineTo(pw, y); c.stroke(); } c.setLineDash([]);
    this.reveal(c, 'rsi', t, () => {
      c.lineJoin = 'round'; line(); c.strokeStyle = COL.rsi; c.lineWidth = 1.6; c.stroke();
      if (V.length > 1) for (const [v, rgb, y0, h] of [[top, '38,192,141', ph, this.R(top) - ph], [low, '242,64,79', this.R(low), foot - this.R(low)]]) {
        c.save(); c.beginPath(); c.rect(0, y0, pw, h); c.clip(); line(); c.lineTo(V[V.length - 1][0], this.R(v)); c.lineTo(V[0][0], this.R(v)); c.fillStyle = `rgba(${rgb},.38)`; c.fill(); line(); c.strokeStyle = `rgb(${rgb})`; c.lineWidth = 2; c.stroke(); c.restore();
      }
    });
    const v = this.rsiAt(end), x = this.X(end); if (!isNaN(v) && x < pw) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, this.R(v), 2.2, 0, TAU); c.fill(); } c.restore();
    c.font = `500 11.5px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = COL.axis; const at = isNaN(v) ? -99 : clamp(this.R(v), ph + 9, foot - 9); for (const q of lines) if (Math.abs(this.R(q) - at) > 15) c.fillText(q, pw + 7, this.R(q));
    if (!isNaN(v)) this.tag(c, null, COL.rsi, '#1d0f22', v.toFixed(1), at);
    this.spot(c, 6, ph + 4, this.pill(c, 6, ph + 13, `RSI ${len}`, { fg: COL.rsi, bg: 'rgba(7,9,10,.72)', align: 'left' }), 19, [['RSI', { live: end > this.end }]]);
  }
  // เผยจากซ้ายไปขวาตอนเพิ่งเปิดอินดิเคเตอร์
  reveal(c, id, t, fn) {
    c.save();
    if (this.wipe[id]) { const k = ease(clamp((t - this.wipe[id]) / 600, 0, 1)); c.beginPath(); c.rect(0, 0, this.pw * k, this.foot); c.clip(); }
    fn(); c.restore();
  }

  cutEnd(c) { c.beginPath(); c.rect(0, 0, Math.min(this.pw, this.X(this.end) + this.bw / 2), this.ph); c.clip(); }   // แถบสีจบเรียบที่แท่งล่าสุด

  under(c, a, z, t) {
    const S = this.series, N = this.ind;
    if (S.open) S.open(c, this);
    if (N.reach && S.reach) this.reveal(c, 'reach', t, () => S.reach(c, this));
    if (N.time && S.time) this.reveal(c, 'time', t, () => S.time(c, this));
    if (N.news && S.news) this.reveal(c, 'news', t, () => S.news(c, this));
    if (N.zones && S.zones) this.reveal(c, 'zones', t, () => {
      for (const q of S.zones(this.end)) {
        const x = this.X(q.i), y = this.Y(q.top), h = Math.max(2, this.Y(q.bot) - y); if (x > this.pw) continue;
        const col = q.s < 0 ? '242,64,79' : '38,192,141', f = q.tests ? 0.1 : 0.2;
        c.fillStyle = `rgba(${col},${f})`; c.fillRect(x, y, this.pw - x, h);
        c.fillStyle = `rgba(${col},.75)`; c.fillRect(x, q.s < 0 ? y + h - 1 : y, this.pw - x, 1); c.fillStyle = `rgba(${col},.3)`; c.fillRect(x, q.s < 0 ? y : y + h - 1, this.pw - x, 1);
      }
    });
    if (N.waves && S.waves) this.reveal(c, 'waves', t, () => {
      const w = S.waves, L = 15; this.cutEnd(c);
      for (const s of [1, -1]) {
        const e = s > 0 ? w.up : w.dn, rgb = s > 0 ? '242,52,70' : '46,190,130', th = Math.abs(this.Y(0) - this.Y(this.D ? S.atr[this.end] : 1)) * 2.4 / L;
        for (let j = L; j >= 0; j--) {
          const f = 1 - j / L; c.strokeStyle = `rgba(${rgb},${0.02 + 0.42 * f * f})`; c.lineWidth = j ? Math.max(1.2, th * 1.15) : 1.8;
          this.path(c, e, a, z, i => s * j / L * 2.4 * w.w[i]); c.stroke();
        }
      }
    });
    if (N.trend && S.trend) this.reveal(c, 'trend', t, () => {
      const T = S.trend; this.cutEnd(c);
      for (let i = a; i < z;) {                                 // แบ่งช่วงตามสีเทรนด์
        let j = i + 1; while (j < z && T.dir[j] === T.dir[i]) j++;
        const rgb = T.dir[i] < 0 ? '255,66,86' : '58,232,205';
        c.beginPath(); for (let k = i; k <= j; k++) c.lineTo(this.X(k), this.Y(T.base[k] + 1.8 * T.w[k])); for (let k = j; k >= i; k--) c.lineTo(this.X(k), this.Y(T.base[k] - 1.8 * T.w[k])); c.fillStyle = `rgba(${rgb},.07)`; c.fill(); c.lineJoin = 'round';
        for (const m of [0.5, 1, 1.5, 2, 2.6]) for (const s of [1, -1]) { c.strokeStyle = `rgba(${rgb},${0.34 - m * 0.1})`; c.lineWidth = 1; this.path(c, T.base, i, j, k => s * m * T.w[k]); c.stroke(); }
        c.strokeStyle = `rgba(${rgb},.22)`; c.lineWidth = 7; this.path(c, T.base, i, j); c.stroke();
        c.strokeStyle = `rgb(${rgb})`; c.lineWidth = 2; this.path(c, T.base, i, j); c.stroke();
        i = j;
      }
    });
    if (N.ribbon && S.ribbon) this.reveal(c, 'ribbon', t, () => {
      const R = S.ribbon, f = R[0], s = R[R.length - 1];
      c.beginPath(); for (let i = a; i <= z; i++) c.lineTo(this.X(i), this.Y(f[i])); for (let i = z; i >= a; i--) c.lineTo(this.X(i), this.Y(s[i]));
      c.fillStyle = 'rgba(244,234,210,.09)'; c.fill();
      for (let j = R.length - 1; j > 0; j--) { c.strokeStyle = `rgba(236,220,186,${0.62 - j * 0.055})`; c.lineWidth = 1; this.path(c, R[j], a, z); c.stroke(); }
      c.strokeStyle = 'rgba(255,246,226,.2)'; c.lineWidth = 6; this.path(c, f, a, z); c.stroke();
      c.strokeStyle = '#fff3dc'; c.lineWidth = 2; this.path(c, f, a, z); c.stroke();
    });
    if (N.profile && S.profile) this.reveal(c, 'profile', t, () => {
      const f = clamp(Math.floor(this.l), 0, this.end), g = clamp(Math.ceil(this.r), 0, this.end); if (g - f < 5) return;
      const V = S.profile(f, g), w = Math.min(150, this.pw * 0.24), h = Math.max(1, Math.abs(this.Y(V.lo) - this.Y(V.lo + V.st)) - 1);
      for (let r = 0; r < V.rows; r++) {
        const y = this.Y(V.lo + (r + 1) * V.st), b = V.buy[r] / V.max * w, s = V.sell[r] / V.max * w;
        c.fillStyle = 'rgba(38,192,141,.42)'; c.fillRect(this.pw - b, y, b, h); c.fillStyle = 'rgba(242,64,79,.42)'; c.fillRect(this.pw - b - s, y, s, h);
      }
      const y = Math.round(this.Y(V.poc)) + 0.5; c.strokeStyle = COL.ivory; c.globalAlpha = 0.8; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(0, y); c.lineTo(this.pw, y); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      this.spot(c, 8, y - 21.5, this.pill(c, 8, y - 12, 'POC ' + this.px(V.poc), { fg: COL.ivory, line: COL.ivory, align: 'left' }), 19, [['POC', { p: V.poc }]]);
    });
  }

  above(c, a, z, t) {
    const S = this.series, N = this.ind, D = this.D, small = this.bw < 2.4;
    const flag = (q, solid) => {
      if (q.i < a || q.i > z || q.i > this.end) return;
      const up = q.s > 0, x = this.X(q.i), y = up ? this.Y(D.l[q.i]) + 6 : this.Y(D.h[q.i]) - 6, word = [[up ? 'Buy' : 'Sell', { by: solid ? 'trend' : 'waves' }]];
      if (small) { this.spot(c, x - 4, up ? y : y - 6, 8, 6, word); c.fillStyle = up ? '#3ae8cd' : '#ff4256'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3.5, y + (up ? 6 : -6)); c.lineTo(x + 3.5, y + (up ? 6 : -6)); c.fill(); return; }
      const s = up ? 'Buy' : 'Sell'; c.font = `600 10.5px ${FONT}`; const w = c.measureText(s).width + 9, h = 16, ty = up ? y + 4 : y - 4 - h; this.spot(c, x - w / 2, ty, w, h, word);
      c.fillStyle = solid ? (up ? '#2fd9c0' : '#f0324a') : (up ? 'rgba(20,70,52,.92)' : 'rgba(86,16,26,.92)');
      rr(c, x - w / 2, ty, w, h, 3); c.fill(); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3.5, up ? y + 4.5 : y - 4.5); c.lineTo(x + 3.5, up ? y + 4.5 : y - 4.5); c.fill();
      c.fillStyle = solid && up ? '#04201b' : '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, ty + h / 2 + 0.5);
    };
    if (N.trend && S.trend) this.reveal(c, 'trend', t, () => S.trend.sig.forEach(q => flag(q, true)));
    if (N.waves && S.waves) this.reveal(c, 'waves', t, () => S.waves.sig.forEach(q => flag(q, false)));
    if (N.big && this.big.length) this.reveal(c, 'big', t, () => {
      const t0 = this.time(Math.max(0, Math.floor(this.l))), t1 = (this.now ? this.now.t : D.t[this.end]) + this.meta.step, max = this.pw < 560 ? 14 : 26;
      const vis = this.big.filter(b => b.t >= t0 && b.t < t1).sort((p, q) => q.q - p.q).slice(0, max);
      const top = vis.length ? vis[0].q : 1, C = vis.map(b => { const i = this.index(b.t); return { b, x: this.X(i + (b.t - D.t[i]) / this.meta.step - 0.5), y: this.Y(b.p), r: clamp(Math.sqrt(b.q / top) * (this.pw < 560 ? 21 : 30), 9, 32) }; });
      C.forEach((q, j) => { q.lab = q.r > 11 && !C.slice(0, j).some(p => p.lab && Math.abs(p.x - q.x) < 24 && Math.abs(p.y - q.y) < 14); });      // วงใหญ่ได้ตัวเลขก่อน ตัวเลขไม่ทับกัน
      for (const { b, x, y, r, lab } of C.reverse()) {
        const col = b.s > 0 ? '95,227,179' : '240,120,215', g = c.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, `rgba(${col},.34)`); g.addColorStop(1, `rgba(${col},.08)`);
        c.fillStyle = g; c.strokeStyle = `rgba(${col},.95)`; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); this.spot(c, x - r, y - r, r * 2, r * 2, [['deal', b]]);
        if (lab) { c.fillStyle = '#fff'; c.font = `600 ${r > 17 ? 12 : 10.5}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.q >= 1e6 ? (b.q / 1e6).toFixed(1) + 'M' : b.q >= 1e5 ? Math.round(b.q / 1000) + 'k' : b.q >= 1000 ? (b.q / 1000).toFixed(1) + 'k' : b.q, x, y + 0.5); }
      }
    });
  }
  slot(t) { return this.now && t >= this.now.t ? this.now.i : this.index(t); }
  index(t) { const T = this.D.t; let a = 0, b = this.end; while (a < b) { const m = (a + b + 1) >> 1; if (T[m] <= t) a = m; else b = m - 1; } return a; }

  /* ---------- ชั้นบน ---------- */
  paintOver(t) {
    const c = this.o, { dpr, W, H } = this;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); this.hits[1] = [];
    let more = false;
    for (const p of this.painters) if (p.paint(c, this, t)) more = true;
    if (this.kept.length && this.series.news) this.series.news(c, this, true);      // ป้ายข่าวอยู่บนสุด กล่องแผนจะได้ไม่บัง
    if (this.cross) this.drawCross(c);
    return more;
  }
  drawCross(c) {
    const { x, y } = this.cross, i = clamp(Math.round(this.I(x)), 0, this.end + 400), X = Math.round(this.X(i)) + 0.5, on = y <= this.ph, v = this.ph < this.foot ? this.rsiAt(i) : NaN;
    if (y > this.foot || x > this.pw) return;
    c.strokeStyle = 'rgba(244,234,210,.5)'; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X, 0); c.lineTo(X, this.foot); if (on) { c.moveTo(0, Math.round(y) + 0.5); c.lineTo(this.pw, Math.round(y) + 0.5); } c.stroke(); c.setLineDash([]);
    if (on) this.tag(c, this.P(y), COL.ivory, '#14110a');
    if (!isNaN(v)) { const q = this.R(v); c.fillStyle = COL.ivory; c.beginPath(); c.arc(X, q, 3, 0, TAU); c.fill(); this.tag(c, null, COL.ivory, '#14110a', v.toFixed(1), clamp(q, this.ph + 9, this.foot - 9)); }
    const s = this.stamp(this.time(i), true); c.font = `600 11.5px ${FONT}`; const w = c.measureText(s).width + 14, bx = clamp(X - w / 2, 0, this.pw - w);
    c.fillStyle = COL.ivory; rr(c, bx, this.foot + 4, w, 19, 3); c.fill(); c.fillStyle = '#14110a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, bx + w / 2, this.foot + 14);
  }
  // ป้ายแคปซูล: คืนความกว้าง
  pill(c, x, y, text, o) {
    o = o || {}; const f = o.size || 11.5, h = o.h || 19; c.font = `600 ${f}px ${FONT}`;
    const dot = o.dot ? 9 : 0, w = c.measureText(text).width + 14 + dot; let bx = o.align === 'left' ? x : o.align === 'right' ? x - w : x - w / 2;
    c.fillStyle = o.bg || 'rgba(7,9,10,.88)'; rr(c, bx, y - h / 2, w, h, h / 2); c.fill();
    if (o.line) { c.strokeStyle = o.line; c.lineWidth = 1.1; c.stroke(); }
    if (o.dot) { c.fillStyle = o.dot; c.beginPath(); c.arc(bx + 9.5, y, 2.3, 0, TAU); c.fill(); }
    c.fillStyle = o.fg || COL.ink; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(text, bx + 7 + dot, y + 0.5);
    return w;
  }

  /* ---------- ป้ายที่แตะได้ ---------- */
  spot(c, x, y, w, h, word) { if (word) this.hits[c === this.o ? 1 : 0].push({ x, y, w, h, word }); }      // word = [[คำ, ข้อมูลของชิ้นนี้], …] ดูความหมายใน panel.js
  // ป้ายที่ใกล้จุด p ที่สุดในระยะ pad · โดนหลายอันพร้อมกัน เอาชั้นที่อยู่บนกว่า แล้วเอาอันที่เล็กกว่า (วงเล็กที่ซ้อนอยู่ในวงใหญ่)
  // กระดิ่งบนแกนราคาที่อยู่ตรงจุด p เผื่อนิ้วบนล่างอีกหน่อย
  bell(p) { const far = q => Math.abs(q.y + q.h / 2 - p.y); return this.hits[0].filter(q => q.word[0][0] === 'ring' && p.x >= q.x && far(q) < q.h / 2 + 8).sort((a, b) => far(a) - far(b))[0] || null; }
  find(p, pad) {
    const bell = this.bell(p); if (bell) return bell;
    let best = null, bd = pad, bz = 0;
    [...this.hits, this.extra ? this.extra(p) : []].forEach((L, z) => { for (const q of L) {
      const d = Math.hypot(Math.max(q.x - p.x, 0, p.x - q.x - q.w), Math.max(q.y - p.y, 0, p.y - q.y - q.h));
      if (d < bd - 0.01 || d <= bd && (!best || z > bz || z === bz && q.w * q.h < best.w * best.h)) { best = q; bd = d; bz = z; }
    } });
    return best;
  }

  /* ---------- นิ้วและเมาส์ ---------- */
  bound() { this.l = clamp(this.l, -this.pw / this.bw * 0.6, this.end + this.pw / this.bw * 0.1); }
  zoom(x, f) {
    const i = this.I(x), bw = clamp(this.bw * f, 0.12, 48); this.bw = bw; this.l = i + 0.5 - x / bw; this.fit = null; this.tween = null; this.bound(); this.scale(false); this.redraw();
  }
  bind() {
    const el = this.over; this.ptr = new Map(); let hold = 0, moved = 0, axis = false, pinch = 0, lastT = 0;
    const at = e => { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.left) / this.u, y: (e.clientY - r.top) / this.u }; };
    const grab = () => { if (this.onGrab) this.onGrab(); };                // ผู้ใช้เริ่มขยับกราฟหรือเล็งแท่ง
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture(e.pointerId); const p = at(e); this.ptr.set(e.pointerId, p); this.vel = 0; this.tween = null; moved = 0; axis = p.x > this.pw && p.y < this.ph; lastT = performance.now();
      if (this.ptr.size === 2) { const [a, b] = [...this.ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); clearTimeout(hold); this.cross = null; }
      else if (e.pointerType !== 'mouse' && !axis) hold = setTimeout(() => { if (moved < 6 && this.ptr.size === 1) { this.cross = { x: p.x, y: p.y - 46 }; this.hold = true; grab(); this.hover(); this.kick(); } }, 330);
    });
    el.addEventListener('pointermove', e => {
      const p = at(e), q = this.ptr.get(e.pointerId);
      if (!q) { if (e.pointerType === 'mouse') { this.cross = p; this.hover(); el.style.cursor = p.x > this.pw && !this.bell(p) ? p.y < this.ph ? 'ns-resize' : 'default' : this.find(p, 4) ? 'pointer' : 'crosshair'; this.kick(); } return; }
      const dx = p.x - q.x, dy = p.y - q.y; moved += Math.abs(dx) + Math.abs(dy);
      if (this.ptr.size === 2) {
        grab(); this.ptr.set(e.pointerId, p); const [a, b] = [...this.ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = (a.x + b.x) / 2;
        this.l -= dx / 2 / this.bw; this.zoom(m, clamp(d / (pinch || d), 0.7, 1.4)); pinch = d; return;
      }
      if (this.hold) { this.cross = { x: p.x, y: p.y - 46 }; this.hover(); this.kick(); this.ptr.set(e.pointerId, p); return; }
      if (moved < 5) return;
      clearTimeout(hold); grab(); this.ptr.set(e.pointerId, p); this.fit = null;
      if (axis) {                                                          // ลากแกนราคา = ยืด/หด
        const c = (this.hi + this.lo) / 2, h = (this.hi - this.lo) / 2 * Math.exp(dy * 0.006); this.manual = [c - h, c + h];
      } else {
        const now = performance.now(), v = dx / this.bw; this.l -= v; this.vel = e.pointerType === 'mouse' ? 0 : clamp(v * 16 / Math.max(8, now - lastT), -12, 12); lastT = now;
        if (this.manual) { const s = dy / (this.y1 - this.y0) * (this.hi - this.lo); this.manual = [this.manual[0] + s, this.manual[1] + s]; }
        if (e.pointerType === 'mouse') this.cross = p;
      }
      this.bound(); this.scale(false); this.redraw();
    });
    const up = e => {
      clearTimeout(hold); const had = this.ptr.delete(e.pointerId);
      if (had && !this.hold && moved < 6 && (!axis || this.bell(at(e))) && e.type === 'pointerup' && this.onTap) this.onTap(at(e), e.pointerType === 'mouse' ? 4 : 14);      // นิ้วเผื่อระยะรอบป้าย ป้ายสูง 19 จึงแตะได้กว้างราว 47
      if (this.hold) { this.hold = false; this.cross = null; this.hover(); this.kick(); }
      if (performance.now() - lastT > 60) this.vel = 0; this.kick();
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !this.ptr.size) { this.cross = null; this.hover(); this.kick(); } });
    el.addEventListener('dblclick', () => this.auto());
    el.addEventListener('wheel', e => {
      e.preventDefault(); grab(); const p = at(e);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { this.l += e.deltaX / this.bw; this.fit = null; this.bound(); this.scale(false); this.redraw(); }
      else this.zoom(Math.min(p.x, this.pw), Math.exp(-clamp(e.deltaY, -120, 120) * 0.0016));
    }, { passive: false });
  }
  auto() { this.manual = null; if (this.home) this.frame(...this.home(), 450); else { this.scale(false); this.redraw(); } }
  hover() { if (this.onHover) this.onHover(this.cross ? clamp(Math.round(this.I(this.cross.x)), 0, this.last) : null); }
}

function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); } }

window.Chart = Chart; window.UI = { COL, FONT, TAU, clamp, ease, rr, MON };
})();
