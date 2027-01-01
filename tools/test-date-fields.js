/**
 * node tools/test-date-fields.js [commit] [--ios] [--shots فولدر]
 * خانات التاريخ والوقت (date و time و month) في كل الشاشات، على 320 و 375 و 390، بالعربي (RTL) والإنجليزي.
 * المقياس: كل خانة جوه الكارت بتاعها وجوه الشاشة، والخانات اللي جنب بعض ما بتركبش على بعض، والصفحة ما بتتحركش بالعرض.
 * --ios: قواعد @supports (-webkit-touch-callout: none) (اللي بتشتغل على الآيفون والآيباد بس) بتتفك علشان Chrome يطبّقها.
 *   Chrome مش Safari: ده بيتأكد إن القاعدة نفسها ما بتبوّظش الترتيب، مش إنه بيقلّد غلطة Safari.
 * --sim-safari: بيقلّد غلطة Safari على الآيفون (خانة تاريخ/وقت appearance بتاعها مش none بتتحسب content-box، فـ width:100% + الحشو + الإطار بيطلعوا أعرض من مكانها).
 *   تقليد بس، مش Safari حقيقي، علشان نشوف الفرق قبل/بعد على Chrome.
 * Chrome مخفي ببروفايل مؤقت بيتمسح (chrome-lab.js)، وحساب وبيانات وهمية. مفيش أي اتصال بسيرفر حقيقي.
 */
var assert = require('assert'), fs = require('fs'), path = require('path'), X = require('./chrome-lab.js');
var argv = process.argv.slice(2), IOS = argv.indexOf('--ios') >= 0, SIM = argv.indexOf('--sim-safari') >= 0, si = argv.indexOf('--shots'), SHOTS = si >= 0 ? argv[si + 1] : '';
var REV = argv.filter(function (a, i) { return a[0] !== '-' && argv[i - 1] !== '--shots'; })[0] || '';
var IDLE = '$("overlay").style.display!=="flex"';

/** بيفك @supports (-webkit-touch-callout: none) { … } ويسيب اللي جواه. */
function unwrap(t) {
  var k = '@supports (-webkit-touch-callout: none) {', i;
  while ((i = t.indexOf(k)) >= 0) {
    var d = 0, j = i + k.length - 1;
    for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}' && --d === 0) break; }
    t = t.slice(0, i) + t.slice(i + k.length, j) + t.slice(j + 1);
  }
  return t;
}
var set = X.files(REV, IOS ? function (f, t) { return /\.html$/.test(f) ? unwrap(t) : t; } : null);

// نفس التركيبات اللي في الشاشات (منسوخة من السطر المذكور، من غير الأحداث). الكارت هو نفس .card بتاع التطبيق
var FIX = {
  'التقارير: من يوم / إلى يوم (attend.js:203)': '<div class="row"><div class="grow"><label>من يوم</label><input type="date" value="2026-12-01"></div><div class="grow"><label>إلى يوم</label><input type="date" value="2026-12-31"></div></div>',
  'إعدادات الحضور: الحضور / الانصراف (attend.js:699)': '<div class="row"><div class="grow"><label>الحضور</label><input type="time" value="08:00"></div><div class="grow"><label>الانصراف</label><input type="time" value="17:00"></div></div>',
  'مواعيد الموقع: من / لـ (attend.js:299)': '<div class="row" style="gap:8px"><label class="grow">من<input type="time" value="08:00"></label><label class="grow">لـ<input type="time" value="16:00"></label></div><label style="margin-top:8px;display:block">لو غيّرت المواعيد: تبدأ من يوم</label><input type="date" value="2027-01-03">',
  'يوم الحضور مع الأسهم (attend.js:16 / labor.js:104 / projrep.js:47)': '<div class="row"><button class="btn ghost round">›</button><input type="date" class="grow" value="2026-12-28"><button class="btn ghost round">‹</button></div>',
  'تصحيح الانصراف: الشهر + الوقت (attend.js:144, 162)': '<input type="month" value="2026-12"><div class="row" style="margin-top:8px"><div><label>وقت الانصراف</label><input type="time" value="17:00"></div><button class="btn small">حفظ</button></div>',
  'أيام الأسبوع بمواعيد (attend.js:733)': '<div class="row"><label style="margin:0"><input type="checkbox" style="width:auto" checked> <span>السبت</span></label><input type="time" value="08:00" class="grow"></div>',
  'بيانات الموظف: تاريخ التعيين (accounts.js:291)': '<div class="emp-two"><div><label>تاريخ التعيين</label><input type="date" value="2025-01-01"></div><div><label>كود</label><input value="E-1"></div></div>',
  'السيفتي: الشهر (safety.js:58)': '<div class="emp-two"><div><label style="margin-top:0">الشهر</label><input type="month" value="2026-12"></div><div><label style="margin-top:0">المشروع</label><select><option>كل المشروعات</option></select></div></div>',
  'الإعلانات: من يوم / لحد يوم (posts.js:91)': '<div class="post-dates"><div><label>من يوم</label><input type="date" value="2027-01-01"></div><div><label>لحد يوم</label><input type="date" value="2027-01-05"></div></div><label>يختفي من الرئيسية بعد يوم (اختياري)</label><input type="date">',
  'فلتر القوائم: من / إلى (v36-core.js:485)': '<div class="vbar"><input type="search" placeholder="بحث"><label>من<input type="date" value="2026-12-01"></label><label>إلى<input type="date" value="2026-12-31"></label><div class="vbtns"><button class="btn small">تصدير</button></div></div>',
  'الرواتب: الشهر في الشريط (v36-hr.js:309)': '<div class="vbar"><input type="month" value="2026-12"><select><option>الكل</option></select></div>',
  'تقرير المشروع: وقت التذكير (projrep.js:250)': '<div class="row"><input type="time" class="grow" value="09:00"><button class="btn small">حفظ</button></div>',
  'مأمورية/إجازة: ياخد يوم (v36-ext.js:265)': '<div class="row"><label class="grow">ياخد يوم<input type="date" value="2027-01-09"></label></div>',
  'المناقصات: ميعاد التقديم (tenders.js:166)': '<div class="tnf"><label>ميعاد التقديم</label><input type="date" value="2027-01-20"></div><div class="tnf"><label>اسم المناقصة</label><input value="ترميم"></div>',
  'أعمال اليوم: التاريخ (index.html:1617)': '<div class="row"><div class="grow"><label>التاريخ</label><input type="date" value="2026-12-28"></div><div class="grow"><label>المشروع</label><select><option>مشروع أ</option></select></div></div>',
  'آخر يوم / إذن (v36-perm.js:313, attend.js:424)': '<label>آخر يوم (اختياري)</label><input type="date"><input type="date" aria-label="آخر يوم عمل">'
};

