/* FastAmps Connect — store-ready service worker.
 * Caches the app shell for installability / offline reopen.
 * Claim submissions always go to the live API when online; this SW does not
 * invent approvals or bypass server financial state.
 */
const CACHE = 'fastamps-connect-shell-v1';
const PRECACHE = [
  '/',
  '/manifest.json',
  '/fastamps-connect-icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never cache API / function traffic — claim and reward state must be live.
  if (url.pathname.startsWith('/api/') || url.pathname.includes('functions')) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok && (request.destination === 'document' || request.destination === 'script' || request.destination === 'style' || url.pathname === '/manifest.json')) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
