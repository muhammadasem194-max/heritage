/**
 * node tools/test-two-paths.js [جزء]      الأجزاء: static punch gps clock saved nav login out photos extras leaves sw swtap swfull swbad weak keep (من غير اسم: كلهم مع بعض)
 * المسار الخفيف للحضور (light.html) قصاد التطبيق الكامل، والـ service worker. Chrome مخفي وبيانات وهمية (chrome-lab.js).
 */
var assert = require('assert'), cp = require('child_process'), fs = require('fs'), path = require('path'), X = require('./chrome-lab.js');
var root = X.root, wait = X.wait, OLD = 'a8f322d', rd = function (f) { return fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n'); };
function ok(t) { console.log('✔ ' + t); }
var LJS = 8; // ملفات الحضور اللي بتشتغل مع الفتح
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
  cp.execFileSync(process.execPath, [path.join(__dirname, 'set-version.js'), 'check']); ok('بصمات الملفات في sw.js مطابقة');
  // نسخة واحدة من كل دالة بين الملفات المشتركة والتطبيق
  var seen = {}; ['base.js', 'attend-me.js', 'attend-leaves.js', 'attend.js'].concat('index.html').forEach(function (f) { (rd(f).match(/^function [\w$]+/gm) || []).forEach(function (x) { assert.ok(!seen[x], x + ' في ' + f + ' و ' + seen[x]); seen[x] = f; }); });
  ['attPunch(', 'compressImage(', 'attGetPos('].forEach(function (x) { assert.ok(li.indexOf('function ' + x) < 0); }); ok('مفيش نسخة تانية من أي دالة حضور');
  // أي دالة بره القايمة دي لازم تفضل زي آخر نسخة نزلت (v49) بالحرف، علشان مفيش حاجة تتغيّر من غير قصد. دوال attend.js و renderAtt و renderLeaves و lvRequests: صلاحيات أجزاء الموارد البشرية (phase30)
  var git = function (f, v) { return cp.execFileSync('git', ['show', (v || OLD) + ':' + f], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }).replace(/\r\n/g, '\n'); };
  var parts = function (x) { var o = {}; x.split(/\n(?=(?:function|var) )/).forEach(function (p) { o[/^(?:function|var) ([\w$]+)/.test(p) ? RegExp.$1 : '^'] = p.split('\n/**')[0].split('\n//')[0].trim(); }); return o; };
  [['attend-me.js', ['ATT', 'attLoadMe', 'attMe', 'attOnce', 'attPunch', 'camClose', 'renderAtt']], ['attend-leaves.js', ['lvFormHtml', 'lvHalfHtml', 'lvHalfOpts', 'lvCount', 'lvDays', 'lvType', 'lvSubmit', 'lvMine', 'lvReqList', 'lvRequests', 'renderLeaves']], ['attend.js', ['attDayRow', 'attVoid', 'attFixes', 'attSites', 'attEmps', 'attLastCard', 'attPnl', 'attDevCard', 'attDevReqs', 'attEmpList', 'attSaveEmp', 'attSaveLast', 'attSettingsTab', 'AttMock']]].forEach(function (f) {
    var a = parts(git(f[0], '4007767')), b = parts(rd(f[0])), diff = Object.keys(a).filter(function (k) { return a[k] !== b[k]; }); assert.deepStrictEqual(diff.sort(), f[1].slice().sort(), f[0]);
  }); ok('attend-me.js و attend-leaves.js و attend.js: الدوال اللي اتغيّرت عن v49 هي المقصودة بس');
  var oi = git('index.html'); rd('base.js').replace(" eng_tender: 'الدراسات والعطاءات',", '').split('\n').slice(4).forEach(function (l) { assert.ok(oi.indexOf(l) >= 0, l); }); ok('base.js من index.html القديم بالحرف (غير اسم قسم العطاءات)');
};

/** وقت القراية بالدقيقة بيختلف لو التشغيلتين على جنبي دقيقة. */
function noMin(h) { return h.replace(/(وقت القراية: )\d\d:\d\d/g, '$1T'); }
/** البصمة: اللي بيوصل للسيرفر لازم يبقى نفس البايتات في القديم والكامل والخفيف. */
T.punch = async function () {
  var run = function (set, url, open) {
    return withLab({ set: set }, async function (L) {
      await L.go(url); await L.until(url || set !== NEW ? HOME : CHOICE); await L.ev(open); await L.until(READY);
      var HTML = '(function(){var c=$("attBody").cloneNode(true),r=c.querySelector("#pushRow");if(r)r.remove();return c.innerHTML})()'; // سطر الإشعارات في الخفيف بس، واختباره في test-punch-remind.js
      var html = await L.ev(HTML); await L.ev(PUNCH); await L.until('$("toast").textContent.indexOf("اتسجّل")>=0'); await L.until(READY); clean(L);
      return { html: html, after: await L.ev(HTML), body: L.posts.filter(function (b) { return JSON.parse(b).action === 'punch'; }), acts: acts(L) };
    });
  }, NEW = X.files();
  var r = await Promise.all([run(X.files(OLD), '', 'go("att")'), run(NEW, '?app=1', 'go("att")'), run(NEW, '', 'openAttend();0')]);
  assert.strictEqual(r[0].body.length, 1); assert.ok(JSON.parse(r[0].body[0]).selfie.length > 20000);
  assert.deepStrictEqual(r[1].body, r[0].body); assert.deepStrictEqual(r[2].body, r[0].body); ok('طلب البصمة نفس البايتات بالظبط: v48 = الكامل = الخفيف (' + r[0].body[0].length + ' حرف)');
  assert.strictEqual(r[1].html, r[0].html); assert.strictEqual(r[2].html, r[0].html); assert.ok(/وقت القراية: \d/.test(r[0].after)); assert.strictEqual(noMin(r[2].after), noMin(r[0].after)); assert.strictEqual(noMin(r[1].after), noMin(r[0].after)); ok('شاشة الحضور نفس الـ HTML بالظبط قبل البصمة وبعدها');
  assert.deepStrictEqual(r[2].acts.filter(function (x) { return x !== 'devStatus'; }), ['me', 'punch', 'me']); assert.strictEqual(r[2].acts.filter(function (x) { return x === 'devStatus'; }).length, 0); ok('الخفيف بيبعت: me و punch و me بس (من غير devStatus)');
};

