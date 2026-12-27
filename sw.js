/* Service worker: aset statis dari cache (buka instan & tetap terbuka saat luring). API Google tidak pernah di-cache. */
const VERSI = 'dcb05c9129';
const ASET = ["./", "./css/app.css", "./font/jakarta.woff2", "./img/apple-touch-icon.png", "./img/favicon.png", "./img/icon-192.png", "./img/icon-512.png", "./img/icon-maskable-512.png", "./img/masuk.webp", "./img/wallpaper.webp", "./index.html", "./js/ai-setup.js", "./js/app.js", "./js/berkas.js", "./js/hal-atur.js", "./js/hal-dokumen.js", "./js/hal-jurnal.js", "./js/hal-kaldik.js", "./js/hal-kurikulum.js", "./js/hal-naskah.js", "./js/ikon.js", "./js/inti.js", "./js/logika.js", "./js/tampilan.js", "./js/xlsx-baca.js", "./manifest.json"];
const NAMA = 'simadala-' + VERSI;
self.addEventListener('install', e => e.waitUntil(caches.open(NAMA).then(c => c.addAll(ASET.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('simadala-') && n !== NAMA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'PASANG') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('/js/config.js')) { e.respondWith(fetch(r, { cache: 'no-cache' }).then(q => { if (q.ok) { const s = q.clone(); caches.open(NAMA).then(c => c.put(r, s)); } return q; }).catch(() => caches.match(r, { ignoreSearch: true }))); return; }
  e.respondWith(caches.match(r.mode === 'navigate' ? './index.html' : r, { ignoreSearch: true }).then(h => h || fetch(r)));
});
