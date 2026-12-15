// Service worker: يخزّن ملفات الآب علشان يفتح بسرعة. البيانات نفسها دايمًا من الدرايف.
var CACHE = 'heritage-v17';
var FILES = ['./', 'index.html', 'i18n.js', 'coding.js', 'drive.js', 'config.js', 'attend-core.js', 'attend.js', 'sb.js', 'accounts.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'hero.jpg', 'logo.svg', 'logo-dark.svg'];

self.addEventListener('install', function (e) {
  // cache:'reload' = هات من السيرفر مش من كاش المتصفح، علشان كل الملفات تبقى من نفس النسخة
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// ملفات الآب: من النت الأول (علشان التحديثات توصل)، ولو مفيش نت من الكاش
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // no-cache: نسأل السيرفر كل مرة (GitHub Pages بيخلي المتصفح يحتفظ بالملفات 10 دقايق، فكان index الجديد يتحمّل مع drive القديم)
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) {
    var copy = r.clone();
    caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
