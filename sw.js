// Offline shell for every pocket app. Same-origin files only; the live feeds
// (MTA, Citi Bike) are other origins and always go to the network.
// Bump CACHE when a file is added or removed from FILES.
const CACHE = 'pocket-v3';
const FILES = [
  './', 'index.html', 'gym.html', 'subway.html', 'tuner.html', 'clock.html', 'bikes.html',
  'icons/gym.png', 'icons/subway.png', 'icons/tuner.png', 'icons/clock.png', 'icons/bikes.png',
  'icons/splash-gym-light.png', 'icons/splash-gym-dark.png',
  'icons/splash-subway-light.png', 'icons/splash-subway-dark.png',
  'icons/splash-tuner-light.png', 'icons/splash-tuner-dark.png',
  'icons/splash-clock-light.png', 'icons/splash-clock-dark.png',
  'icons/splash-bikes-light.png', 'icons/splash-bikes-dark.png',
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      // Only our own old caches: other projects on the same github.io origin keep theirs.
      .then(keys => Promise.all(keys.filter(k => k.startsWith('pocket-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Stale-while-revalidate: answer from cache at once, refresh the cache in the
// background. An update therefore shows on the second open, not the first.
// no-cache/reload: GitHub Pages sends max-age=600, so a plain fetch could refresh from a stale HTTP cache.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = url.origin + url.pathname;   // one entry per file, whatever the query string
  // A cache error must not block the network: cache reads count as misses, writes are best effort.
  const fresh = fetch(e.request, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await caches.open(CACHE).then(cache => cache.put(key, r.clone())).catch(err => console.warn('cache not updated:', err));
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));      // stay alive until the cache is refreshed; offline is fine
  e.respondWith(caches.open(CACHE).then(cache => cache.match(key)).catch(() => null).then(hit => hit || fresh));
});
