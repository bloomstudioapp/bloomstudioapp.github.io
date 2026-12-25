/* Bloom Studio вЂ” service worker: РѕС„Р»Р°Р№РЅ-РѕР±РѕР»РѕС‡РєР° СЃР°Р№С‚Р°.
   РљСЌС€РёСЂСѓРµС‚ С‚РѕР»СЊРєРѕ С„Р°Р№Р»С‹ СЃРІРѕРµРіРѕ origin; Р·Р°РїСЂРѕСЃС‹ Рє Supabase РёРґСѓС‚ С‚РѕР»СЊРєРѕ С‡РµСЂРµР· СЃРµС‚СЊ. */
const CACHE = 'bloom-studio-shell-v15';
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
    caches.open(CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (u) {
        return fetch(new Request(u, { cache: 'no-cache' })).then(function (res) { if (res && res.ok) return cache.put(u, res); }).catch(function () { /* ignore */ });
      }));
    }).then(function () { return self.skipWaiting(); })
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
  if (url.origin !== self.location.origin) return; // Supabase API, Storage, Realtime вЂ” С‚РѕР»СЊРєРѕ СЃРµС‚СЊ

  // РЎРЅР°С‡Р°Р»Р° СЃРµС‚СЊ (СЃ РѕР±С…РѕРґРѕРј HTTP-РєСЌС€Р°), РїСЂРё РѕС‚СЃСѓС‚СЃС‚РІРёРё СЃРІСЏР·Рё вЂ” РєСЌС€: РѕР±РЅРѕРІР»РµРЅРёСЏ СЃР°Р№С‚Р° РїСЂРёС…РѕРґСЏС‚ СЃСЂР°Р·Сѓ
  event.respondWith(
    fetch(new Request(req.url, { method: 'GET', cache: 'no-cache', credentials: 'same-origin' })).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        if (hit) return hit;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return Response.error();
      });
    })
  );
});

/* Web Push: СѓРІРµРґРѕРјР»РµРЅРёСЏ РїСЂРёС…РѕРґСЏС‚, РґР°Р¶Рµ РєРѕРіРґР° РїСЂРёР»РѕР¶РµРЅРёРµ Р·Р°РєСЂС‹С‚Рѕ */
self.addEventListener('push', function (event) {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { title: 'Bloom Studio', body: event.data ? event.data.text() : '' }; }
  const title = data.title || 'Bloom Studio';
  const opts = {
    body: data.body || '',
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: data.tag || ('bloom-' + Date.now()),
    renotify: true,
    data: { url: data.url || './' }
  };
  event.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil((async function () {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      if (c.url && c.url.indexOf(self.registration.scope) === 0) {
        try { if ('navigate' in c) await c.navigate(target); } catch (e) { /* ignore */ }
        try { return await c.focus(); } catch (e) { /* ignore */ }
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(target);
  })());
});

