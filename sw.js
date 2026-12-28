/* Bloom Studio РІР‚вЂќ service worker: Р С•РЎвЂћР В»Р В°Р в„–Р Р…-Р С•Р В±Р С•Р В»Р С•РЎвЂЎР С”Р В° РЎРѓР В°Р в„–РЎвЂљР В°.
   Р С™РЎРЊРЎв‚¬Р С‘РЎР‚РЎС“Р ВµРЎвЂљ РЎвЂљР С•Р В»РЎРЉР С”Р С• РЎвЂћР В°Р в„–Р В»РЎвЂ№ РЎРѓР Р†Р С•Р ВµР С–Р С• origin; Р В·Р В°Р С—РЎР‚Р С•РЎРѓРЎвЂ№ Р С” Supabase Р С‘Р Т‘РЎС“РЎвЂљ РЎвЂљР С•Р В»РЎРЉР С”Р С• РЎвЂЎР ВµРЎР‚Р ВµР В· РЎРѓР ВµРЎвЂљРЎРЉ. */
const CACHE = 'bloom-studio-shell-v237';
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
  './js/calls.js',
  './js/call-history.js',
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
    })
  );
});

// Обновление применяется только после подтверждения в приложении (баннер «Обновить»).
self.addEventListener('message', function (event) {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') { try { self.skipWaiting(); } catch (e) { /* ignore */ } }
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
  if (url.origin !== self.location.origin) return;
  const netFetch = fetch(new Request(req.url, { method: 'GET', cache: 'no-cache', credentials: 'same-origin' })).then(function (res) {
    if (res && res.ok && res.type === 'basic') {
      const copy = res.clone();
      caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
    }
    return res;
  });
  event.respondWith(caches.match(req).then(function (hit) {
    if (hit) return hit;
    return netFetch.catch(function () {
      if (req.mode === 'navigate') return caches.match('./index.html');
      return Response.error();
    });
  }));
});

/* Web Push: РЎС“Р Р†Р ВµР Т‘Р С•Р СР В»Р ВµР Р…Р С‘РЎРЏ Р С—РЎР‚Р С‘РЎвЂ¦Р С•Р Т‘РЎРЏРЎвЂљ, Р Т‘Р В°Р В¶Р Вµ Р С”Р С•Р С–Р Т‘Р В° Р С—РЎР‚Р С‘Р В»Р С•Р В¶Р ВµР Р…Р С‘Р Вµ Р В·Р В°Р С”РЎР‚РЎвЂ№РЎвЂљР С• */
self.addEventListener('push', function (event) {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { title: 'Bloom Studio', body: event.data ? event.data.text() : '' }; }
  const body = data.body || '';
  const isCall = /ВХОДЯЩИЙ ЗВОНОК/i.test(String(data.title || '') + ' ' + String(body));
  const title = isCall ? 'Входящий звонок' : (data.title || 'Bloom Studio');
  const opts = {
    body: body,
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: isCall ? (data.tag || ('bloom-call-' + Date.now())) : (data.tag || ('bloom-' + Date.now())),
    renotify: true,
    data: { url: data.url || './', call: isCall }
  };
  if (isCall) { opts.requireInteraction = true; opts.vibrate = [500, 250, 500, 250, 700]; opts.actions = [{ action: 'accept', title: 'Принять' }, { action: 'decline', title: 'Отклонить' }]; }
  event.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  let target = (event.notification.data && event.notification.data.url) || './';
  const isCall = !!(event.notification.data && event.notification.data.call);
  if (isCall && event.action) target += (target.indexOf('?') >= 0 ? '&' : '?') + 'call_action=' + encodeURIComponent(event.action);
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

