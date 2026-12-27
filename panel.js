/* panel.js — เนื้อหาแผงรายละเอียดทุกหน้า: แผน, นับคลื่น, อินดิเคเตอร์, AI Lab, อ่านไฟล์ CSV และคุยกับ Claude
 * ทุกข้อความใส่ด้วย textContent (ผ่าน App.el) จึงไม่มีข้อมูลจากไฟล์หรือจาก Claude ถูกตีความเป็น HTML
 */
(function () {
'use strict';
const E = window.Engine, Live = window.Live, LAB = ['lab', 'fork', 'twin', 'heat', 'bt', 'quiz', 'lot', 'match', 'csv', 'keys', 'about'];
const el = (...a) => App.el(...a), tx = p => App.tx(p), h3 = t => el('h3', {}, t), P = (...t) => el('p', {}, ...t), sm = (...t) => el('p', { class: 'small dim' }, ...t);
const pct = (x, d) => (x * 100).toFixed(d || 0) + '%', sg = (x, d) => { const t = Math.abs(x).toFixed(d == null ? 2 : d); return (+t ? x < 0 ? '−' : '+' : '') + t; }, tone = v => !(Math.abs(v) >= 0.005) ? '' : v < 0 ? 'down' : 'up', num = n => Math.round(n).toLocaleString('en-US');
const btn = (t, f, main) => el('button', { class: 'btn' + (main ? ' main' : ''), onclick: f }, t);
const SVG = d => App.icon(`<svg viewBox="0 0 24 24">${d}</svg>`), YES = '<path d="m5 12.5 4.5 4.5L19 7.5"/>', NO = '<path d="M7 12h10"/>';
const badge = (t, s) => el('span', { class: 'badge ' + (s > 0 ? 'L' : s < 0 ? 'S' : '') }, t), side = s => s > 0 ? 'LONG' : 'SHORT';

/* ---------- ทีมเห็นอะไร: ข้อความพูดถึงชิ้นเดียวกับที่วาดบนกราฟ ---------- */
function team(A) {
  const r = A.r, k = A.pick, T = {}, up = s => s > 0 ? 'ขึ้น' : 'ลง', tag = s => { const L = r.swings.filter(x => x.s === s); return L.length ? L[L.length - 1].tag : ''; };
  const form = { LHLL: 'ยอดต่ำลง ก้นต่ำลง โครงสร้างเป็นขาลง', HHHL: 'ยอดสูงขึ้น ก้นยกขึ้น โครงสร้างเป็นขาขึ้น', HHLL: 'ยอดสูงขึ้นแต่ก้นต่ำลง กรอบกำลังกว้างออก', LHHL: 'ยอดต่ำลงแต่ก้นยกขึ้น ราคากำลังบีบตัว' }[tag(1) + tag(-1)] || 'สวิงยังน้อยเกินจะสรุปโครงสร้าง';
  const b = r.trend.last; T.swing = form + (b ? ` ล่าสุดปิดทะลุ ${tx(b.p)} ทาง${up(b.s)} (${b.kind})` : '');
  if (k.bsl || k.ssl) T.liq = 'stop loss น่าจะกองอยู่' + [k.bsl && `เหนือ ${tx(k.bsl.p)} (BSL)`, k.ssl && `ใต้ ${tx(k.ssl.p)} (SSL)`].filter(Boolean).join(' และ');
  const zone = (n, z) => z && `${n} ${tx(z.bot)}–${tx(z.top)} ${z.tests ? `ถูกแตะแล้ว ${z.tests} ครั้ง` : 'ยังไม่ถูกแตะ'}`, gap = z => z && `FVG ขา${up(z.s)} ${tx(z.bot)}–${tx(z.top)} ${z.fresh ? 'ยังไม่ถูกเติม' : 'ถูกเติมไปบางส่วน'}`;
  const Z = [zone('Supply', k.sup), zone('Demand', k.dem)].filter(Boolean).join(' · '), Q = [gap(k.gd), gap(k.gu)].filter(Boolean).join(' · '); if (Z) T.zone = Z; if (Q) T.gap = Q;
  const L = r.leg; if (L) T.fibo = `ขา${up(L.dir)} ${tx(L.a.p)} ถึง ${tx(L.b.p)} ตอนนี้ย่อกลับมา ${pct(L.now)} ช่วงรอเข้าคือ 50–78.6% (${[L.at(0.5), L.at(0.786)].sort((a, b) => a - b).map(tx).join('–')})`;
  if (A.time) T.time = clock(A.time);
  if (r.line) T.trend = `เส้นขา${up(r.line.dir)}ผ่าน ${r.line.hit} จุด ตอนนี้เส้นอยู่ที่ ${tx(r.line.at(r.end))}`;
  if (r.rsi) T.rsi = `${r.rsi.v.toFixed(1)} ${mood(r.rsi.v)}` + r.rsi.big.map(b => ` · กราฟ ${App.tfName(b.sec, 1)} ${b.v.toFixed(0)}`).join('') + (hint(A) ? ' · ' + hint(A) : '');
  const p = A.plan, g = r.gone; T.plan = p ? (p.now ? `RSI ปิดที่ ${p.rsi.toFixed(1)} แรง${p.s > 0 ? 'ซื้อ' : 'ขาย'}สุดขั้ว จึง${p.s > 0 ? 'ซื้อ' : 'ขาย'}ตามที่ ${tx(p.entry)} เป้าคือ 2 และ 3 เท่าของความเสี่ยง` : `รอ ${side(p.s)} ที่ ${tx(p.entry)} กลาง${p.kind === 'gap' ? ' FVG' : p.s > 0 ? ' Demand' : ' Supply'} เป้าไกลคือ ${p.tpk === '3R' ? '3 เท่าของความเสี่ยง' : p.tpk + ' ' + tx(p.tp2)}`)
    : g ? `แผน ${side(g.p.s)} ที่ ${tx(g.p.entry)} ${{ ran: g.p.now ? 'ราคาวิ่งเลยไปแล้ว ไม่ไล่' : 'วิ่งไปถึงเป้าแล้ว', hit: 'ถูกแตะไปแล้ว', sl: 'โดน SL ไปแล้ว' }[g.how]} ในแท่งที่ยังไม่ปิด รอแท่งนี้ปิดก่อน` : 'ยังไม่มีแผนที่ผ่านเกณฑ์ รอก่อนดีกว่า';
  return T;
}
const mood = v => v >= E.RSI.top ? 'แรงซื้อสุดขั้ว' : v > 60 ? 'แรงซื้อนำ' : v >= 40 ? 'แรงซื้อกับแรงขายพอๆ กัน' : v > E.RSI.low ? 'แรงขายนำ' : 'แรงขายสุดขั้ว';
function hint(A) {                                             // อีกนิดเดียวจะเกิดแผนตามแรง: ต้องปิดแท่งที่ราคาไหน (บอกเฉพาะเมื่อห่างไม่เกิน 3 ATR)
  const r = A.r, q = r.rsi; if (!q || q.v >= E.RSI.top || q.v <= E.RSI.low) return ''; const near = p => Math.abs(p - r.c) <= 3 * r.atr, bar = A.mid ? 'แท่งนี้' : 'แท่งหน้า';
  return near(q.up) ? `ถ้า${bar}ปิดเหนือ ${tx(q.up)} RSI จะถึง ${E.RSI.top}` : near(q.down) ? `ถ้า${bar}ปิดใต้ ${tx(q.down)} RSI จะลงถึง ${E.RSI.low}` : '';
}
// วัน สัปดาห์ เดือน ปี: ชื่อช่วงก่อนหน้า และชื่อแถวในตาราง
const UNIT = { D: ['วัน', 'เมื่อวาน'], W: ['สัปดาห์', 'สัปดาห์ก่อน'], M: ['เดือน', 'เดือนก่อน'], Y: ['ปี', 'ปีก่อน'] }, WDAY = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์'];
const prevName = q => q.u !== 'D' ? UNIT[q.u][1] : q.cur.p - q.pre.p === 86400 ? 'เมื่อวาน' : 'วัน' + WDAY[new Date(q.pre.p * 1000).getUTCDay()];      // วันจันทร์ของทองเทียบกับวันศุกร์
function clock(X) {                                            // ประโยคเดียวของตัวละครไทม์ไลน์
  if (!X.span.length) return 'แบ่งช่วงเวลาไว้บนกราฟ แต่ข้อมูลย้อนหลังไม่ครบพอจะบอกแนวของช่วงก่อนหน้า';
  const pos = q => q.c > q.hi.p ? 'เหนือกรอบ' : q.c < q.lo.p ? 'ต่ำกว่ากรอบ' : 'ในกรอบ'; return X.span.map(q => `${prevName(q)} ${tx(q.lo.p)}–${tx(q.hi.p)}`).join(' · ') + ' ตอนนี้อยู่' + X.span.map(q => pos(q) + (q.u === 'D' ? prevName(q) : UNIT[q.u][1])).join(' และ');
}
function holds(X) {                                            // เส้นของวันก่อน/สัปดาห์ก่อนเชื่อได้แค่ไหน จากแท่งจริงที่ปิดแล้ว
  const L = X.ny ? [] : X.span.map(q => ({ w: { D: 'วัน', W: 'สัปดาห์' }[q.u], on: q.u === 'D' && App.sym().rest ? 'ทำการ' : '', h: (q.u === 'D' || q.u === 'W') && App.held(q.u) })).filter(x => x.h && x.h.n >= 30); if (!L.length) return '';
  const odd = L.flatMap(({ w, h }) => [[1, h.up], [-1, h.dn]].filter(([, [n, k]]) => n && Math.abs(k / n - 0.5) > 2.73 * Math.sqrt(0.25 / n)).map(([s, [n, k]]) => (s > 0 ? 'ผ่านสูง' : 'หลุดต่ำ') + w + 'ก่อนแล้ว' + (k / n > 0.5 ? 'ไปต่อ' : s > 0 ? 'ปิดกลับลงมา' : 'ปิดกลับขึ้นมา') + 'บ่อยกว่าโยนเหรียญ'));      // 2.73 = 95% เมื่อดูพร้อมกัน 8 ตัวเลข
  const of = ([n, k]) => n < 30 ? `${k} ครั้ง` : pct(k / n);
  return [P(odd.length ? odd.join(' และ') + ' นอกนั้นไปต่อหรือกลับพอๆ กัน' : 'ราคาผ่านเส้นพวกนี้แล้วไปต่อหรือกลับ พอๆ กับโยนเหรียญ ใช้เป็นจุดสังเกต ไม่ใช่สัญญาณเข้า'),
    ...L.map(({ w, on, h }) => sm(`${num(h.n)} ${w}${on}ที่ผ่านมา ผ่านสูง${w}ก่อน ${num(h.up[0])} ครั้ง ปิด${w}เหนือเส้น ${of(h.up)} · หลุดต่ำ${w}ก่อน ${num(h.dn[0])} ครั้ง ปิด${w}ใต้เส้น ${of(h.dn)}`))];
}
function calendar(A) {                                         // ตารางแนวของวัน/สัปดาห์ในหน้าแผน
  const X = A.time, S = App.S, D = App.sym().dec; if (!X) return ''; const now = X.span.length ? X.span[0].c : A.r.c, st = (q, s) => [s > 0 ? 'ยังไม่ผ่าน' : 'ยังไม่หลุด', s > 0 ? 'ผ่านขึ้นไปแล้วกลับลงมา' : 'หลุดลงไปแล้วกลับขึ้นมา', s > 0 ? 'ราคาอยู่เหนือแนวนี้' : 'ราคาอยู่ใต้แนวนี้'][q.st];
  const row = (n, k, p, t) => el('tr', {}, el('td', {}, n, ' ', el('span', { class: 'dim small' }, k), t ? el('small', { class: 'dim' }, t) : ''), el('td', {}, tx(p)), el('td', { class: 'dim small' }, sg(p - now, D)));
  const K = { D: ['PDH', 'PDL'], W: ['PWH', 'PWL'], M: ['PMH', 'PML'], Y: ['PYH', 'PYL'] }, rows = X.span.flatMap(q => [row('สูง' + prevName(q), K[q.u][0], q.hi.p, st(q.hi, 1)), row('ต่ำ' + prevName(q), K[q.u][1], q.lo.p, st(q.lo, -1)), q.open ? row(`เปิด${UNIT[q.u][0]}นี้`, '', q.open.p) : '']);
  const T = App.above().filter(x => x.dir != null).map(x => `กราฟ${x.tf === 86400 ? 'วัน' : 'สัปดาห์'} ${x.dir > 0 ? 'ขาขึ้น' : x.dir < 0 ? 'ขาลง' : 'ไม่ชัด'}`), u = S.tf < 86400 ? 'วันและสัปดาห์' : S.tf < 604800 ? 'สัปดาห์และเดือน' : 'เดือนและปี';
  const opt = (v, t) => el('button', { 'aria-pressed': S.cut === v, onclick: () => { if (S.cut === v) return; S.cut = v; App.save(); App.ai({ quick: true, stay: true }); } }, t), pick = S.tf < 86400 && S.sym !== 'csv';
  return el('section', {}, h3('แนวของ' + u), T.length ? P('ทิศใหญ่จากแท่งที่ปิดแล้ว: ' + T.join(' · ')) : '', rows.length ? el('table', { class: 'cal' }, rows) : P('ข้อมูลย้อนหลังตรงนี้ไม่ครบช่วงก่อนหน้า จึงยังไม่มีแนวให้ดู'), X.span.some(q => q.u === 'D' && q.cur.p - q.pre.p > 86400) ? sm(`เทียบกับ${prevName(X.span[0])} เพราะ${S.sym === 'csv' ? 'หลังจากนั้นไม่มีราคา' : 'ตลาดทองหลักปิดหลังจากนั้น'}`) : '', holds(X),
    pick ? [el('div', { class: 'seg', role: 'group', 'aria-label': 'เวลาตัดวัน', style: 'margin-top:8px' }, opt('utc', 'ตัดวัน 07:00'), opt('ny', 'ตัดวันตามนิวยอร์ก')), sm(X.ny ? 'วันใหม่เริ่มตอนตลาดนิวยอร์กปิด (04:00 หรือ 05:00 น. ไทย แล้วแต่ฤดู) ตรงกับโบรก MT4 MT5 ที่เซิร์ฟเวอร์เป็น GMT+2/+3' + (S.sym === 'xau' ? ' และไม่นับราคาช่วงที่ตลาดทองหลักปิด' : '') : 'วันใหม่เริ่ม 07:00 น. ไทย เหมือนแท่งวันของ Binance ถ้าแท่งวันใน MT4 MT5 ของคุณเริ่ม 04:00 หรือ 05:00 น. ไทย ให้เลือกตามนิวยอร์ก')] : '');
}
function crew(A) {
  const L = el('ul', { class: 'team' }); for (const k of ['swing', 'time', 'liq', 'zone', 'fibo', 'gap', 'trend', 'rsi', 'plan']) if (A.text[k]) L.append(el('li', {}, el('button', { id: 'say-' + k, class: A.ready || A.said.has(k) ? '' : 'wait', 'aria-pressed': App.show.focus === k, onclick: () => { const s = App.show; if (s.busy) s.finish(); s.focus = s.focus === k ? null : k; s.ch.kick(); for (const b of L.querySelectorAll('button')) b.setAttribute('aria-pressed', b.id === 'say-' + s.focus); } }, App.face(k, 32), el('span', {}, el('b', {}, App.TEAM[k].name), el('br'), A.text[k]))));
  return L;
}
const said = k => { const b = document.getElementById('say-' + k); if (b) b.classList.remove('wait'); };
const fate = () => { const f = document.getElementById('fate'), t = App.track(); if (f) { f.textContent = t ? App.FATE[t.st](t) : ''; f.hidden = !t; } };

/* ---------- สถิติ ---------- */
const spread = () => App.S.spread[App.S.sym] || 0, net = (T, key) => E.stats(T.map(x => ({ r: x[key] - spread() / x.risk })), 'r'), hit1 = T => T.filter(x => x.t1 >= 0).length / (T.length || 1);
/* ผลสอบของแผนแต่ละชนิด แยกตามขนาดแท่ง: [ไม้, ถึง TP1 ก่อน SL, R เฉลี่ยก่อนหักสเปรด, ค่าคลาดเคลื่อน, ATR ÷ ระยะ SL เฉลี่ย, BTC [ไม้, ถึง TP1], ทอง [ไม้, ถึง TP1]]
 * เลือกกฎจากราคาปี 2012–2023 แล้วสอบกับช่วงที่ไม่เคยใช้: BTC ETH PAXG ม.ค. 2024 – พ.ย. 2026 และ XAUUSDT ธ.ค. 2025 – ธ.ค. 2026 ทีละไม้ ลำดับ SL กับ TP ตัดสินด้วยแท่ง 5 นาที
 * แท่ง 1 นาทีสอบกับ BTC ETH ม.ค.–ก.พ. และ มิ.ย.–ก.ค. 2023 · ค่าคลาดเคลื่อนจัดกลุ่มรายสัปดาห์ เพราะไม้ในสัปดาห์เดียวกันมักชนะหรือแพ้พร้อมกัน · แก้กฎใน engine.js แล้วต้องสอบใหม่ */
const ODDS = {
  rsi: { 60: [3192, 0.3449, 0.0358, 0.0236, 0.5, [1543, 0.324]], 300: [9731, 0.3396, 0.0245, 0.0165, 0.5, [2836, 0.3417], [3929, 0.3375]], 900: [3122, 0.3565, 0.0736, 0.0286, 0.5, [952, 0.3761], [1163, 0.3431]], 3600: [915, 0.3902, 0.1788, 0.0571, 0.5, [274, 0.3759], [356, 0.3904]], 14400: [289, 0.4256, 0.2768, 0.1088, 0.5, [74, 0.4595], [131, 0.3817]], 86400: [50, 0.5, 0.6271, 0.221, 0.5] },
  wait: { 60: [4894, 0.3045, -0.0845, 0.023, 0.878, [2198, 0.3121]], 300: [13599, 0.3299, -0.0071, 0.0127, 0.932, [3982, 0.3282], [5907, 0.324]], 900: [3871, 0.3601, 0.082, 0.0227, 0.97, [1150, 0.3609], [1581, 0.3751]], 3600: [964, 0.3392, 0.0186, 0.047, 0.974, [292, 0.3733], [377, 0.3369]], 14400: [228, 0.3289, -0.0132, 0.1042, 0.934, [77, 0.3636], [81, 0.284]], 86400: [50, 0.36, 0.08, 0.2047, 1.025] }
};
const KIND = { rsi: 'ตามแรง RSI', wait: 'รอย่อหรือเด้ง' }, kindOf = p => p.now ? 'rsi' : 'wait', weak = p => !p.now && p.score < E.MIN_SCORE, exam = k => App.S.sym !== 'csv' && ODDS[k][App.S.tf];
// โอกาสของแผนชนิด k ณ ตอนนี้ หักสเปรดตามระยะ SL จริงของแผน p (ไม่มีแผนใช้ระยะเฉลี่ยของแผนชนิดนั้น) · กราฟที่ไม่ได้สอบไว้นับจากราคาชุดที่เปิดอยู่
function odds(k, p, atr) {
  const o = exam(k); if (o) return { n: o[0], hit: o[1], avg: o[2] - spread() * (p ? 1 / p.risk : o[4] / atr), se: o[3], own: o[App.S.sym === 'btc' ? 5 : 6] };
  const st = App.study(), T = st.T.filter(x => x.now === (k === 'rsi')), s = net(T, 'r1'); return { n: s.n, hit: hit1(T), avg: s.avg, se: s.se };
}
const chance = p => weak(p) ? 'ยังไม่ถึงเกณฑ์' : exam(kindOf(p)) ? `โอกาสถึง TP1 ${pct(exam(kindOf(p))[1])}` : '';
const tiny = s => s.to <= s.from, SHORT = 'ราคาย้อนหลังของแท่งขนาดนี้ยังสั้นเกินจะทดสอบ';
const span = s => { const d = Math.round((s.to - s.from) / 86400); return d > 730 ? `${(d / 365.25).toFixed(1)} ปี` : `${d} วัน`; };
// 1.96 = เกณฑ์ 95% ของแผนเดียว · 2.81 = เกณฑ์ 95% เมื่อสอบพร้อมกัน 10 แบบ (2 ชนิด × 5 กรอบเวลา) ผ่านแค่เกณฑ์แรกจึงยังพูดไม่ได้ว่าชัด
const fair = s => { const z = s.avg / s.se; return s.n < 30 ? 'ไม้น้อยเกินจะสรุป' : z < -1.96 ? 'ทำตามทุกไม้แล้วขาดทุน' : z > 2.81 && s.n >= 100 ? 'ทำตามทุกไม้แล้วได้กำไรชัดเจนในช่วงที่สอบ' : z > 1.96 ? 'ทำตามทุกไม้แล้วได้กำไรในช่วงที่สอบ แต่ยังไม่ชัดว่าไม่ใช่โชค' : 'ยังแยกไม่ออกจากการเดาสุ่ม'; };
// 2.91 = เกณฑ์ 95% เมื่อลองพร้อมกัน 14 แบบ (2 สินทรัพย์ × 7 กรอบเวลา)
const verdict = s => s.n < 30 ? 'ไม้น้อยเกินจะสรุป' : s.avg + 1.96 * s.se < 0 ? 'ทำตามทุกไม้แล้วขาดทุน' : s.avg - 2.91 * s.se > 0 ? 'ทำตามทุกไม้แล้วกำไรในช่วงที่ทดสอบ' : s.avg - 1.96 * s.se > 0 ? 'ดูบวก แต่ลองมา 14 แบบ อาจบวกเพราะบังเอิญ' : 'แยกไม่ออกจากการเดาสุ่ม';
const spreadBox = (id, extra) => el('label', { class: 'spread' }, 'สเปรดของคุณ', el('input', { id, type: 'number', inputmode: 'decimal', step: 'any', min: 0, value: spread(), onchange: e => { App.S.spread[App.S.sym] = Math.max(0, +e.target.value || 0); App.save(); App.view(); } }), extra || '');
function yearBtn() {
  const d = App.DB[App.S.sym]; if (App.S.sym === 'csv' || App.S.tf < 300 || App.S.tf >= 86400 || d.first !== d.base.D.t[0] || App.base().src === 'spot' || (d.year || {})[App.S.tf]) return '';
  const b = btn(`ทดสอบทั้งปี (โหลดเพิ่ม ${d.all ? '0' : App.S.sym === 'xau' ? '3.6' : '4.1'} MB)`, async () => { b.disabled = true; try { await App.year(t => b.textContent = t); App.view(); } catch (e) { b.disabled = false; b.textContent = 'โหลดไม่สำเร็จ ลองอีกครั้ง'; } }); return b;
}

/* ---------- แผน ---------- */
const go2 = '<path d="m9 5 7 7-7 7"/>', wideRow = 'grid-template-columns:minmax(0,1fr) auto';
function liveBox(p) {                                          // เฉพาะตอนดูราคาสด
  const S = App.S, d = App.off();
  return el('div', { class: 'list' }, el('button', { role: 'switch', 'aria-checked': S.bell, style: wideRow, onclick: () => { App.bell(!S.bell); App.view(); } }, el('span', {}, el('b', {}, 'เตือนด้วยเสียง'), el('small', {}, `เมื่อ${p ? 'ถึงจุดเข้า TP SL หรือ' : ''}มีแผนใหม่ ต้องเปิดหน้านี้ค้างไว้`)), el('span', { class: 'sw' })),
    el('button', { style: wideRow, onclick: () => App.open('match') }, el('span', {}, el('b', {}, 'ปรับราคาให้ตรงโบรก'), el('small', {}, d ? `ปรับอยู่ ${sg(d, App.sym().dec)} จากราคา Binance` : 'ตอนนี้เป็นราคา Binance อาจต่างจาก MT4 MT5 ของคุณ')), el('span', { class: 'dim ar' }, SVG(go2))));
}
function plan() {
  const A = App.A; if (!A || A.kind !== 'ai') return [el('section', {}, P('ให้ทีม AI ไล่ดูสวิง เส้นวันและสัปดาห์ สภาพคล่อง โซน FVG Fibonacci และ RSI แล้วสรุปเป็นแผนเข้า ณ เวลาที่เปิดอยู่'), btn('AI วิเคราะห์ตรงนี้', () => App.ai(), 1))];
  if (!A.ready) return [el('section', {}, crew(A))];
  const p = A.plan, r = A.r, T = r.trend.dir, O = p ? (p.s > 0 ? r.short : r.long) : null, flip = q => btn(`ดูฝั่ง ${side(q.s)} (${q.now ? 'ตามแรง' : q.score + '/8 ข้อ'})`, () => App.ai({ quick: true, swap: true, side: q.s, stay: true }));
  const live = App.S.live, go = A.next ? '' : live ? btn('วิเคราะห์ใหม่จากราคาล่าสุด', () => App.ai(), 1) : btn('เล่นต่อ ดูว่าเกิดอะไรขึ้น', () => App.play(), 1), out = [];
  if (A.next) out.push(el('section', {}, el('div', { class: 'head', style: 'margin-bottom:10px' }, badge(side(A.next.s), A.next.s), el('div', {}, el('b', {}, `มีแผนใหม่ เข้า ${tx(A.next.entry)}`), el('small', { class: 'dim' }, `${KIND[kindOf(A.next)]} จากแท่งที่เพิ่งปิด`))), btn('ให้ทีม AI วิเคราะห์ใหม่', () => App.ai(), 1)));
  if (p) {
    const R = (v, s) => (v - p.entry) * p.s, line = (n, v, c) => el('tr', {}, el('td', { class: c }, n), el('td', {}, tx(v)), el('td', { class: 'dim' }, v === p.entry ? '' : sg(R(v), App.sym().dec)), el('td', { class: c }, v === p.entry ? '' : sg(R(v) / p.risk, 1) + 'R'));
    const eat = spread() / p.risk, near = Math.abs(p.tp1 - p.tp2) < 0.06 * Math.abs(p.tp2 - p.entry);
    out.push(el('section', {}, el('div', { class: 'head' }, badge(side(p.s), p.s), el('div', {}, el('b', {}, p.now ? `${p.s > 0 ? 'ซื้อ' : 'ขาย'}ตามแรงที่ ${tx(p.entry)}` : `${p.s > 0 ? 'รอซื้อ' : 'รอขาย'}ที่ ${tx(p.entry)}`), el('small', { class: 'dim' }, `${p.now ? `RSI ปิดที่ ${p.rsi.toFixed(1)}` : `ผ่าน ${p.score} จาก 8 ข้อ${weak(p) ? ` ยังไม่ถึงเกณฑ์ ${E.MIN_SCORE} ข้อ` : ''}`} · ${T === p.s ? 'ไปทางเดียวกับเทรนด์' : T ? 'สวนเทรนด์' : 'เทรนด์ไม่ชัด'}`))),
      el('p', { id: 'fate', role: 'status', style: 'margin:10px 0 0;font-weight:600;color:var(--ivory)', hidden: true }),
      el('div', { class: 'rr', role: 'img', 'aria-label': `เสี่ยง 1 ส่วน เป้า ${p.rr.toFixed(1)} ส่วน` }, el('i', { style: 'flex:1' }), el('i', { style: `flex:${p.rr.toFixed(2)}` }, near ? '' : el('u', { style: `left:${(200 / p.rr).toFixed(1)}%` }))),
      el('table', { class: 'lad' }, near ? '' : line('TP2', p.tp2, 'up'), near ? line('TP', p.tp2, 'up') : line('TP1', p.tp1, 'up'), line('เข้า', p.entry), line('SL', p.sl, 'down')), p.now ? sm(`เข้าที่ราคาปิดของแท่ง ถ้าราคา${p.s > 0 ? 'เกิน' : 'ต่ำกว่า'} ${tx(App.chase(p))} ไปแล้วไม่ต้องไล่`) : '',
      el('div', { style: 'margin:8px 0 12px' }, spreadBox('spread', el('span', { class: eat > 0.2 ? 'down' : '' }, `กิน ${pct(eat)} ของระยะ SL`)), eat >= 0.5 ? el('p', { class: 'down', style: 'margin:6px 0 0' }, eat >= 1 ? 'สเปรดกว้างกว่าระยะ SL แผนนี้ใช้จริงไม่ได้' : 'สเปรดกินเกินครึ่งของระยะ SL แผนนี้ไม่คุ้มใช้จริง') : ''), el('div', { class: 'row' }, go, O ? flip(O) : '')));
  } else if (!A.next) {
    out.push(el('section', {}, el('div', { class: 'head', style: 'margin-bottom:10px' }, badge('รอ'), el('div', {}, el('b', {}, 'ยังไม่มีจุดเข้าที่ผ่านเกณฑ์'), el('small', { class: 'dim' }, r.gone ? A.text.plan : `รอย่อหรือเด้งต้องผ่าน ${E.MIN_SCORE} จาก 8 ข้อ ตามแรงต้องปิดแท่งที่ RSI ${E.RSI.top} ขึ้นไปหรือ ${E.RSI.low} ลงมา`))), hint(A) ? P(hint(A) + ' แล้วจะมีแผนตามแรง') : '', el('div', { class: 'row' }, go, r.long ? flip(r.long) : '', r.short ? flip(r.short) : '')));
  }
  if (live) out.push(liveBox(p));
  out.push(record(A));
  if (sample) out.push(claudeBox(A));
  out.push(el('section', {}, h3('ทีมเห็นอะไรบ้าง'), sm('แตะชื่อเพื่อเน้นเฉพาะส่วนนั้นบนกราฟ'), crew(A)), calendar(A));
  if (p && p.now) out.push(el('section', {}, h3('ทำไมตามแรง'), P(`แท่งล่าสุดปิดที่ RSI ${p.rsi.toFixed(1)} ${p.s > 0 ? `ถึงเกณฑ์ ${E.RSI.top}` : `ลงถึงเกณฑ์ ${E.RSI.low}`} แรง${p.s > 0 ? 'ซื้อ' : 'ขาย'}ระดับนี้ที่ผ่านมาไปต่อบ่อยกว่าปกติ แผนชนิดนี้ดู RSI ข้อเดียว ไม่ใช้ 8 ข้อของแผนรอย่อ`), App.S.ind.rsi ? '' : btn('เปิด RSI ใต้กราฟ', () => App.toggle('rsi', true).then(() => App.view()))));
  else if (p) out.push(el('section', {}, h3('เงื่อนไข 8 ข้อของแผนนี้'), el('ul', { class: 'why' }, Object.keys(E.REASONS).map(k => { const y = p.why.includes(k); return el('li', { class: y ? 'yes' : 'no' }, SVG(y ? YES : NO), el('span', {}, E.REASONS[k])); }))));
  out.push(el('section', {}, el('details', {}, el('summary', {}, 'คำย่อบนกราฟ'), sm('แตะป้ายไหนบนกราฟก็ได้ จะมีคำอธิบายของป้ายนั้นขึ้นมา'), glossary()), sm('ใช้ฝึกอ่านกราฟ ไม่ใช่คำแนะนำให้ซื้อหรือขาย')));
  setTimeout(fate); return out;
}

// แผนแต่ละชนิดเคยได้ผลแค่ไหนบนแท่งขนาดนี้ ชนิดของแผนที่เปิดอยู่เป็นตัวสว่าง
function record(A) {
  const S = App.S, p = A.plan, me = p && kindOf(p), L = ['rsi', 'wait'].map(k => ({ k, on: k === me, o: odds(k, k === me ? p : null, A.r.atr) })), was = exam('rsi'), few = o => o.n < 30, one = me && L.find(x => x.on).o, name = App.sym().name;
  const row = (n, a, b, on, c) => el('tr', { class: on ? 'on' : me ? 'dim' : '' }, el('td', {}, n), el('td', {}, a), el('td', { class: c || '' }, b)), best = L.every(x => x.o.avg < 0) && S.tf < 900 && S.sym !== 'csv';
  const say = !p ? '' : weak(p) ? `แผนที่เปิดอยู่ผ่านแค่ ${p.score} ข้อ ไม่ถึงเกณฑ์ สถิตินี้จึงไม่ครอบคลุม` : `แผนที่เปิดอยู่: ${fair(one)}` + (few(one) ? '' : ` ค่าเฉลี่ยคลาดเคลื่อนได้ ±${(1.96 * one.se).toFixed(2)}R`) + (one.own ? ` เฉพาะ${name} ${pct(one.own[1])} จาก ${num(one.own[0])} ไม้` : '');
  return el('section', {}, h3('แผนแบบนี้เคยได้ผลแค่ไหน'), el('table', { class: 'odds' }, el('tr', {}, ['', 'ถึง TP1 ก่อน SL', 'เฉลี่ยต่อไม้'].map(t => el('th', {}, t))), L.map(({ k, on, o }) => few(o) ? row(KIND[k], o.n ? `${Math.round(o.hit * o.n)} จาก ${o.n} ไม้` : 'ยังไม่มีไม้', '–', on) : row(KIND[k], pct(o.hit, 1), sg(o.avg) + 'R', on, tone(o.avg))), row('เสมอตัว', '33.3%', '0')),
    say ? P(el('b', { style: 'font-weight:600' }, say)) : '', best ? P(`แท่ง ${App.tfName(S.tf, 1)} ยังไม่มีแผนไหนชนะสเปรด ที่ได้ผลชัดคือแผนตามแรงบนแท่ง 1 ชั่วโมง`) : '',
    sm(was ? `สอบกับราคาจริงของ BTC และ ETH${S.tf === 60 ? ' ปี 2023' : ' กับทอง ปี 2024–2026'} ที่ไม่ได้ใช้ตอนเลือกกฎ ตามแรง ${num(L[0].o.n)} ไม้ รอย่อ ${num(L[1].o.n)} ไม้ ค่าเฉลี่ยหักสเปรดของคุณแล้ว` : tiny(App.study()) ? SHORT : `นับจากราคา ${span(App.study())} ที่เปิดอยู่ หักสเปรดของคุณแล้ว${L.some(x => few(x.o)) ? ' ไม้ยังน้อยเกินจะสรุป' : ''}`),
    el('div', { class: 'row' }, best ? btn('ไปกราฟ 1 ชั่วโมง', () => App.pick(S.sym, 3600)) : '', btn('ดูสถิติเต็ม', () => App.open('bt'))));
}

/* ---------- ให้ Claude อ่านกราฟ (ปุ่มเดียวในหน้านี้ที่เรียก AI จริง กดหนึ่งครั้ง = หนึ่งคำขอ ใช้โควตาของผู้กด) ---------- */
let sample = null, talk = null;
async function findClaude() {
  try { sample = window.claude && window.claude.use ? await window.claude.use('sample') : null; } catch (e) { sample = null; }
  if (sample && App.S.view === 'plan') App.view();
}
function brief(A) {
  const { G, S } = App, D = G.D, r = A.r, m = App.sym(), rows = [], pl = p => p ? `${side(p.s)} entry ${tx(p.entry)} SL ${tx(p.sl)} TP1 ${tx(p.tp1)} TP2 ${tx(p.tp2)} (R:R 1:${p.rr.toFixed(1)}, ${p.now ? `ตามแรง RSI ${p.rsi.toFixed(1)} เข้าที่ราคาปิด` : `รอที่โซน ผ่าน ${p.score}/8 ข้อ${weak(p) ? ' ไม่ถึงเกณฑ์ ' + E.MIN_SCORE : ''}: ${p.why.map(k => E.REASONS[k]).join(', ') || 'ไม่มี'}`})` : 'ไม่มี', stat = k => { const o = odds(k, A.plan && kindOf(A.plan) === k ? A.plan : null, r.atr); return `${KIND[k]} ถึง TP1 (2R) ก่อน SL ${pct(o.hit, 1)} จาก ${o.n} ไม้ เฉลี่ย ${sg(o.avg)}R ต่อไม้ (${fair(o)})`; };
  for (let i = Math.max(0, A.end - 59); i <= A.end; i++) rows.push([App.barAt(D.t[i]), tx(D.o[i]), tx(D.h[i]), tx(D.l[i]), tx(D.c[i]), Math.round(D.v[i])].join(' '));
  return `คุณกำลังช่วยคนไทยที่หัดเทรดอ่านกราฟ ${m.name} (${m.code}) แท่ง ${App.tfName(S.tf, 1)} ณ ${App.when(A.t)} น.
ตอบเป็นภาษาไทยแบบคุยกัน เป็นข้อความธรรมดา ห้ามใช้ markdown ไม่เกิน 130 คำ แบ่ง 3 ย่อหน้าสั้น: ราคากำลังทำอะไรอยู่ / แผนที่ระบบเสนอมีจุดแข็งและจุดอ่อนอะไร / อะไรจะทำให้มุมมองนี้ผิด และควรรอดูอะไรต่อ
ใช้เฉพาะตัวเลขในข้อมูลนี้ ไม่รู้ข่าวหรือเหตุการณ์ให้บอกว่าไม่รู้ อย่ารับประกันผลหรือชวนให้เข้าไม้ ถ้าเห็นต่างจากระบบให้พูดตรงๆ
เริ่มคำตอบด้วยจุดราคาที่คุณจะพูดถึง 1 ถึง 3 จุด บรรทัดละจุด ในรูปแบบนี้เท่านั้น: MARK ราคา | ป้ายสั้นไม่เกิน 18 ตัวอักษร (หน้าเว็บจะขีดเส้นบนกราฟให้ แล้วซ่อนบรรทัดเหล่านี้) จากนั้นเว้นหนึ่งบรรทัดแล้วเขียนคำตอบ โดยไม่ต้องพูดถึงการขีดเส้น

สิ่งที่ระบบตรวจเจอ (มาจากกติกาคงที่ อาจผิดได้):
${Object.keys(A.text).map(k => '- ' + App.TEAM[k].name + ': ' + A.text[k]).join('\n')}
ระบบเลือก: ${r.plan ? side(r.plan.s) : 'รอ ยังไม่มีแผนที่ผ่านเกณฑ์'}
แผน LONG: ${pl(r.long)}
แผน SHORT: ${pl(r.short)}
สถิติของแผนแต่ละชนิดหลังหักสเปรด ${spread()} (เสมอตัวที่ 33.3%): ${stat('rsi')} / ${stat('wait')}
ATR ${tx(r.atr)} ราคาปิดล่าสุด ${tx(r.c)}${App.above().filter(x => x.dir != null).map(x => ` เทรนด์กราฟ${x.tf === 86400 ? 'วัน' : 'สัปดาห์'}: ${x.dir > 0 ? 'ขึ้น' : x.dir < 0 ? 'ลง' : 'ไม่ชัด'}`).join('')}

แท่งราคา 60 แท่งล่าสุด (เวลา open high low close volume):
${rows.join('\n')}`;
}
const clean = s => s.replace(/\*\*|__|`/g, '').replace(/^#+\s*/gm, '');
function pin(A, p, label) {                                    // ขีดเส้นราคาที่ Claude พูดถึง
  if (App.A !== A || !(Math.abs(p / A.r.c - 1) < Math.min(0.6, Math.max(0.08, 8 * A.r.atr / A.r.c)))) return; App.chart.keep.push(p); App.chart.scale(false); App.chart.redraw(); App.show.add(window.Build.mark(p, label.trim().slice(0, 24), A.end, App.V));
}
function read(t, s, k, end) {                                  // แยกบรรทัด MARK ออกจากคำตอบ (k.n = ทำไปแล้วกี่บรรทัดในคำตอบนี้)
  const L = s.split('\n'), out = []; let n = 0;
  L.forEach((l, i) => {
    const last = i === L.length - 1 && !end, m = /^[\s*>#-]*MARK\s*:?\s*([\d,.]+)\s*\|\s*(.+)$/i.exec(l);
    if (m) { if (!last && ++n > k.n) { k.n = n; if (t.n < 3) { t.n++; pin(t.A, +m[1].replace(/,/g, ''), m[2]); } } } else if (!(last && /^[\s*>#-]*M(A(R(K.*)?)?)?$/i.test(l))) out.push(l);
  });
  return clean(out.join('\n')).trim();
}
async function ask(A, q) {
  if (!talk || talk.A !== A) talk = { A, msgs: [], box: el('div', { 'aria-live': 'polite' }), n: 0 };
  const t = talk, k = { n: 0 }, out = el('p', { class: 'talk' }, 'กำลังคิด…');
  if (q) { t.msgs.push({ role: 'user', content: q }); t.box.append(el('p', { class: 'talk me' }, q)); } else t.msgs = [{ role: 'user', content: brief(A) }];
  t.box.append(out); t.ctl = new AbortController(); App.view();
  try {                                                        // คำถามแรกจำคำตอบไว้ 5 นาที กดซ้ำที่กราฟเดิมจึงไม่เสียโควตาเพิ่ม
    const a = await sample(t.msgs, { signal: t.ctl.signal, cache: !q, onText: ({ text }) => { const s = read(t, text, k); if (s) out.textContent = s; } });
    out.textContent = read(t, a.text, k, true) || 'ไม่มีคำตอบกลับมา ลองอีกครั้ง'; t.msgs.push({ role: 'assistant', content: a.text || '-' });
  } catch (e) {
    const c = e && e.code; if (e && e.text) { out.textContent = read(t, e.text, k, true); t.msgs.push({ role: 'assistant', content: e.text }); } else { out.remove(); if (q) t.msgs.pop(); }
    if (c === 'not_granted') { sample = null; App.toast('ไม่ได้อนุญาตให้หน้านี้ใช้ Claude'); } else if (!t.ctl.signal.aborted) t.box.append(el('p', { class: 'talk err' }, c === 'rate_limited' ? 'ใช้ถี่เกินไปหรือโควตา Claude เต็ม พักสักครู่แล้วลองใหม่' : 'เรียก Claude ไม่สำเร็จ ลองอีกครั้ง'));
  }
  t.ctl = null; App.view();
}
function claudeBox(A) {
  const t = talk && talk.A === A ? talk : null, busy = t && t.ctl;
  const form = el('form', { class: 'row', onsubmit: e => { e.preventDefault(); const i = e.target.elements.ask, q = i.value.trim(); if (q) { i.value = ''; ask(A, q); } } }, el('input', { id: 'ask', name: 'ask', type: 'text', autocomplete: 'off', enterkeyhint: 'send', placeholder: 'ถามต่อเรื่องกราฟนี้', 'aria-label': 'ถามต่อเรื่องกราฟนี้', style: 'flex:1 1 180px' }), el('button', { class: 'btn', style: 'flex:none' }, 'ถาม'));
  return el('section', {}, h3('ให้ Claude อ่านกราฟนี้'), t ? t.box : P('ส่วนที่วาดบนกราฟมาจากกติกาคงที่ ส่วนนี้ Claude จะอ่านตัวเลขทั้งหมดแล้ววิจารณ์แผนให้ฟัง'), busy ? btn('หยุด', () => t.ctl.abort()) : t && t.msgs.length > 1 ? form : btn('ให้ Claude อ่าน', () => ask(A), 1), sm('ปุ่มนี้ใช้โควตา Claude ของคุณครั้งละหนึ่งคำขอ ปุ่มอื่นทั้งหมดคำนวณในเครื่อง ไม่ใช้เครดิต'));
}

/* ---------- นับคลื่น ---------- */
function wave() {
  const A = App.A; if (!A || A.kind !== 'wave') return [el('section', {}, P('หาชุดคลื่น 1-2-3-4-5 และ A-B-C ที่ผ่านกฎ Elliott ครบ และสัดส่วนใกล้ Fibonacci ที่สุด'), btn('นับคลื่นตรงนี้', () => App.wave(), 1))];
  const w = A.w; if (!w) return [el('section', {}, el('div', { class: 'head' }, App.face('wave', 40), el('div', {}, el('b', {}, 'นับไม่ลงตัว'), el('small', { class: 'dim' }, 'ช่วงนี้ไม่มีชุดคลื่นที่ผ่านกฎครบ ลองกรอบเวลาอื่น'))))];
  const Z = z => [...z].sort((a, b) => a - b).map(tx).join('–'), nm = i => i <= 5 ? String(i) : 'ABC'[i - 6], rule = (ok, t) => el('li', { class: ok ? 'yes' : 'no' }, SVG(ok ? YES : NO), el('span', {}, t, ok ? '' : ' (ยังไม่ถึงขั้นที่ตัดสินได้)'));
  return [
    el('section', {}, el('div', { class: 'head' }, badge('คลื่น ' + w.now), el('div', {}, el('b', {}, `ชุดคลื่นขา${w.dir > 0 ? 'ขึ้น' : 'ลง'} กำลังเดินคลื่น ${w.now}`), el('small', { class: 'dim' }, `สัดส่วนตรงกับ Fibonacci ${pct(w.fit)}`))),
      el('table', { style: 'margin-top:8px' }, el('tr', {}, el('td', {}, w.done ? `เป้าคลื่น ${w.now} (ถึงแล้ว)` : `เป้าคลื่น ${w.now}`), el('td', {}, Z(w.zone))), w.then ? el('tr', {}, el('td', {}, `เป้าคลื่น ${w.now === '4' ? '5' : 'C'} ถัดไป`), el('td', {}, Z(w.then))) : '', el('tr', {}, el('td', { class: 'down' }, w.off ? 'นับผิดแล้ว ราคาผ่าน' : 'การนับนี้ผิดถ้าราคาผ่าน'), el('td', { class: 'down' }, tx(w.bad)))),
      w.off ? P('ราคาไปแตะจุดที่ทำให้การนับชุดนี้ใช้ไม่ได้แล้ว นับใหม่จากราคาล่าสุดได้เลย') : '', el('div', { class: 'row', style: 'margin-top:12px' }, w.off || w.done && App.G.end > A.end ? btn('นับใหม่ตรงนี้', () => App.wave(), 1) : App.S.live ? '' : btn('เล่นต่อ ดูว่านับถูกไหม', () => App.play(), 1))),
    el('section', {}, h3('กฎที่ใช้ตัดชุดที่ผิดทิ้ง'), el('ul', { class: 'why' }, rule(1, 'คลื่น 2 ไม่ย่อเกินจุดเริ่มคลื่น 1'), rule(w.n >= 5, 'คลื่น 3 ไม่ใช่คลื่นที่สั้นที่สุด'), rule(w.n >= 4, 'คลื่น 4 ไม่ทับยอดคลื่น 1'))),
    el('section', {}, h3('จุดของแต่ละคลื่น'), el('table', {}, w.pts.map((p, i) => el('tr', {}, el('td', {}, i ? 'จบคลื่น ' + nm(i) : 'จุดเริ่ม'), el('td', { class: 'dim' }, App.barAt(App.G.D.t[p.i])), el('td', {}, tx(p.p), p.live ? ' ยังไม่จบ' : ''))))),
    el('section', {}, h3('อย่าเชื่อชุดเดียว'), P(w.alt ? `กราฟเดียวกันนี้ยังนับได้อีกแบบ คือขา${w.alt.dir > 0 ? 'ขึ้น' : 'ลง'} คลื่น ${w.alt.now} (ตรง ${pct(w.alt.fit)})` : 'ช่วงนี้เจอชุดที่ผ่านกฎเพียงชุดเดียว', ' การนับคลื่นเป็นการตีความ ใช้จุดที่ "นับผิด" เป็นตัวบอกว่าเมื่อไรควรเลิกเชื่อ'))
  ];
}

/* ---------- อินดิเคเตอร์ ---------- */
const IND = [
  ['rsi', 'RSI', 'แรงซื้อเทียบแรงขาย 0 ถึง 100 อยู่ใต้กราฟ เขียวคือ 75 ขึ้นไป แดงคือ 25 ลงมา AI ใช้สองค่านี้ตามแรง'],
  ['time', 'เส้นวันและสัปดาห์', 'เส้นแบ่งวันกับสัปดาห์ และราคาสูงสุดต่ำสุดของเมื่อวานกับสัปดาห์ก่อน (กราฟวันใช้สัปดาห์กับเดือน)'],
  ['ribbon', 'ริบบิ้น EMA', 'ค่าเฉลี่ย 10 เส้น แผ่ออกคือแรงไปทางเดียว บีบเข้าคือพักตัว'], ['trend', 'เส้นเทรนด์หลัก', 'เปลี่ยนสีตามทิศ มีป้าย Buy Sell ตอนย่อแล้วกลับตัว'],
  ['waves', 'คลื่นขอบ', 'ขอบบนล่างที่ราคามักยืดไปสุดแล้วกลับ มีป้าย Buy Sell'], ['zones', 'โซนแรงซื้อขาย', 'แถบแดงคือแรงขาย แถบเขียวคือแรงซื้อ ที่ยังไม่ถูกทำลาย'],
  ['profile', 'โปรไฟล์วอลุ่ม', 'ราคาไหนซื้อขายกันหนาแน่นสุดในช่วงที่เห็น'], ['big', 'ไม้ใหญ่', '']
];
function rsiNow() {                                            // ค่าของแท่งที่ปิดแล้ว และค่าที่กำลังขยับของแท่งที่ยังไม่ปิด
  const { G, chart } = App, v = G.K.rsi.v[G.end], q = chart.now; if (isNaN(v)) return ''; const live = q && q.i > G.end ? E.rsiNext(G.K.rsi, G.end, q.c - G.D.c[G.end]) : NaN;
  return isNaN(live) ? `แท่งล่าสุดปิดที่ ${v.toFixed(1)}` : `ตอนนี้ ${live.toFixed(1)} แท่งที่ปิดล่าสุด ${v.toFixed(1)}`;
}
function ind() {
  const S = App.S, m = App.sym(), L = el('div', { class: 'list' });
  for (const [k, n, d] of IND) {
    if (k === 'big' && S.sym === 'csv') continue;
    const t = d || deals();
    const sig = S.ind[k] && (k === 'trend' || k === 'waves') ? App.series(k).sig : null, q = sig && E.hitRate(App.G.K, sig, App.G.end);
    L.append(el('button', { role: 'switch', 'aria-checked': !!S.ind[k], onclick: () => App.toggle(k), style: 'grid-template-columns:minmax(0,1fr) auto' }, el('span', {}, el('b', {}, n), el('small', {}, t), q && q.n ? el('small', { style: 'display:block;color:var(--ivory)' }, `ป้ายถูกทาง ${pct(q.p)} จาก ${num(q.n)} ครั้ง (โยนเหรียญได้ 50%)`) : k === 'rsi' && S.ind.rsi && rsiNow() ? el('small', { style: 'display:block;color:var(--ivory)' }, rsiNow()) : ''), el('span', { class: 'sw' })));
  }
  const n = Object.keys(S.ind).length;
  return [L, el('section', {}, el('div', { class: 'row' }, btn('เปิดทั้งหมด', async () => { for (const [k] of IND) if (!S.ind[k] && !(k === 'big' && S.sym === 'csv')) { await App.toggle(k, true); await new Promise(r => setTimeout(r, 260)); } }), n ? btn('ปิดทั้งหมด', () => { for (const k in S.ind) delete S.ind[k]; App.draw(); App.layout(); App.save(); App.view(); }) : ''))];
}

/* ---------- ความหมายของป้ายบนกราฟ ----------
 * คำ: ข้อมูลของชิ้นที่แตะ → [ชื่อเต็ม, ความหมาย, กติกาหรือข้อควรรู้, ค่าของชิ้นนี้] ถ้าเรียกโดยไม่มีข้อมูลจะได้ความหมายกลางๆ ไว้ใช้ในรายการ "คำย่อบนกราฟ"
 * ข้อความทุกอันต้องตรงกับกติกาใน engine.js กับ lab.js แก้กติกาแล้วต้องแก้ตรงนี้ด้วย
 */
// ราคาหลังแท่งสุดท้ายที่ AI ใช้ (รวมแท่งที่ยังไม่ปิด): บอกว่าแนวที่วาดไว้ถูกผ่านไปแล้วหรือยัง
const later = () => {
  const { A, G, chart: { now } } = App, D = G.D, r = { h: -Infinity, l: Infinity, up: -Infinity, dn: Infinity };
  for (let i = A.end + 1; i <= G.end; i++) { r.h = Math.max(r.h, D.h[i]); r.l = Math.min(r.l, D.l[i]); r.up = Math.max(r.up, D.c[i]); r.dn = Math.min(r.dn, D.c[i]); }
  if (now && now.i > A.end) { r.h = Math.max(r.h, now.h); r.l = Math.min(r.l, now.l); } return r;
};
const at = q => q ? tx(q.p) : '', band = z => `${tx(z.bot)}–${tx(z.top)}`, BAR = 'นับตอนปิดแท่งเท่านั้น ไส้เลยไปเฉยๆ ไม่นับ', GUESS = 'คาดจากรูปกราฟ ไม่ได้เห็นคำสั่งจริงของใคร', FIB = 'วัดจากขาล่าสุดที่ยาวพอ ตามเส้นประสีทอง';
const zoneNow = z => { const r = later(); return (z.s > 0 ? r.dn < z.bot : r.up > z.top) ? 'ราคาปิดทะลุไปแล้ว' : z.tests || (z.s > 0 ? r.l <= z.top : r.h >= z.bot) ? 'เคยถูกแตะแล้ว' : 'ยังไม่ถูกแตะ'; };
const gapNow = z => { const r = later(); return (z.s > 0 ? r.l <= z.bot : r.h >= z.top) ? 'ถูกเติมเต็มแล้ว' : !z.fresh || (z.s > 0 ? r.l < z.top : r.h > z.bot) ? 'ถูกเติมไปบางส่วน' : 'ยังไม่ถูกเติม'; };
const past = (q, t) => `จาก ${q.n} ช่วงในอดีตที่กราฟคล้ายตอนนี้ ${t}`, deals = () => `ออเดอร์จริงตั้งแต่ ${App.S.sym === 'btc' ? '50 BTC' : '150 ออนซ์'} วงเขียวซื้อ วงชมพูขาย${Live.can ? ' ช่วงสดเก็บตั้งแต่เปิดหน้านี้' : ''}`;
const flag = (s, q) => {                                        // ป้าย Buy Sell บอกความแม่นจริงของตัวมันเองด้วย
  const h = E.hitRate(App.G.K, App.series(q.by).sig, App.G.end), t = q.by === 'trend' ? s > 0 ? 'เทรนด์ขึ้น ราคาย่อแล้วปิดกลับขึ้นมาตามเทรนด์' : 'เทรนด์ลง ราคาเด้งแล้วปิดกลับลงมาตามเทรนด์' : s > 0 ? 'ไส้เทียนทะลุขอบล่าง แล้วปิดกลับเข้ามาเป็นแท่งเขียว' : 'ไส้เทียนทะลุขอบบน แล้วปิดกลับเข้ามาเป็นแท่งแดง';
  return [q.by === 'trend' ? 'ป้ายของเส้นเทรนด์หลัก' : 'ป้ายของคลื่นขอบ', t, h.n ? `ที่ผ่านมาป้ายแบบนี้ถูกทาง ${pct(h.p)} จาก ${num(h.n)} ครั้ง (โยนเหรียญได้ 50%)` : ''];
};
const WORD = {
  HH: q => ['Higher High', 'ยอดที่สูงกว่ายอดก่อนหน้า ถ้าก้นยกสูงขึ้นด้วย (HL) คือโครงสร้างขาขึ้น', '', at(q)],
  HL: q => ['Higher Low', 'ก้นที่สูงกว่าก้นก่อนหน้า ราคาย่อแล้วลงไปไม่ถึงก้นเดิม มาคู่กับ HH คือโครงสร้างขาขึ้น', '', at(q)],
  LH: q => ['Lower High', 'ยอดที่ต่ำกว่ายอดก่อนหน้า ราคาเด้งแล้วขึ้นไปไม่ถึงยอดเดิม มาคู่กับ LL คือโครงสร้างขาลง', '', at(q)],
  LL: q => ['Lower Low', 'ก้นที่ต่ำกว่าก้นก่อนหน้า ถ้ายอดต่ำลงด้วย (LH) คือโครงสร้างขาลง', '', at(q)],
  H: q => ['High', 'ยอดแรกของข้อมูลชุดนี้ ยังไม่มียอดก่อนหน้าให้เทียบ', '', at(q)],
  L: q => ['Low', 'ก้นแรกของข้อมูลชุดนี้ ยังไม่มีก้นก่อนหน้าให้เทียบ', '', at(q)],
  BOS: q => ['Break of Structure', !q ? 'แท่งปิดทะลุยอดหรือก้นล่าสุดไปทางเดิม ทิศเดิมยังเดินต่อ' : q.s > 0 ? 'แท่งปิดเหนือยอดล่าสุด ไปทางเดียวกับการทะลุครั้งก่อน ขาขึ้นยังเดินต่อ' : 'แท่งปิดใต้ก้นล่าสุด ไปทางเดียวกับการทะลุครั้งก่อน ขาลงยังเดินต่อ', BAR, q && `ทะลุ${q.s > 0 ? 'ขึ้น' : 'ลง'}ที่ ${tx(q.p)}`],
  CHoCH: q => ['Change of Character', !q ? 'แท่งปิดทะลุยอดหรือก้นล่าสุดสวนทิศเดิม สัญญาณแรกว่าอาจกลับทิศ แต่ยังไม่ยืนยัน' : q.s > 0 ? 'แท่งปิดเหนือยอดล่าสุด สวนกับขาลงก่อนหน้า สัญญาณแรกว่าอาจกลับเป็นขาขึ้น แต่ยังไม่ยืนยัน' : 'แท่งปิดใต้ก้นล่าสุด สวนกับขาขึ้นก่อนหน้า สัญญาณแรกว่าอาจกลับเป็นขาลง แต่ยังไม่ยืนยัน', BAR, q && `ทะลุ${q.s > 0 ? 'ขึ้น' : 'ลง'}ที่ ${tx(q.p)}`],
  BSL: q => ['Buy-side Liquidity', 'แนวเหนือยอดเดิม มักมีคำสั่งซื้อกองรออยู่ เช่น stop loss ของคนที่ขายไว้ แผนฝั่งซื้อจึงใช้เป็นเป้า', GUESS, q && `${at(q)} ${later().h > q.p ? 'ราคาผ่านไปแล้ว' : 'ราคายังไม่ผ่าน'}`],
  SSL: q => ['Sell-side Liquidity', 'แนวใต้ก้นเดิม มักมีคำสั่งขายกองรออยู่ เช่น stop loss ของคนที่ซื้อไว้ แผนฝั่งขายจึงใช้เป็นเป้า', GUESS, q && `${at(q)} ${later().l < q.p ? 'ราคาหลุดไปแล้ว' : 'ราคายังไม่หลุด'}`],
  Supply: q => ['โซนแรงขาย', 'ราคาเคยพุ่งลงแรงจากตรงนี้ ถ้ากลับขึ้นมาอาจเจอแรงขายอีก แผนฝั่งขายใช้กลางโซนเป็นจุดรอเข้า', 'เลิกใช้เมื่อมีแท่งปิดเหนือโซน', q && `${band(q.z)} ${zoneNow(q.z)}`],
  Demand: q => ['โซนแรงซื้อ', 'ราคาเคยพุ่งขึ้นแรงจากตรงนี้ ถ้ากลับลงมาอาจเจอแรงซื้ออีก แผนฝั่งซื้อใช้กลางโซนเป็นจุดรอเข้า', 'เลิกใช้เมื่อมีแท่งปิดใต้โซน', q && `${band(q.z)} ${zoneNow(q.z)}`],
  FVG: q => ['Fair Value Gap', 'ช่องว่างจากแท่งที่พุ่งแรงจนราคาซื้อขายไม่ทัน ราคามักย้อนกลับมาแตะ แผนใช้กึ่งกลางช่องเป็นจุดรอเข้า', 'แถบที่เห็นคือส่วนที่ยังไม่ถูกเติม', q && `ขา${q.z.s > 0 ? 'ขึ้น' : 'ลง'} ${band(q.z)} ${gapNow(q.z)}`],
  Fibo: q => ['Fibonacci Retracement', { 0.5: 'ย่อกลับมาครึ่งทางของขาล่าสุด เป็นขอบตื้นสุดของช่วงที่คนนิยมรอเข้า', 0.618: 'ย่อกลับมา 61.8% ของขาล่าสุด แถบสีจากเส้นนี้ถึง 0.786 คือช่วงที่คนนิยมรอเข้า', 0.786: 'ย่อกลับมา 78.6% ของขาล่าสุด เป็นขอบลึกสุดของช่วงที่คนนิยมรอเข้า', 1: 'จุดเริ่มของขาล่าสุด ถ้าราคาผ่านไป ขานี้ใช้วัดไม่ได้แล้ว' }[q && q.f] || 'วัดว่าราคาย่อกลับมากี่ส่วนของขาล่าสุด 0.5 คือครึ่งทาง 1 คือกลับไปถึงจุดเริ่ม คนนิยมรอเข้าช่วง 0.618 ถึง 0.786', FIB, at(q)],
  cut: q => [q.u === 'D' ? 'เส้นแบ่งวัน' : 'เส้นแบ่งสัปดาห์', q.u === 'D' ? 'วันใหม่เริ่มตรงเส้นตั้งนี้ เส้นทึบคือวันจันทร์ซึ่งขึ้นสัปดาห์ใหม่' : 'สัปดาห์ใหม่เริ่มตรงเส้นตั้งนี้ นับจากวันจันทร์', '', `เริ่ม ${App.when(q.t)} น.${App.sym().tz === 7 ? ' เวลาไทย' : ''}`],
  LONG: q => ['ฝั่งซื้อ', 'แผนได้กำไรเมื่อราคาขึ้น' + (q ? '' : ' เลขท้ายเช่น 1:4 คือเสี่ยง 1 ส่วนเพื่อหวัง 4 ส่วน'), 'สัดส่วนนี้ไม่ได้บอกโอกาสชนะ', q && `เสี่ยง 1 ส่วน เป้าไกล ${q.rr.toFixed(1)} ส่วน`],
  SHORT: q => ['ฝั่งขาย', 'แผนได้กำไรเมื่อราคาลง', 'สัดส่วนนี้ไม่ได้บอกโอกาสชนะ', q && `เสี่ยง 1 ส่วน เป้าไกล ${q.rr.toFixed(1)} ส่วน`],
  Entry: q => q && q.plan && q.plan.now ? ['จุดเข้า', 'ราคาปิดของแท่งที่ RSI สุดขั้ว แผนตามแรงเข้าทันทีที่แท่งปิด', `ถ้าราคา${q.plan.s > 0 ? 'เกิน' : 'ต่ำกว่า'} ${tx(App.chase(q.plan))} ไปแล้วไม่ต้องไล่`, at(q)] : ['จุดเข้า', 'ราคาที่แผนรอเข้า ตั้งคำสั่งรอไว้ ไม่ไล่ราคา', `ราคาไม่มาถึงใน ${E.WAIT} แท่ง ถือว่ายกเลิก`, at(q)],
  SL: q => ['Stop Loss', 'จุดตัดขาดทุน ราคามาถึงตรงนี้คือแผนผิด ให้ออก จะเสียเท่าที่ตั้งใจเสี่ยงไว้ (1R)', q && q.plan && q.plan.now ? 'แผนตามแรงวางไว้ห่างจุดเข้า 2 ATR' : 'อยู่พ้นขอบโซนครึ่ง ATR ถ้ามีสวิงอยู่ติดกันจะหลบไปหลังสวิงนั้น', at(q)],
  TP1: q => ['Take Profit 1', 'เป้าแรก ได้กำไร 2 เท่าของที่เสี่ยง (2R)', '', at(q)],
  TP2: q => ['Take Profit 2', !q ? 'เป้าไกล วางไว้ที่ BSL หรือ SSL ฝั่งที่แผนหวังให้ราคาไป ถ้าไม่มีแนวที่เหมาะใช้ 3 เท่าของที่เสี่ยง' : q.k === '3R' ? 'เป้าไกล ได้กำไร 3 เท่าของที่เสี่ยง (3R)' + (q.now ? '' : ' ใช้เมื่อไม่มี BSL หรือ SSL ที่ระยะเหมาะ') : `เป้าไกล วางไว้ที่ ${q.k} ซึ่งคาดว่ามีคำสั่งกองรออยู่`, '', at(q)],
  TP: q => ['Take Profit', WORD.TP2(q)[1].replace('เป้าไกล', 'เป้ากำไร'), '', at(q)],
  R: () => ['หน่วยความเสี่ยง', 'ระยะจากจุดเข้าถึง SL คือ 1R ถ้าได้ 2R คือกำไรสองเท่าของที่เสี่ยง'],
  ATR: () => ['Average True Range', 'ระยะแกว่งเฉลี่ยต่อแท่ง'],
  RSI: q => ['Relative Strength Index', 'เทียบแรงซื้อกับแรงขายของ 14 แท่งล่าสุด เกิน 50 คือแรงซื้อนำ หลายตำราบอกว่าเกิน 70 หรือต่ำกว่า 30 ให้ระวังกลับตัว แต่ที่ทดสอบมา แรงระดับ 75 หรือ 25 ไปต่อบ่อยกว่าปกติ AI จึงใช้ตามแรง ไม่ได้ใช้สวน', 'AI ใช้ค่าตอนแท่งปิดเท่านั้น', q && !q.v && rsiNow(), q ? 'RSI 14' : ''],
  peak: q => ['RSI สุดขั้วครั้งล่าสุด', `แท่งนี้ปิดตอนแรง${q.s > 0 ? 'ซื้อ' : 'ขาย'}สุดขั้ว ถ้าเพิ่งเกิดใน ${E.RSI.back} แท่ง แผนรอย่อที่ไปทางเดียวกันได้เพิ่มหนึ่งข้อ`, `เกณฑ์คือ ${E.RSI.top} ขึ้นไปหรือ ${E.RSI.low} ลงมา`, `${q.v.toFixed(1)} เมื่อ ${App.barAt(q.t)}`, `RSI ${q.v.toFixed(0)}`],
  wait: q => ['ยังไม่มีแผน', q.gone ? 'ราคาในแท่งที่ยังไม่ปิดทำให้แผนล่าสุดใช้ไม่ได้แล้ว รอแท่งนี้ปิด แล้วค่อยวิเคราะห์ใหม่' : `แผนรอย่อหรือเด้งต้องผ่านอย่างน้อย ${E.MIN_SCORE} จาก 8 ข้อ แผนตามแรงต้องมีแท่งปิดที่ RSI ${E.RSI.top} ขึ้นไปหรือ ${E.RSI.low} ลงมา ตอนนี้ยังไม่มีทั้งสองแบบ`],
  goal: q => [q.done ? 'ราคามาถึงแล้ว' : 'เป็นค่าประมาณ', 'ช่วงราคาที่คลื่นนี้น่าจะจบ คิดจากความยาวของคลื่นก่อนหน้า', '', band(q.z)],
  bad: q => ['จุดที่ทำให้นับผิด', q.off ? 'ราคาผ่านเส้นนี้ไปแล้ว การนับคลื่นชุดนี้ใช้ไม่ได้ ให้นับใหม่จากราคาล่าสุด' : 'ถ้าราคาผ่านเส้นนี้ การนับคลื่นชุดนี้ใช้ไม่ได้ ให้เลิกเชื่อแล้วนับใหม่', '', at(q)],
  past: q => [!q.s ? 'ค่ากลางของอดีต' : q.s > 0 ? 'ขอบบนของอดีต' : 'ขอบล่างของอดีต', past(q, !q.s ? 'ครึ่งหนึ่งจบสูงกว่าจุดนี้ อีกครึ่งจบต่ำกว่า' : `ราว 80% จบ${q.s > 0 ? 'ต่ำกว่า' : 'สูงกว่า'}ระดับนี้`), `นับที่ ${q.len} แท่งถัดมา`, at(q)],
  way: q => { const L = q.like, k = Math.round((q.s > 0 ? L.up : q.s < 0 ? L.dn : L.flat) * L.n); return [q.s > 0 ? 'แตะด่านบนก่อน' : q.s < 0 ? 'แตะด่านล่างก่อน' : 'ยังอยู่ในกรอบ', !L.n ? 'แท่งย้อนหลังไม่พอจะนับว่าไปทางนี้บ่อยแค่ไหน' : past(L, q.s ? `ราคาไปถึงด่าน${q.s > 0 ? 'บนก่อนด่านล่าง' : 'ล่างก่อนด่านบน'} ${k} ครั้ง` : `ราคาไม่ไปถึงด่านไหนเลย ${k} ครั้ง`), L.n ? `ดูต่อไม่เกิน ${q.max} แท่ง` + (q.s ? '' : ' รวมครั้งที่แตะสองด่านในแท่งเดียวจนบอกลำดับไม่ได้') : '']; },
  race: q => ['โจทย์ฝึกทายทาง', 'ทายว่าราคาจะไปถึงเส้นบนหรือเส้นล่างก่อนกัน', '', at(q)],
  mark: q => ['เส้นจาก Claude', 'จุดราคาที่ Claude พูดถึงในคำตอบ ไม่ได้มาจากกติกาของแอป', '', at(q)],
  POC: q => ['Point of Control', 'ราคาที่ซื้อขายกันมากที่สุดในช่วงที่เห็นบนจอ โดยประมาณ เลื่อนหรือซูมแล้วค่านี้เปลี่ยนตาม', App.S.sym === 'csv' ? 'ไฟล์นี้ไม่บอกว่าใครไล่ซื้อหรือไล่ขาย แถบด้านขวาจึงแบ่งครึ่งเท่ากัน' : 'แถบเขียวด้านขวาคือแรงซื้อ แถบแดงคือแรงขาย ของแต่ละราคา', at(q)],
  Buy: q => flag(1, q), Sell: q => flag(-1, q),
  deal: q => ['ไม้ใหญ่ฝั่ง' + (q.s > 0 ? 'ซื้อ' : 'ขาย'), `มีคนไล่${q.s > 0 ? 'ซื้อ' : 'ขาย'}ก้อนใหญ่ที่ราคานี้ วงยิ่งใหญ่จำนวนยิ่งมาก`, 'รวมคำสั่งฝั่งเดียวกันที่ห่างกันไม่เกิน 1 วินาที', `${num(q.q)} ${App.sym().big} ที่ ${tx(q.p)} เวลา ${App.when(q.t)} น.`, 'ไม้ใหญ่'],
  ohlc: () => ['ราคาของแท่ง', 'O ราคาเปิด, H สูงสุด, L ต่ำสุด, C ราคาปิด ถ้าแท่งยังไม่ปิด C คือราคาล่าสุด ส่วนเปอร์เซ็นต์เทียบกับราคาปิดของแท่งก่อนหน้า', '', '', 'O H L C']
};
for (const [u, en, th] of [['D', 'Day', 'วัน'], ['W', 'Week', 'สัปดาห์'], ['M', 'Month', 'เดือน'], ['Y', 'Year', 'ปี']]) {
  WORD[`P${u}H`] = q => [`Previous ${en} High`, `ราคาสูงสุดของ${th}ก่อนหน้า ใช้ดูว่าราคาออกจากกรอบเดิมไหม ผ่านแล้วอาจไปต่อหรือกลับลงมาก็ได้`, '', q && `สูง${prevName(q.q)} ${tx(q.p)}`];
  WORD[`P${u}L`] = q => [`Previous ${en} Low`, `ราคาต่ำสุดของ${th}ก่อนหน้า ใช้ดูว่าราคาออกจากกรอบเดิมไหม หลุดแล้วอาจไปต่อหรือกลับขึ้นมาก็ได้`, '', q && `ต่ำ${prevName(q.q)} ${tx(q.p)}`];
  WORD['เปิด' + th] = q => [`ราคาเปิดของ${th}นี้`, `ราคาแรกของ${th}นี้ ราคาอยู่เหนือเส้นคือ${th}นี้บวก อยู่ใต้เส้นคือ${th}นี้ลบ`, '', at(q)];
}
['จุดเริ่มของคลื่น 1 ถ้าคลื่น 2 ย่อเลยจุดนี้ไป ถือว่านับผิด', 'ขาแรก ไปตามทิศหลักของชุดคลื่น', 'ย่อกลับของคลื่น 1 ตามกฎต้องไม่เลยจุดเริ่มของคลื่น 1', 'ขาหลัก มักแรงที่สุด ตามกฎต้องไม่ใช่คลื่นที่สั้นที่สุดในคลื่น 1 3 5', 'พักตัวก่อนขาสุดท้าย ตามกฎต้องไม่เข้าไปทับเขตของคลื่น 1', 'ขาสุดท้ายตามทิศหลัก จบแล้วมักพักตัวเป็นคลื่น A B C', 'ขาแรกของการพักตัว วิ่งสวนทิศหลักของคลื่น 1 ถึง 5', 'เด้งกลับระหว่างการพักตัว ก่อนไปต่อในคลื่น C', 'ขาสุดท้ายของการพักตัว มักยาวพอๆ กับคลื่น A หรือยาวกว่า']
  .forEach((t, i) => { WORD['คลื่น ' + '012345ABC'[i]] = q => ['Elliott Wave', t, q.live ? 'เครื่องหมาย ? คือคลื่นนี้ยังไม่จบ จุดยังเลื่อนได้' : i ? 'ป้ายอยู่ตรงจุดจบของคลื่น' : '', at(q)]; });
for (const [k, s, far] of [['บน', 1, 0], ['บน', 1, 1], ['ล่าง', -1, 0], ['ล่าง', -1, 1]]) WORD[(far ? 'เป้า' : 'ด่าน') + k] = q => [(s > 0 ? later().h >= q.p : later().l <= q.p) ? 'ราคาไปถึงแล้ว' : far ? `แนวถัดจากด่าน${k}` : s > 0 ? 'แนวแรกเหนือราคา' : 'แนวแรกใต้ราคา', far ? `ถ้าราคา${s > 0 ? 'ผ่าน' : 'หลุด'}ด่าน${k}ได้ แนวนี้คือที่ถัดไปที่ราคาอาจวิ่งไปหา` : `แนวแรกทาง${k}ที่ห่างราคาพอสมควร ถ้า${s > 0 ? 'ผ่านได้' : 'หลุด'} ที่ถัดไปคือเป้า${k}`, '', `${tx(q.p)} ${/ATR$/.test(q.tag) ? 'ไม่มีแนวให้ใช้ จึงวัดระยะ ' + q.tag.replace('+', '') : 'มาจาก ' + q.tag}`];
for (const [k, n, d] of IND) WORD['ind-' + k] = () => ['อินดิเคเตอร์', d || deals(), '', '', n];
// เนื้อหาป๊อปอัปของป้ายที่แตะ ป้ายเดียวอาจมีหลายคำ เช่น "PDH PWH"
const words = L => L.filter(([k]) => WORD[k]).map(([k, q]) => { const [n, t, r, v, a] = WORD[k](q); return el('div', {}, el('b', {}, a || q && q.a || k), ' ', el('span', { class: 'dim' }, n), v ? el('p', { class: 'val' }, v) : '', el('p', {}, t), r && L.length < 2 ? sm(r) : ''); });
const glossary = () => {                                        // รายการคำย่อที่เจอบนกราฟของกรอบเวลานี้
  const t = App.S.tf, U = t < 86400 ? 'DW' : t < 604800 ? 'WM' : 'MY';
  return el('dl', {}, ['HH', 'HL', 'LH', 'LL', 'BOS', 'CHoCH', 'BSL', 'SSL', 'Supply', 'Demand', 'FVG', 'Fibo', ...[...U].flatMap(u => [`P${u}H`, `P${u}L`]), 'LONG', 'SHORT', 'Entry', 'SL', 'TP1', 'TP2', 'R', 'ATR', 'RSI', ...(App.S.ind.profile ? ['POC'] : [])].map(k => { const [n, x] = WORD[k](); return [el('dt', {}, k), el('dd', {}, el('span', { class: 'ink' }, n), ' ', x)]; }));
};

/* ---------- AI Lab ---------- */
const MENU = [
  ['fork', 'สามฉากทัศน์', 'ขึ้น ลง หรือแกว่ง พร้อมความถี่จริงจากอดีต', '<path d="M4 12h4c5 0 5-7 11-7M8 12h11M8 12c5 0 5 7 11 7M16.500 2.500 19 5l-2.500 2.500M16.500 16.500 19 19l-2.500 2.500"/>'],
  ['twin', 'เทียบอดีต', 'หาช่วงที่หน้าตาเหมือนตอนนี้ แล้วดูว่าต่อจากนั้นไปทางไหน', '<path d="m3 9 4-4 4 5 4-6 6 4M3 19l4-4 4 5 4-6 6 4"/>'],
  ['heat', 'ลอง SL/TP 36 แบบ', 'ตั้งแบบไหนถึงเหลือกำไรหลังหักสเปรด', '<path d="M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16"/>'],
  ['bt', 'สถิติย้อนหลัง', 'ถ้าทำตามแผน AI ทุกไม้ จะได้หรือเสีย', '<path d="M3 20h18M4 15l4-5 4 3 4-7 5 3"/>'],
  ['quiz', 'ฝึกทายทาง', 'ทายแข่งกับ AI บนกราฟจริงที่สุ่มมา', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/><path d="M12 12h.01"/>'],
  ['lot', 'คำนวณล็อต', 'เสี่ยงกี่เปอร์เซ็นต์ ควรออกกี่ล็อต', '<path d="M5 3h14v18H5zM8.500 7h7M8.500 12h.01M12 12h.01M15.500 12h.01M8.500 16.500h.01M12 16.500h3.500"/>'],
  ['match', 'ปรับราคาให้ตรงโบรก', 'พิมพ์ราคาที่เห็นใน MT4 MT5 แล้วทั้งกราฟขยับตาม', '<path d="M4 8h13M13.500 4.500 17 8l-3.500 3.500M20 16H7M10.500 12.500 7 16l3.500 3.500"/>'],
  ['csv', 'เปิดกราฟของคุณ', 'ไฟล์ CSV จาก MT4 MT5 หรือ TradingView', '<path d="M13 3H6v18h12V8zM13 3v5h5M12 17.500v-6M9.500 14 12 11.500l2.500 2.500"/>'],
  ['keys', 'คีย์ลัดและเมาส์', 'ใช้บนคอมให้เร็วขึ้น', '<path d="M3 6.500h18v11H3zM6.500 10h.01M10 10h.01M14 10h.01M17.500 10h.01M8 14h8"/>'],
  ['about', 'ที่มาและข้อจำกัด', 'ราคามาจากไหน AI ใช้กติกาอะไร', '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500h.01"/>']
].map(a => { a[3] = a[3].replace(/(\d)\.(\d)00/g, '$1.$2'); return a; });
const fine = () => matchMedia('(hover:hover) and (pointer:fine)').matches, has = { match: () => Live.can && App.S.sym !== 'csv', keys: fine };
const lab = () => [el('div', { class: 'list' }, MENU.filter(m => !has[m[0]] || has[m[0]]()).map(([k, n, d, i]) => el('button', { onclick: () => { App.open(k); if (k === 'fork' || k === 'twin') App[k]({ stay: true }); if (k === 'quiz') quizNext(); } }, el('span', { class: 'ico' }, SVG(i)), el('span', {}, el('b', {}, n), el('small', {}, d)), el('span', { class: 'dim' }, SVG('<path d="m9 5 7 7-7 7"/>'), ''))))];

let home = 0;                                                  // เวลาเดิมก่อนกระโดดไปดูอดีต (Infinity = ราคาสด)
const back = () => home ? btn(home === Infinity ? 'กลับไปราคาสด' : 'กลับไป ' + App.when(home), async () => { const t = home; home = 0; if (t === Infinity) await App.goLive(); else App.goto(t, { ms: 300 }); App.twin({ stay: true }); }) : '';
function fork() {
  const A = App.A; if (!A || A.kind !== 'fork') return [el('section', {}, P('กางสามทางที่ราคาอาจไป พร้อมนับว่าในอดีตเกิดขึ้นบ่อยแค่ไหน'), btn('กางฉากทัศน์ตรงนี้', () => App.fork({ stay: true }), 1))];
  const f = A.f, bar = (n, v, b, c) => el('div', { class: 'bar' }, el('span', {}, n), el('div', {}, el('i', { style: `width:${pct(v, 1)};background:${c}` }), f.base.n < 30 ? '' : el('u', { style: `left:${pct(b, 1)}` })), el('span', {}, f.like.n < 20 ? `${Math.round(v * f.like.n)} ครั้ง` : pct(v)));
  const far = Math.max(Math.abs(f.like.up - f.base.up), Math.abs(f.like.dn - f.base.dn), Math.abs(f.like.flat - f.base.flat)), noise = 1.96 * Math.sqrt(0.25 / Math.max(1, f.like.n));
  const again = f.hit ? [P(el('b', { style: 'font-weight:600' }, App.HIT[f.hit])), btn('กางใหม่จากราคาล่าสุด', () => App.fork({ stay: true }), 1)] : '';
  return [again ? el('section', {}, again) : '', !f.like.n ? el('section', {}, P('แท่งย้อนหลังของกรอบเวลานี้น้อยเกินจะนับว่าไปทางไหนบ่อยกว่า จึงบอกได้แค่ด่าน')) : el('section', {}, h3(`ใน ${f.max} แท่งถัดไป ราคาแตะด่านไหนก่อน`), bar('ขึ้น', f.like.up, f.base.up, '#168a62'), bar('ลง', f.like.dn, f.base.dn, '#cf2f42'), bar('แกว่ง', f.like.flat, f.base.flat, '#cdbf9f'),
    sm(`แถบคือ ${f.like.n} ครั้งที่กราฟคล้ายตอนนี้` + (f.base.n < 30 ? '' : ` ขีดขาวคือค่าปกติจาก ${num(f.base.n)} จังหวะที่ระยะด่านเท่ากัน`)), P(f.like.n < 20 || f.base.n < 30 ? 'ตัวอย่างน้อยเกินกว่าจะเชื่อได้ ลองกรอบเวลาที่เล็กลง' : far < noise ? 'แถบกับขีดขาวต่างกันไม่เกินความบังเอิญ รูปทรงตอนนี้จึงยังไม่บอกอะไรพิเศษ' : 'ต่างจากค่าปกติพอสมควร แต่ตัวอย่างยังน้อย อย่าเพิ่งเชื่อเต็มร้อย')),
    el('section', {}, h3('ด่านที่ต้องดู'), el('table', {}, [['เป้าบน', f.up[1], 'up'], ['ด่านบน', f.up[0], 'up'], ['แท่งที่ปิดล่าสุด', { p: App.G.D.c[A.end], tag: '' }, ''], ['ด่านล่าง', f.dn[0], 'down'], ['เป้าล่าง', f.dn[1], 'down']].map(([n, l, c]) => el('tr', {}, el('td', { class: c }, n), el('td', { class: 'dim small' }, l.tag), el('td', {}, tx(l.p))))), App.S.live || f.hit ? '' : el('div', { class: 'row', style: 'margin-top:12px' }, btn('เล่นต่อ ดูว่าไปทางไหน', () => App.play(), 1)))];
}
function twin() {
  if (App.S.live) home = 0; const A = App.A; if (!A || A.kind !== 'twin') return [el('section', {}, P(home ? 'นี่คือช่วงจริงในอดีตที่คล้ายกัน กดเล่นเพื่อดูว่าต่อจากนั้นเกิดอะไรขึ้น' : 'ค้นทุกจังหวะในข้อมูล หา 40 ช่วงที่หน้าตาใกล้กับตอนนี้ที่สุด'), el('div', { class: 'row' }, home ? btn('เล่นต่อ', () => App.play(), 1) : btn('เทียบอดีตตรงนี้', () => App.twin({ stay: true }), 1), back()))];
  const m = A.m; if (!m) return [el('section', {}, P('ข้อมูลก่อนหน้านี้สั้นเกินไปสำหรับการเทียบ ลองกรอบเวลาที่เล็กลง'))];
  const D = App.G.D, g = el('div', { class: 'twins' }), diff = m.up / m.n - 0.5, noise = 1.96 * Math.sqrt(0.25 / m.n);
  for (const x of m.hit.slice(0, 6)) {
    const c = el('canvas'), up = x.p[m.ahead] > 0; g.append(el('button', { 'aria-label': `ไปดู ${App.barAt(D.t[x.e])}`, onclick: () => { home = home || (App.S.live ? Infinity : App.S.time); App.S.bar = true; App.goto(D.t[x.e] + App.S.tf, { ms: 300 }); } }, c, el('small', {}, App.barAt(D.t[x.e]), ' ', el('b', { class: up ? 'up' : 'down' }, up ? 'ขึ้น' : 'ลง'))));
    requestAnimationFrame(() => plot(c, [{ y: Array.from({ length: m.len }, (_, j) => E.far(D.c[x.e - m.len + 1 + j], D.c[x.e], App.G.K.A[x.e])), x0: 0, col: '#ab9bff' }, { y: Array.from(x.p), x0: m.len - 1, col: up ? '#26c08d' : '#f2404f' }], { n: m.len + m.ahead, w: 1.6 }));
  }
  return [el('section', {}, el('div', { class: 'big' }, el('b', { class: 'up' }, m.up), 'ขึ้นต่อ', el('b', { class: 'down' }, m.n - m.up), 'ลงต่อ'), P(`จาก ${m.n} ช่วงที่คล้ายที่สุด ใน ${num(m.pool)} จังหวะที่ค้น นับที่ ${m.ahead} แท่งถัดมา ${m.n < 20 ? 'ตัวอย่างน้อยเกินกว่าจะเชื่อได้' : Math.abs(diff) < noise ? 'ใกล้เคียงโยนเหรียญ จึงยังใช้เลือกฝั่งไม่ได้' : 'เอียงไปทางหนึ่งพอสมควร แต่หลายช่วงอยู่ใกล้กัน จึงนับเป็นหลักฐานได้ไม่เต็มที่'}`), back()),
    el('section', {}, h3('6 ช่วงที่คล้ายที่สุด'), sm('เส้นม่วงคือรูปทรงที่คล้ายตอนนี้ แตะเพื่อกระโดดไปดูแท่งจริง'), g)];
}

/* ---------- กราฟเส้นเล็ก ---------- */
function plot(c, L, o) {
  const w = c.clientWidth, h = c.clientHeight, d = Math.min(3, devicePixelRatio || 1); if (!w) return; c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.scale(d, d);
  let lo = Infinity, hi = -Infinity; for (const l of L) for (const v of l.y) { lo = Math.min(lo, v); hi = Math.max(hi, v); } if (o.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
  const R = o.right || 0, X = i => i / (o.n - 1) * (w - R - 2) + 1, Y = v => 5 + (hi - v) / (hi - lo || 1) * (h - 10);
  if (o.zero) { g.strokeStyle = '#3a4649'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(w - R, Y(0)); g.stroke(); g.setLineDash([]); }
  const at = L.filter(l => l.label).map(l => [l, Math.max(9, Math.min(h - 9, Y(l.y[l.y.length - 1])))]).sort((a, b) => a[1] - b[1]);      // ป้ายปลายเส้นไม่ให้ทับกัน
  for (let i = at.length - 1, top = h + 8; i >= 0; i--) top = at[i][1] = Math.min(at[i][1], top - 17);
  for (const l of L) {
    g.strokeStyle = l.col; g.lineWidth = o.w || 2; g.lineJoin = 'round'; g.beginPath(); l.y.forEach((v, i) => g.lineTo(X(i + l.x0), Y(v))); g.stroke();
  }
  g.font = `600 13px ${window.UI.FONT}`; g.textBaseline = 'middle'; for (const [l, y] of at) { g.fillStyle = l.col; g.fillText(l.label, w - R + 5, y); }
}

/* ---------- ลอง SL/TP 36 แบบ ---------- */
let cell = [2, 3];
function heat() {
  const st = App.study(); if (!st.T.length) return [el('section', {}, P(tiny(st) ? SHORT + ' เลือกกรอบเวลาที่เล็กลง' : `ใน ${span(st)} ของแท่งขนาดนี้ยังไม่มีไม้ให้ลอง เลือกกรอบเวลาที่เล็กลง`))];
  const sp = spread(), V = x => x.avg - sp * x.inv, all = st.grid.flat(), good = all.filter(x => V(x) > 0).length, best = all.reduce((a, b) => V(b) > V(a) ? b : a), x = st.grid[cell[0]][cell[1]];
  const T = el('table', { class: 'heat' }, el('tr', {}, el('th', {}, 'SL \\ TP'), E.TPS.map(t => el('th', {}, t))), st.grid.map((r, i) => el('tr', {}, el('th', {}, E.SLS[i]), r.map((q, j) => { const v = V(q), a = Math.min(0.85, 0.12 + Math.abs(v) / 0.3 * 0.7).toFixed(2); return el('td', {}, el('button', { style: `background:rgba(${{ up: '22,150,106', down: '207,47,66' }[tone(v)] || '120,130,128'},${a})`, 'aria-pressed': cell[0] === i && cell[1] === j, 'aria-label': `SL ${q.sl} TP ${q.tp} เฉลี่ย ${sg(v)} R`, onclick: () => { cell = [i, j]; App.view(); } }, sg(v))); }))));
  return [el('section', {}, P(`ใช้จุดเข้าของ AI ${num(st.T.length)} ไม้ใน ${span(st)} แล้วเปลี่ยนแค่ SL กับ TP (หน่วยเท่าของ ATR) ตัวเลขคือกำไรเฉลี่ยต่อไม้เป็น R หลังหักสเปรด`), T),
    el('section', {}, h3(`SL ${x.sl} ATR คู่กับ TP ${x.tp} ATR`), P(`ชนะ ${pct(x.win)} เฉลี่ย ${sg(V(x))}R ต่อไม้ ถ้าไม่มีสเปรดจะเป็น ${sg(x.avg)}R`), P(st.T.length < 30 ? 'ไม้น้อยเกินไป ตัวเลขในตารางแกว่งมาก ยังใช้เลือก SL กับ TP ไม่ได้' : good ? `มี ${good} จาก 36 แบบที่ยังบวก ดีสุดคือ SL ${best.sl} TP ${best.tp} (${sg(V(best))}R) ${good < 13 ? 'บวกแค่ไม่กี่ช่องแบบนี้มักเป็นโชคมากกว่าเจอสูตร' : ''}` : 'ไม่มีแบบไหนเหลือกำไรเลยหลังหักสเปรดนี้'), spreadBox('spread2'), el('div', { class: 'row', style: 'margin-top:12px' }, yearBtn()))];
}

/* ---------- สถิติย้อนหลัง ---------- */
function bt() {
  const st = App.study(), T = st.T; if (!T.length) return [el('section', {}, P(tiny(st) ? SHORT : 'ช่วงข้อมูลนี้ยังไม่มีแผนที่ผ่านเกณฑ์เลย'))];
  const c = el('canvas', { class: 'plot', role: 'img', 'aria-label': 'เส้นกำไรสะสมถ้าทำตามทุกไม้' }), sp = spread(), cum = k => { let s = 0; return [0, ...T.map(x => s += x[k] - sp / x.risk)]; }, a = cum('r1'), b = cum('r2'), n1 = net(T, 'r1'), n2 = net(T, 'r2'), thin = y => { const k = Math.max(1, Math.floor(y.length / 500)); return y.filter((_, i) => i % k === 0 || i === y.length - 1); }, A1 = thin(a), B1 = thin(b);
  requestAnimationFrame(() => plot(c, [{ y: B1, x0: 0, col: '#74c7ff', label: `${sg(n2.sum, 0)}R` }, { y: A1, x0: 0, col: '#f4ead2', label: `${sg(n1.sum, 0)}R` }], { n: A1.length, zero: true, right: 58 }));
  const G = [['ทุกไม้', T], [KIND.rsi, T.filter(x => x.now)], [KIND.wait, T.filter(x => !x.now)], ['ตามเทรนด์', T.filter(x => x.with)], ['สวนเทรนด์', T.filter(x => !x.with)], ['LONG', T.filter(x => x.s > 0)], ['SHORT', T.filter(x => x.s < 0)]];
  return [el('section', {}, h3('กำไรสะสมถ้าทำตามทุกไม้ หลังหักสเปรด'), c, el('p', { class: 'small', style: 'margin-top:6px' }, el('span', { style: 'color:#f4ead2' }, 'สีงาช้าง ปิดที่ TP1'), ' · ', el('span', { style: 'color:#74c7ff' }, 'สีฟ้า ถือถึง TP2')), P(`${num(T.length)} ไม้ใน ${span(st)} เฉลี่ย ${sg(n1.avg)}R ต่อไม้ (คลาดเคลื่อน ±${(1.96 * n1.se).toFixed(2)}) ${verdict(n1)} ช่วงแย่สุดติดลบต่อเนื่อง ${num(n1.dd)}R`), el('div', { class: 'row' }, yearBtn())),
    el('section', {}, el('table', {}, el('tr', {}, ['', 'ไม้', 'ถึง TP1', 'เฉลี่ย'].map(t => el('th', {}, t))), G.map(([n, L]) => { const s = net(L, 'r1'); return el('tr', {}, el('td', {}, n), el('td', {}, num(L.length)), el('td', {}, L.length ? pct(hit1(L)) : '–'), el('td', { class: tone(s.avg) }, L.length ? sg(s.avg) + 'R' : '–')); })), el('div', { style: 'margin-top:12px' }, spreadBox('spread3'))),
    el('section', {}, h3('ทดสอบยังไง'), sm(`หน้านี้นับจากราคาของ${App.sym().name}ชุดที่เปิดอยู่ แผนตามแรงเข้าที่ราคาปิดของแท่ง แผนรอย่อตั้งออเดอร์รอไว้ ไม่ถึงใน ${E.WAIT} แท่งให้ยกเลิก แท่งเดียวโดนทั้ง SL และ TP นับว่าโดน SL ก่อน ถือไม่เกิน ${E.HOLD} แท่ง ทีละหนึ่งไม้ หักเฉพาะสเปรด ยังไม่รวมสว็อปและราคาคลาด AI เห็นเฉพาะแท่งที่ผ่านมาแล้ว ณ เวลานั้น`))];
}

/* ---------- ฝึกทายทาง ---------- */
const Q = { n: 0, me: 0, ai: 0, c: null };
function quizNext() {
  App.stop(); App.goto(App.dice(200), { ms: 250 });              // หยุดที่เวลาปิดแท่งพอดี จะได้ไม่เห็นเฉลยจากแท่งที่ยังไม่ปิด
  const { G } = App, c = G.D.c[G.end], a = 1.5 * G.K.A[G.end], R = E.analyze(G.K, G.end), up = c + a, dn = c - a, e = G.end;
  Q.c = { up, dn, e, ai: R.plan ? R.plan.s : R.trend.dir || (R.long && !R.short ? 1 : -1), pick: 0, res: 0 };
  App.quiz(Q.c);
}
function quizPick(s) {
  const q = Q.c; q.pick = s; App.view(); const t = setInterval(() => {
    if (Q.c !== q || App.S.view !== 'quiz') return clearInterval(t); const was = App.S.time; App.step(1); const D = App.G.D, i = App.G.end, H = D.h[i] >= q.up, L = D.l[i] <= q.dn;
    if (H || L || i - q.e >= 200 || App.S.time === was) { clearInterval(t); q.res = H && L ? 9 : H ? 1 : L ? -1 : 9; if (q.res !== 9) { Q.n++; if (q.res === s) Q.me++; if (q.res === q.ai) Q.ai++; } App.view(); }
  }, 70);
}
function quiz() {
  const q = Q.c, on = q && App.A && App.A.kind === 'quiz', nm = s => s > 0 ? 'ขึ้น' : 'ลง', B = (s, t) => el('button', { class: 'btn', style: `flex:1 1 0;color:#fff;background:${s > 0 ? '#168a62' : '#cf2f42'}`, onclick: () => quizPick(s) }, t);
  const body = !on ? [P('สุ่มกราฟจริงมาหนึ่งจังหวะ ทายว่าราคาจะแตะเส้นบนหรือเส้นล่างก่อน'), btn('เริ่ม', quizNext, 1)] : !q.pick ? [P('ราคาจะแตะเส้นไหนก่อน'), el('div', { class: 'row' }, B(1, 'ขึ้นก่อน'), B(-1, 'ลงก่อน'))]
    : !q.res ? [P(`คุณทาย${nm(q.pick)} AI ทาย${nm(q.ai)}`), sm('กำลังเล่นแท่งจริงต่อ')] : [el('p', { style: 'font-weight:600;font-size:17px' }, q.res === 9 ? 'ตัดสินไม่ได้ ข้อนี้ไม่นับ' : `ราคาไปทาง${nm(q.res)} ${q.pick === q.res ? 'คุณทายถูก' : 'คุณทายผิด'} ${q.ai === q.res ? 'AI ก็ถูก' : 'AI ผิด'}`.replace('AI ก็ถูก', q.pick === q.res ? 'AI ก็ถูก' : 'แต่ AI ถูก')), btn('ข้อต่อไป', quizNext, 1)];
  const row = (n, v) => el('div', { class: 'bar' }, el('span', {}, n), el('div', {}, el('i', { style: `width:${Q.n ? v / Q.n * 100 : 0}%;background:var(--ivory)` }), el('u', { style: 'left:50%' })), el('span', {}, `${v}/${Q.n}`));
  return [el('section', {}, body), Q.n ? el('section', {}, h3('คะแนน'), row('คุณ', Q.me), row('AI', Q.ai), sm(Q.n < 20 ? 'ขีดขาวคือครึ่งหนึ่ง เท่ากับโยนเหรียญ เล่นให้ครบ 20 ข้อก่อนค่อยเชื่อผล' : 'ขีดขาวคือครึ่งหนึ่ง เท่ากับโยนเหรียญ')) : ''];
}

/* ---------- คำนวณล็อต ---------- */
function lot() {
  const S = App.S, m = App.sym(), A = App.A, p = A && A.kind === 'ai' && A.plan, L = S.lot, size = (L.size || (L.size = {}))[S.sym] || m.size, out = el('section', { 'aria-live': 'polite' });
  const V = { bal: L.bal, risk: L.risk, sl: p ? p.risk.toFixed(m.dec) : (App.G.K.A[App.G.end] * 1.5).toFixed(m.dec), size };
  const f = (k, n, step) => el('label', {}, n, el('input', { id: 'lot-' + k, type: 'number', inputmode: 'decimal', min: 0, step: step || 'any', value: V[k], oninput: e => { V[k] = e.target.value; if (k === 'size') L.size[S.sym] = +V.size || m.size; else if (k !== 'sl') L[k] = V[k]; App.save(); calc(); } }));
  const usd = x => '$' + x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function calc() {
    const bal = +V.bal, risk = +V.risk / 100, d = +V.sl, z = +V.size; if (!(bal > 0 && risk > 0 && d > 0 && z > 0)) return out.replaceChildren(P('ใส่ตัวเลขให้ครบทุกช่อง'));
    const raw = bal * risk / (d * z), n = Math.floor(raw * 100 + 1e-9) / 100, use = Math.max(0.01, n), loss = use * d * z, tr = (t, v, c) => el('tr', {}, el('td', {}, t), el('td', { class: c }, v));
    out.replaceChildren(el('div', { class: 'big' }, el('b', {}, use.toFixed(2)), 'ล็อต'), n < 0.01 ? el('p', { class: 'down' }, `ทุนน้อยเกินไปสำหรับ SL นี้ ล็อตเล็กสุด 0.01 ก็เสี่ยง ${(loss / bal * 100).toFixed(1)}% ของทุนแล้ว`) : '', el('table', {}, tr('ถ้าโดน SL', '−' + usd(loss), 'down'), p && V.sl === p.risk.toFixed(m.dec) ? [tr('ถ้าถึง TP1', '+' + usd(use * z * 2 * p.risk), 'up'), tr('ถ้าถึง TP2', '+' + usd(use * z * p.rr * p.risk), 'up')] : '', tr('ค่าสเปรดไม้นี้', usd(use * z * spread()))));
  }
  calc(); return [el('section', {}, el('div', { class: 'fields' }, f('bal', 'ทุน (ดอลลาร์)'), f('risk', 'เสี่ยงต่อไม้ (%)'), f('sl', p ? 'ระยะ SL (จากแผน)' : 'ระยะ SL (1.5 ATR)'), f('size', `1 ล็อต = กี่${m.unit}`))), out, el('section', {}, sm(S.sym === 'xau' ? 'ทองส่วนใหญ่ 1 ล็อตเท่ากับ 100 ออนซ์ บัญชีเซ็นต์หรือบางโบรกเกอร์ไม่เท่ากัน ดูในรายละเอียดสัญญาของโบรกเกอร์คุณ' : 'ขนาดสัญญาต่างกันตามโบรกเกอร์ ดูในรายละเอียดสัญญาก่อนใช้จริง'))];
}

/* ---------- ปรับราคาให้ตรงโบรก (เฉพาะราคาสด) ---------- */
function match() {
  const S = App.S, m = App.sym(), d = App.off(), err = el('p', { class: 'down', role: 'alert', style: 'margin-top:8px', hidden: true });
  const form = el('form', { class: 'row', onsubmit: e => { e.preventDefault(); const v = +e.target.elements.bro.value.replace(/[,\s]/g, ''), x = v > 0 ? App.match(v) : 'ใส่ราคาเป็นตัวเลข'; if (x) { err.textContent = x; err.hidden = false; } else { App.toast('ปรับราคาแล้ว'); App.view(); } } },
    el('input', { id: 'bro', name: 'bro', type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', placeholder: 'เช่น ' + tx(App.G.D.c[App.G.end]), 'aria-label': 'ราคาในโบรกตอนนี้', style: 'flex:1 1 140px' }), el('button', { class: 'btn main', style: 'flex:none' }, 'ปรับ'));
  return [el('section', {}, P(`เปิด MT4 หรือ MT5 ดูราคา${m.name}ตอนนี้ แล้วพิมพ์ลงไป กราฟ จุดเข้า SL และ TP ทั้งหมดจะขยับตาม`), form, err),
    el('section', {}, P(d ? `ตอนนี้ปรับอยู่ ${sg(d, m.dec)} จากราคา Binance` : 'ตอนนี้ยังไม่ได้ปรับ ใช้ราคา Binance ตรงๆ'), d ? btn('เลิกปรับ', () => { App.match(null); App.toast('กลับไปใช้ราคา Binance'); App.view(); }) : '', sm('ส่วนต่างระหว่าง Binance กับโบรกเปลี่ยนได้ในแต่ละวัน ถ้าเห็นว่าไม่ตรงแล้วให้พิมพ์ใหม่'))];
}

/* ---------- คีย์ลัดบนคอม ---------- */
const keys = () => { const T = R => el('table', { class: 'keys' }, R.map(([k, t]) => el('tr', {}, el('td', {}, k.map(x => el('kbd', {}, x))), el('td', {}, t))));
  return [el('section', {}, h3('แป้นพิมพ์'), T([[['A'], 'AI วิเคราะห์'], [['W'], 'นับคลื่น'], [['B'], 'ไม้ใหญ่'], [['I'], 'อินดิเคเตอร์'], [['M'], 'เปิดหรือปิด RSI'], [['L'], 'AI Lab'], [['1–7'], 'เลือกขนาดแท่งจากซ้ายไปขวา'], [['S'], 'สลับทองกับ BTC'], [['P'], 'ซ่อนหรือแสดงแผงขวา'], [['R'], 'เปิดหรือปิดแถบย้อนเวลา'], [['เว้นวรรค'], 'เล่นหรือหยุดย้อนเวลา'], [['←', '→'], 'ทีละแท่งเมื่อเปิดแถบย้อนเวลา นอกนั้นเลื่อนกราฟ'], [['End'], 'ไปแท่งล่าสุด'], [['+', '−'], 'ซูมเข้าออก'], [['0'], 'จัดกราฟให้พอดี'], [['Delete'], 'ล้างเส้นที่ AI วาด']]), sm('ใช้ได้ทั้งตอนเปิดแป้นไทยและอังกฤษ')),
    el('section', {}, h3('เมาส์'), T([[['ล้อ'], 'ซูมตรงจุดที่ชี้'], [['ลาก'], 'เลื่อนกราฟ'], [['ลากแกนราคา'], 'ยืดหรือหดแนวตั้ง'], [['คลิกป้าย'], 'อ่านคำอธิบายของป้ายนั้น'], [['ดับเบิลคลิก'], 'จัดกราฟให้พอดี']]))]; };

/* ---------- เปิดไฟล์ CSV ---------- */
function csv(s) {
  const L = s.replace(/^\uFEFF/, '').split(/\r?\n/).filter(x => x.trim()); if (L.length < 50) throw new Error('ไฟล์นี้มีไม่ถึง 50 แท่ง');
  const mid = L[L.length >> 1], sep = ['\t', ';', ','].reduce((a, b) => mid.split(b).length > mid.split(a).length ? b : a), cut = x => x.split(sep).map(v => v.trim().replace(/^"|"$/g, ''));
  const head = cut(L[0]).map(v => v.toLowerCase().replace(/[<>]/g, '')), has = head.some(v => /^(open|o|เปิด|close|time|date)/.test(v)), find = re => head.findIndex(v => re.test(v)); let C;
  if (has) C = { d: find(/^(date|วันที่)$/), t: find(/^(time|datetime|date time|timestamp|open.?time|gmt time|local time|เวลา)$/), o: find(/^(open|o|เปิด)$/), h: find(/^(high|h|สูงสุด|สูง)$/), l: find(/^(low|l|ต่ำสุด|ต่ำ)$/), c: find(/^(close|c|last|ปิด|ล่าสุด)$/), v: find(/^(tickvol|tick.?volume)$/), w: find(/^(volume|vol|v)$/) };
  else { const a = cut(L[0]), two = /:/.test(a[1]); C = two ? { d: 0, t: 1, o: 2, h: 3, l: 4, c: 5, v: 6, w: -1 } : { d: -1, t: 0, o: 1, h: 2, l: 3, c: 4, v: 5, w: -1 }; }
  if (C.t < 0 && C.d < 0) throw new Error('ไม่พบคอลัมน์เวลา'); if (C.o < 0 || C.h < 0 || C.l < 0 || C.c < 0) throw new Error('ไม่พบคอลัมน์ Open High Low Close');
  const val = v => { v = v || ''; if (sep !== ',' && v.includes(',')) v = v.includes('.') ? v.replace(/,/g, '') : v.replace(',', '.'); return v === '' ? NaN : +v; };
  let real = false, us = false; for (const x of L.slice(1, 4000)) { const m = /^(\d{1,2})[/.-](\d{1,2})[/.-]\d{4}/.exec(cut(x)[C.d >= 0 ? C.d : C.t] || ''); if (m && +m[2] > 12) us = true; }
  const time = (d, t) => {
    if (/^\d{9,10}(\.\d+)?$/.test(t)) { real = true; return Math.floor(+t); } if (/^\d{12,13}$/.test(t)) { real = true; return Math.floor(+t / 1000); }
    const s = (d + ' ' + t).trim(); if (/T.*(Z|[+-]\d\d:?\d\d)$/.test(s)) { real = true; return Date.parse(s) / 1000; }
    let m = /(\d{4})[./-]?(\d{2})[./-]?(\d{2})/.exec(s), y; if (m) y = [m[1], m[2], m[3]]; else if ((m = /(\d{1,2})[./-](\d{1,2})[./-](\d{4})/.exec(s))) y = us ? [m[3], m[1], m[2]] : [m[3], m[2], m[1]]; else return NaN;
    const h = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s) || /\s(\d{2})(\d{2})(\d{2})?$/.exec(s) || [0, 0, 0, 0]; return Date.UTC(+y[0], y[1] - 1, +y[2], +h[1], +h[2], +(h[3] || 0)) / 1000;
  };
  let R = [], dec = 0; for (const x of L.slice(has ? 1 : 0)) { const a = cut(x), t = time(C.d >= 0 ? a[C.d] : '', C.t >= 0 ? a[C.t] || '' : ''), q = [C.o, C.h, C.l, C.c].map(k => val(a[k])); if (!isFinite(t) || q.some(v => !(v > 0))) continue; if (R.length < 300) dec = Math.max(dec, ((a[C.c] || '').split(/[.,]/)[1] || '').length); const w = C.w >= 0 ? val(a[C.w]) : 0, v = C.v >= 0 ? val(a[C.v]) : 0; R.push([t, q[0], Math.max(...q), Math.min(...q), q[3], w > 0 ? w : v > 0 ? v : 0]); }
  R.sort((a, b) => a[0] - b[0]); R = R.filter((r, i) => !i || r[0] !== R[i - 1][0]).slice(-120000); if (R.length < 50) throw new Error('อ่านแท่งราคาได้ไม่ถึง 50 แท่ง ตรวจรูปแบบวันที่และตัวเลข');
  const gap = new Map(); for (let i = 1; i < R.length; i++) { const g = R[i][0] - R[i - 1][0]; gap.set(g, (gap.get(g) || 0) + 1); } const step = [...gap].sort((a, b) => b[1] - a[1])[0][0], col = k => Float64Array.from(R, r => r[k]), v = col(5);
  return { D: E.series(col(0), col(1), col(2), col(3), col(4), v, v.map(x => x / 2)), step, dec: Math.min(5, dec), tz: real ? 7 : 0 };
}
let bad = '';
async function readCsv(f) {
  bad = ''; try {
    if (f.size > 6e7) throw new Error('ไฟล์ใหญ่เกิน 60 MB'); const b = new Uint8Array(await f.arrayBuffer()), s = new TextDecoder(b[0] === 255 && b[1] === 254 ? 'utf-16le' : 'utf-8').decode(b), r = csv(s);
    await App.addCsv(f.name.replace(/\.\w+$/, ''), r.D, r.step, r.dec, r.tz); App.toast(`เปิดแล้ว ${num(r.D.n)} แท่ง`); App.S.open = false; App.layout(); App.ai({ quick: true });
  } catch (e) { bad = 'เปิดไม่ได้: ' + e.message; App.open('csv'); }
}
const csvView = () => [el('section', {}, P('เลือกไฟล์ราคาจากโบรกเกอร์ของคุณ แล้วทุกอย่างในหน้านี้จะใช้กับกราฟนั้นทันที ทั้ง AI วิเคราะห์ อินดิเคเตอร์ ย้อนเวลา และสถิติ'), bad ? el('p', { class: 'down', role: 'alert' }, bad) : '', el('p', {}, btn('เลือกไฟล์ CSV', () => document.getElementById('file').click(), 1)), sm('ไฟล์ถูกอ่านในเครื่องคุณ ไม่ถูกอัปโหลดไปไหน และหายไปเมื่อปิดหน้า')),
  el('section', {}, h3('เอาไฟล์มาจากไหน'), el('dl', {}, el('dt', {}, 'MT5'), el('dd', {}, 'View แล้ว Symbols เปิดแท็บ Bars เลือกคู่กับช่วงเวลา กด Request แล้ว Export Bars'), el('dt', {}, 'MT4'), el('dd', {}, 'Tools แล้ว History Center เลือกกรอบเวลา กด Export'), el('dt', {}, 'TradingView'), el('dd', {}, 'เมนูของกราฟ เลือก Export chart data ใช้ได้เฉพาะบางแพ็กเกจ'))), el('section', {}, sm('ต้องมีคอลัมน์เวลา Open High Low Close ส่วนแรงซื้อแรงขายและไม้ใหญ่จะไม่มี เพราะไฟล์จากโบรกเกอร์ไม่ได้บอกไว้'))];

/* ---------- ที่มาและข้อจำกัด ---------- */
const about = () => { const D = App.DB.xau && App.DB.xau.base.D, last = D ? D.t[D.n - 1] + 300 : 0, th = t => App.when(t, 0, 7);
  const src = App.line && App.line.src, off = Live.state === 'off';
  return [Live.can ? el('section', {}, h3('ราคาสด'), P(src ? `มาจาก ${src.name} (${src.code.xau} กับ ${src.code.btc}) ส่งตรงมาที่เครื่องคุณ แท่งที่ยังไม่ปิดจะขยับตามราคา ส่วน AI ใช้เฉพาะแท่งที่ปิดแล้ว` : off ? 'ตอนนี้ต่อไม่ได้ ราคาที่เห็นเป็นราคาย้อนหลัง บางเครือข่ายปิดกั้น Binance ลองเปลี่ยนไปใช้เน็ตอื่น' : 'กำลังต่อ'), src && src.id === 'spot' ? P('Binance Futures ต่อไม่ได้ จึงใช้ PAXG ซึ่งเป็นเหรียญที่อิงราคาทองคำแทน') : '', off ? btn('ลองต่ออีกครั้ง', App.goLive, 1) : '') : '', el('section', {}, h3(Live.can ? 'ราคาย้อนหลัง' : 'ราคา'), Live.can ? P('เป็นราคาซื้อขายจริงบน Binance เช่นกัน') : P(`ราคาซื้อขายจริงของ XAUUSDT และ BTCUSDT สัญญา Futures บน Binance จากไฟล์ประวัติที่ Binance เปิดให้ดาวน์โหลด แท่งล่าสุดปิดเมื่อ ${D ? th(last) : ''} น. เวลาไทย ปี 2026`), P('ราคาจะไม่เท่าโบรกเกอร์ของคุณเป๊ะ ทองบน Binance ช่วงนั้นสูงกว่าราคาในคลิปราว 6 ดอลลาร์' + (Live.can ? ' ปรับให้ตรงได้ที่เมนู "ปรับราคาให้ตรงโบรก"' : '')), Live.can ? '' : P('ไม่มีราคาสด เพราะหน้าที่เปิดใน Claude ต่อออกไปดึงราคาข้างนอกไม่ได้')),
    el('section', {}, h3('AI ตัวไหนทำอะไร'), P('ทีมที่วิ่งวาดบนกราฟใช้กติกาคงที่ คำนวณในเครื่องคุณ ไม่ใช้เครดิต กราฟเดียวกันได้ผลเดิมทุกครั้ง และไม่รู้ข่าว'), P('เปิดหน้ามาจะวิเคราะห์ให้หนึ่งครั้ง หลังจากนั้นวิเคราะห์ใหม่เมื่อกดปุ่ม หรือเปลี่ยนสินทรัพย์กับขนาดแท่ง'), sample ? P('ปุ่ม "ให้ Claude อ่าน" คือ Claude จริงที่อ่านตัวเลขเหล่านั้นแล้วอาจเห็นต่างได้ ใช้โควตา Claude ของคุณครั้งละหนึ่งคำขอ') : ''),
    el('section', {}, h3('กติกาหลัก'), el('dl', {}, [['ATR', 'ความกว้างเฉลี่ยของแท่ง แบบ Wilder 14 แท่ง แต่ไม่ให้ต่ำกว่า 80% ของค่าเฉลี่ย 240 แท่ง กันสัญญาณหลอกตอนตลาดเงียบ'], ['สวิง', 'ราคาต้องย้อนกลับเกิน 2.4 เท่าของ ATR หรือผ่านสวิงก่อนหน้า จึงนับเป็นยอดหรือก้น'], ['BOS CHoCH', 'ต้องปิดแท่งเลยสวิง ไส้เลยไปเฉยๆ ไม่นับ'], ['กวาด', 'ไส้เลยสวิงไปแล้วปิดกลับมาภายในสามแท่ง'], ['โซน', 'แท่งสุดท้ายก่อนราคาพุ่งออกเกิน 2 ATR'], ['FVG', 'ช่องว่างสามแท่งที่กว้างอย่างน้อย 0.25 ATR และแท่งกลางพุ่งไปทางเดียวกัน'], ['Fibo', 'ขาล่าสุดที่ยาวตั้งแต่ 7 ATR'], ['ฉากทัศน์', 'ด่านแรกคือแนวที่ใกล้ที่สุดซึ่งห่างราคาตั้งแต่ 1.5 ATR นับรวมสูงกับต่ำของช่วงก่อนหน้า'], ['Elliott', 'วัดความยาวคลื่นเป็นเปอร์เซ็นต์ ไม่นับแบบพิเศษ เช่น คลื่น 5 ที่ไปไม่ถึงยอดคลื่น 3'], ['RSI', 'แบบ Wilder 14 แท่ง คิดจากราคาปิด ค่าของกรอบเวลาใหญ่ใช้เฉพาะแท่งใหญ่ที่ปิดแล้ว'], ['แผนตามแรง', `แท่งปิดที่ RSI ${E.RSI.top} ขึ้นไปให้ซื้อ ${E.RSI.low} ลงมาให้ขาย เข้าที่ราคาปิด SL ห่าง 2 ATR เป้า 2 และ 3 เท่า มาก่อนแผนรอย่อเสมอ`], ['แผนรอย่อ', `รอที่กลางโซน หรือกึ่งกลางของ FVG ทั้งช่อง ห่างราคาไม่เกิน 4 ATR ต้องผ่าน ${E.MIN_SCORE} จาก 8 ข้อ SL พ้นขอบโซนครึ่ง ATR หรือหลังสวิงที่ใกล้สุด TP1 คือ 2 เท่าของ SL ส่วน TP2 คือสภาพคล่องฝั่งตรงข้าม`]].map(([a, b]) => [el('dt', {}, a), el('dd', {}, b)]))),
    el('section', {}, h3('กฎแผนเลือกมายังไง'), P('เทียบหลายสูตรบนราคาจริงของ BTC ETH และทองปี 2012–2023 แล้วล็อกกฎไว้ ก่อนเปิดดูผลบนปี 2024–2026 ครั้งเดียว ตัวเลขในหน้าแผนคือผลสอบชุดนั้น'), P('แผนตามแรงได้กำไรชัดที่แท่ง 1 ชั่วโมง ส่วนแท่ง 15 นาที 4 ชั่วโมง และ 1 วันได้กำไรแต่ยังไม่ชัดว่าไม่ใช่โชค แผนรอย่อได้กำไรแค่ที่แท่ง 15 นาทีและยังไม่ชัด ขนาดอื่นแยกไม่ออกจากการเดาสุ่ม แท่ง 1 กับ 5 นาทีไม่มีแผนไหนชนะสเปรด')),
    el('section', {}, h3('วันและสัปดาห์'), P('AI ใช้เฉพาะแท่งที่ปิดแล้วทุกกรอบเวลา กราฟวันจึงวิเคราะห์ถึงวันก่อน และกราฟสัปดาห์ถึงสัปดาห์ก่อน แท่งที่ยังไม่ปิดมีไว้ให้ดูเท่านั้น'),
      P('แท่งวันเริ่ม 07:00 น. ไทย และแท่งสัปดาห์เริ่มวันจันทร์ เหมือนของ Binance ส่วนเส้นวันบนกราฟเล็กเลือกตัดตามนิวยอร์กแบบโบรก MT4 MT5 ได้'),
      P('แนวของวันก่อนหน้าในกราฟทองข้ามเสาร์ อาทิตย์ คริสต์มาส ปีใหม่ และ Good Friday เพราะตลาดทองหลักปิด ราคาวันนั้นมาจากคนเทรดน้อยมาก'),
      P('ใต้ตารางแนวมีจำนวนครั้งที่ราคาผ่านเส้นแล้วปิดอยู่นอกเส้นได้จริง นับจากทุกแท่งที่ปิดแล้ว ถ้าราคาเดินแบบสุ่มจะได้ราว 50%'),
      P(App.DB.xau && App.DB.xau.day && App.DB.xau.day.src === 'spot' ? 'แท่งวันของทองตอนนี้มาจาก PAXG ซึ่งเคยมีไส้ที่ราคาทองจริงไม่ได้ไปถึง เช่น 13 เม.ย. 2024 ขึ้นไป 3,295 และ 10 ต.ค. 2025 ลงไป 3,600' : 'แท่งวันของทองมีตั้งแต่ 15 ธ.ค. 2025 เพราะ XAUUSDT เพิ่งเปิดซื้อขาย กราฟสัปดาห์ของทองจึงยังสั้น ส่วน BTC มีตั้งแต่ ม.ค. 2020')),
    el('section', {}, h3('ใช้ยังไงให้ปลอดภัย'), P('ผลย้อนหลังไม่รับประกันอนาคต แม้แผนที่ดีที่สุดก็ยังโดน SL มากกว่าถึงเป้า ใช้ฝึกอ่านกราฟและคุมความเสี่ยง ไม่ใช่คำแนะนำให้ซื้อหรือขาย'))]; };

const TITLE = { plan: 'AI วิเคราะห์', wave: 'นับคลื่น Elliott', ind: 'อินดิเคเตอร์', lab: 'AI Lab' }, VIEW = { plan, wave, ind, lab, fork, twin, heat, bt, quiz, lot, match, keys, csv: csvView, about };
window.Panel = { LAB, words, team, chance, said, fate, readCsv, csv, findClaude, title: v => TITLE[v] || (MENU.find(m => m[0] === v) || [0, ''])[1], view: v => VIEW[v]() };
})();