/** آخر رد محفوظ: الزرار بيظهر قبل السيرفر، ومتى لأ، والرد الجديد ما بيرسمش الزرار والكاميرا مفتوحة أو البصمة بتتبعت. */
T.saved = async function () {
  var S = X.files(), KEY = 'JSON.parse(localStorage.hc_me||"null")', NOTE = '($("attNote")||{}).innerText||""', BTN = '(document.querySelector("#attBody .att-btn")||{}).innerText||""';
  var open = async function (L) { await L.go(); await L.until(CHOICE); await L.ev('openAttend();0'); };
  var set = function (L, js) { return L.ev('(function(){var o=' + KEY + ',me=o.me,n=me.now;' + js + ';localStorage.hc_me=JSON.stringify(o)})()'); };
  // رد me بيستنى لحد ما L.hold يخلص
  var api = function (u, b, L) { if (!/script\.google/.test(u)) { if (L.prof && /my_profile/.test(u)) return [L.prof, 20]; return; } var a = JSON.parse(b || '{}').action; if (a === 'me' && L.bad) return [{ ok: false, code: L.bad, error: 'رفض تجربة' }, 100]; if (a === 'punch' && L.no) return [{ ok: false, error: L.no }, L.slow || 100]; if (a === 'punch' && L.slow) return [{ ok: true, data: { time: '09:00', siteName: 'موقع', late: 0, now: { iso: new Date().toISOString() } } }, L.slow]; if (a === 'devStatus' && L.dev) return [{ ok: true, data: L.dev }, 20]; if (a === 'me') return [{ ok: true, data: Object.assign({}, L.me, { now: Object.assign({}, L.me.now, { iso: new Date().toISOString() }) }) }, L.gas || 50]; };
  var IN = [{ type: 'in', date: '2026-12-28', time: '08:00', mins: 480, siteName: 'موقع' }], OUT = IN.concat({ type: 'out', date: '2026-12-28', time: '17:00', mins: 1020, siteName: 'موقع' }), base = Object.assign({}, X.ME, { lateOpen: false });
  await Promise.all([
    withLab({ set: S, api: api }, async function (L) {
      L.me = base; await open(L); await L.until(READY); assert.strictEqual(await L.ev(KEY + '.me.email'), X.PROFILE.email); assert.ok(await L.ev('!!A.me.balance&&!("balance" in ' + KEY + '.me)&&!("leaves" in ' + KEY + '.me)')); ok('الرصيد وطلبات الإجازة وأسبابها ما بيتحفظوش على الموبايل');
      L.gas = 2500; await open(L); await L.until(READY + '&&A.stale', 1500); assert.ok(/بحدّث/.test(await L.ev(NOTE))); assert.ok(/تسجيل حضور/.test(await L.ev(BTN))); await L.ev('window.K=document.querySelector("#attBody .att-btn");0'); await L.until('!A.stale'); assert.strictEqual(await L.ev(NOTE), ''); ok('نفس اليوم: الزرار من المحفوظ قبل رد السيرفر، وسطر «بحدّث» بيختفي مع الرد');
      assert.ok(await L.ev('K===document.querySelector("#attBody .att-btn")')); ok('الرد زي المعروض: الزرار ما بيترسمش من جديد');
      L.me = Object.assign({}, base, { today: IN }); await open(L); await L.until(READY + '&&A.stale'); assert.ok(/تسجيل حضور/.test(await L.ev(BTN))); await L.until('!A.stale'); assert.ok(/تسجيل انصراف/.test(await L.ev(BTN))); ok('الرد مختلف عن المحفوظ: الشاشة بتتحدّث');
      // الكاميرا مفتوحة وقت ما الرد يوصل
      L.me = Object.assign({}, base, { today: OUT }); await open(L); await L.until(READY + '&&A.stale'); await L.ev('window.K=document.querySelector("#attBody .att-btn");camOpen("out",K);0'); await L.until('A.next'); assert.ok(await L.ev('A.stale&&K.isConnected&&!!CAM')); assert.ok(/اتحدّثت/.test(await L.ev(NOTE))); await L.ev('camClose()'); await L.until('!A.stale'); assert.ok(/تسجيل حضور/.test(await L.ev(BTN))); ok('الكاميرا مفتوحة: الرد بيستنى، وبعد ما تتقفل الشاشة بتتحدّث');
      // كاميرا الموبايل (input) مفتوحة، وبعدها إلغاء
      L.me = base; await open(L); await L.until(READY + '&&A.stale'); await L.ev('window.K=document.querySelector("#attBody input[type=file]");K.addEventListener("click",function(e){e.preventDefault()});K.click();0'); await L.until('A.next'); await wait(900); assert.ok(await L.ev('A.stale&&K.isConnected')); await L.ev('K.dispatchEvent(new Event("cancel",{bubbles:true}));0'); await L.until('!A.stale'); ok('كاميرا الموبايل مفتوحة: الرد بيستنى لحد ما تتقفل');
      // البصمة من المعروض المحفوظ: رد me اللي اتطلب قبلها ما بيتاخدش
      await L.ev('localStorage.hc_me'); L.gas = 1500; L.slow = 2500; await open(L); await L.until(READY + '&&A.stale'); L.posts.length = 0; await L.ev('window.K=document.querySelector("#attBody .att-btn");0'); await L.ev(PUNCH); await L.until('ATT_SENDING'); await wait(1700); assert.ok(await L.ev('K.isConnected&&ATT_SENDING')); L.me = Object.assign({}, base, { today: IN }); await L.until('$("toast").textContent.indexOf("اتسجّل")>=0'); assert.ok(!await L.ev('localStorage.hc_me')); await L.until(READY + '&&!A.stale'); assert.ok(/تسجيل انصراف/.test(await L.ev(BTN))); assert.strictEqual(acts(L).filter(function (x) { return x === 'punch'; }).length, 1); assert.ok(await L.ev(KEY + '.me.today.length===1')); clean(L); ok('البصمة وهي بتتبعت: مفيش رسم، والمحفوظ بيتمسح، والرد القديم ما بيرجّعش الزرار الغلط');
      L.slow = 0; L.no = 'إنت مسجّل حضور بالفعل'; await open(L); await L.until(READY + '&&A.stale'); await L.ev(PUNCH); await L.until('!A.stale&&!ATT_SENDING&&$("overlay").style.display!=="flex"'); assert.ok(/مسجّل حضور/.test(L.alerts.join())); L.alerts.length = 0; ok('السيرفر رفض البصمة: رسالته بتظهر، والشاشة بتتحدّث لوحدها'); clean(L);
      await L.ev('signOutNow()'); assert.ok(!await L.ev('localStorage.hc_me')); ok('تسجيل الخروج بيمسح المحفوظ');
    }),
    withLab({ set: S, api: api }, async function (L) {
      L.me = Object.assign({}, base, { today: OUT, shift: '', month: Object.assign({}, base.month, { shift: '' }) }); await open(L); await L.until(READY); var K0 = await L.ev('localStorage.hc_me');
      var see = async function (js) { await L.ev('localStorage.hc_me=' + JSON.stringify(K0)); await set(L, js); return L.ev('(function(){var m=attSavedMe();return m&&[m.now.date,m.today.length,m.month?1:0].join()})()'); }, H = 3600000;
      assert.strictEqual(await see(''), '2026-12-28,2,1'); assert.strictEqual(await see('o.at-=5*' + H), '2026-12-28,2,1'); ok('نفس اليوم بيتعرض');
      assert.strictEqual(await see('o.at-=23*' + H), '2026-12-29,0,1'); assert.strictEqual(await see('n.date="2026-12-31";me.today[1].date=n.date;o.at-=23*' + H), '2027-01-01,0,0'); ok('يوم جديد وإمبارح انتهى بانصراف: «تسجيل حضور»، وشهر جديد من غير جدول الشهر القديم');
      var none = { 'إمبارح من غير انصراف': 'me.today.pop();o.at-=23*H', 'إمبارح من غير بصمات': 'me.today=[];o.at-=23*H', 'بعد يومين': 'o.at-=47*H', 'شيفت مسائي يوم جديد': 'me.shift="night";o.at-=23*H', 'شيفت مسائي جاي': 'me.month.shift="night";o.at-=23*H', 'شيفت مسائي عدّى الضهر': 'me.shift="night";o.at-=4*H', 'إمبارح مفتوح وعدّت 6': 'n.mins=60;me.lateOpen=true;o.at-=8*H',
        'حساب تاني': 'me.email="x@example.invalid"', 'موبايل تاني': 'o.dev="dother"', 'معفي': 'me.exempt=true', 'مش موظف': 'me.employee=false', 'موبايل مش مقبول': 'me.devState="other"', 'كمبيوتر مربوط': 'me.devState="pc"', 'ساعة الموبايل رجعت لورا': 'o.at+=H', 'بعد آخر يوم عمل': 'me.last="2026-12-28";o.at-=23*H' };
      for (var k in none) assert.strictEqual(await see(none[k].replace(/\bH\b/g, H)), null, k); ok('بيستنى السيرفر: ' + Object.keys(none).join('، '));
      await see('o.at-=49*' + H); assert.ok(!await L.ev('localStorage.hc_me')); ok('محفوظ من أكتر من يومين: بيتمسح');
      // عمر القراية قبل ما تتبعت: [عمرها، وقت السيرفر، live] → نفسها / جديدة / رفض
      await L.ev('window.CK=ATT_CLOCK;window.GP=attGetPos;attGetPos=function(){return Promise.resolve("new")};window.SURE=function(age,c,live){ATT_CLOCK=c;ATT_WAIT.me=null;var p={age:age,live:live};return attPosSure(p).then(function(r){return r===p?"same":r},function(e){return /السيرفر لسه ما ردّش/.test(e.message)?"no":e.message})};0');
      var sure = [['-600000,null', 'no'], ['-1000,null', 'same'], ['-600000,null,true', 'same'], ['-600000,{lo:0,hi:900}', 'new'], ['-600000,{lo:600000,hi:600900}', 'same'], ['1000,{lo:600000,hi:600900}', 'same']];
      for (var q = 0; q < sure.length; q++) assert.strictEqual(await L.ev('SURE(' + sure[q][0] + ')'), sure[q][1], sure[q][0]);
      assert.strictEqual(await L.ev('(function(){ATT_CLOCK=null;var p={age:-600000};ATT_WAIT.me={p:new Promise(function(r){setTimeout(function(){ATT_CLOCK={lo:0,hi:900};r()},300)})};return attPosSure(p)})()'), 'new'); await L.ev('ATT_WAIT.me=null;ATT_CLOCK=CK;attGetPos=GP;0'); ok('قبل البصمة: القراية بتتفحص بوقت السيرفر، ولو لسه ما وصلش بتستناه');
      await L.ev('localStorage.hc_me="{bad"'); assert.strictEqual(await L.ev('attSavedMe()'), null);
      await L.ev('localStorage.hc_me=' + JSON.stringify(K0)); L.bad = 'X'; await open(L); await L.until('/ما قدرتش/.test(' + NOTE + ')'); assert.ok(await L.ev(READY)); clean(L); L.bad = ''; await L.ev('$("attNote").querySelector("button").click()'); await L.until('!A.stale'); ok('التحديث فشل: سطر وزرار «جرّب تاني»، والزرار شغال');
      L.bad = 'DEVICE'; L.dev = { state: 'other' }; await open(L); await L.until('$("devLock")'); assert.ok(!await L.ev('localStorage.hc_me')); ok('السيرفر رفض الموبايل: شاشة القفل، والمحفوظ بيتمسح'); L.bad = ''; L.dev = null; L.alerts.length = 0;
      L.posts.length = 0; await open(L); await L.until(READY); await wait(300); assert.ok(acts(L).indexOf('devStatus') < 0); L.me = Object.assign({}, base, { role: 'admin', devState: 'other' }); L.posts.length = 0; L.dev = { state: 'other', admin: true }; await open(L); await L.until('/جهازك المسجّل بس/.test($("attBody").innerText)'); await wait(300); assert.ok(acts(L).indexOf('devStatus') >= 0 && !await L.ev('!!$("devLock")')); ok('devStatus: مش بيتبعت للموظف العادي، وبيتبعت لمدير من جهاز تاني بس، ومن غير قفل'); L.dev = null;
      L.me = Object.assign({}, base, { today: IN, balance: { year: 2026, remaining: 7, used: 0, pending: 0, annual: 21, casualUsed: 0, casualMax: 6 }, leaves: [] }); await open(L); await L.until(READY + '&&!A.stale'); L.gas = 1500; L.me.balance.remaining = 5; await open(L); await L.until(READY + '&&A.stale'); await L.ev('toLeaves();0'); await L.until('$("lvBody")&&/5/.test($("lvBody").querySelector(".rep-stats b").textContent)'); assert.ok(!await L.ev('A.stale')); ok('الإجازات بتستنى رد السيرفر، مش من المحفوظ');
      L.gas = 0; await open(L); await L.until(READY + '&&!A.stale'); L.prof = Object.assign({}, X.PROFILE, { status: 'suspended' }); await open(L); await L.until('/app=1/.test(location.search)&&document.querySelector(".acc-status")'); ok('حساب اتوقف: المحفوظ ما بيعدّيش حالة الحساب'); L.errs.length = 0;
    }),
    // C: الجلسة بتتجدد في شاشة الاختيار
    withLab({ set: S, signed: false, api: function (u, b, L) { if (/auth\/v1\/token/.test(u)) { L.ren = (L.ren || 0) + 1; return L.dead ? null : [{ access_token: 'new', refresh_token: 'new2', expires_in: 3600, user: { email: X.PROFILE.email } }, 50]; } } }, async function (L) {
      var ses = function (ms, first) { return (first ? 'localStorage.removeItem("hc_tech");' : 'localStorage.hc_tech=JSON.stringify({e:"' + X.PROFILE.email + '",o:1});') + 'localStorage.hc_dev="d' + 'a'.repeat(24) + '";localStorage.hc_sb=JSON.stringify({access:"old",refresh:"r",exp:Date.now()+' + ms + ',email:"' + X.PROFILE.email + '"})'; };
      await L.go(); await L.until('document.querySelector(".gate-in")'); assert.strictEqual(await L.ev('document.querySelectorAll("link[rel=preconnect]").length'), 0); await L.ev(ses(600000)); await L.go(); await L.until(CHOICE); await wait(1500); assert.strictEqual(L.ren || 0, 0); assert.strictEqual(await L.ev('document.querySelectorAll("script[src]").length'), 0);
      var cfg = rd('config.js'), hs = await L.ev('HOSTS'); assert.ok(cfg.indexOf(hs[0]) >= 0 && cfg.indexOf(hs[1] + '/') >= 0); assert.strictEqual(await L.ev('document.querySelectorAll("link[rel=preconnect][crossorigin=anonymous]").length'), 3); ok('شاشة الاختيار: الاتصالات بس، ومفيش طلب ولو الجلسة لسه طويلة مفيش تجديد');
      await L.ev(ses(30000)); await L.go(); await L.until(CHOICE); await L.until('JSON.parse(localStorage.hc_sb).access==="new"'); assert.strictEqual(L.ren, 1); assert.ok(await L.ev(CHOICE + '&&S.view==="home"')); L.posts.length = 0; await L.ev('openAttend();0'); await L.until(READY); assert.strictEqual(L.ren, 1); assert.strictEqual(JSON.parse(L.posts[0]).token, 'new'); clean(L); ok('الجلسة قرّبت تخلص: بتتجدد مرة واحدة في شاشة الاختيار، والحضور بياخد الجديدة');
      L.ren = 0; await L.go('logo.svg'); await L.ev(ses(30000, true)); await L.go(); await L.until(CHOICE); await L.until('ASKED&&tech()===1&&JSON.parse(localStorage.hc_sb).access==="new"'); await wait(300); assert.strictEqual(L.ren, 1); assert.strictEqual(await L.ev('document.querySelectorAll(".pick2 button").length'), 2); clean(L); ok('أول فتح للحساب: السؤال عن الإدارة الفنية وتجديد الجلسة مع بعض، والتجديد مرة واحدة');
    })
  ]);
};

