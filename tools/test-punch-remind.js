/**
 * node tools/test-punch-remind.js
 * تذكير البصمة في التطبيق: سطر «شغّل الإشعارات» في الحضور، والضغطة على الإشعار، وشاشة الإعداد. Chrome مخفي وبيانات وهمية، ومفيش أي اتصال حقيقي. SHOT=فولدر لصور الشاشة.
 * الأساس للمقارنة (نفس الطلبات والملفات ومكان الزرار): BASE، أو f0ef54d (كل اللي نازل معاه من غير التذكير).
 */
var assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), X = require('./chrome-lab.js'), wait = X.wait, SHOT = process.env.SHOT, BASE = process.env.BASE || 'f0ef54d', n = 0;
function eq(t, a, b) { assert.deepStrictEqual(a, b, t); n++; }
var IDLE = 'document.getElementById("overlay").style.display!=="flex"', ROW = '!!document.getElementById("pushRow")', NOW = files(), OLD = files(BASE), CLEAN = process.env.V ? console.log : function () { };
function files(rev) { return X.files(rev); }
function tech(o) { return 'localStorage.hc_tech=' + JSON.stringify(JSON.stringify({ e: X.PROFILE.email, o: o })) + ';'; }
/** إذن الإشعارات واشتراك وهميين. S.sub = فيه اشتراك. */
function notif(perm, sub) {
  return '(function(){var p=' + JSON.stringify(perm) + ';window.ASKED_N=[];try{Object.defineProperty(Notification,"permission",{configurable:true,get:function(){return p}});Notification.requestPermission=function(){ASKED_N.push("ask");p=window.DENY?"denied":"granted";return Promise.resolve(p)};' +
    'var sub=' + (sub ? 1 : 0) + ',mk={endpoint:"https://fcm.googleapis.com/x",toJSON:function(){return{endpoint:this.endpoint,keys:{p256dh:"k",auth:"a"}}},unsubscribe:function(){return Promise.resolve()}};' +
    'var reg={pushManager:{getSubscription:function(){return Promise.resolve(sub?mk:null)},subscribe:function(){ASKED_N.push("sub");sub=1;return Promise.resolve(mk)}},addEventListener:function(){}};Object.defineProperty(navigator.serviceWorker,"ready",{configurable:true,get:function(){return Promise.resolve(reg)}});}catch(e){}})();';
}
async function open(set, pre, o) {
  var L = await X.lab(Object.assign({ set: set }, o)); await L.pre(X.SIGNED); await L.pre('navigator.serviceWorker&&(navigator.serviceWorker.register=function(){return new Promise(function(){})});' + pre); return L;
}
async function att(L, u) { await L.go(u || 'light.html'); await L.until("document.readyState===\"complete\"&&!!window.S"); if (!u) await L.ev('S.view!=="att"&&openAttend();0'); await L.until('window.A&&A.me&&!A.stale&&document.querySelector("#attBody .att-btn")&&' + IDLE); await wait(700); }
var acts = function (L) { return L.posts.map(function (b) { return JSON.parse(b || '{}').action; }); };
var BTN = '(function(){var r=document.querySelector("#attBody .att-btn").getBoundingClientRect();return [r.top,r.left,r.width,r.height].map(Math.round)})()';
async function shot(L, s) { if (SHOT) await L.shot(path.join(SHOT, s + '.png')); }

