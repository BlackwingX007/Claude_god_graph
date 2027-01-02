/* panel.js — เนื้อหาแผงรายละเอียดทุกหน้า: แผน, นับคลื่น, อินดิเคเตอร์, AI Lab, อ่านไฟล์ CSV และคุยกับ Claude
 * ทุกข้อความใส่ด้วย textContent (ผ่าน App.el) จึงไม่มีข้อมูลจากไฟล์หรือจาก Claude ถูกตีความเป็น HTML
 */
(function () {
'use strict';
const E = window.Engine, { Live, News, Mind } = window, LAB = ['lab', 'pick', 'radar', 'ring', 'note', 'news', 'proof', 'since', 'share', 'fork', 'twin', 'heat', 'bt', 'quiz', 'lot', 'match', 'csv', 'keys', 'about'];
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
  if (A.time) T.time = clock(A.time); if (A.far) T.reach = range(A.far);
  if (r.line) T.trend = `เส้นขา${up(r.line.dir)}ผ่าน ${r.line.hit} จุด ตอนนี้เส้นอยู่ที่ ${tx(r.line.at(r.end))}`;
  if (r.rsi) T.rsi = `${r.rsi.v.toFixed(1)} ${mood(r.rsi.v)}` + r.rsi.big.map(b => ` · กราฟ ${App.tfName(b.sec, 1)} ${b.v.toFixed(0)}`).join('') + (l => l && l.s ? ` · แรงของกราฟ ${App.tfName(l.tf, 1)} ระดับนี้ ราคามักไปต่อทาง${up(l.s)} (ถูก ${l.p}%)` : '')(lean(r)) + (hint(A) ? ' · ' + hint(A).t : '');
  const p = A.plan, g = r.gone; T.plan = p ? (p.now ? `RSI ปิดที่ ${p.rsi.toFixed(1)} แรง${p.s > 0 ? 'ซื้อ' : 'ขาย'}สุดขั้ว ${p.against ? 'แต่สวนทิศ 28 วัน' : (p.wind ? 'และไปทางเดียวกับทิศ 28 วัน ' : '') + `จึง${p.s > 0 ? 'ซื้อ' : 'ขาย'}ตาม`}ที่ ${tx(p.entry)} เป้าคือ 2 และ 5 เท่าของความเสี่ยง` : `รอ ${side(p.s)} ที่ ${tx(p.entry)} กลาง${p.kind === 'gap' ? ' FVG' : p.s > 0 ? ' Demand' : ' Supply'} เป้าไกลคือ ${p.tpk === '3R' ? '3 เท่าของความเสี่ยง' : p.tpk + ' ' + tx(p.tp2)}`)
    : r.dear ? `มีจุดเข้า ${side(r.dear.s)} ที่ ${tx(r.dear.entry)} ผ่านเกณฑ์ แต่ค่าเทรดกิน ${pct(App.tight(r.dear))} ของระยะ SL จึงไม่นับเป็นแผน รอก่อนดีกว่า` : g ? `แผน ${side(g.p.s)} ที่ ${tx(g.p.entry)} ${{ ran: g.p.now ? 'ราคาวิ่งเลยไปแล้ว ไม่ไล่' : 'วิ่งไปถึงเป้าแล้ว', hit: 'ถูกแตะไปแล้ว', sl: 'โดน SL ไปแล้ว' }[g.how]} ในแท่งที่ยังไม่ปิด รอแท่งนี้ปิดก่อน` : skipped(r) ? `RSI ถึงเกณฑ์ ${side(skipped(r).s)} แต่สวนทิศ 28 วัน จึงข้าม รอก่อนดีกว่า` : r.deep ? `RSI ถึงเกณฑ์ ${side(r.deep.s)} แต่ราคาแกว่งแรงเกินไป SL ต้องห่าง ${pct(r.deep.part)} จึงข้าม รอก่อนดีกว่า` : 'ยังไม่มีแผนที่ผ่านเกณฑ์ รอก่อนดีกว่า';
  return T;
}
const skipped = r => r.plans.find(p => p.against), blow = w => `${w.s > 0 ? 'ขึ้น' : w.s < 0 ? 'ลง' : 'เท่าเดิม'} ${sg(w.k * 100, 1)}%`;      // แผนตามแรงที่ถูกข้ามเพราะสวนทิศ 28 วัน · ทิศ 28 วันเป็นข้อความ
const mood = v => v >= E.RSI.top ? 'แรงซื้อสุดขั้ว' : v > 60 ? 'แรงซื้อนำ' : v >= 40 ? 'แรงซื้อกับแรงขายพอๆ กัน' : v > E.RSI.low ? 'แรงขายนำ' : 'แรงขายสุดขั้ว';
function hint(A) {                                             // อีกนิดเดียวจะเกิดแผนตามแรง: ต้องปิดแท่งที่ราคาไหน (บอกเฉพาะเมื่อห่างไม่เกิน 3 ATR) และทิศ 28 วันไปด้วยกันไหม
  const r = A.r, q = r.rsi, w = A.wind; if (!q || q.v >= E.RSI.top || q.v <= E.RSI.low) return null; const near = p => Math.abs(p - r.c) <= 3 * r.atr, bar = A.mid ? 'แท่งนี้' : 'แท่งหน้า';
  const s = near(q.up) ? 1 : near(q.down) ? -1 : 0; return s ? { t: s > 0 ? `ถ้า${bar}ปิดเหนือ ${tx(q.up)} RSI จะถึง ${E.RSI.top}` : `ถ้า${bar}ปิดใต้ ${tx(q.down)} RSI จะลงถึง ${E.RSI.low}`, then: w && w.s === -s ? ` แต่ทิศ 28 วันเป็นขา${w.s > 0 ? 'ขึ้น' : 'ลง'} จึงยังไม่ใช่แผน` : ' แล้วจะมีแผนตามแรง' } : null;
}
/* สัญญาณทิศเดียวที่สอบผ่าน (ทอง BTC ETH): RSI ของกราฟใหญ่กว่าปิดเกิน 70 หรือต่ำกว่า 30 แล้วราคาไปต่อทางเดิม 4 ATR ก่อนสวนกลับเท่ากัน
 * LEAN = ขนาดแท่ง: [กราฟใหญ่กว่า, ถูกกี่ใน 100 ครั้ง] ปี 2024–2026 แท่ง 5 นาที 55.4 ±2.1 (7,864 ครั้ง) แท่ง 15 นาที 1 และ 4 ชั่วโมงรวมกัน 57.5 ±3.0 (3,574 ครั้ง)
 * เลือกจาก 23 แบบบนราคาก่อนปี 2024 ของ 10 ตัว (53.7 ±1.7) แต่ทองช่วงนั้นได้แค่ 50.5 · อีก 40 เหรียญ 52.1 ±2.6 หุ้น 49.3 ±2.8 จึงไม่ใช้กับสองกลุ่มนั้น */
const LEAN = { 300: [3600, 55], 900: [3600, 57], 3600: [14400, 57], 14400: [86400, 57] };
const lean = r => { const L = cls() === 'main' && LEAN[App.S.tf], b = L && r && r.rsi && r.rsi.big.find(x => x.sec === L[0]); return b ? { s: b.v >= 70 ? 1 : b.v <= 30 ? -1 : 0, v: b.v, tf: L[0], p: L[1] } : null; };
function trust(A) {                                            // ทิศที่เชื่อได้ตอนนี้ในหน้าแผน
  const R = SCORE[cls()], l = lean(A.r), nm = l && App.tfName(l.tf, 1), up = l && l.s > 0; if (!R) return ''; const c = ['trend', 'bos', 'choch'].map(k => (five() ? R.call5 : R.call)[k][0]), lo = Math.min(...c).toFixed(0), hi = Math.max(...c).toFixed(0);
  return el('section', {}, h3('ทิศตอนนี้เชื่อได้แค่ไหน'), P(!l ? cls() === 'main' ? 'แท่งขนาดนี้ยังไม่มีสัญญาณบอกทิศที่สอบผ่าน' : `${cls() === 'stock' ? 'หุ้น' : 'เหรียญกลุ่มนี้'}ยังไม่มีป้ายไหนบอกทิศได้ดีกว่าโยนเหรียญ` : l.s ? `RSI กราฟ ${nm} ปิดที่ ${l.v.toFixed(1)} แรง${up ? 'ซื้อ' : 'ขาย'}สุดขั้ว ที่สอบมาราคาไปต่อทาง${up ? 'ขึ้น' : 'ลง'}ถูก ${l.p}% โยนเหรียญได้ 50%` + (App.S.sym === 'xau' ? ' แต่ทองก่อนปี 2024 ได้แค่ 50%' : '') : `ยังไม่มีทิศที่เชื่อได้ ต้องรอ RSI กราฟ ${nm} ปิดเกิน 70 หรือต่ำกว่า 30 ตอนนี้ ${l.v.toFixed(1)}`),
    sm(`เทรนด์ BOS และ CHoCH ที่เห็นบนกราฟ สอบกับ${R.on} แล้วบอกทางถูก ${lo === hi ? lo : lo + '–' + hi}% พอๆ กับโยนเหรียญ ใช้ดูโครงสร้างได้ แต่ไม่พอเป็นเหตุผลให้เข้า`), el('div', { class: 'row', style: 'margin-top:10px' }, btn('ดูว่าอะไรแม่นจริง', () => App.open('proof'))));
}
// วัน สัปดาห์ เดือน ปี: ชื่อช่วงก่อนหน้า และชื่อแถวในตาราง
const UNIT = { D: ['วัน', 'เมื่อวาน'], W: ['สัปดาห์', 'สัปดาห์ก่อน'], M: ['เดือน', 'เดือนก่อน'], Y: ['ปี', 'ปีก่อน'] }, WDAY = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์'];
const prevName = q => q.u !== 'D' ? UNIT[q.u][1] : q.cur.p - q.pre.p === 86400 ? 'เมื่อวาน' : 'วัน' + WDAY[new Date(q.pre.p * 1000).getUTCDay()];      // วันจันทร์ของทองเทียบกับวันศุกร์
function clock(X) {                                            // ประโยคเดียวของตัวละครไทม์ไลน์
  if (!X.span.length) return 'แบ่งช่วงเวลาไว้บนกราฟ แต่ข้อมูลย้อนหลังไม่ครบพอจะบอกแนวของช่วงก่อนหน้า';
  const pos = q => q.c > q.hi.p ? 'เหนือกรอบ' : q.c < q.lo.p ? 'ต่ำกว่ากรอบ' : 'ในกรอบ'; return X.span.map(q => `${prevName(q)} ${tx(q.lo.p)}–${tx(q.hi.p)}`).join(' · ') + ' ตอนนี้อยู่' + X.span.map(q => pos(q) + (q.u === 'D' ? prevName(q) : UNIT[q.u][1])).join(' และ');
}
function holds(X) {                                            // เส้นของวันก่อน/สัปดาห์ก่อนเชื่อได้แค่ไหน จากแท่งจริงที่ปิดแล้ว
  const L = X.ny ? [] : X.span.map(q => ({ w: { D: 'วัน', W: 'สัปดาห์' }[q.u], on: q.u === 'D' && App.sym().off ? 'ทำการ' : '', h: (q.u === 'D' || q.u === 'W') && App.held(q.u) })).filter(x => x.h && x.h.n >= 30); if (!L.length) return '';
  const odd = L.flatMap(({ w, h }) => [[1, h.up], [-1, h.dn]].filter(([, [n, k]]) => n && Math.abs(k / n - 0.5) > 2.73 * Math.sqrt(0.25 / n)).map(([s, [n, k]]) => (s > 0 ? 'ผ่านสูง' : 'หลุดต่ำ') + w + 'ก่อนแล้ว' + (k / n > 0.5 ? 'ไปต่อ' : s > 0 ? 'ปิดกลับลงมา' : 'ปิดกลับขึ้นมา') + 'บ่อยกว่าโยนเหรียญ'));      // 2.73 = 95% เมื่อดูพร้อมกัน 8 ตัวเลข
  const of = ([n, k]) => n < 30 ? `${k} ครั้ง` : pct(k / n);
  return [P(odd.length ? odd.join(' และ') + ' นอกนั้นไปต่อหรือกลับพอๆ กัน' : 'ราคาผ่านเส้นพวกนี้แล้วไปต่อหรือกลับ พอๆ กับโยนเหรียญ ใช้เป็นจุดสังเกต ไม่ใช่สัญญาณเข้า'),
    ...L.map(({ w, on, h }) => sm(`${num(h.n)} ${w}${on}ที่ผ่านมา ผ่านสูง${w}ก่อน ${num(h.up[0])} ครั้ง ปิด${w}เหนือเส้น ${of(h.up)} · หลุดต่ำ${w}ก่อน ${num(h.dn[0])} ครั้ง ปิด${w}ใต้เส้น ${of(h.dn)}`))];
}
function calendar(A) {                                         // ตารางแนวของวัน/สัปดาห์ในหน้าแผน
  const X = A.time, S = App.S, D = App.sym().dec; if (!X) return ''; const J = X.jump, now = X.span.length ? X.span[0].c : A.r.c, st = (q, s) => [s > 0 ? 'ยังไม่ผ่าน' : 'ยังไม่หลุด', s > 0 ? 'ผ่านขึ้นไปแล้วกลับลงมา' : 'หลุดลงไปแล้วกลับขึ้นมา', s > 0 ? 'ราคาอยู่เหนือแนวนี้' : 'ราคาอยู่ใต้แนวนี้'][q.st];
  const row = (n, k, p, t) => el('tr', {}, el('td', {}, n, ' ', el('span', { class: 'dim small' }, k), t ? el('small', { class: 'dim' }, t) : ''), el('td', {}, tx(p)), el('td', { class: 'dim small' }, sg(p - now, D)));
  const K = { D: ['PDH', 'PDL'], W: ['PWH', 'PWL'], M: ['PMH', 'PML'], Y: ['PYH', 'PYL'] }, rows = X.span.flatMap(q => [row('สูง' + prevName(q), K[q.u][0], q.hi.p, st(q.hi, 1)), row('ต่ำ' + prevName(q), K[q.u][1], q.lo.p, st(q.lo, -1)), q.open ? row(`เปิด${UNIT[q.u][0]}นี้`, '', q.open.p) : '']).concat(J ? row('ปิดรอบก่อน', '', J.p, `ตลาดเปิด${J.pc < 0 ? 'ต่ำ' : 'สูง'}กว่านี้ ${pct(Math.abs(J.pc), 1)}${J.k < 0.25 ? '' : J.done ? ' ปิดช่องแล้ว' : ' ยังไม่กลับมาปิดช่อง'}`) : '');
  const T = App.above().filter(x => x.dir != null).map(x => `กราฟ${x.tf === 86400 ? 'วัน' : 'สัปดาห์'} ${x.dir > 0 ? 'ขาขึ้น' : x.dir < 0 ? 'ขาลง' : 'ไม่ชัด'}`).concat(A.wind ? '28 วัน' + blow(A.wind) : []), u = S.tf < 86400 ? 'วันและสัปดาห์' : S.tf < 604800 ? 'สัปดาห์และเดือน' : 'เดือนและปี';
  const cut = App.group() === 'stock' ? 'ses' : 'cut', opt = (v, t) => el('button', { 'aria-pressed': S[cut] === v, onclick: () => { if (S[cut] === v) return; S[cut] = v; App.save(); App.ai({ quick: true, stay: true }); } }, t), pick = S.tf < 86400 && S.sym !== 'csv';
  return el('section', {}, h3('แนวของ' + u), T.length ? P('ทิศใหญ่จากแท่งที่ปิดแล้ว: ' + T.join(' · ')) : '', rows.length ? el('table', { class: 'cal' }, rows) : P('ข้อมูลย้อนหลังตรงนี้ไม่ครบช่วงก่อนหน้า จึงยังไม่มีแนวให้ดู'), X.span.some(q => q.u === 'D' && q.cur.p - q.pre.p > 86400) ? sm(`เทียบกับ${prevName(X.span[0])} เพราะ${{ gold: 'ตลาดทองหลักปิดหลังจากนั้น', stock: 'ตลาดหุ้นสหรัฐปิดหลังจากนั้น' }[App.group()] || 'หลังจากนั้นไม่มีราคา'}`) : '', holds(X),
    pick ? [el('div', { class: 'seg', role: 'group', 'aria-label': 'เวลาตัดวัน', style: 'margin-top:8px' }, opt('utc', 'ตัดวัน 07:00'), opt('ny', App.group() === 'stock' ? 'เฉพาะตลาดเปิด' : 'ตัดวันตามนิวยอร์ก')), sm(X.ny && App.group() === 'stock' ? 'นับเฉพาะช่วงตลาดหุ้นสหรัฐเปิด 9:30–16:00 น. นิวยอร์ก (21:30–04:00 น. ไทย หน้าร้อนเร็วขึ้นหนึ่งชั่วโมง) แบบเดียวกับสูงต่ำของวันที่เว็บหุ้นแสดง' : X.ny ? 'วันใหม่เริ่มตอนตลาดนิวยอร์กปิด (04:00 หรือ 05:00 น. ไทย แล้วแต่ฤดู) ตรงกับโบรก MT4 MT5 ที่เซิร์ฟเวอร์เป็น GMT+2/+3' + (S.sym === 'xau' ? ' และไม่นับราคาช่วงที่ตลาดทองหลักปิด' : '') : 'วันใหม่เริ่ม 07:00 น. ไทย เหมือนแท่งวันของ Binance' + (App.group() === 'stock' ? ' รวมราคานอกเวลาตลาดเปิดด้วย' : ' ถ้าแท่งวันใน MT4 MT5 ของคุณเริ่ม 04:00 หรือ 05:00 น. ไทย ให้เลือกตามนิวยอร์ก'))] : '');
}
function crew(A) {
  const L = el('ul', { class: 'team' }); for (const k of ['swing', 'time', 'liq', 'zone', 'fibo', 'gap', 'trend', 'rsi', 'reach', 'plan']) if (A.text[k]) L.append(el('li', {}, el('button', { id: 'say-' + k, class: A.ready || A.said.has(k) ? '' : 'wait', 'aria-pressed': App.show.focus === k, onclick: () => { const s = App.show; if (s.busy) s.finish(); s.focus = s.focus === k ? null : k; s.ch.kick(); for (const b of L.querySelectorAll('button')) b.setAttribute('aria-pressed', b.id === 'say-' + s.focus); } }, App.face(k, 32), el('span', {}, el('b', {}, App.TEAM[k].name), el('br'), A.text[k]))));
  return L;
}
const said = k => { const b = document.getElementById('say-' + k); if (b) b.classList.remove('wait'); };
const fate = () => { const f = document.getElementById('fate'), t = App.track(); if (f) { f.textContent = t ? App.FATE[t.st](t) : ''; f.hidden = !t; } };

/* ---------- กรอบราคา (วิธีคิดกับผลสอบอยู่ใน lab.js) ----------
 * รอบของหุ้นจบตอนตลาดหุ้นปิด ของทองตอนตลาดทองหลักปิด ของเหรียญตอนขึ้นวันใหม่ 07:00 น. · HELD = ตั้งกรอบไว้ 8 ใน 10 ครั้ง จบในกรอบจริงกี่ % เมื่อดูไปกี่วัน */
const LAST = { stock: 'ตลาดปิด', gold: 'ตลาดทองปิด', coin: '' }, HELD = { stock: { 1: 77.5, 5: 79.6, 20: 79.2, 60: 80.9 }, gold: { 1: 82.4, 5: 81.7 }, main: { 1: 79.4, 7: 77.7 }, alt: { 1: 80, 7: 80.1 } }, kindR = () => App.group() === 'coin' ? cls() : App.group();
const nDay = R => `${R.days} วัน${R.g === 'coin' ? '' : 'ทำการ'}`, till = R => R.days > 1 ? `ภายใน ${nDay(R)}` : `ก่อน${LAST[R.g]} ${App.when(R.end)} น.`, likely = (v, R) => R.days > 7 && v < 0.02 ? 'ไม่ถึง 10%' : v < 0.01 ? 'ไม่ถึง 1%' : v > 0.99 ? 'แทบแน่นอน' : pct(v), wide = ({ R, c }, q) => `${tx(R.at(c, -q))}–${tx(R.at(c, q))}`;
const ahead = (Z, short) => { const R = Z.R, at = `${App.when(R.end)} น.`; return (R.days > 1 ? `อีก ${nDay(R)}` : !short || R.g === 'coin' ? `ถึง${LAST[R.g]} ${at} ` : R.g === 'stock' && E.rth(R.now) && R.end - R.now > 23400 ? 'ถึงตลาดปิดรอบหน้า' : `ถึง${LAST[R.g]}`) + (short ? `น่าจะอยู่ ${wide(Z, R.q8)}` : `ราคาน่าจะอยู่ระหว่าง ${wide(Z, R.q8)} ราว 8 ใน 10 ครั้ง`); };
const range = Z => ahead(Z) + ' บอกระยะ ไม่ได้บอกทิศ';
const kept = () => {
  if (!App.framed()) return ''; const m = App.ranged(), g = m.o.g, L = E.tides(m.D, m.o).filter(x => x.full && x.end <= App.S.time), n = L.filter(x => x.ok).length; if (L.length < 10) return '';
  return `${{ stock: 'หุ้นตัวนี้', gold: 'ทอง', coin: App.sym().tab }[g]} ${L.length} วัน${g === 'coin' ? '' : 'ทำการ'}ล่าสุด${g === 'coin' ? 'จบวัน' : 'ปิด'}ในกรอบ ${n} วัน (${pct(n / L.length)}) เมื่อวางกรอบไว้ตั้งแต่${{ stock: 'ตลาดปิดวันก่อนหน้า', gold: 'ตลาดทองปิดวันก่อนหน้า', coin: 'ต้นวัน' }[g]}`;
};
// ผลสอบของกรอบแต่ละช่วงเวลา (กี่วันข้างหน้า) กับของโอกาสแตะ เทียบกับแนวจริงที่แอปวาดเอง
const PROOF = (T => ({
  stock: { 1: 'สอบกับหุ้น 79 ตัวบน Binance ก.ย.–ธ.ค. 2026 ปิดในกรอบจริง 77.5% ของครั้ง' + T(37, 78), 5: 'สอบกับหุ้นใน S&P 500 ปี 2020–2026 ปิดในกรอบจริง 79.6% ของครั้ง หุ้น 79 ตัวบน Binance ปี 2026 ได้ 79.2%' + T(39, 78), 20: 'สอบกับหุ้นใน S&P 500 ปี 2020–2026 ปิดในกรอบจริง 79.2% ของครั้ง หุ้น 79 ตัวบน Binance ปี 2026 ได้ 78.8%' + T(40, 77), 60: 'สอบกับหุ้นใน S&P 500 ปี 2020–2026 ปิดในกรอบจริง 80.9% ของครั้ง' },
  gold: { 1: 'สอบกับทองบน Binance ปี 2026 จบในกรอบจริง 82.4% ของครั้ง เหรียญทอง PAXG ปี 2024–2025 ได้ 82.0%' + T(29, 73), 5: 'สอบกับทองบน Binance ปี 2026 จบในกรอบจริง 81.7% ของครั้ง เหรียญทอง PAXG ปี 2024–2025 ได้ 83.2%' + T(30, 71) },
  main: { 1: 'สอบกับ BTC ETH ปี 2024–2026 จบในกรอบจริง 79.4% ของครั้ง' + T(34, 75), 7: 'สอบกับ BTC ETH ปี 2024–2026 จบในกรอบจริง 77.7% ของครั้ง' + T(40, 73) },
  alt: { 1: 'สอบกับอีก 35 เหรียญ ปี 2024–2026 จบในกรอบจริง 80.0% ของครั้ง' + T(35, 76), 7: 'สอบกับอีก 35 เหรียญ ปี 2024–2026 จบในกรอบจริง 80.1% ของครั้ง' + T(36, 75) } }))((a, b) => ` แนวที่บอกว่ามีโอกาสแตะ 30–40% แตะจริง ${a}% ที่บอก 70–80% แตะจริง ${b}%`);
const warnR = R => R.g === 'stock' ? ' แอปไม่รู้วันประกาศงบ วันแบบนั้นราคาอาจกระโดดเลยกรอบไปไกล' : R.ev.length ? ` กรอบนี้กางเผื่อข่าว ${[...new Set(News.from(R.now, R.end).filter(q => R.ev.includes(q.t)).map(q => q.k))].join(' ')} ที่จะออกในช่วงนี้แล้ว` : ' ข่าวที่ไม่ได้นัดไว้ล่วงหน้า แอปไม่รู้ ราคาอาจไปไกลกว่ากรอบ';
function rungs(A, c) {                                         // แนวที่วาดไว้บนกราฟ เรียงจากบนลงล่าง ราคาเท่ากันรวมเป็นแถวเดียว · โซนนับจากขอบที่ใกล้ราคา
  const k = A.pick, p = A.plan, X = A.time, M = new Map(), near = z => z && (c > z.top ? z.top : c < z.bot ? z.bot : c), add = (n, v, own) => { if (v == null) return; const t = tx(v), r = M.get(t) || M.set(t, { t, p: v, n: [] }).get(t); if (!r.n.includes(n)) r.n.push(n); r.own = r.own || own; };
  if (p && !p.now) add('เข้า', p.entry, 1);                     // SL กับ TP ไม่ใส่ เพราะแผนต้องดูว่าอันไหนมาก่อน ไม่ใช่แค่แตะหรือไม่แตะ (ดูตารางสถิติของแผน)
  add('BSL', k.bsl && k.bsl.p); add('SSL', k.ssl && k.ssl.p); add('Supply', near(k.sup)); add('Demand', near(k.dem)); add('FVG', near(k.gd)); add('FVG', near(k.gu));
  if (X) { for (const q of X.span) { add(`P${q.u}H`, q.hi.p); add(`P${q.u}L`, q.lo.p); } if (X.jump && X.jump.k >= 0.25 && !X.jump.done) add('ปิดรอบก่อน', X.jump.p); }
  return [...M.values()].sort((a, b) => b.p - a.p);
}
function farRows(A) {
  const Z = App.around(), g = App.group(); if (!Z) return [h3('ราคาจะไปได้ไกลแค่ไหน'), P(`ราคาก่อนหน้านี้มีไม่ครบ ${g === 'gold' || g === 'coin' && App.S.tf > 3600 ? 60 : 20} วัน จึงยังบอกกรอบไม่ได้`)];
  const { R, c } = Z, now = tx(c), td = (t, k) => el('td', { class: k || '' }, t), row = r => el('tr', {}, td(r.n.join(' ')), td(r.t), td(sg((r.p / c - 1) * 100, 1) + '%', 'dim small'), td(r.t === now ? 'ถึงแล้ว' : likely(R.touch(r.p, c), R)));
  const L = rungs(A, c).filter(r => r.own || R.touch(r.p, c) >= 0.02), up = L.filter(r => r.p > c), me = el('tr', { class: 'here' }, td('ตอนนี้'), td(now), td(''), td(''));
  return [h3('ราคาจะไปได้ไกลแค่ไหน'), P(R.days > 1 ? `อีก ${nDay(R)} (ถึง ${App.when(R.end, 1)}) ราคาน่าจะอยู่ระหว่าง ` : `ถึง${LAST[g]} ${App.when(R.end)} น. ราคาน่าจะอยู่ระหว่าง `, el('b', {}, wide(Z, R.q8)), ' ราว 8 ใน 10 ครั้ง และแคบกว่านั้นคือ ', el('b', {}, wide(Z, R.q5)), ' ราวครึ่งหนึ่งของครั้ง'),
    L.length ? el('table', { class: 'far' }, el('tr', {}, ['แนว', 'ราคา', 'ห่าง', 'โอกาสแตะ'].map(t => el('th', {}, t))), up.map(row), me, L.slice(up.length).map(row)) : '', sm(`โอกาสแตะคือโอกาสที่ราคาไปถึงแนวนั้น${till(R)} คิดจากระยะห่าง แรงแกว่งล่าสุดของ${{ stock: 'หุ้นตัวนี้', gold: 'ทอง', coin: 'เหรียญนี้' }[g]} และเวลาที่เหลือ บอกว่าไปได้ไกลแค่ไหน ไม่ได้บอกว่าจะขึ้นหรือลง`),
    sm(PROOF[kindR()][R.days] + warnR(R)), kept() ? sm(kept()) : ''];
}
const farBox = A => App.framed() ? el('section', { id: 'far' }, farRows(A)) : '', farNow = () => { const b = document.getElementById('far'), A = App.A, s = document.getElementById('say-reach'); if (!b || !A || A.kind !== 'ai') return; b.replaceChildren(...farRows(A)); if (s && A.text.reach) s.lastChild.lastChild.textContent = A.text.reach; };      // แท่งปิดทีไรคิดใหม่จากราคาล่าสุด

/* ---------- สถิติ ---------- */
const net = (T, key) => E.stats(T.map(x => ({ r: x[key] - App.cost(x.entry) / x.risk })), 'r'), hit1 = T => T.filter(x => x.t1 >= 0).length / (T.length || 1);
/* ผลสอบของแผนแต่ละแบบ แยกตามขนาดแท่ง: [ไม้, ถึงเป้า, R เฉลี่ย, ค่าคลาดเคลื่อน, ATR ÷ ระยะ SL เฉลี่ย, โดน SL, ปิดแล้วเหลือกำไร, ถือกี่แท่ง (ค่ากลาง), BTC [ไม้, ถึงเป้า], ทอง [ไม้, ถึงเป้า]]
 * R เฉลี่ยหัก funding จริงของ Binance กับราคาคลาดที่วัดจากการซื้อขายจริงแล้ว ยังไม่หักค่าธรรมเนียมหรือสเปรด (odds() หักให้ตามที่ตั้งไว้)
 * rsi = ตามแรงปิดที่ TP1 (2R) · rsi2 = ตามแรงถือถึง TP2 (5R) · wait = รอย่อหรือเด้งปิดที่ TP1 · ถือไม่เกิน 288 แท่ง ครบแล้วยังไม่ถึงไหนปิดที่ราคาตอนนั้น
 * เลือกกฎจากราคาก่อนปี 2024 · ระยะ SL 4 ATR กับการตัดแผนขายที่ SL ห่างเกิน 15% เลือกใหม่ 27 ธ.ค. 2026 หลังหักค่าธรรมเนียมให้ถูก · ตัวเลขในตารางมาจากช่วงที่ไม่ได้ใช้เลือกกฎ ใช้ engine.js ตัวเดียวกับหน้านี้
 *   เทียบกับตัวทดสอบที่เขียนแยกอีกชุดแล้ว 157,359 ไม้ที่เข้าเวลาเดียวกัน (99.7%) ทิศ ราคา และผลแพ้ชนะตรงกันทุกไม้
 *   BTC ETH ม.ค. 2024 – ธ.ค. 2026 · ทองคือ PAXG ถึง 8 ม.ค. 2026 แล้วต่อด้วย XAUUSDT · ทีละไม้ ลำดับ SL กับ TP ตัดสินด้วยแท่ง 5 นาที
 * แท่ง 1 นาทีสอบกับ BTC ETH ม.ค.–ก.พ. และ มิ.ย.–ก.ค. 2023 · ค่าคลาดเคลื่อนจัดกลุ่มรายสัปดาห์ เพราะไม้ในสัปดาห์เดียวกันมักชนะหรือแพ้พร้อมกัน · แก้กฎใน engine.js แล้วต้องสอบใหม่
 * alt = อีก 40 เหรียญ ม.ค. 2024 – ธ.ค. 2026 · stock = หุ้นกับกองทุนสหรัฐ 79 ตัวที่มีสัญญาบน Binance ตั้งแต่เปิดซื้อขาย (ม.ค. 2026 เป็นต้นมา) – ธ.ค. 2026 ปรับราคาแตกพาร์แล้ว ทั้งสองชุดไม่มีแท่ง 1 นาที */
const ODDS = { main: {
  rsi: { 60: [1093, 0.322, -0.0277, 0.0495, 0.25, 0.6331, 0.3358, 22, [556, 0.3094]], 300: [3247, 0.3237, 0.0274, 0.0275, 0.25, 0.6098, 0.3539, 39, [1086, 0.3333], [1018, 0.3251]], 900: [1062, 0.3531, 0.1604, 0.0479, 0.25, 0.5697, 0.4105, 50, [367, 0.3433], [308, 0.3961]], 3600: [369, 0.4092, 0.2907, 0.086, 0.25, 0.5312, 0.458, 44, [130, 0.3923], [110, 0.4182]], 14400: [132, 0.4545, 0.3792, 0.1417, 0.25, 0.5, 0.4848, 49, [44, 0.3864], [48, 0.5]], 86400: [19, 0.5263, 0.51, 0.3006, 0.25, 0.4211, 0.5789, 34] },
  rsi2: { 60: [846, 0.1206, -0.0938, 0.0765, 0.25, 0.7612, 0.2069, 41, [432, 0.1134]], 300: [2530, 0.1103, 0.0426, 0.0432, 0.25, 0.7, 0.2549, 61, [864, 0.1181], [794, 0.1134]], 900: [832, 0.1238, 0.2445, 0.086, 0.25, 0.6526, 0.3137, 89, [291, 0.11], [236, 0.161]], 3600: [265, 0.1623, 0.4214, 0.1552, 0.25, 0.6302, 0.3547, 102, [93, 0.1398], [81, 0.1852]], 14400: [88, 0.1818, 0.7263, 0.2695, 0.25, 0.5909, 0.3864, 103], 86400: [14, 0.4286, 1.2424, 0.6724, 0.25, 0.5714, 0.4286, 86] },
  wait: { 60: [4970, 0.304, -0.2403, 0.0353, 0.878, 0.6946, 0.294, 4, [2230, 0.3117]], 300: [11993, 0.3335, -0.0635, 0.0151, 0.938, 0.6642, 0.3304, 5, [4091, 0.3268], [4098, 0.337]], 900: [3484, 0.3542, 0.0372, 0.0241, 0.975, 0.6449, 0.3545, 5, [1194, 0.3568], [1101, 0.3669]], 3600: [882, 0.356, 0.057, 0.0454, 0.978, 0.6429, 0.356, 4, [307, 0.3779], [266, 0.3797]], 14400: [210, 0.3429, 0.0211, 0.106, 0.937, 0.6571, 0.3429, 6, [79, 0.3544], [59, 0.3051]], 86400: [43, 0.3488, 0.0188, 0.2227, 1.019, 0.6512, 0.3488, 4] }
}, alt: {
  rsi: { 300: [39128, 0.3195, 0.0115, 0.0226, 0.25, 0.6248, 0.3533, 44], 900: [13302, 0.3173, 0.0301, 0.0398, 0.25, 0.6131, 0.3633, 49], 3600: [3999, 0.3466, 0.0985, 0.0706, 0.25, 0.5989, 0.3821, 49], 14400: [1083, 0.3675, 0.126, 0.0877, 0.25, 0.6048, 0.3869, 38], 86400: [191, 0.2775, -0.2023, 0.1559, 0.25, 0.7173, 0.2827, 33] },
  rsi2: { 300: [30606, 0.093, 0.0104, 0.0358, 0.25, 0.7026, 0.2635, 73], 900: [10667, 0.0996, 0.0517, 0.0656, 0.25, 0.6927, 0.2765, 82], 3600: [3160, 0.1146, 0.177, 0.1123, 0.25, 0.6703, 0.3044, 76], 14400: [851, 0.1222, 0.0997, 0.1426, 0.25, 0.7203, 0.2609, 76], 86400: [160, 0.1125, -0.3631, 0.1683, 0.25, 0.875, 0.125, 52] },
  wait: { 300: [149398, 0.3376, -0.0204, 0.0064, 0.964, 0.6614, 0.3382, 5], 900: [45909, 0.3423, 0.0092, 0.0118, 0.995, 0.6566, 0.3432, 5], 3600: [11630, 0.348, 0.0384, 0.0216, 0.979, 0.6493, 0.3502, 5], 14400: [2705, 0.3338, -0.0017, 0.0406, 0.981, 0.6647, 0.3353, 5], 86400: [352, 0.2983, -0.1159, 0.0937, 0.93, 0.7017, 0.2983, 8] }
}, stock: {
  rsi: { 300: [17018, 0.2861, -0.0903, 0.0284, 0.25, 0.6382, 0.3325, 33], 900: [5876, 0.2818, -0.0481, 0.035, 0.25, 0.6307, 0.3456, 41], 3600: [1915, 0.2799, -0.1066, 0.0748, 0.25, 0.6783, 0.3112, 49], 14400: [588, 0.2993, -0.052, 0.114, 0.25, 0.6684, 0.3248, 38], 86400: [33, 0.1818, -0.4602, 0.1898, 0.25, 0.8182, 0.1818, 24] },
  rsi2: { 300: [13839, 0.0939, -0.1144, 0.0421, 0.25, 0.7349, 0.2275, 55], 900: [4783, 0.0817, -0.0626, 0.054, 0.25, 0.7127, 0.259, 68], 3600: [1519, 0.0652, -0.2126, 0.0915, 0.25, 0.7676, 0.2093, 74], 14400: [466, 0.0773, -0.193, 0.2073, 0.25, 0.7833, 0.1974, 45], 86400: [28, 0.0357, -0.8119, 0.2193, 0.25, 0.9643, 0.0357, 23] },
  wait: { 300: [59266, 0.3153, -0.1452, 0.0093, 0.927, 0.6805, 0.3164, 4], 900: [17648, 0.3311, -0.0439, 0.0185, 0.985, 0.6666, 0.3323, 3], 3600: [4907, 0.3257, -0.0395, 0.0344, 0.958, 0.6743, 0.3259, 3], 14400: [1305, 0.331, -0.0119, 0.0693, 0.892, 0.669, 0.331, 4], 86400: [133, 0.3534, 0.0509, 0.1275, 0.923, 0.6466, 0.3534, 4] }
} };
const cls = s => App.SYM[s || App.S.sym].cls, KIN = { main: 'BTC ETH และทอง', alt: 'เหรียญอื่น', stock: 'หุ้น' };      // ใช้ผลสอบชุดไหน
const KIND = { rsi: 'ตามแรง RSI', wait: 'รอย่อหรือเด้ง' }, kindOf = p => p.now ? 'rsi' : 'wait', weak = p => !E.ready(p), exam = (k, s, tf) => ((ODDS[cls(s)] || {})[k] || {})[tf || App.S.tf];
// โอกาสของแผนแบบ k ณ ตอนนี้ หักค่าเทรดตามระยะ SL จริงของแผน p (ไม่มีแผนใช้ระยะเฉลี่ยของแผนชนิดนั้น) · กราฟที่ไม่ได้สอบไว้นับจากราคาชุดที่เปิดอยู่
function odds(k, p, atr, s, tf) {
  const o = exam(k, s, tf); if (o) return { n: o[0], hit: o[1], avg: o[2] - App.cost(p ? p.entry : App.G.D.c[App.G.end], s) * (p ? 1 / p.risk : o[4] / atr), se: o[3], sl: o[5], won: o[6], hold: o[7], own: o[{ btc: 8, xau: 9 }[s || App.S.sym]] };
  const st = App.study(), T = st.T.filter(x => x.now === (k !== 'wait') && !App.dear(x)), far = k === 'rsi2', q = net(T, far ? 'r2' : 'r1'); return { n: q.n, hit: far ? T.filter(x => x.res === 'tp2').length / (T.length || 1) : hit1(T), sl: T.filter(x => x.res === 'sl' && (far || x.t1 < 0)).length / (T.length || 1), won: q.win, avg: q.avg, se: q.se };
}
// ได้กำไรเกินค่าคลาดเคลื่อน 95% (แท่งเล็กกว่า 15 นาทีใช้เกณฑ์เดียวกับคำว่า "ชัดเจน" ในตาราง) · ขาดทุนเกินค่าคลาดเคลื่อน 95%
const pass = (o, tf) => o.n >= 30 && o.avg > (tf < 900 ? 2.94 : 1.96) * o.se, lose = o => o.n >= 30 && o.avg < -1.96 * o.se;
const paid = () => [900, 3600, 14400, 86400].filter(tf => exam('rsi', null, tf) && ['rsi', 'rsi2'].some(k => pass(odds(k, null, App.atrAt(tf), null, tf), tf)));      // ขนาดแท่งที่แผนตามแรงยังเหลือกำไรหลังหักค่าเทรดที่ตั้งไว้ คิดจากระยะ SL ปกติของตัวนี้ตอนนี้
const chance = p => weak(p) ? p.now ? 'สวนทิศ 28 วัน' : 'ยังไม่ถึงเกณฑ์' : exam(kindOf(p)) ? `โอกาสถึง TP1 ${pct(exam(kindOf(p))[1])}` : '';
const worth = p => { if (weak(p) || !exam(kindOf(p))) return ''; const r = rate({ p, s: App.S.sym, tf: App.S.tf }); return r.ok ? r.far ? 'คุ้มเมื่อถือถึง TP2' : '' : r.bad ? 'สอบแล้วขาดทุน' : 'สอบแล้วยังไม่ชัดว่าได้กำไร'; };
const tiny = s => s.to <= s.from, SHORT = 'ราคาย้อนหลังของแท่งขนาดนี้ยังสั้นเกินจะทดสอบ';
const span = s => { const d = Math.round((s.to - s.from) / 86400); return d > 730 ? `${(d / 365.25).toFixed(1)} ปี` : `${d} วัน`; };
// 1.96 = เกณฑ์ 95% ของแผนเดียว · 2.94 = เกณฑ์ 95% เมื่อสอบพร้อมกัน 15 แบบ (3 แบบ × 5 กรอบเวลา) ผ่านแค่เกณฑ์แรกจึงยังพูดไม่ได้ว่าชัด
const fair = s => { const z = s.avg / s.se; return s.n < 30 ? 'ไม้น้อยเกินจะสรุป' : z < -1.96 ? 'ทำตามทุกไม้แล้วขาดทุน' : z > 2.94 && s.n >= 100 ? 'ทำตามทุกไม้แล้วได้กำไรชัดเจนในช่วงที่สอบ' : z > 1.96 ? 'ทำตามทุกไม้แล้วได้กำไรในช่วงที่สอบ แต่ยังไม่ชัดว่าไม่ใช่โชค' : 'ยังแยกไม่ออกจากการเดาสุ่ม'; };
// 4 = เกณฑ์ 95% เมื่อลองได้ราว 800 แบบ (ร้อยกว่าตัว × 7 กรอบเวลา)
const verdict = s => s.n < 30 ? 'ไม้น้อยเกินจะสรุป' : s.avg + 1.96 * s.se < 0 ? 'ทำตามทุกไม้แล้วขาดทุน' : s.avg - 4 * s.se > 0 ? 'ทำตามทุกไม้แล้วกำไรในช่วงที่ทดสอบ' : s.avg - 1.96 * s.se > 0 ? 'ดูบวก แต่มีให้ลองเป็นร้อยตัว บางตัวย่อมบวกเพราะบังเอิญ' : 'แยกไม่ออกจากการเดาสุ่ม';
// ค่าเทรด: Binance คิดเป็น % ต่อข้าง โบรกคิดเป็นสเปรด ตั้งแยกกันสำหรับทอง เหรียญ และหุ้น
const feeText = () => App.flat() != null ? `สเปรด ${App.flat()}` : `ค่าธรรมเนียม ${App.fee()}% ต่อข้าง`, feeOff = () => `หัก${feeText()}${App.flat() != null ? ' ' : ''}แล้ว`;
function feeBox(id, extra) {
  const S = App.S, g = App.group(), bin = App.venue() === 'bin', own = S.spread[S.sym] != null, set = f => { f(); App.priced(); };
  const opt = (v, t) => el('button', { 'aria-pressed': (v === 'bin') === bin, onclick: () => set(() => { S.venue[g] = v; }) }, t), box = bin ? S.fee : S.spread, key = bin ? g : S.sym;
  return el('div', { class: 'fee' }, el('span', { class: 'dim small' }, 'ค่าเทรด'), el('div', { class: 'seg', role: 'group', 'aria-label': 'เทรดที่ไหน' }, opt('bin', 'Binance'), opt('bro', 'โบรก')),
    el('label', { class: 'spread' }, el('input', { id, type: 'number', inputmode: 'decimal', step: 'any', min: 0, value: bin ? App.fee() : own ? S.spread[S.sym] : '', 'aria-label': bin ? 'ค่าธรรมเนียมต่อข้าง หน่วยเปอร์เซ็นต์' : 'สเปรด หน่วยราคา', onchange: e => set(() => { const v = e.target.value; if (v === '' || !(+v >= 0)) delete box[key]; else box[key] = +v; }) }), bin ? '% ต่อข้าง' : 'สเปรด'), extra || '',
    !bin && !own ? sm('ยังไม่ได้ใส่สเปรด ระหว่างนี้คิดเท่าค่าธรรมเนียมของ Binance') : '');
}
function yearBtn() {
  const d = App.DB[App.S.sym]; if (!App.sym().full || App.S.tf < 300 || App.S.tf >= 86400 || d.first !== d.base.D.t[0] || App.base().src === 'spot' || (d.year || {})[App.S.tf]) return '';
  const b = btn(`ทดสอบทั้งปี (โหลดเพิ่ม ${d.all ? '0' : App.S.sym === 'xau' ? '3.6' : '4.1'} MB)`, async () => { b.disabled = true; try { await App.year(t => b.textContent = t); App.view(); } catch (e) { b.disabled = false; b.textContent = 'โหลดไม่สำเร็จ ลองอีกครั้ง'; } }); return b;
}

/* ---------- เรดาร์: แผนที่ยังเข้าได้ของทุกกราฟ ---------- */
// ผลสอบของแผนชนิดนี้บนแท่งขนาดนี้ หลังหักค่าเทรดตามระยะ SL จริง · ok = ปิดที่ TP1 ได้กำไร หรือ (far) ปิดที่ TP1 ไม่พอค่าเทรดแต่ถือถึง TP2 ได้กำไร · bad = ขาดทุนชัดเจน (หุ้นรวมแท่ง 15 นาทีถึง 4 ชั่วโมงแล้วขาดทุนชัดเจนทุกแผน แท่งที่เฉลี่ยติดลบจึงนับว่าขาดทุน) · ไฟล์ของผู้ใช้ไม่มีผลสอบ
function rate(x) {
  const k = kindOf(x.p); if (!exam(k, x.s, x.tf)) return { hit: 0, avg: 0, ok: false, raw: true }; const get = k => odds(k, x.p, 0, x.s, x.tf), a = get(k), b = k === 'rsi' && !pass(a, x.tf) ? get('rsi2') : null;
  return b && pass(b, x.tf) ? { hit: b.hit, avg: b.avg, ok: true, far: true } : { hit: a.hit, avg: a.avg, ok: pass(a, x.tf), bad: lose(a) && (!b || lose(b)) || App.SYM[x.s].group === 'stock' && a.avg < 0 };
}
const ago = s => { const m = Math.round(s / 60); return m < 1 ? 'ไม่ถึงนาที' : m < 60 ? `${m} นาที` : m < 2880 ? `${Math.floor(m / 60)} ชม.${m % 60 ? ` ${m % 60} นาที` : ''}` : `${Math.floor(m / 1440)} วัน`; };
const nowT = () => App.S.live ? Live.now() : App.S.time, nowPx = () => App.chart.now ? App.chart.now.c : App.G.D.c[App.G.end];      // เวลาและราคาที่เห็นอยู่บนหัวตอนนี้
function beam(x) {                                             // หนึ่งแถว: แตะแล้วไปกราฟนั้น
  const p = x.p, d = App.SYM[x.s].dec, m = v => v.toFixed(d), way = p.s > 0;
  return el('button', { onclick: () => App.visit(x.s, x.tf), class: 'ray' }, badge(side(p.s), p.s), el('span', {}, el('b', {}, `${App.SYM[x.s].tab} ${App.tfName(x.tf, 1)}`),
    el('small', {}, p.now ? `${way ? 'ซื้อ' : 'ขาย'}ตามแรงที่ ${m(p.entry)} แท่งปิดไป ` : `${way ? 'รอซื้อ' : 'รอขาย'}ที่ ${m(p.entry)} ผ่าน ${p.score} จาก 8 ข้อ`, p.now ? el('span', { 'data-t': x.t }, ago(nowT() - x.t)) : ''),
    x.raw ? '' : el('small', { style: 'display:block' }, `${x.far ? 'ถึง TP2' : 'ถึง TP1'} ${pct(x.hit)} เฉลี่ย `, el('span', { class: x.ok ? tone(x.avg) : '' }, sg(x.avg) + 'R'), ' ต่อไม้')), el('span', { class: 'dim ar' }, SVG('<path d="m9 5 7 7-7 7"/>')));
}
const others = () => App.found.L.filter(x => !(x.s === App.S.sym && x.tf === App.S.tf)), beams = L => el('div', { class: 'list' }, L.map(beam));
function near() {                                              // ในหน้าแผน: กราฟอื่นที่มีแผนตอนนี้ ไม่เกินสามแถว
  const F = App.found, L = others().filter(x => x.ok || x.raw); if (!F.n) return [];
  return [h3('แผนที่กราฟอื่นตอนนี้'), L.length ? beams(L.slice(0, 3)) : P('ยังไม่มีกราฟอื่นที่มีแผนซึ่งผลสอบได้กำไร'), btn(L.length > 3 ? `ดูในเรดาร์ทั้งหมด ${L.length} แผน` : 'เปิดเรดาร์', () => App.open('radar'))];
}
const nearBox = () => { const L = near(); return el('section', { id: 'near', hidden: !L.length }, L); };
function radar() {
  const F = App.found, S = App.S, good = F.L.filter(x => x.ok || x.raw), rest = F.L.filter(x => !x.ok && !x.raw), csv = S.sym === 'csv', off = F.off.map(s => App.SYM[s].tab), eye = App.crew().map(s => App.SYM[s].tab).join(' '), choose = () => btn('เลือกตัวที่ให้ดู', () => { Pk.f = 'star'; Pk.q = ''; App.open('pick'); });
  if (!App.armed || off.length && !tried) { tried = true; setTimeout(() => App.arm(true)); }      // เปิดหน้านี้ = ขอให้ดูทุกกราฟ
  return [el('section', {}, !F.n ? P('กำลังไล่ดูทุกกราฟ') : [h3('แผนที่ยังเข้าได้ตอนนี้'), good.length ? beams(good) : P('ตอนนี้ไม่มีกราฟไหนมีแผนที่ผลสอบได้กำไร รอก่อนดีกว่า'), csv ? sm('ไฟล์นี้ไม่มีผลสอบ ผลสอบในแอปมาจากราคาบน Binance เท่านั้น') : sm('เรียงจากกำไรเฉลี่ยในผลสอบ หักค่าเทรดที่ตั้งไว้แล้ว')]),
    rest.length ? el('section', {}, h3('มีแผน แต่ผลสอบไม่ได้กำไรหรือยังไม่ชัด'), F.dear ? sm(`ไม่นับอีก ${F.dear} กราฟที่ค่าเทรดกินเกินครึ่งของระยะ SL`) : '', beams(rest)) : F.dear ? el('section', {}, P(`อีก ${F.dear} กราฟมีจุดเข้าที่ผ่านเกณฑ์ แต่ค่าเทรดกินเกินครึ่งของระยะ SL จึงไม่นับเป็นแผน`)) : '',
    off.length && F.n ? el('section', {}, F.busy ? P(`กำลังโหลดราคาของ ${off.join(' ')}`) : [P(`ยังไม่มีราคาล่าสุดของ ${off.join(' ')}`), btn('ลองโหลดอีกครั้ง', () => App.arm(true))]) : '',
    S.live ? el('div', { class: 'list' }, bellRow('เตือนด้วยเสียง', `เมื่อมีแผนตามแรงเกิดใหม่ที่กราฟไหนก็ได้ตั้งแต่ 15 นาทีขึ้นไป ${STAY}`)) : '',
    el('section', {}, h3('เรดาร์ดูอะไร'), csv ? '' : P(`ตอนนี้ดู ${eye}`), csv ? '' : el('div', { class: 'row', style: 'margin-bottom:8px' }, choose()), sm(`ดู ${F.n} กราฟ ${csv ? 'ของไฟล์นี้' : 'แท่ง 5 นาทีถึง 1 วันของตัวที่ติดดาวกับตัวที่เปิดอยู่'} ด้วยกฎเดียวกับปุ่ม AI วิเคราะห์${F.T ? ` ข้อมูลถึง ${App.when(F.T)} น.` : ''} คำนวณในเครื่องคุณ ไม่ใช้เครดิต`), sm('แผนตามแรงเข้าช้าได้ถ้าราคายังไม่เลยเส้นห้ามไล่ ที่ทดสอบมา ช้าไปหนึ่งแท่งกำไรเฉลี่ยต่อไม้ไม่ต่างจากเข้าทันทีชัดเจน แต่ราว 1 ใน 4 แผนเข้าไม่ทันแล้ว'))];
}
let tried = false, seenRadar = '', seenNews = '', seenSince = '';
function radarNow() {                                          // ผลเปลี่ยนค่อยวาดใหม่ เฉพาะส่วนของเรดาร์
  const F = App.found, n = document.getElementById('near'), k = [F.n, F.dear, F.off, F.busy, App.S.sym, App.S.tf, App.S.live, F.L.map(x => [x.s, x.tf, x.t, x.p.s, x.p.entry, x.ok])].join('|'), same = k === seenRadar; seenRadar = k;
  if (n && !same) { const L = near(); n.replaceChildren(...L); n.hidden = !L.length; } if (App.S.view === 'radar' && !same) App.view(); if (!same) App.card(); const u = [F.T, F.off, F.busy].join(); if (App.S.view === 'since' && u !== seenSince) App.view(); seenSince = u;
  const w = storm(), z = w ? [w.q.t, w.on, w.hot].join() : '', v = document.getElementById('view');      // ข่าวเปลี่ยนช่วง เช่น เพิ่งประกาศ
  if (z !== seenNews && !v.contains(document.activeElement)) { const was = seenNews; seenNews = z; if ((was || z) && ['plan', 'news'].includes(App.S.view)) App.view(); }
  for (const e of v.querySelectorAll('[data-t]')) e.textContent = ago(nowT() - e.dataset.t); for (const e of v.querySelectorAll('[data-u]')) e.textContent = ago(e.dataset.u - nowT());
}

/* ---------- ข่าวแรงตามกำหนดเวลา (วันเวลากับผลที่วัดได้อยู่ใน news.js) ---------- */
// ข่าวที่ต้องระวัง ณ เวลาที่ดูอยู่: เพิ่งออกและยังแกว่ง (on) หรือจะออกใน 24 ชั่วโมง (hot = ไม่เกิน 2 ชั่วโมง) · ปิด "ข่าวแรง" ไว้ หรือกราฟวันขึ้นไป ไม่เตือน
function storm() {
  const S = App.S, t = nowT(); if (S.sym === 'csv' || S.tf >= 86400 || !S.ind.news) return null; const j = News.just(t), n = News.next(t);
  return j ? { q: j, on: true, hot: true } : n && n.t - t <= 86400 ? { q: n, on: false, hot: n.t - t <= 7200 } : null;
}
const warn = () => { const w = storm(); return !w || !w.hot ? '' : w.on ? `${w.q.k} เพิ่งออก ราคายังแกว่ง` : `${w.q.k} อีก ${ago(w.q.t - nowT())}`; };
const kin = () => ({ xau: 'xau', csv: 'xau' })[App.S.sym] || { alt: 'alt', stock: 'stock' }[cls()] || 'btc', hitOf = k => News.KIND[k].hit[kin()], count = (t, back) => el('span', { [back ? 'data-t' : 'data-u']: t }, ago(back ? nowT() - t : t - nowT()));
function stormBox(w) {                                         // SL ของแผนที่เปิดอยู่แคบกว่า 3 ATR ใช้สถิติของ SL 2 ATR นอกนั้นใช้ของแผนตามแรง
  const A = App.A, p = A && A.kind === 'ai' && A.plan, thin = !!p && p.risk < 3 * A.r.atr, { q, on, hot } = w, K = News.KIND[q.k], h = hitOf(q.k), sl = (thin ? h.sl : h.sl4)[App.S.tf], far = q.k === 'FOMC', brief = K.calm < 3600, wide = !!sl && sl[0] < 0.05;
  return el('section', { class: hot ? 'storm' : '' }, el('b', {}, on ? [`ประกาศ${K.name} (${q.k}) ไปแล้ว `, count(q.t, 1)] : ['อีก ', count(q.t), ` ประกาศ${K.name} (${q.k})`]),
    P(on ? far ? `ผลออก ${App.when(q.t)} น. ประธานแถลงต่อ ${App.when(q.t + 1800).slice(-5)} น. มักแกว่งอีกรอบ ที่ผ่านมายังแรงกว่าปกติราว 2 เท่าไปถึงราว 3 ชั่วโมงหลังประกาศ` : brief ? 'ที่ผ่านมา 5 นาทีแรกแรงสุด แล้วใกล้ปกติในราวครึ่งชั่วโมง' : 'ที่ผ่านมาครึ่งชั่วโมงแรกแรงสุด แล้วค่อยลดลงจนใกล้ปกติในราวหนึ่งชั่วโมง'
      : `${App.when(q.t)} น. ที่ผ่านมา 5 นาทีแรกราคาแกว่งกว้างราว ${Math.round(h.x)} เท่าของปกติ${sl ? ` และไม้ที่ SL ห่าง ${thin ? 2 : E.RSI.sl} ATR ของแท่ง ${App.tfName(App.S.tf, 1)} โดน SL ในครึ่งชั่วโมง ${pct(sl[0])} (ปกติ ${pct(sl[1])})` : ''}`),
    hot ? P(wide ? 'SL กว้างขนาดนี้แทบไม่โดนเพราะข่าวอย่างเดียว ที่เสี่ยงคือไม้ที่ตั้ง SL แคบกว่านี้' : on ? 'เข้าตอนนี้เสี่ยงโดน SL ง่ายกว่าปกติ' : 'ไม้ที่เปิดค้างไว้ตอนประกาศเสี่ยงโดน SL ง่ายขึ้น และราคาอาจกระโดดข้าม SL ไปได้') : '', btn('ดูปฏิทินข่าว', () => App.open('news')));
}
const WEEKDAY = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'], dayOf = t => `${WEEKDAY[new Date((t + App.sym().tz * 3600) * 1000).getUTCDay()]} ${App.when(t)}`;
const web = (t, u) => el('a', Object.assign({ href: u }, window.claude ? {} : { target: '_blank', rel: 'noopener' }), t);      // ในหน้า Claude ลิงก์ธรรมดาเปิดนอกหน้าให้เองอยู่แล้ว
const NEAR = {      // แผนที่เกิดภายใน 4 ชั่วโมงรอบข่าว: จำนวนไม้ · เฉลี่ยใกล้ข่าว · เฉลี่ยเวลาอื่น · ความคลาดเคลื่อน 95% ของผลต่าง รวมเป็นรายสัปดาห์ · all = ตามแรงปิดที่ TP1 · bad = คู่เดียวของกลุ่มที่แย่กว่าเกินความคลาดเคลื่อน
  main: { who: ' BTC ETH และทอง', all: [102, 0.13, 0.24, 0.31], odd: 'ถือถึง TP2 รอบ CPI NFP และเฟด', bad: [62, -0.11, 0.39, 0.47] },
  alt: { who: ' 40 เหรียญ', all: [891, 0.02, 0.07, 0.22], odd: 'แผนรอย่อหรือเด้งใกล้ข่าว', bad: [3496, -0.07, 0.04, 0.09] },
  stock: { who: 'หุ้น 79 ตัว', all: [901, -0.01, -0.05, 0.26] }
};
function newsPage() {                                          // หน้านี้นับจากเวลาจริงตอนนี้เสมอ ไม่ใช่เวลาที่ย้อนดูอยู่
  const now = Live.now(), L = News.list.filter(q => q.t > now).slice(0, 8), S = App.S, who = kin(), near = NEAR[who] || NEAR.main, xau = who === 'xau', on = !!S.ind.news;
  const D = App.G.D, gone = News.list.filter(q => q.t + 1800 <= S.time && q.t >= D.t[0]).slice(-4).reverse(), can = S.sym !== 'csv' && S.tf <= 86400;
  return [el('section', {}, h3('ข่าวแรงที่กำลังจะมา'), L.length ? el('table', { class: 'news' }, L.map(q => el('tr', {}, el('td', {}, News.KIND[q.k].name, ' ', el('span', { class: 'dim small' }, q.k), el('small', { class: 'dim' }, `${dayOf(q.t)} น.`)), el('td', { class: 'dim' }, `อีก ${ago(q.t - now)}`)))) : P(`ปฏิทินในแอปนี้มีถึง ${App.when(News.last, 1)} หลังจากนั้นดูที่เว็บทางการด้านล่าง`), sm('เวลาไทย วันประกาศเลื่อนได้ ใกล้วันแล้วเช็คกับเว็บทางการอีกที'), who === 'stock' ? P('แอปไม่รู้วันประกาศงบของบริษัท ซึ่งทำให้หุ้นตัวนั้นกระโดดแรงได้ เช็คปฏิทินงบก่อนถือข้ามคืน') : ''),
    el('div', { class: 'list' }, el('button', { role: 'switch', 'aria-checked': on, style: wideRow, onclick: () => App.toggle('news').then(() => App.view()) }, el('span', {}, el('b', {}, 'แสดงบนกราฟและเตือน'), el('small', {}, `เส้นเวลาประกาศ คำเตือนในแผน${Live.can ? ' และบอกก่อน 15 นาทีเมื่อดูราคาสด' : ''}`)), el('span', { class: 'sw' }))),
    ...(can && gone.length ? [el('section', { class: 'sum' }, h3('ข่าวที่ผ่านมา'), P('แตะเพื่อเลื่อนกราฟไปดูตรงที่ข่าวออก')), el('div', { class: 'list' }, gone.map(q => el('button', { onclick: () => App.glance(q), style: 'grid-template-columns:minmax(0,1fr) auto' }, el('span', {}, el('b', {}, `${News.KIND[q.k].name} (${q.k})`), el('small', {}, `${dayOf(q.t)} น.`), shook(q.t) ? el('small', { class: 'fact' }, shook(q.t)) : ''), SVG('<path d="m9.500 5 7 7-7 7"/>'))))] : []),
    el('section', {}, h3(`${{ xau: 'ทอง', btc: 'BTC ', alt: 'เหรียญอื่น', stock: 'หุ้น' }[who]}แกว่งแรงแค่ไหน`), el('table', {}, el('tr', {}, ['', '5 นาทีแรก', 'โดน SL 2 ATR', `โดน SL ${E.RSI.sl} ATR`].map(t => el('th', {}, t))), Object.entries(News.KIND).map(([k, K]) => { const h = K.hit[who], c = ([a, b]) => el('td', {}, pct(a) + ' ', el('small', { class: 'dim' }, `ปกติ ${pct(b)}`)); return el('tr', {}, el('td', {}, k), el('td', {}, `${h.x.toFixed(1)} เท่า`), c(h.sl[900]), c(h.sl4[900])); })),
      sm(`${{ alt: 'ค่ากลางของ 40 เหรียญ ปี 2024–2026 เหรียญละ 5 ถึง 35 ครั้ง', stock: 'ค่ากลางของหุ้น 24 ตัว ปี 2026 ตัวละ 4 ถึง 12 ครั้งเท่านั้น ยังน้อย ใช้เป็นภาพคร่าวๆ' }[who] || `วัดจาก CPI PPI PCE NFP อย่างละ 34 ครั้ง และเฟด 23 ครั้ง ปี 2024–2026${S.sym === 'eth' ? ' (ETH ไม่ได้วัดแยก ใช้ของ BTC แทน)' : ''}`} เทียบเวลาเดียวกันของวันทำงานที่ไม่มีข่าวห้าตัวนี้ · โดน SL คือไม้ที่เปิดก่อนประกาศบนแท่ง 15 นาที แล้วโดนภายในครึ่งชั่วโมง แผนตามแรงใช้ ${E.RSI.sl} ATR แผนรอย่อแคบกว่า ใกล้ 1 ถึง 2 ATR${xau ? ' · ทองวัดจาก PAXG ซึ่งมีข้อมูลยาวกว่า ส่วน XAUUSDT ปี 2026 แกว่งแรงกว่านี้ตอน CPI NFP และเฟด แต่นับได้แค่ 8 ถึง 13 ครั้ง' : ''}`)),
    el('section', {}, h3('ต้องรอนานแค่ไหน'), P('CPI กับ NFP: แรงสุดในครึ่งชั่วโมงแรก ผ่านไปราวหนึ่งชั่วโมงก็ใกล้ปกติ'), P('PPI กับ PCE: แรงสุดใน 5 นาทีแรก ผ่านไปราวครึ่งชั่วโมงก็ใกล้ปกติ'), P('เฟด: แกว่งสองรอบ ตอนประกาศกับตอนประธานแถลงอีกครึ่งชั่วโมงถัดมา และยังแรงราว 2 เท่าไปถึงราว 3 ชั่วโมง'), sm(`ย้อนเทรดแผนตามแรงของ${near.who} ที่เกิดภายใน 4 ชั่วโมงก่อนหรือหลังข่าวห้าตัวนี้ ${num(near.all[0])} ไม้ ปิดที่ TP1 (แท่ง 15 นาทีถึง 4 ชั่วโมง) ได้เฉลี่ย ${sg(near.all[1])}R ต่อไม้ เวลาอื่นได้ ${sg(near.all[2])}R ก่อนหักค่าเทรด ต่างกันไม่เกินความคลาดเคลื่อน (±${near.all[3]}R) แอปจึงเตือน ไม่ได้ตัดแผนทิ้ง`),
      near.odd ? sm(`ที่ดูแย่กว่าเวลาอื่นคือ${near.odd} ${num(near.bad[0])} ไม้ ได้ ${sg(near.bad[1])}R เวลาอื่นได้ ${sg(near.bad[2])}R แต่เกินความคลาดเคลื่อน (±${near.bad[3]}R) มานิดเดียว เทียบไปทั้งหมด 36 คู่ โชคอย่างเดียวก็เจอแบบนี้ได้ราว 2 คู่ จึงยังไม่ใช้ตัดแผน`) : null),
    el('section', {}, h3('ข่าวแต่ละตัวคืออะไร'), el('dl', {}, Object.entries(News.KIND).map(([k, K]) => [el('dt', {}, k), el('dd', {}, K.what)])), sm('ใส่เฉพาะข่าวที่ทำให้ทองหรือ BTC แกว่งถึง 2 เท่าของปกติใน 5 นาทีแรก ยอดค้าปลีกลองวัดแล้ว BTC 1.6 เท่า ทอง 1.7 เท่า จึงไม่ใส่')),
    el('section', {}, h3('วันเวลามาจากไหน'), P(web('ปฏิทิน CPI (BLS)', 'https://www.bls.gov/schedule/news_release/cpi.htm'), ' · ', web('ปฏิทิน PPI (BLS)', 'https://www.bls.gov/schedule/news_release/ppi.htm'), ' · ', web('ปฏิทิน PCE (BEA)', 'https://www.bea.gov/news/schedule'), ' · ', web('ปฏิทินจ้างงาน (BLS)', 'https://www.bls.gov/schedule/news_release/empsit.htm'), ' · ', web('ปฏิทินเฟด', 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm')), sm('ดูล่าสุดเมื่อ 27 ธ.ค. 2026 ส่วน PPI กับ PCE ดูเมื่อ 1 ม.ค. 2027 แอปรู้แค่เวลาประกาศ ไม่รู้ตัวเลขที่ออกมา'))];
}
function shook(t) {                                            // ราคาจริงในครึ่งชั่วโมงแรกหลังข่าว ถ้าเวลาที่ดูอยู่เลยไปแล้ว
  const D = App.DB[App.S.sym].base.D, i = E.from(D, t); if (i + 6 > D.n || D.t[i] !== t || t + 1800 > App.S.time) return ''; let h = -Infinity, l = Infinity; for (let j = i; j < i + 6; j++) { h = Math.max(h, D.h[j]); l = Math.min(l, D.l[j]); }
  const c = D.c[i + 5] / D.o[i] - 1; return `ครึ่งชั่วโมงแรกแกว่งกว้าง ${tx(h - l)} (${pct((h - l) / D.o[i], 2)}) แล้วจบ${c < 0 ? 'ต่ำกว่า' : 'สูงกว่า'}ตอนประกาศ ${pct(Math.abs(c), 2)}`;
}

/* ---------- แผน ---------- */
const go2 = '<path d="m9 5 7 7-7 7"/>', wideRow = 'grid-template-columns:minmax(0,1fr) auto';
/* Safari ลบของที่เว็บเก็บไว้ ถ้าใช้ Safari ครบ 7 วันโดยไม่ได้แตะเว็บนั้นเลย เว้นเว็บที่เพิ่มไว้ที่หน้าจอโฮม (ที่เก็บแยกจากใน Safari)
 *   https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/ */
const TAB = /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
const KEPT = `เก็บในเครื่องนี้เท่านั้น ล้างข้อมูลเบราว์เซอร์แล้วหาย${TAB ? ' และ Safari จะลบให้เองถ้าไม่ได้เข้าเว็บนี้เลย 7 วัน จะเก็บยาวให้กดแชร์ใน Safari แล้วเลือก เพิ่มไปยังหน้าจอโฮม แล้วใช้จากไอคอนนั้น' : ''}`;
const STAY = Mind.can ? 'ต้องเปิดหน้านี้ค้างไว้ จอจะไม่ดับเองระหว่างเปิดเสียง' : 'ต้องเปิดหน้านี้ค้างไว้';
const bellRow = (n, d) => el('button', { role: 'switch', 'aria-checked': App.S.bell, style: wideRow, onclick: () => { App.bell(!App.S.bell); App.view(); } }, el('span', {}, el('b', {}, n), el('small', {}, d)), el('span', { class: 'sw' }));
// จดแผนที่เปิดอยู่ไว้ตามผล: เฉพาะตอนราคาสด และแผนยังไม่จบ
function jotBtn(A) {
  if (!App.S.live || App.S.sym === 'csv') return ''; const x = Mind.noted(App.S.sym, App.S.tf, A.t, A.plan), t = App.track(); if (x) return btn('จดไว้แล้ว ดูผล', () => App.open('note')); if (t && ['tp2', 'sl', 'ran', 'miss'].includes(t.st)) return '';
  return btn('จดไม้นี้ ตามผลให้', () => { const e = App.jot(); if (e) App.toast(e); App.view(); });
}
const ringRow = () => { const L = App.S.mind.ring.filter(x => !x.end), n = L.length; return el('button', { style: wideRow, onclick: () => App.open('ring') }, el('span', {}, el('b', {}, 'เตือนราคา'), el('small', {}, n ? `กำลังเฝ้า ${n} จุด` : 'แตะป้ายราคาบนกราฟ หรือพิมพ์ราคาเอง')), el('span', { class: 'dim ar' }, SVG(go2))); };
function liveBox(p) {                                          // เฉพาะตอนดูราคาสด
  const S = App.S, d = App.off();
  return el('div', { class: 'list' }, bellRow('เตือนด้วยเสียง', `เมื่อ${p ? 'ถึงจุดเข้า TP SL ' : ''}มีแผนใหม่ที่กราฟนี้ มีแผนตามแรงใหม่ที่กราฟอื่น หรืออีก 15 นาทีมีข่าวแรง ${STAY}`), ringRow(),
    el('button', { style: wideRow, onclick: () => App.open('match') }, el('span', {}, el('b', {}, 'ปรับราคาให้ตรงโบรก'), el('small', {}, d ? `ปรับอยู่ ${sg(d, App.sym().dec)} จากราคา Binance` : 'ตอนนี้เป็นราคา Binance อาจต่างจาก MT4 MT5 ของคุณ')), el('span', { class: 'dim ar' }, SVG(go2))));
}
// หน้าใน Claude ต่อเน็ตเองไม่ได้ ราคาสดอยู่บนเว็บซึ่งใช้โค้ดชุดเดียวกัน
const siteBox = () => el('div', { class: 'list' }, el('a', { href: App.linkTo().replace(/\/\d+$/, ''), style: wideRow }, el('span', {}, el('b', {}, 'เปิดกราฟนี้แบบราคาสดบนเว็บ'), el('small', {}, `หน้านี้ใน Claude ต่อเน็ตเองไม่ได้ ราคาจบที่ ${App.when(App.FILE)} น. บนเว็บมีราคาสดกับเสียงเตือน`)), el('span', { class: 'dim ar' }, SVG(go2))));
// แผนที่ผลสอบไม่ได้กำไร: บอกตรงๆ ไว้เหนือตัวเลขเข้าออก
const doubt = q => cls() === 'main' ? `แผนแบบนี้บนแท่ง ${App.tfName(App.S.tf, 1)} หักค่าเทรดแล้ว${q.bad ? 'ขาดทุน' : 'ยังไม่ชัดว่าได้กำไร'}ในผลสอบ` : `แผนแบบนี้กับ${KIN[cls()]}สอบแล้ว${q.bad ? 'ขาดทุน ใช้ดูแนวกับฝึกอ่านกราฟได้ แต่อย่าเข้าตาม' : 'ยังแยกไม่ออกจากการเดาสุ่ม ใช้ดูแนวเป็นหลัก'}`;
function plan() {
  const A = App.A; if (!A || A.kind !== 'ai') return [el('section', {}, P('ให้ทีม AI ไล่ดูสวิง เส้นวันและสัปดาห์ สภาพคล่อง โซน FVG Fibonacci และ RSI แล้วสรุปเป็นแผนเข้า ณ เวลาที่เปิดอยู่'), btn('AI วิเคราะห์ตรงนี้', () => App.ai(), 1))];
  if (!A.ready) return [el('section', {}, crew(A))];
  const p = A.plan, r = A.r, T = r.trend.dir, O = p ? (p.s > 0 ? r.short : r.long) : null, flip = q => btn(`ดูฝั่ง ${side(q.s)} (${q.against ? 'สวนทิศ 28 วัน' : App.dear(q) ? 'ไม่คุ้มค่าเทรด' : q.now ? 'ตามแรง' : q.score + '/8 ข้อ'})`, () => App.ai({ quick: true, swap: true, side: q.s, stay: true }));
  const live = App.S.live, go = A.next ? '' : live ? btn('วิเคราะห์ใหม่จากราคาล่าสุด', () => App.ai(), 1) : btn('เล่นต่อ ดูว่าเกิดอะไรขึ้น', () => App.play(), 1), out = [];
  if (A.next) out.push(el('section', {}, el('div', { class: 'head', style: 'margin-bottom:10px' }, badge(side(A.next.s), A.next.s), el('div', {}, el('b', {}, `มีแผนใหม่ เข้า ${tx(A.next.entry)}`), el('small', { class: 'dim' }, `${KIND[kindOf(A.next)]} จากแท่งที่เพิ่งปิด`))), btn('ให้ทีม AI วิเคราะห์ใหม่', () => App.ai(), 1)));
  const w = storm(); if (w && w.hot) out.push(stormBox(w));
  if (p) {
    const R = (v, s) => (v - p.entry) * p.s, line = (n, v, c) => el('tr', {}, el('td', { class: c }, n), el('td', {}, tx(v)), el('td', { class: 'dim' }, v === p.entry ? '' : sg(R(v), App.sym().dec)), el('td', { class: c }, v === p.entry ? '' : sg(R(v) / p.risk, 1) + 'R'));
    const eat = App.cost(p.entry) / p.risk, q = weak(p) || !exam(kindOf(p)) ? null : rate({ p, s: App.S.sym, tf: App.S.tf }), near = Math.abs(p.tp1 - p.tp2) < 0.06 * Math.abs(p.tp2 - p.entry);
    out.push(el('section', {}, el('div', { class: 'head' }, badge(side(p.s), p.s), el('div', {}, el('b', {}, p.now ? `${p.s > 0 ? 'ซื้อ' : 'ขาย'}ตามแรงที่ ${tx(p.entry)}` : `${p.s > 0 ? 'รอซื้อ' : 'รอขาย'}ที่ ${tx(p.entry)}`), el('small', { class: 'dim' }, p.now ? `RSI ปิดที่ ${p.rsi.toFixed(1)} · ${!p.wind ? 'ยังไม่รู้ทิศ 28 วัน' : `${p.against ? 'สวน' : 'ตรงกับ'}ทิศ 28 วัน (${sg(p.wind.k * 100, 1)}%)`}` : `ผ่าน ${p.score} จาก 8 ข้อ${weak(p) ? ` ยังไม่ถึงเกณฑ์ ${E.MIN_SCORE} ข้อ` : ''} · ${T === p.s ? 'ไปทางเดียวกับเทรนด์' : T ? 'สวนเทรนด์' : 'เทรนด์ไม่ชัด'}`))),
      q && !q.ok ? el('p', { class: 'small' + (q.bad ? ' down' : ' dim'), style: 'margin:10px 0 0' }, doubt(q)) : '',
      el('p', { id: 'fate', role: 'status', style: 'margin:10px 0 0;font-weight:600;color:var(--ivory)', hidden: true }),
      el('div', { class: 'rr', role: 'img', 'aria-label': `เสี่ยง 1 ส่วน เป้า ${p.rr.toFixed(1)} ส่วน` }, el('i', { style: 'flex:1' }), el('i', { style: `flex:${p.rr.toFixed(2)}` }, near ? '' : el('u', { style: `left:${(200 / p.rr).toFixed(1)}%` }))),
      el('table', { class: 'lad' }, near ? '' : line('TP2', p.tp2, 'up'), near ? line('TP', p.tp2, 'up') : line('TP1', p.tp1, 'up'), line('เข้า', p.entry), line('SL', p.sl, 'down')), p.now ? sm(`เข้าที่ราคาปิดของแท่ง ถ้าราคา${p.s > 0 ? 'เกิน' : 'ต่ำกว่า'} ${tx(App.chase(p))} ไปแล้วไม่ต้องไล่`) : '',
      el('div', { style: 'margin:8px 0 12px' }, feeBox('spread', el('span', { class: 'small ' + (eat > 0.2 ? 'down' : 'dim') }, `กิน${eat < 0.005 ? 'ไม่ถึง 1%' : ' ' + pct(eat)} ของระยะ SL`)), App.dear(p) ? el('p', { class: 'down', style: 'margin:6px 0 0' }, `${eat >= 1 ? 'ค่าเทรดมากกว่าระยะ SL' : 'ค่าเทรดกินเกินครึ่งของระยะ SL'} แอปจึงไม่นับเป็นแผน`) : ''), el('div', { class: 'row' }, go, O ? flip(O) : '', jotBtn(A))));
  } else if (!A.next && r.dear) {
    const x = r.dear, eat = App.tight(x);
    out.push(el('section', {}, el('div', { class: 'head', style: 'margin-bottom:10px' }, badge('รอ'), el('div', {}, el('b', {}, 'ยังไม่มีจุดเข้าที่คุ้มค่าเทรด'), el('small', { class: 'dim' }, `${x.now ? 'ตามแรง' : x.s > 0 ? 'รอซื้อ' : 'รอขาย'} ${side(x.s)} ที่ ${tx(x.entry)} ผ่านเกณฑ์ แต่ SL ห่างแค่ ${x.risk.toFixed(App.sym().dec)} ค่าเทรดไปกลับ ${App.cost(x.entry).toFixed(App.sym().dec)}`))),
      P(`ค่าเทรดกิน ${pct(eat)} ของระยะ SL แอปไม่นับเป็นแผนเมื่อกินถึงครึ่งหนึ่ง เพราะย้อนเทรดแล้วไม้แบบนี้ขาดทุนทั้ง BTC ETH ทอง เหรียญอื่น และหุ้น แท่งที่ใหญ่ขึ้น SL จะกว้างขึ้น ค่าเทรดจึงกินน้อยลง`),
      el('div', { style: 'margin:8px 0 12px' }, feeBox('spread', '')), el('div', { class: 'row' }, go, btn(`ดูจุดเข้า ${side(x.s)} นี้`, () => App.ai({ quick: true, swap: true, side: x.s, stay: true })))));
  } else if (!A.next) {
    const x = skipped(r), h = hint(A);
    out.push(el('section', {}, el('div', { class: 'head', style: 'margin-bottom:10px' }, badge('รอ'), el('div', {}, el('b', {}, 'ยังไม่มีจุดเข้าที่ผ่านเกณฑ์'), el('small', { class: 'dim' }, r.gone ? A.text.plan : `รอย่อหรือเด้งต้องผ่าน ${E.MIN_SCORE} จาก 8 ข้อ ตามแรงต้องปิดแท่งที่ RSI ${E.RSI.top} ขึ้นไปหรือ ${E.RSI.low} ลงมา และไปทางเดียวกับทิศ 28 วัน`))),
      x ? P(`RSI ปิดที่ ${x.rsi.toFixed(1)} ถึงเกณฑ์ ${side(x.s)} แล้ว แต่ทิศ 28 วัน${blow(x.wind)} ที่สอบกับ BTC ETH และทอง แผนสวนทิศแบบนี้หักค่าเทรดแล้วไม่เหลือกำไร จึงข้าม`) : r.deep ? P(`RSI ปิดที่ ${r.deep.rsi.toFixed(1)} ถึงเกณฑ์ ${side(r.deep.s)} แล้ว แต่ราคาแกว่งแรงมาก SL ต้องห่างถึง ${pct(r.deep.part)} ของราคา ` + (r.deep.s < 0 ? `เป้าแรกจึงต้องให้ราคาลงอีก ${pct(Math.min(1, 2 * r.deep.part))} แผนขายที่ SL ห่างเกิน ${E.RSI.room * 100}% ถึงเป้าไม่ถึง 1 ใน 10 ไม้และขาดทุนในผลสอบ จึงข้าม` : 'กว้างเกินกว่าจะวางแผนได้ จึงข้าม')) : h ? P(h.t + h.then) : '', el('div', { class: 'row' }, go, r.long ? flip(r.long) : '', r.short ? flip(r.short) : '')));
  }
  out.push(farBox(A)); if (w && !w.hot) out.push(stormBox(w)); if (!p) out.push(nearBox()); if (live) out.push(liveBox(p)); else if (!Live.can && App.S.sym !== 'csv') out.push(siteBox());
  out.push(record(A), trust(A)); if (p) out.push(nearBox());
  if (sample) out.push(claudeBox(A));
  out.push(el('section', {}, h3('ทีมเห็นอะไรบ้าง'), sm('แตะชื่อเพื่อเน้นเฉพาะส่วนนั้นบนกราฟ'), crew(A)), calendar(A));
  if (p && p.now) out.push(el('section', {}, h3('ทำไมตามแรง'), P(`แท่งล่าสุดปิดที่ RSI ${p.rsi.toFixed(1)} ${p.s > 0 ? `ถึงเกณฑ์ ${E.RSI.top}` : `ลงถึงเกณฑ์ ${E.RSI.low}`} แรง${p.s > 0 ? 'ซื้อ' : 'ขาย'}ระดับนี้${cls() === 'main' ? 'ที่ผ่านมาไปต่อบ่อยกว่าปกติ' : `ไปต่อบ่อยกว่าปกติเมื่อสอบกับ BTC ETH และทอง แต่กับ${KIN[cls()] || 'ไฟล์ของคุณ'}${{ alt: 'ยังไม่ชัด', stock: 'ไม่เป็นแบบนั้น' }[cls()] || 'ยังไม่ได้สอบ'}`}`), P(!p.wind ? 'แท่งวันยังมาไม่ครบ 28 วัน จึงยังไม่รู้ว่าสวนทิศใหญ่หรือเปล่า แผนที่สวนทิศสอบกับ BTC ETH และทองแล้วไม่เหลือกำไร' : `ราคาปิดวันล่าสุด${p.wind.k < 0 ? 'ต่ำกว่า' : 'สูงกว่า'} 28 วันก่อน ${pct(Math.abs(p.wind.k), 1)} ${p.against ? 'แผนนี้จึงสวนทิศใหญ่ ที่สอบกับ BTC ETH และทอง แบบนี้ไม่เหลือกำไร AI จึงไม่เสนอเอง' : 'แผนนี้จึงไปทางเดียวกับทิศใหญ่ ส่วนแบบสวนทิศสอบกับ BTC ETH และทองแล้วไม่เหลือกำไร AI จึงข้าม'}`), P(`SL ห่าง ${E.RSI.sl} เท่าของความกว้างแท่งเฉลี่ย (ATR) ที่ทดสอบมา ถ้าวางแคบกว่านี้ค่าเทรดจะกินกำไรไปมาก ระยะกว้างให้ลดจำนวนที่ซื้อขายลง จะได้เสียเท่าเดิมถ้าผิด`), App.S.ind.rsi ? '' : btn('เปิด RSI ใต้กราฟ', () => App.toggle('rsi', true).then(() => App.view()))));
  else if (p) out.push(el('section', {}, h3('เงื่อนไข 8 ข้อของแผนนี้'), el('ul', { class: 'why' }, Object.keys(E.REASONS).map(k => { const y = p.why.includes(k); return el('li', { class: y ? 'yes' : 'no' }, SVG(y ? YES : NO), el('span', {}, E.REASONS[k])); }))));
  out.push(el('section', {}, el('details', {}, el('summary', {}, 'คำย่อบนกราฟ'), sm('แตะป้ายไหนบนกราฟก็ได้ จะมีคำอธิบายของป้ายนั้นขึ้นมา'), glossary()), sm('ใช้ฝึกอ่านกราฟ ไม่ใช่คำแนะนำให้ซื้อหรือขาย')));
  setTimeout(fate); return out;
}

// แผนแต่ละแบบเคยได้ผลแค่ไหนบนแท่งขนาดนี้ แบบของแผนที่เปิดอยู่เป็นตัวสว่าง
const WAY = [['rsi', 'ตามแรง ปิดที่ TP1'], ['rsi2', 'ตามแรง ถือถึง TP2'], ['wait', 'รอย่อ ปิดที่ TP1']], losing = h => Math.round(Math.log(100 * h) / -Math.log(1 - h));      // แพ้ติดกันยาวสุดที่มักเจอใน 100 ไม้ เมื่อโอกาสปิดแล้วเหลือกำไรคือ h
const span_ = s => s < 7200 ? `${Math.round(s / 60)} นาที` : s < 172800 ? `${Math.round(s / 3600)} ชั่วโมง` : `${Math.round(s / 86400)} วัน`;      // ถือไม้นานแค่ไหนแบบคร่าวๆ
function record(A) {
  const S = App.S, p = A.plan, me = p && kindOf(p), L = WAY.map(([k, n]) => ({ k, n, on: !!me && k.startsWith(me), o: odds(k, k.startsWith(me) ? p : null, A.r.atr) })), was = exam('rsi'), few = o => o.n < 30, mine = L.filter(x => x.on).map(x => x.o), name = App.sym().say, main = cls() === 'main';
  const row = (n, a, e, b, on, c) => el('tr', { class: on ? 'on' : me ? 'dim' : '' }, el('td', {}, n), el('td', {}, a), el('td', { class: 'dim' }, e), el('td', { class: c || '' }, b)), dull = was && !L.some(x => pass(x.o, S.tf)), good = dull ? paid().filter(t => t !== S.tf) : [];
  const own = o => o.own ? ` เฉพาะ${name}ถึงเป้า ${pct(o.own[1])} จาก ${num(o.own[0])} ไม้` : '', off = o => few(o) ? '' : ` ค่าเฉลี่ยคลาดเคลื่อนได้ ±${(1.96 * o.se).toFixed(2)}R`;
  const say = !p ? '' : weak(p) ? p.now ? `แผนที่เปิดอยู่สวนทิศ 28 วัน ${main ? 'แบบนี้สอบแล้วถึง TP1 30.2% หักค่าเทรดแล้วไม่เหลือกำไร ' : ''}ตารางนี้นับเฉพาะแผนที่ไปทางเดียวกัน` : `แผนที่เปิดอยู่ผ่านแค่ ${p.score} ข้อ ไม่ถึงเกณฑ์ สถิตินี้จึงไม่ครอบคลุม` : mine[1] ? `แผนที่เปิดอยู่ ปิดที่ TP1: ${fair(mine[0])}${off(mine[0])}${own(mine[0])}` : `แผนที่เปิดอยู่: ${fair(mine[0])}${off(mine[0])}${own(mine[0])}`;
  return el('section', {}, h3('แผนแบบนี้เคยได้ผลแค่ไหน'), el('table', { class: 'odds' }, el('tr', {}, ['', 'ถึงเป้า', 'โดน SL', 'เฉลี่ยต่อไม้'].map(t => el('th', {}, t))), L.map(({ n, on, o }) => few(o) ? row(n, o.n ? `${Math.round(o.hit * o.n)} จาก ${o.n}` : 'ไม่มีไม้', o.n ? `${Math.round(o.sl * o.n)} จาก ${o.n}` : '', '–', on) : row(n, pct(o.hit), pct(o.sl), sg(o.avg) + 'R', on, tone(o.avg)))),
    say ? P(el('b', { style: 'font-weight:600' }, say)) : '', mine[1] && !weak(p) && !few(mine[1]) ? P(`ถือถึง TP2: ${fair(mine[1])}${off(mine[1])} ไปถึงแค่ราว 1 ใน ${Math.round(1 / mine[1].hit)} ไม้ ทำ 100 ไม้มักเจอช่วงแพ้ติดกันราว ${losing(mine[1].won)} ไม้ (ปิดที่ TP1 ราว ${losing(mine[0].won)} ไม้) จึงควรเสี่ยงต่อไม้น้อยๆ`) : '',
    mine[1] && mine[1].hold && !weak(p) ? P(`ไม้แบบนี้ถือนาน ค่ากลางราว ${span_(mine[0].hold * S.tf)} ถ้าปิดที่ TP1 และราว ${span_(mine[1].hold * S.tf)} ถ้ารอ TP2`) : '',
    dull ? P(good.length ? `แท่ง ${App.tfName(S.tf, 1)} ยังไม่มีแผนไหนชนะค่าเทรดได้ชัดเจน ที่ยังเหลือกำไรคือแผนตามแรงบนแท่ง ${many(good.map(t => App.tfName(t, 1)))}` : main ? 'หักค่าเทรดที่ตั้งไว้แล้ว ยังไม่มีแท่งขนาดไหนที่แผนได้กำไรชัดเจน' : `กับ${KIN[cls()]}ยังไม่มีแท่งขนาดไหนที่แผนได้กำไรชัดเจน กฎชุดนี้เลือกมาจาก BTC ETH และทอง`) : '',
    sm(was ? `สอบกับราคาจริงของ${{ main: ' BTC และ ETH' + (S.tf === 60 ? ' ปี 2023' : ' กับทอง ปี 2024–2026'), alt: 'อีก 40 เหรียญ ปี 2024–2026', stock: 'หุ้นสหรัฐ 79 ตัวบน Binance ปี 2026 ซึ่งยังไม่ถึงหนึ่งปี' }[cls()]} ที่ไม่ได้ใช้ตอนเลือกกฎ ตามแรง ${num(L[0].o.n)} ไม้ รอย่อ ${num(L[2].o.n)} ไม้ ค่าเฉลี่ยหัก${feeText()} funding และราคาคลาดแล้ว ที่ไม่ถึงเป้าและไม่โดน SL คือถือครบ ${E.HOLD} แท่งแล้วปิดที่ราคาตอนนั้น` : tiny(App.study()) ? SHORT : `นับจากราคา ${span(App.study())} ที่เปิดอยู่ ${feeOff()}${L.some(x => few(x.o)) ? ' ไม้ยังน้อยเกินจะสรุป' : ''}`),
    was && App.S.sym === 'xau' && S.tf >= 300 ? sm('ทองช่วงปี 2012–2022 ใช้กฎตามแรงนี้แล้วไม่ได้กำไร ผลที่ดีมาจากปี 2025–2026 ที่ทองวิ่งเป็นเทรนด์แรง') : was && cls() === 'stock' && S.tf >= 900 ? sm('รวมแท่ง 15 นาทีถึง 4 ชั่วโมงของหุ้นทั้ง 79 ตัว แผนตามแรงขาดทุนเฉลี่ย 0.11R ต่อไม้ถ้าปิดที่ TP1 (คลาดเคลื่อนได้ ±0.08R) และ 0.15R ถ้ารอ TP2 (±0.11R)') : '',
    el('div', { class: 'row' }, good.length ? btn(`ไปกราฟ ${App.tfName(good[0], 1)}`, () => App.pick(S.sym, good[0])) : '', btn('ดูสถิติเต็ม', () => App.open('bt'))));
}

/* ---------- ให้ Claude อ่านกราฟ (ปุ่มเดียวในหน้านี้ที่เรียก AI จริง กดหนึ่งครั้ง = หนึ่งคำขอ ใช้โควตาของผู้กด) ---------- */
let sample = null, talk = null;
async function findClaude() {
  try { sample = window.claude && window.claude.use ? await window.claude.use('sample') : null; } catch (e) { sample = null; }
  if (sample && App.S.view === 'plan') App.view();
}
function brief(A) {
  const { G, S } = App, D = G.D, r = A.r, m = App.sym(), rows = [], pl = p => p ? `${side(p.s)} entry ${tx(p.entry)} SL ${tx(p.sl)} TP1 ${tx(p.tp1)} TP2 ${tx(p.tp2)} (R:R 1:${p.rr.toFixed(1)}, ${p.now ? `ตามแรง RSI ${p.rsi.toFixed(1)} เข้าที่ราคาปิด${p.against ? ' แต่สวนทิศ 28 วัน ระบบจึงไม่เสนอ' : ''}` : `รอที่โซน ผ่าน ${p.score}/8 ข้อ${weak(p) ? ' ไม่ถึงเกณฑ์ ' + E.MIN_SCORE : ''}: ${p.why.map(k => E.REASONS[k]).join(', ') || 'ไม่มี'}`})` : 'ไม่มี', stat = ([k, n]) => { const o = odds(k, A.plan && k.startsWith(kindOf(A.plan)) ? A.plan : null, r.atr); return `${n} (${k === 'rsi2' ? '5R' : '2R'}) ถึงเป้า ${pct(o.hit, 1)} โดน SL ${pct(o.sl, 1)} จาก ${o.n} ไม้ ที่เหลือปิดเมื่อครบ ${E.HOLD} แท่ง เฉลี่ย ${sg(o.avg)}R ต่อไม้ (${fair(o)})`; };
  for (let i = Math.max(0, A.end - 59); i <= A.end; i++) rows.push([App.barAt(D.t[i]), tx(D.o[i]), tx(D.h[i]), tx(D.l[i]), tx(D.c[i]), Math.round(D.v[i])].join(' '));
  return `คุณกำลังช่วยคนไทยที่หัดเทรดอ่านกราฟ ${m.group === 'stock' ? `${m.sub} (${m.code} สัญญาบน Binance ซื้อขาย 24 ชั่วโมง)` : `${m.name} (${m.code})`} แท่ง ${App.tfName(S.tf, 1)} ณ ${App.when(A.t)} น.
ตอบเป็นภาษาไทยแบบคุยกัน เป็นข้อความธรรมดา ห้ามใช้ markdown ไม่เกิน 130 คำ แบ่ง 3 ย่อหน้าสั้น: ราคากำลังทำอะไรอยู่ / แผนที่ระบบเสนอมีจุดแข็งและจุดอ่อนอะไร / อะไรจะทำให้มุมมองนี้ผิด และควรรอดูอะไรต่อ
ใช้เฉพาะตัวเลขในข้อมูลนี้ ไม่รู้ผลข่าวหรือเหตุการณ์ให้บอกว่าไม่รู้ อย่ารับประกันผลหรือชวนให้เข้าไม้ ถ้าเห็นต่างจากระบบให้พูดตรงๆ
เริ่มคำตอบด้วยจุดราคาที่คุณจะพูดถึง 1 ถึง 3 จุด บรรทัดละจุด ในรูปแบบนี้เท่านั้น: MARK ราคา | ป้ายสั้นไม่เกิน 18 ตัวอักษร (หน้าเว็บจะขีดเส้นบนกราฟให้ แล้วซ่อนบรรทัดเหล่านี้) จากนั้นเว้นหนึ่งบรรทัดแล้วเขียนคำตอบ โดยไม่ต้องพูดถึงการขีดเส้น

สิ่งที่ระบบตรวจเจอ (มาจากกติกาคงที่ อาจผิดได้):
${Object.keys(A.text).map(k => '- ' + App.TEAM[k].name + ': ' + A.text[k]).join('\n')}
ระบบเลือก: ${r.plan ? side(r.plan.s) : 'รอ ยังไม่มีแผนที่ผ่านเกณฑ์'}
แผน LONG: ${pl(r.long)}
แผน SHORT: ${pl(r.short)}
สถิติของแผนแต่ละแบบหลังหัก${feeText()}${exam('rsi') ? ' funding และราคาคลาด' : ''} (${exam('rsi') ? `สอบกับ ${KIN[cls()]}` : 'นับจากราคาชุดที่เปิดอยู่'}): ${WAY.map(stat).join(' / ')}
${SCORE[cls()] ? `สอบย้อนหลังกับ${SCORE[cls()].on}: ${SCORE[cls()].no.join(' / ')}\n` : ''}${A.wind ? `ทิศ 28 วัน (ราคาปิดวันล่าสุดเทียบ 28 วันก่อน): ${blow(A.wind)}` : 'ทิศ 28 วัน: ข้อมูลไม่พอ'}
ข่าวแรงตามกำหนด: ${(j => j ? `เพิ่งประกาศ ${j.k} (${News.KIND[j.k].name}) เมื่อ ${ago(A.t - j.t)}ก่อน ระบบไม่รู้ตัวเลข ` : '')(News.just(A.t))}${(n => n && n.t - A.t < 604800 ? `ถัดไปคือ ${n.k} (${News.KIND[n.k].name}) ในอีก ${ago(n.t - A.t)}` : 'ไม่มีใน 7 วันข้างหน้า')(News.next(A.t))}
${A.far ? `โอกาสที่ราคาไปแตะแนวต่างๆ ${till(A.far.R)} (คิดจากความผันผวน ไม่ได้บอกทิศ): ${rungs(A, A.far.c).map(x => `${x.n.join(' ')} ${x.t} ${likely(A.far.R.touch(x.p, A.far.c), A.far.R)}`).join(' / ')}\n` : ''}ATR ${tx(r.atr)} ราคาปิดล่าสุด ${tx(r.c)}${App.above().filter(x => x.dir != null).map(x => ` เทรนด์กราฟ${x.tf === 86400 ? 'วัน' : 'สัปดาห์'}: ${x.dir > 0 ? 'ขึ้น' : x.dir < 0 ? 'ลง' : 'ไม่ชัด'}`).join('')}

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
    el('section', {}, h3('อย่าเชื่อชุดเดียว'), P(w.alt ? `กราฟเดียวกันนี้ยังนับได้อีกแบบ คือขา${w.alt.dir > 0 ? 'ขึ้น' : 'ลง'} คลื่น ${w.alt.now} (ตรง ${pct(w.alt.fit)})` : 'ช่วงนี้เจอชุดที่ผ่านกฎเพียงชุดเดียว', ' การนับคลื่นเป็นการตีความ ใช้จุดที่ "นับผิด" เป็นตัวบอกว่าเมื่อไรควรเลิกเชื่อ'), SCORE[cls()] ? P(waved(SCORE[cls()])) : '')
  ];
}

/* ---------- อินดิเคเตอร์ ---------- */
const IND = [
  ['rsi', 'RSI', 'แรงซื้อเทียบแรงขาย 0 ถึง 100 อยู่ใต้กราฟ เขียวคือ 75 ขึ้นไป แดงคือ 25 ลงมา AI ใช้สองค่านี้ตามแรง'],
  ['time', 'เส้นวันและสัปดาห์', 'เส้นแบ่งวันกับสัปดาห์ และราคาสูงสุดต่ำสุดของเมื่อวานกับสัปดาห์ก่อน (กราฟวันใช้สัปดาห์กับเดือน)'],
  ['reach', 'กรอบราคา', ''],
  ['news', 'ข่าวแรง', 'เวลาประกาศเงินเฟ้อ (CPI PCE) ราคาผู้ผลิต (PPI) จ้างงาน (NFP) และผลประชุมเฟด (FOMC) ป้ายตรงขอบกราฟบอกข่าวถัดไปตลอด ใกล้เวลาแล้วมีคำเตือนในแผน'],
  ['ribbon', 'ริบบิ้น EMA', 'ค่าเฉลี่ย 10 เส้น แผ่ออกคือแรงไปทางเดียว บีบเข้าคือพักตัว'], ['trend', 'เส้นเทรนด์หลัก', 'เปลี่ยนสีตามทิศ มีป้าย Buy Sell ตอนย่อแล้วกลับตัว'],
  ['waves', 'คลื่นขอบ', 'ขอบบนล่างที่กว้างตามแรงแกว่ง มีป้าย Buy Sell ตอนราคาแทงทะลุขอบแล้วปิดกลับเข้ามา'], ['zones', 'โซนแรงซื้อขาย', 'แถบแดงคือแรงขาย แถบเขียวคือแรงซื้อ ที่ยังไม่ถูกทำลาย'],
  ['profile', 'โปรไฟล์วอลุ่ม', 'ราคาไหนซื้อขายกันหนาแน่นสุดในช่วงที่เห็น'], ['big', 'ไม้ใหญ่', '']
];
const lapText = () => { const [a, b, c] = { stock: ['ตอนตลาดปิด', 'ตลาดปิดวันก่อนหน้า', 'ราคาปิดจริง'], gold: ['ตอนตลาดทองปิด (04:00 หรือ 05:00 น.)', 'ตลาดทองปิดวันก่อนหน้า', 'ราคาปิดจริง'] }[App.group()] || ['ตอนจบวัน (07:00 น.)', 'ต้นวัน', 'ราคาจริงตอนจบวัน'];      // กราฟสัปดาห์ของทองกับเหรียญไม่มีกรอบ เพราะดูไกลขนาดนั้นแล้วสอบไม่ผ่าน
  return App.group() !== 'file' && !App.framed() ? 'กราฟสัปดาห์ของทองกับเหรียญยังไม่มีกรอบ เพราะลองดูไกลกว่า 7 วันแล้วสอบไม่ผ่าน ใช้ได้กับแท่ง 1 วันลงมา' : `ช่วงที่ราคาน่าจะอยู่${a} วางไว้ตั้งแต่${b} ดูย้อนหลังได้ว่าแต่ละวันอยู่ในกรอบไหม จุดคือ${c} จุดกลวงคือหลุดกรอบ`; };
const tell = (k, d) => d || (k === 'reach' ? lapText() : deals());      // คำอธิบายที่ขึ้นกับตัวที่เปิดอยู่
function rsiNow() {                                            // ค่าของแท่งที่ปิดแล้ว และค่าที่กำลังขยับของแท่งที่ยังไม่ปิด
  const { G, chart } = App, v = G.K.rsi.v[G.end], q = chart.now; if (isNaN(v)) return ''; const live = q && q.i > G.end ? E.rsiNext(G.K.rsi, G.end, q.c - G.D.c[G.end]) : NaN;
  return isNaN(live) ? `แท่งล่าสุดปิดที่ ${v.toFixed(1)}` : `ตอนนี้ ${live.toFixed(1)} แท่งที่ปิดล่าสุด ${v.toFixed(1)}`;
}
function ind() {
  const S = App.S, m = App.sym(), L = el('div', { class: 'list' }), none = k => S.sym === 'csv' && (k === 'big' || k === 'news' || k === 'reach') || k === 'big' && !Live.can && !m.full;      // ไฟล์ของผู้ใช้ไม่มีไม้ใหญ่ และเวลาในไฟล์อาจไม่ใช่เวลาจริง · ไม้ใหญ่ย้อนหลังมีเฉพาะทองกับ BTC
  const ivory = t => t ? el('small', { style: 'display:block;color:var(--ivory)' }, t) : '', next = News.next(nowT());
  for (const [k, n, d] of IND) {
    if (none(k)) continue;
    const q = proven(k), now = k === 'reach' ? S.ind.reach && kept() : k === 'rsi' ? S.ind.rsi && rsiNow() : k === 'news' ? next && `ถัดไป ${News.KIND[next.k].name} (${next.k}) ${dayOf(next.t)} น. อีก ${ago(next.t - nowT())}` : S.ind[k] && (k === 'trend' || k === 'waves') && !q ? counted(k) : '';
    L.append(el('button', { role: 'switch', 'aria-checked': !!S.ind[k], onclick: () => App.toggle(k), style: 'grid-template-columns:minmax(0,1fr) auto' }, el('span', {}, el('b', {}, n), el('small', {}, tell(k, d)), q ? el('small', { class: 'fact' }, q[0]) : '', ivory(now)), el('span', { class: 'sw' })));
  }
  const n = Object.keys(S.ind).length;
  return [el('section', { class: 'sum' }, gist(none).map(t => P(t))), L, el('section', {}, el('div', { class: 'row' }, btn('เปิดทั้งหมด', async () => { for (const [k] of IND) if (!S.ind[k] && !none(k)) { await App.toggle(k, true); await new Promise(r => setTimeout(r, 260)); } }), n ? btn('ปิดทั้งหมด', () => { for (const k in S.ind) delete S.ind[k]; App.draw(); App.layout(); App.save(); App.view(); }) : '', SCORE[cls()] ? btn('อะไรแม่นจริง', () => App.open('proof')) : ''),
    SCORE[cls()] ? sm(`ตัวเลขมาจากการย้อนสอบกับ${SCORE[cls()].who} ${BARS(five())}${S.tf < 300 || S.tf > 14400 ? ' (แท่งขนาดที่เปิดอยู่ไม่ได้สอบแยก)' : ''} ถูกทางคือราคาไปทางที่บอก 4 ATR ก่อนสวนกลับเท่ากัน โยนเหรียญได้ 50%`) : '')];
}
// สรุปหัวหน้าอินดิเคเตอร์: บนกราฟนี้ตัวไหนดีกว่าสุ่มบ้าง
function gist(none) {
  if (!SCORE[cls()]) return ['ไฟล์ของคุณไม่มีผลสอบไว้ก่อน ป้าย Buy Sell จึงนับความแม่นจากแท่งในไฟล์นี้เอง']; const S = App.S, q = five(), good = q => IND.filter(([k]) => k !== 'news' && k !== 'reach' && !none(k) && (proven(k, q) || [0, 0])[1] > 0).map(x => x[1]), G = good(q), B = q ? good(false) : [];
  return [(G.length ? `บน${BARS(q)} ตัวที่ดีกว่าสุ่มคือ ${many(G)} แต่ดีกว่าแค่นิดเดียว` : `บน${BARS(q)} ไม่มีตัวไหนดีกว่าสุ่ม`) + (q ? B.length ? ` แท่ง 15 นาทีขึ้นไปมี ${many(B)} ที่ดีกว่านิดเดียว` : ' แท่ง 15 นาทีขึ้นไปก็เหมือนกัน' : '') + (G.length ? ' ที่เหลือ' : ' ') + 'ใช้ดูภาพรวมได้ แต่อย่าใช้เป็นเหตุผลเข้าไม้' + (App.framed() ? ' ส่วนกรอบราคาตรงตามที่บอก แต่บอกแค่ว่าไปได้ไกลแค่ไหน ไม่ได้บอกทิศ' : '')];
}
// ไฟล์ของผู้ใช้: นับจากป้ายในไฟล์เอง พร้อมค่าคลาดเคลื่อน
const counted = k => { const h = E.hitRate(App.G.K, App.series(k).sig, App.G.end), e = h.n && 196 * Math.sqrt(h.p * (1 - h.p) / h.n); return !h.n ? '' : `ในไฟล์นี้ป้ายถูกทาง ${pct(h.p)} จาก ${num(h.n)} ครั้ง ${h.n < 30 ? 'น้อยเกินกว่าจะสรุป' : `คลาดเคลื่อนได้ ±${e.toFixed(0)}% ${Math.abs(h.p * 100 - 50) > e ? h.p > 0.5 ? 'ดีกว่าโยนเหรียญ' : 'แย่กว่าโยนเหรียญ' : 'ยังแยกจากโยนเหรียญไม่ออก'}`}`; };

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
const past = (q, t) => `จาก ${q.n} ช่วงในอดีตที่กราฟคล้ายตอนนี้ ${t}`, deals = () => { const m = App.sym(); return `ออเดอร์จริงตั้งแต่ ${num(m.min || 0)} ${m.unit} วงเขียวซื้อ วงชมพูขาย${Live.can ? m.full ? ' ช่วงสดเก็บตั้งแต่เปิดหน้านี้' : ' เก็บตั้งแต่เปิดหน้านี้' : ''}`; };
const flag = (s, q) => {                                        // ป้าย Buy Sell · ผลสอบต่อท้ายให้ใน more()
  const t = q.by === 'trend' ? s > 0 ? 'เทรนด์ขึ้น ราคาย่อแล้วปิดกลับขึ้นมาตามเทรนด์' : 'เทรนด์ลง ราคาเด้งแล้วปิดกลับลงมาตามเทรนด์' : s > 0 ? 'ไส้เทียนทะลุขอบล่าง แล้วปิดกลับเข้ามาเป็นแท่งเขียว' : 'ไส้เทียนทะลุขอบบน แล้วปิดกลับเข้ามาเป็นแท่งแดง';
  return [q.by === 'trend' ? 'ป้ายของเส้นเทรนด์หลัก' : 'ป้ายของคลื่นขอบ', t, SCORE[cls()] ? '' : counted(q.by)];
};
const unseen = q => { const c = App.chart, y = q && c.Y(q.p); return !!q && (y < (c.head || 0) || y > c.ph); };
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
  FVG: q => ['Fair Value Gap', 'ช่องว่างจากแท่งที่พุ่งแรงจนราคาซื้อขายไม่ทัน แผนใช้กึ่งกลางช่องเป็นจุดรอเข้า', 'แถบที่เห็นคือส่วนที่ยังไม่ถูกเติม ราคากลับมาแตะใน 48 แท่งราว 9 ใน 10 ครั้ง แต่ระดับอื่นที่ห่างเท่ากันก็ถูกแตะบ่อยพอกัน', q && `ขา${q.z.s > 0 ? 'ขึ้น' : 'ลง'} ${band(q.z)} ${gapNow(q.z)}`],
  Fibo: q => ['Fibonacci Retracement', { 0.5: 'ย่อกลับมาครึ่งทางของขาล่าสุด เป็นขอบตื้นสุดของช่วงที่คนนิยมรอเข้า', 0.618: 'ย่อกลับมา 61.8% ของขาล่าสุด แถบสีจากเส้นนี้ถึง 0.786 คือช่วงที่คนนิยมรอเข้า', 0.786: 'ย่อกลับมา 78.6% ของขาล่าสุด เป็นขอบลึกสุดของช่วงที่คนนิยมรอเข้า', 1: 'จุดเริ่มของขาล่าสุด ถ้าราคาผ่านไป ขานี้ใช้วัดไม่ได้แล้ว' }[q && q.f] || 'วัดว่าราคาย่อกลับมากี่ส่วนของขาล่าสุด 0.5 คือครึ่งทาง 1 คือกลับไปถึงจุดเริ่ม คนนิยมรอเข้าช่วง 0.618 ถึง 0.786', FIB, at(q)],
  cut: q => [q.u === 'D' ? 'เส้นแบ่งวัน' : 'เส้นแบ่งสัปดาห์', q.u === 'D' ? 'วันใหม่เริ่มตรงเส้นตั้งนี้ เส้นทึบคือวันจันทร์ซึ่งขึ้นสัปดาห์ใหม่' : 'สัปดาห์ใหม่เริ่มตรงเส้นตั้งนี้ นับจากวันจันทร์', '', `เริ่ม ${App.when(q.t)} น.${App.sym().tz === 7 ? ' เวลาไทย' : ''}`],
  news: q => { const K = News.KIND[q.k], h = hitOf(q.k), x = shook(q.t); return [K.full, K.what, `ที่ผ่านมา 5 นาทีแรกแกว่งกว้างราว ${Math.round(h.x)} เท่าของปกติ แอปรู้แค่เวลาประกาศ ไม่รู้ตัวเลขที่ออก`, `${dayOf(q.t)} น.${q.t > nowT() ? ' อีก ' + ago(q.t - nowT()) : x ? ' ' + x : ''}`, q.k]; },
  hours: q => ['ตลาดหุ้นสหรัฐเปิด', 'แถบสว่างคือช่วงซื้อขายปกติ 9:30–16:00 น. นิวยอร์ก ราคาแกว่งแรงสุดช่วงนี้ แท่ง 5 นาทีกว้างราว 2 เท่าของนอกแถบ เฉพาะครึ่งชั่วโมงแรกกว้างราว 4 เท่าของเฉลี่ยทั้งวัน', 'นอกแถบคนซื้อขายบน Binance เบาบางกว่าราว 3 เท่า', q && `${App.when(q.t)} ถึง ${App.when(q.u)} น.`, 'ตลาดเปิด'],
  Gap: q => { const J = q && q.J, g = J && (J.k < 0.5 ? [48, 78] : J.k < 1 ? [22, 61] : [5, 41]); return ['ช่องว่างตอนเปิดตลาด', !J ? 'ตลาดเปิดห่างจากราคาปิดรอบก่อน ถ้าราคากลับไปถึงราคาปิดนั้นเรียกว่าปิดช่อง' : `ตลาดเปิดที่ ${tx(J.o)} ${J.pc < 0 ? 'ต่ำ' : 'สูง'}กว่าราคาปิดรอบก่อน ${pct(Math.abs(J.pc), 1)} และยังไม่กลับไปถึงราคาปิดนั้น`, J ? `หุ้น 79 ตัวบน Binance ปี 2026 ช่องขนาดนี้ปิดในวันเดียวกัน ${g[0]}% ภายใน 5 วันทำการ ${g[1]}%` : '', J && `ราคาปิดรอบก่อน ${tx(J.p)}`]; },
  LONG: q => ['ฝั่งซื้อ', 'แผนได้กำไรเมื่อราคาขึ้น' + (q ? '' : ' เลขท้ายเช่น 1:4 คือเสี่ยง 1 ส่วนเพื่อหวัง 4 ส่วน'), 'สัดส่วนนี้ไม่ได้บอกโอกาสชนะ', q && `เสี่ยง 1 ส่วน เป้าไกล ${q.rr.toFixed(1)} ส่วน`],
  SHORT: q => ['ฝั่งขาย', 'แผนได้กำไรเมื่อราคาลง', 'สัดส่วนนี้ไม่ได้บอกโอกาสชนะ', q && `เสี่ยง 1 ส่วน เป้าไกล ${q.rr.toFixed(1)} ส่วน`],
  Entry: q => q && q.plan && q.plan.now ? ['จุดเข้า', 'ราคาปิดของแท่งที่ RSI สุดขั้ว แผนตามแรงเข้าทันทีที่แท่งปิด', `ถ้าราคา${q.plan.s > 0 ? 'เกิน' : 'ต่ำกว่า'} ${tx(App.chase(q.plan))} ไปแล้วไม่ต้องไล่`, at(q)] : ['จุดเข้า', 'ราคาที่แผนรอเข้า ตั้งคำสั่งรอไว้ ไม่ไล่ราคา', `ราคาไม่มาถึงใน ${E.WAIT} แท่ง ถือว่ายกเลิก`, at(q)],
  ring: q => ['ที่คุณตั้งไว้', `จะเตือนเมื่อราคา${q.d > 0 ? 'ขึ้นไป' : 'ลงมา'}แตะเส้นนี้${q.n ? ` (${q.n})` : ''} ต้องเปิดหน้านี้ค้างไว้`, `ตั้งเมื่อ ${App.when(q.t)} น.`, App.tx(q.p), 'เตือนราคา'],
  SL: q => ['Stop Loss', 'จุดตัดขาดทุน ราคามาถึงตรงนี้คือแผนผิด ให้ออก จะเสียเท่าที่ตั้งใจเสี่ยงไว้ (1R)', q && q.plan && q.plan.now ? `แผนตามแรงวางไว้ห่างจุดเข้า ${E.RSI.sl} ATR (${E.RSI.sl} เท่าของความกว้างแท่งเฉลี่ย)` : 'อยู่พ้นขอบโซนครึ่ง ATR ถ้ามีสวิงอยู่ติดกันจะหลบไปหลังสวิงนั้น', at(q)],
  TP1: q => ['Take Profit 1', 'เป้าแรก ได้กำไร 2 เท่าของที่เสี่ยง (2R)', '', at(q)],
  TP2: q => ['Take Profit 2', !q ? 'เป้าไกล แผนรอย่อวางไว้ที่ BSL หรือ SSL ฝั่งที่หวังให้ราคาไป แผนตามแรงใช้ 5 เท่าของที่เสี่ยง' : q.now ? 'เป้าไกล ได้กำไร 5 เท่าของที่เสี่ยง (5R)' + (exam('rsi2') ? ` ที่สอบมาไปถึงราว 1 ใน ${Math.round(1 / exam('rsi2')[1])} ไม้` : '') + (exam('rsi2') && cls() === 'main' && App.S.tf >= 900 ? ' แต่กำไรเฉลี่ยมากกว่าปิดที่ TP1' : '') : q.k === '3R' ? 'เป้าไกล ได้กำไร 3 เท่าของที่เสี่ยง (3R) ใช้เมื่อไม่มี BSL หรือ SSL ที่ระยะเหมาะ' : `เป้าไกล วางไว้ที่ ${q.k} ซึ่งคาดว่ามีคำสั่งกองรออยู่`, unseen(q) ? 'ลูกศรบนป้ายแปลว่าเป้าอยู่นอกกรอบราคาที่เห็นตอนนี้' : '', at(q)],
  TP: q => ['Take Profit', WORD.TP2(q)[1].replace('เป้าไกล', 'เป้ากำไร'), WORD.TP2(q)[2], at(q)],
  R: () => ['หน่วยความเสี่ยง', 'ระยะจากจุดเข้าถึง SL คือ 1R ถ้าได้ 2R คือกำไรสองเท่าของที่เสี่ยง'],
  ATR: () => ['Average True Range', 'ระยะแกว่งเฉลี่ยต่อแท่ง'],
  RSI: q => ['Relative Strength Index', 'เทียบแรงซื้อกับแรงขายของ 14 แท่งล่าสุด เกิน 50 คือแรงซื้อนำ หลายตำราบอกว่าเกิน 70 หรือต่ำกว่า 30 ให้ระวังกลับตัว แต่ AI ใช้แบบตามแรง คือเกิน 75 หรือต่ำกว่า 25 แล้วไปทางเดิมต่อ', 'AI ใช้ค่าตอนแท่งปิดเท่านั้น', q && !q.v && rsiNow(), q ? 'RSI 14' : ''],
  peak: q => ['RSI สุดขั้วครั้งล่าสุด', `แท่งนี้ปิดตอนแรง${q.s > 0 ? 'ซื้อ' : 'ขาย'}สุดขั้ว ถ้าเพิ่งเกิดใน ${E.RSI.back} แท่ง แผนรอย่อที่ไปทางเดียวกันได้เพิ่มหนึ่งข้อ`, `เกณฑ์คือ ${E.RSI.top} ขึ้นไปหรือ ${E.RSI.low} ลงมา`, `${q.v.toFixed(1)} เมื่อ ${App.barAt(q.t)}`, `RSI ${q.v.toFixed(0)}`],
  wait: q => q.dear ? ['ยังไม่มีแผน', `มีจุดเข้า ${side(q.dear.s)} ที่ ${tx(q.dear.entry)} ผ่านเกณฑ์ แต่ค่าเทรดไปกลับกิน ${pct(App.tight(q.dear))} ของระยะ SL แอปไม่นับเป็นแผนเมื่อกินถึงครึ่งหนึ่ง เพราะย้อนเทรดแล้วไม้แบบนี้ขาดทุน`] : ['ยังไม่มีแผน', q.gone ? 'ราคาในแท่งที่ยังไม่ปิดทำให้แผนล่าสุดใช้ไม่ได้แล้ว รอแท่งนี้ปิด แล้วค่อยวิเคราะห์ใหม่' : `แผนรอย่อหรือเด้งต้องผ่านอย่างน้อย ${E.MIN_SCORE} จาก 8 ข้อ แผนตามแรงต้องมีแท่งปิดที่ RSI ${E.RSI.top} ขึ้นไปหรือ ${E.RSI.low} ลงมา และไปทางเดียวกับทิศ 28 วัน ตอนนี้ยังไม่มีทั้งสองแบบ`],
  goal: q => [q.done ? 'ราคามาถึงแล้ว' : 'เป็นค่าประมาณ', 'ช่วงราคาที่คลื่นนี้น่าจะจบ คิดจากความยาวของคลื่นก่อนหน้า', '', band(q.z)],
  bad: q => ['จุดที่ทำให้นับผิด', q.off ? 'ราคาผ่านเส้นนี้ไปแล้ว การนับคลื่นชุดนี้ใช้ไม่ได้ ให้นับใหม่จากราคาล่าสุด' : 'ถ้าราคาผ่านเส้นนี้ การนับคลื่นชุดนี้ใช้ไม่ได้ ให้เลิกเชื่อแล้วนับใหม่', '', at(q)],
  past: q => [!q.s ? 'ค่ากลางของอดีต' : q.s > 0 ? 'ขอบบนของอดีต' : 'ขอบล่างของอดีต', past(q, !q.s ? 'ครึ่งหนึ่งจบสูงกว่าจุดนี้ อีกครึ่งจบต่ำกว่า' : `ราว 80% จบ${q.s > 0 ? 'ต่ำกว่า' : 'สูงกว่า'}ระดับนี้`), `นับที่ ${q.len} แท่งถัดมา`, at(q)],
  way: q => [q.s > 0 ? 'แตะด่านบนก่อน' : q.s < 0 ? 'แตะด่านล่างก่อน' : 'ยังอยู่ในกรอบ', q.s ? `โอกาสราว ${q.v}% ที่ราคาไปถึงด่าน${q.s > 0 ? 'บนก่อนด่านล่าง' : 'ล่างก่อนด่านบน'} คิดจากระยะของสองด่าน${q.n < 30 ? '' : ` กับ ${num(q.n)} จังหวะในอดีต`}` : `โอกาสราว ${q.v}% ที่ราคาไม่ไปถึงด่านไหนเลย`, `ดูต่อไม่เกิน ${q.max} แท่ง` + (q.s ? '' : ' รวมครั้งที่แตะสองด่านในแท่งเดียวจนบอกลำดับไม่ได้'), q.s ? `ด่านบนห่าง ${q.up.toFixed(App.sym().dec)} ด่านล่างห่าง ${q.dn.toFixed(App.sym().dec)}` : ''],
  race: q => ['โจทย์ฝึกทายทาง', 'ทายว่าราคาจะไปถึงเส้นบนหรือเส้นล่างก่อนกัน', '', at(q)],
  mark: q => ['เส้นจาก Claude', 'จุดราคาที่ Claude พูดถึงในคำตอบ ไม่ได้มาจากกติกาของแอป', '', at(q)],
  POC: q => ['Point of Control', 'ราคาที่ซื้อขายกันมากที่สุดในช่วงที่เห็นบนจอ โดยประมาณ เลื่อนหรือซูมแล้วค่านี้เปลี่ยนตาม', App.S.sym === 'csv' ? 'ไฟล์นี้ไม่บอกว่าใครไล่ซื้อหรือไล่ขาย แถบด้านขวาจึงแบ่งครึ่งเท่ากัน' : 'แถบเขียวด้านขวาคือแรงซื้อ แถบแดงคือแรงขาย ของแต่ละราคา', at(q)],
  Buy: q => flag(1, q), Sell: q => flag(-1, q),
  deal: q => ['ไม้ใหญ่ฝั่ง' + (q.s > 0 ? 'ซื้อ' : 'ขาย'), `มีคนไล่${q.s > 0 ? 'ซื้อ' : 'ขาย'}ก้อนใหญ่ที่ราคานี้ วงยิ่งใหญ่จำนวนยิ่งมาก`, 'รวมคำสั่งฝั่งเดียวกันที่ห่างกันไม่เกิน 1 วินาที', `${num(q.q)} ${App.sym().unit} ที่ ${tx(q.p)} เวลา ${App.when(q.t)} น.`, 'ไม้ใหญ่'],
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
for (const [k, t] of [['กรอบบน', 'ขอบบน'], ['กรอบล่าง', 'ขอบล่าง']]) WORD[k] = q => [`${t}ของกรอบราคา`, q ? `${App.S.time - q.Z.R.now > 300 ? `วางไว้ตอน ${App.when(q.Z.R.now)} น. ว่า` : ''}${ahead(q.Z)} แถบเข้มข้างในคือราวครึ่งหนึ่งของครั้ง` : `ขอบของช่วงที่ราคาน่าจะอยู่ตอน${{ stock: 'ตลาดปิด', gold: 'ตลาดทองปิด' }[App.group()] || 'จบวัน 07:00 น.'} ราว 8 ใน 10 ครั้ง`, 'บอกว่าไปได้ไกลแค่ไหน ไม่ได้บอกว่าจะขึ้นหรือลง', at(q)];
for (const [k, n, d] of IND) WORD['ind-' + k] = () => { const q = proven(k); return ['อินดิเคเตอร์', tell(k, d), q ? k === 'news' || k === 'reach' ? q[0] : `สอบบน${BARS(five(), ['zones', 'profile', 'time', 'big'].includes(k))} ${q[0]}` : '', '', n]; };
/* ผลสอบของทุกอย่างที่วาดบนกราฟ (31 ธ.ค. 2026) ด้วยโค้ดชุดเดียวกับหน้านี้ เห็นแค่แท่งที่ปิดแล้ว · แก้ engine.js หรือ lab.js แล้วต้องสอบใหม่
 * plan = ถึงเป้า 2 เท่าก่อน SL จริงกี่ %, เข้าแบบเดียวกันแต่ไม่มีข้อมูลเรื่องทิศได้กี่ % (จำลอง 10,000 รอบต่อไม้), 1 = ต่างเกินค่าคลาดเคลื่อน 95% และหักค่าเทรดแล้วยังไม่ติดลบ
 * call = ไปทางที่บอก 4 ATR ก่อนสวนกลับเท่ากันกี่ %, คลาดเคลื่อน 95% · wave = ถึงเป้าก่อนจุดที่นับผิดกี่ %, เดาสุ่ม, 1 = ดีกว่าเกินค่าคลาดเคลื่อน · twin = ฝั่งที่มากกว่าทายถูกกี่ %, ทายฝั่งเดียวตลอด
 * line = แตะแล้วเด้งกลับ 0.15 เท่าของที่แกว่งปกติต่อวันก่อนทะลุเท่ากันกี่ %, เส้นเดิมที่เลื่อนไปวางมั่วๆ ในช่วงเดียวกัน, 1 ดีกว่า 0 ไม่ต่าง -1 แย่กว่า · แท่ง 15 นาทีกับ 1 ชั่วโมง
 * ind = อินดิเคเตอร์ที่เปิดปิดได้ [ถูกทางกี่ %, คลาดเคลื่อน 95%, กี่ครั้ง] ไม้บรรทัดเดียวกับ call แท่ง 15 นาทีถึง 4 ชั่วโมง · rsi = ปิดเกิน 75/25 แล้วไปต่อ, text = เกิน 70/30 แล้วสวนกลับแบบตำรา, half = ฝั่งของ 50, ribbon = เรียงครบสิบเส้น, band = สีเส้นเทรนด์หลัก,
 *   trend กับ waves = ป้าย Buy Sell, deal = ทิศของไม้ใหญ่ (แท่ง 15 นาทีกับ 1 ชั่วโมง สอบกับ deals) · line มี poc (จุดหนาแน่นสุดของโปรไฟล์) กับ edge (ขอบของคลื่นขอบ) ด้วย · ind5 call5 line5 = แท่ง 5 นาที (1 ม.ค. 2027)
 * odds = สามฉากทัศน์บอกกี่ % แล้วเกิดจริงกี่ % · old = แบบเดิม · looks = กี่จังหวะ · band = ราคาจบต่ำกว่าขอบบน 80% และสูงกว่าขอบล่าง 80% จริงกี่ % (สามชุดนี้ใช้แท่งย้อนหลังเท่าที่หน้านี้มี 5,760 1,440 และ 360 แท่ง) */
const SCORE = {
  main: { on: 'ทอง BTC ETH', who: 'ทอง BTC และ ETH ปี 2024–2026',
    plan: [['ตามแรง 5 นาที', 34.7, 32.1], ['ตามแรง 15 นาที', 38.3, 32, 1], ['ตามแรง 1 ชั่วโมง', 43.5, 31.7, 1], ['ตามแรง 4 ชั่วโมง', 47.6, 31.6, 1], ['รอย่อหรือเด้ง', 35.4, 32.6]],
    net: 'หักค่าเทรดแล้วเหลือต่อไม้ แท่ง 4 ชั่วโมง +0.36R, 1 ชั่วโมง +0.26R, 15 นาที +0.08R (ยังไม่ชัด), 5 นาที −0.23R และแผนรอย่อ −0.14R',
    call: { big: [57.5, 3], wind: [51.7, 1.7], trend: [51.5, 1.3], bos: [51.4, 1.9], choch: [50.9, 1.4], sweep: [48.2, 1.3] }, wave: [51.7, 51.3, 0], twin: [52.9, 53],
    line: { gap: [50.4, 50.1, 0], zone: [51.6, 49.6, 1], trend: [51.8, 51.1, 0], ema: [51.1, 51.1, 0], fibo: [50.4, 50.8, 0], pool: [47.5, 50.1, -1], prior: [44.5, 50, -1], poc: [51.3, 50.8, 0], edge: [50.1, 50.9, 0] }, hits: '3,102 ถึง 50,755 ครั้งต่อแบบ คลาดเคลื่อนได้ราว ±1 ถึง ±2%',
    line5: { gap: [49.5, 50.5, -1], zone: [50.8, 50.4, 0], trend: [52.3, 51.4, 0], ema: [50.3, 51.4, -1], fibo: [51.4, 51.4, 0], pool: [50.9, 50.1, 0], prior: [44.5, 50.1, -1], poc: [50.1, 50.1, 0], edge: [50.4, 50.2, 0] }, call5: { big: [55.4, 2.1], wind: [51.2, 1], trend: [50.4, 0.8], bos: [49, 1.1], choch: [48.8, 0.7], sweep: [49.3, 0.7] },
    ind: { rsi: [54, 2.4, 4800], text: [47.3, 1.8, 10218], half: [51.2, 0.9, 33130], ribbon: [52.7, 1.7, 17035], band: [51.5, 1.3, 33130], trend: [50.8, 1.4, 7999], waves: [48, 1.4, 11169], deal: [50.3, 0.4, 206424] },
    ind5: { rsi: [50.1, 1.2, 9395], text: [49.8, 1, 21080], half: [49.7, 0.5, 74695], ribbon: [50.7, 0.9, 38426], band: [50.9, 0.8, 74695], trend: [50, 0.9, 22033], waves: [49.1, 0.7, 25935], deal: [50, 0.6, 101991] }, deals: 'ทองและ BTC ปี 2026',
    odds: [[26, 23], [36, 38], [45, 45], [54, 54], [63, 60]], old: [79, 53], looks: '3,323', band: [80, 81],
    yes: ['กรอบราคาถึงสิ้นวัน ที่ตั้งไว้ 8 ใน 10 ครั้ง จบในกรอบจริง 79.4% ทองได้ 82.4%', 'แผนตามแรงบนแท่ง 1 กับ 4 ชั่วโมง ถึงเป้าก่อน SL 44.6% เดาสุ่มได้ 31.7%', 'RSI ของกราฟใหญ่กว่าปิดเกิน 70 หรือต่ำกว่า 30 ราคาไปต่อทางเดิมถูก 57.5%', 'บนแท่ง 15 นาทีถึง 4 ชั่วโมง RSI เกิน 75 หรือต่ำกว่า 25 ราคาไปต่อ 54.0% และริบบิ้นเรียงครบ 52.7% ดีกว่าโยนเหรียญนิดเดียว', 'โอกาสในหน้าสามฉากทัศน์ ที่บอก 36% เกิดจริง 38% และที่บอก 63% เกิดจริง 60%', 'ขอบบนกับขอบล่างในหน้าเทียบอดีต บอกไว้ 80% ได้จริง 80% กับ 81%'],
    no: ['แผนตามแรงบนแท่ง 5 นาที กับแผนรอย่อหรือเด้ง ชนะเดาสุ่มนิดเดียว ค่าเทรดกินหมด', 'เทรนด์ BOS CHoCH และคลื่น Elliott บอกทางถูกพอๆ กับโยนเหรียญ', 'เส้นเทรนด์หลักกับไม้ใหญ่บอกทางถูกพอๆ กับโยนเหรียญ ส่วนป้าย Buy Sell ของคลื่นขอบแย่กว่านิดเดียว', 'อินดิเคเตอร์ที่คิดจากแท่ง 5 นาทีเอง ไม่มีตัวไหนบอกทางได้ดีกว่าโยนเหรียญ ต้องดู RSI ของกราฟ 1 ชั่วโมงแทน', 'เส้นส่วนใหญ่เด้งพอๆ กับเส้นที่วางมั่วๆ ดีกว่านิดเดียวคือโซน Supply Demand'],
    lines: ['โซน Supply Demand เด้งบ่อยกว่าเส้นมั่วราว 2 ใน 100 ครั้ง ส่วน BSL SSL กับสูงต่ำของวันก่อนถูกทะลุง่ายกว่าเส้นมั่ว จึงเหมาะเป็นเป้ามากกว่าแนวรับแนวต้าน'],
    note: 'ทองก่อนปี 2024 ใช้ทั้งแผนตามแรงและ RSI กราฟใหญ่แล้วไม่ได้ผล ที่ได้ผลคือช่วงหลังที่ทองวิ่งเป็นเทรนด์แรง' },
  alt: { on: 'อีก 40 เหรียญ', who: 'อีก 40 เหรียญ ปี 2024–2026',
    plan: [['ตามแรง 15 นาที', 34.1, 32.2], ['ตามแรง 1 ชั่วโมง', 36.7, 32], ['ตามแรง 4 ชั่วโมง', 37.8, 31.8], ['รอย่อหรือเด้ง', 34.3, 32.8]],
    net: 'หักค่าเทรดแล้วเหลือต่อไม้ ตามแรง +0.02R คลาดเคลื่อนได้ ±0.09R จึงยังบอกไม่ได้ว่ากำไรจริง และแผนรอย่อ −0.06R',
    call: { big: [52.1, 2.6], wind: [50.4, 1.5], trend: [51, 1], bos: [50.7, 1.4], choch: [51, 0.8], sweep: [48.4, 0.9] }, wave: [53.5, 52.3, 1], twin: [50.9, 52.1],
    line: { gap: [50.8, 49.3, 1], zone: [50.2, 48.8, 1], trend: [49, 49.7, 0], ema: [50, 50.3, 0], fibo: [49.2, 50.5, -1], pool: [47.6, 49, -1], prior: [46.5, 49.6, -1], poc: [49.9, 50.1, 0], edge: [49.4, 49.7, 0] }, hits: '43,754 ถึง 616,732 ครั้งต่อแบบ คลาดเคลื่อนได้ไม่เกิน ±1%',
    line5: { gap: [50.2, 49.7, 0], zone: [49.9, 49.5, 0], trend: [49.2, 49.8, 0], ema: [49.9, 50.2, 0], fibo: [49.5, 50.2, 0], pool: [49.4, 49.6, 0], prior: [46.5, 49.5, -1], poc: [49.6, 50.1, 0], edge: [49.4, 49.7, 0] }, call5: { big: [51.8, 1.9], wind: [50.1, 0.8], trend: [50.6, 0.5], bos: [49.7, 0.7], choch: [49.5, 0.5], sweep: [49.5, 0.5] },
    ind: { rsi: [51.7, 1.8, 56836], text: [48.5, 1.3, 132484], half: [51.2, 0.7, 426365], ribbon: [52.1, 1.3, 221192], band: [51, 1, 426365], trend: [51, 1, 116719], waves: [48.8, 1, 153013], deal: [51, 1, 265248] },
    ind5: { rsi: [50.6, 1, 121118], text: [49.5, 0.7, 292683], half: [50.5, 0.4, 979468], ribbon: [51.2, 0.8, 504996], band: [50.9, 0.6, 979468], trend: [50.6, 0.6, 304196], waves: [49.2, 0.6, 359571], deal: [50.6, 0.4, 147804] }, deals: '27 เหรียญ เดือน พ.ย. กับ ธ.ค. 2026',
    odds: [[26, 25], [36, 36], [45, 45], [54, 55], [63, 61]], old: [80, 51], looks: '17,037', band: [78, 84],
    yes: ['กรอบราคาถึงสิ้นวัน ที่ตั้งไว้ 8 ใน 10 ครั้ง จบในกรอบจริง 80.0%', 'โอกาสในหน้าสามฉากทัศน์ ที่บอก 36% เกิดจริง 36% และที่บอก 63% เกิดจริง 61%', 'ขอบบนกับขอบล่างในหน้าเทียบอดีต บอกไว้ 80% ได้จริง 78% กับ 84%'],
    no: ['แผนตามแรงถึงเป้าก่อน SL 34.9% เดาสุ่มได้ 32.1% ยังไม่พ้นความบังเอิญ', 'แผนรอย่อหรือเด้งชนะเดาสุ่มนิดเดียว ค่าเทรดกินหมด', 'เทรนด์ BOS CHoCH และ RSI กราฟใหญ่กว่า บอกทางถูกพอๆ กับโยนเหรียญ', 'อินดิเคเตอร์ที่ดีกว่าโยนเหรียญมีแค่ริบบิ้นเรียงครบบนแท่ง 15 นาทีถึง 4 ชั่วโมง (52.1%) นอกนั้นพอๆ กับโยนเหรียญ', 'คลื่น Elliott ดีกว่าเดาสุ่มแค่ราว 1 ใน 100 ครั้ง', 'เส้นที่ดีกว่าเส้นมั่วคือ FVG กับโซน แต่ดีกว่าแค่ 1 ถึง 2 ใน 100 ครั้ง'],
    lines: ['FVG กับโซนเด้งบ่อยกว่าเส้นมั่ว 1 ถึง 2 ใน 100 ครั้ง ส่วน BSL SSL Fibo กับสูงต่ำของวันก่อนถูกทะลุง่ายกว่าเส้นมั่ว'] },
  stock: { on: 'หุ้น 79 ตัว', who: 'หุ้นสหรัฐ 79 ตัวบน Binance ปี 2026',
    plan: [['ตามแรง 15 นาที', 30.9, 31.9], ['ตามแรง 1 ชั่วโมง', 29.2, 31.8], ['ตามแรง 4 ชั่วโมง', 30.9, 32], ['รอย่อหรือเด้ง', 33.1, 32.1]],
    net: 'หักค่าเทรดแล้วเหลือต่อไม้ ตามแรง −0.11R และแผนรอย่อ −0.17R',
    call: { big: [49.3, 2.8], wind: [49.1, 1.9], trend: [50.1, 1.3], bos: [49.8, 2.2], choch: [50.9, 1.9], sweep: [49.3, 1.2] }, wave: [51.2, 50.5, 0], twin: [50.3, 51.4],
    line: { gap: [48.6, 46.3, 1], zone: [47.3, 45.7, 1], trend: [47.3, 46.7, 0], ema: [48.2, 47.7, 0], fibo: [47.3, 47.5, 0], pool: [45.6, 46, 0], prior: [41.9, 44.5, -1], poc: [48.3, 47.7, 0], edge: [47.1, 47.9, 0] }, hits: '13,208 ถึง 198,819 ครั้งต่อแบบ คลาดเคลื่อนได้ราว ±1%',
    line5: { gap: [48.9, 46.4, 1], zone: [48.4, 46.3, 1], trend: [49, 47.6, 1], ema: [48.7, 48.2, 0], fibo: [48.1, 48, 0], pool: [48, 46.4, 1], prior: [41.9, 44.5, -1], poc: [48.8, 48.1, 0], edge: [48.2, 47.9, 0] }, call5: { big: [51.5, 2.5], wind: [50.3, 1.1], trend: [50.6, 1.1], bos: [49.1, 1.4], choch: [48.7, 0.8], sweep: [48.9, 0.7] },
    ind: { rsi: [49.4, 2.4, 27350], text: [50.3, 2.1, 55452], half: [50.1, 1.1, 150712], ribbon: [49.7, 1.8, 79663], band: [49.7, 1.5, 150712], trend: [50.1, 1.4, 35656], waves: [49.4, 1.3, 52346], deal: [50, 0.4, 630499] },
    ind5: { rsi: [49.2, 1.5, 53072], text: [50.5, 1.3, 113888], half: [49.8, 0.7, 340006], ribbon: [50.4, 1.3, 179483], band: [50.9, 1, 340006], trend: [49.5, 1.1, 96484], waves: [48.5, 1, 112701], deal: [50.3, 0.2, 307979] }, deals: 'หุ้น 44 ตัว เดือน พ.ย. กับ ธ.ค. 2026',
    odds: [[26, 25], [36, 33], [45, 43], [54, 54], [63, 62]], old: [78, 55], looks: '15,628', band: [80, 80],
    yes: ['กรอบราคาถึงตลาดปิด ที่ตั้งไว้ 8 ใน 10 ครั้ง ปิดในกรอบจริง 77.5%', 'โอกาสในหน้าสามฉากทัศน์ ที่บอก 36% เกิดจริง 33% และที่บอก 63% เกิดจริง 62%', 'ขอบบนกับขอบล่างในหน้าเทียบอดีต บอกไว้ 80% ได้จริง 80% ทั้งสองขอบ'],
    no: ['แผนตามแรงถึงเป้าก่อน SL 30.5% ไม่ดีกว่าเดาสุ่มที่ได้ 31.9%', 'แผนรอย่อหรือเด้งได้ 33.1% เดาสุ่มได้ 32.1% ต่างกันไม่พ้นความบังเอิญ', 'เทรนด์ BOS CHoCH คลื่น Elliott และ RSI กราฟใหญ่กว่า บอกทางถูกพอๆ กับโยนเหรียญ', 'อินดิเคเตอร์ทุกตัวบอกทางถูกพอๆ กับโยนเหรียญ ทั้งแท่ง 5 นาทีและแท่งที่ใหญ่กว่า', 'เส้นที่ดีกว่าเส้นมั่วคือ FVG กับโซน แต่ดีกว่าแค่ราว 2 ใน 100 ครั้ง'],
    lines: ['มีแค่ FVG กับโซนที่เด้งบ่อยกว่าเส้นมั่ว และมากกว่าแค่ราว 2 ใน 100 ครั้ง ใช้เป็นจุดสังเกตได้ แต่ไม่พอเป็นเหตุผลให้เข้า', 'ลองแนวที่คนเทรดหุ้นนิยมอีก 33 แบบ เช่น VWAP ราคาปิดวันก่อน สูงกับต่ำก่อนตลาดเปิด ครึ่งชั่วโมงแรก POC เส้นเฉลี่ยรายวัน และเลขกลม ไม่มีแบบไหนเด้งดีกว่าเส้นมั่ว จึงไม่เพิ่ม'] }
};
// อ่านผลสอบตามกราฟที่เปิดอยู่: แท่ง 5 นาทีลงไปใช้ผลของแท่ง 5 นาที นอกนั้นใช้ของแท่ง 15 นาทีถึง 4 ชั่วโมง · ต่างจาก 50% อย่างน้อย 2 และเกินค่าคลาดเคลื่อน จึงนับว่าดีกว่าหรือแย่กว่า
const many = L => L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} และ${/^[A-Z]/.test(L[L.length - 1]) ? ' ' : ''}${L[L.length - 1]}`, five = () => App.S.tf <= 300, BARS = (q, line) => q ? 'แท่ง 5 นาที' : line ? 'แท่ง 15 นาทีกับ 1 ชั่วโมง' : 'แท่ง 15 นาทีถึง 4 ชั่วโมง', grade = ([v, e]) => Math.abs(v - 50) >= 2 && Math.abs(v - 50) > e ? Math.sign(v - 50) : 0;
const coin = q => { const g = grade(q); return g > 0 ? 'ดีกว่าโยนเหรียญ' + (q[0] < 55 ? 'นิดเดียว' : '') : g < 0 ? 'แย่กว่าโยนเหรียญนิดเดียว' : 'พอๆ กับโยนเหรียญ'; }, drop = h => h[2] > 0 ? 'ดีกว่านิดเดียว' : h[2] < 0 ? 'แนวนี้ถูกทะลุง่ายกว่าด้วยซ้ำ' : 'ไม่ต่างกัน';
const plainDay = () => App.S.tf < 86400 && (cls() === 'stock' ? App.S.ses === 'ny' : App.S.cut !== 'ny');      // สูงต่ำวันก่อนสอบไว้เฉพาะที่ตัดวันแบบตั้งต้น
// ความแม่นของอินดิเคเตอร์ตัวที่ k กับกลุ่มของกราฟที่เปิดอยู่: [ข้อความ, 1 ดีกว่าสุ่ม 0 พอๆ กัน -1 แย่กว่า] · ไฟล์ของผู้ใช้ไม่มีผลสอบ
function proven(k, q = five()) {
  const R = SCORE[cls()]; if (!R) return null; const I = q ? R.ind5 : R.ind, L = q ? R.line5 : R.line, way = (t, v) => [`${t} ${v[0].toFixed(1)}% ${coin(v)}`, grade(v)], hit = (t, h) => [`${t}แตะแล้วเด้ง ${h[0].toFixed(1)}% เส้นที่วางมั่วๆ เด้ง ${h[1].toFixed(1)}% ${drop(h)}`, h[2]];
  return k === 'rsi' ? way('เกิน 75 หรือต่ำกว่า 25 แล้วราคาไปต่อ', I.rsi) : k === 'ribbon' ? way('เรียงครบทุกเส้นแล้วราคาไปต่อ', I.ribbon) : k === 'trend' ? [`สีเส้นบอกทางถูก ${I.band[0].toFixed(1)}% ป้าย Buy Sell ถูก ${I.trend[0].toFixed(1)}% ${coin(I.trend)}`, grade(I.trend)] : k === 'waves' ? way('ป้าย Buy Sell ถูกทาง', I.waves)
    : k === 'big' ? way('หลังไม้ใหญ่ ราคาไปทางเดียวกัน', I.deal) : k === 'zones' ? hit('', L.zone) : k === 'profile' ? hit('POC ', L.poc) : k === 'time' && plainDay() ? hit('สูงต่ำวันก่อนกับสัปดาห์ก่อน ', L.prior) : k === 'reach' ? App.framed() ? [`ตั้งไว้ 8 ใน 10 ครั้ง จบในกรอบจริง ${HELD[kindR()][App.framed()].toFixed(1)}%`, 1] : null
    : k === 'news' ? (x => [`5 นาทีแรกหลังข่าวแกว่ง ${Math.min(...x).toFixed(1)} ถึง ${Math.max(...x).toFixed(1)} เท่าของปกติ`, 0])(Object.keys(News.KIND).map(k => hitOf(k).x)) : null;
}
const LINES = { zone: 'Supply Demand', gap: 'FVG', trend: 'เส้นเทรนด์', ema: 'EMA 50 กับ 200', fibo: 'Fibo 0.618', pool: 'BSL SSL', prior: 'สูงต่ำวันก่อนและสัปดาห์ก่อน', poc: 'POC ของโปรไฟล์วอลุ่ม', edge: 'ขอบของคลื่นขอบ' }, TOOLS = { rsi: 'RSI เกิน 75/25 ไปต่อ', text: 'RSI เกิน 70/30 สวนกลับ', half: 'RSI เหนือหรือใต้ 50', ribbon: 'ริบบิ้นเรียงครบ', band: 'สีเส้นเทรนด์หลัก', trend: 'ป้ายเส้นเทรนด์หลัก', waves: 'ป้ายคลื่นขอบ', deal: 'ทิศของไม้ใหญ่' }, SIGNS = { big: 'RSI กราฟใหญ่สุดขั้ว', wind: 'ทิศ 28 วัน', trend: 'เทรนด์บนกราฟ', bos: 'BOS ไปต่อ', choch: 'CHoCH กลับทิศ', sweep: 'กวาดแล้วกลับ' };
const waved = R => `สอบกับ${R.on} คลื่น Elliott ที่นับได้ไปถึงเป้าก่อนจุดที่นับผิด ${R.wave[0]}% เดาสุ่มได้ ${R.wave[1]}% ${R.wave[2] ? 'ดีกว่านิดเดียว' : 'ไม่ต่างกัน'} ใช้ดูโครงสร้างได้ แต่ไม่พอจะใช้เลือกฝั่ง`;
let group = {};                                                // กลุ่มที่เลือกดูในหน้า "อะไรแม่นจริง" ใช้จนกว่าจะเปลี่ยนไปเปิดตัวของกลุ่มอื่น
function proof() {
  const own = SCORE[cls()] ? cls() : 'main', g = group.of === own ? group.k : own, R = SCORE[g], f1 = v => v.toFixed(1) + '%', li = (ok, t) => el('li', { class: ok ? 'yes' : 'no' }, SVG(ok ? YES : NO), el('span', {}, t));
  const num2 = (t, on) => el('td', { class: on ? 'ink' : 'dim', style: on ? 'font-weight:600' : '' }, t), T = (h, L) => el('table', {}, el('tr', {}, h.map(t => el('th', {}, t))), L.map(([n, a, b, on, on2]) => el('tr', {}, el('td', {}, n), num2(a, on), b == null ? '' : num2(b, on2))));
  const both = (N, A, B) => T(['', '15 นาที–4 ชม.', '5 นาที'], Object.entries(N).map(([k, n]) => [n, `${f1(A[k][0])} ±${A[k][1].toFixed(1)}`, `${f1(B[k][0])} ±${B[k][1].toFixed(1)}`, grade(A[k]) > 0, grade(B[k]) > 0])), pick5 = s => Object.keys(LINES).filter(k => R.line5[k][2] === s), w5 = s => many(pick5(s).map(k => LINES[k])), gap5 = pick5(1).map(k => Math.round(R.line5[k][0] - R.line5[k][1])), any = [R.ind, R.ind5].some(I => Object.values(I).some(v => grade(v) > 0));
  return [
    el('section', {}, el('div', { class: 'seg', role: 'group', 'aria-label': 'กลุ่มที่สอบ', style: 'margin:-4px -8px 8px' }, [['main', 'ทอง BTC ETH'], ['alt', 'เหรียญอื่น'], ['stock', 'หุ้น']].map(([k, n]) => el('button', { 'aria-pressed': g === k, onclick: () => { group = { of: own, k }; App.view(); } }, n))),
      el('ul', { class: 'why' }, R.yes.map(t => li(1, t)), R.no.map(t => li(0, t))), R.note ? sm(R.note) : ''),
    el('section', {}, h3('แผนเข้าเทรด'), T(['', 'ถึงเป้าก่อน SL', 'เดาสุ่ม'], R.plan.map(([n, a, b, on]) => [n, f1(a), f1(b), on])), P(R.net), sm('เป้าคือ 2 เท่าของความเสี่ยง ต้องถึงเป้าก่อน SL เกิน 33.3% จึงเริ่มมีกำไรก่อนหักค่าเทรด')),
    el('section', {}, h3('อินดิเคเตอร์ไหนบอกทางถูก'), both(TOOLS, R.ind, R.ind5), P(any ? 'ตัวหนาคือดีกว่าโยนเหรียญจริง ที่เหลือพอๆ กันหรือแย่กว่า' : 'ไม่มีตัวไหนดีกว่าโยนเหรียญ'), sm(`ถูกทางคือราคาไปทางที่บอก 4 ATR ก่อนสวนกลับเท่ากัน โยนเหรียญได้ 50% ตัวเลขหลัง ± คือค่าคลาดเคลื่อน ต้องต่างจาก 50 อย่างน้อย 2 และเกินค่านี้จึงนับว่าดีกว่า · ป้ายคือป้าย Buy Sell · ไม้ใหญ่สอบกับ${R.deals} ไม่มีแท่ง 4 ชั่วโมง`), btn('เปิดหน้าอินดิเคเตอร์', () => App.open('ind'))),
    el('section', {}, h3('ป้ายที่ AI วาดบอกทิศถูกไหม'), both(SIGNS, R.call, R.call5), P(waved(R)), sm('วัดแบบเดียวกับตารางบน RSI กราฟใหญ่คือกราฟใหญ่กว่าหนึ่งขั้น (แท่ง 5 นาทีดูของ 1 ชั่วโมง) สุดขั้วคือปิดเกิน 70 หรือต่ำกว่า 30')),
    el('section', {}, h3('เส้นไหนเด้งจริง'), T(['', 'แตะแล้วเด้ง', 'เส้นมั่ว'], Object.entries(LINES).map(([k, n]) => [n, f1(R.line[k][0]), f1(R.line[k][1]), R.line[k][2] > 0])), R.lines.map(t => P(t)), P(`แท่ง 5 นาที ${w5(1) ? `ที่เด้งบ่อยกว่าเส้นมั่วคือ ${w5(1)} แต่ดีกว่าแค่ราว ${Math.min(...gap5)} ถึง ${Math.max(...gap5)} ใน 100 ครั้ง` : 'ไม่มีเส้นไหนเด้งดีกว่าเส้นมั่ว'}${w5(-1) ? ` ที่ถูกทะลุง่ายกว่าเส้นมั่วคือ ${w5(-1)}` : ''}`), sm(`เด้งคือราคาแตะแล้วกลับไป 0.15 เท่าของที่แกว่งปกติต่อวัน ก่อนจะทะลุไปไกลเท่ากัน เส้นมั่วคือเส้นเดิมที่เลื่อนไปวางราคาอื่นในช่วงเดียวกัน แท่ง 15 นาทีกับ 1 ชั่วโมง ${R.hits}`)),
    el('section', {}, h3('โอกาสในสามฉากทัศน์ตรงไหม'), T(['แอปบอก', 'เกิดจริง'], R.odds.map(([a, b]) => [a + '%', b + '%', null, 1])), P(`แบบเดิมนับเฉพาะ 40 ช่วงที่กราฟคล้ายตอนนี้ ครั้งที่บอก 70% ขึ้นไป (เฉลี่ย ${R.old[0]}%) เกิดจริงแค่ ${R.old[1]}% จึงเปลี่ยนมาคิดจากระยะของด่านกับทุกช่วงในอดีตแทน`), sm(`สอบ ${R.looks} จังหวะ แท่ง 15 นาทีถึง 4 ชั่วโมง ดูต่อ 48 แท่ง ใช้แท่งย้อนหลังเท่าที่หน้านี้มี`), btn('เปิดสามฉากทัศน์', () => App.fork({ open: true }))),
    el('section', {}, h3('ทดสอบยังไง'), P('ย้อนไปทีละจังหวะในอดีต ให้แอปเห็นเฉพาะแท่งที่ปิดแล้ว ณ ตอนนั้น จดสิ่งที่มันบอกไว้ แล้วเปิดแท่งจริงหลังจากนั้นดูว่าถูกไหม ใช้โค้ดชุดเดียวกับหน้านี้ ส่วนกฎกับสูตรเลือกจากราคาก่อนปี 2024 ซึ่งไม่ได้เอามานับในตาราง'),
      P('"เดาสุ่ม" ของแผน คือใช้จุดเข้า SL และเป้าเดียวกัน แล้วให้ราคาเดินต่อด้วยแท่งจริงของ 60 วันก่อนหน้าที่หยิบมาสลับกัน 10,000 รอบ ตามวิธี Time Machine ของ ', web('day-trader-skill', 'https://github.com/Jakeschincariol/day-trader-skill'), ' ต่างกันที่ตัดทิศของช่วงนั้นออก การเดาจึงไม่ได้เปรียบจากเทรนด์'), sm(`ชุดนี้สอบกับ${R.who} ผลย้อนหลังไม่รับประกันอนาคต`))
  ];
}
const go = (v, t) => el('button', { class: 'btn', 'data-go': v, style: 'margin-top:8px' }, t);      // ปุ่มในป๊อปอัป app.js เป็นคนเปิดหน้าให้ (กันนิ้วที่เพิ่งแตะป้ายไปโดนปุ่ม)
const LINE = { POC: 'poc', Supply: 'zone', Demand: 'zone', FVG: 'gap', BSL: 'pool', SSL: 'pool', Fibo: 'fibo', PDH: 'prior', PDL: 'prior', PWH: 'prior', PWL: 'prior' }, AHEAD = new Set([...Object.keys(LINE).filter(k => k !== 'POC'), 'Entry', 'PMH', 'PML', 'เปิดวัน', 'เปิดสัปดาห์', 'เปิดเดือน', 'Gap', 'mark', 'bad', 'ด่านบน', 'ด่านล่าง', 'เป้าบน', 'เป้าล่าง']);
// ต่อท้ายคำอธิบายของป้าย: โอกาสที่ราคาไปแตะแนวนั้น กับผลสอบของป้ายหรือเส้นแบบนั้น
function more(k, q) {
  if (k === 'news') return q ? [go('news', 'ดูปฏิทินข่าว')] : [];
  const g = cls(), R = SCORE[g], S = App.S, out = [], say = t => out.push(`สอบกับ${R.on}${t}`); if (!R || !q) return out;
  if (AHEAD.has(k)) { const Z = App.around(), A = Z && Z.R, c = Z ? Z.c : App.lastPx(), z = q.z, p = z ? c > z.top ? z.top : c < z.bot ? z.bot : c : q.p; if (A && p !== c) out.push(`โอกาส${k === 'Gap' ? 'กลับไปปิดช่อง' : 'แตะ'}${till(A)} ราว ${likely(A.touch(p, c), A)}`); }
  const q5 = five(), L = q5 ? R.line5 : R.line, I = q5 ? R.ind5 : R.ind, C = q5 ? R.call5 : R.call; let h = L[LINE[k]]; if (LINE[k] === 'fibo' && q.f !== 0.618 || LINE[k] === 'prior' && (S.tf >= 86400 || (g === 'stock' ? S.ses !== 'ny' : S.cut === 'ny'))) h = null;      // สอบไว้แค่เส้น 0.618 กับสูงต่ำที่ตัดวันแบบตั้งต้น
  if (h) say(` บน${BARS(q5, 1)} แตะแล้วเด้ง ${h[0]}% เส้นที่วางมั่วๆ เด้ง ${h[1]}% ${drop(h)}`);
  const c = C[{ BOS: 'bos', CHoCH: 'choch' }[k]]; if (c) say(` ${BARS(q5)} ป้ายนี้บอกทางถูก ${c[0]}% ${coin(c)} ใช้ดูโครงสร้างได้ แต่ไม่พอเป็นเหตุผลให้เข้า`);
  if (k === 'RSI') say(` ${BARS(q5)} เกิน 75 หรือต่ำกว่า 25 แล้วไปต่อ ${I.rsi[0].toFixed(1)}% ${coin(I.rsi)} ส่วนสวนกลับที่ 70 หรือ 30 แบบตำราถูก ${I.text[0].toFixed(1)}%`);
  if (k === 'Buy' || k === 'Sell') { const c = I[q.by]; say(` ${BARS(q5)} ป้ายแบบนี้ถูกทาง ${c[0].toFixed(1)}% จาก ${num(c[2])} ครั้ง ${coin(c)} ไม่พอเป็นเหตุผลให้เข้า`); return out.map(t => sm(t)).concat(go('proof', 'อะไรแม่นจริง')); }
  if (k === 'deal') out.push(`สอบกับ${R.deals} ${BARS(q5, 1)} หลังไม้ใหญ่ราคาไปทางเดียวกัน ${I.deal[0].toFixed(1)}% ${coin(I.deal)}`);
  if (k === 'goal') say(` แท่ง 15 นาทีถึง 4 ชั่วโมง ถึงเป้าก่อนจุดที่นับผิด ${R.wave[0]}% เดาสุ่มได้ ${R.wave[1]}%`);
  if (k === 'past' && q.s) say(` แท่ง 15 นาทีถึง 4 ชั่วโมง เป็นจริง ${R.band[q.s > 0 ? 0 : 1]}% ของครั้ง`);
  if (k === 'way' && q.s) { const z = R.odds.reduce((a, b) => Math.abs(b[0] - q.v) < Math.abs(a[0] - q.v) ? b : a); if (Math.abs(z[0] - q.v) <= 6) say(` แท่ง 15 นาทีถึง 4 ชั่วโมง ที่บอกราว ${z[0]}% เกิดจริง ${z[1]}%`); }
  return out.map(t => sm(t));
}
const BELL = '<path d="M5 17h14c-1.400-1.500-2-3.200-2-5.500V10a5 5 0 0 0-10 0v1.500c0 2.300-.600 4-2 5.500zM10 20.300h4"/>'.replace(/(\d?\.\d)00/g, '$1');
const edge = z => { const c = App.lastPx(); return c > z.top ? z.top : c < z.bot ? z.bot : c; };      // ขอบโซนฝั่งที่ราคาจะเจอก่อน
// ปุ่มตั้งหรือเลิกเตือนตรงราคาของป้าย มีเฉพาะตอนราคาสด · ป้ายที่เป็นเหตุการณ์ในอดีตไม่มี
function bellBtn(k, q) {
  const r = Live.can && q && App.bar(); if (!r || !(k === 'ring' || AHEAD.has(k) || ['SL', 'TP', 'TP1', 'TP2', 'POC', 'กรอบบน', 'กรอบล่าง', 'goal'].includes(k))) return ''; const p = q.z ? edge(q.z) : q.p, on = Mind.open(p); if (!(p > 0) || !on && Math.abs(p - r[4]) < 0.5 * 10 ** -App.sym().dec) return '';
  return el('button', { class: 'btn', 'data-ring': p, 'data-name': k === 'ring' ? q.n : NAME[k] || q.a || k }, SVG(BELL), on ? `เลิกเตือนที่ ${App.tx(p)}` : `เตือนเมื่อแตะ ${App.tx(p)}`);
}
const NAME = { mark: 'เป้าคลื่น', goal: 'เป้าคลื่น', bad: 'จุดที่นับผิด', Entry: 'จุดเข้า' };
// เนื้อหาป๊อปอัปของป้ายที่แตะ ป้ายเดียวอาจมีหลายคำ เช่น "PDH PWH"
const words = L => L.filter(([k]) => WORD[k]).map(([k, q], i, M) => { const [n, t, r, v, a] = WORD[k](q); return el('div', {}, el('b', {}, a || q && q.a || k), ' ', el('span', { class: 'dim' }, n), v ? el('p', { class: 'val' }, v) : '', el('p', {}, t), r && L.length < 2 ? sm(r) : '', i === M.length - 1 ? [more(k, q), bellBtn(k, q)] : ''); });
const glossary = () => {                                        // รายการคำย่อที่เจอบนกราฟของกรอบเวลานี้
  const t = App.S.tf, U = t < 86400 ? 'DW' : t < 604800 ? 'WM' : 'MY';
  return el('dl', {}, ['HH', 'HL', 'LH', 'LL', 'BOS', 'CHoCH', 'BSL', 'SSL', 'Supply', 'Demand', 'FVG', 'Fibo', ...[...U].flatMap(u => [`P${u}H`, `P${u}L`]), 'LONG', 'SHORT', 'Entry', 'SL', 'TP1', 'TP2', 'R', 'ATR', 'RSI', ...(App.S.ind.profile ? ['POC'] : []), ...(App.framed() ? ['กรอบบน', 'กรอบล่าง'] : []), ...(App.group() === 'stock' ? ['Gap'] : [])].map(k => { const [n, x] = WORD[k](); return [el('dt', {}, k), el('dd', {}, el('span', { class: 'ink' }, n), ' ', x)]; }));
};

/* ---------- AI Lab ---------- */
const MENU = [
  ['pick', 'เลือกเหรียญและหุ้น', '', '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.400 15.400 21 21"/>'],
  ['radar', 'เรดาร์', 'ตัวที่ติดดาวไว้ กราฟไหนมีแผนที่ยังเข้าได้ตอนนี้', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12 18.400 5.600M12 12h.01"/>'],
  ['ring', 'เตือนราคา', () => { const n = App.S.mind.ring.filter(x => !x.end).length; return n ? `กำลังเฝ้า ${n} จุด` : 'ตั้งราคาไว้ แตะเมื่อไหร่ดังเมื่อนั้น'; }, BELL],
  ['note', 'ไม้ที่จดไว้', () => { const L = App.S.mind.note, n = L.filter(x => !x.end).length; return L.length ? `จดไว้ ${L.length} ไม้${n ? ` กำลังตาม ${n} ไม้` : ''}` : 'จดแผนไว้ แล้วตามให้ว่าโดน SL หรือถึง TP'; }, '<path d="M6 3.500h12v17H6zM9 8h6M9 12h6M9 16h3.500"/>'],
  ['news', 'ปฏิทินข่าว', 'เงินเฟ้อ ราคาผู้ผลิต จ้างงาน และเฟด ออกเมื่อไหร่ แกว่งแรงแค่ไหน', '<path d="M4 6h16v14H4zM4 10.500h16M8.500 3.500v4M15.500 3.500v4M12 13v3.200M12 18h.01"/>'],
  ['proof', 'อะไรแม่นจริง', 'ย้อนเทรดทุกแผน ทุกเส้น ทุกป้าย เทียบกับเดาสุ่ม', '<path d="M12 3 5 5.800v5.700c0 4.400 2.900 7.600 7 9.500 4.100-1.900 7-5.100 7-9.500V5.800z"/><path d="m8.800 12 2.300 2.300 4.300-4.600"/>'],
  ['since', 'ผลหลังล็อกกฎ', 'ทุกแผนที่เกิดหลัง 27 ธ.ค. 2026 จบยังไงบ้าง นับเองทุกไม้', '<path d="M4 20V4M4 20h16M8 15.500l3.500-4 3 2.500L20 7.500"/><path d="M16 7.500h4v4"/>'],
  ['fork', 'สามฉากทัศน์', 'ขึ้น ลง หรือแกว่ง พร้อมโอกาสที่สอบแล้วตรงกับของจริง', '<path d="M4 12h4c5 0 5-7 11-7M8 12h11M8 12c5 0 5 7 11 7M16.500 2.500 19 5l-2.500 2.500M16.500 16.500 19 19l-2.500 2.500"/>'],
  ['twin', 'เทียบอดีต', 'หาช่วงที่หน้าตาเหมือนตอนนี้ แล้วดูว่าต่อจากนั้นไปทางไหน', '<path d="m3 9 4-4 4 5 4-6 6 4M3 19l4-4 4 5 4-6 6 4"/>'],
  ['heat', 'ลอง SL/TP 36 แบบ', 'ตั้งแบบไหนถึงเหลือกำไรหลังหักค่าเทรด', '<path d="M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16"/>'],
  ['bt', 'สถิติย้อนหลัง', 'ถ้าทำตามแผน AI ทุกไม้ จะได้หรือเสีย', '<path d="M3 20h18M4 15l4-5 4 3 4-7 5 3"/>'],
  ['quiz', 'ฝึกทายทาง', 'ทายแข่งกับ AI บนกราฟจริงที่สุ่มมา', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/><path d="M12 12h.01"/>'],
  ['lot', 'คำนวณขนาดไม้', 'เสี่ยงกี่เปอร์เซ็นต์ ควรซื้อเท่าไหร่หรือกี่ล็อต', '<path d="M5 3h14v18H5zM8.500 7h7M8.500 12h.01M12 12h.01M15.500 12h.01M8.500 16.500h.01M12 16.500h3.500"/>'],
  ['match', 'ปรับราคาให้ตรงโบรก', 'พิมพ์ราคาที่เห็นใน MT4 MT5 แล้วทั้งกราฟขยับตาม', '<path d="M4 8h13M13.500 4.500 17 8l-3.500 3.500M20 16H7M10.500 12.500 7 16l3.500 3.500"/>'],
  ['share', 'แชร์กราฟนี้', 'เป็นรูปพร้อมลิงก์ที่เปิดกราฟเดียวกัน', '<path d="M12 15V3.500M7.800 7.500 12 3.300l4.200 4.200M6.500 11H5v9.500h14V11h-1.500"/>'],
  ['csv', 'เปิดกราฟของคุณ', 'ไฟล์ CSV จาก MT4 MT5 หรือ TradingView', '<path d="M13 3H6v18h12V8zM13 3v5h5M12 17.500v-6M9.500 14 12 11.500l2.500 2.500"/>'],
  ['keys', 'คีย์ลัดและเมาส์', 'ใช้บนคอมให้เร็วขึ้น', '<path d="M3 6.500h18v11H3zM6.500 10h.01M10 10h.01M14 10h.01M17.500 10h.01M8 14h8"/>'],
  ['about', 'ที่มาและข้อจำกัด', 'ราคามาจากไหน AI ใช้กติกาอะไร', '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500h.01"/>']
].map(a => { a[3] = a[3].replace(/(\d)\.(\d)00/g, '$1.$2'); return a; });
const fine = () => matchMedia('(hover:hover) and (pointer:fine)').matches, has = { match: () => Live.can && App.S.sym !== 'csv', share: () => Live.can && App.S.sym !== 'csv', keys: fine };
const GROUPS = [['หาจังหวะเข้า', ['pick', 'radar', 'ring', 'note', 'news']], ['ดูว่าแม่นแค่ไหน', ['proof', 'since', 'bt', 'heat']], ['ดูกราฟอีกมุม', ['fork', 'twin', 'quiz']], ['เครื่องมือ', ['lot', 'match', 'share', 'csv', 'keys', 'about']]];
const lab = () => GROUPS.flatMap(([n, K]) => [el('h3', { class: 'cap' }, n), el('div', { class: 'list' }, K.map(k => MENU.find(m => m[0] === k)).filter(m => !has[m[0]] || has[m[0]]()).map(([k, n, d, i]) => el('button', { onclick: () => { App.open(k); if (k === 'fork' || k === 'twin') App[k]({ stay: true }); if (k === 'quiz') quizNext(); } }, el('span', { class: 'ico' }, SVG(i)), el('span', {}, el('b', {}, n), el('small', {}, typeof d === 'function' ? d() : d || `${count_('coin')} เหรียญ หุ้นสหรัฐ ${count_('stock')} ตัว และทอง`)), el('span', { class: 'dim' }, SVG('<path d="m9 5 7 7-7 7"/>'), ''))))]);
const count_ = g => Object.keys(App.SYM).filter(k => App.SYM[k].group === g && App.has(k)).length;

let home = 0;                                                  // เวลาเดิมก่อนกระโดดไปดูอดีต (Infinity = ราคาสด)
const back = () => home ? btn(home === Infinity ? 'กลับไปราคาสด' : 'กลับไป ' + App.when(home), async () => { const t = home; home = 0; if (t === Infinity) await App.goLive(); else App.goto(t, { ms: 300 }); App.twin({ stay: true }); }) : '';
function fork() {
  const A = App.A; if (!A || A.kind !== 'fork') return [el('section', {}, P('กางสามทางที่ราคาอาจไป พร้อมโอกาสว่าจะไปถึงด่านไหนก่อน'), btn('กางฉากทัศน์ตรงนี้', () => App.fork({ stay: true }), 1))];
  const f = A.f, o = f.odds.say, R = SCORE[cls()], L = f.like, D = App.sym().dec, c = App.G.D.c[A.end], up = f.up[0].p - c, dn = c - f.dn[0].p, bar = (n, v, k) => el('div', { class: 'bar' }, el('span', {}, n), el('div', {}, el('i', { style: `width:${v}%;background:${k}` })), el('span', {}, v + '%'));
  const even = Math.max(up, dn) < 1.15 * Math.min(up, dn), side = o.up > o.dn ? 'ขึ้น' : 'ลง', why = even ? 'ไกลพอๆ กัน' + (Math.abs(o.up - o.dn) <= 8 ? ' โอกาสจึงใกล้เคียงกัน' : ` แต่ที่ผ่านมาราคาตัวนี้ไปทาง${side}บ่อยกว่า`) : up < dn === o.up >= o.dn ? 'ด่านที่ใกล้กว่าถึงก่อนบ่อยกว่า' : `ด่าน${up < dn ? 'บน' : 'ล่าง'}ใกล้กว่า แต่ที่ผ่านมาราคาตัวนี้ไปทาง${side}บ่อยกว่า`;
  const again = f.hit ? [P(el('b', { style: 'font-weight:600' }, App.HIT[f.hit])), btn('กางใหม่จากราคาล่าสุด', () => App.fork({ stay: true }), 1)] : '';
  return [again ? el('section', {}, again) : '', el('section', {}, h3(`ใน ${f.max} แท่งถัดไป ราคาแตะด่านไหนก่อน`), bar('ขึ้น', o.up, '#168a62'), bar('ลง', o.dn, '#cf2f42'), bar('แกว่ง', o.flat, '#cdbf9f'), P(`ด่านบนห่าง ${up.toFixed(D)} ด่านล่างห่าง ${dn.toFixed(D)} ${why}`),
    sm(f.odds.n < 30 ? 'ราคาย้อนหลังของแท่งขนาดนี้สั้น โอกาสจึงคิดจากระยะของด่านเป็นหลัก' : `คิดจากระยะของด่าน ผสมกับ ${num(f.odds.n)} จังหวะในอดีตที่ระยะเท่ากัน`), L.n ? sm(`เฉพาะ ${L.n} ช่วงที่กราฟคล้ายตอนนี้ ขึ้นก่อน ${Math.round(L.up * L.n)} ครั้ง ลงก่อน ${Math.round(L.dn * L.n)} ครั้ง สอบแล้วแบบนี้ทายคลาดกว่า จึงไม่ใช้เป็นตัวหลัก`) : '',
    R ? el('div', { class: 'row', style: 'margin-top:10px' }, btn('โอกาสนี้ตรงแค่ไหน', () => App.open('proof'))) : ''),
    el('section', {}, h3('ด่านที่ต้องดู'), el('table', {}, [['เป้าบน', f.up[1], 'up'], ['ด่านบน', f.up[0], 'up'], ['แท่งที่ปิดล่าสุด', { p: App.G.D.c[A.end], tag: '' }, ''], ['ด่านล่าง', f.dn[0], 'down'], ['เป้าล่าง', f.dn[1], 'down']].map(([n, l, c]) => el('tr', {}, el('td', { class: c }, n), el('td', { class: 'dim small' }, l.tag), el('td', {}, tx(l.p))))), App.S.live || f.hit ? '' : el('div', { class: 'row', style: 'margin-top:12px' }, btn('เล่นต่อ ดูว่าไปทางไหน', () => App.play(), 1)))];
}
function twin() {
  if (App.S.live) home = 0; const A = App.A; if (!A || A.kind !== 'twin') return [el('section', {}, P(home ? 'นี่คือช่วงจริงในอดีตที่คล้ายกัน กดเล่นเพื่อดูว่าต่อจากนั้นเกิดอะไรขึ้น' : 'ค้นทุกจังหวะในข้อมูล หา 40 ช่วงที่หน้าตาใกล้กับตอนนี้ที่สุด'), el('div', { class: 'row' }, home ? btn('เล่นต่อ', () => App.play(), 1) : btn('เทียบอดีตตรงนี้', () => App.twin({ stay: true }), 1), back()))];
  const m = A.m; if (!m) return [el('section', {}, P('ข้อมูลก่อนหน้านี้สั้นเกินไปสำหรับการเทียบ ลองกรอบเวลาที่เล็กลง'))];
  const D = App.G.D, R = SCORE[cls()], g = el('div', { class: 'twins' }), diff = m.up / m.n - 0.5, noise = 1.96 * Math.sqrt(0.25 / m.n);
  for (const x of m.hit.slice(0, 6)) {
    const c = el('canvas'), up = x.p[m.ahead] > 0; g.append(el('button', { 'aria-label': `ไปดู ${App.barAt(D.t[x.e])}`, onclick: () => { home = home || (App.S.live ? Infinity : App.S.time); App.S.bar = true; App.goto(D.t[x.e] + App.S.tf, { ms: 300 }); } }, c, el('small', {}, App.barAt(D.t[x.e]), ' ', el('b', { class: up ? 'up' : 'down' }, up ? 'ขึ้น' : 'ลง'))));
    requestAnimationFrame(() => plot(c, [{ y: Array.from({ length: m.len }, (_, j) => E.far(D.c[x.e - m.len + 1 + j], D.c[x.e], App.G.K.A[x.e])), x0: 0, col: '#ab9bff' }, { y: Array.from(x.p), x0: m.len - 1, col: up ? '#26c08d' : '#f2404f' }], { n: m.len + m.ahead, w: 1.6 }));
  }
  return [el('section', {}, el('div', { class: 'big' }, el('b', { class: 'up' }, m.up), 'ขึ้นต่อ', el('b', { class: 'down' }, m.n - m.up), 'ลงต่อ'), P(`จาก ${m.n} ช่วงที่คล้ายที่สุด ใน ${num(m.pool)} จังหวะที่ค้น นับที่ ${m.ahead} แท่งถัดมา ${m.n < 20 ? 'ตัวอย่างน้อยเกินกว่าจะเชื่อได้' : R ? `สอบกับ${R.on} แล้ว ฝั่งที่มากกว่าทายถูก ${R.twin[0]}% ทายฝั่งเดียวตลอดได้ ${R.twin[1]}% จึงใช้เลือกฝั่งไม่ได้` : Math.abs(diff) < noise ? 'ใกล้เคียงโยนเหรียญ จึงยังใช้เลือกฝั่งไม่ได้' : 'เอียงไปทางหนึ่งพอสมควร แต่หลายช่วงอยู่ใกล้กัน จึงนับเป็นหลักฐานได้ไม่เต็มที่'}`), R ? P(`ที่เชื่อได้คือความกว้าง ป้าย "80% ต่ำกว่านี้" บนกราฟเป็นจริง ${R.band[0]}% ของครั้ง และ "80% สูงกว่านี้" เป็นจริง ${R.band[1]}%`) : '', back()),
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
let cell = [4, 3];                                             // เริ่มที่ค่าของแผนตามแรง: SL 4 TP 8 ATR (2R)
function heat() {
  const st = App.study(); if (!st.T.length) return [el('section', {}, P(tiny(st) ? SHORT + ' เลือกกรอบเวลาที่เล็กลง' : `ใน ${span(st)} ของแท่งขนาดนี้ยังไม่มีไม้ให้ลอง เลือกกรอบเวลาที่เล็กลง`))];
  const k = App.flat(), V = x => x.avg - (k != null ? k * x.inv : x.rel * App.fee() / 50), all = st.grid.flat(), good = all.filter(x => V(x) > 0).length, best = all.reduce((a, b) => V(b) > V(a) ? b : a), x = st.grid[cell[0]][cell[1]];
  const T = el('table', { class: 'heat' }, el('tr', {}, el('th', {}, 'SL \\ TP'), E.TPS.map(t => el('th', {}, t))), st.grid.map((r, i) => el('tr', {}, el('th', {}, E.SLS[i]), r.map((q, j) => { const v = V(q), a = Math.min(0.85, 0.12 + Math.abs(v) / 0.3 * 0.7).toFixed(2); return el('td', {}, el('button', { style: `background:rgba(${{ up: '22,150,106', down: '207,47,66' }[tone(v)] || '120,130,128'},${a})`, 'aria-pressed': cell[0] === i && cell[1] === j, 'aria-label': `SL ${q.sl} TP ${q.tp} เฉลี่ย ${sg(v)} R`, onclick: () => { cell = [i, j]; App.view(); } }, sg(v))); }))));
  return [el('section', {}, P(`ใช้จุดเข้าของ AI ${num(st.T.length)} ไม้ใน ${span(st)} แล้วเปลี่ยนแค่ SL กับ TP (หน่วยเท่าของ ATR) ตัวเลขคือกำไรเฉลี่ยต่อไม้เป็น R หลังหักค่าเทรด`), T),
    el('section', {}, h3(`SL ${x.sl} ATR คู่กับ TP ${x.tp} ATR`), P(`ชนะ ${pct(x.win)} เฉลี่ย ${sg(V(x))}R ต่อไม้ ถ้าไม่มีค่าเทรดจะเป็น ${sg(x.avg)}R`), P(st.T.length < 30 ? 'ไม้น้อยเกินไป ตัวเลขในตารางแกว่งมาก ยังใช้เลือก SL กับ TP ไม่ได้' : good ? `มี ${good} จาก 36 แบบที่ยังบวก ดีสุดคือ SL ${best.sl} TP ${best.tp} (${sg(V(best))}R) ${good < 13 ? 'บวกแค่ไม่กี่ช่องแบบนี้มักเป็นโชคมากกว่าเจอสูตร' : ''}` : 'ไม่มีแบบไหนเหลือกำไรเลยหลังหักค่าเทรดนี้'), feeBox('spread2'), el('div', { class: 'row', style: 'margin-top:12px' }, yearBtn()))];
}

/* ---------- สถิติย้อนหลัง ---------- */
function bt() {
  const st = App.study(), T = st.T.filter(x => !App.dear(x)), cut = st.T.length - T.length, tail = SCORE[cls()] ? el('section', {}, h3('เส้น ป้าย และคลื่นก็สอบแล้ว'), P('ย้อนเทรดทุกอย่างที่วาดบนกราฟ เทียบกับเดาสุ่ม ว่าอะไรแม่นจริงและอะไรแค่ใช้เป็นจุดสังเกต'), btn('ดูว่าอะไรแม่นจริง', () => App.open('proof'))) : ''; if (!T.length) return [el('section', {}, P(tiny(st) ? SHORT : cut ? `${num(cut)} ไม้ใน ${span(st)} ค่าเทรดกินเกินครึ่งของระยะ SL ทุกไม้ จึงไม่มีไม้ที่นับเป็นแผน ลองแท่งที่ใหญ่ขึ้น` : 'ช่วงข้อมูลนี้ยังไม่มีแผนที่ผ่านเกณฑ์เลย'), cut ? el('div', { style: 'margin-top:12px' }, feeBox('spread3')) : ''), tail];
  const c = el('canvas', { class: 'plot', role: 'img', 'aria-label': 'เส้นกำไรสะสมถ้าทำตามทุกไม้' }), cum = k => { let s = 0; return [0, ...T.map(x => s += x[k] - App.cost(x.entry) / x.risk)]; }, a = cum('r1'), b = cum('r2'), n1 = net(T, 'r1'), n2 = net(T, 'r2'), thin = y => { const k = Math.max(1, Math.floor(y.length / 500)); return y.filter((_, i) => i % k === 0 || i === y.length - 1); }, A1 = thin(a), B1 = thin(b);
  requestAnimationFrame(() => plot(c, [{ y: B1, x0: 0, col: '#74c7ff', label: `${sg(n2.sum, 0)}R` }, { y: A1, x0: 0, col: '#f4ead2', label: `${sg(n1.sum, 0)}R` }], { n: A1.length, zero: true, right: 58 }));
  const G = [['ทุกไม้', T], [KIND.rsi, T.filter(x => x.now)], [KIND.wait, T.filter(x => !x.now)], ['ตามเทรนด์', T.filter(x => x.with)], ['สวนเทรนด์', T.filter(x => !x.with)], ['LONG', T.filter(x => x.s > 0)], ['SHORT', T.filter(x => x.s < 0)]];
  return [el('section', {}, h3('กำไรสะสมถ้าทำตามทุกไม้ หลังหักค่าเทรด'), c, el('p', { class: 'small', style: 'margin-top:6px' }, el('span', { style: 'color:#f4ead2' }, 'สีงาช้าง ปิดที่ TP1'), ' · ', el('span', { style: 'color:#74c7ff' }, 'สีฟ้า ถือถึง TP2')), P(`${num(T.length)} ไม้ใน ${span(st)} เฉลี่ย ${sg(n1.avg)}R ต่อไม้ (คลาดเคลื่อน ±${(1.96 * n1.se).toFixed(2)}) ${verdict(n1)} ช่วงแย่สุดติดลบต่อเนื่อง ${num(n1.dd)}R`), cut ? sm(`ไม่นับอีก ${num(cut)} ไม้ที่ค่าเทรดกินเกินครึ่งของระยะ SL เพราะแอปไม่เสนอเป็นแผน`) : '', el('div', { class: 'row' }, yearBtn())),
    el('section', {}, el('table', {}, el('tr', {}, ['', 'ไม้', 'ถึง TP1', 'ปิด TP1', 'ถือ TP2'].map(t => el('th', {}, t))), G.map(([n, L]) => { const s = net(L, 'r1'), z = net(L, 'r2'), R = q => el('td', { class: tone(q.avg) }, L.length ? sg(q.avg) : '–'); return el('tr', {}, el('td', {}, n), el('td', {}, num(L.length)), el('td', {}, L.length ? pct(hit1(L)) : '–'), R(s), R(z)); })), sm('สองช่องขวาคือกำไรเฉลี่ยต่อไม้ หน่วย R'), el('div', { style: 'margin-top:12px' }, feeBox('spread3'))),
    el('section', {}, h3('ทดสอบยังไง'), sm(`หน้านี้นับจากราคาของ${App.sym().say}ชุดที่เปิดอยู่ แผนตามแรงเข้าที่ราคาปิดของแท่งเฉพาะเมื่อไปทางเดียวกับทิศ 28 วัน แผนรอย่อตั้งออเดอร์รอไว้ ไม่ถึงใน ${E.WAIT} แท่งให้ยกเลิก แท่งเดียวโดนทั้ง SL และ TP นับว่าโดน SL ก่อน ถือไม่เกิน ${E.HOLD} แท่ง ทีละหนึ่งไม้ ${feeOff()} ยังไม่รวมค่าถือข้ามคืน (funding หรือสว็อป) และราคาคลาด AI เห็นเฉพาะแท่งที่ผ่านมาแล้ว ณ เวลานั้น`)), tail];
}

/* ---------- ฝึกทายทาง ---------- */
const Q = { n: 0, me: 0, ai: 0, c: null };
function quizNext() {
  App.stop(); App.goto(App.dice(200), { ms: 250 });              // หยุดที่เวลาปิดแท่งพอดี จะได้ไม่เห็นเฉลยจากแท่งที่ยังไม่ปิด
  const { G } = App, c = G.D.c[G.end], a = 1.5 * G.K.A[G.end], R = E.analyze(G.K, G.end), up = c + a, dn = c - a, e = G.end;
  Q.c = { up, dn, e, ai: R.plan ? R.plan.s : (lean(R) || {}).s || R.trend.dir || (R.long && !R.short ? 1 : -1), pick: 0, res: 0 };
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
  const S = App.S, m = App.sym(), bin = App.venue() === 'bin', A = App.A, p = A && A.kind === 'ai' && A.plan, L = S.lot, size = (L.size || (L.size = {}))[S.sym] || m.size, out = el('section', { 'aria-live': 'polite' }), at = () => p ? p.entry : nowPx();
  const V = { bal: L.bal, risk: L.risk, sl: p ? p.risk.toFixed(m.dec) : (App.G.K.A[App.G.end] * 1.5).toFixed(m.dec), size };
  const f = (k, n, step) => el('label', {}, n, el('input', { id: 'lot-' + k, type: 'number', inputmode: 'decimal', min: 0, step: step || 'any', value: V[k], oninput: e => { V[k] = e.target.value; if (k === 'size') L.size[S.sym] = +V.size || m.size; else if (k !== 'sl') L[k] = V[k]; App.save(); calc(); } }));
  const usd = x => '$' + x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), tr = (t, v, c) => el('tr', {}, el('td', {}, t), el('td', { class: c }, v));
  // q = จำนวนหน่วย (ออนซ์ เหรียญ หุ้น) ของไม้นี้ · ระยะ SL ตรงกับแผนอยู่จึงบอกผลที่ TP ได้
  const table = (q, d) => el('table', {}, tr('ถ้าโดน SL', '−' + usd(q * d), 'down'), p && V.sl === p.risk.toFixed(m.dec) ? [tr('ถ้าถึง TP1', '+' + usd(q * 2 * p.risk), 'up'), tr('ถ้าถึง TP2', '+' + usd(q * p.rr * p.risk), 'up')] : '', tr('มูลค่าไม้', usd(q * at())), tr('ค่าเทรดไปกลับ', usd(q * App.cost(at()))));
  function calc() {
    const bal = +V.bal, risk = +V.risk / 100, d = +V.sl, z = bin ? 1 : +V.size; if (!(bal > 0 && risk > 0 && d > 0 && z > 0)) return out.replaceChildren(P('ใส่ตัวเลขให้ครบทุกช่อง')); const raw = bal * risk / (d * z);
    if (bin) { const e = 10 ** (Math.floor(Math.log10(raw)) - 2), q = Math.floor(raw / e + 1e-9) * e, x = q * at() / bal; return out.replaceChildren(el('div', { class: 'big' }, el('b', {}, q.toLocaleString('en-US', { maximumSignificantDigits: 3 })), m.unit), table(q, d), sm(x > 1 ? `มูลค่าไม้ใหญ่กว่าทุน ${x.toFixed(1)} เท่า จึงต้องใช้ leverage อย่างน้อยเท่านี้ ยิ่งสูงยิ่งโดนล้างพอร์ตง่าย ดูจุด liquidation ให้ไกลกว่า SL` : 'มูลค่าไม้ไม่เกินทุน ไม่ต้องใช้ leverage', m.mul > 1 ? ` · หนึ่งสัญญาคือ ${num(m.mul)} เหรียญ` : '')); }
    const n = Math.floor(raw * 100 + 1e-9) / 100, use = Math.max(0.01, n), loss = use * d * z;
    out.replaceChildren(el('div', { class: 'big' }, el('b', {}, use.toFixed(2)), 'ล็อต'), n < 0.01 ? el('p', { class: 'down' }, `ทุนน้อยเกินไปสำหรับ SL นี้ ล็อตเล็กสุด 0.01 ก็เสี่ยง ${(loss / bal * 100).toFixed(1)}% ของทุนแล้ว`) : '', table(use * z, d));
  }
  calc(); return [el('section', {}, el('div', { class: 'fields' }, f('bal', 'ทุน (ดอลลาร์)'), f('risk', 'เสี่ยงต่อไม้ (%)'), f('sl', p ? 'ระยะ SL (จากแผน)' : 'ระยะ SL (1.5 ATR)'), bin ? '' : f('size', `1 ล็อต = กี่${m.unit}`))), out, el('section', {}, feeBox('spread4'), sm(bin ? 'Binance ให้กรอกเป็นจำนวนหน่วย ปัดลงให้แล้ว แต่ละตัวมีขนาดขั้นต่ำกับทศนิยมที่กรอกได้ต่างกัน ดูในหน้าเทรดอีกที' : S.sym === 'xau' ? 'ทองส่วนใหญ่ 1 ล็อตเท่ากับ 100 ออนซ์ บัญชีเซ็นต์หรือบางโบรกเกอร์ไม่เท่ากัน ดูในรายละเอียดสัญญาของโบรกเกอร์คุณ' : 'ขนาดสัญญาต่างกันตามโบรกเกอร์ ดูในรายละเอียดสัญญาก่อนใช้จริง'))];
}

/* ---------- เลือกเหรียญและหุ้น ----------
 * ราคากับการเปลี่ยนแปลงใน 24 ชั่วโมงขอครั้งเดียวได้ทุกตัว ไม่ถี่กว่าครึ่งนาทีและเฉพาะตอนเปิดหน้านี้ · หน้าใน Claude ใช้ราคาจากไฟล์ที่แนบมา
 */
const Pk = { q: '', f: 'all', by: 0 }, GROUP = [['all', 'ทั้งหมด'], ['star', 'ติดดาว'], ['coin', 'เหรียญ'], ['stock', 'หุ้น']], ORDER = { 0: 'เรียงตามขึ้นลง', 1: 'ขึ้นแรงสุดก่อน', [-1]: 'ลงแรงสุดก่อน' };
let quote = null, quoteAt = 0, asking = false;
function quotes() {
  if (asking || Date.now() - quoteAt < 30000 || quote && !Live.can) return; asking = true;
  (Live.can ? Live.quotes() : App.last()).then(q => { quote = q; }, () => { /* ยังเลือกเปิดกราฟได้ แค่ไม่มีราคาให้ดู */ }).then(() => { asking = false; quoteAt = Date.now(); rows(); });
}
setInterval(() => { if (window.App && App.S.view === 'pick' && App.shown() && !document.hidden) quotes(); }, 5000);
// คำค้นตรงแค่ไหน: 0 ชื่อย่อตรงตัว 1 ขึ้นต้นชื่อย่อ 2 ขึ้นต้นคำในชื่อ 3 มีอยู่ในชื่อ 9 ไม่เจอ
function near_(m, q) { const t = m.tab.toLowerCase(), c = m.code.toLowerCase(); return t === q || c === q || c === q + 'usdt' ? 0 : t.startsWith(q) ? 1 : m.words.split(/[\s()]+/).some(w => w.startsWith(q)) ? 2 : m.words.includes(q) ? 3 : 9; }
function picks() {
  const spot = Live.can && (Live.best('btc') || {}).id === 'spot', raw = Pk.q.toLowerCase().replace(/\s+/g, ' ').trim(), cut = raw.replace(/[\/\s-]*usdt?$/, ''), q = cut.length > 1 ? cut : raw, all = Object.keys(App.SYM).filter(k => k !== 'csv' && App.has(k) && !(spot && !App.SYM[k].spot));      // เข้า Futures ไม่ได้ ไม่โชว์ตัวที่ Spot ไม่มี
  let L = all.filter(k => Pk.f === 'all' || (Pk.f === 'star' ? App.S.star.includes(k) : App.SYM[k].group === Pk.f)); if (q) { const s = k => near_(App.SYM[k], q); L = L.filter(k => s(k) < 9).sort((a, b) => s(a) - s(b)); }
  return Pk.by && quote ? L.sort((a, b) => ((quote[b] || [0, -9 * Pk.by])[1] - (quote[a] || [0, -9 * Pk.by])[1]) * Pk.by) : L;
}
function priced(li) {                                           // ราคาในแถว
  const q = quote && quote[li.dataset.k], d = App.SYM[li.dataset.k].dec, [t, c] = q ? App.signed(q[1] * 100) : [];
  li.lastElementChild.lastElementChild.replaceChildren(...(q ? [el('b', {}, q[0].toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })), el('small', { class: c }, t)] : [el('b', { class: 'dim' }, quoteAt ? '–' : '…')]));
}
function rows() {                                               // วาดเฉพาะรายการ ช่องพิมพ์อยู่ที่เดิม · false = ไม่ได้เปิดหน้านี้อยู่
  const box = document.getElementById('syms'); if (!box) return false; const S = App.S, L = picks(), key = L.join();
  if (box.dataset.key !== key || !L.length) {
    box.dataset.key = key; box.replaceChildren(...L.map(k => { const m = App.SYM[k]; return el('li', { 'data-k': k },
      el('button', { class: 'star', 'aria-pressed': S.star.includes(k), 'aria-label': 'ติดดาว ' + m.tab, onclick: e => { if (App.star(k)) { e.currentTarget.setAttribute('aria-pressed', S.star.includes(k)); tally(); } } }, SVG('<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z"/>'.replace(/(\d)00/g, '$1'))),
      el('button', { class: 'go', onclick: () => App.take(k) }, el('span', {}, el('b', {}, m.tab), el('small', {}, m.name)), el('span', { class: 'px' }))); }));
    if (!L.length) box.append(el('li', { class: 'none' }, Pk.f === 'star' && !Pk.q ? P('ยังไม่มีตัวที่ติดดาว แตะรูปดาวหน้าชื่อเพื่อเพิ่ม') : [P(`ไม่เจอ "${Pk.q.trim()}"`), sm(`มีเฉพาะตัวที่คนเทรดเยอะบน Binance ${Live.can ? '' : 'บนเว็บเลือกได้มากกว่าในหน้านี้ '}หุ้นไทยยังไม่มี แต่เปิดจากไฟล์ CSV ได้ที่ AI Lab`)]));
  }
  for (const li of box.querySelectorAll('[data-k]')) { priced(li); const g = li.lastElementChild; if (li.dataset.k === S.sym) g.setAttribute('aria-current', 'true'); else g.removeAttribute('aria-current'); }
  tally(L.length); quotes(); return true;
}
function tally(n) {                                             // หัวรายการกับหมายเหตุของกลุ่ม
  const S = App.S, stars = S.star.filter(App.has).length, t = document.getElementById('tally'), why = document.getElementById('why'); if (!t) return; if (n != null) tally.n = n;
  t.textContent = Pk.f === 'star' ? `ติดดาว ${stars} จาก 8` : `${tally.n} ตัว`; document.getElementById('order').textContent = ORDER[Pk.by]; for (const b of document.getElementById('groups').children) b.setAttribute('aria-pressed', b.dataset.k === Pk.f);
  const s = Pk.f === 'star' ? 'เรดาร์จะคอยหาแผนให้ทุกกราฟของตัวที่ติดดาว' : Pk.f === 'stock' ? 'เป็นสัญญาหุ้นสหรัฐบน Binance คิดเป็น USDT ซื้อขายได้ 24 ชั่วโมง ตอนตลาดหุ้นจริงปิด ราคาอาจต่างจากราคาปิดในตลาด' : ''; why.textContent = s; why.hidden = !s;
}
function pickPage() {
  const go = el('input', { id: 'find', type: 'search', value: Pk.q, placeholder: 'พิมพ์ชื่อ เช่น SOL หรือ เทสลา', 'aria-label': 'ค้นหาเหรียญและหุ้น', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', oninput: e => { Pk.q = e.target.value; if (Pk.q) Pk.f = 'all'; rows(); view_().scrollTop = 0; }, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { const k = Pk.q.trim() && picks()[0]; if (k) App.take(k); } else if (e.key === 'Escape') { e.preventDefault(); if (Pk.q) { e.target.value = Pk.q = ''; rows(); } else e.target.blur(); } } }), view_ = () => document.getElementById('view');
  setTimeout(rows); const D = App.FILE;
  return [el('div', { class: 'finder' }, go, el('div', { class: 'seg', id: 'groups', role: 'group', 'aria-label': 'กลุ่ม' }, GROUP.map(([k, n]) => el('button', { 'data-k': k, onclick: () => { Pk.f = k; if (k === 'star') { Pk.q = ''; go.value = ''; } rows(); view_().scrollTop = 0; } }, n)))),
    el('div', { class: 'sort' }, el('span', { id: 'tally', class: 'dim small' }), el('button', { id: 'order', class: 'small', onclick: () => { Pk.by = { 0: 1, 1: -1, [-1]: 0 }[Pk.by]; rows(); } })), el('p', { id: 'why', class: 'small dim', hidden: true }), el('ul', { id: 'syms' }),
    el('section', {}, sm(Live.can ? 'เปอร์เซ็นต์คือการเปลี่ยนแปลงใน 24 ชั่วโมงบน Binance อัปเดตทุกครึ่งนาที' : `ราคาเมื่อ ${App.when(D, 0, 7)} น. เวลาไทย เปอร์เซ็นต์คือการเปลี่ยนแปลงใน 24 ชั่วโมงก่อนหน้านั้น หน้าที่เปิดใน Claude มีเฉพาะตัวที่แนบราคามาให้ บนเว็บมีราคาสดและเลือกได้มากกว่านี้`))];
}

/* ---------- ปรับราคาให้ตรงโบรก (เฉพาะราคาสด) ---------- */
function match() {
  const S = App.S, m = App.sym(), d = App.off(), err = el('p', { class: 'down', role: 'alert', style: 'margin-top:8px', hidden: true });
  const form = el('form', { class: 'row', onsubmit: e => { e.preventDefault(); const v = +e.target.elements.bro.value.replace(/[,\s]/g, ''), x = v > 0 ? App.match(v) : 'ใส่ราคาเป็นตัวเลข'; if (x) { err.textContent = x; err.hidden = false; } else { App.toast('ปรับราคาแล้ว'); App.view(); } } },
    el('input', { id: 'bro', name: 'bro', type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', placeholder: 'เช่น ' + tx(nowPx()), 'aria-label': 'ราคาในโบรกตอนนี้', style: 'flex:1 1 140px' }), el('button', { class: 'btn main', style: 'flex:none' }, 'ปรับ'));
  return [el('section', {}, P(`เปิด MT4 หรือ MT5 ดูราคา${m.say}ตอนนี้ แล้วพิมพ์ลงไป กราฟ จุดเข้า SL และ TP ทั้งหมดจะขยับตาม`), form, err),
    el('section', {}, P(d ? `ตอนนี้ปรับอยู่ ${sg(d, m.dec)} จากราคา Binance` : 'ตอนนี้ยังไม่ได้ปรับ ใช้ราคา Binance ตรงๆ'), d ? btn('เลิกปรับ', () => { App.match(null); App.toast('กลับไปใช้ราคา Binance'); App.view(); }) : '', sm('ส่วนต่างระหว่าง Binance กับโบรกเปลี่ยนได้ในแต่ละวัน ถ้าเห็นว่าไม่ตรงแล้วให้พิมพ์ใหม่'))];
}

/* ---------- เตือนราคา และไม้ที่จดไว้ (mind.js) ---------- */
// ไม้จบยังไง (st ว่าง = ยังไม่จบ) q = [R ถ้าปิดที่ TP1, R ถ้าถือถึง TP2] หลังหักค่าเทรด · คืน [คำ, สี]
function ended(st, t1, q) {
  const a = sg(q[0], 1) + 'R', b = sg(q[1], 1) + 'R'; if (!st) return [`${t1 ? 'ถึง TP1 แล้ว' : 'เข้าแล้ว'} ตอนนี้ ${b}`, tone(q[1])];
  return [st === 'tp2' ? `ถึง TP2 ${b}` : st === 'sl' ? t1 ? `ถึง TP1 (${a}) แล้วกลับมาโดน SL (${b})` : `โดน SL ${b}` : t1 ? `ถึง TP1 (${a}) ถือต่อจนครบเวลา ${b}` : `ถือครบเวลา ${b}`, tone(q[0])];
}
const needLive = t => [el('section', {}, P(t), sm('หน้านี้ใน Claude ต่อเน็ตเองไม่ได้ จึงเฝ้าราคาให้ไม่ได้')), siteBox()];
const tie = s => `${App.SYM[s].tab}`, bin = (x, t) => el('button', { class: 'ico', 'aria-label': `ลบ${t}`, title: 'ลบ', onclick: () => { Mind.drop(x); App.fresh(); } }, SVG('<path d="M5 7h14M10 7V4.500h4V7M7 7l.800 12.500h8.400L17 7M10.300 10.500v5.500M13.700 10.500v5.500"/>'.replace(/(\d?\.\d)00/g, '$1')));
const jump = (s, tf, t) => async () => { if (s !== App.S.sym || tf !== App.S.tf) await App.pick(s, tf, { ai: true }); else App.view(); };
function ringPage() {
  if (!Live.can) return needLive('ตั้งราคาไว้ แล้วให้หน้านี้ดังเมื่อราคาแตะ ใช้ได้บนเว็บที่มีราคาสด');
  const S = App.S, r = App.bar(), m = App.sym(), err = el('p', { class: 'down', role: 'alert', style: 'margin-top:8px', hidden: true }), on = S.mind.ring.filter(x => !x.end).sort((a, b) => (b.s === S.sym) - (a.s === S.sym) || a.s.localeCompare(b.s) || b.p - a.p), off = S.mind.ring.filter(x => x.end).sort((a, b) => b.end - a.end);
  const form = el('form', { class: 'row', onsubmit: e => { e.preventDefault(); const i = e.target.elements.at, t = App.mark(+i.value.replace(/[,\s]/g, ''), ''); if (t) { err.textContent = t; err.hidden = false; } else { i.blur(); App.view(); } } }, el('input', { id: 'at', name: 'at', type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', placeholder: r ? 'ตอนนี้ ' + App.px(r[4]) : 'ราคา', 'aria-label': `เตือนเมื่อ${m.say}แตะราคา`, style: 'flex:1 1 140px' }), el('button', { class: 'btn main', style: 'flex:none' }, 'ตั้งเตือน'));
  const row = (x, done) => el('tr', {}, el('td', {}, el('button', { class: 'lnk', onclick: jump(x.s, S.tf) }, tie(x.s)), x.n ? el('small', { class: 'dim' }, ' ' + x.n) : ''), el('td', {}, Mind.price(x.p, x.s)), el('td', { class: 'dim small' }, done ? App.when(x.end) + ' น.' : x.s === S.sym && r ? sg((x.p / r[4] - 1) * 100) + '%' : x.d > 0 ? 'ขึ้นไปแตะ' : 'ลงมาแตะ'), el('td', {}, bin(x, `เตือน ${tie(x.s)} ${Mind.price(x.p, x.s)}`)));
  return [el('section', {}, h3(`เตือนเมื่อ${m.say}แตะราคา`), S.sym === 'csv' ? P('ไฟล์ของคุณไม่มีราคาสด เปิดเหรียญ หุ้น หรือทองก่อน') : [form, err], el('p', { class: 'small dim', style: 'margin-top:9px' }, 'หรือแตะป้ายราคาไหนก็ได้บนกราฟ เช่น BSL PDH หรือ TP1 แล้วกด เตือนเมื่อแตะ')),
    el('section', {}, h3(on.length ? `กำลังเฝ้า ${on.length} จุด` : 'ยังไม่ได้ตั้งไว้'), on.length ? el('table', { class: 'watch' }, on.map(x => row(x))) : P('ตั้งไว้ได้หลายตัวพร้อมกัน ตัวที่ไม่ได้เปิดกราฟอยู่ก็เฝ้าให้'), Mind.bad ? el('p', { class: 'small down' }, `ต่อราคาของ ${tie(Mind.bad)} ไม่ได้ จะลองใหม่เอง`) : ''),
    off.length ? el('section', {}, h3('แตะไปแล้ว'), el('table', { class: 'watch' }, off.slice(0, 12).map(x => row(x, 1))), el('div', { class: 'row', style: 'margin-top:10px' }, btn('ล้างรายการที่แตะแล้ว', () => { S.mind.ring = S.mind.ring.filter(x => !x.end); App.save(); App.view(); }))) : '',
    el('div', { class: 'list' }, bellRow('เสียงเตือน', `เปิดแล้วต้องได้ยินเสียงทดสอบ ถ้าเงียบให้ปิดโหมดเงียบของเครื่อง ${STAY}`)),
    el('section', {}, h3('เฝ้ายังไง'), P('เฝ้าในเครื่องของคุณเอง ไม่ผ่านเซิร์ฟเวอร์ จึงดังได้เฉพาะตอนเปิดหน้านี้อยู่ ตัวที่เปิดกราฟอยู่ดูทุกครั้งที่ราคาขยับ ตัวอื่นดูทุก 20 วินาที'), P('ถ้าปิดหน้าหรือจอดับไป พอเปิดใหม่จะไล่ดูราคาช่วงที่หายไปให้ แล้วบอกว่าแตะไปหรือยัง เมื่อไหร่ นับทั้งไส้เทียน'))];
}
function notePage() {
  if (!Live.can) return needLive('จดแผนที่ AI วางไว้ แล้วให้หน้านี้ตามผลจนรู้ว่าโดน SL หรือถึง TP ใช้ได้บนเว็บที่มีราคาสด');
  const S = App.S, L = S.mind.note.slice().reverse(), R = x => Mind.state(x), fin = L.filter(x => x.end && x.f), sum = k => fin.reduce((a, x) => a + R(x)[k], 0), b = App.bar(), ago = x => App.when(x.end || x.t);
  const line = x => !x.f ? [x.end ? Mind.SAY[x.st] : Mind.SAY.wait, ''] : ended(x.end ? x.st : '', x.t1, R(x));
  const row = x => { const [t, c] = line(x), P_ = p => Mind.price(p, x.s); return el('div', { class: 'jot' }, badge(side(x.d), x.d), el('div', {}, el('b', {}, el('button', { class: 'lnk', onclick: jump(x.s, x.tf) }, `${tie(x.s)} ${App.tfName(x.tf)}`), ` ${x.k === 'rsi' ? 'ตามแรง' : x.d > 0 ? 'รอย่อ' : 'รอเด้ง'}`), el('small', { class: c || 'ink' }, t), el('small', { class: 'dim' }, `เข้า ${P_(x.e)} · SL ${P_(x.sl)}`), el('small', { class: 'dim' }, `TP1 ${P_(x.tp1)} · TP2 ${P_(x.tp2)}`), el('small', { class: 'dim' }, `${x.end ? 'จบ' : 'แผนเกิด'} ${ago(x)} น.`)), bin(x, `ไม้ ${tie(x.s)}`)); };
  return [el('section', {}, h3(L.length ? `จดไว้ ${L.length} ไม้ จบแล้ว ${fin.length} ไม้` : 'ยังไม่ได้จด'), fin.length ? [el('table', {}, el('tr', {}, el('td', {}, 'ถ้าปิดที่ TP1 ทุกไม้'), el('td', { class: tone(sum(0)) }, sg(sum(0), 1) + 'R')), el('tr', {}, el('td', {}, 'ถ้าถือถึง TP2 ทุกไม้'), el('td', { class: tone(sum(1)) }, sg(sum(1), 1) + 'R'))), sm(`หักค่าเทรดแล้ว 1R คือเงินที่ยอมเสียต่อไม้${fin.length < 30 ? ' ต่ำกว่า 30 ไม้ยังสรุปอะไรไม่ได้ โชคมีผลมากกว่าฝีมือ' : ''}`)] : P('เปิดแผนที่ AI วางไว้ แล้วกด จดไม้นี้ ตามผลให้ แอปจะเดินตามราคาจริงให้เองจนโดน SL หรือถึง TP แม้เปลี่ยนไปดูกราฟอื่นหรือปิดหน้าไปแล้วกลับมาเปิดใหม่'), btn('ไปที่แผน', () => App.open('plan'))),
    L.length ? el('section', { class: 'jots' }, L.map(row)) : '', el('section', {}, h3('นับผลยังไง'), P(`กติกาเดียวกับสถิติย้อนหลัง แผนรอย่อรอได้ ${E.WAIT} แท่ง ถือไม่เกิน ${E.HOLD} แท่ง เดินด้วยแท่ง 5 นาที แท่งเดียวโดนทั้ง SL กับ TP นับว่าโดน SL ก่อน`), sm(KEPT))];
}

/* ---------- ผลหลังล็อกกฎ ---------- */
let asked = '';
// เฉลี่ยกับค่าคลาดเคลื่อนของ [เวลา, R] โดยมัดไม้ที่เกิดวันเดียวกันเป็นก้อน เพราะหลายตัววิ่งตามกัน ไม้วันเดียวกันจึงแพ้ชนะพร้อมกัน · days = กี่วันแล้ว
function spread_(L) {
  const n = L.length, m = L.reduce((a, x) => a + x[1], 0) / (n || 1), D = {}; for (const [t, r] of L) { const d = Math.floor(t / 86400); D[d] = (D[d] || 0) + r - m; } const g = Object.values(D), T = L.map(x => x[0]);
  return { n, avg: m, se: g.length > 1 ? Math.sqrt(g.reduce((a, v) => a + v * v, 0) * g.length / (g.length - 1)) / n : 0, days: n ? Math.floor((Math.max(...T) - Math.min(...T)) / 86400) + 1 : 0 };
}
function sincePage() {
  const S = App.S, key = App.crew().join(); if (S.sym === 'csv') return [el('section', {}, P('ไฟล์ของคุณไม่เกี่ยวกับผลนี้ เปิดเหรียญ หุ้น หรือทองก่อน'), btn('เลือกเหรียญและหุ้น', () => App.open('pick')))];
  if (!App.armed || asked !== key) { asked = key; setTimeout(() => App.arm(true)); }      // ตัวที่ติดดาวยังไม่ได้โหลด ขอให้โหลด
  const q = App.record(50); if (q.left) setTimeout(() => { if (App.S.view === 'since') App.view(); }, 16);
  const tie = s => App.SYM[s].tab, busy = q.left || q.off.length && App.found.busy, done = q.T.filter(x => !x.open), live = q.T.filter(x => x.open), R = (x, k) => x[k] - x.fee, sum = (L, k) => L.reduce((a, x) => a + R(x, k), 0), st = spread_(done.map(x => [x.t, R(x, 'r1')])), day = t => App.when(t, 1);
  const L = [[`${KIND.rsi} 15 นาทีขึ้นไป`, x => x.now && x.tf > 300], [`${KIND.rsi} 5 นาที`, x => x.now && x.tf === 300], [`${KIND.wait} 15 นาทีขึ้นไป`, x => !x.now && x.tf > 300], [`${KIND.wait} 5 นาที`, x => !x.now && x.tf === 300], ['ทุกแผน', () => true]].map(([n, f]) => [n, done.filter(f)]);
  const row = x => { const [t, c] = ended(x.open ? '' : x.res, x.t1 >= 0, [R(x, 'r1'), R(x, 'r2')]); return el('button', { class: 'ray', onclick: () => App.jump(x.sym, x.tf, x.t) }, badge(side(x.s), x.s), el('span', {}, el('b', {}, `${tie(x.sym)} ${App.tfName(x.tf)} ${x.now ? 'ตามแรง' : x.s > 0 ? 'รอย่อ' : 'รอเด้ง'}`), el('small', { class: c, style: c ? `color:var(--${c === 'up' ? 'up' : 'down'})` : '' }, t), el('small', { style: 'display:block' }, `แผนเกิด ${App.when(x.t)} น.`)), el('span', { class: 'dim ar' }, SVG(go2))); };
  return [el('section', {}, h3(`ทุกแผนตั้งแต่ ${day(q.from)}`), busy ? P(q.left ? 'กำลังไล่ดูทีละกราฟ' : `กำลังโหลดราคาของ ${q.off.map(tie).join(' ')}`) : '', done.length ? el('table', {}, el('tr', {}, ['', 'ไม้', 'ถึง TP1', 'ปิด TP1', 'ถือ TP2'].map(t => el('th', {}, t))), L.map(([n, L]) => el('tr', {}, el('td', {}, n), el('td', {}, num(L.length)), el('td', {}, L.length ? pct(hit1(L)) : '–'), ...['r1', 'r2'].map(k => el('td', { class: L.length ? tone(sum(L, k)) : '' }, L.length ? sg(sum(L, k), 1) : '–'))))) : busy ? '' : P('ยังไม่มีไม้ที่จบ'),
      done.length ? P(st.n < 30 || st.days < 28 ? `${st.n} ไม้ใน ${st.days} วัน ยังสรุปไม่ได้ ต้องมีอย่างน้อย 30 ไม้และครบ 4 สัปดาห์ก่อน` : `ปิดที่ TP1 เฉลี่ย ${sg(st.avg)}R ต่อไม้ (คลาดเคลื่อน ±${(1.96 * st.se).toFixed(2)}) ${st.avg - 1.96 * st.se > 0 ? 'กำไรเกินค่าคลาดเคลื่อน' : st.avg + 1.96 * st.se < 0 ? 'ขาดทุนเกินค่าคลาดเคลื่อน' : 'ยังแยกไม่ออกจากโชค'}`) : '', sm(`สองช่องขวาคือผลรวม หน่วย R หักค่าเทรดแล้ว นับ ${q.who.map(tie).join(' ')} แท่ง 5 นาทีถึง 4 ชั่วโมง${live.length ? ` ยังไม่จบอีก ${live.length} ไม้ ไม่นับ` : ''}`)),
    q.T.length ? el('section', {}, h3('ไม้ล่าสุด'), sm('แตะเพื่อเปิดกราฟตอนที่แผนเกิด แล้วกดเล่นดูว่าต่อจากนั้นไปทางไหน'), el('div', { class: 'list' }, q.T.slice(0, 12).map(row))) : '',
    el('section', {}, h3('ทำไมต้องนับใหม่'), P('จุดเข้า SL และเป้าของแผนเลือกจากราคาก่อนปี 2024 สอบกับปี 2024–2026 แล้วล็อกไว้เมื่อ 27 ธ.ค. 2026 ไม่ได้แก้อีกเลย ไม้ที่เกิดหลังจากนั้นจึงเป็นข้อสอบที่กฎไม่เคยเห็น แอปนับให้ทุกไม้ที่เสนอ ไม่เลือก'), sm('ตั้งแต่ 2 ม.ค. 2027 แอปไม่เสนอแผนที่ค่าเทรดกินเกินครึ่งของระยะ SL จึงไม่มีไม้แบบนั้นในตาราง · แอปมีราคาแท่ง 5 นาทีย้อนหลัง 60 วัน พอเกินนั้นไม้เก่าสุดจะหลุดออกไป'), el('div', { class: 'row', style: 'margin-top:10px' }, btn('ผลสอบปี 2024–2026', () => App.open('proof')), btn('เลือกตัวที่ให้นับ', () => { Pk.f = 'star'; Pk.q = ''; App.open('pick'); })))];
}

/* ---------- แชร์ ---------- */
function sharePage() {
  const q = App.shot; if (!Live.can) return needLive('ทำรูปกราฟพร้อมลิงก์ไว้ส่งต่อ ใช้ได้บนเว็บที่มีราคาสด'); if (!q) { setTimeout(App.share); return [el('section', {}, P('กำลังทำรูป'))]; }
  const copy = async () => { try { await navigator.clipboard.writeText(q.link); App.toast('คัดลอกลิงก์แล้ว'); } catch (e) { App.toast('คัดลอกไม่ได้ แตะค้างที่ลิงก์ด้านล่างแทน'); } };
  return [el('section', {}, el('div', { class: 'row', style: 'margin-bottom:12px' }, q.can ? btn('แชร์รูปกับลิงก์', App.send, 1) : '', el('a', { class: 'btn' + (q.can ? '' : ' main'), href: q.url, download: q.name, style: 'text-decoration:none' + (q.can ? ';color:inherit' : '') }, 'บันทึกรูป'), btn('คัดลอกลิงก์', copy)), el('img', { class: 'shot', src: q.url, alt: `ภาพกราฟ ${q.text}` })),
    el('section', {}, h3('ลิงก์นี้เปิดอะไร'), P(`${q.text} กราฟเดียวกัน เวลาเดียวกัน แล้ว AI วิเคราะห์ให้เห็นเหมือนกัน กดเล่นต่อหรือไปราคาสดได้`), el('p', { class: 'small dim sel' }, q.link), sm('ลิงก์เก่าเกิน 60 วันจะเปิดที่วันแรกที่แอปมีราคา'))];
}

/* ---------- คีย์ลัดบนคอม ---------- */
const keys = () => { const T = R => el('table', { class: 'keys' }, R.map(([k, t]) => el('tr', {}, el('td', {}, k.map(x => el('kbd', {}, x))), el('td', {}, t))));
  return [el('section', {}, h3('แป้นพิมพ์'), T([[['A'], 'AI วิเคราะห์'], [['W'], 'นับคลื่น'], [['B'], 'ไม้ใหญ่'], [['I'], 'อินดิเคเตอร์'], [['M'], 'เปิดหรือปิด RSI'], [['L'], 'AI Lab'], [['D'], 'เรดาร์หาแผน'], [['N'], 'ปฏิทินข่าว'], [['1–7'], 'เลือกขนาดแท่งจากซ้ายไปขวา'], [['F'], 'ค้นหาเหรียญและหุ้น'], [['S'], 'สลับไปแท็บถัดไป'], [['P'], 'ซ่อนหรือแสดงแผงขวา'], [['R'], 'เปิดหรือปิดแถบย้อนเวลา'], [['เว้นวรรค'], 'เล่นหรือหยุดย้อนเวลา'], [['←', '→'], 'ทีละแท่งเมื่อเปิดแถบย้อนเวลา นอกนั้นเลื่อนกราฟ'], [['End'], 'ไปแท่งล่าสุด'], [['+', '−'], 'ซูมเข้าออก'], [['0'], 'จัดกราฟให้พอดี'], [['Delete'], 'ล้างเส้นที่ AI วาด']]), sm('ใช้ได้ทั้งตอนเปิดแป้นไทยและอังกฤษ')),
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
const about = () => { const S = App.S, src = App.line && App.line.src, off = Live.state === 'off', gold = App.DB.xau && App.DB.xau.day;
  return [Live.can ? el('section', {}, h3('ราคาสด'), P(src ? `มาจาก ${src.name} (${Live.code(src, App.line.sym)}) ส่งตรงมาที่เครื่องคุณ แท่งที่ยังไม่ปิดจะขยับตามราคา ส่วน AI ใช้เฉพาะแท่งที่ปิดแล้ว` : off ? 'ตอนนี้ต่อไม่ได้ ราคาที่เห็นเป็นราคาย้อนหลัง บางเครือข่ายปิดกั้น Binance ลองเปลี่ยนไปใช้เน็ตอื่น' : 'กำลังต่อ'), src && src.id === 'spot' ? P('Binance Futures ต่อไม่ได้ จึงใช้ราคาจาก Binance Spot แทน ทองใช้ PAXG ซึ่งเป็นเหรียญที่อิงราคาทองคำ ส่วนหุ้นใช้เหรียญแทนหุ้น (bStocks)') : '', off ? btn('ลองต่ออีกครั้ง', App.goLive, 1) : '') : '',
    el('section', {}, h3(Live.can ? 'ราคาย้อนหลัง' : 'ราคา'), Live.can ? P('เป็นราคาซื้อขายจริงบน Binance เช่นกัน') : P(`ราคาซื้อขายจริงของสัญญา Futures บน Binance จากไฟล์ประวัติที่ Binance เปิดให้ดาวน์โหลด แท่งล่าสุดปิดเมื่อ ${App.when(App.FILE, 0, 7)} น. เวลาไทย ปี ${new Date((App.FILE + 25200) * 1000).getUTCFullYear()}`), P('ราคาจะไม่เท่าโบรกเกอร์ของคุณเป๊ะ ทองบน Binance ต่างจากโบรกได้หลายดอลลาร์ ครั้งที่เทียบเมื่อ 25 ธ.ค. 2026 สูงกว่าราว 6 ดอลลาร์' + (Live.can ? ' ปรับให้ตรงได้ที่เมนู "ปรับราคาให้ตรงโบรก"' : '')), Live.can ? '' : P('ไม่มีราคาสด เพราะหน้าที่เปิดใน Claude ต่อออกไปดึงราคาข้างนอกไม่ได้')),
    el('section', {}, h3('เหรียญและหุ้น'), P(`เลือกได้ ${count_('coin')} เหรียญ หุ้นกับกองทุนสหรัฐ ${count_('stock')} ตัว และทอง คัดจากตัวที่คนเทรดเยอะบน Binance`), P('หุ้นที่นี่คือสัญญาบน Binance ไม่ใช่หุ้นจริง ซื้อขายได้ 24 ชั่วโมงทุกวัน ราคานอกเวลาจึงอาจไม่ตรงกับตอนตลาดเปิดจริง ส่วนราคาที่ Binance ใช้คิดกำไรขาดทุนกับล้างพอร์ต (Mark Price) ห่างจากราคาอ้างอิงได้ไม่เกิน 8% ช่วงตลาดเปิดรวมก่อนและหลังเวลา 5% ช่วงกลางคืน และ 3% วันหยุด ', web('ดูจาก Binance', 'https://www.binance.com/en/learn/binance-futures-tradfi-perpetual-contracts')),
      P('หุ้นที่แตกพาร์ แอปปรับราคาเก่าให้ต่อเนื่องเอง เช่น SNDK แตก 8 ต่อ 1 เมื่อ 20 พ.ย. 2026 ', web('ประกาศของ Binance', 'https://www.binance.com/en/support/announcement/detail/45119cc3b6ef4eb8b116057df3895279')), P('หุ้นไทยยังไม่มี เพราะราคาทั้งหมดมาจาก Binance ถ้ามีไฟล์ CSV เปิดได้ที่เมนู "เปิดกราฟของคุณ"')),
    el('section', {}, h3('ค่าเทรดที่ใช้คิด'), P('Binance คิดค่าธรรมเนียมทั้งตอนเข้าและตอนออก ที่ตั้งไว้ให้คืออัตราคนทั่วไปแบบกดซื้อขายทันที เหรียญข้างละ 0.05% ทองกับหุ้นข้างละ 0.04% ซึ่งเป็นโปรที่ยังไม่มีกำหนดเลิก แก้ได้ในหน้าแผน ', web('ค่าธรรมเนียมเหรียญ', 'https://www.binance.com/en/support/faq/detail/360033544231'), ' · ', web('ทองกับหุ้น', 'https://www.binance.com/en/support/announcement/detail/4f406308840549ffb8fdaac9873c25a8')), P('เทรดกับโบรกให้เลือก "โบรก" แล้วใส่สเปรดที่เห็นใน MT4 MT5 ผลสอบในหน้าแผนหัก funding จริงของ Binance กับราคาคลาดที่วัดได้ให้แล้ว ส่วนสถิติที่นับจากราคาที่เปิดอยู่ยังไม่ได้หักสองอย่างนี้ และสว็อปของโบรกต้องเช็คเอง'), P('ตั้งออเดอร์รอไว้จ่ายน้อยกว่ากดซื้อขายทันที ทองกับหุ้นตั้งรอไม่เสียเลยตั้งแต่ 30 ธ.ค. 2026 จนกว่า Binance จะประกาศเปลี่ยน แต่คิดแบบนั้นให้แล้ว แผนรอย่อก็ยังไม่ได้กำไรในผลสอบ')),
    el('section', {}, h3('AI ตัวไหนทำอะไร'), P('ทีมที่วิ่งวาดบนกราฟใช้กติกาคงที่ คำนวณในเครื่องคุณ ไม่ใช้เครดิต กราฟเดียวกันได้ผลเดิมทุกครั้ง รู้แค่ว่าข่าวใหญ่ของสหรัฐออกกี่โมง ไม่รู้ตัวเลขหรือเนื้อข่าว'), P('เปิดหน้ามาจะวิเคราะห์ให้หนึ่งครั้ง หลังจากนั้นวิเคราะห์ใหม่เมื่อกดปุ่ม หรือเปลี่ยนสินทรัพย์กับขนาดแท่ง'), sample ? P('ปุ่ม "ให้ Claude อ่าน" คือ Claude จริงที่อ่านตัวเลขเหล่านั้นแล้วอาจเห็นต่างได้ ใช้โควตา Claude ของคุณครั้งละหนึ่งคำขอ') : ''),
    el('section', {}, h3('กติกาหลัก'), el('dl', {}, [['ATR', 'ความกว้างเฉลี่ยของแท่ง แบบ Wilder 14 แท่ง แต่ไม่ให้ต่ำกว่า 80% ของค่าเฉลี่ย 240 แท่ง กันสัญญาณหลอกตอนตลาดเงียบ'], ['สวิง', 'ราคาต้องย้อนกลับเกิน 2.4 เท่าของ ATR หรือผ่านสวิงก่อนหน้า จึงนับเป็นยอดหรือก้น'], ['BOS CHoCH', 'ต้องปิดแท่งเลยสวิง ไส้เลยไปเฉยๆ ไม่นับ'], ['กวาด', 'ไส้เลยสวิงไปแล้วปิดกลับมาภายในสามแท่ง'], ['โซน', 'แท่งสุดท้ายก่อนราคาพุ่งออกเกิน 2 ATR'], ['FVG', 'ช่องว่างสามแท่งที่กว้างอย่างน้อย 0.25 ATR และแท่งกลางพุ่งไปทางเดียวกัน'], ['Fibo', 'ขาล่าสุดที่ยาวตั้งแต่ 7 ATR'], ['ฉากทัศน์', 'ด่านแรกคือแนวที่ใกล้ที่สุดซึ่งห่างราคาตั้งแต่ 1.5 ATR นับรวมสูงกับต่ำของช่วงก่อนหน้า โอกาสคิดจากระยะของสองด่าน ผสมกับทุกช่วงในอดีตของตัวนั้น'], ['Elliott', 'วัดความยาวคลื่นเป็นเปอร์เซ็นต์ ไม่นับแบบพิเศษ เช่น คลื่น 5 ที่ไปไม่ถึงยอดคลื่น 3'], ['RSI', 'แบบ Wilder 14 แท่ง คิดจากราคาปิด ค่าของกรอบเวลาใหญ่ใช้เฉพาะแท่งใหญ่ที่ปิดแล้ว ถ้าของทอง BTC ETH ปิดเกิน 70 หรือต่ำกว่า 30 ใช้บอกทิศได้'], ['แผนตามแรง', `แท่งปิดที่ RSI ${E.RSI.top} ขึ้นไปให้ซื้อ ${E.RSI.low} ลงมาให้ขาย เฉพาะเมื่อไปทางเดียวกับทิศ 28 วัน เข้าที่ราคาปิด SL ห่าง ${E.RSI.sl} ATR เป้า 2 และ 5 เท่า มาก่อนแผนรอย่อเสมอ แผนขายที่ SL ห่างเกิน ${E.RSI.room * 100}% ของราคาไม่เสนอ`], ['ค่าเทรด', 'แผนที่ค่าเทรดไปกลับกินถึงครึ่งหนึ่งของระยะ SL ไม่นับเป็นแผน เพราะย้อนเทรดแล้วขาดทุนทุกกลุ่ม ดูได้แต่แอปไม่เสนอ'], ['ทิศ 28 วัน', 'ราคาปิดของวันล่าสุดที่ปิดแล้ว สูงหรือต่ำกว่าเมื่อ 28 แท่งวันก่อน'], ['แผนรอย่อ', `รอที่กลางโซน หรือกึ่งกลางของ FVG ทั้งช่อง ห่างราคาไม่เกิน 4 ATR ต้องผ่าน ${E.MIN_SCORE} จาก 8 ข้อ SL พ้นขอบโซนครึ่ง ATR หรือหลังสวิงที่ใกล้สุด TP1 คือ 2 เท่าของ SL ส่วน TP2 คือสภาพคล่องฝั่งตรงข้าม`]].map(([a, b]) => [el('dt', {}, a), el('dd', {}, b)]))),
    el('section', {}, h3('กฎแผนเลือกมายังไง'), P('เทียบหลายสูตรบนราคาจริงของ BTC ETH และทองปี 2012–2023 แล้วล็อกกฎไว้ก่อนเปิดดูปี 2024–2026 ตัวเลขในหน้าแผนคือผลของช่วงนั้น'),
      P('ระยะ SL ของแผนตามแรงเปลี่ยนจาก 2 เป็น 4 ATR เมื่อ 27 ธ.ค. 2026 เพราะรอบแรกหักแค่สเปรด พอหักค่าธรรมเนียม funding และราคาคลาดตามจริง SL กว้าง 3 ถึง 6 ATR ดีกว่าทุกขนาดแท่งบนราคาก่อนปี 2024 จึงล็อก 4 ATR แล้วค่อยเปิดสอบ แต่ช่วงปี 2024–2026 เคยใช้สอบรอบแรกมาแล้ว ผลรอบนี้จึงหนักแน่นน้อยกว่าสอบกับราคาที่ไม่เคยเปิดเลย'),
      P('แผนขายที่ SL ห่างเกิน 15% ของราคาถูกตัดออกในวันเดียวกัน เพราะเป้าแรกต้องให้ราคาลงเกิน 30% บนราคาก่อนปี 2024 แบบนี้ถึงเป้าแค่ 15 จาก 214 ไม้และขาดทุนเฉลี่ย 0.44R ช่วงสอบก็ขาดทุนเหมือนกัน ส่วนใหญ่คือกราฟ 4 ชั่วโมงขึ้นไปของเหรียญที่แกว่งแรง'),
      P('ผลสอบปี 2024–2026 ของ BTC ETH และทอง แท่ง 15 นาทีถึง 4 ชั่วโมง ดีขึ้นจาก +0.01 เป็น +0.15R ต่อไม้ถ้าปิดที่ TP1 ส่วนถือถึง TP2 จาก +0.18 เป็น +0.25R ซึ่งยังต่างกันไม่ชัด และได้มากกว่าการเข้าแบบสุ่มไปทางเดียวกับทิศ 28 วัน (−0.01 กับ +0.10R)'),
      P('หักค่าเทรดแล้ว แท่ง 5 นาทีลงมาขาดทุน แท่ง 15 นาทียังไม่ชัดถ้าเสียค่าธรรมเนียม Binance ข้างละ 0.05% แต่ถ้าเทรดทองกับโบรกที่สเปรดราว 0.30 ยังเหลือกำไร แท่ง 1 กับ 4 ชั่วโมงได้กำไร แท่ง 1 วันมีไม้น้อยเกินจะสรุป ส่วนแผนรอย่อไม่มีแท่งขนาดไหนได้กำไรชัดเจน'),
      P('กฎเดียวกันนี้กับทองปี 2012–2022 ไม่ได้กำไร (ถือถึง TP2 ได้ −0.05 ± 0.14R) ผลที่ดีของทองมาจากปี 2025–2026 ที่ราคาวิ่งเป็นเทรนด์แรง ถ้าทองกลับไปนิ่ง ผลอาจกลับไปเป็นแบบนั้น'),
      P('ทิศ 28 วันกับเป้า 5 เท่าเพิ่มมาทีหลัง สอบผ่านกับ BNB XRP LTC ADA SOL LINK DOGE ที่ไม่เคยเปิดดูมาก่อน (แท่ง 15 นาที ปี 2018–2026 รวม 14,203 ไม้ ก่อนหักค่าเทรด ตอนนั้น SL 2 ATR)'),
      P('ตัวทดสอบเขียนใหม่อีกชุดแยกจากแอป แล้วเทียบกันราว 157,000 ไม้ ไม้ที่เข้าเวลาเดียวกัน (99.7%) ได้ทิศ ราคา และผลแพ้ชนะตรงกันทุกไม้ ที่เหลือเกือบทั้งหมดต่างแค่จังหวะเริ่มไม้ใหม่หลังไม้ก่อนถือครบเวลา'),
      P('กฎเดียวกันนี้สอบกับอีก 40 เหรียญ ปี 2024–2026 แล้วยังแยกไม่ออกจากการเดาสุ่ม และสอบกับหุ้น 79 ตัว ปี 2026 แล้วขาดทุน จึงควรใช้กับสองกลุ่มนี้เพื่อดูแนวและฝึกอ่านกราฟเท่านั้น หุ้นมีราคาบน Binance ยังไม่ถึงหนึ่งปี สั้นเกินกว่าจะหากฎของหุ้นโดยเฉพาะ'),
      P('ที่ลองแล้วไม่ดีกว่าเดิมจึงไม่ใส่: เลื่อน SL ตามราคา ปิดครึ่งหนึ่งที่ TP1 ใช้ RSI 80 แทน 75 เว้นเสาร์อาทิตย์ เลือกเฉพาะบางช่วงของวัน รอ RSI ยืนยันอีกแท่ง เว้นแผนที่เกิดใกล้ข่าว และใช้ทิศ 28 วันกรองแผนรอย่อ'), btn('ดูว่าอะไรแม่นจริง', () => App.open('proof'))),
    el('section', {}, h3('กรอบราคาของทองกับเหรียญคิดยังไง'), P('ดูว่าตัวนั้นแกว่งจริงแค่ไหนช่วงหลัง แล้วคูณด้วยนาฬิกาของสัปดาห์ เพราะแต่ละชั่วโมงแกว่งไม่เท่ากัน เช่น ชั่วโมง 10:00 น. นิวยอร์กของวันธรรมดา ทองกับ BTC แกว่งกว้างราว 2 เท่าของชั่วโมงเฉลี่ย ส่วนทองวันเสาร์เหลือแค่ราว 1 ใน 4 จากนั้นดูว่าเหลือเวลาอีกเท่าไรกว่าจะจบรอบ เหรียญจบตอนขึ้นวันใหม่ 07:00 น. ไทย ทองจบตอนตลาดทองหลักปิด 17:00 น. นิวยอร์ก'),
      P('ตั้งค่าเหรียญจาก BTC ETH และอีก 7 เหรียญก่อนปี 2024 ตั้งค่าทองจากราคาของโบรกปี 2012–2022 ล็อกไว้แล้วค่อยเปิดสอบปี 2024–2026 กรอบ 8 ใน 10 จบในกรอบจริง BTC ETH 79.4% อีก 35 เหรียญ 80.0% ทองปี 2026 82.4% กราฟ 4 ชั่วโมงกับวันดูไปอีก 7 วัน (ทอง 5 วันทำการ) ได้ 77.7% 80.1% และ 81.7%'),
      P('โอกาสแตะสอบกับแนวที่แอปวาดจริงปี 2024–2026 บนแท่ง 15 นาทีกับ 1 ชั่วโมง BTC ETH กับอีก 20 เหรียญ 497,630 แนว คลาดจากของจริงไม่เกิน 3 จุด ทอง 22,001 แนว คลาดไม่เกิน 6 จุด ส่วนใหญ่แตะจริงน้อยกว่าที่บอกเล็กน้อย'),
      P('วันที่มีข่าว CPI NFP หรือประชุมเฟด กรอบจะกางเผื่อตรงเวลาข่าว ถ้าไม่เผื่อ วันแบบนั้น BTC ETH จบในกรอบแค่ 71% เผื่อแล้วได้ 80% (ตั้งค่าจากสองปีแล้วสอบปีที่เหลือ) ลองดูไกลถึง 28 กับ 84 วันแล้วสอบไม่ผ่าน จึงไม่มีกรอบบนกราฟสัปดาห์')),
    el('section', {}, h3('กรอบราคาของหุ้นคิดยังไง'), P('ดูว่าหุ้นตัวนั้นแกว่งจริงแค่ไหนใน 2, 5 และ 20 วันล่าสุด แล้วกระจายตามนาฬิกาของวัน เพราะหุ้นแกว่งไม่เท่ากันทั้งวัน แท่ง 5 นาทีตอนตลาดเปิดกว้างราว 2 เท่าของตอนตลาดปิด และครึ่งชั่วโมงแรกกว้างราว 4 เท่าของเฉลี่ยทั้งวัน จากนั้นดูว่าเหลือเวลาอีกเท่าไรกว่าตลาดจะปิด หลักคิดมาจากงานวิจัยเรื่อง ', web('ความผันผวนแต่ละช่วงของวัน', 'https://www.kellogg.northwestern.edu/academics-research/research/detail/1997/intraday-periodicity-and-volatility-persistence-in-financial-markets/'), ' และ ', web('การคาดความผันผวนจากหลายช่วงเวลา', 'https://openaccess.city.ac.uk/id/eprint/4438/5/CorsiAudrinoReno_Handbook_sub2011.pdf')),
      P('ตั้งค่าจากหุ้น 79 ตัวบน Binance ถึง 31 ส.ค. 2026 ล็อกไว้แล้วค่อยเปิดสอบ ก.ย.–ธ.ค. 2026 รวม 69,825 ครั้ง กรอบ 8 ใน 10 ปิดในกรอบจริง 77.5% กรอบครึ่งหนึ่งได้จริง 47.8% แยกรายตัวอยู่ระหว่าง 68 ถึง 89%'),
      P('โอกาสแตะสอบกับแนวจริง 252,150 แนวที่แอปวาดในช่วงเดียวกันบนแท่ง 15 นาทีกับ 1 ชั่วโมง คลาดจากของจริงไม่เกิน 3 จุด แท่ง 4 ชั่วโมงกับวันไม่เกิน 5 จุด ยกเว้นแนวที่ไกลมากบนแท่งวัน คิดได้ไม่ถึง 2% แต่แตะจริงราว 8% ตรงนั้นแอปจึงบอกแค่ว่าไม่ถึง 10%'),
      P('กราฟ 4 ชั่วโมง วัน และสัปดาห์ ใช้กรอบ 5, 20 และ 60 วันทำการ ตั้งค่าจากหุ้นใน S&P 500 ปี 1996–2019 สอบกับปี 2020–2026 ปิดในกรอบ 8 ใน 10 จริง 79.6% 79.2% และ 80.9%'),
      P('กรอบบอกแค่ว่าไปได้ไกลแค่ไหน ลองให้ทายทิศจนถึงตลาดปิดแล้วถูกแค่ 48–53% เท่ากับเดา และแอปไม่รู้วันประกาศงบกับข่าวของหุ้นรายตัว วันแบบนั้นราคาอาจกระโดดเลยกรอบไปไกล')),
    el('section', {}, h3('วันและสัปดาห์'), P('AI ใช้เฉพาะแท่งที่ปิดแล้วทุกกรอบเวลา กราฟวันจึงวิเคราะห์ถึงวันก่อน และกราฟสัปดาห์ถึงสัปดาห์ก่อน แท่งที่ยังไม่ปิดมีไว้ให้ดูเท่านั้น'),
      P('แท่งวันเริ่ม 07:00 น. ไทย และแท่งสัปดาห์เริ่มวันจันทร์ เหมือนของ Binance ส่วนเส้นวันบนกราฟเล็กเลือกตัดตามนิวยอร์กแบบโบรก MT4 MT5 ได้ กราฟหุ้นนับสูงกับต่ำของวันเฉพาะตอนตลาดเปิดตั้งแต่แรก แบบเดียวกับเว็บหุ้น เปลี่ยนเป็นนับทั้ง 24 ชั่วโมงได้ในหน้าแผน'),
      P('แนวของวันก่อนหน้าในกราฟทองข้ามเสาร์ อาทิตย์ คริสต์มาส ปีใหม่ และ Good Friday เพราะตลาดทองหลักปิด ราคาวันนั้นมาจากคนเทรดน้อยมาก ส่วนกราฟหุ้นข้ามเสาร์ อาทิตย์ และวันหยุดของตลาดหุ้นสหรัฐ ', web('ปฏิทิน NYSE', 'https://www.nyse.com/trade/hours-calendars')),
      P('ใต้ตารางแนวมีจำนวนครั้งที่ราคาผ่านเส้นแล้วปิดอยู่นอกเส้นได้จริง นับจากทุกแท่งที่ปิดแล้ว ถ้าราคาเดินแบบสุ่มจะได้ราว 50%'),
      P(gold && gold.src === 'spot' ? 'แท่งวันของทองตอนนี้มาจาก PAXG ซึ่งเคยมีไส้ที่ราคาทองจริงไม่ได้ไปถึง เช่น 13 เม.ย. 2024 ขึ้นไป 3,295 และ 10 ต.ค. 2025 ลงไป 3,600' : 'แท่งวันของทองมีตั้งแต่ 15 ธ.ค. 2025 เพราะ XAUUSDT เพิ่งเปิดซื้อขาย กราฟสัปดาห์ของทองจึงยังสั้น ส่วน BTC มีตั้งแต่ ม.ค. 2020 หุ้นเริ่มมีปี 2026 จึงยังไม่มีกราฟสัปดาห์')),
    el('section', {}, h3('ใช้ยังไงให้ปลอดภัย'), P('ผลย้อนหลังไม่รับประกันอนาคต แม้แผนที่ผลดีก็ยังโดน SL ราวครึ่งหนึ่งขึ้นไป ใช้ฝึกอ่านกราฟและคุมความเสี่ยง ไม่ใช่คำแนะนำให้ซื้อหรือขาย'))]; };

const TITLE = { plan: 'AI วิเคราะห์', wave: 'นับคลื่น Elliott', ind: 'อินดิเคเตอร์', lab: 'AI Lab' }, VIEW = { plan, wave, ind, lab, pick: pickPage, radar, news: newsPage, proof, fork, twin, heat, bt, quiz, lot, match, ring: ringPage, note: notePage, since: sincePage, share: sharePage, keys, csv: csvView, about };
window.Panel = { LAB, SCORE, lean, rate, rows, radar: radarNow, warn, words, team, chance, worth, said, fate, far: farNow, ahead, range, kept, readCsv, csv, findClaude, title: v => TITLE[v] || (MENU.find(m => m[0] === v) || [0, ''])[1], view: v => VIEW[v]() };
})();