T.gps = function () {
  return withLab({ set: X.files() }, async function (L) {
    await L.pre('window.G={w:0,cb:[]};navigator.geolocation.watchPosition=function(s,f){G.w++;G.cb.push({s:s,f:f});return G.w};navigator.geolocation.clearWatch=function(){};navigator.geolocation.getCurrentPosition=function(s,f){f({code:2})};G.fix=function(i,acc,old){G.cb[i].s({timestamp:Date.now()-(old||0),coords:{latitude:30,longitude:31,accuracy:acc}})};');
    await L.go(); await L.until(CHOICE); assert.strictEqual(await L.ev('G.w'), 0); await L.ev('openAttend();0'); await L.until(READY); assert.strictEqual(await L.ev('G.w'), 1); ok('المكان بيبدأ أول ما شاشة الحضور تفتح، مش في شاشة الاختيار');
    var got = 'window.P=null;attPunchPos().then(function(p){P=p},function(e){P={e:e.why}});0;';
    await L.ev('G.fix(0,12)'); await wait(50); await L.ev(got); await wait(50); assert.strictEqual(await L.ev('P&&P.acc'), 12); assert.strictEqual(await L.ev('G.w'), 1); ok('قراية جديدة ودقيقة جاهزة: البصمة بتاخدها على طول');
    await L.ev(got); assert.strictEqual(await L.ev('G.w'), 2); await L.ev('G.fix(1,20)'); await wait(50); assert.strictEqual(await L.ev('P.acc'), 20); ok('القراية بتتاخد مرة واحدة، واللي بعدها جديدة');
    await L.ev('attPosEarly();G.fix(2,10)'); await wait(50); await L.ev('ATT_EARLY.pos.at-=61000;ATT_EARLY.pos.t-=61000;' + got); assert.strictEqual(await L.ev('G.w'), 4); await L.ev('G.fix(3,15)'); await wait(50); assert.strictEqual(await L.ev('P.acc'), 15); ok('أقدم من دقيقة: قراية جديدة');
    await L.ev('attPosEarly();G.fix(4,10,45000)'); await wait(50); assert.strictEqual(await L.ev('ATT_EARLY.pos'), null); await L.ev(got); await L.ev('G.fix(5,14)'); await wait(50); assert.strictEqual(await L.ev('P.acc'), 14); ok('مكان قديم محفوظ (45 ثانية): بيترفض زي العادي');
    await L.ev('attPosEarly();ATT_EARLY.end=true;ATT_EARLY.pos={acc:400,at:Date.now(),t:attTick(),age:0};' + got); await L.ev('G.fix(7,18)'); await wait(50); assert.strictEqual(await L.ev('P.acc'), 18); ok('دقة أسوأ من الحد: قراية جديدة');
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
      await wait(1500); L.hits.length = 0; await L.go(); await L.until(CHOICE); await L.ev('openAttend();0'); await L.until(READY); assert.ok(!L.hits.some(function (h) { return /v36|hero|i18n|attend\.js|drive|index\.html\?/.test(h); })); assert.strictEqual(await L.ev('getComputedStyle($("fullBtn")).display!=="none"&&$("fullBtn").textContent'), 'الإدارة الفنية'); ok('الحضور ما بينزّلش ملفات باقي التطبيق، وزرار «الإدارة الفنية» فوق');
      await L.ev('document.querySelector("[onclick^=camOpen]").click()'); await L.until('CAM&&CAM.st==="live"'); await L.ev('camShot()'); await L.until('CAM.blob'); await L.ev('camUse()'); await L.until('$("toast").textContent.indexOf("اتسجّل")>=0'); ok('الكاميرا من جوه التطبيق شغالة وبتسجّل');
      await L.until(READY); await L.ev('$("fullBtn").click()'); await L.until(HOME); assert.strictEqual(await L.ev('location.search'), '?app=1'); await L.ev('location.reload()'); await wait(500); await L.until(HOME); ok('التطبيق الكامل بيفتح، والتحديث بيفضل فيه');
      await L.go(); await L.until(CHOICE); ok('فتح جديد: شاشة الاختيار تاني'); clean(L);
    }),
    withLab({ set: S }, async function (L) {
      await L.go('?go=leaves'); await L.until('window.S&&S.view==="leaves"'); assert.strictEqual(await L.ev('location.search'), '?app=1'); ok('إشعار (?go=) بيفتح شاشته في التطبيق الكامل');
      await L.go('light.html?go=posts'); await L.until('window.S&&S.view==="posts"'); await L.go('?x=1#od=abc'); await L.until('window.PROF'); assert.ok(await L.ev('/app=1/.test(location.search)')); ok('لينك فيه # بيروح للتطبيق الكامل');
      L.errs.length = L.alerts.length = 0; await L.go(); await L.until(CHOICE);
      L.me = Object.assign({}, X.ME, { role: 'admin', exempt: true }); L.profile = Object.assign({}, X.PROFILE, { departments: [{ id: 'hr', role: 'admin' }] }); await L.ev('openAttend();0'); await L.until('window.V&&V.T&&(S.view==="hrday"||S.view==="x")', 15000); ok('مدير موارد بشرية مش بيبصم: كشف الحضور في التطبيق الكامل زي دلوقتي');
      L.me = X.ME; L.profile = Object.assign({}, X.PROFILE, { status: 'suspended' }); await L.go(); await L.until(CHOICE); await L.ev('openAttend();0'); await L.until('document.querySelector(".acc-status")'); ok('حساب موقوف: حالة الحساب في التطبيق الكامل');
    }),
    withLab({ set: S }, async function (L) {
      await L.pre('localStorage.hc_lang="en"'); await L.go(); await L.until(CHOICE); assert.ok(/Choose where to go/.test(await L.ev('document.body.innerText'))); await L.ev('openAttend();0'); await L.until(READY + '&&/Check in|Clock in|check-in/i.test($("attBody").innerText)');
      assert.strictEqual(await L.ev('$("fullBtn").textContent+"|"+document.documentElement.dir'), 'Technical Management|ltr'); assert.strictEqual(await L.ev('/[\\u0600-\\u06FF]/.test($("backBtn").innerText)'), false); clean(L); ok('الإنجليزي');
      await L.until('navigator.serviceWorker.controller&&caches.open("heritage-v' + N0 + '").then(function(c){return c.match("i18n.js?v=' + N0 + '")})'); ok('الإنجليزي: ملف الترجمة اتخزّن مع الحضور');
    }),
    withLab({ set: S, api: function (u, b, L) { if (L.bad && /script\.google/.test(u)) return [{ ok: false, code: L.bad, error: 'رفض تجربة' }, 20]; } }, async function (L) {
      L.bad = 'DEVICE'; await L.go(); await L.until(CHOICE); L.posts.length = 0; await L.ev('openAttend();0'); await L.until('/جرّب تاني/.test($("app").innerText)'); assert.strictEqual(L.alerts.length, 1); L.bad = ''; await L.ev('[].filter.call(document.querySelectorAll("#app button"),function(b){return /جرّب/.test(b.textContent)})[0].click()'); await L.until(READY); ok('البيانات ما اتحمّلتش: رسالة وزرار جرّب تاني');
      L.bad = ''; await L.until('DEVG.st'); /* رد devStatus بتاع رفض DEVICE اللي فوق: لو وصل بعد القفل بيشيله */ await L.ev('devLockShow({state:"shared"})'); assert.ok(await L.ev('!!$("devLock")')); await L.ev('devLockOff();signOutNow()'); assert.ok(await L.ev('!localStorage.hc_sb&&document.body.classList.contains("gate")')); ok('قفل الجهاز وتسجيل الخروج منه');
    })
  ]);
};

