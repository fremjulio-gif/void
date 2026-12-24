const CACHE_NAME = 'void-v16';

const CORE_ASSETS = [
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

const SUITS = ['H', 'D', 'S', 'C'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const ALL_CARD_URLS = [
  './cards/back_red.webp',
  './cards/back_blue.webp',
  ...SUITS.flatMap((s) => RANKS.map((r) => `./cards/${r}${s}.webp`))
];

function isCacheFirstAsset(url) {
  const path = url.pathname;
  return (
    path.includes('/cards/') ||
    path.endsWith('/wallpaper.jpg') ||
    path.endsWith('/home.jpg') ||
    path.endsWith('/icon-notes.png') ||
    path.endsWith('/icon-void.png')
  );
}

async function precacheRemainingCardsInBackground() {
  try {
    const cache = await caches.open(CACHE_NAME);
    // Warm in small batches of 8 so we never saturate low-battery radio or CPU
    for (let i = 0; i < ALL_CARD_URLS.length; i += 8) {
      const batch = ALL_CARD_URLS.slice(i, i + 8);
      await Promise.all(
        batch.map(async (url) => {
          const hit = await cache.match(url);
          if (!hit) {
            try {
              const res = await fetch(url);
              if (res.ok) await cache.put(url, res);
            } catch {
              // offline — retry next session
            }
          }
        })
      );
    }
  } catch {
    // ignore storage errors
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) =>
          Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        ),
      self.clients.claim()
    ]).then(() => {
      // Non-blocking background warm of all 54 Bicycle cards for 0ms offline use
      precacheRemainingCardsInBackground();
    })
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Cache-First (0ms instant) for all cards & static backgrounds — bulletproof in weak 4G/5G bars
  if (isCacheFirstAsset(url)) {
    event.respondWith(
      caches.match(event.request).then(
        (cached) =>
          cached ||
          fetch(event.request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
            }
            return res;
          })
      )
    );
    return;
  }

  // Network-First for HTML/JS/CSS so new deploys arrive immediately when online
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
