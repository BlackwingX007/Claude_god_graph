/* สร้างหน้าเว็บจากโค้ดในโฟลเดอร์นี้: cd src แล้ว npm install (ครั้งแรกครั้งเดียว) ตามด้วย node build.js
 * อ่าน src/*.js กับ src/index.html แล้วเขียน index.html, js/<เลขรุ่น>/*.js, sw.js และ manifest.webmanifest ไว้ที่โฟลเดอร์ชั้นนอก
 * เลขรุ่นมาจากเนื้อโค้ดเอง แก้โค้ดเมื่อไหร่เลขก็เปลี่ยน เครื่องของคนที่เคยเปิดจึงไม่ใช้ไฟล์เก่าปนกับไฟล์ใหม่ */
const fs = require('fs'), path = require('path'), { createHash } = require('crypto'), { minify } = require('terser'), esbuild = require('esbuild');
const A = path.resolve(process.argv[2] || __dirname) + '/', B = path.resolve(process.argv[3] || path.join(__dirname, '..')) + '/';
const SITE = 'https://blackwingx007.github.io/Claude_god_graph/';
const DESC = 'กราฟราคาสดของทองคำ คริปโต 64 เหรียญ และหุ้นสหรัฐ มีทีม AI ตัวเล็กวิ่งวาดสวิง สภาพคล่อง โซน FVG RSI และแผนเข้า SL TP ให้ดูบนกราฟ ตั้งเตือนราคาได้ มีเรดาร์หาแผนและปฏิทินข่าวแรง ใช้ฝึกอ่านกราฟ ไม่ใช่คำแนะนำการลงทุน';
const read = f => fs.readFileSync(f, 'utf8'), sum = L => { const h = createHash('sha256'); for (const x of L) h.update(x); return h.digest('hex').slice(0, 8); };
const once = (t, a, b, name) => { if (t.split(a).length !== 2) throw new Error(`${name}: หาไม่เจอหรือเจอหลายที่: ${a}`); return t.replace(a, () => b); };

