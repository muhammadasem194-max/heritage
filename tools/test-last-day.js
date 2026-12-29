/**
 * node tools/test-last-day.js
 * «آخر يوم عمل بيقفل الحساب» في التطبيق، على 390×844 في Chrome مخفي ببروفايل مؤقت. سيرفر الحضور = Code.js الحقيقي على شيت في الذاكرة (HC_SERVER)،
 * وقاعدة البيانات = tests/exit-db.js (نفس قواعد phase32 المتجربة على Postgres في supabase/phase32_test.sql). آخر جزء على النسخة التجريبية ?mock=1.
 */
var assert = require('assert'), path = require('path'), X = require('./chrome-lab.js'), wait = X.wait;
var SRV = process.env.HC_SERVER || path.join(X.root, '../../heritage-server/last-workday'), T = path.join(SRV, 'tests'), mk = require(path.join(T, 'gas.js')), db = require(path.join(T, 'exit-db.js'));
var IDLE = '$("overlay").style.display!=="flex"', n = 0, SHOT = process.env.SHOT, C = new Date().toLocaleString('sv', { timeZone: 'Africa/Cairo' }), DAY = C.slice(0, 10), NOW = { date: DAY, time: '10:00' };
var ago = function (k) { return new Date(Date.parse(DAY + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10); }, D = function (id, r) { return { id: id, name: id, role: r || 'employee' }; }, P = function (id, r) { return { id: id, name: 'مشروع ' + id, role: r || 'member' }; };
var ALL = { att: 1, fix: 2, leave: 2, dev: 2, site: 2, set: 2, file: 2, docs: 2, work: 2, asset: 2, hire: 2, post: 2 }, HEAD = Object.assign({ head: true, adv: 2 }, ALL), STAFF = Object.assign({ head: false, adv: 0 }, ALL);
var M1 = ago(-40).slice(0, 7), PAST = ago(-3), LONG = M1 + '-15'; // LONG = نص شهر فات
function world(o) {
  var w = Object.assign({ now: NOW, users: [{ email: 'owner@x.co', is_super_admin: true, hr: HEAD }, { email: 'hr@x.co', departments: [D('hr', 'admin')], hr: HEAD }, { email: 'hrw@x.co', departments: [D('hr')], hr: STAFF }, { email: 'board@x.co', job_title: 'عضو مجلس إدارة', hr: null },
    { email: 'pm@x.co', departments: [D('siteeng')], projects: [P('PX', 'manager')], labor: ['مشروع PX'], assets: 2, advances: 1, hr: null }, { email: 'emp@x.co', departments: [D('restoration')], projects: [P('PX'), P('PY')], hr: null }, { email: 'old@x.co', departments: [D('restoration')], projects: [P('PX')], hr: null },
    { email: 'ex@x.co', attendance_required: false, departments: [D('siteeng')], projects: [P('PY')], hire_date: '2025-01-05', hr: null }] }, o), s = mk(path.join(SRV, 'apps-script/Code.js'), w), st = s.g.store_();
  w.users.filter(function (u) { return u.email !== 'ex@x.co'; }).forEach(function (u) { st.saveEmployee({ email: u.email, name: 'حساب ' + u.email.split('@')[0], role: 'employee', sites: 'all', active: true, since: '2025-01-05', annual: 21, lead: u.email === 'emp@x.co' ? 'pm@x.co' : '', last: u.email === 'old@x.co' ? PAST : '' }); });
  w.s = s; return w;
}
function u_(w, k) { return w.users.filter(function (u) { return u.email === k + '@x.co'; })[0]; }
function reply(L, u, body) {
  var w = L.w, me = u_(w, L.role), a = JSON.parse(body || '{}'), id = function (x) { return x.email.split('@')[0]; };
  if (/script\.google/.test(u)) { L.acts.push(a.action); try { return [{ ok: true, data: w.s.call(me.email, a.action, a) }, 5]; } catch (e) { return [{ ok: false, error: e.message }, 5]; } }
  var f = u.split('/').pop().split('?')[0], h = me.hr || {};
  if (/^staff_exit_/.test(f)) { L.acts.push(f); if (L.listDown) return [{ message: 'x' }, 5, 500]; var r = db(w, f, a, me); return [r.body, 5, r.code || 200]; }
  var pr = function (x) { return { id: id(x), email: x.email, full_name: 'حساب ' + id(x), status: x.status || 'active', attendance_required: x.attendance_required !== false, is_super_admin: !!x.is_super_admin, departments: x.departments || [], projects: x.projects || [], job_title: x.job_title || '', hire_date: x.hire_date || null }; };
  if (f === 'my_profile') return [Object.assign(pr(me), { labor_lead: [], safety_lead: [], unread: 0, pending_count: 0, tech: { open: true, photos: 0, all: false }, hr: me.hr }), 5];
  if (f === 'my_perms') return [{ owner: L.role === 'owner', new: [], p: {} }, 5];
  if (f === 'staff_directory') return [w.users.map(function (x) { var y = (w.exit || {})[x.email]; return Object.assign(pr(x), { departments: (x.departments || []).map(function (d) { return d.id; }), roles: x.departments || [], gone: y && y.state === 'done' ? y.saved : null }); }), 5];
  if (f === 'payroll_month') return [{ rules: { divisor: 30, over: 1, short: 1, extra: 1 }, people: w.users.map(function (x) { return { email: x.email, salary: 3000, bonus: 0, deduct: 0, advance: 0, note: '' }; }) }, 5];
  if (f === 'v36_load') return [{ records: [], access: [], settings: {} }, 5]; if (f === 'v36_people') return [{ users: [], workers: [] }, 5]; if (f === 'posts_list') return [{ can_post: false, posts: [] }, 5];
  return [f === 'v36_bq_all' ? {} : f === 'v36_sat_get' ? null : [], 5];
}
async function open(L, k, w) { L.role = k; L.w = w; L.acts = []; L.listDown = false; await L.go('logo.svg'); await L.ev('localStorage.clear();sessionStorage.clear();localStorage.hc_sb=' + JSON.stringify(JSON.stringify({ access: 'fake', refresh: 'fake', exp: 4e12, email: k + '@x.co' })) + ';localStorage.hc_dev="d' + 'a'.repeat(24) + '";0'); L.errs.length = L.alerts.length = 0; await L.go('?app=1'); await L.until('window.V&&V.ready&&V.T&&window.attEditEmp&&' + IDLE, 15000); await L.ev('openHrView("hremps");0'); await L.until('A.admin&&$("empList")&&STAFF.list&&' + IDLE); }
var show = async function (L, k, acc) { await L.ev((acc ? 'attEditAcc' : 'attEditEmp') + '("' + k + '@x.co");0'); await L.until('EXIT.of===A.admin&&(EXIT.by||EXIT.err)||!$("ae_exit")'); await wait(60); };
var card = function (L) { return L.ev('$("ae_exit")?$("ae_exit").innerText:null'); }, eq = function (t, a, b) { assert.deepStrictEqual(a, b, t); n++; }, has = function (t, tx, re) { assert(re.test(tx), t + ' | ' + String(tx).slice(0, 500)); n++; };
/** يكتب التاريخ ويدوس حفظ، ويرجّع كلام رسالة التأكيد. */
async function ask(L, d) { await L.ev('$("ae_last").value="' + d + '";[].filter.call(document.querySelectorAll("button"),function(b){return b.textContent==="حفظ آخر يوم عمل"})[0].click();0'); await L.until('!$("ask").classList.contains("hide")&&' + IDLE); return L.ev('$("ask").innerText'); }
async function yes(L, b) { await L.ev('document.querySelector("#ask [data-a=\\"' + (b === false ? 0 : 1) + '\\"]").click();0'); await wait(150); await L.until(IDLE); await L.until('!$("ae_exit")||EXIT.of===A.admin&&(EXIT.by||EXIT.err)'); await wait(60); }
var PARTS = {
  who: async function (L) {
    for (var k of ['owner', 'hr', 'hrw']) { await open(L, k, world()); await show(L, 'emp'); eq(k + ': الكارت', !!(await L.ev('!!$("ae_last")')), k !== 'hrw'); if (k === 'hrw') eq('موظف الموارد البشرية ما بيسألش القاعدة', L.acts.indexOf('staff_exit_list'), -1); else { await show(L, 'owner'); eq(k + ': مفيش كارت لحساب المالك', await L.ev('!!$("ae_last")'), false); } eq('أخطاء', L.errs, []); }
  },
  future: async function (L) {
    var w = world(); await open(L, 'hr', w); await show(L, 'pm'); eq('من غير تاريخ مفيش حالة', await card(L), '');
    var t = await ask(L, ago(5)); has('الميعاد', t, /هيتقفل يوم .* الساعة 12 الضهر/); has('مدير المشروع', t, /مدير مشروع: مشروع PX\. لازم مدير جديد/); has('العمالة', t, /مسؤول العمالة: مشروع PX/); has('المدير المباشر', t, /المدير المباشر لـ: حساب emp/); has('العهد', t, /عهد لسه معاه: 2/); has('السلف', t, /سلف مفتوحة: 1/); eq('كل سطر لوحده', t.split('\n').length > 8, true);
    if (SHOT) await L.shot(path.join(SHOT, 'last-confirm.png'));
    await yes(L, false); eq('رجوع = مفيش حفظ', [w.exit && w.exit['pm@x.co'], L.acts.indexOf('saveLast')], [undefined, -1]);
    await ask(L, ago(5)); await yes(L); eq('اتسجّل في القاعدة والشيت', [w.exit['pm@x.co'].state, w.s.g.store_().employees().filter(function (e) { return e.email === 'pm@x.co'; })[0].last], ['waiting', ago(5)]); has('الكارت بعد الحفظ', await card(L), /الحساب هيتقفل يوم .*الساعة 12 الضهر/);
    if (SHOT) { await L.ev('$("ae_exit").scrollIntoView({block:"center"});0'); await wait(200); await L.shot(path.join(SHOT, 'last-waiting.png')); }
    await L.ev('attSaveLast("pm@x.co","x");0'); await wait(80); eq('نفس التاريخ مفيش تغيير', await L.ev('$("ask").classList.contains("hide")'), true); eq('أخطاء', L.errs, []);
  },
  closed: async function (L) {
    var w = world(); await open(L, 'hr', w); await show(L, 'emp'); has('فات: هيتقفل على طول', await ask(L, PAST), /هيتقفل دلوقتي على طول/); await yes(L); eq('اتقفل', [u_(w, 'emp').status, u_(w, 'emp').projects], ['suspended', []]); has('الكارت', await card(L), /الحساب مقفول من يوم/);
    has('الرجوع بيقول المشروعات', await ask(L, ''), /هيتفتح تاني[\s\S]*مشروع PX، مشروع PY/); await yes(L); eq('رجع', [u_(w, 'emp').status, u_(w, 'emp').projects.length], ['active', 2]); eq('الكارت فضي', await card(L), ''); eq('أخطاء', L.errs, []);
  },
  legacy: async function (L) {
    var w = world(); await open(L, 'hr', w); await show(L, 'old'); has('القديم: مش هيتقفل لوحده', await card(L), /متسجّل من قبل القفل التلقائي/); if (SHOT) { await L.ev('$("ae_exit").scrollIntoView({block:"center"});0'); await wait(200); await L.shot(path.join(SHOT, 'last-legacy.png')); }
    await L.ev('[].filter.call(document.querySelectorAll("#ae_exit button"),function(b){return b.textContent==="تأكيد التاريخ ده"})[0].click();0'); await L.until('!$("ask").classList.contains("hide")&&' + IDLE); has('مستني المالك', await L.ev('$("ask").innerText'), /هيستنى موافقة المالك/); await yes(L);
    eq('لسه مفتوح', [w.exit['old@x.co'].state, u_(w, 'old').status], ['hold', undefined]); has('الكارت', await card(L), /مستني موافقة المالك/); eq('مفيش زرار موافقة للموارد البشرية', /موافق، اقفل/.test(await card(L)), false);
    await open(L, 'owner', w); await show(L, 'old'); has('المالك عنده الزرار', await card(L), /موافق، اقفل الحساب/); await L.ev('attExitOk("old@x.co","حساب old");0'); await L.until('!$("ask").classList.contains("hide")'); await yes(L); eq('اتقفل بموافقته', u_(w, 'old').status, 'suspended'); has('الكارت', await card(L), /الحساب مقفول/); eq('أخطاء', L.errs, []);
  },
  odd: async function (L) {
    var w = world({ exitOn: false }); await open(L, 'hr', w); await show(L, 'emp'); await ask(L, ago(4)); await yes(L); has('المفتاح مقفول باين', await card(L), /القفل التلقائي لسه مش شغّال/); w.exit['emp@x.co'].last = ago(9); await L.ev('EXIT.of=null;0'); await show(L, 'emp'); has('الشيت غير القاعدة', await card(L), /التاريخ في الحضور غير التاريخ/);
    L.listDown = true; await L.ev('EXIT.of=null;0'); await show(L, 'emp'); has('القاعدة مش بترد', await card(L), /مش متاحة/); L.listDown = false;
    await L.ev('EXIT.of=null;0'); await show(L, 'board'); await L.ev('$("ae_last").value="' + ago(4) + '";attSaveLast("board@x.co","x");0'); await wait(300); await L.until(IDLE); has('مجلس الإدارة من الموارد البشرية', (await L.ev('document.body.innerText')) + L.alerts.join(), /بيسجّله المالك بس/); eq('ما اتسجّلش', w.exit['board@x.co'], undefined); eq('أخطاء', L.errs, []);
  },
  susp: async function (L) {
    var w = world(); u_(w, 'emp').status = 'suspended'; await open(L, 'hr', w); await show(L, 'emp'); var t = await ask(L, ago(4)); has('موقوف: هيتشال من المشروعات', t, /موقوف أصلًا[\s\S]*هيتشال من المشروعات يوم/); eq('مش بنقول هيتقفل', /هيتقفل/.test(t), false); await yes(L); has('الكارت', await card(L), /موقوف أصلًا.*هيتشال من المشروعات يوم/);
    has('فات', await ask(L, PAST), /هيتشال من المشروعات دلوقتي على طول/); await yes(L); eq('اتشال ولسه موقوف', [u_(w, 'emp').status, u_(w, 'emp').projects], ['suspended', []]); t = await ask(L, ''); has('هيفضل موقوف', t, /هيفضل موقوف زي ما كان[\s\S]*مشروع PX، مشروع PY/); eq('مش هيتفتح', /هيتفتح تاني/.test(t), false); await yes(L); eq('المشروعات رجعت ولسه موقوف', [u_(w, 'emp').status, u_(w, 'emp').projects.length], ['suspended', 2]); eq('أخطاء', L.errs, []);
  },
  pay: async function (L) {
    var w = world(); w.exit = {}; ['emp', 'ex'].forEach(function (k) { w.s.call('hr@x.co', 'saveLast', { email: k + '@x.co', date: LONG }); }); eq('الاتنين اتقفلوا', [u_(w, 'emp').status, u_(w, 'ex').status], ['suspended', 'suspended']);
    await open(L, 'hr', w); var go = async function (m) { await L.ev('SH.month="' + m + '";SH.data=null;SH.proj="";openHrView("hrpay");0'); await L.until('SH.data&&SH.month==="' + m + '"&&PY.data&&PY.month==="' + m + '"&&STAFF.list&&' + IDLE); await wait(60); };
    await go(M1); eq('المعفي اللي اتقفل في مرتبات شهره', await L.ev('pyPeople().filter(function(p){return p.email==="ex@x.co"}).length'), 1); eq('لحد آخر يوم: نص المرتب', await L.ev('pyCalc(pyPeople().filter(function(p){return p.email==="ex@x.co"})[0]).net'), 1500); eq('واللي بيبصم كمان', await L.ev('pyPeople().filter(function(p){return p.email==="emp@x.co"}).length'), 1);
    await L.ev('SH.proj="PY";0'); eq('فلتر المشروع القديم', (await L.ev('pyPeople().map(function(p){return p.email})')).sort(), ['emp@x.co', 'ex@x.co']); has('اسم المشروع في الكشف', await L.ev('pyScope()'), /مشروع PY/); has('والمشروع في القايمة', await L.ev('fltHtml(SH,"SH","0")'), /مشروع PY/);
    eq('قايمة الموظفين بالمشروعات الحالية بس', await L.ev('fltHit({q:"",dept:"",proj:"PY"},"emp@x.co","x")'), false);
    await go(DAY.slice(0, 7)); eq('الشهور اللي بعده: مش موجودين', await L.ev('pyPeople().filter(function(p){return /^(ex|emp)@/.test(p.email)}).length'), 0);
    u_(w, 'board').status = 'suspended'; u_(w, 'board').attendance_required = false; eq('موقوف من غير آخر يوم مش في المرتبات زي الأول', await L.ev('STAFF.list=null;staffLoad().then(function(){return pyPeople().filter(function(p){return p.email==="board@x.co"&&!p.e}).length})'), 0); eq('أخطاء', L.errs, []);
  },
  gone: async function (L) {
    var w = world(); w.s.call('hr@x.co', 'saveLast', { email: 'emp@x.co', date: PAST }); L.role = 'emp'; L.w = w; L.acts = []; await L.go('logo.svg'); await L.ev('localStorage.clear();localStorage.hc_sb=' + JSON.stringify(JSON.stringify({ access: 'fake', refresh: 'fake', exp: 4e12, email: 'emp@x.co' })) + ';0'); L.errs.length = 0; await L.go('?app=1'); await L.until('window.PROF&&PROF.status==="suspended"', 15000);
    has('كلام الحساب المقفول', await L.ev('accStatusCard()'), /حسابك مقفول\. كلّم الموارد البشرية/); eq('أخطاء', L.errs, []);
  },
  mock: async function (L) {
    L.role = 'owner'; L.w = world(); L.acts = []; await L.go('logo.svg'); await L.ev('localStorage.clear();0'); await L.go("?mock=1&app=1"); await L.until('window.SBMock&&window.attHandle', 15000); L.errs.length = 0;
    var r = await L.ev('(function(){var P=function(r){return {project:"A",name:"أ",user:"e",role:r}},U=function(id,o){return Object.assign({id:id,email:id+"@x.co",full_name:id,status:"active",attendance_required:true,departments:[]},o)};var d={users:[U("o",{is_super_admin:true}),U("h",{departments:[{id:"hr",role:"admin"}]}),U("e",{departments:[{id:"siteeng",role:"employee"}]})],members:[P("manager")],leads:{A:"e"},safe:{}},n={date:"2026-12-29",time:"10:00"},x=function(m,f,a){return SBMock.exit(d,m,"staff_exit_"+f,a,n)},o=[];' +
      'try{x("e","list",{})}catch(e){o.push(e.message)}var s=x("h","set",{p_email:"e@x.co",p_date:"2026-12-20"});o.push(s.closed,d.users[2].status,d.members.length,Object.keys(d.leads).length);d.members.push({project:"A",name:"أ",user:"o",role:"manager"});s=x("h","set",{p_email:"e@x.co",p_date:null});o.push(s.missed,d.users[2].status,d.members[1].role,d.leads.A);' +
      's=x("h","set",{p_email:"e@x.co",p_date:"2026-12-28"});o.push(s.state);n.time="12:00";x("h","list",{});o.push(d.users[2].status);return o})()');
    eq('النسخة التجريبية بنفس القواعد', r, ['آخر يوم عمل بيسجّله مدير الموارد البشرية أو المالك بس.', true, 'suspended', 0, 0, [{ p: 'أ', w: 'manager' }], 'active', 'member', 'e', 'waiting', 'suspended']); eq('أخطاء', L.errs, []);
  }
};
(async function () {
  var ks = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PARTS), files = X.files(), bad = 0;
  await Promise.all([0, 1, 2].map(async function () {
    while (ks.length) { // متصفح جديد لكل جزء
      var k = ks.shift(), L = await X.lab({ set: files, api: function (u, b, l) { return reply(l, u, b); } });
      try { await PARTS[k](L); console.log('✔ ' + k); } catch (e) { bad++; console.log('✘ ' + k + ': ' + String(e.stack || e).slice(0, 900) + '\n  errs: ' + L.errs.join(' | ').slice(0, 500) + ' alerts: ' + L.alerts.join(' | ').slice(0, 300)); } finally { await L.close(); }
    }
  }));
  console.log(bad ? bad + ' جزء فشل' : n + ' فحص تمام'); process.exit(bad ? 1 : 0);
})();
