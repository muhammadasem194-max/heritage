/**
 * node tools/test-tech-access.js [دور …]
 * «الإدارة الفنية» وكارت «الموجودين النهارده» وحضور الموقع في كل الشاشات و«صور التوثيق» والتسجيل المستقل (العمالة والسيفتي): كل دور × مشروعين، على مقاس 390×844، في Chrome مخفي ببروفايل مؤقت.
 * سيرفر الحضور والدرايف هنا هو Code.js الحقيقي على ملفات في الذاكرة (من مستودع السيرفر: HC_SERVER). ردود قاعدة البيانات وهمية بنفس قواعد phase29،
 * وقواعد البيانات نفسها متجربة لوحدها في supabase/phase29_test.sql.
 */
var assert = require('assert'), fs = require('fs'), path = require('path'), X = require('./chrome-lab.js');
var SRV = process.env.HC_SERVER || path.join(X.root, '../../heritage-server/technical-access'), tf = path.join(SRV, 'tests/tech-access.test.js');
var W = new Function('require', 'process', '__dirname', fs.readFileSync(tf, 'utf8').split('// ---- القراية')[0] + ';return { world: world, users: users };')(function (m) { return require(m[0] === '.' ? path.join(SRV, 'tests', m) : m); }, { argv: [], env: {} }, path.join(SRV, 'tests'));
// [الإدارة الفنية، صور X، صور Y، كارت X، كارت Y، يشوف X، يشوف Y]. نفس نتيجة phase29_test.sql
var M = { owner: [1, 2, 2, 1, 1, 1, 1], board: [1, 1, 1, 1, 1, 1, 1], bbuy: [1, 1, 1, 1, 1, 1, 1], pmx: [1, 0, 0, 1, 0, 1, 0], pmy: [1, 0, 0, 0, 1, 0, 1], hr: [1, 0, 0, 0, 0, 1, 1], head: [1, 0, 0, 1, 1, 1, 1],
  tech: [1, 2, 0, 0, 0, 1, 0], eng: [1, 1, 1, 0, 0, 1, 1], sup: [1, 0, 0, 0, 0, 1, 0], exec: [1, 0, 0, 0, 0, 1, 0], plain: [0, 0, 0, 0, 0, 0, 0], lead: [0, 0, 0, 0, 0, 0, 0], safe: [0, 0, 0, 0, 0, 0, 0],
  pmxy: [1, 0, 0, 1, 0, 1, 0], pmxyt: [1, 0, 0, 1, 0, 1, 1], buy: [1, 0, 0, 0, 0, 1, 1], buym: [1, 0, 0, 0, 0, 1, 1], fin: [1, 0, 0, 0, 0, 0, 0], hre: [1, 0, 0, 0, 0, 0, 0] };