var DT = 'input[type=date],input[type=time],input[type=month],input[type=datetime-local]';
/** بيقيس كل خانة تاريخ/وقت ظاهرة جوه sel. بيرجّع قايمة المشاكل. */
var MEASURE = function (sel) {
  return '(function(){' + (SIM ? 'document.querySelectorAll(' + JSON.stringify(DT) + ').forEach(function(i){if(getComputedStyle(i).appearance!=="none")i.style.boxSizing="content-box"});' : '') + 'var bad=[],W=innerWidth,q=[].slice.call(document.querySelectorAll(' + JSON.stringify(sel) + ' )).filter(function(i){return i.offsetParent});' +
    'q.forEach(function(i,n){var r=i.getBoundingClientRect(),c=(i.closest(".card,section,.sheet")||document.body).getBoundingClientRect();' +
    'if(r.left<c.left-.5||r.right>c.right+.5)bad.push(i.type+"#"+n+" بره الكارت "+[r.left,r.right,c.left,c.right].map(Math.round));' +
    'if(r.left<-.5||r.right>W+.5)bad.push(i.type+"#"+n+" بره الشاشة");if(r.height<36)bad.push(i.type+"#"+n+" قصيرة "+r.height);' +
    'q.forEach(function(j,m){if(m<=n)return;var s=j.getBoundingClientRect(),x=Math.min(r.right,s.right)-Math.max(r.left,s.left),y=Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top);if(x>1&&y>1)bad.push(i.type+"#"+n+" راكبة على #"+m)})});' +
    'if(document.documentElement.scrollWidth>W+1)bad.push("الصفحة بتتحرك بالعرض "+document.documentElement.scrollWidth);return {n:q.length,bad:bad}})()';
};

