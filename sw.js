/* Bloom Studio — service worker: офлайн-оболочка сайта.
   Кэширует только файлы своего origin; запросы к Supabase идут только через сеть. */
const CACHE = 'bloom-studio-shell-v8';
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './vendor/supabase.js',
  './js/config.js',
  './js/core.js',
  './js/helpers.js',
  './js/views-1.js',
  './js/views-2.js',
  './js/views-3.js',
  './js/views-4.js',
  './js/db.js',
  './js/actions.js',
  './js/handlers.js',
  './js/extras.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(SHELL); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase API, Storage, Realtime — только сеть

  event.respondWith(
    caches.match(req).then(function (hit) {
      const net = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
      return hit || net;
    })
  );
});