// أسماء عمالة النهارده وامبارح في المشروعين: أي ظهور لاسم «سر» عند حد مش من حقه = تسريب
var DAY = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }), YDAY = new Date(Date.parse(DAY) - 864e5).toISOString().slice(0, 10), LAB = function (p) { return ['1', '2', '3'].map(function (i) { return { n: 'سر' + p + i, j: 'نجار', c: '', d: true }; }); };
var CHOICE = 'document.querySelector(".pick2 button")', IDLE = '$("overlay").style.display!=="flex"', HOME = 'document.querySelector("#app .feature")&&window.V&&V.ready&&' + IDLE, NM = { PX: 'مشروع أ', PY: 'مشروع ب' };
var n = 0, SHOT = process.env.SHOT;
function user(k) { return W.users.filter(function (u) { return u.email === k + '@x.co'; })[0]; }
function reply(L, u, body) {
  var k = L.role, m = M[k], me = user(k), a = JSON.parse(body || '{}');
  if (/script\.google/.test(u)) {
    var p = Object.assign({}, a); delete p.dev; L.acts.push(a.action + (a.action === 'drive' ? ':' + p.op : ''));
    try { return [{ ok: true, data: L.w.s.call(k + '@x.co', a.action, p) }, 5]; } catch (e) { return [{ ok: false, error: e.message }, 5]; }
  }
  var f = u.split('/').pop().split('?')[0]; L.rpcs.push(f);
  var prof = { id: k, email: k + '@x.co', full_name: 'حساب ' + k, status: L.st || 'active', attendance_required: true, is_super_admin: !!me.is_super_admin, all_projects: !!me.all_projects, departments: me.departments || [], projects: (me.projects || []).map(function (x) { return { id: x.id, name: NM[x.id], role: x.role, open: x.open, unread: 0 }; }), labor_lead: me.labor_lead || [], safety_lead: me.safety_lead || [], tech: me.tech, pending_count: 0, unread: 0 };
  if (f === 'my_profile') return L.down1 ? [{ message: 'x' }, 5, 500] : [prof, 5];
  if (/^my_notifications|^posts_list/.test(f)) return [f[0] === 'm' ? [] : { can_post: false, posts: [] }, 5];
  // العمالة (sees_labor و labor_range في phase29): مدير المشروع واللي بيسجّل، والموارد البشرية من غير النهارده
  var mgr = (me.projects || []).some(function (x) { return x.id === a.p_project && x.role === 'manager'; }), recs = mgr || (me.labor_lead || []).indexOf(a.p_project) >= 0, all = !!me.tech.all || (me.departments || []).some(function (d) { return d.id === 'projects' && d.role === 'admin'; }); // رئيس القطاع: عرض بس في كل المشروعات (phase32b)
  var hrs = !!me.is_super_admin || (me.departments || []).some(function (d) { return d.id === 'hr' && d.role === 'admin'; }), NO = function (t) { return [{ message: t }, 5, 400]; };
  if (f === 'labor_day') return recs || all ? [{ saved: true, workers: LAB(a.p_project), note: '', can_save: recs, lead: null, team: mgr ? [] : null, known: LAB(a.p_project), at: DAY + 'T08:00:00Z', by: 'س' }, 5] : NO('أسماء العمالة لمدير المشروع ومسؤول تسجيلها بس');
  if (f === 'labor_range') return recs || all || hrs ? [[{ day: YDAY, workers: [{ n: 'قديم' + a.p_project, j: 'نجار', c: '', d: true }] }].concat(recs || all ? [{ day: DAY, workers: LAB(a.p_project) }] : []), 5] : NO('العمالة لمدير المشروع');
  if (f === 'labor_projects') return hrs || me.all_projects && (me.departments || []).some(function (d) { return d.id === 'projects' && d.role === 'admin'; }) ? [[{ id: 'PX', name: NM.PX }, { id: 'PY', name: NM.PY }], 5] : NO('not allowed');
  if (f === 'save_labor') { if (!recs) return NO('تسجيل العمالة لمدير المشروع'); L.saved = a; return [true, 5]; }
  if (f === 'company_workers_list') return recs || hrs || (me.labor_lead || []).length || (me.projects || []).some(function (x) { return x.role === 'manager'; }) ? [[{ id: 7, n: 'عامل الشركة', j: 'حداد', c: 'C7', active: true, p: '' }], 5] : NO('x');
  var hd = me.all_projects && (me.departments || []).some(function (d) { return d.id === 'projects' && d.role === 'admin'; });
  if (f === 'cases_list') return [hd || (me.safety_lead || []).indexOf('PY') >= 0 ? ['PX', 'PY'].filter(function (p) { return hd || p === 'PY'; }).map(function (p) { return { id: 'c' + p, kind: 'violation', status: 'approved', project: p, project_name: NM[p], day: DAY, worker: { n: 'مخالف' + p, j: 'نجار', c: '' }, name: 'مخالف' + p, title: 'خوذة', note: '', photos: [], can_punish: hd }; }) : [], 5];
  if (f === 'case_people') return (me.safety_lead || []).indexOf(a.p_project) >= 0 || mgr || hd ? [{ lead: null, staff: [{ id: 'sup', n: 'موظف', j: '', mgr: false }], workers: [{ n: 'عامل', j: 'نجار', c: '' }] }, 5] : NO('x');
  if (f === 'add_violation') { L.viol = a; return (me.safety_lead || []).indexOf(a.p_project) >= 0 ? [true, 5] : NO('x'); }
  if (!m[0]) return [{ message: 'الحساب ده مش مفعّل' }, 5, 400]; // v36_active بترفض
  if (f === 'v36_site_today') return m[a.p_project === 'PX' ? 3 : 4] ? [{ day: '2026-12-29', saved: true, staff: [{ id: 'pmx', n: 'س', job: '', role: 'manager' }, { id: 'sup', n: 'ص', job: '', role: 'member' }], workers: [{ n: 'ع1' }, { n: 'ع2' }, { n: 'ع3' }] }, 5] : [{ message: 'الموجودين النهارده لمدير المشروع بس' }, 5, 400];
  return [{ v36_load: { records: [{ _k: 'iss', id: 'ISS-1', project: 'PX', name: 'ملاحظة', type: 'ملاحظة جودة', status: 'مفتوح', priority: 'متوسطة', date: '2026-12-28', by: 'zz' }, { _k: 'log', id: 'LOG-1', project: 'PX', date: DAY, status: 'قيد المراجعة', summary: 'شغل', by: 'zz' }], access: [{ project: 'PX', user: 'sup', role: 'fore' }, { project: 'PX', user: 'exec', role: 'sup' }, { project: 'PX', user: 'tech', role: 'toe' }, { project: 'PY', user: 'pmxyt', role: 'sup' }, { project: 'PY', user: 'pmxy', role: 'sup' }], settings: {} },
    v36_people: { users: W.users.map(function (x) { var i = x.email.split('@')[0]; return { id: i, n: 'حساب ' + i, on: true, sup: !!x.is_super_admin, deps: x.departments || [], projs: (x.projects || []) }; }), workers: [] },
    v36_proj_list: [{ id: 'PX', name: NM.PX }, { id: 'PY', name: NM.PY }], v36_bq_all: {}, my_perms: null, admin_users: [], report_remind_get: { can_edit: true } }[f] || (f === 'my_perms' ? null : []), 5];
}
async function role(L, k) {
  var m = M[k], me = user(k), rb = ((me.labor_lead || []).length ? 1 : 0) + ((me.safety_lead || []).length ? 1 : 0), eq = function (t, a, b) { assert.deepStrictEqual(a, b, k + ': ' + t); n++; }, blocked = !m[0];
  L.role = k; L.w = W.world(); L.acts = []; L.rpcs = [];
  var reset = async function () { await L.go('logo.svg'); await L.ev('new Promise(function(r){localStorage.clear();sessionStorage.clear();localStorage.hc_sb=' + JSON.stringify(JSON.stringify({ access: 'fake', refresh: 'fake', exp: 4e12, email: k + '@x.co' })) + ';localStorage.hc_dev="d' + 'a'.repeat(24) + '";r()})'); L.errs.length = L.alerts.length = 0; L.rpcs.length = 0; };
  await reset();
  // شاشة الاختيار، أول فتح للحساب على الجهاز
  await L.go(); await L.until(CHOICE); await L.until('tech()!==null'); await L.until('ASKED&&document.querySelectorAll(".pick2 button").length===' + (blocked ? 1 + rb : 2)); n++;
  eq('زرار الإدارة الفنية', await L.ev('[].some.call(document.querySelectorAll(".pick2 button"),function(b){return /الإدارة الفنية/.test(b.textContent)})'), !blocked);
  if (SHOT) await L.shot(path.join(SHOT, k + '-choice.png'));
  L.acts.length = 0; await L.go();
  if (blocked && !rb) { // موظف مالوش حاجة تانية: على الحضور على طول، وزرار الخروج ظاهر، والرجوع لشاشة الاختيار
    await L.until('window.S&&S.view==="att"&&window.A&&A.me&&document.getElementById("attBody")&&' + IDLE); eq('فتح مباشر على الحضور: زرار الخروج', await L.ev('$("acctBtn").getClientRects().length>0&&$("acctBtn").textContent'), 'خروج'); await L.ev('$("backBtn").click();0');
  } else { await L.until(CHOICE); await wait(1000); eq('بيفتح على شاشة الاختيار', await L.ev('S.view'), 'home'); eq('ومن غير طلب الحضور', L.acts, []); }
  await L.until(CHOICE); eq('الفتح التاني من غير أي طلب', await L.ev('document.querySelectorAll(".pick2 button").length'), blocked ? 1 + rb : 2);
  if (blocked) {
    var data = function () { return L.rpcs.filter(function (f) { return !/^my_profile$/.test(f); }); };
    var LAND = CHOICE + '&&!/app=|lt=|go=/.test(location.search)&&!window.V.T';
    await L.go('?app=1'); await wait(300); await L.until(LAND); eq('اللينك المباشر مش بيحمّل بيانات', data(), []);
    await L.ev('sessionStorage.v36_p="p/PX/photos";localStorage.hc_ui=JSON.stringify({view:"project",projectId:"PX",mode:"before"})'); await L.go('?app=1'); await wait(300); await L.until(LAND); eq('آخر صفحة محفوظة', data(), []);
    eq('والمحفوظ اتمسح', await L.ev('!sessionStorage.v36_p&&!localStorage.hc_ui'), true);
    await L.ev('localStorage.removeItem("hc_tech")'); L.alerts.length = 0; await L.go('?go=x:p/PX'); await wait(300); await L.until(LAND); eq('إشعار مشروع: رسالة', /مش مفتوحة لحسابك/.test(L.alerts.join()), true); eq('ومن غير بيانات', data(), []);
    L.alerts.length = 0; await L.go('?go=projects'); await wait(200); await L.until(LAND); eq('وبالعلامة المحفوظة كمان', L.alerts.length, 1);
    await L.go('?go=leaves'); await wait(300); await L.until('window.S&&S.view==="leaves"&&document.getElementById("lvBody")', 15000); eq('الإجازات بتفتح في المسار الخفيف', await L.ev('!window.V.T&&$("fullBtn").classList.contains("hide")'), true);
    await L.go('#odf=abc'); await wait(300); await L.go('?x=2#od=abc'); await wait(300); await L.until(CHOICE); eq('لينك ملف', data(), []);
    await L.ev('openAttend();0'); await L.until('S.view==="att"&&$("attBody")&&A.me&&' + IDLE); eq('الحضور شغال ومن غير زرار الإدارة الفنية', await L.ev('$("fullBtn").classList.contains("hide")&&getComputedStyle($("fullBtn")).display'), 'none');
    await L.ev('history.back();0'); await wait(500); await L.until(CHOICE + '&&!window.V.T'); n++;
    // التسجيل المستقل من غير «الإدارة الفنية»
    var NAV = '["side","bar","menuBtn"].some(function(i){return getComputedStyle($(i)).display!=="none"})', only = function () { return data().filter(function (f) { return !/^(staff_directory|labor_day|labor_range|save_labor|company_workers_list|cases_list|case_people|add_violation|my_notifications)$/.test(f); }); };
    if ((me.labor_lead || []).length) {
      await L.ev('[].filter.call(document.querySelectorAll(".pick2 button"),function(b){return /تسجيل العمالة/.test(b.textContent)})[0].click();0'); await L.until('window.V&&V.T&&S.view==="labor"&&LB.data&&' + IDLE, 15000);
      eq('العمالة: مفيش قوايم', await L.ev(NAV), false); if (SHOT) await L.shot(path.join(SHOT, k + '-labor.png'));
      await L.ev('LB.how="hand";laborRR();$("lb_n").value="عامل جديد";laborAdd();laborSave();0'); await L.until('!LB.dirty&&' + IDLE); eq('اتسجّل', L.saved.p_project + '|' + L.saved.p_workers.map(function (w) { return w.n; }).join(), 'PX|سرPX1,سرPX2,سرPX3,عامل جديد');
      await L.ev('LB.tab="month";renderLabor();0'); await L.until('LB.rep&&' + IDLE); eq('كشف الشهر', await L.ev('/قديمPX/.test($("app").innerText)'), true);
      L.alerts.length = 0; await L.ev('go("projects");0'); await wait(300); await L.until(CHOICE + '&&!window.V.T'); eq('أي شاشة تانية بترجّعه من غير رسالة', L.alerts, []);
      await L.go('?go=labor'); await L.until('window.V&&V.T&&S.view==="labor"&&LB.data&&' + IDLE, 15000); await L.ev('goBack();0'); await wait(300); await L.until(CHOICE + '&&!window.V.T'); eq('الإشعار والرجوع', L.alerts, []);
    } else { L.alerts.length = 0; await L.go('?go=labor'); await wait(300); await L.until(LAND, 15000); eq('العمالة مقفولة على غير المكلّف', L.alerts.length, 1); }
    await L.go('?go=safety'); await L.until('window.V&&V.T&&S.view==="safety"&&SF.data&&' + IDLE, 15000); eq('المخالفات بتفتح، والتسجيل للمسؤول بس', await L.ev('/تسجيل مخالفة/.test($("app").innerText)'), !!(me.safety_lead || []).length); eq('والقوايم مقفولة', await L.ev(NAV), false);
    if ((me.safety_lead || []).length) {
      if (SHOT) await L.shot(path.join(SHOT, k + '-safety.png'));
      eq('صورة المخالفة بتترفع للدرايف', await L.ev('api("safetyFolder","PX").then(function(d){return api("uploadPhoto","v1.jpg",d.folder,"/9j/4AAQ",false)}).then(function(f){return SB.rpc("add_violation",{p_project:"PX",p_photos:[{f:f}]})}).then(function(){return "ok"},function(e){return e.message})'), 'ok');
      eq('في فولدر السيفتي', L.w.f[L.viol.p_photos[0].f].parents[0], 'saf');
    }
    await L.ev('vgo("p/PX");0'); await wait(300); await L.until(CHOICE + '&&!window.V.T'); eq('ومفيش أي بيانات مشروعات', only(), []);
    eq('ولا أي بيانات وصلت في الآخر', data().filter(function (f) { return /^v36_|sector_people|project_chat/.test(f); }), []);
  } else {
    await L.go('?app=1'); await L.until(HOME, 15000); L.toast = '';
    for (var pi = 0; pi < 2; pi++) {
      var pid = ['PX', 'PY'][pi], ph = m[1 + pi], card = m[3 + pi], see = m[5 + pi], q = JSON.stringify(pid);
      await L.ev('vgo("p/' + pid + '");0'); await L.until('S.view==="x"&&' + IDLE); if (card && see) await L.until('/3 عامل/.test($("app").innerText)');
      var r = await L.ev('(function(){var t=$("app").innerText,k=[].map.call(document.querySelectorAll(".vk-i"),function(b){return b.innerText});return {card:k.some(function(x){return /الموجودين النهارده/.test(x)}),n:(k.filter(function(x){return /الموجودين النهارده/.test(x)})[0]||"").replace(/\\s+/g," "),photos:k.some(function(x){return /صور التوثيق/.test(x)}),shots:/صور التوثيق أثناء/.test(t),tab:vPTabs(' + q + ').some(function(x){return x[0]==="photos"}),lv:vR.tab(' + q + ',"photos"),deny:/للمتعيّنين عليه بس/.test(t)}})()');
      if (SHOT) await L.shot(path.join(SHOT, k + '-' + pid + '.png'));
      eq(pid + ' كارت الموجودين', r.card, !!(card && see)); if (card) eq(pid + ' الرقم من السيرفر', /2 موظف · 3 عامل/.test(r.n), true);
      eq(pid + ' كارت الصور والعدد', [r.photos, r.shots, r.tab], [!!ph, !!ph, !!ph]); eq(pid + ' مستوى الصور', Math.min(r.lv, ph === 2 ? 2 : 1), ph); eq(pid + ' المشروع', r.deny, !see);
      // لينك مباشر لتبويب الصور، وفتح شاشة التوثيق نفسها
      await L.ev('vgo("p/' + pid + '/photos");0'); await wait(150); eq(pid + ' لينك الصور', await L.ev('!!document.querySelector(".vsw")'), !!ph);
      if (!ph) {
        await L.ev('openProject(' + q + ',"before");0'); await wait(200); eq(pid + ' شاشة قبل الأعمال', await L.ev('S.view'), 'x'); await L.ev('vOpenDoc(' + q + ',"before");0'); await wait(200); eq(pid + ' زرار التوثيق', await L.ev('S.view'), 'x');
        await L.ev('vBack();0'); await wait(100); eq(pid + ' الرجوع', await L.ev('!!document.querySelector(".vsw")'), false);
      }
      var call = function (x) { return L.ev(x + '.then(function(){return true},function(){return false})'); };
      eq(pid + ' السيرفر: الموجودين', await call('SB.rpc("v36_site_today",{p_project:' + q + '})'), !!card);
      if (pid === 'PX') {
        eq('السيرفر: صورة', await call('ATT.call("drive",{op:"readImage",args:{id:"ph1"}})'), !!ph);
        var pr = await L.ev('api("getProject","PX").then(function(p){return JSON.stringify(p)},function(){return ""})'); eq('ملف المشروع فيه صور', /ph1|ph2/.test(pr), !!ph);
      }
    }
    // شاشة التوثيق لمدير المشروع: المقايسة من غير صور ولا عدد
    if (k === 'pmx' || k === 'head') {
      await L.ev('vOpenDoc("PX","during");0'); await L.until('S.view==="project"&&' + IDLE); var t = await L.ev('$("app").innerText'); if (SHOT) await L.shot(path.join(SHOT, k + '-during.png')); eq('شاشة أثناء الأعمال من غير صور', (t.match(/.{0,25}(\d صورة|توثيق جديد|\d توثيق).{0,20}/) || [''])[0], ''); eq('والمقايسة موجودة', /المقايسة/.test(t), true);
      eq('ومفيش رجوع لقبل الأعمال', await L.ev('!!document.querySelector(".vsw")||/قبل الأعمال/.test($("app").innerText)'), false);
      await L.ev('goDTab("log");0'); eq('تبويب التوثيق', await L.ev('S.dtab'), 'boq');
    }
    if (k === 'owner' || k === 'board' || k === 'pmx' || k === 'head') {
      await L.ev('go("home");S.projects=[{id:"PX",name:"أ",during:true}];S.projectsLoaded=true;SEC.fresh=true;vOut("openPrep","PX");0'); await L.until('S.view==="prep"&&' + IDLE + '&&document.querySelector("#app .tabs")'); eq('تقرير متابعة الأعمال', await L.ev('/متابعة الأعمال/.test(document.querySelector("#app .tabs").innerText)'), !!m[1]);
      eq('تقرير قوة العمل', await L.ev('/قوة العمل/.test(document.querySelector("#app .tabs").innerText)'), !!m[3]); await L.ev('PR.tab="drive";prRR();0'); await wait(150); eq('رفع قوة العمل ومتابعة الأعمال على الدرايف', await L.ev('[/قوة العمل لكل يوم/.test($("app").innerText),/متابعة الأعمال بالصور/.test($("app").innerText)]'), k === 'board' ? [false, false] : [!!m[3], !!m[1]]);
      if (SHOT) await L.shot(path.join(SHOT, k + '-prep.png')); await L.ev('PR.tab="force";PR.data=null;prRR();0'); await wait(200); await L.until(IDLE); eq('أسماء قوة العمل', await L.ev('/سرPX/.test($("app").innerText)'), !!m[3]);
    }
    // حضور الموقع في كل الشاشات: أسماء النهارده ما بتظهرش غير لصاحبها
    for (var v of ['x:p/PX/team', 'x:p/PY/team', 'x:log/LOG-1', 'x:log', 'x:sector', 'x:prreports', 'x:prreports/force', 'x:dep/restoration/team', 'x:hrhome', 'x:people', 'x:wages', 'x:hrreports', 'x:hist', 'home', 'labor', 'workers', 'hrrep']) {
      await L.ev('go("home");go("' + v + '");0'); await wait(180); await L.until(IDLE); await wait(60);
      var tx = await L.ev('$("app").innerText'), sx = /سرPX/.test(tx), sy = /سرPY/.test(tx); eq('أسماء النهارده في ' + v, [sx && !m[3], sy && !m[4]], [false, false]);
      if (!m[3] && !m[4]) eq('رقم النهارده في ' + v, /عمالة النهارده(?! بتظهر)|عامل النهارده|مش في كشف النهارده|العمالة في اليوم ده/.test(tx), false);
      if (v === 'x:p/PX/team' && m[5] && ['tech', 'buy', 'buym'].indexOf(k) < 0) eq('التعيينات زي ما هي', /حساب sup/.test(tx), true);
      if (v === 'x:p/PX/team' && m[3]) eq('مدير المشروع شايف الأسماء', sx, true);
      if (v === 'x:log/LOG-1' && m[3]) eq('والتقرير اليومي بالعدد', /العمالة في اليوم ده \(3\)/.test(tx), true);
      if (v === 'labor' && k === 'hr') eq('يوميات الأيام اللي فاتت موجودة، والنهارده لأ', [/قديم/.test(tx), sx || sy], [true, false]);
      if (v === 'labor' && (k === 'owner' || k === 'head')) { eq('المالك ورئيس القطاع شايفين عمالة النهارده', sx || sy, true); eq('من غير جملة المنع ولا زرار حفظ', [/عمالة النهارده بتظهر لمدير/.test(tx), await L.ev('!!document.querySelector("[onclick*=\\"laborSave\\"]")')], [false, false]); }
      if (SHOT && /team|labor|force/.test(v)) await L.shot(path.join(SHOT, k + '-' + v.replace(/\W/g, '_') + '.png'));
    }
    var sv = function (p) { return L.ev('Promise.all([SB.rpc("labor_day",{p_project:"' + p + '",p_day:today()}),ATT.call("projectDay",{project:"' + p + '",date:"2026-12-29"})].map(function(q){return q.then(function(){return 1},function(){return 0})}))'); };
    eq('السيرفر: العمالة والبصمة X', await sv('PX'), [m[3], m[3]]); eq('السيرفر: العمالة والبصمة Y', await sv('PY'), [m[4], m[4]]);
    var ed = await L.ev('(function(){var v=vMenu().map(function(g){return g[3].map(function(x){return x[0]}).join()}).join();return [!!V.T.log.add({project:"PX"}),V.T.log.steps(vGet("log","LOG-1")).some(function(s){return s.id==="ok"&&s.can}),!!vR.runs("PX"),canAccounts(),/pperm/.test(v),/hrhome/.test(v)&&/go:hrpay/.test(v)]})()');
    var W0 = { owner: [true, true, true, true, true, true], head: [true, true, true, true, true, false], hr: [false, false, false, true, false, true], pmx: [true, true, true, false, false, false] }[k]; if (W0) eq('باقي الصلاحيات زي ما هي', ed, W0);
    if (k === 'board' || k === 'bbuy') {
      eq('عضو المجلس من غير أي صلاحية زيادة', [ed[0], ed[1], ed[2], ed[4], ed[5]], [false, false, false, false, false]);
      eq('ولا مرتبات ولا موارد بشرية ولا رفع', await L.ev('[canLabor(),vR.hr(),vR.head(),canCases(),vCan("people"),vCan("wages"),vCan("hist")&&false,/vForm/.test(vPHead("PX","overview")),prMay("PX")]'), [false, false, false, false, false, false, false, false, false]);
      eq('قايمة المشروعات', await L.ev('vMenu().some(function(g){return g[3].some(function(x){return x[0]==="projects"})})'), true); await L.ev('vgo("projects");0'); await L.until('/مشروع أ/.test($("app").innerText)&&/مشروع ب/.test($("app").innerText)'); n++;
      eq('السيرفر يرفض رفع صورة', await L.ev('ATT.call("drive",{op:"uploadFile",args:{parent:"b1",name:"a",mime:"image/jpeg",b64:"eA=="}}).then(function(){return 1},function(){return 0})'), 0);
    }
    // قرارات المالك 2026-12-29
    var men = await L.ev('vMenu().map(function(g){return g[3].map(function(x){return x[0]}).join()}).join()'), has = function (x) { return (',' + men + ',').indexOf(',' + x + ',') >= 0; }, page = async function (p) { await L.ev('vgo("' + p + '");0'); await wait(150); return L.ev('/مش من صلاحية حسابك|لموظفينها بس|لموظفينه بس/.test($("app").innerText)'); };
    if (k === 'buy' || k === 'buym') { // (د) المشتريات
      eq('شاشات المشتريات في القايمة', ['proc', 'req', 'po', 'rec', 'mat', 'sup'].map(has), [true, true, true, true, true, true]); for (var bp of ['proc', 'po', 'sup', 'projects']) eq('وبتفتح ' + bp, await page(bp), false);
      eq('من غير توثيق ولا عمالة ولا قطاع', ['go:heritage', 'go:techoffice', 'go:labor', 'sector'].map(has), [false, false, false, k === 'buym']); eq('ولا محادثة ولا فريق المشروع', await L.ev('[!!chatProject("PX"),vR.inP("PX"),vR.full("PX")]'), [false, false, false]);
    }
    if (k === 'fin' || k === 'hre') { eq('إدارته', await L.ev('canDept("' + (k === 'fin' ? 'finance' : 'hr') + '")'), true); eq('الرئيسية والسلف والإشعارات', [has('go:home'), has('me'), has('go:notif'), has('go:leaves')], [true, true, true, true]); eq('من غير مشروعات ولا كشوف الكل', ['projects', 'sector', 'go:techoffice', 'go:labor', 'go:hrday'].map(has), [false, false, false, false, false]); }
    if (k === 'hr') { await L.ev('go("hrday");0'); await L.until(IDLE + '&&/plain@x\\.co/.test($("app").innerText)'); eq('(و) حضور كل الناس', await L.ev(JSON.stringify(W.users.filter(function (u) { return !u.is_super_admin; }).map(function (u) { return u.email; })) + '.filter(function(e){return $("app").innerText.indexOf(e)<0})'), []); }
    if (k === 'head') { // حضور كل المواقع عرض بس
      eq('شاشة العمالة في القايمة', has('go:labor'), true);
      for (var hp of ['PX', 'PY']) {
        await L.ev('openLabor("' + hp + '");0'); await L.until('S.view==="labor"&&LB.data&&' + IDLE); var lt = await L.ev('$("app").innerText'); if (SHOT) await L.shot(path.join(SHOT, 'head-labor-' + hp + '.png'));
        eq('عمالة ' + hp + ': الأسماء ظاهرة', new RegExp('سر' + hp + '1').test(lt), true); eq('من غير حفظ ولا إضافة ولا تكليف', await L.ev('[!!document.querySelector("[onclick*=laborSave]"),!!$("lb_n"),!!document.querySelector("[onclick*=laborSetLead],[onclick*=leadOpen]"),laborRuns("' + hp + '")]'), [false, false, false, false]);
      }
      await L.ev('LB.tab="month";renderLabor();0'); await L.until('LB.rep&&' + IDLE); eq('كشف الشهر فيه النهارده، ومن غير جملة المنع', await L.ev('[LB.rep.length,/عمالة النهارده بتظهر لمدير/.test($("app").innerText)]'), [2, false]);
      eq('السيرفر يرفض تسجيله', [await L.ev('SB.rpc("save_labor",{p_project:"PY",p_day:today(),p_workers:[],p_note:""}).then(function(){return 1},function(){return 0})'), L.saved === undefined], [0, true]);
      eq('مش عضو مجلس، ومفيش شاشات موارد بشرية ولا مرتبات', await L.ev('[techAll(),vR.hr(),hrP("att"),hrP("work"),vCan("wages")]'), [false, false, false, false, false]);
      // (ج) المخالفات والجزاءات
      await L.ev('openSafety("","home");0'); await L.until('SF.data&&SF.projects&&' + IDLE); eq('(ج) أسماء العمال في المخالفات', await L.ev('/مخالفPX/.test($("app").innerText)&&/مخالفPY/.test($("app").innerText)'), true);
      await L.ev('sfPeople("PY",function(){});0'); await L.until('SF.people.PY'); eq('(ج) وفي اختيار العامل', await L.ev('SF.people.PY.workers.length'), 1);
    }
    if (k === 'pmxy' || k === 'pmxyt') { // (هـ) مدير X وعضو في Y
      var yy = k === 'pmxyt'; eq('(هـ) Y: محادثة، تعيين، تسجيل، تبويبات', await L.ev('[!!chatProject("PY"),vR.inP("PY"),vR.tab("PY","daily")>0,vR.tab("PY","quality")>0]'), [yy, yy, yy, yy]); eq('وX زي ما هو', await L.ev('[!!chatProject("PX"),vR.inP("PX"),!!vR.runs("PX"),!!V.T.log.add({project:"PX"}),vR.tab("PX","daily")]'), [true, true, true, true, 2]);
      eq('(هـ) ملف Y من السيرفر', await L.ev('api("getProject","PY").then(function(){return true},function(){return false})'), yy); eq('(هـ) قايمة الدرايف', await L.ev('api("listProjects").then(function(l){return l.map(function(p){return p.id}).filter(function(x){return x==="PY"}).length},function(e){return e.message})'), yy ? 1 : 0);
      if (!yy) { await L.ev('openSafety("PY","home");0'); await L.until('SF.data&&' + IDLE); eq('مسؤول سيفتي Y لسه بيسجّل فيه', await L.ev('[canCases(),sfRec().map(function(p){return p.id}).join(),/مخالفPY/.test($("app").innerText)]'), [true, 'PX,PY', true]);
        eq('وصورته بتترفع', await L.ev('api("safetyFolder","PY").then(function(d){return api("uploadPhoto","v1.jpg",d.folder,"/9j/4AAQ",false)}).then(function(){return "ok"},function(e){return e.message})'), 'ok'); }
    }
    if (k === 'pmx') { await L.ev('openLabor("PX");0'); await L.until('LB.data&&' + IDLE); await L.ev('laborSave();0'); await L.until('!LB.dirty&&' + IDLE); eq('مدير المشروع بيسجّل العمالة', L.saved && L.saved.p_project, 'PX'); }
    if (k === 'tech' || k === 'eng') {
      eq('توثيق جديد بصورة', await L.ev('(function(){var e={id:"en1",boq:"1",date:"2026-12-29",time:"1000",codes:[],place:"عام",note:"x",percent:null};return api("workFolder","PX",e).then(function(d){return api("uploadPhoto","n1.jpg",d.folder,"/9j/4AAQ",false)}).then(function(f){return api("addWorkEntry","PX",e,[{f:f,t:""}])}).then(function(){return "ok"},function(e){return e.message})})()'), 'ok');
      eq('اتحفظ في ملف المشروع', JSON.parse(L.w.f.jx.text).during.entries.length, 2);
    }
  }
  eq('أخطاء جافاسكربت', L.errs, []); console.log('✔ ' + k + (L.alerts.length && !blocked ? '  | رسائل: ' + L.alerts.join(' / ') : ''));
}
var wait = X.wait;
/** حالات الحافة: صلاحية اتشالت والعلامة لسه مفتوحة، وحساب مستني الموافقة، وسيرفر مش بيرد، ولينك باسورد، وحسابين على نفس الموبايل. */
async function edges(L) {
  var ses = function (k) { return 'localStorage.hc_sb=' + JSON.stringify(JSON.stringify({ access: 'fake', refresh: 'fake', exp: 4e12, email: k + '@x.co' })) + ';'; };
  var start = async function (k, js) { L.role = k; L.w = W.world(); L.acts = []; L.rpcs = []; L.st = ''; L.down1 = false; await L.go('logo.svg'); await L.ev('localStorage.clear();sessionStorage.clear();' + ses(k) + 'localStorage.hc_dev="d' + 'a'.repeat(24) + '";' + (js || '') + '0'); L.errs.length = L.alerts.length = 0; };
  await start('plain', 'localStorage.hc_tech=\'{"e":"plain@x.co","o":1}\';'); await L.go('?app=1'); await wait(300); await L.until(CHOICE + '&&!window.V.T&&tech()===0&&document.querySelectorAll(".pick2 button").length===1'); assert.deepStrictEqual(L.rpcs.filter(function (f) { return f !== 'my_profile'; }), []); n++; console.log('✔ صلاحية اتشالت: التطبيق الكامل بيرجّع من غير بيانات والزرار بيختفي');
  L.role = 'eng'; await L.go('logo.svg'); await L.ev(ses('eng') + '0'); await L.go(); await L.until('document.querySelectorAll(".pick2 button").length===2'); n++; console.log('✔ حساب تاني على نفس الموبايل: بيتسأل عنه من الأول');
  await start('plain'); L.st = 'pending'; await L.go(); await L.until(CHOICE); await L.until('ASKED'); await L.ev('openAttend();0'); await L.until('document.querySelector(".acc-status")', 15000); n++; console.log('✔ حساب مستني الموافقة: بيشوف حالته زي الأول');
  await start('eng'); L.down1 = true; await L.go(); await L.until('window.ASKED&&document.querySelectorAll(".pick2 button").length===2'); n++; console.log('✔ السيرفر ما ردّش: الزرار بيظهر والتطبيق الكامل هو اللي بيقرر'); L.down1 = false;
  await start('plain', 'localStorage.hc_tech=\'{"e":"plain@x.co","o":0}\';'); await L.go('#access_token=fake&refresh_token=fake&expires_in=3600&type=recovery'); await L.until('document.getElementById("np_pw")', 15000); assert.strictEqual(await L.ev('$("app").innerText.trim()'), ''); n++; console.log('✔ لينك باسورد جديد: بيفتح، ومن غير شاشات الإدارة الفنية وراه');
}
(async function () {
  var want = process.argv.slice(2), ks = Object.keys(M).filter(function (k) { return !want.length || want.indexOf(k) >= 0; }).concat(!want.length || want.indexOf('edges') >= 0 ? ['edges'] : []), files = X.files(process.env.REV), bad = 0;
  await Promise.all([0, 1, 2, 3].map(async function () {
    if (!ks.length) return;
    var L = await X.lab({ set: files, api: function (u, b, l) { return reply(l, u, b); } });
    try { while (ks.length) { var k = ks.shift(); try { await (k === 'edges' ? edges(L) : role(L, k)); } catch (e) { bad++; console.log('✘ ' + k + ': ' + (e.stack || e).slice(0, 900) + '\n  errs: ' + L.errs.join(' | ').slice(0, 600) + ' alerts: ' + L.alerts.join(' | ').slice(0, 300)); } } } finally { await L.close(); }
  }));
  console.log(bad ? bad + ' دور فشل' : n + ' فحص تمام'); process.exit(bad ? 1 : 0);
})();
