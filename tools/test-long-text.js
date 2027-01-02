/**
 * node tools/test-long-text.js [commit] [--ios] [--sim-safari] [--shots فولدر]
 * الإيميل الطويل والكلام الإنجليزي الطويل في الكروت (الموظفين، الحسابات والصلاحيات، الطلبات، فريق المشروع والمناقصة، العمالة)، على 320 و 375 و 390، بالعربي والإنجليزي.
 * المقياس: كل سطر كلام جوه الكارت بتاعه وجوه الشاشة، ومفيش كلام متقصوص بـ «…»، والصفحة ما بتتحركش بالعرض.
 * وفي كارت الموظف (الموارد البشرية) على الموبايل: الشارات في سطر لوحدها تحت الاسم والإيميل.
 * --ios: قواعد @supports (-webkit-touch-callout: none) بتتفك علشان Chrome يطبّقها (زي test-date-fields.js).
 * --sim-safari: بيقلّد Safari أقدم من iOS 15.4 (مش بيفهم overflow-wrap:anywhere ولا :has)، بيشيلهم من الـ CSS.
 *   تقليد بس، مش Safari حقيقي: المطلوب إن الإيميل برضه ما يطلعش بره الكارت (الشارات ممكن تفضل جنبه).
 * Chrome مخفي ببروفايل مؤقت بيتمسح (chrome-lab.js)، وحساب وبيانات وهمية. مفيش أي اتصال بسيرفر حقيقي.
 */
var fs = require('fs'), path = require('path'), X = require('./chrome-lab.js');
var argv = process.argv.slice(2), IOS = argv.indexOf('--ios') >= 0, SIM = argv.indexOf('--sim-safari') >= 0, si = argv.indexOf('--shots'), SHOTS = si >= 0 ? argv[si + 1] : '';
var REV = argv.filter(function (a, i) { return a[0] !== '-' && argv[i - 1] !== '--shots'; })[0] || '';
var IDLE = '$("overlay").style.display!=="flex"';

