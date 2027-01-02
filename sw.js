// Service worker: بيخلي التطبيق يفتح من الموبايل على طول. البيانات نفسها دايمًا من السيرفر.
// كل نسخة ليها طقمين ملفات، وكل طقم بيتخزّن كله أو ما يتخزّنش:
//   LIGHT: شاشة الاختيار والحضور. بينزل مع تثبيت النسخة، وبيفتح من الكاش على طول.
//   APP: باقي التطبيق. بينزل لما «الإدارة الفنية» تتفتح، مش قبل كده.
// النسخة الجديدة بتنزل في الخلفية وبتستنى. بتستلم لما الصفحة تقول (شاشة الاختيار، أو التطبيق الكامل بعد ما يحمّل) أو لما التطبيق يتقفل، فمفيش بصمة بتتقطع ولا ملفات نسختين بتتخلط.
// أي تعديل في أي ملف لازم معاه رقم نسخة جديد: ‎node tools/set-version.js <رقم>
var VER = '70', LIGHT = 'heritage-v' + VER, APP = 'heritage-app-v' + VER, NET_WAIT = 4000;
// ملفات النسخة دي اللي الصفحة نزّلتها قبل ما طقم التطبيق يكمل: بتتحفظ هنا (بعد فحص البصمة)، والطقم بياخدها من هنا بدل ما يطلبها من النت تاني
var PART = APP + '-part';
var LIGHT_JS = ['base.js', 'icons.js', 'config.js', 'attend-core.js', 'attend-me.js', 'sb.js', 'accounts.js', 'refresh.js', 'push.js', 'sector.js', 'attend-leaves.js', 'attend-adv.js', 'xlsx.js', 'photos.js'];
var LIGHT_FILES = ['light.html', 'logo.svg'].concat(LIGHT_JS.map(ver));
var APP_JS = ['i18n.js', 'coding.js', 'drive.js', 'attend.js', 'chat.js', 'upload.js', 'pdf.js', 'plan.js', 'boq.js', 'labor.js', 'safety.js', 'posts.js', 'sheets.js', 'payroll.js', 'projrep.js', 'ui.js', 'v36-core.js', 'v36-ui.js', 'v36-hr.js', 'v36-proj.js', 'v36-proc.js', 'v36-perm.js', 'v36-ext.js', 'v36-org.js', 'tenders.js', 'tenders-xl.js', 'tenders-boq.js', 'tenders-out.js', 'tenders-snap.js', 'tenders-ins.js', 'tenders-code.js', 'tenders-scn.js', 'tenders-dmg.js', 'tenders-award.js'];
var APP_FILES = ['index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'hero1.jpg', 'lh-top.jpg', 'lh-mark.jpg', 'logo-dark.svg'].concat(APP_JS.map(ver));
function ver(f) { return f + '?v=' + VER; }

// بصمة كل ملف في النسخة دي (tools/set-version.js بيكتبها). ملف من نسخة تانية ما بيتخزّنش، حتى لو السيرفر بعته بالغلط
var HASH = {"light.html":"14f3d991fec6f496","logo.svg":"cb65ff4dbf292519","base.js":"4960499434130fb8","icons.js":"bffa8c55e5fe02a0","config.js":"d6116450e2e113fc","attend-core.js":"dac9be632e30306c","attend-me.js":"7260b81fd45d3c74","sb.js":"fb5db2d9b829b68f","accounts.js":"3a787be0c44d9ccb","refresh.js":"320e99ee82df6350","push.js":"6e3bff193b74132a","sector.js":"a6b9f4c8af7fae4c","attend-leaves.js":"531c5cb3b996420d","attend-adv.js":"8dc37b3f968d8b36","xlsx.js":"16c6c455a825b811","photos.js":"29b1d4748b77ce52","index.html":"bd235aaddf0fcce4","manifest.webmanifest":"b9c6845fcb209331","icon-180.png":"1ea96db73a0d54c8","icon-192.png":"61b825dffff179a5","icon-512.png":"3f17f70f58c7097e","hero1.jpg":"860308898b0fbca9","lh-top.jpg":"c4e3335b27d98e71","lh-mark.jpg":"0ff3e25a97ade757","logo-dark.svg":"ed2b66051d12fd6b","i18n.js":"0067d5e6ea183f48","coding.js":"9683db2fe3b21e04","drive.js":"0af11235ad1fbb3e","attend.js":"b80751eb42442e96","chat.js":"487b80eda92f7486","upload.js":"276f6b8ef8ad42e2","pdf.js":"b88dde14ef831a64","plan.js":"63060c0d640c55ca","boq.js":"734fba1f6eb00153","labor.js":"982b0c4af837d2ba","safety.js":"27d38a756ef7fd85","posts.js":"423baa450650bf6a","sheets.js":"afb9cb8122f879dd","payroll.js":"0a701fbc8f474fa9","projrep.js":"1fe16bd0739e4dc3","ui.js":"a1e65721ea66e357","v36-core.js":"5dcf46b49c2edc14","v36-ui.js":"22841c0594598af4","v36-hr.js":"5e187eec91629ab1","v36-proj.js":"5149e408f8150367","v36-proc.js":"2bd14e3b142f3f44","v36-perm.js":"e7de06e33370a974","v36-ext.js":"5e37b5e3616d97e3","v36-org.js":"d7c5d0f0e309e55e","tenders.js":"65f3fbc62762e49b","tenders-xl.js":"9b1ae60efc288169","tenders-boq.js":"78001bbeb82b1553","tenders-out.js":"40839a76af67b0e9","tenders-snap.js":"7995e71280966a71","tenders-ins.js":"0bbbfcb866cf384a","tenders-code.js":"68a25963dc75832c","tenders-scn.js":"204ba632ef807862","tenders-dmg.js":"38555b66e191c84c","tenders-award.js":"cecc0c44fc692272"};
function plain(f) { return f.split('?')[0]; }
function pause(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
/** أول 16 حرف من SHA-256. ملفات النص من غير CR، علشان الرقم يطلع واحد على ويندوز وعلى السيرفر. */
function sum(f, buf) {
  var b = /\.(html|js|svg|webmanifest)$/.test(plain(f)) ? new Uint8Array(buf).filter(function (x) { return x !== 13; }) : buf;
  return crypto.subtle.digest('SHA-256', b).then(function (h) { return [].map.call(new Uint8Array(h).slice(0, 8), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
}
/** الرد كله (مش أوله بس)، علشان اللي اتقطع في النص يتحسب فشل. */
function whole(r) { return r.arrayBuffer().then(function (b) { return { b: b, type: r.headers.get('Content-Type') || '' }; }); }
function reply(x) { return new Response(x.b, { headers: { 'Content-Type': x.type } }); }
/** بيجيب ملف من السيرفر، ولو فشل بيجرّب مرتين كمان. good: فحص اختياري للملف. */
function load(url, good, n) {
  n = n || 0; // no-cache = يسأل السيرفر، واللي ما اتغيّرش ما بينزلش تاني. المحاولة التانية من غير كاش المتصفح خالص
  return fetch(url, { cache: n ? 'reload' : 'no-cache', credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return whole(r); })
    .then(function (x) { return good ? good(x).then(function (ok) { if (!ok) throw new Error(url + ' من نسخة تانية'); return x; }) : x; })
    .catch(function (e) { if (n >= 2 || navigator.onLine === false) throw e; return pause(n ? 1500 : 500).then(function () { return load(url, good, n + 1); }); });
}
/** كاشات النسخ الأقدم بس. نسخة أحدث بتتجهّز دلوقتي ما نلمسهاش. */
function olds() { return caches.keys().then(function (l) { return l.filter(function (k) { var m = /^heritage-(?:app-)?v(\d+)$/.exec(k); return m && +m[1] < +VER; }); }); }
/** ملف للطقم: لو ما اتغيّرش من نسخة قديمة على الموبايل بناخده منها، وإلا من السيرفر. وفي الحالتين لازم بصمته تطابق. */
function piece(f, old) {
  var good = function (x) { return sum(f, x.b).then(function (h) { return h === HASH[plain(f)]; }); };
  var mine = caches.match(f, { cacheName: PART }).then(function (r) { return r && whole(r).then(function (y) { return good(y).then(function (ok) { return ok ? y : null; }); }); });
  return old.reduce(function (p, k) {
    return p.then(function (x) {
      return x || caches.match(plain(f), { cacheName: k, ignoreSearch: true }).then(function (r) { return r && whole(r).then(function (y) { return good(y).then(function (ok) { return ok ? y : null; }); }); });
    });
  }, mine.catch(function () { return null; })).then(function (x) { return x || load(f, good); });
}
/** ملف من النسخة دي نزل للصفحة: بيتحفظ في PART لو بصمته مظبوطة. */
function keep(f, x) {
  if (!HASH[plain(f)]) return;
  sum(f, x.b).then(function (h) { if (h === HASH[plain(f)]) return caches.open(PART).then(function (c) { return c.put(f, reply(x)); }); }).catch(function () { });
}
/** الطقم كله أو ولا حاجة. slow: ملف ورا ملف، علشان ما يزاحمش الحضور على النت الضعيف. */
function fill(name, files, slow) {
  return olds().then(function (old) {
    if (!slow) return Promise.all(files.map(function (f) { return piece(f, old); }));
    return files.reduce(function (p, f) { return p.then(function (l) { return piece(f, old).then(function (x) { l.push(x); return l; }); }); }, Promise.resolve([]));
  }).then(function (l) {
    return caches.open(name).then(function (c) { return Promise.all(l.map(function (x, i) { return c.put(files[i], reply(x)); })); });
  });
}
function hit(name, key) { return caches.match(key, { cacheName: name }); } // من غير ما يعمل كاش فاضي
/** الطقم كامل؟ لو التخزين اتقطع في النص (مساحة مثلًا) بيتعاد. */
function full(name, files) { return Promise.all(files.map(function (f) { return hit(name, f); })).then(function (l) { return l.every(Boolean); }); }
var filling = {}; // لكل طقم لوحده
/** بيرجّع true لو الطقم بقى كامل. */
function fillOnce(name, files, slow) {
  if (!filling[name]) filling[name] = full(name, files).then(function (ok) { return ok || fill(name, files, slow).then(function () { return true; }); }).catch(function () { return false; }).then(function (ok) { delete filling[name]; return ok; });
  return filling[name];
}
/** طقم التطبيق الكامل، وبعد ما يكمل النسخ القديمة بتتمسح. */
function fillApp(slow) {
  return fillOnce(APP, APP_FILES, slow).then(function (ok) { return ok && olds().then(function (l) { return Promise.all(l.map(function (k) { return caches.delete(k); }).concat(caches.delete(PART))); }); });
}

self.addEventListener('install', function (e) { e.waitUntil(fill(LIGHT, LIGHT_FILES)); });
self.addEventListener('activate', function (e) {
  // الصفحة بتعرف بالنسخة الجديدة الأول (لو لسه بتحمّل بتبدأ من جديد)، وبعدها القديم بيتمسح.
  // نسخة قديمة فيها التطبيق الكامل بتستنى لحد ما الطقم الجديد يكمل في الخلفية (fill: 'old')، علشان ما يتحمّلش كله من جديد
  e.waitUntil(self.clients.claim().then(function () { return self.clients.matchAll({ type: 'window' }); }).then(function (cs) {
    cs.forEach(function (c) { c.postMessage({ ver: VER }); });
    return olds();
  }).then(function (l) {
    return Promise.all(l.map(function (k) { return hit(k, 'index.html').then(function (app) { return app || caches.delete(k); }); }));
  }).then(function () { // ملفات نص طقم من نسخ قديمة
    return caches.keys().then(function (l) { return Promise.all(l.filter(function (k) { return /-part$/.test(k) && k !== PART; }).map(function (k) { return caches.delete(k); })); });
  }));
});
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.skip) self.skipWaiting();
  if (d.ask && e.source) e.source.postMessage({ ver: VER });
  if (d.fill === 'app') e.waitUntil(fillApp());
  if (d.fill === 'pre') e.waitUntil(fillApp(true)); // حساب ليه «الإدارة الفنية»: الطقم بينزل في الخلفية ملف ورا ملف، علشان التطبيق الكامل يفتح من الموبايل
  if (d.fill === 'old') e.waitUntil(olds().then(function (l) { return l.length ? fillApp(true) : null; })); // كان عنده التطبيق الكامل من نسخة قديمة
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
  var url = view === 'att' ? './light.html?lt=att' : './' + (view ? '?go=' + encodeURIComponent(view) : ''); // تذكير البصمة: شاشة الحضور الخفيفة على طول، مش التطبيق الكامل
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    var c = cs.filter(function (x) { return x.url.indexOf(self.registration.scope) === 0; })[0];
    if (!c) return self.clients.openWindow(url);
    c.postMessage({ go: view });
    return c.focus();
  }));
});

