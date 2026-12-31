const CACHE_NAME = 'void-v29';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './wallpaper.jpg',
  './home-wall.jpg',
  './home-icons.webp',
  './home-p2.webp',
  './home-p3.webp',
  './home-lib.webp',
  './home-lib-wall.jpg',
  './wallpaper-glass.jpg',
  './icon-notes.png',
  './icon-void.png'
];

const SUITS = ['H', 'D', 'S', 'C'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const ALL_CARD_URLS = [
  './cards/back_red.webp',
  './cards/back_blue.webp',
  ...SUITS.flatMap((s) => RANKS.map((r) => `./cards/${r}${s}.webp`))
];

const NETWORK_TIMEOUT_MS = 1500;

// Hosts send `Vary: Origin`: without this, the module script and stylesheet (requested
// with an Origin header) miss the copy stored at install and the app is black offline
const MATCH = { ignoreVary: true };

// The JS and CSS names are hashed by the build: read them from the page itself
async function precacheShell() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(CORE_ASSETS);
  const html = await (await cache.match('./index.html', MATCH)).text();
  const bundles = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
  await cache.addAll(bundles);
}

// All 54 cards before the worker activates, in small batches to spare a weak connection
async function precacheCards() {
  const cache = await caches.open(CACHE_NAME);
  for (let i = 0; i < ALL_CARD_URLS.length; i += 8) {
    await Promise.all(
      ALL_CARD_URLS.slice(i, i + 8).map(async (url) => {
        if (await cache.match(url, MATCH)) return;
        try {
          const res = await fetch(url);
          if (res.ok) await cache.put(url, res);
        } catch {
          // offline: the fetch handler will cache it later
        }
      })
    );
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell().then(precacheCards));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function store(request, response) {
  if (response.ok) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  }
  return response;
}

async function cacheFirst(request) {
  return (await caches.match(request, MATCH)) || store(request, await fetch(request));
}

/** Fresh HTML when the network answers quickly, the cached page otherwise. */
async function page(request) {
  const fallback = () => caches.match('./index.html', MATCH);
  const network = fetch(request).then((res) => store('./index.html', res));
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS));
  try {
    const first = await Promise.race([network, timeout]);
    return first || (await fallback()) || (await network);
  } catch {
    return fallback();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // The weather alerts are live: never a stored copy
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(request.mode === 'navigate' ? page(request) : cacheFirst(request));
});
