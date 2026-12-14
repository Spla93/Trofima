// Service worker: η εφαρμογή ανοίγει και χωρίς ίντερνετ
const CACHE = 'barcode-app-v2';
const IMG_CACHE = 'barcode-img-v1';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE && k !== IMG_CACHE).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Αρχεία της εφαρμογής: πρώτα δίκτυο (για να έρχονται οι ενημερώσεις), αλλιώς από cache
  if (url.origin === location.origin) {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // Εικόνες προϊόντων: πρώτα cache, για να φαίνονται και offline
  if (/^images\.open(food|beauty|products|petfood)facts\./.test(url.hostname)) {
    e.respondWith(
      caches.open(IMG_CACHE).then(async c => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        c.put(req, res.clone()).then(async () => {
          const keys = await c.keys();
          if (keys.length > 300) for (const k of keys.slice(0, keys.length - 300)) await c.delete(k);
        });
        return res;
      }).catch(() => fetch(req))
    );
  }
  // Οι κλήσεις στο API της Open Food Facts περνάνε κανονικά (τα προϊόντα κρατιούνται στο localStorage)
});
