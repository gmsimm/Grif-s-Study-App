/* Offline support: network first (so updates always arrive), cached copy when offline. */
const CACHE = 'gs-v23';
const CORE = ["./", "index.html", "bauer-happy.jpg", "bauer-silly.jpg", "bauer-sweet.jpg", "bauer.json", "build.json", "conj.json", "counters.json", "data.json", "fbshim.js", "grammar.json", "grammar2.json", "grammar3.json", "icon-180.png", "icon-192.png", "icon-512.png", "kanji3.json", "manifest.json", "phrases.json", "reading.json", "reading2.json", "school.json", "sentences.json", "slang.json", "strokes.json", "vocab3.json"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const EXTRA = /^https:\/\/(www\.gstatic\.com\/firebasejs\/|fonts\.googleapis\.com\/|fonts\.gstatic\.com\/)/;
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const same = new URL(r.url).origin === location.origin;
  if (!same && !EXTRA.test(r.url)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const net = await Promise.race([fetch(r), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), same ? 5000 : 8000))]);
      if (net && (net.ok || net.type === 'opaque')) c.put(r, net.clone());
      return net;
    } catch (err) {
      const hit = await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' ? await c.match('index.html') : null);
      if (hit) return hit;
      throw err;
    }
  })());
});
