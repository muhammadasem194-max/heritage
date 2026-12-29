/**
 * node tools/test-hr-access.js [دور …]
 * صلاحيات الموارد البشرية (phase30) في التطبيق: كل دور × كل شاشات الموارد البشرية، على 390×844، في Chrome مخفي ببروفايل مؤقت.
 * سيرفر الحضور هنا هو Code.js الحقيقي على شيت في الذاكرة (HC_SERVER). ردود قاعدة البيانات وهمية بنفس قواعد phase30 (المتجربة لوحدها في supabase/phase30_test.sql)،
 * وأي طلب القاعدة هترفضه بيتسجّل في L.denied: التطبيق المفروض ما يطلبوش أصلًا.
 */
var assert = require('assert'), fs = require('fs'), path = require('path'), X = require('./chrome-lab.js'), wait = X.wait;
var SRV = process.env.HC_SERVER || path.join(X.root, '../../heritage-server/hr-permissions'), T = path.join(SRV, 'tests');
var W = new Function('require', 'process', '__dirname', fs.readFileSync(path.join(T, 'hr-perms.test.js'), 'utf8').split('// ---- 1)')[0] + ';return { world, users, lv, HEAD, MEM, D };')(function (m) { return require(m[0] === '.' ? path.join(T, m) : m); }, { argv: [], env: {} }, T);
var IDLE = '$("overlay").style.display!=="flex"', n = 0, SHOT = process.env.SHOT, OPEN = { att: 1, fix: 2, leave: 2, dev: 2, site: 2, set: 2, file: 2, docs: 2, work: 2, asset: 2, hire: 2, post: 2 };
var DAY = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }), TECH = { open: true, photos: 0, all: false };
// الأدوار: hrw = موظف كل الأجزاء مفتوحة له بالاستثناء، hrc = مدير اتقفل عنه الحضور والإجازات والعقود والسلف، hrz = موظف اتقفل عنه كل حاجة، hrb = موارد بشرية وترميم
var U = W.users().concat([{ email: 'hrw@x.co', departments: [W.D('hr')], hr: W.lv(OPEN) }, { email: 'hrc@x.co', departments: [W.D('hr', 'admin')], hr: Object.assign({}, W.HEAD, { att: 0, leave: 0, docs: 0 }) }, { email: 'hrz@x.co', departments: [W.D('hr')], hr: W.lv({}) }, { email: 'hro@x.co', departments: [W.D('hr', 'admin')] }]);
var DN = { hr: 'إدارة الموارد البشرية', restoration: 'إدارة الترميم والصيانة', projects: 'قطاع المشروعات' }; U.forEach(function (u) { (u.departments || []).forEach(function (d) { d.name = DN[d.id]; }); });
var ALLP = ['people', 'go:hrday', 'go:hrpay', 'wages', 'pays', 'adv', 'docsdue', 'asset', 'hires', 'go:hremps', 'go:hrdev', 'go:hrsites', 'hrreports', 'go:hrset', 'hrhome'];
// الشاشات اللي بتفتح لكل دور. أي شاشة تانية لازم تترفض، ومش في القايمة
var M = { owner: ALLP, hr: ALLP, hro: ALLP, hre: ['hrhome', 'people', 'go:hrday', 'go:hremps', 'hrreports'], hrb: ['hrhome', 'people', 'go:hrday', 'go:hremps', 'hrreports'],
  hrx: ['hrhome', 'people', 'go:hrday', 'go:hremps', 'go:hrdev', 'go:hrsites', 'go:hrset', 'hrreports'], hrw: ALLP.filter(function (x) { return ['go:hrpay', 'wages', 'pays', 'adv'].indexOf(x) < 0; }),
  hrc: ['hrhome', 'people', 'wages', 'pays', 'adv', 'asset', 'hires', 'go:hremps', 'go:hrdev', 'go:hrsites', 'hrreports', 'go:hrset'], hrz: [], mov: [], board: [], head: [] };
