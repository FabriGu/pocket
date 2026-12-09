// Offline shell for every pocket app. Same-origin files only; the live feeds
// (MTA, Citi Bike) are other origins and always go to the network.
// Bump CACHE when a file is added or removed from FILES.
const CACHE = 'pocket-v1';
const FILES = [
  './', 'index.html', 'gym.html', 'subway.html', 'tuner.html', 'clock.html', 'bikes.html',
  'icons/gym.png', 'icons/subway.png', 'icons/tuner.png', 'icons/clock.png', 'icons/bikes.png',
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Stale-while-revalidate: answer from cache at once, refresh the cache in the
// background. An update therefore shows on the second open, not the first.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => {
      if (r.ok) cache.put(e.request, r.clone());
      return r;
    });
    if (!hit) return net;
    net.catch(() => {}); // offline: the cached copy is the answer
    return hit;
  }));
});
