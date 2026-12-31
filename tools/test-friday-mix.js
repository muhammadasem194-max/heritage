/**
 * node tools/test-friday-mix.js [جزء]     الأجزاء: small typing guard pending doubt (من غير اسم: 3 في المرة)
 * الحالات اللي بين تصليح البصمة والسلف ووظايف المشروع وتذكير البصمة. Chrome مخفي وبيانات وهمية، ومفيش أي اتصال حقيقي. SHOT=فولدر لصور الشاشة.
 */
var assert = require('assert'), path = require('path'), X = require('./chrome-lab.js'), wait = X.wait, SHOT = process.env.SHOT, NOW = X.files(), n = 0;
function eq(t, a, b) { assert.deepStrictEqual(a, b, t); n++; }
var IDLE = 'document.getElementById("overlay").style.display!=="flex"', ATT = 'window.A&&A.me&&!A.stale&&S.view==="att"&&document.querySelector("#attBody .att-btn")&&' + IDLE, LIST = 'window.ADV&&S.view==="adv"&&$("advBody")&&ADV.list&&!ADV.r&&' + IDLE;
var TAP = 'navigator.serviceWorker.dispatchEvent(new MessageEvent("message",{data:{go:"att"}}));0'; // نفس اللي sw.js بيبعته لما الموظف يدوس على إشعار التذكير والتطبيق مفتوح
var FILE = '(function(i){var c=document.createElement("canvas");c.width=c.height=64;return new Promise(function(r){c.toBlob(function(b){var d=new DataTransfer();d.items.add(new File([b],"a.jpg",{type:"image/jpeg"}));i.files=d.files;i.dispatchEvent(new Event("change"));r()},"image/jpeg")})})(document.querySelector("#attBody input[type=file]"))';
var acts = function (L, a) { return L.posts.filter(function (b) { return JSON.parse(b).action === a; }).length; };
var REC = { id: 'ADV-0003', status: 'قيد المراجعة', mine: true, _v: 1, amount: 1200, months: 3, start: '2027-01', date: '2026-12-28', reason: 'تجربة' };
async function run(o, fn) {
  var L = await X.lab({ set: NOW, api: function (u, b, L) {
    var f = u.split('/').pop().split('?')[0], a = JSON.parse(b || '{}'), z = o.api && o.api(f, a, L); if (z) return z;
    if (f === 'my_profile') return [Object.assign({}, X.PROFILE, { tech: { open: false, photos: 0, all: false }, labor_lead: [], safety_lead: [], pending_count: 0 }, o.prof), 5];
    if (f === 'my_advances') return [{ list: L.D, flow: { adv: 'hr', adv2: 'hr' } }, 5];
    if (f === 'my_adv_save') { L.saved.push(a.p_rec); L.D = [Object.assign({}, REC, a.p_rec, { id: 'ADV-0004' })].concat(L.D); return [L.D[0], 5]; }
  } });
  L.D = [REC]; L.saved = [];
  await L.pre(X.SIGNED.replace('o: 1', 'o: 0').replace(/o\\":1/, 'o\\":0'));
  await L.pre('window.LOADS=(+sessionStorage.LOADS||0)+1;sessionStorage.LOADS=LOADS;if(navigator.serviceWorker)navigator.serviceWorker.register=function(){return new Promise(function(){})};try{Object.defineProperty(Notification,"permission",{configurable:true,get:function(){return ' + JSON.stringify(o.perm || 'default') + '}})}catch(e){}' + (o.en ? 'localStorage.hc_lang="en";' : '') + (o.pre || ''));
  if (o.w) await L.send('Emulation.setDeviceMetricsOverride', { width: o.w[0], height: o.w[1], deviceScaleFactor: 1, mobile: true });
  try { await L.go(o.url || 'light.html?lt=att'); await L.until(o.ready || ATT); await fn(L); eq('مفيش أخطاء في الصفحة', L.errs, []); } finally { await L.close(); }
}
var shot = async function (L, f) { if (!SHOT) return; await wait(200); await L.shot(path.join(SHOT, f + '.png')); };
var TABS = '$("ltTabs").children', openAdvTab = async function (L) { await L.ev(TABS + '[2].click();0'); await L.until(LIST); };
var T = {
  /** التلات تبويبات وسطر الإشعارات مع بعض على شاشة صغيرة. */
  small: async function () {
    var one = async function (w, en, perm) {
      await run({ w: w, en: en, perm: perm }, async function (L) {
        var t = w.join('×') + (en ? ' إنجليزي ' : ' ') + perm + ': ';
        var g = await L.ev('(function(){var box=function(e){var r=e.getBoundingClientRect();return {l:r.left,r:r.right,t:r.top,b:r.bottom,h:r.height,cut:e.scrollWidth>e.clientWidth+1}},row=$("pushRow"),tb=[].map.call($("ltTabs").children,box),rb=[].map.call(row.querySelectorAll("button"),box),p=box(document.querySelector("#attBody .att-btn")),R=box(row);return {wide:document.documentElement.scrollWidth-innerWidth,rows:document.querySelectorAll("#pushRow").length,out:tb.concat(rb,[p,R]).filter(function(b){return b.l<-0.5||b.r>innerWidth+0.5||b.h<20||b.cut}).length,tabs:tb.length,over:tb.some(function(a,i){return tb.some(function(b,j){return i<j&&a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1})}),under:R.t>=p.b,btn:p}})()');
        eq(t + 'من غير سحب بالعرض، وكله جوه الشاشة، ومفيش حاجة فوق حاجة، والسطر تحت الزرار', [g.wide <= 0, g.rows, g.out, g.tabs, g.over, g.under], [true, 1, 0, 3, false, true]);
        await shot(L, 'small-' + w[0] + (en ? '-en' : '') + '-' + perm);
        await L.ev('$("pushRow").remove();0'); eq(t + 'السطر ما بيحرّكش زرار البصمة', await L.ev('(function(){var r=document.querySelector("#attBody .att-btn").getBoundingClientRect();return [r.left,r.top]})()'), [g.btn.l, g.btn.t]);
        await openAdvTab(L); eq(t + 'السلف من غير سطر الإشعارات ومن غير سحب بالعرض', await L.ev('[!!$("pushRow"),document.documentElement.scrollWidth<=innerWidth,document.querySelectorAll("#ltTabs").length]'), [false, true, 1]);
        await L.ev(TABS + '[0].click();0'); await L.until(ATT); eq(t + 'رجع الحضور: سطر واحد وتبويبات واحدة', await L.ev('[document.querySelectorAll("#pushRow").length,document.querySelectorAll("#ltTabs").length]'), [1, 1]);
      });
    };
    await Promise.all([one([320, 568], false, 'default'), one([320, 568], true, 'default')]); await Promise.all([one([360, 640], false, 'denied'), one([390, 844], false, 'default')]);
  },
  /** ضغط على إشعار التذكير وهو بيكتب طلب سلفة: الحضور بيفتح من غير تحميل، والمكتوب بيفضل. */
  typing: async function () {
    await run({}, async function (L) {
      await openAdvTab(L); await L.ev('advOpen();$("adv_amount").value="7500";$("adv_amount").oninput();$("adv_reason").value="سبب طويل";$("adv_reason").oninput();0'); var me = acts(L, 'me');
      await L.ev(TAP); await L.until(ATT); eq('الحضور فتح من غير تحميل ولا طلب زيادة ولا رسالة', [await L.ev('LOADS'), acts(L, 'me') - me, L.alerts.length], [1, 0, 0]);
      await L.ev(TABS + '[2].click();0'); await L.until('S.view==="adv"&&$("adv_amount")&&' + IDLE); eq('المكتوب لسه موجود', await L.ev('[$("adv_amount").value,$("adv_reason").value]'), ['7500', 'سبب طويل']);
      await L.ev('advSend();0'); await L.until(LIST); eq('واتبعت مرة واحدة', L.saved.map(function (x) { return x.amount; }), [7500]);
      await L.ev(TAP); await L.until(ATT); eq('من القايمة برضه', await L.ev('LOADS'), 1);
    });
  },
  /** فرد أمن من غير «الإدارة الفنية»: التذكير بيفتح الحضور، وإشعار السلفة بيفتح السلف، وبيقدر يطلب. */
  guard: async function () {
    var prof = { job_title: 'فرد أمن', projects: [{ id: 'P1', name: 'موقع', role: 'member' }] };
    await Promise.all([run({ prof: prof }, async function (L) {
      eq('التذكير: الحضور في المسار الخفيف', await L.ev('[S.view,typeof openFull+typeof window.vgo,!!$("pushRow"),$("ltTabs").children.length]'), ['att', 'functionundefined', true, 3]);
      await openAdvTab(L); await L.ev('advOpen();$("adv_amount").value="900";$("adv_amount").oninput();$("adv_reason").value="ظرف";$("adv_reason").oninput();advSend();0'); await L.until(LIST + '&&ADV.list.length===2'); eq('طلب واحد', L.saved.length, 1);
    }), run({ prof: prof, url: '?go=x%3Aadv%2FADV-0003', ready: LIST }, async function (L) { eq('إشعار السلفة', await L.ev('S.view'), 'adv'); await L.ev(TAP); await L.until(ATT); eq('وبعده التذكير', await L.ev('S.view'), 'att'); }),
    run({ prof: prof, url: '?go=att' }, async function (L) { eq('go=att', await L.ev('S.view'), 'att'); })]);
  },
  /** البصمة لسه من غير رد وداس على التذكير: ما بيتلمسش حاجة، ومفيش بصمة تانية. */
  pending: async function () {
    var rec = null;
    await run({ api: function (f, a) { if (a.action === 'punch') { rec = { date: '2026-12-28', time: '09:00', mins: 540, type: 'in', siteId: 's1', siteName: 'موقع التجربة' }; return [{ ok: true, data: { time: '09:00', siteName: 'موقع التجربة', late: 0, now: { iso: new Date().toISOString() } } }, 4000]; } if (a.action === 'me') return [{ ok: true, data: Object.assign({}, X.ME, { today: rec ? [rec] : [], now: Object.assign({}, X.ME.now, { iso: new Date().toISOString() }) }) }, 30]; } }, async function (L) {
      await L.ev(FILE); await L.until('ATT_SENDING&&localStorage.hc_punch', 9000); for (var i = 0; i < 60 && !acts(L, 'punch'); i++) await wait(50); var me = acts(L, 'me');
      for (i = 0; i < 3; i++) { await L.ev(TAP); await wait(150); }
      eq('3 دوسات: لسه بيسجّل، ومفيش طلب ولا تحميل زيادة', [await L.ev('ATT_SENDING&&S.view==="att"&&!(' + IDLE + ')'), acts(L, 'me') - me, acts(L, 'punch'), await L.ev('LOADS')], [true, 0, 1, 1]);
      await L.ev('$("overlay").style.display="none";' + TAP); await wait(150); eq('وحتى لو الغطا اختفى', [await L.ev('ATT_SENDING'), acts(L, 'me') - me], [true, 0]);
      await L.until('!ATT_SENDING&&' + ATT, 12000); eq('اتسجّلت مرة واحدة والمحفوظ اتمسح', [acts(L, 'punch'), await L.ev('localStorage.hc_punch||""'), L.alerts], [1, '', []]);
    });
  },
  /** قفل التطبيق والبصمة من غير رد، وبعدها فتح من إشعار التذكير: بيعرف حالتها من رد me العادي. */
  doubt: async function () {
    var go = function (arrived) {
      var iso = Date.now(), pre = 'if(LOADS===1)localStorage.hc_punch=JSON.stringify({type:"in",who:' + JSON.stringify(X.PROFILE.email) + ',d:Date.now()-30000,srv:Date.now()-30000,shift:"",y:false,pos:[{lat:30.0001,lng:31.0001}]});';
      return run({ pre: pre, api: function (f, a) { if (a.action === 'me') return [{ ok: true, data: Object.assign({}, X.ME, { today: arrived ? [{ date: '2026-12-28', time: '09:00', mins: 540, type: 'in', siteId: 's1', siteName: 'موقع التجربة' }] : [], now: Object.assign({}, X.ME.now, { iso: new Date(Math.floor(Date.now() / 60000) * 60000 + 40000).toISOString() }) }) }, 30]; } }, async function (L) {
        eq(arrived ? 'وصلت: «اتسجّل» والمحفوظ اتمسح' : 'ما وصلتش: لسه محفوظة', [await L.ev('/اتسجّل الحضور 09:00/.test($("toast").textContent)'), !(await L.ev('localStorage.hc_punch||""'))], arrived ? [true, true] : [false, false]);
        eq('ولا بصمة اتبعتت لوحدها، وطلب me واحد', [acts(L, 'punch'), acts(L, 'me')], [0, 1]);
        await L.ev(TAP); await wait(300); await L.until(ATT); eq('دوسة تانية: برضه مفيش بصمة', [acts(L, 'punch'), L.alerts], [0, []]);
      });
    };
    await Promise.all([go(true), go(false)]);
  }
};
(async function () {
  var bad = 0, left = Object.keys(T).filter(function (k) { return !process.argv[2] || k === process.argv[2]; });
  await Promise.all([0, 1, 2].map(async function () { while (left.length) { var k = left.shift(); try { await T[k](); console.log('✔ ' + k); } catch (e) { bad++; console.log('✘ ' + k + '\n' + String(e.stack || e).slice(0, 1800)); } } }));
  console.log(bad ? '✘ ' + bad + ' فشل' : 'OK ' + n); process.exit(bad ? 1 : 0);
})();
