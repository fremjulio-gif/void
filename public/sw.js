const CACHE_NAME = 'void-v15';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './wallpaper.jpg',
  './home.jpg',
  './icon-notes.png',
  './icon-void.png',
  './cards/KH.webp',
  './cards/3C.webp',
  './cards/back_red.webp',
  './cards/back_blue.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first (so new deploys show up immediately), cache fallback when offline
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
