const CACHE_NAME = 'signbridge-v56';
const APP_SHELL = [
  './?v=56',
  './index.html?v=56',
  './assets/styles/main.css?v=56',
  './assets/scripts/sign-library.js?v=56',
  './assets/scripts/sign-lookup.js?v=56',
  './assets/scripts/sign-render.js?v=56',
  './assets/scripts/video-source.js?v=56',
  './assets/scripts/api-client.js?v=56',
  './assets/scripts/app.js?v=56',
  './assets/scripts/learning.js?v=56',
  './assets/scripts/practice.js?v=56',
  './assets/scripts/calibration-store.js?v=56',
  './assets/scripts/camera-controller.js?v=56',
  ...Array.from('abcdefghijklmnopqrstuvwxyz', letter => `./assets/datasets/fingerspelling/${letter}1.jpg?v=56`),
  './assets/icons/app-icon-192.png?v=56',
  './assets/icons/app-icon-512.png?v=56',
  './manifest.json?v=56'
];

self.addEventListener('install', event => {
  event.waitUntil(Promise.all([
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)),
    self.skipWaiting(),
  ]));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith('signbridge-') && key !== CACHE_NAME)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response.ok) {
            event.waitUntil(
              caches.open(CACHE_NAME).then(cache => cache.put(event.request, response.clone()))
            );
          }
          return response;
        })
        .catch(error => caches.open(CACHE_NAME)
          .then(cache => cache.match(event.request, { ignoreSearch: true }))
          .then(cached => {
            if (cached) return cached;
            throw error;
          }))
    );
    return;
  }
  event.respondWith(
    caches.open(CACHE_NAME).then(cache =>
      cache.match(event.request, { ignoreSearch: true }).then(cached => cached || fetch(event.request))
    )
  );
});
