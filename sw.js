/* ============================================================================
   TRÉNERKA KICKBOXU – Service Worker (100 % offline pre GitHub Pages a iOS)
   Používa výhradne relatívne cesty (./) pre podporu podpriečinkov.
   ============================================================================ */

const CACHE_NAME = 'tk-cache-v3b';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Obsluhujeme iba GET požiadavky v rámci rovnakého pôvodu (same-origin)
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/@') || url.pathname.startsWith('/node_modules/')) return;

  // Navigácia (napr. otvorenie PWA z plochy iPhone aj offline) – Cache-First s fallbackom na ./index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match(request, { ignoreSearch: true })
        .then((cached) => cached || caches.match('./index.html') || caches.match('./'))
        .then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          return fetch(request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
                const clone = networkResponse.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', clone));
              }
              return networkResponse;
            })
            .catch(() => caches.match('./index.html') || caches.match('./'));
        })
    );
    return;
  }

  // Ostatné statické súbory – Cache-First s fallbackom na sieť
  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
              const clone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return networkResponse;
          });
      })
  );
});