T.login = function () {
  return withLab({ set: X.files(), signed: false, api: function (u) { if (/auth\/v1\/token/.test(u)) return [{ access_token: 'fake', refresh_token: 'fake', expires_in: 3600, user: { email: X.PROFILE.email } }, 20]; } }, async function (L) {
    await L.go(); await L.until('document.querySelector(".gate-in")'); assert.ok(!await L.ev(CHOICE + '?1:0')); await L.ev('$=function(i){return document.getElementById(i)};document.getElementById("acctBtn").click()'); await L.until('document.getElementById("lg_email")');
    await L.ev('$("lg_email").value="test@egyrestorer.com";$("lg_pw").value="x12345678";accLogin()'); await L.until(CHOICE + '&&$("menu").classList.contains("hide")'); await L.go(); await L.until(CHOICE); clean(L); ok('الدخول مرة واحدة، وبعده شاشة الاختيار، والفتح اللي بعده من غير دخول');
  });
};

/** تسجيل الخروج من المسار الخفيف: لازم يبقى متاح لأي حساب داخل، حتى لو «الإدارة الفنية» مقفولة له. */
T.out = async function () {
  var E = 'plain@example.invalid', prof = function (open, email) { return Object.assign({}, X.PROFILE, { email: email || E, tech: { open: open, photos: 0 } }); };
  var api = function (u, b, L) {
    if (/grant_type=refresh/.test(u)) { L.renews = (L.renews || 0) + 1; return [{ access_token: 'new', refresh_token: 'newr', expires_in: 3600, user: { email: E } }, L.slow || 5]; }
    if (/grant_type=password/.test(u)) return [{ access_token: 'two', refresh_token: 'two', expires_in: 3600, user: { email: 'two@egyrestorer.com' } }, 5];
    if (/v1\/logout/.test(u)) { L.outs = (L.outs || 0) + 1; return [{}, 5]; }
    if (/my_profile/.test(u)) return [L.prof, 5];
    if (/script\.google/.test(u) && JSON.parse(b || '{}').action === 'me') return [{ ok: true, data: Object.assign({}, X.ME, { email: L.prof.email, leaves: [] }) }, L.gas || 5];
  };
  // فتح من الأول بحساب داخل. ls = حاجات زيادة في التخزين
  var sign = async function (L, open, ls, exp) {
    L.prof = prof(open); L.outs = L.renews = 0; await L.go('logo.svg'); await L.until('location.pathname.indexOf("logo.svg")>0');
    await L.ev('(function(){localStorage.clear();sessionStorage.clear();var o=' + JSON.stringify(Object.assign({ hc_sb: JSON.stringify({ access: 'fake', refresh: 'fake', exp: exp || 4e12, email: E }), hc_dev: 'd' + 'a'.repeat(24) }, ls)) + ';for(var k in o)localStorage[k]=o[k]})()');
  };
  // الزرار ظاهر كله جوه الشاشة، ومفيش زرار فوق زرار
  var BTN = '(function(){var l=[].filter.call(document.querySelectorAll("header button"),function(b){return b.getClientRects().length}).map(function(b){var r=b.getBoundingClientRect();return[r.left,r.right,b.id]}).sort(function(a,b){return a[0]-b[0]}),w=document.documentElement.clientWidth;if(l.some(function(r,i){return r[0]<0||r[1]>w+.5||i&&r[0]<l[i-1][1]-.5}))return"overlap";return l.some(function(r){return r[2]==="acctBtn"})?document.getElementById("acctBtn").textContent:""})()';
  var size = function (L, w) { return L.send('Emulation.setDeviceMetricsOverride', { width: w, height: 700, deviceScaleFactor: 1, mobile: true }); };
  var FREE = 'document.getElementById("overlay").style.display!=="flex"', GATE = 'document.body.classList.contains("gate")&&document.getElementById("acctBtn").textContent==="دخول"&&' + FREE, CLICK = 'document.getElementById("acctBtn").click();0', LEAVES = 'window.S&&S.view==="leaves"&&document.getElementById("lvBody")&&' + FREE;
  await Promise.all([
    withLab({ set: X.files(), signed: false, api: api }, async function (L) {
      for (var open of [false, true]) for (var en of [false, true]) for (var w of [390, 320]) {
        var t = (open ? 'مفتوحة' : 'مقفولة') + (en ? ' en ' : ' ar ') + w, out = en ? 'Sign out' : 'خروج'; await size(L, w);
        await sign(L, open, en ? { hc_lang: 'en' } : {}); await L.go(); await L.until(CHOICE + '&&ASKED'); assert.strictEqual(await L.ev(BTN), out, 'الاختيار ' + t); assert.strictEqual(await L.ev('document.querySelectorAll(".pick2 button").length'), open ? 2 : 1);
        await L.ev('openAttend();0'); await L.until(READY); assert.strictEqual(await L.ev(BTN), open ? '' : out, 'الحضور ' + t);
        await L.ev('toLeaves();0'); await L.until(LEAVES); assert.strictEqual(await L.ev(BTN), open ? '' : out, 'الإجازات ' + t);
        await L.ev('document.getElementById("backBtn").click();0'); assert.strictEqual(await L.ev(BTN), out, 'رجوع ' + t);
      }
      clean(L); ok('الزرار ظاهر في الاختيار لكل الحسابات، وفي الحضور والإجازات للي مالوش «الإدارة الفنية»: عربي وإنجليزي، 390 و320');
      await size(L, 390); await sign(L, false); await L.go(); await L.until(CHOICE + '&&ASKED'); await L.go('?go=leaves'); await L.until(LEAVES, 15000); assert.strictEqual(await L.ev(BTN), 'خروج'); ok('إشعار فتح الإجازات على طول: الزرار موجود');
      await L.ev('S.view="att";render0();0'); assert.strictEqual(await L.ev(BTN), 'خروج'); ok('بيانات الحضور ما اتحمّلتش: الزرار موجود');
      await L.go('?app=1'); await wait(300); await L.until(CHOICE + '&&!/app=/.test(location.search)'); assert.strictEqual(await L.ev('document.querySelectorAll(".pick2 button").length'), 1); clean(L); ok('«الإدارة الفنية» لسه مقفولة للحساب ده');
    }),
    withLab({ set: X.files(), signed: false, api: api }, async function (L) {
      await sign(L, false); await L.go(); await L.until(CHOICE + '&&ASKED'); await L.ev('openAttend();0'); await L.until(READY); await L.until('!!localStorage.hc_me'); await L.ev('S.view="home";render();window.CF=window.confirm;window.confirm=function(){return false};' + CLICK); await wait(300);
      assert.ok(await L.ev('signedIn()&&!!document.querySelector(".pick2")&&' + FREE)); assert.strictEqual(L.outs, 0); ok('إلغاء: لسه داخل');
      // الإشعارات شغالة على الموبايل: بتقف قبل الخروج والجلسة لسه موجودة
      await L.ev('Object.defineProperty(Notification,"permission",{get:function(){return"granted"}});LOADED["push.js?v="+V]=1;window.PUSH={sync:function(){},disable:function(){localStorage.T=signedIn()?"in":"out";return Promise.resolve()}};window.confirm=window.CF;window.OLD=1;' + CLICK);
      await L.until('!window.OLD&&' + GATE); assert.deepStrictEqual(await L.ev('[localStorage.hc_sb||0,localStorage.hc_me||0,localStorage.T,!!localStorage.hc_dev]'), [0, 0, 'in', true]); assert.strictEqual(L.outs, 1);
      assert.ok(/تسجيل الخروج/.test(L.alerts.join())); L.alerts.length = 0; ok('الخروج: الجلسة وآخر رد محفوظ اتمسحوا، والإشعارات وقفت، والسيرفر اتبلّغ، ورقم الموبايل فاضل');
      await L.go('?x=1'); await L.until('location.search=="?x=1"&&' + GATE); await wait(500); assert.ok(!await L.ev('signedIn()')); await L.ev('history.back();0'); await wait(700); await L.until(GATE); assert.strictEqual(L.renews, 0); ok('الفتح من جديد وزرار الرجوع: لسه بره');
      L.prof = prof(false, 'two@egyrestorer.com'); await L.ev(CLICK); await L.until('document.getElementById("lg_email")'); await L.ev('$("lg_email").value="two@egyrestorer.com";$("lg_pw").value="x12345678";accLogin()'); await L.until(CHOICE); assert.strictEqual(await L.ev('JSON.parse(localStorage.hc_sb).email'), 'two@egyrestorer.com');
      await L.ev('openAttend();0'); await L.until(READY); assert.strictEqual(await L.ev('A.me.email'), 'two@egyrestorer.com'); clean(L); ok('الدخول بعده بحساب تاني: بياناته هو');
    }),
    withLab({ set: X.files(), signed: false, api: api }, async function (L) {
      L.slow = 2500; await sign(L, false, { hc_tech: JSON.stringify({ e: E, o: 1, r: '' }) }, 1000); await L.go(); await L.until(CHOICE + '&&window.SB'); await L.ev('SB.fresh().catch(function(){});0'); await wait(300); assert.strictEqual(L.renews, 1);
      await L.ev('window.R=SB.renew().then(function(){return"in"},function(e){return e.message});signOutNow();0'); assert.ok(/^AUTH/.test(await L.ev('R'))); assert.ok(!await L.ev('localStorage.hc_sb||""')); ok('الخروج والجلسة بتتجدد: الرد المتأخر ما بيرجّعوش داخل');
      await sign(L, false, { hc_tech: JSON.stringify({ e: E, o: 1, r: '' }) }, 1000); await L.go(); await L.until(CHOICE + '&&window.SB'); await L.ev('window.R=SB.renew().then(function(t){return t},function(e){return e.message});localStorage.hc_sb=JSON.stringify({access:"b",refresh:"b",exp:4e12,email:"b@example.invalid"});0');
      assert.strictEqual(await L.ev('R'), 'b'); assert.strictEqual(await L.ev('JSON.parse(localStorage.hc_sb).email'), 'b@example.invalid'); ok('ودخل بحساب تاني قبل الرد: الحساب الجديد فاضل');
      await sign(L, false, { hc_tech: JSON.stringify({ e: E, o: 1, r: '' }) }, 1000); await L.go(); await L.until(CHOICE + '&&window.SB'); assert.strictEqual(await L.ev('SB.renew()'), 'new'); assert.strictEqual(await L.ev('JSON.parse(localStorage.hc_sb).refresh'), 'newr'); ok('التجديد العادي شغال');
      // رد الحضور بييجي بعد الخروج
      L.slow = 0; L.gas = 2000; await sign(L, false, { hc_tech: JSON.stringify({ e: E, o: 0, r: '' }) }); L.posts.length = 0; await L.go(); for (var i = 0; i < 50 && acts(L).indexOf('me') < 0; i++) await wait(100); assert.ok(acts(L).indexOf('me') >= 0); ok('حساب مالوش «الإدارة الفنية»: بيفتح على الحضور على طول من غير ما يدوس'); await L.ev('window.OLD=1;S.view="home";render();' + CLICK);
      await L.until('!window.OLD&&' + GATE); await wait(2300); assert.ok(await L.ev('!localStorage.hc_sb&&!localStorage.hc_me&&' + GATE)); assert.deepStrictEqual(L.errs, []); assert.strictEqual(L.alerts.length, 1); ok('رد الحضور اتأخر لبعد الخروج: ما بيتعرضش وما بيتحفظش');
    })
  ]);
};

