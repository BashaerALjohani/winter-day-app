// Offline support. App files (HTML, CSS, JS) are taken from the network first, so guests always get the newest
// version when they are online; the saved copy is only used offline. Pictures and the QR library are cache-first.
const CACHE = 'winterday-app-v3';
const SHELL = [
  './', 'index.html', 'style.css', 'app.js', 'data.js', 'art.js', 'manifest.webmanifest',
  'media/hero-poster.jpg', 'media/logo.jpg', 'media/icons/icon-192.png',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  const cdn = url.hostname === 'cdnjs.cloudflare.com';
  if (req.method !== 'GET' || (url.origin !== location.origin && !cdn) || url.pathname.endsWith('.mp4')) return;
  const asset = cdn || url.pathname.includes('/media/');
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    if (asset) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    }
    try {
      const res = await fetch(new Request(req.url, { cache: 'no-cache' }));
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('index.html')) || Response.error();
    }
  }));
});
