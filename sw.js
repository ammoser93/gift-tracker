/**
 * Network-first Service Worker for Christmas Gift List PWA.
 * Bump CACHE_NAME (and matching ?v= in index.html + version in js/version.js & version.json)
 * whenever any APP_SHELL file is modified.
 */
const APP_VER = '1.0.7';
const CACHE_NAME = `gift-tracker-v${APP_VER}`;

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './README.md',
  `./css/tokens.css?v=${APP_VER}`,
  `./css/styles.css?v=${APP_VER}`,
  `./js/version.js?v=${APP_VER}`,
  `./js/firebase-config.js?v=${APP_VER}`,
  `./js/sample-data.js?v=${APP_VER}`,
  `./js/db.js?v=${APP_VER}`,
  `./js/guide.js?v=${APP_VER}`,
  `./js/admin.js?v=${APP_VER}`,
  `./js/app.js?v=${APP_VER}`,
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Network-first strategy: always pulls latest updates when online, falls back to cache when offline
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' }).catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          const key = event.request.mode === 'navigate' ? './index.html' : event.request;
          caches.open(CACHE_NAME).then((cache) => cache.put(key, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          return caches.match(event.request, { ignoreSearch: true }).then((loose) => {
            if (loose) return loose;
            if (event.request.mode === 'navigate') return caches.match('./index.html');
            return undefined;
          });
        })
      )
  );
});
