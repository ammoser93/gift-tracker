/**
 * Network-first Service Worker for Christmas Gift List PWA.
 * Bump CACHE_NAME (and matching version in version.json + js/app.js)
 * whenever any APP_SHELL file is modified.
 */
const CACHE_NAME = 'gift-tracker-v2';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './README.md',
  './css/tokens.css',
  './css/styles.css',
  './js/firebase-config.js',
  './js/sample-data.js',
  './js/db.js',
  './js/guide.js',
  './js/admin.js',
  './js/app.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('gift-tracker-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Always bypass cache for live Jekyll deploy stamp
  if (url.pathname.endsWith('/version.json')) {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(() => caches.match(request))
    );
    return;
  }

  // Network-first with offline cache fallback for all same-origin assets
  event.respondWith(
    fetch(request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          const key = request.mode === 'navigate' ? './index.html' : request;
          caches.open(CACHE_NAME).then((cache) => cache.put(key, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') return caches.match('./index.html');
          return undefined;
        })
      )
  );
});
