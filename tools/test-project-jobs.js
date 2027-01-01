/**
 * node tools/test-project-jobs.js        SHOT=فولدر بيحفظ الصور. REV=commit بيجرّب نسخة قديمة بدل الفولدر ده (المتوقع إنها تفشل قبل التعديل).
 * الأدوار الجديدة في المشروع (فرد أمن، مسؤول مخازن، بوفيه): الاختيار في التعيين، والقفل في كل شاشة صلاحيات، ونسخة v60 القديمة لما تلاقيهم.
 * Chrome مخفي ببيانات وهمية. قواعد القاعدة متجربة لوحدها في supabase/phaseNN_test.sql.
 */
var assert = require('assert'), path = require('path'), X = require('./chrome-lab.js'), OLD = '50029cb', SHOT = process.env.SHOT, n = 0;
var SIX = ['مدير مكتب فني بالموقع', 'مهندس مكتب فني', 'مهندس تنفيذ بالموقع', 'أخصائي ترميم', 'مشرف ترميم', 'مشرف موقع'], NEW = ['فرد أمن', 'مسؤول مخازن', 'بوفيه'], KEYS = ['toh', 'toe', 'sup', 'spec', 'fore', 'svr', 'guard', 'store', 'buffet'];
var DEP = { head: ['projects', 'admin'], gd: ['projects', 'employee'], st: ['projects', 'employee'], bf: ['projects', 'employee'], fr: ['restoration', 'employee'], nw: ['projects', 'employee'] };
var NM = { head: 'رئيس تجربة', gd: 'موظف أول', st: 'موظف تاني', bf: 'موظف تالت', fr: 'مشرف تجربة', nw: 'موظف جديد' }, PRJ = [{ id: 'PX', name: 'مشروع أ' }, { id: 'PY', name: 'مشروع ب' }];
function eq(t, a, b) { assert.deepStrictEqual(a, b, t); n++; }
function world() { return { mem: { gd: 'PX', st: 'PX', bf: 'PX', fr: 'PX' }, acc: { gd: { role: 'guard', acc: {} }, st: { role: 'store', acc: { buy: 1, rec: 1, req: 1, daily: 2 } }, bf: { role: 'buffet', acc: {} }, fr: { role: 'fore', acc: { daily: 1 } } }, posts: [] }; }
function reply(L, u, body) {
  var w = L.w, me = L.role, f = u.split('/').pop().split('?')[0], a = JSON.parse(body || '{}');
  if (/script\.google/.test(u)) return a.action === 'drive' ? [{ ok: true, data: a.op === 'projects' ? PRJ.map(function (p) { return { id: p.id, name: p.name, description: '' }; }) : [] }, 5] : null;
  var deps = function (k) { return [{ id: DEP[k][0], role: DEP[k][1] }]; }, pr = function (k) { return w.mem[k] ? [{ id: w.mem[k], name: 'مشروع أ', role: 'member' }] : []; }, ks = Object.keys(DEP);
  if (f === 'my_profile') return [{ id: me, email: me + '@x.co', full_name: NM[me], status: 'active', attendance_required: true, is_super_admin: false, all_projects: me === 'head', departments: deps(me), projects: pr(me).map(function (p) { return Object.assign({ open: false, unread: 0 }, p); }), labor_lead: [], safety_lead: [], unread: 0, pending_count: 0, job_title: '', tech: { open: me === 'head', photos: 0, all: false } }, 5];
  if (f === 'sector_people') return [ks.map(function (k) { return { id: k, full_name: NM[k], email: k + '@x.co', job_title: '', can_assign: true, departments: deps(k), projects: pr(k) }; }), 5];
  if (f === 'v36_people') return [{ users: ks.map(function (k) { return { id: k, n: NM[k], on: true, sup: false, deps: deps(k), projs: pr(k), job: k === 'gd' ? 'فرد أمن' : '' }; }), workers: [] }, 5];
  if (f === 'v36_proj_list') return [PRJ, 5];
  if (f === 'v36_load') return [{ records: [{ _k: 'job', _v: 1, id: 'JOB-0001', name: 'فرد أمن', dept: 'projects', grade: '7', role: 'guard' }], access: Object.keys(w.acc).map(function (k) { return { project: 'PX', user: k, role: w.acc[k].role, acc: w.acc[k].acc }; }), settings: {} }, 5];
  if (f === 'set_project_member') { w.posts.push([f, a.target, a.new_role]); w.mem[a.target] = a.p_project; return [null, 5]; }
  if (f === 'v36_set_access') { w.posts.push([f, a.p_user, a.p_role, a.p_key, a.p_val]); var x = w.acc[a.p_user] = w.acc[a.p_user] || { role: 'spec', acc: {} }; if (a.p_role) w.acc[a.p_user] = { role: a.p_role, acc: {} }; else x.acc[a.p_key] = a.p_val; return [true, 5]; }
  if (f === 'case_people') return [{ lead: null, workers: [], staff: ['gd', 'fr'].map(function (k) { return { id: k, n: NM[k], j: '', mgr: false }; }) }, 5];
  return null;
}
var IDLE = '$("overlay").style.display!=="flex"', TXT = 'document.querySelector("#app").innerText';
async function open(rev, role, en) {
  var L = await X.lab({ set: X.files(rev), api: function (u, b, l) { return reply(l, u, b); } }); L.role = role; L.w = world();
  await L.go('logo.svg'); await L.ev('localStorage.hc_sb=' + JSON.stringify(JSON.stringify({ access: 'fake', refresh: 'fake', exp: 4e12, email: role + '@x.co' })) + ';localStorage.hc_dev="d' + 'a'.repeat(24) + '";' + (en ? 'localStorage.hc_lang="en";' : '') + '0');
  await L.go('?app=1'); await L.until(role === 'head' ? 'window.V&&window.S&&typeof vPRole==="function"&&' + IDLE : 'location.search===""&&/الحضور والانصراف/.test(document.body.innerText)', 15000);
  return L;
}
async function view(L, p) { await L.ev('vgo(' + JSON.stringify(p) + ');0'); await L.until('S.view==="x"&&V.p===' + JSON.stringify(p) + '&&V.ready&&' + IDLE); return L.ev(TXT); }
var sel = function (q) { return 'Array.from(document.querySelectorAll(' + JSON.stringify(q) + ')).map(function(s){return Array.from(s.options).map(function(o){return o.text})})'; };
async function assign(L) { await L.ev('go("assign");0'); await L.until('S.view==="assign"&&window.SEC&&SEC.people&&SEC.people.length&&V.ready&&' + IDLE); await L.ev('SEC.open.nw=true;SEC.open.gd=true;secRR();0'); await L.until('document.querySelector("#app .acc-box select")'); }
var clean = function (L, t) { eq(t + ': من غير أخطاء', [L.errs, L.alerts], [[], []]); };

