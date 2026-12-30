/**
 * node tools/test-void-day.js [دور …]
 * «إلغاء حضور يوم» في التطبيق: كل دور، على 390×844، في Chrome مخفي ببروفايل مؤقت. سيرفر الحضور هو Code.js الحقيقي على شيت في الذاكرة (HC_SERVER).
 * ومعاه: التطبيق الجديد على السيرفر الشغال @45، والتطبيق الشغال v59 (b39ff27) على السيرفر الجديد. مفيش أي اتصال حقيقي. SHOT=فولدر لصور الشاشة.
 */
var assert = require('assert'), cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), X = require('./chrome-lab.js'), wait = X.wait;
var SRV = process.env.HC_SERVER || path.join(X.root, '../../heritage-server/board-void-day'), T = path.join(SRV, 'tests'), SHOT = process.env.SHOT, n = 0;
var OLD = path.join(os.tmpdir(), 'void-app-old-' + process.pid + '.js'); fs.writeFileSync(OLD, cp.execFileSync('git', ['show', '22ec610:apps-script/Code.js'], { cwd: SRV, maxBuffer: 1e8 })); process.on('exit', function () { fs.unlinkSync(OLD); });
var W = new Function('require', 'process', '__dirname', fs.readFileSync(path.join(T, 'void-day.test.js'), 'utf8').split('// ---- 1)')[0] + ';return { world, users, DAY, LOG };')(function (m) { return require(m[0] === '.' ? path.join(T, m) : m); }, { argv: [0, 0, OLD], env: {} }, T);
var IDLE = '$("overlay").style.display!=="flex"', H = '@x.co', DAY = W.DAY, ITEM = 'vMenu().some(function(g){return g[3].some(function(x){return x[0]==="go:voidday"})})', TX = '$("app").innerText';
// screen = الشاشة في القايمة، btn = الزرار في «حضور اليوم»، on = موظف من نطاقه، off = موظف برّه
var M = { boss: { btn: 1, on: 'plain' }, hr: { btn: 1, on: 'plain' }, board: { screen: 1, on: 'e_proc' }, boardsec: { screen: 1, on: 'e_eng' }, eng: { screen: 1, on: 'e_tend', off: 'e_res' }, sector: { screen: 1, on: 'e_site', off: 'e_her' }, both: { screen: 1, on: 'e_arch', off: 'e_proc' },
  hrboard: { btn: 1, on: 'plain' }, hre: {}, pm: {}, plain: {}, sec: {}, tendh: {} };
