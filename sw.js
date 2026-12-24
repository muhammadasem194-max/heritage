// Service worker: يخزّن ملفات الآب علشان يفتح بسرعة. البيانات نفسها دايمًا من الدرايف.
var CACHE = 'heritage-v38';
var FILES = ['./', 'index.html', 'i18n.js', 'icons.js', 'ui.js', 'boq.js', 'photos.js', 'labor.js', 'safety.js', 'posts.js', 'sheets.js', 'payroll.js', 'projrep.js', 'lh-top.jpg', 'lh-mark.jpg', 'coding.js', 'drive.js', 'config.js', 'attend-core.js', 'attend.js', 'sb.js', 'accounts.js', 'sector.js', 'push.js', 'chat.js', 'refresh.js', 'upload.js', 'xlsx.js', 'pdf.js', 'plan.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'hero1.jpg', 'logo.svg', 'logo-dark.svg', 'v36-core.js', 'v36-ui.js', 'v36-hr.js', 'v36-proj.js', 'v36-proc.js', 'v36-perm.js', 'v36-ext.js', 'v36-org.js'];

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
// ---------- إشعارات التليفون ----------
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data.json(); } catch (x) { }
  e.waitUntil(self.registration.showNotification(d.title || 'المرمم المصري', {
    body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'ar', tag: d.id || undefined, data: { view: d.view || '' }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var view = String((e.notification.data || {}).view || '').replace(/[^a-zA-Z0-9:\/_-]/g, '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    var c = cs.filter(function (x) { return x.url.indexOf(self.registration.scope) === 0; })[0];
    if (!c) return self.clients.openWindow('./' + (view ? '?go=' + encodeURIComponent(view) : ''));
    c.postMessage({ go: view });
    return c.focus();
  }));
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
