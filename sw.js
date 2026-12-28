// Service worker: بيخلي التطبيق يفتح من الموبايل على طول. البيانات نفسها دايمًا من السيرفر.
// كل نسخة ليها طقمين ملفات، وكل طقم بيتخزّن كله أو ما يتخزّنش:
//   LIGHT: شاشة الاختيار والحضور. بينزل مع تثبيت النسخة، وبيفتح من الكاش على طول.
//   APP: باقي التطبيق. بينزل لما «الإدارة الفنية» تتفتح، مش قبل كده.
// النسخة الجديدة بتنزل في الخلفية وبتستنى. بتستلم لما الصفحة تقول (شاشة الاختيار، أو التطبيق الكامل بعد ما يحمّل) أو لما التطبيق يتقفل، فمفيش بصمة بتتقطع ولا ملفات نسختين بتتخلط.
// أي تعديل في أي ملف لازم معاه رقم نسخة جديد: ‎node tools/set-version.js <رقم>
var VER = '49', LIGHT = 'heritage-v' + VER, APP = 'heritage-app-v' + VER, NET_WAIT = 4000;
var LIGHT_JS = ['base.js', 'icons.js', 'config.js', 'attend-core.js', 'attend-me.js', 'sb.js', 'accounts.js'];
var LIGHT_FILES = ['light.html', 'logo.svg'].concat(LIGHT_JS.map(ver));
var APP_JS = ['i18n.js', 'coding.js', 'drive.js', 'attend.js', 'sector.js', 'push.js', 'chat.js', 'refresh.js', 'upload.js', 'xlsx.js', 'pdf.js', 'plan.js', 'boq.js', 'photos.js', 'labor.js', 'safety.js', 'posts.js', 'sheets.js', 'payroll.js', 'projrep.js', 'ui.js', 'v36-core.js', 'v36-ui.js', 'v36-hr.js', 'v36-proj.js', 'v36-proc.js', 'v36-perm.js', 'v36-ext.js', 'v36-org.js'];
var APP_FILES = ['index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'hero1.jpg', 'lh-top.jpg', 'lh-mark.jpg', 'logo-dark.svg'].concat(APP_JS.map(ver));
function ver(f) { return f + '?v=' + VER; }

/** بيجيب الملفات كلها، وبيتأكد إن السيرفر لسه على نفس النسخة، وبعدها بس بيخزّن. no-cache = يسأل السيرفر، واللي ما اتغيّرش ما بينزلش تاني. */
function fill(name, files) {
  return Promise.all(files.map(function (f) {
    return fetch(f, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(f + ' ' + r.status); return r; });
  })).then(function (rs) {
    return fetch('sw.js', { cache: 'no-cache' }).then(function (r) { return r.text(); }).then(function (t) {
      if (t.indexOf("var VER = '" + VER + "'") < 0) throw new Error('version changed');
      return caches.open(name);
    }).then(function (c) { return Promise.all(rs.map(function (r, i) { return c.put(files[i], r); })); });
  });
}
/** الطقم كامل؟ لو التخزين اتقطع في النص (مساحة مثلًا) بيتعاد. */
function full(name, files) {
  return caches.open(name).then(function (c) { return Promise.all(files.map(function (f) { return c.match(f); })); }).then(function (l) { return l.every(Boolean); });
}
var filling = null;
function fillOnce(name, files) {
  if (!filling) filling = full(name, files).then(function (ok) { return ok ? null : fill(name, files); }).catch(function () { }).then(function () { filling = null; });
  return filling;
}

self.addEventListener('install', function (e) { e.waitUntil(fill(LIGHT, LIGHT_FILES)); });
self.addEventListener('activate', function (e) {
  // الصفحة بتعرف بالنسخة الجديدة الأول (لو لسه بتحمّل بتبدأ من جديد)، وبعدها القديم بيتمسح
  e.waitUntil(self.clients.claim().then(function () { return self.clients.matchAll({ type: 'window' }); }).then(function (cs) {
    cs.forEach(function (c) { c.postMessage({ ver: VER }); });
    return caches.keys();
  }).then(function (keys) {
    return Promise.all(keys.filter(function (k) { return /^heritage-/.test(k) && k !== LIGHT && k !== APP; }).map(function (k) { return caches.delete(k); }));
  }));
});
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.skip) self.skipWaiting();
  if (d.ask && e.source) e.source.postMessage({ ver: VER });
  if (d.fill === 'app') e.waitUntil(fillOnce(APP, APP_FILES));
  if (d.fill === 'en') e.waitUntil(fillOnce(LIGHT, [ver('i18n.js')])); // اللي مختار الإنجليزي: ملف الترجمة مع الحضور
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

// ---------- فتح الملفات ----------
function hit(name, key) { return caches.match(key, { cacheName: name }); } // من غير ما يعمل كاش فاضي لنسخة اتمسحت
function net(req) { return fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }); }
function lightPage(req) { return hit(LIGHT, 'light.html').then(function (r) { return r || net(req); }); }
/** التطبيق الكامل: من النت الأول. لو النت ما ردّش (أو اتأخر 4 ثواني) والطقم كله متخزّن بنفتح منه. ولو مش متخزّن: شاشة الاختيار بتقول إنه محتاج نت. */
function appPage(req) {
  var online = net(req);
  return full(APP, APP_FILES).then(function (ok) {
    if (!ok) return online.catch(function () { return hit(LIGHT, 'light.html').then(function (r) { return r || Response.error(); }); });
    var saved = function () { return hit(APP, 'index.html'); };
    return Promise.race([online.catch(saved), new Promise(function (r) { setTimeout(r, NET_WAIT); }).then(saved)]);
  });
}
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url), scope = new URL(self.registration.scope).pathname;
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.indexOf(scope) !== 0) return;
  var f = url.pathname.slice(scope.length);
  if (e.request.mode === 'navigate' && (f === '' || f === 'index.html' || f === 'light.html')) {
    return e.respondWith(f !== 'light.html' && /[?&](app|go)=/.test(url.search) ? appPage(e.request) : lightPage(e.request));
  }
  var key = f + url.search;
  // ملفات النسخة دي من الكاش على طول. نسخة تانية (index أحدث من الـ worker) من النت، وعمرها ما بتاخد ملف نسخة تانية
  if (LIGHT_FILES.indexOf(key) >= 0 || url.search === '?v=' + VER) return e.respondWith(hit(LIGHT, key).then(function (r) { return r || hit(APP, key); }).then(function (r) { return r || net(e.request); }));
  // شاشة الحضور أقدم من الـ worker (النسخة اتبدّلت وهي بتحمّل): السيرفر هيدّيها ملف أحدث منها، فبتبدأ من جديد بالنسخة الجديدة كلها.
  // التطبيق الكامل (app=) بره القاعدة دي: صفحته من النت، ولو رجعنا لنسخة قديمة لازم ملفاتها تيجي عادي
  var v = /^\?v=(\d+)$/.exec(url.search);
  if (v && +v[1] < +VER && LIGHT_JS.concat('i18n.js').indexOf(f) >= 0) {
    return e.respondWith(Promise.resolve(e.clientId && self.clients.get(e.clientId)).then(function (c) {
      if (!c || /[?&](app|go)=/.test(new URL(c.url).search)) return net(e.request);
      return new Response('window.STALE = 1; location.reload();', { headers: { 'Content-Type': 'text/javascript' } });
    }));
  }
  // الصور والأيقونات: من النت، ولو مفيش من الكاش
  e.respondWith(net(e.request).catch(function () { return hit(APP, key).then(function (r) { return r || Response.error(); }); }));
});