var HRV = ['hrday', 'hrsheet', 'hrfix', 'hrpay', 'hremps', 'hrdev', 'hrsites', 'hrset'], SEES = { hrsheet: 'go:hrday', hrday: 'go:hrday' };
function user(k) { return U.filter(function (u) { return u.email === k + '@x.co'; })[0]; }
function id(u) { return u.email.split('@')[0]; }
function reply(L, u, body) {
  var k = L.role, me = user(k), a = JSON.parse(body || '{}'), h = me.hr || (me.hr === undefined && k === 'hro' ? W.HEAD : W.lv({})), head = !!h.head;
  if (/script\.google/.test(u)) {
    var p = Object.assign({}, a); L.acts.push(a.action);
    try { return [{ ok: true, data: L.w.s.call(k + '@x.co', a.action, p) }, 5]; } catch (e) { if (a.action !== 'drive') L.refused.push(a.action + ': ' + e.message); return [{ ok: false, error: e.message }, 5]; }
  }
  var f = u.split('/').pop().split('?')[0]; L.rpcs.push(f);
  var NO = function (t) { L.denied.push(f); return [{ message: t || 'مش من صلاحيتك' }, 5, 400]; }, sup = !!me.is_super_admin;
  var prof = Object.assign({ id: k, email: k + '@x.co', full_name: 'حساب ' + k, status: 'active', attendance_required: true, is_super_admin: sup, all_projects: false, departments: me.departments || [], projects: [], labor_lead: [], safety_lead: [], unread: 0, pending_count: 0, job_title: me.job_title || '', tech: TECH }, me.hr === undefined ? {} : { hr: me.hr });
  if (f === 'my_profile') return [prof, 5];
  if (f === 'my_notifications') return [[], 5]; if (f === 'posts_list') return [{ can_post: h.post > 1, posts: [] }, 5];
  if (f === 'my_perms') return [{ owner: k === 'owner', new: ['procurement'], p: {} }, 5];
  if (f === 'staff_exit_list') return head ? [{ on: true, rows: [] }, 5] : NO();
  var need = { new_hire_list: h.hire, company_workers_list: h.work, labor_projects: h.work, labor_range: h.work, payroll_month: head, v36_sat_get: h.att, admin_users: head || h.file, board_list: sup, perm_screen: k === 'owner', perm_check: k === 'owner', perm_preview: k === 'owner', perm_apply: k === 'owner' };
  if (f in need && !need[f]) return NO();
  var people = U.filter(function (x) { return x.status !== 'suspended'; });
  if (f === 'staff_directory') return [people.filter(function (x) { return h.att || h.fix || h.leave || h.dev || h.set || h.file || head || x === me; }).map(function (x) { return Object.assign({ id: id(x), email: x.email, full_name: 'حساب ' + id(x), status: 'active', departments: (x.departments || []).map(function (d) { return d.id; }), projects: [], attendance_required: true, job_title: 'وظيفة', hire_date: '2026-01-01' }, h.file || x === me ? { emp_code: 'CODE-' + id(x) } : {}); }), 5];
  if (f === 'v36_people') return [{ users: people.map(function (x) { return Object.assign({ id: id(x), n: 'حساب ' + id(x), on: true, sup: !!x.is_super_admin, deps: x.departments || [], projs: [], email: x.email, job: 'وظيفة' }, h.file || x === me ? { code: 'CODE-' + id(x) } : {}); }), workers: h.work ? [{ id: 7, n: 'عامل الشركة', j: 'حداد', c: 'C7', active: true, p: '' }] : [] }, 5];
  if (f === 'v36_load') {
    var file = function (r) { r = Object.assign({}, r); if (!head) delete r.wage; if (!h.docs && r.id !== k) { delete r.ctype; delete r.start; delete r.end; delete r.docs; } return r; };
    var rec = [].concat(h.file ? [file({ _k: 'hrx', _v: 1, id: 'emp', phone: 'PHONEMARK', ctype: 'تعاقد سري', start: '2025-01-01', end: '2027-01-05', docs: {} })] : [], h.work ? [file({ _k: 'hrx', _v: 1, id: 'w7', phone: '010', wage: 777, project: 'PX' })] : [], h.asset ? [{ _k: 'asset', _v: 1, id: 'AST-1', name: 'لابتوب', person: 'emp', cat: 'أجهزة', date: '2026-01-01', status: 'مسلمة', value: 5 }] : [],
      h.adv ? [{ _k: 'adv', _v: 1, id: 'ADV-1', person: 'emp', by: 'emp', amount: 4321, months: 3, start: '2027-01', date: '2026-12-20', status: 'قيد المراجعة' }] : [], head ? [{ _k: 'pays', _v: 1, id: 'PAYS-1', kind: 'emp', month: '2026-11', total: 98765, lines: [], status: 'قيد المراجعة', by: 'hr', date: '2026-12-01' }] : []);
    return [{ records: rec, access: [], settings: {} }, 5];
  }
  if (f === 'payroll_month') return [{ rules: { divisor: 30, over: 1, short: 1, extra: 1 }, people: [{ email: 'emp@x.co', salary: 98765, bonus: 0, deduct: 0, advance: 0, note: '' }] }, 5];
  if (f === 'admin_users') return [people.map(function (x) { return { id: id(x), email: x.email, full_name: 'حساب ' + id(x), status: 'active', departments: x.departments || [], projects: [], emp_code: 'CODE-' + id(x), hire_date: '2026-01-01' }; }), 5];
  if (f === 'labor_range' || f === 'labor_projects' || f === 'v36_proj_list') return [f === 'labor_range' ? [] : [{ id: 'PX', name: 'مشروع أ' }], 5];
  if (f === 'company_workers_list') return [[{ id: 7, n: 'عامل الشركة', j: 'حداد', c: 'C7', active: true, p: '' }], 5];
  if (f === 'perm_screen') return [permScreen(a.d), 5]; if (f === 'perm_preview') { L.preview = a; return [[{ n: 'حساب hre', key: a.p_changes[0].key, from: [0, false], to: [a.p_changes[0].l, false] }], 5]; } if (f === 'perm_apply') { L.applied = a; return [permScreen(a.p_dept), 5]; } if (f === 'perm_check') return [{ l: [], h: 'x' }, 5];
  if (f === 'new_hire_list') return [[{ id: 'new@x.co', email: 'new@x.co', n: 'موظف جديد', phone: '01012345678', dept: 'restoration', job: 'مشرف ترميم', grade: '', spec: '', hire: '2026-12-01', code: '', att: true, state: 'waiting' }], 5];
  if (f === 'new_hire_save') { L.hire = a.p; return [null, 5]; }
  if (['v36_bq_all', 'v36_sat_get', 'board_list', 'report_remind_get'].indexOf(f) < 0) L.other[f] = 1;
  return [f === 'v36_bq_all' ? {} : f === 'v36_sat_get' ? null : [], 5];
}
/** صفوف perm_catalog من ملف phase30 نفسه، والمشتريات صلاحية واحدة للتجربة (من غير max_l زي السيرفر القديم). */
var CAT = fs.readFileSync(path.join(SRV, 'supabase/phase30_hr_perms.sql'), 'utf8').split('insert into public.perm_catalog')[1].split('on conflict')[0].split('\n').filter(function (l) { return /^\s*\('hr\./.test(l); }).map(function (l) {
  var v = JSON.parse('[' + l.trim().replace(/^\(|\)[,]?$/g, '').replace(/"/g, '\\"').replace(/'([^']*)'/g, '"$1"') + ']'); return { key: v[0], name: v[2], note: v[3], sort: v[4], min_l: v[5], max_l: v[6], can_a: v[7], ml: v[10], ma: v[11], hl: v[12], ha: v[13] };
});
assert.strictEqual(CAT.length, 12);
function permScreen(d) {
  var cat = d === 'hr' ? CAT : [{ key: 'buy.sup', name: 'الموردون والأسعار', note: '', sort: 1, min_l: 0, can_a: false, ml: 1, ma: false, hl: 2, ha: false }];
  return { dept: d, mode: 'new', ver: 1, cat: cat, rows: [].concat.apply([], cat.map(function (c) { return [{ role: 'employee', key: c.key, l: c.ml, a: c.ma }, { role: 'admin', key: c.key, l: c.hl, a: c.ha }]; })), exc: [], log: [],
    people: [{ id: 'hre', n: 'حساب hre', role: 'employee', on: true, v: cat.reduce(function (o, c) { o[c.key] = [c.ml, c.ma]; return o; }, {}) }] };
}
async function role(L, k) {
  var eq = function (t, a, b) { assert.deepStrictEqual(a, b, k + ': ' + t); n++; }, me = user(k), h = me.hr === undefined ? W.HEAD : me.hr || W.lv({}), want = M[k];
  L.role = k; L.w = W.world(U); L.w.s.call('owner@x.co', 'admin', {}); /* المالك فتح الشاشة قبل كده: القايمة اتملت من حسابات الشركة */ L.acts = []; L.rpcs = []; L.refused = []; L.denied = []; L.other = {};
  await L.go('logo.svg'); await L.ev('localStorage.clear();sessionStorage.clear();localStorage.hc_sb=' + JSON.stringify(JSON.stringify({ access: 'fake', refresh: 'fake', exp: 4e12, email: k + '@x.co' })) + ';localStorage.hc_dev="d' + 'a'.repeat(24) + '";0'); L.errs.length = L.alerts.length = 0;
  await L.go('?app=1'); await L.until('window.V&&V.ready&&V.T&&' + IDLE, 15000);
  // القايمة
  var menu = await L.ev('vMenu().filter(function(g){return g[0]==="hr"}).map(function(g){return g[3].map(function(x){return x[0]})})[0]||[]');
  eq('شاشات الموارد البشرية في القايمة', ALLP.filter(function (x) { return menu.indexOf(x) >= 0; }).sort(), want.slice().sort());
  // كل شاشة: بتفتح أو بتترفض، من غير كلام مكسور ولا مبالغ ولا طلب مرفوض
  for (var v of ALLP) {
    L.refused.length = L.denied.length = 0;
    await L.ev('go("home");0'); await wait(60); await L.ev(v.indexOf('go:') ? 'vgo("' + v + '");0' : 'go("' + v.slice(3) + '");0'); await wait(200); await L.until(IDLE); await wait(80);
    var tx = await L.ev('$("app").innerText'), no = /مش من صلاحي|لموظفينها بس|لموظفينه بس|للموارد البشرية بس|ومدير الموارد البشرية بس|للإدارة بس|مش مفتوح/.test(tx) || !tx.trim() || /^أهلًا حساب/.test(tx.trim()), op = want.indexOf(v) >= 0;
    eq('شاشة ' + v + (op ? ' بتفتح' : ' مقفولة') + ' | ' + tx.slice(0, 160).replace(/\n/g, ' / '), !no, op);
    eq('مفيش كلام مكسور في ' + v, (tx.match(/.{0,60}(undefined|NaN|\[object).{0,40}/) || [])[0], undefined);
    eq('ولا طلب السيرفر بيرفضه في ' + v, [L.refused.slice(), L.denied.slice()], [[], []]);
    if (!h.head) eq('ولا مبلغ مرتب أو يومية في ' + v, /777|98,?765/.test(tx), false);
    if (!h.adv) eq('ولا مبلغ سلفة في ' + v, /4,?321/.test(tx), false);
    if (!h.docs && op) eq('ولا عقد في ' + v, /تعاقد سري|0?5[\/ ]0?1[\/ ]2027|٥ يناير ٢٠٢٧|5 يناير 2027/.test(tx), false);
    if (k === 'hr' && v === 'adv') eq('العلامة شغالة: المدير شايف مبلغ السلفة', /4,?321/.test(tx), true); if (k === 'hr' && v === 'pays') eq('والكشف', /98,?765/.test(tx), true);
    if (k === 'hr' && v === 'docsdue') eq('والعقد', /5[\/ ]0?1[\/ ]2027|5 يناير 2027|٥ يناير ٢٠٢٧/.test(tx) || tx, true);
    if (SHOT && op) await L.shot(path.join(SHOT, k + '-' + v.replace(/\W/g, '_') + '.png'));
  }
  // التبويبات جوه الحضور
  for (var t of HRV) {
    L.refused.length = 0; await L.ev('go("home");0'); await L.ev('openHrView("' + t + '");0'); await wait(200); await L.until(IDLE); await wait(60); var tt = await L.ev('$("app").innerText');
    var can = { hrday: h.att, hrsheet: h.att, hrfix: h.fix, hrpay: h.head && h.att, hremps: h.file || h.set, hrdev: h.dev, hrsites: h.site, hrset: h.set }[t]; if (k === 'owner') can = 1;
    eq('تبويب ' + t + ' | ' + tt.slice(0, 120).replace(/\n/g, ' / '), !/مش من صلاحي|لموظفينها بس|للموارد البشرية بس|^\s*أهلًا حساب/.test(tt) && !!tt.trim(), !!can); eq('من غير رفض في ' + t, L.refused.slice(), []);
    if (can && t === 'hrsheet') eq('الشيت فيه كل الموظفين', /emp@x\.co|حساب emp/.test(tt), true);
  }
  // ملف موظف
  if (h.file) {
    await L.ev('vgo("emp/emp/info");0'); await wait(150); await L.until(IDLE); var ft = await L.ev('$("app").innerText'); eq('ملف الموظف بيفتح ببياناته', [/PHONEMARK/.test(ft), /CODE-emp/.test(ft)], [true, true]); eq('تبويب الأجر', await L.ev('!!document.querySelector("[onclick*=\\"emp/emp/pay\\"]")'), !!h.head);
    eq('تعديل الملف', await L.ev('vR.hf("emp",2)'), h.file > 1); eq('ملفه هو ما يعدّلوش', await L.ev('vR.hf("' + k + '",2)'), !!h.head && h.file > 1);
  }
  // التعيين: الإضافة والإدارة والوظيفة للمدير بس (new_hire_save)، وغيره بيعدّل الباقي والإدارة والوظيفة بيتبعتوا زي ما هم
  if (h.hire > 1) {
    await L.ev('vgo("hires");0'); await wait(150); await L.until(IDLE + '&&V.hires&&V.hires.length'); await wait(80);
    eq('زرار إضافة تعيين', await L.ev('[].some.call(document.querySelectorAll("#app [onclick]"),function(b){return b.getAttribute("onclick").indexOf("vHireNew")>=0})'), !!h.head);
    await L.ev('vHireEdit("new@x.co");0'); await wait(100);
    eq('خانات الإدارة والوظيفة', await L.ev('["dept","job","grade","phone"].map(function(x){return !!$("vf_"+x)})'), [!!h.head, !!h.head, !!h.head, true]);
    L.hire = null; await L.ev('vSet("phone","01099999999");vSubmit();0'); await wait(200); await L.until(IDLE);
    eq('التعديل اتبعت بنفس الإدارة والوظيفة', L.hire && [L.hire.phone, L.hire.dept, L.hire.job], ['01099999999', 'restoration', 'مشرف ترميم']);
  }
  // ملف المالك والمدير: يتشاف، وما يتعدّلش غير منهم
  if (h.file) eq('ملف المالك والمدير', await L.ev('["owner","hr"].map(function(x){return [vR.hf(x),vR.hf(x,2)]})'), ['owner', 'hr'].map(function () { return [true, !!h.head && h.file > 1]; }));
  eq('السيلفي والتقارير والوش', L.acts.filter(function (a) { return /^(photo|leaveReport|faceRef|faceRecheck)$/.test(a) && !h.head; }), []);
  eq('النشر', await L.ev('canPost()'), h.post > 1);
  // شاشة الصلاحيات: للمالك بس، والإدارتين
  L.denied.length = 0; await L.ev('vgo("dperm");0'); await wait(250); await L.until(IDLE); var px = await L.ev('$("app").innerText');
  if (k !== 'owner') { eq('شاشة الصلاحيات مقفولة', [/الموردون والأسعار|كشوف الحضور والانصراف/.test(px), L.rpcs.indexOf('perm_screen')], [false, -1]); }
  else {
    eq('المشتريات زي ما هي', [/الموردون والأسعار/.test(px), /عضو مجلس الإدارة معاه كل الصلاحيات دايمًا/.test(px), /الجدول ده هو اللي بيحكم صلاحيات المشتريات/.test(px)], [true, true, true]);
    await L.ev('vDpDept("hr");0'); await wait(200); await L.until('V.dp&&V.dp.d&&V.dp.d.dept==="hr"'); await wait(80); px = await L.ev('$("app").innerText');
    eq('الأجزاء الـ 12', CAT.filter(function (c) { return px.indexOf(c.name) < 0; }), []); eq('ومفيش مفتاح لحاجة حساسة', CAT.filter(function (c) { return /مرتب|سلف|سيلفي|تقارير طبية|يومي/.test(c.name); }), []);
    var opt = function (r, key) { return L.ev('[].map.call($("dp_' + r + '_hr_' + key + '").options,function(o){return +o.value})'); };
    eq('الحضور: مقفول أو يشوف بس', await opt('employee', 'att'), [0, 1]); eq('المنشورات: القراية ما بتتقفلش', await opt('employee', 'post'), [1, 2]); eq('الملفات', await opt('employee', 'file'), [0, 1, 2]);
    if (SHOT) await L.shot(path.join(SHOT, 'owner-dperm-hr.png'));
    await L.ev('vDpSet("employee","hr.leave",1,null);0'); await L.ev('vDpDept("procurement");0'); eq('اختيار ما اتحفظش بيمنع التنقل', await L.ev('VDPD'), 'hr');
    await L.ev('vDpReview();0'); await wait(200); await L.until(IDLE); await L.ev('vDpGo();0'); await wait(300); await L.until(IDLE); eq('اتحفظ للموارد البشرية', [L.applied.p_dept, L.applied.p_changes], ['hr', [{ role: 'employee', key: 'hr.leave', l: 1, a: false }]]);
    await L.ev('vDpEx();0'); await L.ev('$("dx_k").value="hr.att";vDpExK();0'); eq('الاستثناء بنفس الحدود', await L.ev('[].map.call($("dx_l").options,function(o){return +o.value})'), [0, 1]); await L.ev('vClose();0');
  }
  eq('أخطاء جافاسكربت', L.errs, []); console.log('✔ ' + k + (Object.keys(L.other).length ? '  | ردود فاضية: ' + Object.keys(L.other).join() : '') + (L.alerts.length ? '  | رسائل: ' + L.alerts.join(' / ') : ''));
}
(async function () {
  var want = process.argv.slice(2), ks = Object.keys(M).filter(function (k) { return !want.length || want.indexOf(k) >= 0; }), files = X.files(process.env.REV), bad = 0;
  await Promise.all([0, 1, 2].map(async function () {
    if (!ks.length) return; var L = await X.lab({ set: files, api: function (u, b, l) { return reply(l, u, b); } });
    try { while (ks.length) { var k = ks.shift(); try { await role(L, k); } catch (e) { bad++; console.log('✘ ' + k + ': ' + String(e.stack || e).slice(0, 900) + '\n  errs: ' + L.errs.join(' | ').slice(0, 500) + ' alerts: ' + L.alerts.join(' | ').slice(0, 300)); } } } finally { await L.close(); }
  }));
  console.log(bad ? bad + ' دور فشل' : n + ' فحص تمام'); process.exit(bad ? 1 : 0);
})();
