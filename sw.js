/* sw.js — เก็บหน้าเว็บไว้ในเครื่อง เปิดครั้งต่อไปจึงขึ้นเร็วและเปิดได้แม้เน็ตหลุด (src/build.js เติมเลขรุ่นกับรายชื่อไฟล์ให้)
 * หน้าเว็บ: ขอจากเน็ตก่อนเสมอ อัปเดตแล้วได้รุ่นใหม่ทันที ต่อไม่ได้หรือเกิน 4 วินาทีจึงใช้ที่เก็บไว้
 * โค้ด ฟอนต์ ไฟล์ราคา: มีเลขรุ่นในที่อยู่ เนื้อไฟล์ไม่เปลี่ยน จึงใช้ที่เก็บไว้ก่อน · ราคาสดจาก Binance ไม่ผ่านตัวนี้ */
const V = '97c12517', D = '02ba68b5', APP = 'songgraph-app-' + V, DATA = 'songgraph-data-' + D, FILES = ["./","js/97c12517/app.js","js/97c12517/chart.js","js/97c12517/engine.js","js/97c12517/lab.js","js/97c12517/list.js","js/97c12517/live.js","js/97c12517/mind.js","js/97c12517/news.js","js/97c12517/panel.js","js/97c12517/show.js","js/97c12517/worker.js","fonts/bai-600-latin.woff2","fonts/bai-600-thai.woff2","fonts/bai-700-latin.woff2","fonts/bai-700-thai.woff2","fonts/plex-400-latin.woff2","fonts/plex-400-thai.woff2","fonts/plex-500-latin.woff2","fonts/plex-500-thai.woff2","fonts/plex-600-latin.woff2","fonts/plex-600-thai.woff2","fonts/plex-700-latin.woff2","fonts/plex-700-thai.woff2","icon-48.png","icon-192.png","apple-touch-icon.png","manifest.webmanifest"];
const ROOT = new URL('./', self.location).href, kept = async u => (await caches.open(APP)).match(u);

self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(u => new Request(u, { cache: u === './' ? 'no-cache' : 'default' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('songgraph-') && k !== APP && k !== DATA) await caches.delete(k);      // ของรุ่นเก่า
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const q = e.request, u = q.url.split('#')[0]; if (q.method !== 'GET' || !u.startsWith(ROOT)) return;
  if (q.mode === 'navigate') { if (/^(index\.html)?(\?.*)?$/.test(u.slice(ROOT.length))) e.respondWith(page(q).catch(() => fetch(q))); return; }
  e.respondWith(file(q, u).catch(() => fetch(q)));      // ที่เก็บมีปัญหาก็ขอจากเน็ตตามปกติ
});

async function page(q) {
  const net = fetch(q.url, { cache: 'no-cache' }).then(r => r.ok ? r : kept('./').then(k => k || r)), late = new Promise(ok => setTimeout(ok, 4000)).then(() => kept('./')).then(k => k || net);
  return Promise.race([net.catch(() => kept('./').then(k => k || Response.error())), late]);
}
async function file(q, u) {
  const mine = u.endsWith('?d=' + D), c = await caches.open(mine ? DATA : APP), k = await c.match(q); if (k) return k;
  const r = await fetch(q); if (mine && r.ok) c.put(q, r.clone()).catch(() => {}); return r;
}