function unwrap(t) {
  var k = '@supports (-webkit-touch-callout: none) {', i;
  while ((i = t.indexOf(k)) >= 0) {
    var d = 0, j = i + k.length - 1;
    for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}' && --d === 0) break; }
    t = t.slice(0, i) + t.slice(i + k.length, j) + t.slice(j + 1);
  }
  return t;
}
/** Safari قديم: overflow-wrap:anywhere مش مفهوم (بيتشال)، وأي قاعدة فيها :has( بتتشال كلها. */
function oldSafari(t) {
  t = t.replace(/overflow-wrap:\s*anywhere\s*;?/g, '');
  return t.replace(/[^{}]*:has\([^{}]*\{[^{}]*\}/g, '');
}
var set = X.files(REV, function (f, t) { if (!/\.html$/.test(f)) return t; if (IOS) t = unwrap(t); if (SIM) t = oldSafari(t); return t; });

var EM = 'mohamed.abdelrahman.elsayed.hr@egyrestorer.com', EM2 = 'a.very.long.employee.email.address.without.breaks@egyrestorer-heritage.com';
var LAT = 'Mohamed Abdelrahman Elsayed Mahmoud', LONG = 'InternationalHeritageConservationConsultants-Cairo';
// حسابات وهمية للـ staffLine وقايمة «حسابات مش في قايمة الحضور»
var USERS = [
  { id: 'u1', email: EM, full_name: 'محمد عبد الرحمن السيد محمود', status: 'active', attendance_required: true, is_super_admin: false, departments: ['hr'], roles: [{ id: 'hr', role: 'employee' }], projects: [{ id: 'p1', name: 'ترميم قصر الأمير طاز', role: 'member' }], job_title: 'أخصائي موارد بشرية' },
  { id: 'u2', email: EM2, full_name: LAT, status: 'active', attendance_required: true, is_super_admin: false, departments: ['siteeng'], roles: [{ id: 'siteeng', role: 'employee' }], projects: [], job_title: 'Site Engineer' },
  { id: 'u3', email: 'x.' + EM2, full_name: LAT + ' Junior', status: 'pending', attendance_required: true, is_super_admin: false, departments: ['restoration'], roles: [], projects: [], job_title: '' }
];
var EMPS = [
  { email: EM, name: 'محمد عبد الرحمن السيد محمود', role: 'employee', active: true },
  { email: EM2, name: LAT, role: 'employee', active: true, hours: 8 },
  { email: 'short@x.co', name: 'علي', role: 'employee', active: true }
];
var DEVS = [{ email: EM, has: true, devName: 'Android K' }, { email: EM2, has: true, devName: 'Android SM-A546E', hasPc: true, pcName: 'كمبيوتر Windows' }, { email: 'short@x.co', has: true, devName: 'iPhone' }];
var LASTS = {}; LASTS[EM] = '2027-01-31'; LASTS[EM2] = '2027-02-15';

// نفس التركيبات اللي في الشاشات (منسوخة من السطر المذكور)، بكلام طويل
var FIX = {
  'ملف الموظف: الاسم والإيميل (attend.js:375)': '<div class="row"><div class="grow"><h2 class="nt" style="margin:0">' + LAT + '</h2><div class="muted" dir="ltr" style="text-align:right">' + EM2 + '</div></div><button class="btn ghost small">قفل</button></div>',
  'صفحة الحضور بتاعتي (attend-me.js:422)': '<div class="row"><div class="grow"><h2>' + LAT + '</h2><div class="muted" dir="ltr" style="text-align:right">' + EM2 + '</div></div></div>',
  'طلب إجازة مستني (attend-leaves.js:247)': '<div class="entry"><div class="row"><b class="grow">' + LAT + '</b><span class="chip">اعتيادي — 3 أيام</span></div><div class="muted"><b>Senior Conservation Architect</b> · الترميم · <span class="nt">🏗 ' + LONG + '</span></div><div class="muted">10 يناير → 12 يناير · اتطلب 2027-01-02</div><div>' + EM2 + ' ' + LONG + '</div></div>',
  'سجل الإجازات (attend-leaves.js:265)': '<div class="entry"><div class="row"><span class="chip ok">اتوافق</span><b class="grow">' + LAT + '</b><span>اعتيادي — 3 أيام</span></div><div class="muted">10 يناير → 12 يناير · ' + LONG + '</div></div>',
  'السلفة (attend-adv.js:89)': '<div class="entry"><div class="row"><span class="chip warn">قيد المراجعة</span><b class="grow">5,000 ج</b><small class="muted" dir="ltr">ADV-2027-000123-' + LONG + '</small></div><div class="muted">السبب: ' + LONG + ' ' + EM2 + '</div></div>',
  'فريق المشروع (accounts.js:314)': '<div class="emp-row"><b class="grow nt">' + LAT + ' ' + LONG + '</b><span class="chip sel">مدير المشروع</span></div>',
  'فريق العطاء (tenders.js:379)': '<div class="vpr"><span class="vav">MA</span><span class="grow"><b class="nt">' + LAT + ' ' + LONG + '</b></span><button class="btn ghost round">✕</button></div>',
  'العمالة: العامل في السيفتي (safety.js:149)': '<div class="list-item" style="cursor:default;background:var(--sel);margin:0"><div class="grow"><b class="nt">' + LAT + ' ' + LONG + '</b><div class="muted">' + EM2 + '</div></div><button class="btn ghost small">تغيير</button></div>',
  'قايمة الحساب (ui.js:56)': '<div class="login-box"><h2 class="nt">' + LAT + '</h2><div><span class="chip sel">Senior Conservation Architect</span></div><div class="muted nt" dir="ltr">' + EM2 + '</div></div>',
  'التعيينات: جدول (v36-hr.js:139)': '<div class="vtw"><table class="vt"><thead><tr><th>الاسم</th><th>الوظيفة</th></tr></thead><tbody><tr><td data-l="الاسم"><b class="nt">' + LAT + '</b><div class="muted" dir="ltr" style="text-align:right">' + EM2 + '</div></td><td data-l="الوظيفة"><span class="nt">' + LONG + '</span></td></tr></tbody></table></div>',
  'ملف الموظف: البيانات الأساسية (v36-hr.js:245)': '<dl class="vkv"><div><dt>الإيميل</dt><dd><span class="nt" dir="ltr">' + EM2 + '</span></dd></div><div><dt>الوظيفة</dt><dd><span class="nt">' + LONG + '</span></dd></div></dl>'
};

/** بيقيس كل كلام ظاهر جوه الكروت. بيرجّع {n, bad}. */
var MEASURE = function (sel) {
  return '(function(){scrollTo(0,0);document.scrollingElement.scrollLeft=0;var bad=[],W=innerWidth,n=0,cards=[].slice.call(document.querySelectorAll(' + JSON.stringify(sel) + ')).filter(function(c){return c.offsetParent});' +
    'cards.forEach(function(c,k){var cr=c.getBoundingClientRect(),w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT),t;' +
    'while((t=w.nextNode())){if(!t.data.trim()||!t.parentElement.offsetParent)continue;var g=document.createRange();g.selectNodeContents(t);[].forEach.call(g.getClientRects(),function(r){if(!r.width)return;n++;' +
    'if(r.left<cr.left-.5||r.right>cr.right+.5)bad.push("كارت#"+k+" «"+t.data.trim().slice(0,30)+"» بره الكارت "+[r.left,r.right,cr.left,cr.right].map(Math.round));' +
    'if(r.left<-.5||r.right>W+.5)bad.push("كارت#"+k+" «"+t.data.trim().slice(0,30)+"» بره الشاشة")});' +
    'var e=t.parentElement,s=getComputedStyle(e);if(s.textOverflow==="ellipsis"&&e.scrollWidth>e.clientWidth+1)bad.push("كارت#"+k+" «"+t.data.trim().slice(0,30)+"» متقصوص بـ …")}});' +
    'if(document.documentElement.scrollWidth>W+1)bad.push("الصفحة بتتحرك بالعرض "+document.documentElement.scrollWidth);return {n:n,cards:cards.length,bad:bad}})()';
};
/** كارت الموظف: الشارات تحت الاسم والإيميل (مش جنبهم). */
var BADGES = '(function(){var bad=[];[].forEach.call(document.querySelectorAll("#empList .list-item"),function(li,k){var g=li.querySelector(".grow"),ch=li.querySelectorAll(":scope>.chip");if(!g||!ch.length)return;var gb=g.getBoundingClientRect().bottom;' +
  '[].forEach.call(ch,function(c){if(c.getBoundingClientRect().top<gb-1)bad.push("موظف#"+k+" الشارة «"+c.textContent+"» جنب الاسم مش تحته")})});return bad})()';

async function run(en) {
  var L = await X.lab({ set: set, api: function (u) {
    var f = u.split('/').pop().split('?')[0];
    if (f === 'staff_directory') return [USERS, 5];
  } });
  var out = { checked: [], fails: [] };
  try {
    L.profile = Object.assign({}, X.PROFILE, { is_super_admin: true });
    await L.pre(X.SIGNED); if (en) await L.pre('localStorage.hc_lang="en"');
    var lang = en ? 'en' : 'ar';
    await L.go('?app=1'); await L.until('window.S&&document.querySelector("#app .feature")&&window.attEmpList&&window.accUserCard&&' + IDLE, 20000); await X.wait(1500);
    /** بيحط الكارت ويقيسه. لو التطبيق رسم الصفحة تاني في النص، بيحطه تاني. */
    var put = async function (js, sel) { var r; for (var t = 0; t < 4; t++) { await L.ev(js + ';0'); r = await L.ev(MEASURE(sel)); if (r.cards) return r; await X.wait(400); } return r; };
    for (var w of [320, 375, 390]) {
      await L.send('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: true });
      // 1) إدارة ملفات الموظفين: القايمة الحقيقية (attEmpList) ببيانات وهمية
      await L.ev('STAFF.list=' + JSON.stringify(USERS) + ';STAFF.by={};STAFF.list.forEach(function(u){STAFF.by[u.email]=u});' +
        'A.admin={employees:' + JSON.stringify(EMPS) + ',devices:' + JSON.stringify(DEVS) + ',lasts:' + JSON.stringify(LASTS) + ',settings:A.me&&A.me.settings||{},sites:[]};A.empF=A.empF||{q:""};' +
        '0');
      var m = await put('$("app").innerHTML=\'<div id="empList"></div>\';attEmpList()', '#empList .list-item'), b = SIM ? [] : await L.ev(BADGES);
      out.checked.push(['إدارة ملفات الموظفين', w, lang, m.cards]); m.bad.concat(b).forEach(function (x) { out.fails.push('الموظفين ' + w + ' ' + lang + ': ' + x); });
      if (SHOTS && w === 390) { await X.wait(200); await L.shot(path.join(SHOTS, 'hr-employees-390-' + lang + (SIM ? '-oldsafari' : '') + '.png')); }
      // 2) الحسابات والصلاحيات: الكارت الحقيقي (accUserCard)
      m = await put('$("app").innerHTML=\'<div class="card" id="fx">\'+' + JSON.stringify(USERS) + '.map(function(u){u=Object.assign({},u,{departments:u.roles});return accUserCard(u,u.status==="pending")}).join("")+\'</div>\'', '#fx .entry');
      out.checked.push(['الحسابات والصلاحيات', w, lang, m.cards]); m.bad.forEach(function (x) { out.fails.push('الحسابات ' + w + ' ' + lang + ': ' + x); });
      // 3) باقي التركيبات في كارت زي الشاشات
      for (var k in FIX) {
        m = await put('$("app").innerHTML=' + JSON.stringify('<div class="card" id="fx">' + FIX[k] + '</div>'), '#fx, #fx .entry, #fx .list-item, #fx .vt tr');
        out.checked.push([k, w, lang, m.cards]); m.bad.forEach(function (x) { out.fails.push(k + ' ' + w + ' ' + lang + ': ' + x); });
      }
    }
    // 4) مسار الحضور الخفيف (light.html): نفس الكروت اللي بتظهر فيه (الحضور بتاعي، الإجازات، السلف)
    await L.go(''); await L.until('document.querySelector(".pick2 button")', 20000); await X.wait(800);
    for (var w2 of [320, 390]) {
      await L.send('Emulation.setDeviceMetricsOverride', { width: w2, height: 844, deviceScaleFactor: 1, mobile: true });
      for (var k2 of Object.keys(FIX).filter(function (x) { return /attend-me|attend-leaves|attend-adv/.test(x); })) {
        m = await put('document.getElementById("app").innerHTML=' + JSON.stringify('<div class="card" id="fx">' + FIX[k2] + '</div>'), '#fx, #fx .entry');
        out.checked.push(['light.html: ' + k2, w2, lang, m.cards]); m.bad.forEach(function (x) { out.fails.push('light ' + k2 + ' ' + w2 + ' ' + lang + ': ' + x); });
      }
    }
    out.errs = L.errs.slice(); out.alerts = L.alerts.slice();
  } finally { await L.close(); }
  return out;
}

(async function () {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  var all = [];
  for (var en of [false, true]) all.push(await run(en));
  var fails = [].concat.apply([], all.map(function (o) { return o.fails; })), n = 0;
  all.forEach(function (o) { o.checked.forEach(function (c) { if (!c[3]) fails.push('مفيش كروت ظاهرة: ' + c.join(' ')); n++; }); });
  console.log((REV || 'الشغل الحالي') + (IOS ? ' + قواعد الآيفون' : '') + (SIM ? ' + تقليد Safari قديم' : '') + ': ' + n + ' شاشة×عرض×لغة');
  all.forEach(function (o) { if (o.errs.length || o.alerts.length) fails.push('أخطاء: ' + o.errs.concat(o.alerts).join(' | ').slice(0, 400)); });
  if (fails.length) { console.log(fails.map(function (f) { return '✘ ' + f; }).join('\n')); process.exit(1); }
  console.log('✔ كل الإيميلات والكلام الطويل جوه الكارت، ومفيش حاجة متقصوصة' + (SIM ? '' : '، وشارات الموظف تحت اسمه على الموبايل'));
})().catch(function (e) { console.error(e); process.exit(1); });