async function fresh() { // النسخة الجديدة، رئيس القطاع
  var L = await open(process.env.REV, 'head');
  try {
    await L.until('V.ready');
    eq('القديم بنفس الترتيب والأكواد، والتلاتة في الآخر', await L.ev('vAsgOpts()'), KEYS.map(function (k, i) { return ['member:' + k, SIX.concat(NEW)[i]]; }));
    await assign(L);
    var o = await L.ev(sel('#app .acc-box select')); eq('قايمة التعيين', o[0], ['—'].concat(SIX, NEW, 'مدير المشروع'));
    await X.wait(300); eq('التعيين: من غير مربع بحث', await L.ev('document.querySelectorAll("#app .vsrch").length'), 0);
    if (SHOT) { await L.ev('(function(){var s=document.querySelector("#app .acc-box select");s.size=s.options.length;s.style.cssText="height:auto;background-image:none;overflow:hidden";s.scrollIntoView({block:"center"})})()'); await L.shot(path.join(SHOT, 'project-jobs-list.png')); await L.ev('secRR();0'); }
    for (var i = 0; i < 3; i++) { // تعيين جديد، وبعده تغيير الدور من نفس القايمة
      L.w.posts = []; await L.ev('secAssign("PX","nw","member:' + KEYS[6 + i] + '");0'); await L.until('vPRole("PX","nw")==="' + KEYS[6 + i] + '"&&' + IDLE);
      eq('الحفظ: ' + NEW[i], L.w.posts, (i ? [] : [['set_project_member', 'nw', 'member']]).concat([['v36_set_access', 'nw', KEYS[6 + i], null, null]]));
    }
    var t = await view(L, 'p/PX/perm'); assert(t.indexOf('من غير صلاحيات في المشروع') >= 0); n++;
    if (SHOT) { await L.ev('document.querySelector("#app .alert.info").scrollIntoView({block:"center"})'); await X.wait(3000); await L.shot(path.join(SHOT, 'project-jobs-perm.png')); }
    eq('ولا خانة مفتوحة للتلاتة، والباقي زي ما هو', await L.ev('["gd","st","bf","nw","fr"].map(function(k){return document.querySelectorAll("#app [id^=pa_][id$=_"+k+"]").length})'), [0, 0, 0, 0, 7]);
    await X.wait(300); eq('من غير مربع بحث فوق الأسماء', await L.ev('document.querySelectorAll("#app .vsrch").length'), 0);
    eq('الدور الحالي ظاهر', await L.ev('Array.from(document.querySelectorAll("#app .vpr select.vprs")).slice(0,5).map(function(s){return s.options[s.selectedIndex].text}).sort()'), ['فرد أمن', 'مسؤول مخازن', 'بوفيه', 'بوفيه', 'مشرف ترميم'].sort());
    eq('أصفار حتى لو فيه قيم متسجّلة', await L.ev('Object.keys(vAcc("PX","st")).filter(function(k){return vAcc("PX","st")[k]})'), []);
    eq('دور قديم: صلاحياته وتعديله زي ما هم', await L.ev('vAcc("PX","fr")'), { team: 1, plan: 0, daily: 1, photos: 0, docs: 0, quality: 2, boq: 0, buy: 0, req: 0, rec: 0 });
    t = await view(L, 'pdef'); eq('الصلاحيات الجاهزة: الستة بس', await L.ev('Array.from(document.querySelectorAll("#app .vprg h3")).map(function(x){return x.innerText})'), SIX);
    eq('دليل الوظايف: الستة بس، وما بيدّيش الدور لوحده', await L.ev('[V.T.job.fields.filter(function(f){return f.k==="role"})[0].opt().map(function(x){return x[1]}),vJobRole("فرد أمن")]'), [SIX, '']);
    await view(L, 'pperm'); await L.ev('V.pp.u="st";vRR();0'); t = await L.ev(TXT); eq('صلاحيات الأشخاص: كله مقفول', [await L.ev('document.querySelectorAll("#app [id^=pp_k_]").length'), t.split('دوره في المشروع من غير صلاحيات').length - 1], [0, 8]);
    eq('مسؤول السيفتي: مش من التلاتة', await L.ev('(function(){SF.leadOpen=true;SF.leadPid="PX";SF.people={PX:{lead:null,workers:[],staff:[{id:"gd",n:"أ"},{id:"fr",n:"ب"}]}};var d=document.createElement("div");d.innerHTML=sfLeadHtml([{id:"PX",name:"س"}]);return Array.from(d.querySelector("#sf_lead").options).map(function(o){return o.value})})()'), ['', 'fr']);
    clean(L, 'رئيس القطاع');
  } finally { await L.close(); }
}
async function english() {
  var L = await open(process.env.REV, 'head', true);
  try { await L.until('V.ready'); eq('الترجمة', await L.ev(JSON.stringify(NEW) + '.map(function(x){return I18N.tr(x)})'), ['Security guard', 'Storekeeper', 'Buffet attendant']); await assign(L); clean(L, 'إنجليزي'); } finally { await L.close(); }
}
async function guard() { // فرد الأمن نفسه: طلب التطبيق الكامل، فرجع لشاشة الحضور
  var L = await open(process.env.REV, 'gd');
  try { var t = await L.ev('document.body.innerText'); eq('الرئيسية: الحضور بس، من غير الإدارة الفنية ولا المشروع', [/الحضور والانصراف/.test(t), /الإدارة الفنية|مشروع أ/.test(t)], [true, false]); clean(L, 'فرد الأمن'); } finally { await L.close(); }
}
async function old() { // v60 والسيرفر بيرجّعله الأدوار الجديدة
  var L = await open(OLD, 'head');
  try {
    await L.until('V.ready'); eq('v60 ما فيهاش الأدوار', await L.ev('Object.keys(VPR)'), KEYS.slice(0, 6)); await assign(L);
    for (var p of ['p/PX/perm', 'p/PX/team', 'pdef', 'pperm']) assert((await view(L, p)).indexOf('حصلت مشكلة') < 0, p);
    await L.ev('V.pp.u="gd";vRR();0'); eq('الفتح ما بيحفظش حاجة', L.w.posts, []);
    await L.ev('vAccSet("PX","fr","daily",2);0'); await L.until('vAcc("PX","fr").daily===2&&' + IDLE);
    eq('حفظ لحد تاني ما بيلمسش أدوارهم', [L.w.posts, L.w.acc.gd.role, L.w.acc.st.role, L.w.acc.bf.role], [[['v36_set_access', 'fr', null, 'daily', 2]], 'guard', 'store', 'buffet']); clean(L, 'v60');
  } finally { await L.close(); }
}
(async function () {
  var r = await Promise.allSettled([fresh(), english(), guard(), old()].map(function (p, i) { return p.then(null, function (e) { throw new Error(['الجديدة', 'الإنجليزي', 'فرد الأمن', 'v60'][i] + ': ' + e.message.slice(0, 900)); }); }));
  var bad = r.filter(function (x) { return x.status === 'rejected'; }); bad.forEach(function (x) { console.error('✘ ' + x.reason.message); });
  if (bad.length) process.exit(1); console.log('OK ' + n);
})();
