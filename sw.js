// Keeps the app opening without internet. Data never goes through here:
// fund data lives in the device storage and on GitHub (api.github.com is never cached).
const VERSION = 'fund-v14';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
const RUNTIME_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's own copy, so a new version stores the new files, not old ones.
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // App page and files: show the saved copy at once, refresh it in the background.
  if (url.origin === self.location.origin) {
    const key = req.mode === 'navigate' ? './index.html' : req;
    e.respondWith(
      caches.open(VERSION).then(async cache => {
        const hit = await cache.match(key, { ignoreSearch: req.mode === 'navigate' });
        const fresh = fetch(req).then(res => {
          if (res.ok) cache.put(key, res.clone());
          return res;
        }).catch(() => null);
        if (hit) { e.waitUntil(fresh); return hit; }
        return (await fresh) || new Response('بدون نت', { status: 503 });
      })
    );
    return;
  }

  // Fonts and the Excel library: cache after first use so they work offline too.
  if (RUNTIME_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.open(VERSION).then(async cache => {
        const hit = await cache.match(req);
        if (hit) return hit;
        try {
          const res = await fetch(req);
          if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
          return res;
        } catch (_) {
          return new Response('', { status: 503 });
        }
      })
    );
  }
});