(async () => {
  const names = fs.readdirSync(A).filter(f => /\.js$/.test(f) && f !== 'build.js' && f !== 'sw.js').sort(), data = fs.readdirSync(B + 'data').sort(), fonts = fs.readdirSync(B + 'fonts').filter(f => /\.woff2$/.test(f)).sort();
  const D = sum(data.map(f => fs.readFileSync(`${B}data/${f}`))), raw = Object.fromEntries(names.map(f => [f, read(A + f)]));
  const html = read(A + 'index.html'), V = sum([...names.map(f => raw[f]), html, D, read(path.join(__dirname, 'build.js')), ...fonts.map(f => fs.readFileSync(`${B}fonts/${f}`))]), J = `js/${V}/`;
  raw['app.js'] = once(once(raw['app.js'], "const VER = '';", `const VER = '?d=${D}';`, 'app.js'), "new Worker('worker.js')", `new Worker('${J}worker.js')`, 'app.js');

  // โค้ด: ตัดคำอธิบายกับช่องว่าง ชื่อที่ใช้ข้ามไฟล์คงเดิม · เก็บรุ่นก่อนหน้าไว้หนึ่งรุ่น เผื่อมีคนเปิดหน้าค้างอยู่
  fs.mkdirSync(B + J, { recursive: true });
  for (const f of names) { const r = await minify(raw[f], { ecma: 2020, compress: { passes: 2 }, format: { comments: false } }); fs.writeFileSync(B + J + f, r.code + '\n'); }
  const before = /js\/([0-9a-f]{8})\//.exec(fs.existsSync(B + 'index.html') ? read(B + 'index.html') : ''), last = before && before[1] !== V ? before[1] : null;
  for (const d of fs.readdirSync(B + 'js')) if (d !== V && d !== last && !(before && before[1] === V)) fs.rmSync(`${B}js/${d}`, { recursive: true });

  // หน้าเว็บ
  const has = data.filter(f => /-5m\.txt$/.test(f)).map(f => f.slice(0, -7)), face = n => { const [f, w, set] = n.replace('.woff2', '').split('-'); return [f === 'bai' ? 'Bai Jamjuree' : 'IBM Plex Sans Thai', w, set]; };
  const RANGE = { thai: 'U+02D7,U+0303,U+0331,U+0E01-0E5B,U+200C-200D,U+25CC', latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD' };
  const FACE = fonts.map(n => { const [f, w, s] = face(n); return `@font-face{font-family:"${f}";font-weight:${w};font-display:swap;src:url(fonts/${n}) format("woff2");unicode-range:${RANGE[s]}}`; }).join('');
  const early = `try{var s=location.hash.slice(1).split("/")[0]||(JSON.parse(localStorage.getItem("songgraph"))||{}).sym||"xau",u="data/"+s+"-5m.txt?d=${D}";if("|${has.join('|')}|".indexOf("|"+s+"|")>=0){window.EARLY={u:u,r:fetch(u)};EARLY.r.catch(function(){})}}catch(e){}`;
  const keep = `if("serviceWorker"in navigator&&isSecureContext)addEventListener("load",function(){navigator.serviceWorker.register("sw.js").then(function(){return navigator.serviceWorker.ready}).then(function(){return caches.open("songgraph-data-${D}")}).then(function(c){performance.getEntriesByType("resource").forEach(function(x){if(/\\/data\\/[^?]+\\?d=${D}$/.test(x.name))c.match(x.name).then(function(m){return m||c.add(x.name)}).catch(function(){})})}).catch(function(){})})`;
  const meta = [['name', 'description', DESC], ['property', 'og:title', 'ส่องกราฟ AI'], ['property', 'og:description', DESC], ['property', 'og:type', 'website'], ['property', 'og:url', SITE], ['property', 'og:image', SITE + 'preview.png'], ['property', 'og:image:width', '1200'], ['property', 'og:image:height', '630'], ['property', 'og:image:alt', 'กราฟทอง 4 ชั่วโมง มีทีม AI ตัวเล็กกำลังวาดเส้นเทรนด์ โซน และกรอบราคา'], ['property', 'og:locale', 'th_TH'], ['name', 'twitter:card', 'summary_large_image'], ['name', 'theme-color', '#07090a'], ['name', 'mobile-web-app-capable', 'yes'], ['name', 'apple-mobile-web-app-capable', 'yes'], ['name', 'apple-mobile-web-app-status-bar-style', 'black'], ['name', 'apple-mobile-web-app-title', 'ส่องกราฟ']].map(([k, n, v]) => `<meta ${k}="${n}" content="${v}">`).join('\n');
  let h = html, n = 0; const swap = (re, b) => { if (!re.test(h)) throw new Error('index.html: หาไม่เจอ ' + re); h = h.replace(re, () => b); };
  swap(/<meta name="claude:search"[^>]*>\n/, `${meta}\n<link rel="icon" type="image/png" href="icon-48.png">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="preconnect" href="https://fapi.binance.com" crossorigin>\n`);
  swap(/<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com"[^>]*>\n/, ''); swap(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\n/, '');
  swap(/<style>[\s\S]*?<\/style>/, `<style>${esbuild.transformSync(FACE + /<style>([\s\S]*?)<\/style>/.exec(h)[1], { loader: 'css', minify: true, charset: 'utf8' }).code.trim()}</style>\n<script>${early}</script>`);
  h = h.replace(/<script src="(\w+\.js)"><\/script>/g, (_, f) => (n++, `<script src="${J}${f}"></script>`)); if (n !== names.length - 1) throw new Error(`index.html เรียก ${n} ไฟล์ แต่มี ${names.length} ไฟล์ (worker.js ถูกเรียกจาก app.js)`);
  swap(/<\/body>/, `<script>${keep}</script>\n</body>`); fs.writeFileSync(B + 'index.html', h);

  fs.writeFileSync(B + 'sw.js', once(once(once(read(path.join(__dirname, 'sw.js')), "'__V__'", `'${V}'`, 'sw.js'), "'__D__'", `'${D}'`, 'sw.js'), '[/* ไฟล์ */]', JSON.stringify(['./', ...names.map(f => J + f), ...fonts.map(f => 'fonts/' + f), 'icon-48.png', 'icon-192.png', 'apple-touch-icon.png', 'manifest.webmanifest']), 'sw.js'));
  fs.writeFileSync(B + 'manifest.webmanifest', JSON.stringify({ name: 'ส่องกราฟ AI', short_name: 'ส่องกราฟ', description: DESC, lang: 'th', start_url: './', scope: './', display: 'standalone', background_color: '#07090a', theme_color: '#07090a', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icon-mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 2) + '\n');
  fs.writeFileSync(B + '.nojekyll', ''); console.log(`รุ่น ${V} · ข้อมูล ${D}${last ? ` · เก็บรุ่นก่อน ${last} ไว้` : ''}`);
})().catch(e => { console.error(e); process.exit(1); });
