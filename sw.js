/* Shenling Yue · PWA 网络优先壳（在线正式版）：静态资源走网络优先并缓存回退，/api 永不缓存 */
const SY_SW_VERSION = 'sy-shell-v1.2.0';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== SY_SW_VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (!req || req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/api/') >= 0) return;
  event.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(SY_SW_VERSION).then(function (c) { c.put(req, copy); }).catch(function () {});
    }
    return res;
  }).catch(function () {
    return caches.match(req).then(function (hit) { return hit || new Response('离线且无缓存；请联网后重试。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); });
  }));
});