var JOBS = {
  'نفس الطلبات ومكان الزرار': async function () {
    var out = []; for (var set of [OLD, NOW]) { var L = await open(set, tech(1) + notif('default')); try { await att(L); out.push([L.hits.map(function(h){return h.replace(/\?v=\d+/,'')}).sort(), acts(L), L.api.slice().sort(), await L.ev(BTN)]); eq('السطر', await L.ev(ROW), set === NOW); eq('أخطاء', L.errs, []); if (set === NOW) await shot(L, '1-row'); } finally { await L.close(); } }
    eq('نفس الملفات والطلبات ومكان الزرار', out[1], out[0]); eq('من غير push.js', out[1][0].some(function (h) { return /push\.js/.test(h); }) && !out[0][0].some(function (h) { return /push\.js/.test(h); }), false);
  },
  'تشغيل من السطر': async function () {
    var L = await open(NOW, tech(0) + notif('default'), { api: function (u) { return /push_public_key/.test(u) ? ['QUJD', 5] : /save_push_sub/.test(u) ? [true, 5] : null; } });
    try {
      await att(L); eq('تحت كارت البصمة على طول', await L.ev('document.getElementById("pushRow").previousElementSibling.contains(document.querySelector(".att-btn"))'), true); var b = await L.ev(BTN);
      eq('الإذن أول حاجة، ومن غير شاشة انتظار', await L.ev('document.querySelector("#pushRow .btn").click();[ASKED_N.slice(),' + IDLE + ']'), [['ask'], true]);
      await L.until('/اشتغلت/.test(document.getElementById("pushRow").textContent)'); eq('اشترك واتحفظ (التاني من PUSH.enable والإذن موجود)', [await L.ev('ASKED_N'), L.api.filter(function (x) { return x === 'save_push_sub'; }).length], [['ask', 'ask', 'sub'], 1]); eq('الزرار مكانه', await L.ev(BTN), b);
      await L.ev('attRR();0'); eq('اختفى بعد التشغيل', await L.ev(ROW), false); eq('أخطاء', L.errs, []);
    } finally { await L.close(); }
  },
  'رفض ومش دلوقتي': async function () {
    var L = await open(NOW, tech(1) + notif('default') + 'window.DENY=1;'); try {
      await att(L); await L.ev('document.querySelector("#pushRow .btn").click();0'); await L.until('/ما سمحتش/.test(document.getElementById("pushRow").textContent)'); eq('من غير اشتراك', await L.ev('ASKED_N'), ['ask']);
      await L.ev('pushLater();attRR();0'); eq('اتخفى', await L.ev(ROW), false); await L.ev('localStorage.hc_push_no=Date.now()-15*864e5;Object.defineProperty(Notification,"permission",{get:function(){return"default"}});attRR();0'); eq('بيرجع بعد 14 يوم', await L.ev(ROW), true);
    } finally { await L.close(); }
  },
  'مين بيظهرله': async function () {
    for (var c of [['granted', 1, false], ['granted', 0, true], ['denied', 0, true]]) { var L = await open(NOW, tech(1) + notif(c[0], c[1])); try { await att(L); await wait(300); eq(c.join(), await L.ev(ROW), c[2]);
      if (c[0] === 'denied') { eq('رفض قبل كده: يفتحها منين، ومن غير زرار تشغيل', await L.ev('[/إعدادات التليفون ← الإشعارات/.test(document.getElementById("pushRow").textContent),document.querySelectorAll("#pushRow button").length,ASKED_N.length]'), [true, 1, 0]); await shot(L, '5-denied'); await L.ev('pushLater();attRR();0'); eq('الرافض: مش دلوقتي', await L.ev(ROW), false); }
    } finally { await L.close(); } }
    var I = await open(NOW, tech(1) + 'delete window.Notification;Object.defineProperty(navigator,"userAgent",{get:function(){return "iPhone Safari"}});'); try { await att(I); eq('آيفون من المتصفح', await I.ev('[/إضافة إلى الشاشة الرئيسية/.test(document.getElementById("pushRow").textContent),document.querySelectorAll("#pushRow button").length]'), [true, 1]); await shot(I, '2-iphone'); } finally { await I.close(); }
    // الآيباد بيقول إنه ماك، والفرق اللمس. الماك الحقيقي مالوش سطر
    for (var t of [5, 0]) { var P = await open(NOW, tech(1) + 'delete window.Notification;Object.defineProperty(navigator,"userAgent",{get:function(){return "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari"}});Object.defineProperty(navigator,"maxTouchPoints",{get:function(){return ' + t + '}});'); try { await att(P); eq('آيباد ' + t, await P.ev('(function(){var r=document.getElementById("pushRow");return r?[/إضافة إلى الشاشة الرئيسية/.test(r.textContent),r.querySelectorAll("button").length]:null})()'), t ? [true, 1] : null); } finally { await P.close(); } }
  },
  'الضغطة على الإشعار': async function () {
    // الـ worker نفسه
    var go = async function (view, open) { var h = {}, r = [], self = { addEventListener: function (k, f) { h[k] = f; }, registration: { scope: 'https://x/heritage/' }, clients: { matchAll: function () { return Promise.resolve(open ? [{ url: 'https://x/heritage/', postMessage: function (m) { r.push(m); }, focus: function () { } }] : []); }, openWindow: function (u) { r.push(u); } } }; vm.runInNewContext(fs.readFileSync(path.join(X.root, 'sw.js'), 'utf8'), { self: self, caches: {}, URL: URL, location: {}, setTimeout: setTimeout, encodeURIComponent: encodeURIComponent }); var p; h.notificationclick({ notification: { close: function () { }, data: { view: view } }, waitUntil: function (x) { p = x; } }); await p; return r; };
    eq('مقفول: الحضور الخفيف', JSON.stringify(await go('att')), '["./light.html?lt=att"]'); eq('إشعار تاني زي الأول', JSON.stringify(await go('leaves')), '["./?go=leaves"]'); eq('مفتوح', JSON.stringify(await go('att', 1)), '[{"go":"att"}]');
    for (var t of [1, 0]) { var L = await open(NOW, tech(t) + notif('denied')); try {
      await att(L, 'light.html?lt=att'); eq('فتح الحضور بطلب me واحد ' + t, [await L.ev('S.view'), acts(L).filter(function (a) { return a === 'me'; }).length, await L.ev('location.search')], ['att', 1, '']); eq('ما سجّلش بصمة لوحده', acts(L).indexOf('punch'), -1);
      var say = 'navigator.serviceWorker.dispatchEvent(new MessageEvent("message",{data:{go:"att"}}));0';
      await L.ev('CAM={type:"in"};' + say); await wait(200); eq('الكاميرا مفتوحة: ما اتلمسش', [await L.ev('!!CAM&&!!A.me'), acts(L).filter(function (a) { return a === 'me'; }).length], [true, 1]);
      await L.ev('CAM=null;S.view="home";render();' + say); await L.until('S.view==="att"&&A.me&&!A.stale&&' + IDLE); eq('من شاشة الاختيار', await L.ev('S.view'), 'att'); eq('أخطاء', L.errs, []);
    } finally { await L.close(); } }
    var F = await open(NOW, tech(1) + notif('denied')); try { await F.go('?app=1&go=att'); await F.until('window.S&&S.view==="att"&&window.A&&A.me', 15000); eq('التطبيق الكامل', await F.ev('S.view'), 'att'); eq('أخطاء', F.errs, []); } finally { await F.close(); }
    var O = await open(NOW, 'window.NOSIGN=1;localStorage.clear();' + notif('denied')); try { await O.go('light.html?lt=att'); await O.until('document.readyState==="complete"'); await wait(500); eq('مش داخل: شاشة الدخول', await O.ev('[S.view,' + IDLE + ',document.body.classList.contains("gate")]'), ['home', true, true]); } finally { await O.close(); }
  },
  'شاشة الإعداد': async function () {
    var srv = { can: true, in_on: false, out_on: false, in_after: 15, out_before: 5, who: 'pick', picked: [], sent: 3, last: { at: '2027-01-05 08:15', error: 'عطل تجربة', note: '' }, people: [{ id: 'u1', name: 'أحمد تجربة', push: true }, { id: 'u2', name: 'سارة تجربة', push: false }] };
    for (var c of ['ar', 'en', 'read', 'off']) {
      var sent = [], prof = Object.assign({}, X.PROFILE, { is_super_admin: c !== 'read', departments: [{ id: 'hr', role: c === 'read' ? 'employee' : 'admin' }], hr: c === 'read' ? { att: 1, set: 1, fix: 0, leave: 0, dev: 0, site: 0, file: 0, work: 0, hire: 0 } : undefined, tech: { open: true, photos: 2, all: true } });
      var L = await open(NOW, tech(1) + notif('denied') + (c === 'en' ? 'localStorage.hc_lang="en";' : ''), { api: function (u, b) { if (/rpc\/my_profile/.test(u)) return [prof, 5]; if (/punch_remind_get/.test(u)) return c === 'off' ? [{ message: 'no' }, 5, 404] : [Object.assign({}, srv, { can: c !== 'read' }), 5]; if (/punch_remind_set/.test(u)) { sent.push(JSON.parse(b)); return [Object.assign({}, srv, JSON.parse(b).p, { last: null }), 5]; } } });
      try {
        await L.go('?app=1'); await L.until('window.V&&V.ready&&PROF&&' + IDLE, 15000); await L.ev('window.SAID=[];window.alert=function(m){SAID.push(m)};attOnce("me").then(function(r){A.me=Object.assign(r,{role:"admin"});openHrView("hrset")});0'); await L.until('$("rmBox")&&$("rmBox").innerHTML&&' + IDLE); await wait(150);
        var tx = await L.ev('$("rmBox").innerText');
        if (c === 'off') { eq('القاعدة من غيره: باقي الإعدادات شغالة', [/مش متاحة/.test(tx), await L.ev('!!$("at_start")')], [true, true]); continue; }
        eq('المواعيد', await L.ev('[$("rm_in").value,$("rm_out").value,$("rm_in_on").checked,$("rm_out_on").checked]'), ['08:15', '16:55', false, false]);
        if (c === 'read') { eq('عرض بس', await L.ev('[$("rm_in").disabled,/حفظ التذكير/.test($("rmBox").innerText)]'), [true, false]); continue; }
        if (c === 'en') { eq('مفيش عربي غير الأسماء والعطل', (await L.ev('(function(){var c=$("rmBox").cloneNode(true);[].forEach.call(c.querySelectorAll(".nt"),function(e){e.remove()});return c.textContent})()')).match(/[؀-ۿ]+/g), null); await L.ev('$("rmBox").scrollIntoView();0'); await shot(L, '4-settings-en'); continue; }
        eq('العدد والعطل باينين', [/1 \/ 2/.test(tx), /عطل تجربة/.test(tx)], [true, true]);
        await L.ev('$("rm_in_on").checked=true;rmSave();0'); eq('لازم حد', [await L.ev('SAID.length'), sent.length], [1, 0]);
        await L.ev('$("rm_in").value="07:00";rmSave();$("rm_in").value="08:20";$("rm_out").value="17:30";rmSave();0'); eq('مواعيد غلط', [await L.ev('SAID.length'), sent.length], [3, 0]);
        await L.ev('$("rm_out").value="16:50";document.querySelector(".rm_p").click();$("rmBox").scrollIntoView();0'); await shot(L, '3-settings'); await L.ev('rmSave();0'); await wait(200); await L.until(IDLE);
        eq('اتبعت', sent, [{ p: { in_on: true, out_on: false, in_after: 20, out_before: 10, who: 'pick', picked: ['u1'] } }]); eq('أخطاء', L.errs, []);
      } finally { await L.close(); }
    }
  }
};
(async function () {
  var bad = 0, t0 = Date.now(), left = Object.keys(JOBS).filter(function (k) { return !process.argv[2] || k.indexOf(process.argv[2]) >= 0; });
  await Promise.all([0, 1, 2, 3].map(async function () { while (left.length) { var k = left.shift(); try { await JOBS[k](); CLEAN('ok', k); } catch (e) { bad++; console.log('FAIL', k, '\n', String(e.stack || e).slice(0, 1500)); } } }));
  console.log(bad ? bad + ' فشل' : 'تمام: ' + n + ' فحص', Math.round((Date.now() - t0) / 1000) + ' ث'); process.exit(bad ? 1 : 0);
})();