// ---------- فتح الملفات ----------
function net(req) { return fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }); }
function lightPage(req) { return hit(LIGHT, 'light.html').then(function (r) { return r || net(req); }); }
/** التطبيق الكامل: من النت الأول. لو النت ما ردّش (أو اتأخر 4 ثواني) والطقم كله متخزّن بنفتح منه. ولو مش متخزّن: شاشة الاختيار بتقول إنه محتاج نت. */
function appPage(req) {
  var online = net(req).then(function (r) { if (!r.ok) throw new Error('index ' + r.status); return r; }); // صفحة عطل من السيرفر زي ما النت واقع
  online.catch(function () { });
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
  var key = f + url.search, js = /\.js$/.test(f) && /^\?v=\d+$/.test(url.search);
  // ملفات النسخة دي من الكاش على طول. نسخة تانية (index أحدث من الـ worker) من النت، وعمرها ما بتاخد ملف نسخة تانية
  if (LIGHT_FILES.indexOf(key) >= 0 || url.search === '?v=' + VER) return e.respondWith(hit(LIGHT, key).then(function (r) { return r || hit(APP, key); }).then(function (r) { return r || hit(PART, key); }).then(function (r) { return r || (js ? load(e.request.url).then(function (x) { if (url.search === '?v=' + VER) keep(key, x); return reply(x); }) : net(e.request)); }));
  // شاشة الحضور أقدم من الـ worker (النسخة اتبدّلت وهي بتحمّل): السيرفر هيدّيها ملف أحدث منها، فبنقول لها (STALE)، وهي بتبدأ من جديد بالنسخة الجديدة كلها، مرة واحدة بس.
  // التطبيق الكامل (app=) بره القاعدة دي: صفحته من النت، ولو رجعنا لنسخة قديمة لازم ملفاتها تيجي عادي
  var v = /^\?v=(\d+)$/.exec(url.search);
  if (v && +v[1] < +VER && LIGHT_JS.concat('i18n.js').indexOf(f) >= 0) {
    return e.respondWith(Promise.resolve(e.clientId && self.clients.get(e.clientId)).then(function (c) {
      if (!c || /[?&](app|go)=/.test(new URL(c.url).search)) return load(e.request.url).then(reply);
      return new Response('window.STALE = "' + VER + '";', { headers: { 'Content-Type': 'text/javascript' } });
    }));
  }
  if (js) return e.respondWith(load(e.request.url).then(reply)); // نسخة تانية من التطبيق الكامل
  // الصور والأيقونات: من النت، ولو مفيش من الكاش
  e.respondWith(net(e.request).catch(function () { return hit(APP, key).then(function (r) { return r || Response.error(); }); }));
});