async function run(en) {
  var L = await X.lab({ set: set, api: function (u, b) {
    if (!/script\.google/.test(u)) return;
    var p = JSON.parse(b || '{}');
    if (p.action === 'leaves') return [{ ok: true, data: { year: '2026', balances: [{ year: '2026', annual: 21, used: 0, pending: 0, remaining: 21, email: 'e@x.co', name: 'موظف تجربة بإسم طويل شوية' }], leaves: [] } }, 5];
    if (/^leave/.test(p.action)) return [{ ok: true, data: {} }, 5];
  } });
  var out = { checked: [], fails: [], posts: [] };
  try {
    L.profile = Object.assign({}, X.PROFILE, { is_super_admin: true });
    L.me = Object.assign({}, X.ME, { leaveApprover: true, balance: { year: 2026, remaining: 21, used: 0, pending: 0, annual: 21, casualUsed: 0, casualMax: 6 } });
    await L.pre(X.SIGNED); if (en) await L.pre('localStorage.hc_lang="en"');
    var lang = en ? 'en' : 'ar';
    for (var w of [320, 375, 390]) {
      await L.send('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: true });
      // 1) تسجيل إجازة لموظف (الموارد البشرية)، الشاشة الحقيقية
      await L.go('?app=1'); await L.until('window.S&&document.querySelector("#app .feature")&&' + IDLE, 20000);
      await L.ev('go("leaves","hr");0'); await L.until('$("lvBody")&&$("lvBody").innerHTML&&' + IDLE, 15000);
      await L.ev('LV.tab="req";LV.add=true;lvRR();lvCount();0'); await L.until('$("lv_to")');
      var m = await L.ev(MEASURE('#lvBody ' + DT.split(',').join(',#lvBody ')));
      out.checked.push(['تسجيل إجازة لموظف', w, lang, m.n]); m.bad.forEach(function (b) { out.fails.push('تسجيل إجازة ' + w + ' ' + lang + ': ' + b); });
      if (SHOTS && w === 390 && !en) { if (SIM) await L.ev(MEASURE('#lvBody input')); await L.ev('$("lv_from").scrollIntoView({block:"center"});0'); await X.wait(300); await L.shot(path.join(SHOTS, 'leave-entry-390-ar.png')); }
      // الـ picker بيفتح، والقيمة بتتبعت بنفس الشكل
      var pk = await L.ev('(function(){try{$("lv_from").showPicker();return "ok"}catch(e){return e.name}})()'); if (pk !== 'ok' && !/NotAllowed/.test(pk)) out.fails.push('picker ' + w + ' ' + lang + ': ' + pk);
      if (w === 390) {
        await L.ev('$("lv_from").value="2027-01-10";$("lv_to").value="2027-01-12";lvCount();lvSubmit(true);0'); await L.until('/اتسجلت/.test($("toast").textContent)||/recorded|saved/i.test($("toast").textContent)', 8000).catch(function () { });
        L.posts.forEach(function (b) { var p = JSON.parse(b); if (p.action === 'leaveAdd') out.posts.push(p.leave.from + '..' + p.leave.to); });
      }
      // 2) طلب إجازة الموظف نفسه
      await L.ev('LV.tab="mine";LV.form=true;LV.add=false;LV.data=null;lvRR();0'); await L.until('$("lv_to")&&' + IDLE, 15000);
      m = await L.ev(MEASURE('#lvBody ' + DT.split(',').join(',#lvBody ')));
      out.checked.push(['طلب إجازة/مأمورية (الموظف)', w, lang, m.n]); m.bad.forEach(function (b) { out.fails.push('طلب إجازة ' + w + ' ' + lang + ': ' + b); });
      // 3) باقي التركيبات في كارت زي الشاشات
      for (var k in FIX) {
        await L.ev('$("app").innerHTML=' + JSON.stringify('<div class="card" id="fx">' + FIX[k] + '</div>') + ';0');
        m = await L.ev(MEASURE('#fx ' + DT.split(',').join(',#fx ')));
        out.checked.push([k, w, lang, m.n]); m.bad.forEach(function (b) { out.fails.push(k + ' ' + w + ' ' + lang + ': ' + b); });
      }
    }
    // 4) مسار الحضور الخفيف (light.html): الإجازات جوه الحضور
    for (var w2 of [320, 390]) {
      await L.send('Emulation.setDeviceMetricsOverride', { width: w2, height: 844, deviceScaleFactor: 1, mobile: true });
      await L.go(''); await L.until('document.querySelector(".pick2 button")', 20000); await X.wait(800);
      await L.ev('openAttend();0'); await L.until('window.A&&A.me&&' + IDLE, 15000);
      await L.ev('$("ltTabs").children[1].click();0'); await L.until('$("lvBody")&&$("lvBody").innerHTML&&' + IDLE, 15000);
      await L.ev('LV.form=true;lvRR();0'); await L.until('$("lv_to")');
      m = await L.ev(MEASURE('#lvBody ' + DT.split(',').join(',#lvBody ')));
      out.checked.push(['light.html: طلب إجازة', w2, lang, m.n]); m.bad.forEach(function (b) { out.fails.push('light ' + w2 + ' ' + lang + ': ' + b); });
    }
    out.errs = L.errs.slice(); out.alerts = L.alerts.slice();
  } finally { await L.close(); }
  return out;
}

(async function () {
  var all = [];
  for (var en of [false, true]) all.push(await run(en));
  var fails = [].concat.apply([], all.map(function (o) { return o.fails; })), n = 0;
  all.forEach(function (o) { o.checked.forEach(function (c) { if (!c[3]) fails.push('مفيش خانات ظاهرة: ' + c.join(' ')); n++; }); });
  console.log((REV || 'الشغل الحالي') + (IOS ? ' + قواعد الآيفون' : '') + (SIM ? ' + تقليد Safari' : '') + ': ' + n + ' شاشة×عرض×لغة');
  console.log('القيم اللي اتبعتت: ' + JSON.stringify(all.map(function (o) { return o.posts; })));
  all.forEach(function (o) { if (o.errs.length || o.alerts.length) fails.push('أخطاء: ' + o.errs.concat(o.alerts).join(' | ').slice(0, 400)); });
  all.forEach(function (o) { o.posts.forEach(function (p) { if (p !== '2027-01-10..2027-01-12') fails.push('شكل القيمة اتغيّر: ' + p); }); });
  if (fails.length) { console.log(fails.map(function (f) { return '✘ ' + f; }).join('\n')); process.exit(1); }
  console.log('✔ كل خانات التاريخ والوقت جوه الكارت، من غير ما تركب على بعض، والـ picker بيفتح، والقيم بنفس الشكل');
})().catch(function (e) { console.error(e); process.exit(1); });