var JOBS = Object.keys(M).map(function (k) { return { k: k }; }).concat([{ k: 'eng', en: 1 }, { k: 'board', srv: OLD }, { k: 'boss', srv: OLD }, { k: 'boss', app: 'b39ff27' }, { k: 'board', app: 'b39ff27' }]);
function reply(L, u, body) {
  var me = L.x.w.users.filter(function (z) { return z.email === L.k + H; })[0], a = JSON.parse(body || '{}'), f = u.split('/').pop().split('?')[0], hr = me.departments.some(function (d) { return d.id === 'hr'; }), head = me.is_super_admin || me.departments.some(function (d) { return d.id === 'hr' && d.role === 'admin'; });
  if (/script\.google/.test(u)) {
    if (L.lose === a.action) { L.lose = ''; L.acts.push('ضاع ' + a.action); return [{ ok: false, error: 'الرد ضاع' }, 30]; } // الطلب ما وصلش
    if (L.cut === a.action) { L.cut = ''; L.x.ask(L.k, a.action, a); L.x.w.sheets[W.LOG].pop(); L.x.w.pushes = []; return [{ ok: false, error: 'السيرفر اتقطع' }, 30]; } // اتنفّذ واتقطع قبل «تم» والإشعار
    var r = L.x.ask(L.k, a.action, Object.assign({}, a)); L.acts.push(a.action); if (r.e) L.refused.push(a.action + ': ' + r.e); return [r.e ? { ok: false, error: r.e } : { ok: true, data: r.v }, L.slow && a.action === 'voidLook' ? L.slow : 30]; }
  if (f === 'my_profile') return [Object.assign({ id: L.k, status: 'active', attendance_required: true, is_super_admin: false, all_projects: false, projects: [], labor_lead: [], safety_lead: [], unread: 0, pending_count: 0, job_title: '', tech: { open: true, photos: 0, all: false } }, me, { departments: me.departments.map(function (d) { return { id: d.id, role: d.role, name: d.id }; }) }), 5];
  if (f === 'staff_directory') return [L.x.w.dir(me).map(function (x) { return Object.assign({ id: x.email.split('@')[0], projects: [], job_title: 'وظيفة' }, x); }), 5];
  return [{ v36_load: { records: [], access: [], settings: {} }, v36_people: { users: [], workers: [] }, v36_bq_all: {}, my_perms: null, v36_sat_get: { status: 'معتمد' }, posts_list: { can_post: false, audience: null, posts: [] } }[f] || (f === 'my_perms' ? null : []), 5];
}
async function job(L, j) {
  var k = j.k, m = M[k], q = k + (j.en ? ' إنجليزي' : '') + (j.srv ? ' سيرفر قديم' : '') + (j.app ? ' تطبيق قديم' : ''), eq = function (t, a, b) { assert.deepStrictEqual(a, b, q + ': ' + t); n++; }, shot = async function (s) { if (SHOT) await L.shot(path.join(SHOT, q.replace(/ /g, '_') + '-' + s + '.png')); };
  var x = L.x = W.world(j.srv); L.k = k; L.acts = []; L.refused = []; var log = function () { return x.rows(W.LOG).map(function (r) { return r[8] + ' ' + r[10]; }); };
  await L.go('logo.svg'); await L.ev('localStorage.clear();sessionStorage.clear();localStorage.hc_sb=' + JSON.stringify(JSON.stringify({ access: 'fake', refresh: 'fake', exp: 4e12, email: k + H })) + ';localStorage.hc_dev="dev_registered_0000000000";' + (j.en ? 'localStorage.hc_lang="en";' : '') + '0');
  await L.go('?app=1'); await L.until('window.V&&V.ready&&V.T&&PROF&&' + IDLE, 15000); await wait(200); L.errs.length = 0;
  await L.ev('window.ASK=[];window.WHY="سبب من الاختبار";window.prompt=function(m){ASK.push(m);return WHY};window.SAID=[];window.alert=function(m){SAID.push(m)};0');
  var yes = async function () { await L.until('!$("ask").classList.contains("hide")'); await L.ev('$("ask").querySelector("[data-a=\\"1\\"]").click();0'); await wait(150); await L.until(IDLE); await wait(150); await L.until(IDLE); };
  if (!j.app) {
    if (!j.srv) eq('في القايمة قبل رد السيرفر وبعده', [await L.ev(ITEM), await L.ev('attOnce("me").then(function(r){A.me=r;return ' + ITEM + '})')], [!!m.screen, !!m.screen]);
    else eq('السيرفر القديم: مش في القايمة', await L.ev('attOnce("me").then(function(r){A.me=r;return ' + ITEM + '})'), false);
    await L.ev('go("voidday");0'); await wait(150); await L.until(IDLE); await wait(80);
  }
  if (!j.app && (!m.screen && !m.btn || j.srv && k !== 'boss')) { eq('الشاشة مقفولة', /مش متاح لحسابك/.test(await L.ev(TX)), true); eq('ومن غير طلب', L.acts.indexOf('voidLook'), -1); await shot('closed'); }
  if (m.screen && !j.srv && !j.app) {
    await L.until('$("vd_who")'); var names = await L.ev('[].map.call($("vd_who").options,function(o){return o.value})');
    eq('فيها اللي من نطاقه', names.indexOf(m.on + H) > 0, true); eq('ومش هو ولا المالك ولا اللي برّه', [k, 'boss', m.off || 'boss'].filter(function (z) { return names.indexOf(z + H) >= 0; }), []);
    var pick = async function (w, d) { await L.ev('$("vd_date").value="' + d + '";VD.date="' + d + '";$("vd_who").value="' + w + H + '";$("vd_who").onchange();0'); await wait(100); await L.until(IDLE); await wait(100); };
    await pick(m.on, '2026-12-29'); eq('يوم من غير بصمة: مفيش زرار', await L.ev('[!!$("vd_why"),/' + (j.en ? 'nothing to cancel' : 'فمفيش حاجة تتلغي') + '/.test(' + TX + ')]'), [false, true]);
    await pick(m.on, DAY); await shot('day'); await L.ev('vdSave();0'); eq('من غير سبب: مفيش إرسال', [await L.ev('SAID.length'), L.acts.indexOf('voidDay')], [1, -1]);
    await L.ev('$("vd_why").value="ساب الموقع";document.querySelector("#app button.btn").click();0'); await L.until('!$("ask").classList.contains("hide")'); await shot('confirm'); await yes();
    eq('اتلغى', [x.on(m.on), log(), x.rows(W.LOG)[1][9]], [true, ['إلغاء اتطلب', 'إلغاء تم'], 'ساب الموقع']); var t1 = await L.ev(TX); eq('الشاشة بتقول مين وليه', [t1.indexOf('اسم ' + k) >= 0, /ساب الموقع/.test(t1)], [true, true]); await shot('cancelled');
    if (j.en) eq('مفيش عربي غير الأسماء والسبب', (await L.ev('(function(){var c=$("app").cloneNode(true);[].forEach.call(c.querySelectorAll(".nt"),function(e){e.remove()});return c.textContent})()')).match(/[؀-ۿ]+/g), null);
    await L.ev('$("vd_why").value="كان في مأمورية";vdSave();0'); await yes(); eq('رجع', [x.on(m.on), log().slice(2), x.rows(W.LOG)[3][9]], [false, ['ترجيع اتطلب', 'ترجيع تم'], 'كان في مأمورية']);
    // موظف حسابه اتقفل بعد آخر يوم عمل: اليوم اللي بعده مفيش فيه زرار، واليوم اللي اشتغله ليه زرار
    var lst = x.ask('boss', 'saveLast', { email: m.on + H, date: '2026-12-27' }); assert(!lst.e, lst.e); await pick(m.on, DAY); await shot('gone'); eq('بعد آخر يوم عمل', await L.ev('[VD.look.state,!!$("vd_why"),/' + (j.en ? 'after the employee' : 'بعد آخر يوم عمل للموظف') + '/.test(' + TX + ')]'), ['gone', false, true]);
    if (j.en) eq('مفيش عربي في شاشة اللي ساب الشغل', (await L.ev('(function(){var c=$("app").cloneNode(true);[].forEach.call(c.querySelectorAll(".nt"),function(e){e.remove()});return c.textContent})()')).match(/[؀-ۿ]+/g), null);
    var wd = ['2026-12-26', '2026-12-24', '2026-12-23', '2026-12-22'].filter(function (d) { return x.ask('boss', 'voidLook', { email: m.on + H, date: d }).v.state !== 'none'; })[0]; await pick(m.on, wd); eq('يوم اشتغله: ليه زرار', await L.ev('!!$("vd_why")'), true);
    x.ask('boss', 'saveLast', { email: m.on + H, date: '' }); await pick(m.on, DAY);
    // حد تاني لغاه والشاشة مفتوحة: الرسالة بتظهر والحالة بتتحدّث
    x.v('boss', m.on); await L.ev('SAID.length=0;$("vd_why").value="تاني";vdSave();0'); await yes(); eq('ملغي من حد تاني', [/ملغي قبل كده|already cancelled/.test(await L.ev('SAID.join()+document.body.innerText')), await L.ev('VD.look.state'), log().length], [true, 'void', 6]);
    L.refused.length = 0;
    // السحب لتحت: الأسماء واليوم المختار من السيرفر، والعلامة بتفضل لفّة لحد ما يوصلوا
    var pull = '(function(){var h=document.querySelector("#app"),f=function(t,y){h.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,touches:t==="touchend"?[]:[new Touch({identifier:1,target:h,clientX:100,clientY:y})]}))};window.scrollTo(0,0);f("touchstart",100);f("touchmove",200);f("touchmove",330);f("touchend",330)})()';
    var on = x.w.users.filter(function (u) { return u.email === m.on + H; })[0]; x.w.users.push(Object.assign({}, on, { email: 'e_new' + H, full_name: 'اسم جديد' })); x.w.sheets['الموظفين'].push(['e_new' + H, 'اسم جديد', 'employee', 'all', true, '2026-11-01', 21]);
    x.v('boss', m.on, { undo: true }); eq('قبل السحب الشاشة قديمة', await L.ev('VD.look.state'), 'void'); var c0 = L.acts.filter(function (z) { return z === 'voidLook'; }).length; L.slow = 700;
    await L.ev(pull); await wait(500); eq('لسه بيحدّث: مفيش كلام إنه خلص، ومفيش حالة قديمة باينة', [await L.ev('PTR.busy'), await L.ev(IDLE), await L.ev('!!VD.look')], [true, false, false]);
    await L.until('!PTR.busy&&' + IDLE, 8000); L.slow = 0; eq('بعد السحب: الحالة والأسماء جديدة، ونفس الاختيار', [await L.ev('VD.look&&VD.look.state'), await L.ev('$("vd_who").value'), await L.ev('$("vd_date").value'), await L.ev('[].some.call($("vd_who").options,function(o){return o.value==="e_new' + H + '"})'), L.acts.filter(function (z) { return z === 'voidLook'; }).length - c0], ['out', m.on + H, DAY, true, 2]); await shot('pulled');
    L.lose = 'voidLook'; await L.ev('SAID.length=0;' + pull); await L.until('!PTR.busy&&' + IDLE, 8000); eq('السحب وقع: بيقول، والحالة القديمة مش باينة', [await L.ev('SAID.length'), await L.ev('!!VD.look'), await L.ev('$("vd_who").value')], [1, false, m.on + H]);
    // الإرسال وقع: السبب المكتوب بيفضل، لنفس الموظف واليوم والحركة بس
    await pick(m.on, DAY); L.lose = 'voidDay'; await L.ev('$("vd_why").value="سبب \\"طويل\\" <b>";vdSave();0'); await yes(); eq('الإرسال وقع: السبب لسه مكتوب', [await L.ev('$("vd_why").value'), await L.ev('VD.look.state'), x.on(m.on)], ['سبب "طويل" <b>', 'out', false]); await shot('kept');
    await L.ev(pull); await L.until('!PTR.busy&&' + IDLE, 8000); eq('والسحب ما بيمسحوش', await L.ev('$("vd_why").value'), 'سبب "طويل" <b>');
    // اتنفّذ والسيرفر اتقطع: الشاشة بتقرا اليوم، والسجل والإشعار بيكملوا مرة واحدة
    var n0 = log().length; L.cut = 'voidDay'; await L.ev('vdSave();0'); await yes(); eq('اتقطع بعد التنفيذ: كمل', [await L.ev('VD.look.state'), log().slice(n0), x.w.pushes.length, await L.ev('$("vd_why").value')], ['void', ['إلغاء اتطلب', 'إلغاء تم'], 1, '']);
    await L.ev('$("vd_why").value="رجوع";vdSave();0'); await yes(); eq('نجح: السبب اتمسح', [x.on(m.on), await L.ev('$("vd_why").value')], [false, '']);
  }
  if (k === 'sector') { // phase32b: بيشوف حضور كل المواقع، والإلغاء لسه لموظفين قسمه بس
    x.w.sheets['المواقع'][1][6] = 'PX'; var far = ['e_her', 'e_eng', 'e_proc'], n2 = log().length, dir = JSON.stringify(x.w.sheets), p0 = (x.w.pushes || []).length;
    await L.ev('S.projects=[{id:"PX",name:"موقع التجربة"}];S.projectsLoaded=true;openPrep("PX");PR.tab="force";prDay("' + DAY + '");0'); await L.until('S.view==="prep"&&PR.data&&$("prBody")&&/اسم e_site/.test($("prBody").innerText)&&' + IDLE);
    eq('حضور الموقع: شايف اللي بره قسمه', await L.ev(JSON.stringify(far) + '.map(function(k){return $("prBody").innerText.indexOf("اسم "+k)>=0})'), [true, true, true]); eq('ومن غير أي زرار إلغاء', await L.ev('document.querySelectorAll("#app [onclick*=attVoid],#app [onclick*=vdSave],#app [onclick*=voidday]").length'), 0); await shot('site');
    await L.ev('go("voidday");0'); await wait(150); await L.until('$("vd_who")&&' + IDLE); eq('ومش في قايمة الإلغاء، واللي من قسمه فيها', await L.ev('["e_her","e_eng","e_proc","e_site"].map(function(k){return [].some.call($("vd_who").options,function(o){return o.value===k+"' + H + '"})})'), [false, false, false, true]);
    for (var fk of far) for (var un of [false, true]) { // نفس دالة الإرسال بتاعة الزرار، لواحد من بره القايمة
      L.refused.length = 0; await L.ev('SAID.length=0;attVoidSend({email:"' + fk + H + '",name:"اسم ' + fk + '"},"' + DAY + '","سبب",' + un + ',function(){});0'); await yes(); await wait(100); await L.until(IDLE);
      eq('السيرفر رفض ' + fk + (un ? ' ترجيع' : ' إلغاء'), [L.refused.some(function (r) { return /^voidDay: /.test(r); }), await L.ev('SAID.length>0'), x.on(fk), log().length], [true, true, false, n2]); }
    L.refused.length = 0; await L.ev('VD.email="e_her' + H + '";VD.date="' + DAY + '";vdLook();0'); await wait(200); await L.until(IDLE); eq('ولا يفتح يومه', [L.refused.some(function (r) { return /^voidLook: /.test(r); }), await L.ev('!!VD.look')], [true, false]);
    eq('ومفيش حرف اتكتب ولا إشعار', [JSON.stringify(x.w.sheets) === dir, (x.w.pushes || []).length - p0], [true, 0]); L.refused.length = 0;
  }
  if (m.btn || j.app) {
    await L.ev('A.dayDate="";go("hrday");0'); await wait(150); await L.until(IDLE);
    if (j.app && k === 'board') eq('التطبيق القديم: زي النهارده، مفيش إلغاء عنده', [await L.ev('document.querySelectorAll("[onclick*=attVoid],[onclick*=voidday]").length'), L.acts.indexOf('admin'), L.acts.indexOf('voidDay')], [0, -1, -1]);
    else {
      await L.ev('A.dayDate="' + DAY + '";A.day=null;attToday();0'); await wait(150); await L.until(IDLE); await wait(100); await L.ev('A.open["' + m.on + H + '"]=A.open["' + k + H + '"]=A.open["boss' + H + '"]=true;attRR();0');
      var btns = '[].map.call(document.querySelectorAll("#app button[onclick*=attVoid]"),function(b){return b.getAttribute("onclick").split("\'")[1].split("@")[0]}).filter(function(z){return z!=="boss"||"' + k + '"==="boss"})';
      if (!j.app) eq('زرار عنده، ومش لنفسه', await L.ev(btns), [m.on]); await shot('list');
      await L.ev('attVoid("' + m.on + H + '");0'); await yes(); eq('اتلغى من حضور اليوم', x.on(m.on), true); if (!j.app) eq('الكلام الجديد', await L.ev('[/الحضور اتلغى: /.test(' + TX + '),/بقرار مجلس/.test(' + TX + ')]'), [true, false]); await shot('list-cancelled');
      if (!j.srv) eq('والسجل', log(), ['إلغاء اتطلب', 'إلغاء تم']);
      await L.ev('attVoid("' + m.on + H + '",true);0'); await yes();
      if (j.app) { eq('التطبيق القديم: الترجيع محتاج تحديث، واليوم زي ما هو', [x.on(m.on), /اقفل التطبيق وافتحه تاني/.test(L.refused.join())], [true, true]); L.refused.length = 0; } else eq('رجع', x.on(m.on), false);
      if (!j.app) {
        if (!j.srv) {
          await L.ev('window.DEF=[];window.prompt=function(m,d){DEF.push(d||"");return WHY};0'); L.lose = 'voidDay'; await L.ev('attVoid("' + m.on + H + '");0'); await yes(); eq('الطلب ما وصلش: مفيش إلغاء', x.on(m.on), false);
          var n1 = log().length; L.cut = 'voidDay'; await L.ev('attVoid("' + m.on + H + '");0'); await yes();
          eq('اتقطع بعد التنفيذ: السجل والإشعار كملوا مرة واحدة', [x.on(m.on), log().slice(n1), x.w.pushes.length], [true, ['إلغاء اتطلب', 'إلغاء تم'], 1]); await L.ev('attVoid("' + m.on + H + '",true);0'); await yes(); eq('ورجع', x.on(m.on), false); await L.ev('WHY=null;attVoid("' + m.on + H + '");0'); eq('السبب بيتعرض تاني بعد الفشل، لنفس الحركة بس، ولحد ما تنجح', await L.ev('DEF'), ['', 'سبب من الاختبار', '', '']);
        }
        await L.ev('WHY="  ";SAID.length=0;attVoid("' + m.on + H + '",true);0'); eq('ترجيع من غير سبب', await L.ev('SAID.length'), 1); }
    }
  }
  eq('ولا طلب مرفوض', L.refused.filter(function (r) { return !/^(drive|photo: صورة غير معروفة)/.test(r); /* السيلفي في الشيت الوهمي مالهاش ملفات */ }), []); eq('أخطاء جافاسكربت', L.errs, []); console.log('✔ ' + q);
}
(async function () {
  var want = process.argv.slice(2), js = JOBS.filter(function (j) { return !want.length || want.indexOf(j.k) >= 0; }), bad = 0, now = X.files(), old = X.files('b39ff27');
  await Promise.all([0, 1, 2].map(async function () {
    while (js.length) { var j = js.shift(), L = await X.lab({ set: j.app ? old : now, api: function (u, b, l) { return reply(l, u, b); } });
      try { await job(L, j); } catch (e) { bad++; console.log('✘ ' + JSON.stringify(j) + ': ' + String(e.stack || e).slice(0, 900) + '\n  errs: ' + L.errs.join(' | ').slice(0, 500) + ' refused: ' + (L.refused || []).join(' | ').slice(0, 300) + ' alerts: ' + L.alerts.join('|').slice(0, 200)); } finally { await L.close(); } }
  }));
  console.log(bad ? bad + ' فشل' : n + ' فحص تمام'); process.exit(bad ? 1 : 0);
})();