T.sw = async function () {
  await Promise.all([
    withLab({ set: X.files(OLD) }, async function (L) { // جهاز عليه v48
      await L.go(); await L.until(HOME); await L.until('caches.keys().then(function(k){return k.join()==="heritage-v48"&&navigator.serviceWorker.controller})');
      L.set = at(148); await L.go(); await L.until(CHOICE); await L.until('caches.keys().then(function(k){return k.sort().join()==="heritage-app-v148,heritage-v148"})'); await wait(500); assert.ok(await L.ev(CHOICE + '&&V==="148"')); ok('من v48: أول فتح بيوري شاشة الاختيار، والكاش القديم اتمسح، ومفيش تحميل متكرر');
      await L.ev('openAttend();0'); await L.until(READY); assert.strictEqual(await L.ev('VS.join()'), Array(LJS).fill(148).join()); clean(L);
      L.down = true; await L.go(); await L.until(CHOICE); await L.ev('openAttend();0'); await L.until(READY); assert.strictEqual(await L.ev('VS.join()'), Array(LJS).fill(148).join()); ok('سيرفر الملفات واقف: شاشة الاختيار والحضور بيفتحوا من الموبايل');
      await L.ev('openFull()'); await L.until(HOME); assert.ok((await L.ev('VS.join()')).split(',').every(function (x) { return x === '148'; })); clean(L); ok('والإدارة الفنية كمان: طقمها اتجهّز في الخلفية من غير ما تتفتح');
    }),
    withLab({ set: at(148) }, async function (L) {
      await L.go(); await L.until(CHOICE); await L.until('caches.has("heritage-v148").then(function(x){return x&&navigator.serviceWorker.controller})'); assert.ok(!await L.ev('caches.has("heritage-app-v148")')); assert.ok(!L.hits.some(function (h) { return /v36|hero/.test(h); })); await wait(1500); assert.ok(!await L.ev('caches.has("heritage-app-v148")')); ok('أول تثبيت: ملفات الحضور بس');
      L.down = true; await L.ev('openFull()'); await L.until(CHOICE + '&&/app=1/.test(location.search)'); assert.ok(/محتاجة نت/.test(L.alerts.join())); L.alerts.length = 0; L.down = false; ok('الإدارة الفنية من غير نت ولسه ما اتفتحتش قبل كده: رسالة ورجوع لشاشة الاختيار');
      L.set = at(149); await L.go(); await L.until(CHOICE + '&&V==="149"'); await wait(400); assert.strictEqual(await L.ev('V'), '149'); ok('نسخة جديدة وإحنا في شاشة الاختيار: بتتبدّل لوحدها');
      await L.ev('openAttend();0'); await L.until(READY); L.set = at(150); await L.ev('navigator.serviceWorker.getRegistration().then(function(r){return r.update()})'); await L.until('navigator.serviceWorker.getRegistration().then(function(r){return r.waiting})'); await wait(500);
      assert.strictEqual(await L.ev('V+VS.join()+S.view'), '149' + Array(LJS).fill(149).join() + 'att'); await L.ev(PUNCH); await L.until('$("toast").textContent.indexOf("اتسجّل")>=0'); ok('نسخة جديدة والحضور مفتوح: بتستنى، والبصمة بتكمّل');
      // Chrome ساعات بيسيب الـ worker القديم لحد الفتح اللي بعده. الصفحة ساعتها كلها قديمة، مش مخلوطة
      await L.go(); await L.until(CHOICE + '&&V==="150"', 3000).catch(function () { return L.go(); }); await L.until(CHOICE + '&&V==="150"'); await L.ev('openAttend();0'); await L.until(READY); assert.strictEqual(await L.ev('VS.join()'), Array(LJS).fill(150).join()); clean(L); ok('النسخة الجديدة كلها في الفتح اللي بعده (أو اللي بعديه)');
    })
  ]);
};
/** نسخة جديدة بتنزل، والموظف داس على الحضور في أي لحظة: الشاشة لازم تفتح، وكل ملفاتها من نسخة واحدة. */
T.swtap = async function () {
  var one = function (ms) {
    return withLab({ set: at(150) }, async function (L) {
      await L.go(); await L.until(CHOICE); await L.until('caches.has("heritage-v150").then(function(x){return x&&navigator.serviceWorker.controller})'); L.set = at(151); await L.go(); await L.until(CHOICE); await wait(ms);
      await L.ev('openAttend();0').catch(function () { }); await L.until(READY); // دوسة واحدة بس
      var k, a = await L.ev('VS.join()'); assert.ok(/^(\d+)(,\1){7}$/.test(a), a); await wait(1500);
      var b = ''; // الجديدة بتيجي في الفتح اللي بعده، أو اللي بعديه لو لسه بتنزل. وفي كل مرة نسخة واحدة
      for (k = 0; k < 3 && b.slice(0, 3) !== '151'; k++) { await L.go(); await L.until(CHOICE); await wait(300); await L.ev('openAttend();0'); await L.until(READY); b = await L.ev('VS.join()'); assert.ok(/^(\d+)(,\1){7}$/.test(b), b); await wait(1500); }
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
    L.set = at(149); await L.go('?app=1'); await L.until(HOME); if (/^148/.test(await L.ev('VS.join()'))) { await same(148); await L.go('?app=1'); await L.until(HOME); } /* الصفحة اتأخرت عن 4 ثواني: القديمة كلها، والجديدة في اللي بعدها */ await same(149); ok('نسخة جديدة: الإدارة الفنية بتفتح بيها من أول مرة، من غير خلط');
    await L.until('caches.keys().then(function(k){return k.sort().join()==="heritage-app-v149,heritage-v149"})'); await L.until('caches.open("heritage-app-v149").then(function(c){return c.match("v36-org.js?v=149")})'); ok('والكاش كله اتبدّل');
    // السيرفر بقى على نسخة أحدث والـ worker لسه قديم: ما يخزّنش ملفات غلط
    await L.ev('caches.delete("heritage-app-v149")'); L.set = at(150); await L.ev('navigator.serviceWorker.controller.postMessage({fill:"app"})'); await wait(3500); assert.ok(!await L.ev('caches.open("heritage-app-v149").then(function(c){return c.match("index.html")}).then(Boolean)')); ok('نسختين وقت التخزين: ما بيخزّنش حاجة');
    // رجوع لنسخة الـ worker القديم (rollback برقم جديد)
    var o = X.files(OLD, function (f, t) { return f === 'sw.js' ? t.replace("'heritage-v48'", "'heritage-v151'") : t; }); L.set = Object.assign({}, X.files(), o); L.set['light.html'] = X.files('', function (f, t) { return f === 'light.html' ? '<meta charset="utf-8"><script>location.replace("./")</script>' : t; })['light.html'];
    await L.go('?app=1'); await L.until('window.V&&V.T'); await L.until('caches.keys().then(function(k){return k.join()==="heritage-v151"})', 15000); await L.go(); await L.until(HOME); ok('رجوع لـ v48 (rollback): الجهاز بيرجع للتطبيق القديم'); clean(L);
  });
};

var CTL = function (n) { return 'caches.has("heritage-v' + n + '").then(function(x){return x&&!!navigator.serviceWorker.controller})'; }, APPSET = function (n) { return 'caches.open("heritage-app-v' + n + '").then(function(c){return c.match("v36-org.js?v=' + n + '")})'; };
function uniform(s, n, v) { s = s.split(','); assert.ok(s.length >= n && s.every(function (x) { return x === String(v); }), s.join()); }

/** ساعة الموبايل متأخرة ساعة، ورد me بطيء: القراية بتوصل قبل ما وقت السيرفر يتعرف. المكان القديم لازم يترفض، والجديد يتاخد. */
T.clock = function () {
  var one = function (rev) {
    return withLab({ set: X.files(rev), gas: 1200 }, async function (L) {
      await L.pre('(function(){var n=Date.now.bind(Date);window.TRUE=n;Date.now=function(){return n()-3600000}})();window.G={w:0,cb:[],old:1800000,auto:true};(function(g){var p=function(){return {timestamp:TRUE()-G.old,coords:{latitude:30.0001,longitude:31.0001,accuracy:12}}};g.watchPosition=function(s,f){G.w++;setTimeout(function(){s(p());if(G.old)setTimeout(function(){f({code:3})},50)},100);return G.w};g.clearWatch=function(){};g.getCurrentPosition=function(s){setTimeout(function(){s(p())},50)}})(navigator.geolocation);');
      await L.go(); await L.until(rev ? HOME : CHOICE); await L.ev(rev ? 'go("att");0' : 'openAttend();0');
      if (!rev) { await L.until('window.ATT_EARLY&&ATT_EARLY.pos'); assert.strictEqual(await L.ev('ATT_CLOCK'), null); }
      await L.until(READY); await L.ev(PUNCH); for (var i = 0; i < 100 && !L.alerts.length && acts(L).indexOf('punch') < 0; i++) await wait(100);
      assert.ok(acts(L).indexOf('punch') < 0, 'مكان قديم اتبعت'); assert.ok(/مكان قديم/.test(L.alerts.join()), L.alerts.join()); L.alerts.length = 0;
      if (!rev) { // نفس الحكاية والزرار ظاهر من المحفوظ: دوس قبل ما السيرفر يرد. ولا بصمة تتبعت بالمكان القديم
        L.posts.length = 0; await L.go(); await L.until(CHOICE); await L.ev('openAttend();0'); await L.until(READY + '&&A.stale&&ATT_CLOCK===null', 1100); await L.ev(PUNCH);
        for (i = 0; i < 100 && !L.alerts.length && acts(L).indexOf('punch') < 0; i++) await wait(100);
        assert.ok(acts(L).indexOf('punch') < 0, 'مكان قديم اتبعت من الزرار المحفوظ'); assert.ok(/مكان قديم/.test(L.alerts.join()), L.alerts.join()); L.alerts.length = 0; ok('الزرار المحفوظ ومكان قديم وساعة غلط: ما بيتبعتش');
      }
      // نفس الساعة الغلط، والقراية جديدة فعلًا بوقت القمر الصناعي
      await L.pre('G.old=0'); await L.go(); await L.until(rev ? HOME : CHOICE); await L.ev(rev ? 'go("att");0' : 'openAttend();0'); await L.until(READY);
      if (!rev) { // الزرار ظهر من المحفوظ: القراية ما بتتاخدش قبل ما وقت السيرفر يتعرف
        assert.ok(await L.ev('A.stale&&ATT_CLOCK===null&&!attEarlyOk(ATT_EARLY.pos||{timestamp:TRUE(),coords:{latitude:30,longitude:31,accuracy:5}})')); await L.until('!A.stale&&ATT_EARLY.pos'); assert.ok(await L.ev('attEarlyOk(ATT_EARLY.pos)')); await L.ev('window.W0=G.w'); }
      await L.ev(PUNCH); await L.until('$("toast").textContent.indexOf("اتسجّل")>=0'); if (!rev) assert.strictEqual(await L.ev('G.w-W0'), 0); clean(L);
    });
  };
  return Promise.all([one(OLD), one('')]).then(function () { ok('ساعة الموبايل متأخرة: مكان قديم قبل رد السيرفر بيترفض زي v48، والقراية الجديدة بتتاخد'); });
};

/** صور مستنية رفع: شاشة الاختيار بتقول، ومن غير ما تعمل المخزن. */
T.photos = function () {
  return withLab({ set: X.files() }, async function (L) {
    await L.go(); await L.until(CHOICE); await wait(400); assert.ok(!await L.ev('!!document.getElementById("upNote")')); assert.strictEqual(await L.ev('indexedDB.databases().then(function(l){return l.length})'), 0); ok('مفيش صور: مفيش رسالة، والمخزن ما اتعملش');
    await L.ev('new Promise(function(ok){var r=indexedDB.open("hc_uploads",1);r.onupgradeneeded=function(){r.result.createObjectStore("jobs");r.result.createObjectStore("ph")};r.onsuccess=function(){var t=r.result.transaction("jobs","readwrite"),j=t.objectStore("jobs");j.put({id:"a",who:"' + X.PROFILE.email + '",n:4,up:[1],at:1,pid:"p",kind:"el",failed:true},"a");j.put({id:"b",who:"other@example.invalid",n:9,up:[],at:1},"b");t.oncomplete=function(){r.result.close();ok()}}})');
    await L.go(); await L.until('document.getElementById("upNote")'); assert.ok(/^3 صورة لسه ما اترفعتش.*الإدارة الفنية/.test(await L.ev('document.getElementById("upNote").textContent'))); ok('صور الحساب ده بس: العدد والتوجيه للإدارة الفنية');
    await L.ev('openFull()'); await L.until(HOME); await L.until('UP.loaded&&UP.jobs.length===2'); assert.strictEqual(await L.ev('upCount()'), 3); clean(L); ok('والتطبيق الكامل بيفتح نفس المخزن عادي، ونفس العدد');
  });
};

T.extras = async function () {
  var S = X.files();
  await Promise.all([
    withLab({ set: S }, async function (L) { // رجوع من التطبيق الكامل
      await L.go(); await L.until(CHOICE); await L.ev('openAttend();0'); await L.until(READY); await L.ev('$("fullBtn").click()'); await L.until(HOME); await L.ev('setTimeout(function(){history.back()},0)'); await wait(700); await L.until(CHOICE + '&&S.view==="home"&&document.getElementById("overlay").style.display!=="flex"'); clean(L); ok('زرار الرجوع من التطبيق الكامل: شاشة الاختيار، مش حضور قديم');
      // السحب لتحت
      await L.ev('openAttend();0'); await L.until(READY); var n = acts(L).filter(function (x) { return x === 'me'; }).length;
      await L.ev('(function(){var h=document.querySelector("#app"),f=function(t,y){h.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,touches:t==="touchend"?[]:[new Touch({identifier:1,target:h,clientX:100,clientY:y})]}))};f("touchstart",100);f("touchmove",200);f("touchmove",330);f("touchend",330)})()'); await wait(200); await L.until(READY + '&&!PTR.busy'); assert.strictEqual(acts(L).filter(function (x) { return x === 'me'; }).length, n + 1); clean(L); ok('السحب لتحت في الحضور بيجيب البيانات من جديد');
    }),
    withLab({ set: S }, async function (L) { // من غير نت ومعاه #
      await L.go(); await L.until(CHOICE); await L.until(CTL(N0)); L.down = true; await L.go('?app=1#od=abc'); await L.until(CHOICE); assert.ok(/محتاجة نت/.test(L.alerts.join())); L.alerts.length = 0; L.down = false; await L.ev('openFull()'); await L.until('window.PROF'); assert.strictEqual(await L.ev('location.hash===""||location.hash==="#od=abc"'), true); ok('لينك فيه # من غير نت: الزرار بيفتح التطبيق لما النت يرجع');
    }),
    withLab({ set: S }, async function (L) { // الإشعارات
      await L.pre('Object.defineProperty(Notification,"permission",{get:function(){return "granted"}});PushManager.prototype.getSubscription=function(){return Promise.resolve({endpoint:"https://push.invalid/1",toJSON:function(){return {endpoint:"https://push.invalid/1",keys:{p256dh:"a",auth:"b"}}}})};');
      await L.go(); await L.until(CHOICE); await wait(500); assert.ok(!L.api.some(function (x) { return /save_push/.test(x); })); await L.ev('openAttend();0'); await L.until(READY); for (var i = 0; i < 80 && !L.api.some(function (x) { return /^save_push_sub/.test(x); }); i++) await wait(100);
      assert.strictEqual(L.api.filter(function (x) { return /^save_push_sub/.test(x); }).length, 1); clean(L); ok('اللي مشغّل الإشعارات: الاشتراك بيتجدّد من الحضور، مرة واحدة');
    })
  ]);
};

/** الإجازات من مسار الحضور: نفس شاشة ونفس طلب التطبيق الكامل، وملفاتها بتنزل لما تتفتح بس. */
T.leaves = async function () {
  var BAL = { year: '2026', annual: 21, used: 2, pending: 0, remaining: 19, casualUsed: 0, casualMax: 6, email: X.PROFILE.email, name: 'موظف تجربة' };
  var ONE = { id: 'l1', email: X.PROFILE.email, name: 'موظف تجربة', type: 'annual', from: '2027-01-10', to: '2027-01-11', days: 2, status: 'pending', stage: 'dept', chain: 'dept,pm', note: 'سفر', requested: '2026-12-28', hasReport: true };
  var api = function (u, b) {
    if (!/script\.google/.test(u)) return; var p = JSON.parse(b || '{}');
    if (p.action === 'leaves') return [{ ok: true, data: { year: '2026', balances: [BAL], leaves: [Object.assign({ canAct: true }, ONE)] } }, 20];
    if (p.action === 'leaveReport') return [{ ok: true, data: { mime: 'image/png', b64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' } }, 20];
    if (/^leave/.test(p.action)) return [{ ok: true, data: {} }, 20];
  };
  var run = function (set, url, light, boss) {
    return withLab({ set: set, api: api }, async function (L) {
      L.me = Object.assign({}, X.ME, { balance: BAL, leaves: [ONE] }, boss ? { leaveApprover: true, pendingLeaves: 1 } : {});
      await L.go(url); await L.until(light ? CHOICE : HOME); var out = {};
      if (light) {
        await wait(1200); L.hits.length = 0; await L.ev('openAttend();0'); await L.until(READY); assert.ok(!await L.ev('!!window.LV')); assert.ok(await L.ev('$("ltTabs").textContent') === 'الحضور والانصرافالإجازات' + (boss ? ' (1)' : '') + 'السلف');
        await L.ev('$("ltTabs").children[1].click()');
      } else await L.ev('go("leaves");0');
      await L.until('$("lvBody")&&$("lvBody").innerHTML&&$("overlay").style.display!=="flex"'); out.mine = await L.ev('$("lvBody").innerHTML');
      if (boss) {
        await L.ev('lvTab("req");0'); await L.until('$("lvList")&&/lvDecide/.test($("lvList").innerHTML)&&$("overlay").style.display!=="flex"'); out.req = await L.ev('$("lvBody").innerHTML'); await L.ev('lvTab("bal");0'); out.bal = await L.ev('$("lvBody").innerHTML');
        await L.ev('lvTab("req");lvDecide("l1","approved");0'); await L.until('$("toast").textContent.indexOf("اتوافق")>=0');
      } else {
        await L.ev('LV.form=true;lvRR();lvCount();0'); out.form = await L.ev('$("lvBody").innerHTML'); await L.ev('$("lv_note").value="ظرف";lvSubmit(false);0'); await L.until('$("toast").textContent.indexOf("الطلب اتبعت")>=0');
        await L.until('$("lvBody")&&$("overlay").style.display!=="flex"&&A.me'); await L.ev('lvReport("l1","2027-01-10");0'); await L.until('$("pxImg")&&!$("pxImg").classList.contains("hide")'); await L.ev('photoClose()');
      }
      await L.until('$("overlay").style.display!=="flex"&&A.me');
      if (light) { // رجوع للحضور والبصمة
        if (!boss) await L.shot(path.join(require('os').tmpdir(), 'hc_leaves.png'));
        await L.ev('$("ltTabs").children[0].click()'); await L.until(READY); assert.strictEqual(await L.ev('S.view'), 'att'); if (!boss) await L.shot(path.join(require('os').tmpdir(), 'hc_att.png')); await L.ev(PUNCH); await L.until('$("toast").textContent.indexOf("اتسجّل")>=0');
        await L.ev('$("backBtn").click()'); await L.until(CHOICE);
      }
      clean(L); out.body = L.posts.filter(function (b) { return /^(leaveRequest|leaveDecide|leaveReport|leaves)$/.test(JSON.parse(b).action); }); return out;
    });
  }, N = X.files(), O = X.files(OLD);
  var a = await Promise.all([run(O, '', false), run(N, '?app=1', false), run(N, '', true)]), P = /<div class="muted">الطلب بيروح لمدير قسمك[^<]*<\/div>/; assert.ok(P.test(a[0].form) && !/الطلب بيروح|مجلس الإدارة/.test(a[1].form + a[2].form));
  a[0].form = a[0].form.replace(P, '').replace('عذر تأخير', 'إذن تأخير'); assert.deepStrictEqual(a[1], a[0]); assert.deepStrictEqual(a[2], a[0]); assert.ok(a[0].body.length >= 2); ok('الموظف: الرصيد والطلبات والنموذج، والطلب نفسه، والتقرير الطبي: v48 = الكامل = مسار الحضور');
  var b = await Promise.all([run(O, '', false, true), run(N, '', true, true)]); assert.deepStrictEqual(b[1], b[0]); ok('اللي بيوافق: الطلبات والأرصدة والموافقة زي v48، والعدد ظاهر على التبويب، والبصمة شغالة بعد الرجوع');
};

/** ملف قديم على السيرفر وقت التحديث: ما يتخزّنش، ومفيش تحميل متكرر، ولما السيرفر يتظبط النسخة بتيجي. */
T.swbad = async function () {
  var bad = function (f) {
    return withLab({ set: at(148) }, async function (L) {
      await L.pre('if(top===window)sessionStorage.n=+(sessionStorage.n||0)+1'); await L.go(); await L.until(CHOICE); await L.until(CTL(148)); await wait(500);
      var s = at(149); s[f] = at(148)[f]; L.set = s; var n0 = +await L.ev('sessionStorage.n'); await L.go(); await wait(6000); assert.ok(+await L.ev('sessionStorage.n') <= n0 + 2, 'تحميل متكرر'); assert.ok(!await L.ev('caches.open("heritage-v149").then(function(c){return c.keys()}).then(function(k){return k.length})'));
      await L.ev('openAttend();0'); await L.until(READY); uniform(await L.ev('VS.join()'), LJS, 148);
      L.set = at(149); for (var k = 0; k < 3 && await L.ev('V') !== '149'; k++) { await L.go(); await L.until(CHOICE + '&&V==="149"', 4000).catch(function () { }); } await L.until(CHOICE + '&&V==="149"'); await L.ev('openAttend();0'); await L.until(READY); uniform(await L.ev('VS.join()'), LJS, 149); clean(L);
      ok(f + ' قديم على السيرفر: النسخة القديمة شغالة كلها، ومفيش تحميل متكرر، وبعد ما اتظبط الجديدة جت');
    });
  };
  await Promise.all([bad('light.html'), bad('attend-me.js'), withLab({ set: at(148) }, async function (L) { // أسوأ حالة: الصفحة نفسها أقدم من الـ worker مهما اتحمّلت
    await L.pre('sessionStorage.n=+(sessionStorage.n||0)+1'); await L.go(); await L.until(CHOICE); await L.until(CTL(148)); await wait(300);
    await L.ev('caches.open("heritage-v148").then(function(c){return fetch("light.html").then(function(r){return r.text()}).then(function(t){return c.put("light.html",new Response(t.split("?v=148").join("?v=147"),{headers:{"Content-Type":"text/html; charset=utf-8"}}))})})');
    var n0 = +await L.ev('sessionStorage.n'); await L.go(); await wait(3000); var n1 = +await L.ev('sessionStorage.n'); assert.ok(n1 <= n0 + 2, n0 + ' → ' + n1); await L.ev('openAttend();0'); await L.until('document.getElementById("noFiles")'); await wait(1500); assert.strictEqual(+await L.ev('sessionStorage.n'), n1); ok('صفحة أقدم من الـ worker دايمًا (رسالة ver و STALE): تحديث تلقائي مرة واحدة، وبعدها رسالة وزرار');
  })]);
};

/** نت ضعيف: ملف بيفشل. */
T.weak = async function () {
  var miss = function (f, times) { var n = 0; return function (x, q) { if (x === f && n++ < times) { q.socket.destroy(); return true; } }; };
  await Promise.all([
    withLab({ set: X.files() }, async function (L) {
      await L.go(); await L.until(CHOICE); await L.until(CTL(N0)); await wait(300); L.hook = function (x, q, r, f) { if (x !== 'upload.js' || (this.k = (this.k || 0) + 1) > 2) return; if (this.k === 1) q.socket.destroy(); else { r.writeHead(200, { 'Content-Type': f.type, 'Content-Encoding': 'gzip', 'Content-Length': f.body.length }); r.write(f.body.slice(0, 500)); setTimeout(function () { q.socket.destroy(); }, 50); } return true; }.bind({});
      await L.go('?app=1'); await L.until(HOME, 15000); assert.ok(!await L.ev('!!document.getElementById("noFiles")')); clean(L); ok('ملف فشل مرة واتقطع في النص مرة: بيتجاب لوحده والتطبيق بيفتح');
    }),
    withLab({ set: X.files() }, async function (L) {
      await L.go(); await L.until(CHOICE); await L.until(CTL(N0)); await wait(300); L.hook = miss('upload.js', 1e9); await L.go('?app=1'); await L.until('document.getElementById("noFiles")', 15000); assert.ok(/مشكلة في الاتصال.*\n?.*تحديث/.test(await L.ev('document.getElementById("noFiles").innerText')));
      assert.strictEqual(await L.ev('document.elementFromPoint(195,300).closest("#noFiles")!==null'), true); L.hook = null; L.errs.length = 0; L.alerts.length = 0; await L.ev('document.querySelector("#noFiles button").click()'); await wait(500); await L.until(HOME); ok('ملف فاشل خالص: رسالة اتصال وزرار تحديث، والتحديث بيفتح');
    }),
    withLab({ set: X.files() }, async function (L) { // الحضور في أول زيارة، قبل ما الـ worker يجهز
      L.hook = miss('attend-me.js', 1e9); await L.go(); await L.until(CHOICE); await wait(300); await L.ev('openAttend();0'); await L.until('document.getElementById("noFiles")', 15000); L.hook = null; L.errs.length = 0; await L.ev('document.querySelector("#noFiles button").click()'); await L.until(READY); clean(L); ok('ملف حضور ما نزلش: رسالة وزرار، والتحديث بيكمّل على الحضور لوحده');
    }),
    withLab({ set: at(148) }, async function (L) { // السيرفر بيرد بصفحة عطل
      await L.go('?app=1'); await L.until(HOME); await L.until(APPSET(148)); await wait(300); L.hook = function (x, q, r) { r.writeHead(503, { 'Content-Type': 'text/html' }); r.end('<h1>503</h1>'); return true; }; await L.go('?app=1'); await L.until(HOME); uniform(await L.ev('VS.join()'), 30, 148); ok('السيرفر بيرد 503: التطبيق الكامل بيفتح من المتخزّن');
    })
  ]);
};

/** اللي بيفتح الحضور بس: التحديث ما بيضيّعش التطبيق الكامل من غير نت، وبينزل اللي اتغيّر بس. والطقمين بيتخزّنوا مع بعض. */
T.keep = async function () {
  var only = function (n) { return X.files('', function (f, x) { if (f === 'sw.js') return x.replace("var VER = '" + N0 + "'", "var VER = '" + n + "'"); if (/\.html$/.test(f)) return x.split('?v=' + N0).join('?v=' + n); return x + '\n;(window.VS=window.VS||[]).push(' + (f === 'v36-hr.js' ? n : 148) + ');'; }); };
  await Promise.all([
    withLab({ set: at(148) }, async function (L) {
      await L.go('?app=1'); await L.until(HOME); await L.until(APPSET(148)); await wait(300); L.set = only(149); L.hits.length = 0; await L.go(); await L.until(CHOICE + '&&V==="149"'); await L.until(APPSET(149)); await L.until('caches.keys().then(function(k){return k.sort().join()==="heritage-app-v149,heritage-v149"})');
      var js = L.hits.filter(function (h) { return /^(v36|boq|upload|hero|lh-)/.test(h); }); assert.deepStrictEqual(js, ['v36-hr.js?v=149']);
      L.down = true; await L.go('?app=1'); await L.until(HOME); assert.strictEqual((await L.ev('VS.join()')).split(',').filter(function (x) { return x === '149'; }).length, 1); clean(L); ok('تحديث من شاشة الاختيار: التطبيق الكامل اتجهّز في الخلفية وبيفتح من غير نت، والملف اللي اتغيّر بس هو اللي نزل');
    }),
    withLab({ set: at(148) }, async function (L) { // الخلفية فشلت: القديم بيستنى، والفتح اللي بعده بيكمّل
      await L.go('?app=1'); await L.until(HOME); await L.until(APPSET(148)); await wait(300); L.set = at(149); L.hook = function (x, q) { if (x === 'upload.js') { q.socket.destroy(); return true; } }; await L.go(); await L.until(CHOICE + '&&V==="149"'); await wait(4000); assert.strictEqual(await L.ev('caches.keys().then(function(k){return k.sort().join()})'), 'heritage-app-v148,heritage-v149');
      L.hook = null; await L.go(); await L.until(CHOICE); await L.until(APPSET(149)); await L.until('caches.keys().then(function(k){return k.sort().join()==="heritage-app-v149,heritage-v149"})'); clean(L); ok('الخلفية فشلت في النص: بتكمّل في الفتح اللي بعده');
    }),
    withLab({ set: at(148) }, async function (L) { // تخزين التطبيق والحضور مفتوح ونسخة أحدث مستنية: ما يمسحش كاشها
      await L.go(); await L.until(CHOICE); await L.until(CTL(148)); await L.ev('openAttend();0'); await L.until(READY); L.set = at(149); await L.ev('navigator.serviceWorker.getRegistration().then(function(r){return r.update()})'); await L.until('navigator.serviceWorker.getRegistration().then(function(r){return r.waiting})'); L.set = at(148); await L.ev('navigator.serviceWorker.controller.postMessage({fill:"app"})'); await L.until(APPSET(148)); await wait(500); assert.ok(await L.ev('caches.open("heritage-v149").then(function(c){return c.match("light.html")}).then(Boolean)')); ok('نسخة أحدث مستنية: كاشها ما بيتمسحش');
    }),
    withLab({ set: X.files() }, async function (L) {
      await L.go(); await L.until(CHOICE); await L.until(CTL(N0)); await L.ev('navigator.serviceWorker.controller.postMessage({fill:"en"});navigator.serviceWorker.controller.postMessage({fill:"app"});0'); await L.until(APPSET(N0)); await L.until('caches.open("heritage-v' + N0 + '").then(function(c){return c.match("i18n.js?v=' + N0 + '")})'); ok('الإنجليزي والتطبيق الكامل في نفس اللحظة: الاتنين بيتخزّنوا');
    })
  ]);
};

(async function () {
  var one = process.argv[2];
  if (one) return T[one]();
  var bad = 0; // كل جزء في عملية لوحده، ومع بعض
  await Promise.all(Object.keys(T).map(function (k) { return new Promise(function (r) { cp.execFile(process.execPath, [__filename, k], { maxBuffer: 1e8 }, function (e, o, er) { console.log('== ' + k + '\n' + o.trim() + (e ? '\n✘ ' + (er || e.message) : '')); if (e) bad++; r(); }); }); }));
  console.log(bad ? '✘ ' + bad + ' أجزاء فشلت' : 'OK'); process.exitCode = bad ? 1 : 0;
})().catch(function (e) { console.error(e); process.exitCode = 1; });
