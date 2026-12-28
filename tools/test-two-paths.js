/**
 * node tools/test-two-paths.js [جزء]      الأجزاء: static punch gps nav login sw swtap swfull (من غير اسم: كلهم مع بعض)
 * المسار الخفيف للحضور (light.html) قصاد التطبيق الكامل، والـ service worker. Chrome مخفي وبيانات وهمية (chrome-lab.js).
 */
var assert = require('assert'), cp = require('child_process'), fs = require('fs'), path = require('path'), X = require('./chrome-lab.js');
var root = X.root, wait = X.wait, OLD = 'a8f322d', rd = function (f) { return fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n'); };
function ok(t) { console.log('✔ ' + t); }
var N0 = +/var VER = '(\d+)'/.exec(rd('sw.js'))[1];
/** نفس الملفات برقم نسخة تاني، وكل ملف جافاسكربت بيسجّل نسخته في VS علشان نكشف أي خلط. */
function at(n) {
  return X.files('', function (f, t) {
    if (f === 'sw.js') return t.replace("var VER = '" + N0 + "'", "var VER = '" + n + "'");
    if (/\.html$/.test(f)) return t.split('?v=' + N0).join('?v=' + n);
    return t + '\n;(window.VS=window.VS||[]).push(' + n + ');';
  });
}
var CHOICE = 'document.querySelector(".pick2 button")', READY = 'window.A&&A.me&&document.querySelector("#attBody input[type=file]")&&$("overlay").style.display!=="flex"', HOME = 'document.querySelector("#app .feature")&&$("overlay").style.display!=="flex"';
// صورة ثابتة من الزرار الأساسي
var PUNCH = '(function(i){var c=document.createElement("canvas");c.width=1600;c.height=1200;var x=c.getContext("2d");for(var k=0;k<400;k++){x.fillStyle="hsl("+k*37%360+",60%,50%)";x.fillRect(k*53%1600,k*31%1200,120,90)}return new Promise(function(r){c.toBlob(function(b){var d=new DataTransfer();d.items.add(new File([b],"a.jpg",{type:"image/jpeg"}));i.files=d.files;i.dispatchEvent(new Event("change"));r()},"image/jpeg",.9)})})(document.querySelector("#attBody input[type=file]"))';
function acts(L) { return L.posts.map(function (b) { return JSON.parse(b).action; }); }
async function withLab(o, fn) { var L = await X.lab(o); try { if (o.signed !== false) await L.pre(X.SIGNED); return await fn(L); } finally { await L.close(); } }
function clean(L) { assert.deepStrictEqual(L.errs, []); assert.deepStrictEqual(L.alerts, []); }

var T = {};
T.static = async function () {
  var ix = rd('index.html'), li = rd('light.html'), sw = rd('sw.js'), v;
  var css = li.split('<style>\n')[1].split('  /* ---------- شاشة الاختيار')[0].trim().split('\n'), have = {}; ix.split('\n').forEach(function (l) { have[l] = 1; });
  css.forEach(function (l) { assert.ok(have[l] || have['  ' + l], 'قاعدة شكل مش زي index.html: ' + l); }); ok('شكل المسار الخفيف: ' + css.length + ' سطر زي index.html بالحرف');
  v = (ix + li).match(/\?v=\d+/g); assert.ok(v.every(function (x) { return x === '?v=' + N0; })); ok('رقم النسخة واحد في كل مكان: ' + N0);
  var W = new Function('self', sw + ';return {L:LIGHT_FILES,A:APP_FILES}')({ addEventListener: function () { } }), used = ix.match(/src="[\w-]+\.js\?v=\d+/g).map(function (x) { return x.slice(5); });
  assert.deepStrictEqual(used.filter(function (f) { return W.L.concat(W.A).indexOf(f) < 0; }), []); W.L.concat(W.A).forEach(function (f) { assert.ok(fs.existsSync(path.join(root, f.split('?')[0])), f); });
  /var FILES = \[(.*?)\]/.exec(li)[1].match(/[\w-]+\.js\?v=\d+/g).forEach(function (f) { assert.ok(W.L.indexOf(f) >= 0, f); }); ok('كل ملفات الصفحتين في قوايم الـ service worker، وكلها موجودة');
  // نسخة واحدة من كل دالة بين الملفات المشتركة والتطبيق
  var seen = {}; ['base.js', 'attend-me.js', 'attend.js'].concat('index.html').forEach(function (f) { (rd(f).match(/^function [\w$]+/gm) || []).forEach(function (x) { assert.ok(!seen[x], x + ' في ' + f + ' و ' + seen[x]); seen[x] = f; }); });
  ['attPunch(', 'compressImage(', 'attGetPos('].forEach(function (x) { assert.ok(li.indexOf('function ' + x) < 0); }); ok('مفيش نسخة تانية من أي دالة حضور');
  // اللي اتنقل من attend.js و index.html اتنقل بالحرف
  var git = function (f) { return cp.execFileSync('git', ['show', OLD + ':' + f], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }).replace(/\r\n/g, '\n'); }, was = git('attend.js'), me = rd('attend-me.js');
  var a = me.indexOf('/**\n * المسار الخفيف (light.html) بيبدأ'), b = me.indexOf('function attPunch('); me = (me.slice(0, a) + me.slice(b)).replace('attPunchPos()', 'attGetPos()');
  assert.strictEqual(me, was.slice(0, was.indexOf('// ---------- النهارده (الإدارة)'))); ok('attend-me.js = أول attend.js القديم بالحرف، غير بداية المكان بدري');
  var oi = git('index.html'); rd('base.js').split('\n').slice(4).forEach(function (l) { assert.ok(oi.indexOf(l) >= 0, l); }); ok('base.js من index.html القديم بالحرف');
};

/** البصمة: اللي بيوصل للسيرفر لازم يبقى نفس البايتات في القديم والكامل والخفيف. */
T.punch = async function () {
  var run = function (set, url, open) {
    return withLab({ set: set }, async function (L) {
      await L.go(url); await L.until(url || set !== NEW ? HOME : CHOICE); await L.ev(open); await L.until(READY);
      var html = await L.ev('$("attBody").innerHTML'); await L.ev(PUNCH); await L.until('$("toast").textContent.indexOf("اتسجّل")>=0'); await L.until(READY); clean(L);
      return { html: html, after: await L.ev('$("attBody").innerHTML'), body: L.posts.filter(function (b) { return JSON.parse(b).action === 'punch'; }), acts: acts(L) };
    });
  }, NEW = X.files();
  var r = await Promise.all([run(X.files(OLD), '', 'go("att")'), run(NEW, '?app=1', 'go("att")'), run(NEW, '', 'openAttend()')]);
  assert.strictEqual(r[0].body.length, 1); assert.ok(JSON.parse(r[0].body[0]).selfie.length > 20000);
  assert.deepStrictEqual(r[1].body, r[0].body); assert.deepStrictEqual(r[2].body, r[0].body); ok('طلب البصمة نفس البايتات بالظبط: v48 = الكامل = الخفيف (' + r[0].body[0].length + ' حرف)');
  assert.strictEqual(r[1].html, r[0].html); assert.strictEqual(r[2].html, r[0].html); assert.strictEqual(r[2].after, r[0].after); ok('شاشة الحضور نفس الـ HTML بالظبط قبل البصمة وبعدها');
  assert.deepStrictEqual(r[2].acts.filter(function (x) { return x !== 'devStatus'; }), ['me', 'punch', 'me']); assert.strictEqual(r[2].acts.filter(function (x) { return x === 'devStatus'; }).length, 1); ok('الخفيف بيبعت: me و devStatus و punch و me بس');
};

T.gps = function () {
  return withLab({ set: X.files() }, async function (L) {
    await L.pre('window.G={w:0,cb:[]};navigator.geolocation.watchPosition=function(s,f){G.w++;G.cb.push({s:s,f:f});return G.w};navigator.geolocation.clearWatch=function(){};navigator.geolocation.getCurrentPosition=function(s,f){f({code:2})};G.fix=function(i,acc,old){G.cb[i].s({timestamp:Date.now()-(old||0),coords:{latitude:30,longitude:31,accuracy:acc}})};');
    await L.go(); await L.until(CHOICE); assert.strictEqual(await L.ev('G.w'), 0); await L.ev('openAttend()'); await L.until(READY); assert.strictEqual(await L.ev('G.w'), 1); ok('المكان بيبدأ أول ما شاشة الحضور تفتح، مش في شاشة الاختيار');
    var got = 'window.P=null;attPunchPos().then(function(p){P=p},function(e){P={e:e.why}});0;';
    await L.ev('G.fix(0,12)'); await wait(50); await L.ev(got); await wait(50); assert.strictEqual(await L.ev('P&&P.acc'), 12); assert.strictEqual(await L.ev('G.w'), 1); ok('قراية جديدة ودقيقة جاهزة: البصمة بتاخدها على طول');
    await L.ev(got); assert.strictEqual(await L.ev('G.w'), 2); await L.ev('G.fix(1,20)'); await wait(50); assert.strictEqual(await L.ev('P.acc'), 20); ok('القراية بتتاخد مرة واحدة، واللي بعدها جديدة');
    await L.ev('attPosEarly();G.fix(2,10)'); await wait(50); await L.ev('ATT_EARLY.pos.at-=61000;ATT_EARLY.pos.t-=61000;' + got); assert.strictEqual(await L.ev('G.w'), 4); await L.ev('G.fix(3,15)'); await wait(50); assert.strictEqual(await L.ev('P.acc'), 15); ok('أقدم من دقيقة: قراية جديدة');
    await L.ev('attPosEarly();G.fix(4,10,45000)'); await wait(50); assert.strictEqual(await L.ev('ATT_EARLY.pos'), null); await L.ev(got); await L.ev('G.fix(5,14)'); await wait(50); assert.strictEqual(await L.ev('P.acc'), 14); ok('مكان قديم محفوظ (45 ثانية): بيترفض زي العادي');
    await L.ev('attPosEarly();ATT_EARLY.end=true;ATT_EARLY.pos={acc:400,at:Date.now(),t:attTick()};' + got); await L.ev('G.fix(7,18)'); await wait(50); assert.strictEqual(await L.ev('P.acc'), 18); ok('دقة أسوأ من الحد: قراية جديدة');
    await L.ev('attPosEarly();G.cb[8].f({code:1})'); await wait(50); await L.ev(got + 'G.cb[9].f({code:1})'); await wait(50); assert.strictEqual(await L.ev('P.e'), 'nogps'); ok('الإذن مرفوض: نفس الرفض العادي');
    clean(L);
  });
};

T.nav = async function () {
  var S = X.files();
  await Promise.all([
    withLab({ set: S }, async function (L) {
      await L.go(); await L.until(CHOICE); assert.strictEqual(await L.ev('location.pathname+location.search'), '/heritage/'); assert.strictEqual(await L.ev('document.querySelectorAll("script[src]").length'), 0); assert.strictEqual(L.posts.length, 0);
      await L.until('!performance.getEntriesByType("resource").some(function(r){return /supabase|v36|hero|i18n|attend\\.js/.test(r.name)})'); ok('شاشة الاختيار: من غير أي ملف جافاسكربت ولا أي طلب بيانات');
      await wait(1500); L.hits.length = 0; await L.go(); await L.until(CHOICE); await L.ev('openAttend()'); await L.until(READY); assert.ok(!L.hits.some(function (h) { return /v36|hero|i18n|attend\.js|drive|index\.html\?/.test(h); })); assert.strictEqual(await L.ev('getComputedStyle($("fullBtn")).display!=="none"&&$("fullBtn").textContent'), 'الإدارة الفنية'); ok('الحضور ما بينزّلش ملفات باقي التطبيق، وزرار «الإدارة الفنية» فوق');
      await L.ev('document.querySelector("[onclick^=camOpen]").click()'); await L.until('CAM&&CAM.st==="live"'); await L.ev('camShot()'); await L.until('CAM.blob'); await L.ev('camUse()'); await L.until('$("toast").textContent.indexOf("اتسجّل")>=0'); ok('الكاميرا من جوه التطبيق شغالة وبتسجّل');
      await L.until(READY); await L.ev('$("fullBtn").click()'); await L.until(HOME); assert.strictEqual(await L.ev('location.search'), '?app=1'); await L.ev('location.reload()'); await wait(500); await L.until(HOME); ok('التطبيق الكامل بيفتح، والتحديث بيفضل فيه');
      await L.go(); await L.until(CHOICE); ok('فتح جديد: شاشة الاختيار تاني'); clean(L);
    }),
    withLab({ set: S }, async function (L) {
      await L.go('?go=leaves'); await L.until('window.S&&S.view==="leaves"'); assert.strictEqual(await L.ev('location.search'), '?app=1'); ok('إشعار (?go=) بيفتح شاشته في التطبيق الكامل');
      await L.go('light.html?go=posts'); await L.until('window.S&&S.view==="posts"'); await L.go('?x=1#od=abc'); await L.until('window.PROF'); assert.ok(await L.ev('/app=1/.test(location.search)')); ok('لينك فيه # بيروح للتطبيق الكامل');
      L.errs.length = L.alerts.length = 0; await L.go(); await L.until(CHOICE);
      L.me = Object.assign({}, X.ME, { role: 'admin', exempt: true }); L.profile = Object.assign({}, X.PROFILE, { departments: [{ id: 'hr', role: 'admin' }] }); await L.ev('openAttend()'); await L.until('window.V&&V.T&&(S.view==="hrday"||S.view==="x")', 15000); ok('مدير موارد بشرية مش بيبصم: كشف الحضور في التطبيق الكامل زي دلوقتي');
      L.me = X.ME; L.profile = Object.assign({}, X.PROFILE, { status: 'suspended' }); await L.go(); await L.until(CHOICE); await L.ev('openAttend()'); await L.until('document.querySelector(".acc-status")'); ok('حساب موقوف: حالة الحساب في التطبيق الكامل');
    }),
    withLab({ set: S }, async function (L) {
      await L.pre('localStorage.hc_lang="en"'); await L.go(); await L.until(CHOICE); assert.ok(/Choose where to go/.test(await L.ev('document.body.innerText'))); await L.ev('openAttend()'); await L.until(READY + '&&/Check in|Clock in|check-in/i.test($("attBody").innerText)');
      assert.strictEqual(await L.ev('$("fullBtn").textContent+"|"+document.documentElement.dir'), 'Technical Management|ltr'); assert.strictEqual(await L.ev('/[\\u0600-\\u06FF]/.test($("backBtn").innerText)'), false); clean(L); ok('الإنجليزي');
      await L.until('navigator.serviceWorker.controller&&caches.open("heritage-v' + N0 + '").then(function(c){return c.match("i18n.js?v=' + N0 + '")})'); ok('الإنجليزي: ملف الترجمة اتخزّن مع الحضور');
    }),
    withLab({ set: S, api: function (u, b, L) { if (L.bad && /script\.google/.test(u)) return [{ ok: false, code: L.bad, error: 'رفض تجربة' }, 20]; } }, async function (L) {
      L.bad = 'DEVICE'; await L.go(); await L.until(CHOICE); L.posts.length = 0; await L.ev('openAttend()'); await L.until('/جرّب تاني/.test($("app").innerText)'); assert.strictEqual(L.alerts.length, 1); L.bad = ''; await L.ev('[].filter.call(document.querySelectorAll("#app button"),function(b){return /جرّب/.test(b.textContent)})[0].click()'); await L.until(READY); ok('البيانات ما اتحمّلتش: رسالة وزرار جرّب تاني');
      L.bad = ''; await L.ev('devLockShow({state:"shared"})'); assert.ok(await L.ev('!!$("devLock")')); await L.ev('devLockOff();signOutNow()'); assert.ok(await L.ev('!localStorage.hc_sb&&document.body.classList.contains("gate")')); ok('قفل الجهاز وتسجيل الخروج منه');
    })
  ]);
};

T.login = function () {
  return withLab({ set: X.files(), signed: false, api: function (u) { if (/auth\/v1\/token/.test(u)) return [{ access_token: 'fake', refresh_token: 'fake', expires_in: 3600, user: { email: X.PROFILE.email } }, 20]; } }, async function (L) {
    await L.go(); await L.until('document.querySelector(".gate-in")'); assert.ok(!await L.ev(CHOICE + '?1:0')); await L.ev('$=function(i){return document.getElementById(i)};document.getElementById("acctBtn").click()'); await L.until('document.getElementById("lg_email")');
    await L.ev('$("lg_email").value="test@egyrestorer.com";$("lg_pw").value="x12345678";accLogin()'); await L.until(CHOICE + '&&$("menu").classList.contains("hide")'); await L.go(); await L.until(CHOICE); clean(L); ok('الدخول مرة واحدة، وبعده شاشة الاختيار، والفتح اللي بعده من غير دخول');
  });
};

T.sw = async function () {
  await Promise.all([
    withLab({ set: X.files(OLD) }, async function (L) { // جهاز عليه v48
      await L.go(); await L.until(HOME); await L.until('caches.keys().then(function(k){return k.join()==="heritage-v48"&&navigator.serviceWorker.controller})');
      L.set = at(148); await L.go(); await L.until(CHOICE); await L.until('caches.keys().then(function(k){return k.join()==="heritage-v148"})'); await wait(500); assert.ok(await L.ev(CHOICE + '&&V==="148"')); ok('من v48: أول فتح بيوري شاشة الاختيار، والكاش القديم اتمسح، ومفيش تحميل متكرر');
      await L.ev('openAttend()'); await L.until(READY); assert.strictEqual(await L.ev('VS.join()'), Array(7).fill(148).join()); clean(L);
      L.down = true; await L.go(); await L.until(CHOICE); await L.ev('openAttend()'); await L.until(READY); assert.strictEqual(await L.ev('VS.join()'), Array(7).fill(148).join()); ok('سيرفر الملفات واقف: شاشة الاختيار والحضور بيفتحوا من الموبايل');
      await L.ev('openFull()'); await L.until(CHOICE); assert.ok(/محتاجة نت/.test(L.alerts.join())); ok('الإدارة الفنية من غير نت ولسه ما اتفتحتش قبل كده: رسالة ورجوع لشاشة الاختيار');
    }),
    withLab({ set: at(148) }, async function (L) {
      await L.go(); await L.until(CHOICE); await L.until('caches.has("heritage-v148").then(function(x){return x&&navigator.serviceWorker.controller})'); assert.ok(!await L.ev('caches.has("heritage-app-v148")')); assert.ok(!L.hits.some(function (h) { return /v36|hero/.test(h); })); ok('أول تثبيت: ملفات الحضور بس');
      L.set = at(149); await L.go(); await L.until(CHOICE + '&&V==="149"'); await wait(400); assert.strictEqual(await L.ev('V'), '149'); ok('نسخة جديدة وإحنا في شاشة الاختيار: بتتبدّل لوحدها');
      await L.ev('openAttend()'); await L.until(READY); L.set = at(150); await L.ev('navigator.serviceWorker.getRegistration().then(function(r){return r.update()})'); await L.until('navigator.serviceWorker.getRegistration().then(function(r){return r.waiting})'); await wait(500);
      assert.strictEqual(await L.ev('V+VS.join()+S.view'), '149' + Array(7).fill(149).join() + 'att'); await L.ev(PUNCH); await L.until('$("toast").textContent.indexOf("اتسجّل")>=0'); ok('نسخة جديدة والحضور مفتوح: بتستنى، والبصمة بتكمّل');
      // Chrome ساعات بيسيب الـ worker القديم لحد الفتح اللي بعده. الصفحة ساعتها كلها قديمة، مش مخلوطة
      await L.go(); await L.until(CHOICE + '&&V==="150"', 3000).catch(function () { return L.go(); }); await L.until(CHOICE + '&&V==="150"'); await L.ev('openAttend()'); await L.until(READY); assert.strictEqual(await L.ev('VS.join()'), Array(7).fill(150).join()); clean(L); ok('النسخة الجديدة كلها في الفتح اللي بعده (أو اللي بعديه)');
    })
  ]);
};
/** نسخة جديدة بتنزل، والموظف داس على الحضور في أي لحظة: الشاشة لازم تفتح، وكل ملفاتها من نسخة واحدة. */
T.swtap = async function () {
  var one = function (ms) {
    return withLab({ set: at(150) }, async function (L) {
      await L.go(); await L.until(CHOICE); await L.until('caches.has("heritage-v150").then(function(x){return x&&navigator.serviceWorker.controller})'); L.set = at(151); await L.go(); await L.until(CHOICE); await wait(ms);
      await L.ev('openAttend()').catch(function () { }); await L.until(READY); // دوسة واحدة بس
      var k, a = await L.ev('VS.join()'); assert.ok(/^(\d+)(,\1){6}$/.test(a), a); await wait(1500);
      var b = ''; // الجديدة بتيجي في الفتح اللي بعده، أو اللي بعديه لو لسه بتنزل. وفي كل مرة نسخة واحدة
      for (k = 0; k < 3 && b.slice(0, 3) !== '151'; k++) { await L.go(); await L.until(CHOICE); await wait(300); await L.ev('openAttend()'); await L.until(READY); b = await L.ev('VS.join()'); assert.ok(/^(\d+)(,\1){6}$/.test(b), b); await wait(1500); }
      assert.strictEqual(b.slice(0, 3), '151'); clean(L); return a.slice(0, 3);
    });
  }, l = [300, 1000, 1500, 2000, 2500, 3500], r = (await Promise.all(l.slice(0, 3).map(one))).concat(await Promise.all(l.slice(3).map(one)));
  ok('الدوس وقت التبديل (بعد ' + l.join('، ') + ' مللي ثانية → نسخة ' + r.join('، ') + '): الحضور فتح، ومفيش خلط، وبعدها بالجديدة');
};
T.swfull = function () {
  return withLab({ set: at(148) }, async function (L) {
    var same = async function (n) { var r = await L.ev('VS.join()'); assert.ok(r.split(',').length > 30 && r.split(',').every(function (x) { return x === String(n); }), r); };
    await L.go('?app=1'); await L.until(HOME); await same(148); await L.until('caches.open("heritage-app-v148").then(function(c){return c.match("v36-org.js?v=148")})'); ok('ملفات الإدارة الفنية بتتخزّن لما تتفتح');
    L.hits.length = 0; await L.go('?app=1'); await L.until(HOME); await same(148); await wait(800); assert.ok(L.hits.filter(function (h) { return /\.js\?/.test(h); }).length === 0, L.hits.join()); ok('الفتح التاني: طلبات السيرفر ' + L.hits.length + ' (' + L.hits.join('، ') + ')');
    L.down = true; await L.go('?app=1'); await L.until(HOME); await same(148); L.down = false; ok('الإدارة الفنية من غير سيرفر الملفات: الطقم المتخزّن كله');
    L.set = at(149); await L.go('?app=1'); await L.until(HOME); await same(149); ok('نسخة جديدة: الإدارة الفنية بتفتح بيها من أول مرة، من غير خلط');
    await L.until('caches.keys().then(function(k){return k.sort().join()==="heritage-app-v149,heritage-v149"})'); await L.until('caches.open("heritage-app-v149").then(function(c){return c.match("v36-org.js?v=149")})'); ok('والكاش كله اتبدّل');
    // السيرفر بقى على نسخة أحدث والـ worker لسه قديم: ما يخزّنش ملفات غلط
    await L.ev('caches.delete("heritage-app-v149")'); L.set = at(150); await L.ev('navigator.serviceWorker.controller.postMessage({fill:"app"})'); await wait(1500); assert.ok(!await L.ev('caches.open("heritage-app-v149").then(function(c){return c.match("index.html")}).then(Boolean)')); ok('نسختين وقت التخزين: ما بيخزّنش حاجة');
    // رجوع لنسخة الـ worker القديم (rollback برقم جديد)
    var o = X.files(OLD, function (f, t) { return f === 'sw.js' ? t.replace("'heritage-v48'", "'heritage-v151'") : t; }); L.set = Object.assign({}, X.files(), o); L.set['light.html'] = X.files('', function (f, t) { return f === 'light.html' ? '<meta charset="utf-8"><script>location.replace("./")</script>' : t; })['light.html'];
    await L.go('?app=1'); await L.until('window.V&&V.T'); await L.until('caches.keys().then(function(k){return k.join()==="heritage-v151"})', 15000); await L.go(); await L.until(HOME); ok('رجوع لـ v48 (rollback): الجهاز بيرجع للتطبيق القديم'); clean(L);
  });
};

(async function () {
  var one = process.argv[2];
  if (one) return T[one]();
  var bad = 0; // كل جزء في عملية لوحده، ومع بعض
  await Promise.all(Object.keys(T).map(function (k) { return new Promise(function (r) { cp.execFile(process.execPath, [__filename, k], { maxBuffer: 1e8 }, function (e, o, er) { console.log('== ' + k + '\n' + o.trim() + (e ? '\n✘ ' + (er || e.message) : '')); if (e) bad++; r(); }); }); }));
  console.log(bad ? '✘ ' + bad + ' أجزاء فشلت' : 'OK'); process.exitCode = bad ? 1 : 0;
})().catch(function (e) { console.error(e); process.exitCode = 1; });
