/**
 * V36 — الأساس: البيانات، الصلاحيات، محرّك السجلات (قايمة، بحث، فلتر، إضافة، تعديل، اعتماد، تفاصيل)، والتنقل.
 * كل البيانات من قاعدة البيانات (دوال v36_* في phase14_v36.sql). السيرفر هو اللي بيقرر مين يشوف ومين يحفظ ومين يعتمد،
 * والقواعد اللي هنا بتخفي الزراير اللي مش من صلاحية الحساب بس.
 * المسار: vgo('po/PO-0001'). الشاشات في V.P، وأنواع السجلات في V.T.
 */
var V = { d: null, T: {}, P: {}, p: 'home', stack: [], ret: null, flt: {}, pg: {}, fm: null, open: {}, files: {}, lab: {}, pay: {}, site: {}, ready: false };

// ================= البيانات =================
/** كل اللي الحساب ده يقدر يشوفه بيتحمّل مرة لما يدخل، وبيتحمّل تاني بعد كل حفظ. */
function vEmptyDb() { return { flow: {}, rdef: {}, pdef: {}, mgacc: {}, dopen: {}, pins: {}, prole: {}, pacc: {}, npl: [], efum: {}, bwrm: {}, sbxm: {} }; }
function vDb() { return V.d || (V.d = vEmptyDb()); }
/** الكاش بس. الحفظ نفسه بيروح للسيرفر (vDo). */
function vSave() { V.c = null; }
function vRpc(fn, a) { return SB.rpc(fn, a || {}); }
/** صلاحيات الإدارات للحساب ده. null = السيرفر ما فيهوش النظام ده (404)، أو اترجع عنه (403): القواعد القديمة.
 * أي غلطة تانية (نت أو تأخير) مش معناها «القواعد القديمة»: بنكمّل بآخر صلاحيات اتحمّلت، ولو دي أول مرة التحميل كله بيفشل ويتعاد. */
function vPermGet() {
  return vRpc('my_perms').then(function (x) { return x || null; }, function (e) {
    if (MOCK || e.status === 404 || e.status === 403) return null;
    if (V.permOk && !/^AUTH:/.test(e.message)) return V.perm;
    throw e;
  });
}
/** fresh = بعد حفظ: لو فيه تحميل شغال من قبل الحفظ، بنستناه ونحمّل تاني علشان نجيب آخر بيانات. */
function vLoad(fresh) {
  if (V.loading) return fresh ? V.loading.catch(function () { }).then(function () { return vLoad(); }) : V.loading;
  var me = vMe(), bqE = '';
  // الكميات الفعلية والمنفذة: لو ما اتحمّلتش بنكمّل بالباقي، بس بنحفظ الغلطة (V.bqErr) علشان نحذّر ونمنع رفع التقارير بأرقام ناقصة
  V.loading = Promise.all([vRpc('v36_load'), vRpc('v36_people'), vRpc('v36_proj_list'), vRpc('v36_bq_all').catch(function (e) { bqE = e && e.message || 'خطأ'; return {}; }), vPermGet()]).then(function (x) {
    var L = x[0] || {}, s = L.settings || {}, d = vEmptyDb();
    d.flow = s.flow || {}; d.rdef = s.rdef || {}; d.dopen = s.dopen || {}; d.npl = (s.np || {}).ids || []; d.efum = {}; d.bwrm = {}; d.sbxm = {}; d.pins[me || 'x'] = s['pins:' + me] || [];
    Object.keys(s).forEach(function (k) { if (k.indexOf('pdef:') === 0) d.pdef[k.slice(5)] = s[k]; else if (k.indexOf('mgacc:') === 0) d.mgacc[k.slice(6)] = s[k]; else if (k.indexOf('efu:') === 0) { d.efum[k.slice(4)] = s[k].u || ''; d.bwrm[k.slice(4)] = s[k].b || []; } else if (k.indexOf('sbx:') === 0) d.sbxm[k.slice(4)] = s[k].u; });
    (L.access || []).forEach(function (a) { var k = a.project + ':' + a.user; d.prole[k] = a.role; if (a.acc && Object.keys(a.acc).length) d.pacc[k] = a.acc; });
    (L.records || []).forEach(function (r) { (d[r._k] = d[r._k] || []).push(r); });
    d.bqm = x[3] || {}; V.perm = x[4]; V.permOk = true; V.bqErr = bqE; V.d = d; V.ppl = x[1] || { users: [], workers: [] }; V.prj = x[2] || []; V.ready = true; V.err = ''; V.c = null; V.lab = {}; V.pay = {}; V.site = {};
    if (typeof STAFF !== 'undefined') STAFF.list = null; if (typeof CW !== 'undefined') CW.list = null;
    if (typeof vOrgSync === 'function') vOrgSync();
  });
  V.loading.then(function () { V.loading = null; }, function (e) { V.loading = null; V.err = e.message; });
  return V.loading;
}
/** حفظ على السيرفر، وبعده البيانات بتتحمّل تاني. لو السيرفر رفض، الرسالة بتظهر والشاشة بتفضل زي ما هي. */
function vDo(p, ok, bad) {
  busy('بحفظ…');
  p.then(function (res) { return vLoad(1).then(function () { return res; }); }).then(function (res) { done(); if (ok) ok(res); }, function (e) {
    done(); if (/^AUTH:/.test(e.message)) return fail(e);
    toast(e.message, 5000); if (bad) bad(e);
    vLoad().then(function () { if (!bad) vLater(); }).catch(function () { });
  });
}
/** بعد ما حاجة اتحمّلت لوحدها (المقايسة، العمالة، المرتبات): الصفحة المفتوحة بتترسم تاني في نفس مكانها. */
function vLater() {
  if (!signedIn() || $('vm') && !$('vm').classList.contains('hide')) return;
  var y = window.scrollY; if (S.view === 'x') { vRender(); window.scrollTo(0, y); } else if (S.view === 'home') { renderHome(); window.scrollTo(0, y); }
}
function vAll(c) { var d = vDb(); return d[c] = d[c] || []; }
function vGet(c, id) { return vAll(c).filter(function (r) { return r.id === id; })[0]; }
function vMe() { return PROF ? PROF.id : ''; }
function vMyName() { return PROF ? PROF.full_name : ''; }
/** سجل الحركة بيتكتب على السيرفر مع كل حفظ. */
function vHist() { }
/** كاش لكل رسمة. */
function vC(k, fn) { V.c = V.c || {}; return k in V.c ? V.c[k] : (V.c[k] = fn()); }

// ================= الناس والمشروعات =================
function vPeople() {
  return vC('people', function () {
    var d = V.ppl || { users: [], workers: [] }, hx = {}; vAll('hrx').forEach(function (x) { hx[x.id] = x; });
    return (d.users || []).map(function (u) {
      return { id: u.id, k: 'emp', n: u.n || '', code: u.code || '', job: u.job || (u.sup ? 'عضو مجلس إدارة' : ''), email: u.email || '', hire: u.hire || '', on: !!u.on, sup: !!u.sup, deps: u.deps || [], x: hx[u.id] || {}, projs: u.projs || [] };
    }).concat((d.workers || []).map(function (w) {
      var x = hx['w' + w.id] || {};
      return { id: 'w' + w.id, k: 'wrk', n: w.n || '', code: w.c || '', job: w.j || '', email: '', hire: x.start || '', on: !!w.active, deps: [{ id: x.dept || 'restoration', role: 'employee' }], x: x, projs: x.project ? [{ id: x.project, role: 'worker' }] : [] };
    }));
  });
}
function vPerson(id) { return vC('p:' + id, function () { return vPeople().filter(function (p) { return p.id === id; })[0]; }); }
function vPName(id) { var p = vPerson(id); return p ? p.n : id || '—'; }
/** المشروعات اللي الحساب ده يشوفها (من السيرفر). والبيانات الزيادة (العميل، العقد، الميزانية) في pinfo. */
function vProjects(all) {
  var l = vC('projects', function () {
    var np = vDb().npl || [];
    return (V.prj || []).filter(function (s) { return np.indexOf(s.id) < 0; }).map(function (s) { var i = vGet('pinfo', s.id) || {}; return Object.assign({ code: '', short: s.name, status: 'قيد التجهيز', plan: 0 }, i, { id: s.id, name: s.name }); });
  });
  return all ? l : l.filter(function (p) { return vR.seesP(p.id); });
}
function vProj(id) { return vProjects(true).filter(function (p) { return p.id === id; })[0]; }
function vProjName(id) { var p = vProj(id) || (V.prj || []).filter(function (s) { return s.id === id; })[0]; return p ? p.short || p.name : 'عام'; }
/** ملف التوثيق بتاع المشروع (المقايسة والصور) من الدرايف. بيتحمّل أول مرة يتطلب، وبعدها الصفحة بتترسم تاني. cached = من غير تحميل. */
function vFile(pid, cached) {
  if (!pid) return null;
  var f = V.files[pid];
  if (f === undefined && !cached) {
    V.files[pid] = null;
    if (canDocs()) api('getProject', pid).then(function (p) { V.files[pid] = p || false; V.c = null; vFileDone(); }).catch(function () { V.files[pid] = false; vFileDone(); });
  }
  return f || null;
}
/** ملف المشروع وصل: لو فيه فورم مفتوح نرسمه تاني علشان قايمة البنود تظهر، وإلا نحدّث الصفحة. */
function vFileDone() { if (V.fm && $('vm') && !$('vm').classList.contains('hide') && document.querySelector('.vm-c .vfm')) vFormDraw(); else vLater(); }
/** سطر يوضّح ليه قايمة البنود أو النشاطات فاضية في الفورم. */
function vEmptyHint(f, r) {
  if (!r.project) return '';
  if (f.t === 'boq') {
    if (vBoq(r.project, 1).length) return '';
    if (!canDocs()) return 'حسابك مش بيشوف ملفات المشروعات على الدرايف، فمفيش بنود تظهر.';
    return V.files[r.project] == null ? 'بحمّل المقايسة…' : 'المشروع ده ملوش مقايسة على الدرايف.';
  }
  if (f.t === 'ref' && f.to === 'act' && !vAll('act').some(function (a) { return !f.only || f.only(a, r); })) return 'مفيش أنشطة للمشروع ده — بتتضاف من البرنامج الزمني.';
  return '';
}
/** المقايسة: وقت التجهيز في boq، وبعد مرحلة أثناء الأعمال في during.boq. */
function vBoq(pid, cached) { var f = vFile(pid, cached); return ((f && (f.during ? f.during.boq : f.boq)) || []).filter(function (b) { return !b.section; }); }
function vBoqItem(pid, no) { return vBoq(pid).filter(function (b) { return b.no === no; })[0]; }
/** كشف العمالة اليومي لكل المشروعات اللي الحساب يقدر يشوف عمالتها، في شهر (أو آخر سنة لمشروع واحد). بيتحمّل أول مرة يتطلب. */
function vLabRange(key, list, from, to) {
  if (V.lab[key]) return V.lab[key];
  var o = V.lab[key] = [];
  Promise.all(list.map(function (pid) { return vRpc('labor_range', { p_project: pid, p_from: from, p_to: to }).then(function (l) { return (l || []).map(function (x) { return { project: pid, day: x.day, workers: x.workers || [] }; }); }, function () { return []; }); }))
    .then(function (all) { [].concat.apply([], all).forEach(function (x) { o.push(x); }); if (o.length) { V.c = null; vLater(); } });
  return o;
}
/** الموارد البشرية: الأيام اللي فاتت بس (يوميات العمال)، والسيرفر هو اللي بيشيل النهارده. */
function vLabSees(pid) { return hrP('work') || vR.head() || vR.mgr(pid) || techAll(); }
function vLab(m) {
  var e = new Date(+m.slice(0, 4), +m.slice(5, 7), 0);
  return vLabRange('m:' + m, vProjects(true).filter(function (p) { return vLabSees(p.id); }).map(function (p) { return p.id; }), m + '-01', m + '-' + pad(e.getDate(), 2));
}
function vLabP(pid) { return vLabSees(pid) ? vLabRange('p:' + pid, [pid], addDays(today(), -365), today()) : []; }
/** المرتبات المتسجلة في شهر (للموارد البشرية بس). */
function vPayM(m) {
  if (!vR.hr()) return [];
  if (!V.pay[m]) { var o = V.pay[m] = []; vRpc('payroll_month', { p_month: m }).then(function (d) { (d && d.people || []).forEach(function (x) { o.push(x); }); if (o.length) { V.c = null; vLater(); } }).catch(function () { }); }
  return V.pay[m];
}
function vEntries(pid) { var f = vFile(pid); return (f && f.during && f.during.entries || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : a.created < b.created ? 1 : -1; }); }
function vMembers(pid) { return vPeople().filter(function (p) { return p.on && p.projs.some(function (x) { return x.id === pid; }); }); }
function vMgr(pid) { return vPeople().filter(function (p) { return p.projs.some(function (x) { return x.id === pid && x.role === 'manager'; }); })[0]; }

// ================= الصلاحيات =================
var vR = {
  sup: function () { return isSuper(); },
  adm: function (d) { return isSuper() || adminDepts().indexOf(d) >= 0; },
  /** مدير الموارد البشرية (أو المالك): المرتبات واليوميات والوظايف. باقي الأجزاء كل واحد بصلاحيته: hrP(الجزء، المستوى) في attend-me.js. */
  hr: function () { return isSuper() || adminDepts().indexOf('hr') >= 0; },
  /** ملف الشخص ده: العامل تبع «العمالة»، والموظف تبع «ملفات الموظفين». زي hr_rec على السيرفر. */
  hf: function (id, n) { return hrP(String(id).charAt(0) === 'w' && /^w\d+$/.test(id) ? 'work' : 'file', n) && ((n || 1) < 2 || vR.hr() || id !== vMe() && !vR.hb(id)); },
  /** المالك أو مدير الموارد البشرية (hr_boss): بياناتهم ما يعدّلهاش موظف الموارد البشرية. */
  hb: function (id) { var p = vPerson(id); return !!p && (p.sup || p.deps.some(function (d) { return d.id === 'hr' && d.role === 'admin'; })); },
  /** يشوف كل السلف: مدير الموارد البشرية، أو المالية لو مفتوحة. */
  advV: function () { return vR.hr() || vFinOn() && vR.finH(); },
  /** المالية. ولو الإدارة المالية مقفولة، شغلها بيروح للمشتريات. */
  fin: function () { return vFinOn() ? memberOf('finance') : memberOf('procurement'); },
  /** تسجيل الدفع وحذف سجلات الفلوس: مدير المالية، ولو المالية مقفولة مدير المشتريات. */
  finA: function () { return vR.adm(vFinOn() ? 'finance' : 'procurement'); },
  /** صرف السلف والمرتبات ويوميات العمال: مدير المالية، ولو المالية مقفولة مدير الموارد البشرية. */
  finH: function () { return vR.adm(vFinOn() ? 'finance' : 'hr'); },
  /** عمل الميزانية وتعديلها: المالية، ولو المالية مقفولة رئيس القطاع. */
  budEd: function () { return vFinOn() ? vR.fin() : vR.head(); },
  proc: function () { return memberOf('procurement'); },
  /** المشتريات على «صلاحيات الإدارات»؟ قبل كده (أو لو السيرفر لسه ما فيهوش النظام ده) القواعد القديمة هي اللي شغالة. */
  pcNew: function () { return !!V.perm && (V.perm.modes || {}).procurement === 'new'; },
  /** صلاحية مشتريات: k = mat, price, po, rec, inv, pay. n = 1 يشوف، 2 يشوف ويسجّل. زي السيرفر. */
  pc: function (k, n) { return vR.pcNew() ? ((V.perm.p || {})['pc.' + k] || [0])[0] >= n : k === 'pay' && n > 1 ? vR.adm('procurement') : vR.proc(); },
  /** يعتمد أمر الشراء (po) أو الفاتورة (inv). */
  pcA: function (k) { return vR.pcNew() ? ((V.perm.p || {})['pc.' + k] || [0, 0])[1] === 1 : vR.adm('procurement'); },
  inv: function (n) { return vFinOn() && vR.fin() || vR.pc('inv', n); },
  payV: function () { return vFinOn() ? vR.fin() : vR.pc('pay', 1); },
  payE: function () { return vFinOn() ? vR.finA() : vR.pc('pay', 2); },
  head: function () { return isSuper() || sectorHead(); },
  eng: function () { return canEng(); },
  mgr: function (pid) { return !!pid && (PROF && PROF.projects || []).some(function (p) { return p.id === pid && p.role === 'manager'; }); },
  inP: function (pid) { return !!pid && myProjs().some(function (p) { return p.id === pid; }); },
  seesP: function (pid) { return !pid || isSuper() || techAll() || viewsAllProjects() || vR.inP(pid) || vR.fin() || vR.proc() || vR.hr(); },
  /** داخل المشروع كله (الفريق والتقارير والتوثيق والجودة...). المشتريات والمالية من غير تعيين على المشروع: لأ. */
  full: function (pid) { return !pid || isSuper() || techAll() || viewsAllProjects() || vR.inP(pid) || vR.hr() || vR.head(); },
  /** مستوى التبويب في المشروع للحساب ده: 0 مقفول، 1 يشوف، 2 يشوف ويسجّل. contract = العقد والمستخلصات. من غير مشروع: أعلى مستوى عنده. */
  tab: function (pid, k) { return vC('tb:' + (pid || '') + ':' + k, function () { return pid ? vTabLv(pid, k) : vProjects(true).reduce(function (m, p) { return Math.max(m, vR.tab(p.id, k)); }, 0); }); },
  any: function (k, n) { return vR.tab('', k) >= (n || 1); },
  /** سجل موقع: للي التبويب مفتوح له، أو للي دورة الاعتماد مدّياله الخطوة دي. */
  site: function (tab, k) { return function (r) { return vR.tab(r.project, tab) > 0 || !!k && vMay(k, r.project); }; },
  /** التكاليف والميزانية والمصروفات: رئيس القطاع والمالية، ومدير المشروع لو مش مقفولة عليه. */
  cost: function (pid) { return vR.tab(pid, 'cost') > 0; },
  /** أسعار الشراء: زي التكاليف، ومعاهم المشتريات. */
  price: function (pid) { return isSuper() || vFinOn() && vR.fin() || vR.pc('price', 1) || vR.head() || (VCOSTOFF ? vMgPrice(pid) : vR.cost(pid)); },
  /** يشوف المشتريات (الأسعار لوحدها في price). */
  buys: function (pid) { return vR.tab(pid, 'buy') > 0; },
  mayReq: function (pid) { return pid ? vR.head() || vR.mgr(pid) && vMgAcc(pid).buy > 0 || !!vMyAcc(pid).req : vR.sup() || vProjects(true).some(function (p) { return vR.mayReq(p.id); }); },
  mayRec: function (pid) { return pid ? vR.head() || vR.mgr(pid) && vMgAcc(pid).buy > 0 || vR.pc('rec', 2) || !!vMyAcc(pid).rec : vR.sup() || vR.pc('rec', 2) || vProjects(true).some(function (p) { return vR.mayRec(p.id); }); },
  stk: function (pid) { return vR.buys(pid) || vR.mayRec(pid); },
  runs: function (pid) { return isSuper() || vR.head() || vR.mgr(pid); },
  /** مستخلصات مقاولين الباطن: رئيس القطاع، والشخص اللي حدده للمشروع ده (v36_subx). */
  subx: function (pid) { return !VCOSTOFF && !!pid && (vR.head() || (vDb().sbxm || {})[pid] === vMe()); },
  /** يعيّن مهندس المتابعة: رئيس الإدارة الهندسية أو رئيس القطاع (v36_set_efu). */
  efuSet: function () { return vR.head() || vR.adm('engineering'); },
  money: function () { return isSuper() || vR.hr() || vR.finA(); }
};
// ---------- الأدوار جوه المشروع ----------
/** التبويبات اللي مدير المشروع بيقدر يفتحها أو يقفلها. */
/** قرار الإدارة (2026-12-20): التكاليف والميزانيات والمصروفات والعقد والمستخلصات وأسعار مقاولين الباطن مخفية عن الكل، حتى مجلس الإدارة.
 * الكود والبيانات محفوظين: علشان ترجع، خلّي VCOSTOFF = false. المشتريات وأوامر الشراء وفواتير الموردين والمدفوعات شغالة عادي. */
var VCOSTOFF = true, VCOSTK = ['ext', 'exp', 'bud', 'sbi', 'sbx', 'costs', 'fin'];
function vOff(k) { return VCOSTOFF && VCOSTK.indexOf(k) >= 0; }
/** وهي مخفية: خانة «التكاليف» في صلاحيات مدير المشروع بتفضل تفتح له أسعار الشراء بس، زي ما كانت. */
function vMgPrice(pid) { var f = function (id) { return vR.mgr(id) && +vMgAcc(id).cost > 0; }; return pid ? f(pid) : vProjects(true).some(function (p) { return f(p.id); }); }
var VTAB = [['team', 'الفريق والعمالة'], ['plan', 'البرنامج الزمني'], ['daily', 'التقارير اليومية'], ['photos', 'التوثيق الفوتوغرافي'], ['docs', 'المستندات'], ['quality', 'الجودة والمعوقات'], ['boq', 'المقايسة والكميات']];
/** صلاحيات كل دور الجاهزة: 0 مقفول، 1 يشوف، 2 يشوف ويسجّل. والمشتريات مقفولة لحد ما مدير المشروع يفتحها لشخص. */
var VPR = {
  toh: { n: 'مدير مكتب فني بالموقع', a: { team: 1, plan: 2, daily: 1, photos: 2, docs: 2, quality: 2, boq: 2, buy: 1, req: 1, rec: 0 } },
  toe: { n: 'مهندس مكتب فني', a: { team: 0, plan: 1, daily: 2, photos: 2, docs: 2, quality: 2, boq: 2, buy: 0, req: 0, rec: 0 } },
  sup: { n: 'مهندس تنفيذ بالموقع', a: { team: 1, plan: 1, daily: 2, photos: 0, docs: 1, quality: 2, boq: 0, buy: 0, req: 0, rec: 0 } },
  spec: { n: 'أخصائي ترميم', a: { team: 0, plan: 0, daily: 0, photos: 0, docs: 1, quality: 2, boq: 0, buy: 0, req: 0, rec: 0 } },
  fore: { n: 'مشرف ترميم', a: { team: 1, plan: 0, daily: 2, photos: 0, docs: 0, quality: 2, boq: 0, buy: 0, req: 0, rec: 0 } },
  svr: { n: 'مشرف موقع', a: { team: 1, plan: 0, daily: 2, photos: 0, docs: 0, quality: 2, boq: 0, buy: 0, req: 0, rec: 0 } },
  // من غير صلاحيات على المشروع (none): بصمته وإجازاته وطلباته هو بس. ما بيتفتحلهمش حاجة من أي شاشة، والسيرفر بيرفضها (phaseNN)
  guard: { n: 'فرد أمن', none: true, a: { team: 0, plan: 0, daily: 0, photos: 0, docs: 0, quality: 0, boq: 0, buy: 0, req: 0, rec: 0 } },
  store: { n: 'مسؤول مخازن', none: true, a: { team: 0, plan: 0, daily: 0, photos: 0, docs: 0, quality: 0, boq: 0, buy: 0, req: 0, rec: 0 } },
  buffet: { n: 'بوفيه', none: true, a: { team: 0, plan: 0, daily: 0, photos: 0, docs: 0, quality: 0, boq: 0, buy: 0, req: 0, rec: 0 } }
};
/** دوره في المشروع ده من غير صلاحيات؟ */
function vPrNone(pid, uid) { return !!VPR[vPRole(pid, uid)].none; }
/** الصلاحيات الجاهزة: اللي اتحفظت من شاشة «الصلاحيات الجاهزة»، وإلا الأساسية. */
function vRDef(k) { var g = (vDb().rdef || {})[k]; return Object.assign({}, VPR[k].a, g); }
/** كل مشروع بياخد نسخة من الصلاحيات الجاهزة أول ما يتعمل، فتغييرها بعد كده ما يغيّرش المشاريع القديمة. */
function vPDef(pid) {
  var d = vDb(); d.pdef = d.pdef || {};
  if (pid && !d.pdef[pid]) { d.pdef[pid] = {}; Object.keys(VPR).forEach(function (k) { d.pdef[pid][k] = vRDef(k); }); }
  return pid ? d.pdef[pid] : null;
}
function vRoleAcc(k, pid) { var p = vPDef(pid); return Object.assign({}, p && p[k] || vRDef(k)); }
/** صلاحيات مدير المشروع نفسه في المشروع: رئيس القطاع بيحددها. كلها مفتوحة، ما عدا التكاليف بتنزل مقفولة لحد ما رئيس القطاع يفتحها. */
var VMGT = VTAB.concat([['buy', 'المشتريات'], ['cost', 'التكاليف']]);
function vMgAcc(pid) { var a = { team: 2, plan: 2, daily: 2, photos: 2, docs: 2, quality: 2, boq: 2, buy: 2, cost: 0 }; return Object.assign(a, (vDb().mgacc || {})[pid]); }
/** الاعتمادات اللي محتاجة تبويب: لو مقفول على مدير المشروع، الاعتماد بيروح لرئيس القطاع. */
var VFTAB = { req: 'buy', rec: 'buy', log: 'daily', mov: 'plan', doc: 'docs' };
function vMgOk(k, pid) { return !VFTAB[k] || !pid || vMgAcc(pid)[VFTAB[k]] > 0; }
/** يقدر يغيّر صلاحيات فريق المشروع: رئيس القطاع، ومدير المشروع لو «الفريق والعمالة» عنده «يشوف ويسجّل». */
function vPermMay(pid) { return vR.head() || vR.mgr(pid) && vMgAcc(pid).team >= 2; }
/** دور الشخص في المشروع: اللي اتحدد وقت التعيين، ولو لسه ما اتحددش بييجي من وظيفته. */
function vPRole(pid, uid) {
  var r = (vDb().prole || {})[pid + ':' + uid]; if (VPR[r]) return r;
  var p = vPerson(uid) || { job: '', deps: [] }, j = p.job || '', d = function (x) { return p.deps.some(function (y) { return y.id === x; }); }, jr = vJobRole(j);
  if (jr) return jr;
  return /مدير.*مكتب فني|مدير المكتب الفني/.test(j) ? 'toh' : /مكتب فني|حصر/.test(j) ? 'toe' : /أخصائي/.test(j) ? 'spec' : /مشرف ترميم/.test(j) ? 'fore' : /مشرف موقع|مسؤول سلامة/.test(j) ? 'svr' : d('techoffice') ? 'toe' : d('siteeng') ? 'sup' : 'spec';
}
function vAcc(pid, uid) { var k = vPRole(pid, uid); if (VPR[k].none) return Object.assign({}, VPR[k].a); var a = Object.assign(vRoleAcc(k, pid), (vDb().pacc || {})[pid + ':' + uid]); if (!VPR[k].a.boq) a.boq = 0; return a; }
function vMyAcc(pid) { return vC('acc:' + pid, function () { return vR.inP(pid) && !vR.mgr(pid) ? vAcc(pid, vMe()) : {}; }); }
/** رئيس القطاع قفل التكاليف والأسعار على مدير المشروع ده. */
function vLocked(pid) { return !vMgAcc(pid).cost; }
/** توزيع شغل الإدارة الهندسية (2026-12-21، نفس v36_tab في phase21): المستندات ترفعها الإدارة الهندسية بس، والجدول الزمني يسجّل فيه القسم المعماري ورئيس الإدارة الهندسية بس، وحصر الكميات مفتوح للإدارة الهندسية كمان. */
function vEngAny() { return ['engineering', 'eng_heritage', 'eng_arch'].some(memberOf); }
function vTabLv(pid, k) {
  if (k === 'photos') return vPhotoLv(pid);
  var n = vTabLv0(pid, k);
  if (n < 1 && techAll() && ['perm', 'contract', 'cost', 'buy'].indexOf(k) < 0) n = 1; // عضو المجلس: عرض بس (نفس phase29b)
  if (vR.sup() || vR.head()) return n;
  if (k === 'docs') return vEngAny() ? 2 : Math.min(n, 1);
  if (k === 'plan') return memberOf('eng_arch') || vR.adm('engineering') ? 2 : Math.min(n, 1);
  if (k === 'boq' && vEngAny()) return 2;
  if (k === 'boq' && memberOf('eng_tender')) return ['projects', 'restoration', 'siteeng', 'techoffice'].some(memberOf) ? Math.max(n, 1) : 1; // قسم العطاءات: يشوف الحصر من غير تسجيل (phase31)
  return n;
}
/** صور التوثيق وعددها (نفس v36_photo_lv في phase29): المكتب الفني والإدارة الهندسية، والمالك، وعضو المجلس عرض. غيرهم لأ، حتى مدير المشروع. */
function vPhotoLv(pid) {
  var t = techMe(); if (t.old) return vTabLv0(pid, 'photos');
  return !t.photos || !vR.seesP(pid) ? 0 : t.photos < 2 ? 1 : Math.max(1, vTabLv0(pid, 'photos'));
}
/** حضور الموقع (أسماء وأعداد): مدير المشروع ده، ورئيس القطاع في كل المشروعات (عرض بس)، والمالك وعضو المجلس. من غير مشروع: مدير أي مشروع. التعيينات والتسجيل مش من هنا. */
function vPres(pid) { return !!techMe().old || techAll() || vR.head() || (pid ? vR.mgr(pid) : (PROF && PROF.projects || []).some(function (p) { return vR.mgr(p.id); })); }
/** كارت «الموجودين النهارده». */
function vSiteOk(pid) { return techMe().old ? vR.tab(pid, 'team') > 0 : vPres(pid); }
/** الموجودين النهارده في المشروع من السيرفر (v36_site_today)، وهو اللي بيرفض أي حد تاني. null = لسه بيتحمّل. */
function vSite(pid) {
  if (techMe().old) { var f = vForce(pid); return { here: f.here, labor: f.labor }; }
  var o = V.site[pid]; if (o) return o.d;
  o = V.site[pid] = { d: null };
  vRpc('v36_site_today', { p_project: pid }).then(function (r) { o.d = { here: (r.staff || []).length, labor: (r.workers || []).length }; }, function (e) { o.d = { err: e.message }; }).then(vLater);
  return null;
}
function vTabLv0(pid, k) {
  if (VCOSTOFF && (k === 'cost' || k === 'contract')) return 0;
  if (vR.sup() || vR.head()) return 2;
  if (k === 'perm') return vR.mgr(pid) || vEngToh() ? 1 : 0;
  if (k === 'contract') return vFinOn() && memberOf('finance') ? 1 : 0;
  if (k === 'cost') return vR.fin() ? 2 : Math.max(vR.proc() ? 1 : 0, vR.mgr(pid) ? +vMgAcc(pid).cost || 0 : 0);
  if (vR.mgr(pid)) return vMgAcc(pid)[k] == null ? 2 : vMgAcc(pid)[k];
  var n = +vMyAcc(pid)[k] || 0, up = function (x) { n = Math.max(n, x); };
  if (k === 'buy') { if (vR.proc() || vR.fin()) up(2); return n; }
  if (k === 'boq') { if (vR.proc() || vR.fin()) up(1); if (vR.adm('techoffice')) up(2); return n; }
  if (vR.hr()) up(1);
  // التوثيق الفوتوغرافي بيسجّل فيه المكتب الفني بس. الباقي بحكم وظيفته بيشوفه.
  if (viewsAllProjects()) up(vR.adm('techoffice') ? VPR.toh.a[k] : vR.adm('engineering') && k !== 'plan' && k !== 'team' && k !== 'photos' ? 2 : 1);
  return n;
}
var VROLE = { mgr: 'مدير المشروع', head: 'رئيس قطاع المشروعات', proc: 'مدير المشتريات', fin: 'المدير المالي', hr: 'مدير الموارد البشرية', sup: 'عضو مجلس إدارة بس' };
/** دورة الاعتماد المؤقتة. المستخدم بيغيّرها من «دورة الاعتماد». */
var VFLOW = [['req', 'اعتماد طلب الاحتياج', 'mgr'], ['po', 'اعتماد أمر الشراء', 'fin'], ['rec', 'اعتماد استلام المواد', 'mgr'], ['inv', 'اعتماد فاتورة المورد', 'fin'], ['exp', 'اعتماد المصروف', 'fin'], ['bud', 'اعتماد ميزانية المشروع', 'head'], ['doc', 'اعتماد المستند الفني', 'mgr'], ['log', 'اعتماد تقرير الموقع اليومي', 'mgr'], ['mov', 'اعتماد كمية منفذة', 'mgr'], ['adv', 'الموافقة الأولى على السلفة', 'hr'], ['adv2', 'الاعتماد النهائي للسلفة', 'fin'], ['pays', 'اعتماد كشف المرتبات', 'fin']].filter(function (x) { return !vOff(x[0]); });
/** لو الإدارة المالية مقفولة: اعتمادات المرتبات والسلف بتروح للموارد البشرية، والباقي للمشتريات. */
function vFlow(k) { var d = VFLOW.filter(function (x) { return x[0] === k; })[0], r = vDb().flow[k] || d && d[2] || 'sup'; return r === 'fin' && !vFinOn() ? (k === 'adv2' || k === 'pays' ? 'hr' : 'proc') : r; }
function vMay(k, pid) {
  if (vR.sup()) return true; var r = vFlow(k);
  return r === 'mgr' ? vR.mgr(pid) && vMgOk(k, pid) || vR.head() : r === 'head' ? vR.head() : r === 'proc' ? (k === 'po' || k === 'inv' ? vR.pcA(k) : vR.adm('procurement')) : r === 'fin' ? vR.adm('finance') : r === 'hr' ? vR.adm('hr') : false;
}
/** مين لازم يتبلّغ لما سجل يستنى الموافقة دي. */
function vWho(k, pid) {
  var r = vFlow(k), dep = { head: 'projects', proc: 'procurement', fin: 'finance', hr: 'hr' }[r];
  var l = r === 'mgr' && vMgr(pid) && vMgOk(k, pid) ? [vMgr(pid)] : vPeople().filter(function (p) { return p.k === 'emp' && p.deps.some(function (d) { return d.id === (dep || 'projects') && d.role === 'admin'; }); });
  if (r === 'proc' && (k === 'po' || k === 'inv') && vR.pcNew()) { var ids = (V.perm.who || {})['pc.' + k] || []; l = vPeople().filter(function (p) { return ids.indexOf(p.id) >= 0; }); }
  if (!l.length || r === 'sup') l = vPeople().filter(function (p) { return p.sup; });
  return l.map(function (p) { return p.id; });
}
/** الإشعارات بيبعتها السيرفر مع الحفظ والاعتماد. */
function vNote() { }

// ================= أشكال صغيرة =================
var VST = { 'معتمد': 'ok', 'مكتمل': 'ok', 'نشط': 'ok', 'مغلق': 'ok', 'مدفوعة': 'ok', 'تم الصرف': 'ok', 'استلام كامل': 'ok', 'مسلمة': 'ok', 'ساري': 'ok', 'قيد التنفيذ': 'run', 'قيد المعالجة': 'run', 'استلام جزئي': 'run', 'مدفوعة جزئيًا': 'run', 'موافقة أولى': 'run', 'قيد المراجعة': 'wait', 'قيد التجهيز': 'wait', 'تحت الصيانة': 'wait', 'متوسطة': 'wait', 'قرب يخلص': 'wait', 'مرفوض': 'bad', 'ملغى': 'bad', 'متوقف': 'bad', 'مفتوح': 'bad', 'عالية': 'bad', 'منتهي': 'bad', 'متأخر': 'bad' };
function vB(s) { return s ? '<span class="vb ' + (VST[s] || '') + '">' + esc(s) + '</span>' : ''; }
function vMoney(n) { return '<span class="nt vn" dir="ltr">' + (Math.round(n * 100) / 100).toLocaleString('en-US') + '</span> <small>ج.م</small>'; }
function vN(n) { return '<span class="nt vn" dir="ltr">' + (Math.round((+n || 0) * 100) / 100).toLocaleString('en-US') + '</span>'; }
function vDate(d) { return d ? '<span class="nt vn" dir="ltr">' + String(d).slice(0, 10).split('-').reverse().join('/') + '</span>' : '—'; }
/** المسار ده ينفع يتفتح للحساب ده؟ لو لأ، اللينك بيظهر كلام عادي بدل ما يودّي لصفحة مقفولة. */
function vCan(path) {
  var a = String(path).split('/'), k = a[0], t = V.T[k];
  if (vOff(k)) return false;
  if (k === 'emp') { var p = vPerson(a[1]); return !!p && (a[1] === vMe() || canDept('hr') && vR.hf(a[1]) || vR.sup() || p.projs.some(function (x) { return vR.runs(x.id); })); }
  if (k === 'p') return vR.seesP(a[1]) && (!a[2] || vPTabs(a[1]).some(function (x) { return x[0] === a[2]; }));
  if (k === 'boq') return vR.tab(a[1], 'boq') > 0;
  if (k === 'hrhome') return vHrCheck();
  if (k === 'people' || k === 'hrreports') return canDept('hr') && (hrP('file') || hrP('work'));
  if (k === 'docsdue') return canDept('hr') && hrP('docs');
  if (k === 'hires') return hrP('hire');
  if (k === 'projects') return canDept('projects') || vR.fin() || vR.proc() || techAll();
  if (k === 'sector' || k === 'dep' || k === 'prreports') return canDept('projects');
  if (k === 'pdef' || k === 'pperm') return vR.head();
  if (k === 'dperm') return !!V.perm && !!V.perm.owner;
  if (k === 'proc') return vR.proc() || vR.fin();
  if (k === 'fin') return vFinOn() && vR.fin();
  if (k === 'org') return vR.sup() || vR.hr();
  if (k === 'stock') return a[1] ? vR.stk(a[1]) : vBuyPg();
  if (k === 'costs') return vR.cost();
  if (k === 'compare') return vR.price();
  if (k === 'wages') return vR.hr() || vR.finH();
  if (t && !V.P[k]) { if (!a[1]) return !t.page || !!t.page(); var r = vGet(k, decodeURIComponent(a[1])); return !!r && vSees(k, r); }
  return true;
}
function vLink(path, html) { if (!vCan(path)) return '<span>' + html + '</span>'; return '<a class="vl" href="#" onclick="vgo(\'' + jsArgP(path) + '\');return false">' + html + '</a>'; }
function jsArgP(s) { return String(s).replace(/[^\w\-./@:%؀-ۿ ]/g, ''); }
function vPct(p, w) { p = Math.max(0, Math.min(100, Math.round(p || 0))); return '<span class="vp"><i style="width:' + p + '%"' + (w ? ' class="' + w + '"' : '') + '></i></span>'; }
function vBtn(label, js, icn, cls) { return '<button class="btn small ' + (cls || 'secondary') + '" onclick="' + js + '">' + (icn ? ic(icn) : '') + '<span>' + label + '</span></button>'; }
function vKpi(l) { return '<div class="vk">' + l.filter(Boolean).map(function (x) { return '<button class="vk-i' + (x[4] ? ' ' + x[4] : '') + '"' + (x[3] && vCan(x[3]) ? ' onclick="vgo(\'' + jsArgP(x[3]) + '\')"' : ' disabled') + '><span class="vk-t"><span>' + x[0] + '</span>' + ic(x[2] || 'chart') + '</span><b>' + x[1] + '</b>' + (x[5] ? '<small>' + x[5] + '</small>' : '') + '</button>'; }).join('') + '</div>'; }
function vHero(title, sub, acts) { return '<section class="vhero"><div><h2>' + title + '</h2><p>' + sub + '</p></div>' + (acts ? '<div class="vacts">' + acts + '</div>' : '') + '</section>'; }
function vCardHead(t, act) { return '<div class="vch"><h3>' + t + '</h3>' + (act || '') + '</div>'; }
function vSec(t, body, act) { return '<section class="card">' + vCardHead(t, act) + body + '</section>'; }
function vEmpty(t) { return '<div class="empty">' + t + '</div>'; }
function vTabs(list, cur, base) { return '<div class="vtabs no-print">' + list.filter(Boolean).map(function (t) { return '<button class="' + (t[0] === cur ? 'on' : '') + '" onclick="vgo(\'' + jsArgP(base + '/' + t[0]) + '\',1)">' + ic(t[2] || 'file') + '<span>' + t[1] + '</span>' + (t[3] ? '<em>' + t[3] + '</em>' : '') + '</button>'; }).join('') + '</div>'; }
function vNav(view, icn, title, sub, badge) { var x = view.indexOf('go:') === 0; return '<button class="vnav" onclick="' + (x ? 'go(\'' + view.slice(3) + '\')' : 'vgo(\'' + jsArgP(view) + '\')') + '"><span class="dept-ic">' + ic(icn) + '</span><span class="grow"><b>' + title + '</b><small>' + sub + '</small></span>' + (badge ? '<em>' + badge + '</em>' : '') + ic('left') + '</button>'; }
function vNavs(l) { return '<div class="vnavs">' + l.filter(function (x) { return x && (x[0].indexOf('go:') === 0 || vCan(x[0])); }).map(function (x) { return vNav.apply(null, x); }).join('') + '</div>'; }
function vKV(rows) { return '<dl class="vkv">' + rows.filter(Boolean).map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + (r[1] === '' || r[1] == null ? '—' : r[1]) + '</dd></div>'; }).join('') + '</dl>'; }
/** جدول: على الموبايل كل صف بيبقى كارت. rows = [{go, c:[...]}] */
function vTable(heads, rows, foot) {
  if (!rows.length) return vEmpty('مفيش بيانات هنا لسه.');
  return '<div class="vtw"><table class="vt"><thead><tr>' + heads.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) {
    return '<tr' + (r.go && vCan(r.go) ? ' class="go" tabindex="0" onclick="if(!event.target.closest(\'a,button,select,input\'))vgo(\'' + jsArgP(r.go) + '\')" onkeydown="if(event.key===\'Enter\')vgo(\'' + jsArgP(r.go) + '\')"' : '') + '>' + r.c.map(function (c, i) { return '<td data-l="' + esc(String(heads[i]).replace(/<[^>]+>/g, '')) + '">' + (c === '' || c == null ? '—' : c) + '</td>'; }).join('') + '</tr>';
  }).join('') + '</tbody>' + (foot ? '<tfoot><tr>' + foot.map(function (c, i) { return '<td data-l="' + esc(String(heads[i]).replace(/<[^>]+>/g, '')) + '"' + (c === '' ? ' class="nil"' : '') + '>' + c + '</td>'; }).join('') + '</tr></tfoot>' : '') + '</table></div>';
}
function vText(html) { var d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); }
function vCsv(name, heads, rows) {
  saveFile(xlsxBlob([{ name: 'البيانات', heads: [0], rows: [heads.map(function (h) { return vText(String(h)); })].concat(rows.map(function (r) { return r.map(function (c) { var t = vText(String(c == null ? '' : c)), n = t.replace(/,/g, '').replace(/ ج\.م$/, ''); return /^-?\d+(\.\d+)?$/.test(n) && n.length < 12 && !/^0\d/.test(n) ? +n : t; }); })), widths: heads.map(function () { return 20; }) }]), safeFile(name) + '.xlsx');
  toast('✔ الملف اتحمّل', 2500);
}
function vNum(s) { s = String(s == null ? '' : s).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 0x660; }).replace(/[,\s٬]/g, '').replace('٫', '.'); return s === '' ? null : /^-?\d+(\.\d+)?$/.test(s) ? +s : NaN; }
function vNorm(s) { return boqNorm(String(s || '')).toLowerCase(); }
function vSum(l, f) { return l.reduce(function (a, x) { return a + (+f(x) || 0); }, 0); }

// ================= التنقل =================
function vgo(path, same) {
  if (!signedIn()) return loginSheet();
  path = String(path);
  if (path === 'home') return go('home');
  closeMenu();
  if (S.view === 'labor' && !laborLeave()) return;
  if (S.view === 'x') { if (V.p !== path) { if (!same) V.stack.push({ p: V.p, y: window.scrollY }); V.p = path; } }
  else { V.stack.push({ v: S.view, from: S.from, pid: S.project && S.project.id, mode: S.mode }); V.p = path; }
  if (V.stack.length > 40) V.stack.shift();
  S.view = 'x'; render();
}
function vBack() {
  var b = V.stack.pop();
  if (!b) { S.view = 'home'; return render(); }
  if (b.p) { V.p = b.p; S.view = 'x'; render(); window.scrollTo(0, b.y || 0); return; }
  if (b.v === 'project' && b.pid) return openProject(b.pid, b.mode);
  if (b.v === 'project' || b.v === 'x') b.v = 'home';
  S.view = b.v; S.from = b.from || ''; render();
}
function vRR() { var y = window.scrollY; render(); window.scrollTo(0, y); }
function vDeny(t) { return '<div class="card"><div class="empty">' + ic('lock') + ' ' + (t || 'الصفحة دي مش من صلاحية حسابك.') + '</div></div>'; }
/** على الموبايل: التبويب المفتوح يبقى ظاهر من غير سحب. */
function vTabSee() { var b = document.querySelector('#app .vtabs .on'); if (b) { var p = b.parentNode, x = b.getBoundingClientRect(), y = p.getBoundingClientRect(); p.scrollLeft += x.left + x.width / 2 - y.left - y.width / 2; } }
/** لسه البيانات ما اتحمّلتش: بنستنى وبعدين نرسم. */
function vWait() {
  if (V.ready) return false;
  $('app').innerHTML = V.err ? '<div class="card"><div class="alert err">البيانات ما اتحمّلتش: ' + esc(V.err) + '</div><button class="btn" onclick="V.err=\'\';vLater()">جرّب تاني</button></div>' : '<div class="card"><div class="empty">بحمّل البيانات…</div></div>';
  if (!V.err) vLoad().then(vLater, vLater);
  return true;
}
function vRender() {
  if (vWait()) return;
  var a = V.p.split('/'), fn = V.P[a[0]], h, t = V.T[a[0]];
  V.c = null; V.title = ''; V.crumb = null;
  try {
    if (vOff(a[0])) h = vDeny();
    else if (fn) h = fn.apply(null, a.slice(1));
    else if (t) h = a[1] ? vDetail(a[0], decodeURIComponent(a[1])) : vList(a[0]);
    else h = vEmpty('الصفحة دي مش موجودة.');
  } catch (e) { console.error(e); h = '<div class="alert err">حصلت مشكلة في عرض الصفحة: ' + esc(e.message) + '</div>'; }
  $('title').textContent = V.title || t && t.many || 'المرمم المصري';
  if (!/(مش من صلاحية حسابك|للمتعيّنين عليه بس|مش موجود)/.test(h)) h = vPinBtn() + h;
  $('app').innerHTML = '<div class="v36">' + (V.crumb ? '<nav class="vcr no-print">' + V.crumb.map(function (c) { return c[1] ? vLink(c[1], c[0]) : '<span>' + c[0] + '</span>'; }).join('<i>‹</i>') + '</nav>' : '') + h + '</div>';
  loadImages(); vTabSee();
  if (V.after) { var f = V.after; V.after = null; f(); }
}

// ================= محرّك السجلات =================
/*
 * V.T[c] = { one, many, pre, ic, name(r), fields, cols, filters, see(r), add(), edit(r), del(r), check(r, old), put(r, old), steps(r), extra(r), proj: مربوط بمشروع }
 * field  = { k, l, t, req, opt, hint, re: يعيد رسم الفورم, show(r), def, price: للي ليهم صلاحية الأسعار, full, ro }
 */
function vOpts(f, r) { var o = typeof f.opt === 'function' ? f.opt(r) : f.opt || []; return o.map(function (x) { return Array.isArray(x) ? x : [x, x]; }); }
function vVal(f, r) { return f.calc ? f.calc(r) : r[f.k]; }
function vShow(f, r) {
  var v = vVal(f, r);
  if (f.html) return f.html(r);
  if (v === '' || v == null) return '—';
  switch (f.t) {
    case 'money': return vMoney(v);
    case 'num': return vN(v) + (f.unit ? ' ' + esc(f.unit(r) || '') : '');
    case 'pct': return '<span class="vpw">' + vPct(v) + '<b class="nt">' + Math.round(v) + '%</b></span>';
    case 'date': return vDate(v);
    case 'proj': return vLink('p/' + v, '<span class="nt">' + esc(vProjName(v)) + '</span>');
    case 'person': return vPerson(v) ? vLink('emp/' + v, '<span class="nt">' + esc(vPName(v)) + '</span>') : '<span class="nt">' + esc(v) + '</span>';
    case 'ref': { var x = vGet(f.to, v); return x ? vLink(f.to + '/' + x.id, '<span class="nt">' + esc(V.T[f.to].name(x)) + '</span>') : esc(v); }
    case 'boq': { var b = vBoqItem(r.project, v); return vLink('boq/' + r.project + '/' + v, '<span class="nt"><span class="code">' + esc(v) + '</span> ' + esc(b ? boqShort(b.title) : '') + '</span>'); }
    case 'st': return vB(v);
    case 'area': return '<span class="nt" style="white-space:pre-line">' + esc(v) + '</span>';
    case 'photos': return v.length ? '<div class="thumbs">' + v.map(function (p, i) { return '<img src="' + esc(p) + '" alt="صورة ' + (i + 1) + '" onclick="vPic(this.src)">' + ''; }).join('') + '</div>' : '—';
    case 'dept': return esc(DEPT_AR[v] || v);
    case 'month': return esc(shMonthAr(v));
    case 'sel': { var o = vOpts(f, r).filter(function (z) { return z[0] === v; })[0]; return f.badge ? vB(v) : '<span class="nt">' + esc(o ? o[1] : v) + '</span>'; }
    default: return '<span class="nt">' + esc(v) + '</span>';
  }
}
function vPic(src) { $('menu').innerHTML = '<div class="vpic"><button class="login-x" onclick="closeMenu()" aria-label="إغلاق">✕</button><img src="' + esc(src) + '" alt=""></div>'; $('menu').classList.remove('hide'); }
function vF(c, k) { return V.T[c].fields.filter(function (f) { return f.k === k; })[0]; }
function vSees(c, r) { var t = V.T[c]; if (vOff(c)) return false; return (!t.see || t.see(r)) && (!r.project || vR.seesP(r.project)); }
function vRows(c, pre) {
  var t = V.T[c];
  return vAll(c).filter(function (r) { return vSees(c, r) && (!pre || Object.keys(pre).every(function (k) { return pre[k] === undefined || vVal(vF(c, k) || { k: k }, r) === pre[k]; })); }).sort(t.sort || function (a, b) { return (b.date || b.id) < (a.date || a.id) ? -1 : 1; });
}
/** key: فلاتر كل قايمة لوحدها. pre: قيم ثابتة (قايمة جوه صفحة مشروع مثلًا). */
function vListBody(c, pre, key) {
  var t = V.T[c], k = key || c, f = V.flt[k] = V.flt[k] || { q: '' }, q = vNorm(f.q), l = vRows(c, pre).filter(function (r) {
    if (q && !q.split(' ').every(function (w) { return vNorm([r.id, t.name(r)].concat(t.fields.filter(function (x) { return x.t !== 'photos' && x.t !== 'lines' && (!x.price || vR.price(r.project)) && (!x.show || x.show(r)); }).map(function (x) { var v = vVal(x, r); return x.t === 'person' ? vPName(v) : x.t === 'proj' ? vProjName(v) : x.t === 'ref' && vGet(x.to, v) ? V.T[x.to].name(vGet(x.to, v)) : v; })).join(' ')).indexOf(w) >= 0; })) return false;
    return (t.filters || []).every(function (x) { return !f[x] || String(vVal(vF(c, x), r)) === f[x]; }) && (!f.from || (r.date || '') >= f.from) && (!f.to || (r.date || '') <= f.to);
  });
  var N = 12, n = Math.max(1, Math.ceil(l.length / N)), pg = Math.min(V.pg[k] || 1, n), cols = (t.cols || []).filter(function (x) { return (!pre || !(x in pre)) && (!(vF(c, x) || {}).price || vR.price()); });
  var heads = ['الكود', t.nameL || 'البيان'].concat(cols.map(function (x) { return vF(c, x).l; })), row = function (r) { return ['<span class="code">' + esc(r.id) + '</span>', '<b class="nt">' + esc(t.name(r)) + '</b>'].concat(cols.map(function (x) { var g = vF(c, x); return g.price && !vR.price(r.project) ? '🔒' : vShow(g, r); })); };
  V.exp = V.exp || {}; V.exp[k] = t.xls && pre && pre.project ? function () { t.xls(l, pre); } : function () { vCsv(t.many + ' ' + today(), heads, l.map(row)); };
  V.pdfL = V.pdfL || {}; V.pdfL[k] = function () { t.pdf(l, pre || {}); };
  return '<div class="muted vcount">' + l.length + ' ' + 'سجل' + (t.total && vR.price() ? ' · ' + t.totalL + ': ' + vMoney(vSum(l.filter(function (r) { return vR.price(r.project); }), t.total)) : '') + '</div>' + vTable(heads, l.slice((pg - 1) * N, pg * N).map(function (r) { return { go: c + '/' + encodeURIComponent(r.id), c: row(r) }; })) +
    (n > 1 ? '<div class="vpg no-print"><button class="btn ghost small" ' + (pg < 2 ? 'disabled' : '') + ' onclick="vPage(\'' + k + '\',' + (pg - 1) + ')">السابق</button><span>' + pg + ' / ' + n + '</span><button class="btn ghost small" ' + (pg >= n ? 'disabled' : '') + ' onclick="vPage(\'' + k + '\',' + (pg + 1) + ')">التالي</button></div>' : '');
}
var VL = {}; // القوايم المرسومة دلوقتي: key -> [c, pre]
function vPage(k, n) { V.pg[k] = n; vLDraw(k); }
function vLDraw(k) { var e = $('vl_' + k); if (e) e.innerHTML = vListBody(VL[k][0], VL[k][1], k); }
function vLF(k, f, v) { V.flt[k][f] = v; V.pg[k] = 1; vLDraw(k); }
function vLClear(k) { V.flt[k] = { q: '' }; V.pg[k] = 1; vRR(); }
function vListBox(c, pre, key, def) {
  var t = V.T[c], k = key || c; VL[k] = [c, pre];
  var f = V.flt[k] = V.flt[k] || { q: '' }, dated = !!vF(c, 'date'), rows = vRows(c, pre);
  var sels = (t.filters || []).filter(function (x) { return !pre || !(x in pre); }).map(function (x) {
    var g = vF(c, x), seen = {}; rows.forEach(function (r) { var v = vVal(g, r); if (v !== '' && v != null) seen[v] = vText(vShow(g, r)); });
    if (f[x] && !seen[f[x]]) seen[f[x]] = f[x];
    return '<select aria-label="' + g.l + '" onchange="vLF(\'' + k + '\',\'' + x + '\',this.value)"><option value="">' + g.l + ': الكل</option>' + Object.keys(seen).sort(function (a, b) { return seen[a].localeCompare(seen[b], 'ar'); }).map(function (v) { return '<option value="' + esc(v) + '"' + (f[x] === v ? ' selected' : '') + '>' + esc(seen[v]) + '</option>'; }).join('') + '</select>';
  }).join('');
  V.def = V.def || {}; V.def[k] = Object.assign({}, pre, def);
  return '<section class="card vlist"><div class="vbar no-print"><input type="search" data-q="1" placeholder="🔍 بحث في ' + t.many + '" aria-label="بحث" value="' + esc(f.q) + '" oninput="vLF(\'' + k + '\',\'q\',this.value)">' + sels +
    (dated ? '<label>من<input type="date" data-q="1" value="' + (f.from || '') + '" onchange="vLF(\'' + k + '\',\'from\',this.value)"></label><label>إلى<input type="date" data-q="1" value="' + (f.to || '') + '" onchange="vLF(\'' + k + '\',\'to\',this.value)"></label>' : '') +
    '<span class="vbtns">' + vBtn('مسح الفلتر', 'vLClear(\'' + k + '\')', 'x', 'ghost') + vBtn('Excel', 'V.exp[\'' + k + '\']()', 'download', 'ghost') + (t.pdf ? vBtn('طباعة PDF', 'V.pdfL[\'' + k + '\']()', 'print', 'ghost') : '') + (vCanAdd(c, pre) ? vBtn('إضافة ' + t.one, 'vForm(\'' + c + '\',\'\',V.def[\'' + k + '\'])', 'plus', '') : '') + '</span></div><div id="vl_' + k + '">' + vListBody(c, pre, k) + '</div></section>';
}
function vCanAdd(c, pre) { var t = V.T[c]; return !t.add || t.add(pre || {}); }
function vList(c) {
  var t = V.T[c]; V.title = t.many; V.crumb = [['الرئيسية', 'home']].concat(t.home ? [t.home] : [], [[t.many]]);
  if (t.page && !t.page()) return vDeny();
  return '<div class="vhd"><h2>' + t.many + '</h2><p class="muted">' + (t.about || '') + '</p></div>' + (t.top ? t.top() : '') + vListBox(c);
}

// ---------- التفاصيل ----------
function vDetail(c, id) {
  var t = V.T[c], r = vGet(c, id); V.title = t.one;
  V.crumb = [['الرئيسية', 'home']].concat(t.home ? [t.home] : [], [[t.many, t.page && !t.page() ? '' : c], [esc(id)]]);
  if (!r) return vEmpty('السجل ده مش موجود أو اتحذف.');
  if (!vSees(c, r)) return vDeny();
  var st = t.steps ? t.steps(r).filter(function (s) { return s.can; }) : [], ed = t.edit ? t.edit(r) : true, price = vR.price(r.project), why = t.wait ? t.wait(r) : '';
  return '<section class="card vdh"><div class="vdh-i">' + ic(t.ic) + '</div><div class="grow"><div class="vdh-c"><span class="code">' + esc(r.id) + '</span> ' + vB(r.status) + (t.badge ? t.badge(r) : '') + '</div><h2 class="nt">' + esc(t.name(r)) + '</h2><div class="muted">' + t.one + (r.project ? ' · <span class="nt">' + esc(vProjName(r.project)) + '</span>' : '') + '</div></div><div class="vacts no-print">' +
    st.map(function (s, i) { return vBtn(s.l, 'vStep(\'' + c + '\',\'' + jsArgP(id) + '\',\'' + s.id + '\')', s.ic || 'check', s.bad ? 'ghost danger' : i ? 'secondary' : ''); }).join('') + (ed ? vBtn('تعديل', 'vForm(\'' + c + '\',\'' + jsArgP(id) + '\')', 'edit', 'ghost') : '') + (t.print !== false ? vBtn('طباعة', 'vPrint(\'' + c + '\',\'' + jsArgP(id) + '\')', 'print', 'ghost') : '') + (t.del && t.del(r) ? vBtn('حذف', 'vDel(\'' + c + '\',\'' + jsArgP(id) + '\')', 'trash', 'ghost danger') : '') + '</div></section>' +
    (why ? '<div class="alert warn">' + why + '</div>' : '') + (r.reply ? '<div class="alert ' + (r.status === 'مرفوض' ? 'err' : 'ok') + '">ملاحظة الاعتماد: <span class="nt">' + esc(r.reply) + '</span></div>' : '') +
    vSec('البيانات', vKV(t.fields.filter(function (f) { return f.t !== 'lines' && !f.noshow && (!f.price || price) && (!f.show || f.show(r)); }).map(function (f) { return [f.l, vShow(f, r)]; }).concat([r.by ? ['سجّله', vPerson(r.by) ? '<span class="nt">' + esc(vPName(r.by)) + '</span>' : esc(r.by)] : null]))) +
    t.fields.filter(function (f) { return f.t === 'lines'; }).map(function (f) { return vSec(f.l, vLinesShow(f, r, price)); }).join('') + (t.extra ? t.extra(r) : '') + vTrail(c, id);
}
function vLinesShow(f, r, price) {
  var sub = f.sub.filter(function (s) { return !s.price || price; }), l = r[f.k] || [];
  return vTable(sub.map(function (s) { return s.l; }), l.map(function (x) { var o = Object.assign({}, x, { project: r.project, _r: r }); return { c: sub.map(function (s) { return vShow(s, o); }) }; }), f.sum && price ? sub.map(function (s, i) { return i === 0 ? '<b>الإجمالي</b>' : i === sub.length - 1 ? '<b>' + vMoney(f.sum(r)) + '</b>' : ''; }) : null);
}
/** سجل الحركة بيتحمّل من السيرفر بعد ما الصفحة تترسم. */
function vTrail(c, id) {
  var k = 'vtr' + Math.random().toString(36).slice(2, 9);
  setTimeout(function () {
    vRpc('v36_trail', { p_kind: c, p_id: id }).then(function (l) { var e = $(k); if (e) e.outerHTML = vTrailHtml(l || []); })
      .catch(function () { var e = $(k); if (e) e.textContent = 'سجل الحركة مش متاح دلوقتي.'; });
  }, 0);
  return vSec('سجل الحركة', '<div id="' + k + '" class="muted">بحمّل…</div>');
}
function vAt(t) { var d = new Date(t); return isNaN(d) ? String(t || '') : ymd(d) + ' ' + pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2); }
function vTrailHtml(l) { return l.length ? '<ol class="vtr">' + l.map(function (h) { return '<li><b>' + esc(h.what) + '</b><span class="nt">' + esc(h.by) + '</span><time class="nt" dir="ltr">' + esc(vAt(h.at)) + '</time>' + (h.note ? '<p class="nt">' + esc(h.note) + '</p>' : '') + '</li>'; }).join('') + '</ol>' : '<div class="muted">لسه مفيش حركة على السجل ده.</div>'; }
function vPrint(c, id) {
  var t = V.T[c], r = vGet(c, id), price = vR.price(r.project), fs = t.fields.filter(function (f) { return f.t !== 'photos' && !f.noshow && (!f.price || price) && (!f.show || f.show(r)); });
  var tb = function (rows) { return '<table class="lh-tot" style="margin-top:12px">' + rows + '</table>'; };
  lhPrint(lhPage('<div class="lh-meta"><span>تاريخ الطباعة: ' + fmtD(today()) + '</span><span>الكود: <b dir="ltr">' + esc(r.id) + '</b></span></div><h1>' + t.one + '</h1><div class="lh-who"><span><b>' + esc(t.name(r)) + '</b></span>' + (r.project ? '<span>المشروع: <b>' + esc(vProjName(r.project)) + '</b></span>' : '') + '</div>' +
    tb(fs.filter(function (f) { return f.t !== 'lines'; }).map(function (f) { return '<tr><td style="width:30%;background:#f1e6d6">' + f.l + '</td><td style="text-align:right;font-weight:400">' + esc(vText(vShow(f, r))) + '</td></tr>'; }).join('')) +
    fs.filter(function (f) { return f.t === 'lines'; }).map(function (f) { var sub = f.sub.filter(function (s) { return !s.price || price; }); return tb('<tr>' + sub.map(function (s) { return '<th>' + s.l + '</th>'; }).join('') + '</tr>' + (r[f.k] || []).map(function (x) { var o = Object.assign({}, x, { project: r.project, _r: r }); return '<tr>' + sub.map(function (s) { return '<td>' + esc(vText(vShow(s, o))) + '</td>'; }).join('') + '</tr>'; }).join('') + (f.sum && price ? '<tr class="net"><td colspan="' + (sub.length - 1) + '">الإجمالي</td><td>' + esc(vText(vMoney(f.sum(r)))) + '</td></tr>' : '')); }).join('') +
    ''), t.one + ' ' + r.id);
}
function vDel(c, id) {
  var t = V.T[c], r = vGet(c, id), used = t.used && t.used(r);
  if (used) return toast(used, 4500);
  askBox({ icon: 'trash', title: 'حذف ' + t.one, text: t.name(r) + ' (' + id + ') هيتحذف نهائي، وما ينفعش يرجع.', ok: 'حذف', cancel: 'إلغاء', warn: true }).then(function (y) {
    if (!y) return;
    vDo(vRpc('v36_del', { p_kind: c, p_id: id }), function () { toast('اتحذف'); vBack(); });
  });
}

// ---------- خطوات الاعتماد ----------
function vStep(c, id, sid) {
  var t = V.T[c], r = vGet(c, id), s = t.steps(r).filter(function (x) { return x.id === sid && x.can; })[0];
  if (!s) return toast('الخطوة دي مش متاحة دلوقتي.', 3000);
  if (s.self !== false && r.by === vMe() && !vR.sup()) return toast('اللي سجّل الطلب ما يعتمدوش بنفسه. الاعتماد عند: ' + (s.who || 'المسؤول'), 4500);
  if (s.form) return s.form();
  var err = s.check && s.check(r); if (err) return toast(err, 5000);
  vAsk(s, t, r).then(function (note) {
    if (note === null) return;
    vDo(vRpc('v36_step', { p_kind: c, p_id: id, p_step: s.id, p_note: note || '' }), function () {
      if (PROF) loadProfile().then(function () { drawNav(); }).catch(function () { });
      toast('✔ ' + (s.did || s.l)); vRR();
    });
  });
}
/** سؤال قبل الخطوة، ومعاه ملاحظة. الرفض لازم له سبب. */
function vAsk(s, t, r) {
  return new Promise(function (res) {
    V.askR = res;
    vModal(s.l, '<p class="muted">' + t.one + ' <span class="code">' + esc(r.id) + '</span> — <b class="nt">' + esc(t.name(r)) + '</b></p>' + (s.info ? '<div class="alert ok">' + s.info(r) + '</div>' : '') + '<label>' + (s.bad ? 'السبب <span class="vq">*</span>' : 'ملاحظة (اختياري)') + '</label><textarea id="v_note" maxlength="300"></textarea><div id="v_err"></div>',
      '<button class="btn' + (s.bad ? ' danger ghost' : '') + '" onclick="vAskOk(' + (s.bad ? 1 : 0) + ')">' + s.l + '</button>');
  });
}
function vAskOk(need) { var n = $('v_note').value.trim(); if (need && !n) { $('v_err').innerHTML = '<div class="alert err">اكتب السبب الأول.</div>'; return; } var f = V.askR; V.askR = null; vClose(); f(n); }
function vModal(title, body, acts) {
  var m = $('vm'); if (!m) { m = document.createElement('div'); m.id = 'vm'; m.className = 'no-print hide'; document.body.appendChild(m); m.addEventListener('click', function (e) { if (e.target === m) vAskClose(); }); }
  m.innerHTML = '<div class="vm-b v36" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="vm-h"><h2>' + title + '</h2><button class="round" onclick="vAskClose()" aria-label="إغلاق">' + ic('x') + '</button></div><div class="vm-c">' + body + '</div><div class="vm-f">' + acts + '<button class="btn secondary" onclick="vAskClose()">إلغاء</button></div></div>';
  m.classList.remove('hide'); document.body.style.overflow = 'hidden';
  var i = m.querySelector('.vm-c input:not([type=hidden]), .vm-c select, .vm-c textarea'); if (i && innerWidth > 800) i.focus();
}
function vClose() { var m = $('vm'); if (m) { m.classList.add('hide'); m.innerHTML = ''; } document.body.style.overflow = ''; V.fm = null; if (V.askR) { var f = V.askR; V.askR = null; f(null); } }
function vAskClose() { if (V.fm && V.fm.dirty && !confirm('تقفل من غير حفظ؟')) return; vClose(); }
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('vm') && !$('vm').classList.contains('hide') && $('ask').classList.contains('hide')) vAskClose(); });

// ---------- الفورم ----------
function vForm(c, id, def) {
  var t = V.T[c], old = id && vGet(c, id), r = old ? JSON.parse(JSON.stringify(old)) : {};
  if (old ? t.edit && !t.edit(old) : !vCanAdd(c, def)) return toast('مش من صلاحية حسابك.', 3000);
  if (!old) { t.fields.forEach(function (f) { if (f.calc) return; r[f.k] = f.def ? f.def(def || {}) : f.t === 'lines' ? [] : f.t === 'photos' ? [] : f.t === 'date' && f.req ? today() : ''; }); Object.assign(r, def || {}); if (t.fix && def && def.id) r.id = def.id; }
  V.fm = { c: c, r: r, old: old, dirty: false, pre: def || {} };
  vFormDraw(true);
}
function vFormFields() { var t = V.T[V.fm.c], r = V.fm.r; return t.fields.filter(function (f) { return !f.calc && !f.ro && (!f.show || f.show(r)) && (!f.price || vR.price(r.project)); }); }
function vInput(f, r, path, i) {
  var v = r[f.k], id = 'vf_' + path + f.k + (i == null ? '' : '_' + i), set = 'vSet(\'' + f.k + '\',this.value,' + (f.re ? 1 : 0) + (i == null ? '' : ',\'' + path + '\',' + i) + ')';
  var opts = { proj: function () { return vProjects().filter(function (p) { return !f.can || f.can(p.id); }).map(function (p) { return [p.id, p.short || p.name]; }); }, person: function () { return (f.list ? f.list(r) : vPeople().filter(function (p) { return p.on; })).map(function (p) { return [p.id, p.n + (p.job ? ' — ' + p.job : '')]; }); }, ref: function () { return vAll(f.to).filter(function (x) { return !f.only || f.only(x, r) || x.id === v; }).map(function (x) { return [x.id, V.T[f.to].name(x) + ' (' + x.id + ')']; }); }, boq: function () { return vBoq(r.project || V.fm && V.fm.r.project).map(function (b) { return [b.no, b.no + ' — ' + boqShort(b.title)]; }); }, sel: function () { return vOpts(f, r); }, dept: function () { return (f.opt || Object.keys(DEPT_AR)).map(function (d) { return [d, DEPT_AR[d]]; }); } }[f.t];
  if (opts) { var l = opts(), lock = f.lock && V.fm.old; if (v && !l.some(function (o) { return String(o[0]) === String(v); })) l.unshift([v, f.t === 'proj' ? vProjName(v) : f.t === 'person' ? vPName(v) : v]); return '<select id="' + id + '" ' + (lock ? 'disabled ' : '') + 'onchange="' + set + '"><option value="">— اختار —</option>' + l.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
  if (f.t === 'area') return '<textarea id="' + id + '" maxlength="800" oninput="' + set + '">' + esc(v || '') + '</textarea>';
  if (f.t === 'photos') return '<div class="thumbs" id="' + id + '">' + (v || []).map(function (p, n) { return '<span class="ph-wrap"><img src="' + esc(p) + '" alt=""><button class="ph-x" type="button" onclick="V.fm.r.' + f.k + '.splice(' + n + ',1);V.fm.dirty=true;vFormDraw()">✕</button></span>'; }).join('') + '</div><label class="btn secondary small" style="margin:0;width:fit-content">' + ic('camera') + '<span>إضافة صور</span><input type="file" accept="image/*" multiple class="hide" onchange="vPhotos(\'' + f.k + '\',this)"></label>';
  if (f.t === 'date' || f.t === 'month') return '<input id="' + id + '" type="' + f.t + '" value="' + esc(v || '') + '" onchange="' + set + '">';
  var num = f.t === 'num' || f.t === 'money' || f.t === 'pct';
  return '<input id="' + id + '"' + (num ? ' inputmode="decimal" dir="ltr"' : f.ltr ? ' inputmode="' + f.ltr + '" dir="ltr"' : '') + ' maxlength="' + (num ? 14 : 160) + '" value="' + esc(v == null ? '' : v) + '" oninput="' + set + '">';
}
function vSet(k, v, re, path, i) {
  var r = V.fm.r, f, t = V.T[V.fm.c], o = path ? r[path][i] : r; V.fm.dirty = true;
  f = path ? t.fields.filter(function (x) { return x.k === path; })[0].sub.filter(function (x) { return x.k === k; })[0] : vF(V.fm.c, k);
  o[k] = v;
  if (f.on) f.on(o, r, v);
  if (re) return vFormDraw();
  if (path) { var tot = $('vlt_' + path), lf = t.fields.filter(function (x) { return x.k === path; })[0]; if (tot && lf.sum) tot.innerHTML = vMoney(lf.sum(vClean(JSON.parse(JSON.stringify(r)), t))); }
}
function vFormDraw(first) {
  var t = V.T[V.fm.c], r = V.fm.r, sc = !first && document.querySelector('.vm-c'), y = sc ? sc.scrollTop : 0, act = document.activeElement && document.activeElement.id;
  var h = '<form onsubmit="vSubmit();return false" class="vfm">' + (t.help ? '<div class="muted vfull">' + t.help + '</div>' : '') + vFormFields().map(function (f) {
    if (f.t === 'lines') {
      var sub = f.sub.filter(function (s) { return !s.calc && (!s.price || vR.price(r.project)); });
      return '<div class="vfull"><label>' + f.l + (f.req ? ' <span class="vq">*</span>' : '') + '</label>' + (f.hint ? '<small class="muted">' + f.hint + '</small>' : '') + (r[f.k] || []).map(function (x, i) { return '<div class="vln">' + sub.map(function (s) { return '<div class="' + (s.wide ? 'w' : '') + '"><small>' + s.l + '</small>' + (s.ro ? '<b>' + vShow(s, Object.assign({}, x, { project: r.project, _r: r })) + '</b>' : vInput(s, x, f.k, i)) + '</div>'; }).join('') + (f.fixed ? '' : '<button type="button" class="round" aria-label="حذف السطر" onclick="V.fm.r.' + f.k + '.splice(' + i + ',1);V.fm.dirty=true;vFormDraw()">' + ic('x') + '</button>') + '</div>'; }).join('') +
        (f.fixed ? ((r[f.k] || []).length ? '' : '<div class="muted">' + (f.none || 'اختار المستند الأول.') + '</div>') : '<button type="button" class="btn ghost small" onclick="V.fm.r.' + f.k + '.push({});V.fm.dirty=true;vFormDraw()">' + ic('plus') + '<span>إضافة سطر</span></button>') + (f.sum && vR.price(r.project) ? '<div class="vtot">الإجمالي: <b id="vlt_' + f.k + '">' + vMoney(f.sum(vClean(JSON.parse(JSON.stringify(r)), t))) + '</b></div>' : '') + '</div>';
    }
    return '<div class="' + (f.full || f.t === 'area' || f.t === 'photos' ? 'vfull' : '') + '"><label for="vf_' + f.k + '">' + f.l + (f.req ? ' <span class="vq">*</span>' : '') + '</label>' + vInput(f, r, '') + (f.hint ? '<small class="muted">' + (typeof f.hint === 'function' ? f.hint(r) : f.hint) + '</small>' : '') + (vEmptyHint(f, r) ? '<small class="muted">' + vEmptyHint(f, r) + '</small>' : '') + '</div>';
  }).join('') + '<button type="submit" class="hide"></button></form><div id="v_err"></div>';
  if (first) vModalForm((V.fm.old ? 'تعديل ' : 'إضافة ') + t.one, h); else { document.querySelector('.vm-c').innerHTML = h; document.querySelector('.vm-c').scrollTop = y; if (act && $(act)) $(act).focus(); }
}
function vModalForm(title, h) { var fm = V.fm; vModal(title, h, '<button class="btn" onclick="vSubmit()">' + ic('check') + '<span>حفظ</span></button>'); V.fm = fm; }
/** أرقام الفورم بتتحوّل من نص لرقم (والأرقام العربي كمان). */
function vClean(r, t) {
  var fix = function (o, fs) { fs.forEach(function (f) { if ((f.t === 'num' || f.t === 'money' || f.t === 'pct') && f.k in o && !f.calc) { var n = vNum(o[f.k]); o[f.k] = n === null ? '' : n; } else if (typeof o[f.k] === 'string') o[f.k] = o[f.k].trim(); }); };
  fix(r, t.fields); t.fields.forEach(function (f) { if (f.t === 'lines') (r[f.k] || []).forEach(function (x) { fix(x, f.sub); }); });
  return r;
}
function vSubmit() {
  var fm = V.fm, t = V.T[fm.c], r = vClean(JSON.parse(JSON.stringify(fm.r)), t), err = '', bad = '';
  function chk(f, o, at) {
    var v = o[f.k], num = f.t === 'num' || f.t === 'money' || f.t === 'pct';
    if (err) return;
    if (f.req && (v === '' || v == null || f.t === 'lines' && !v.length)) { err = 'لازم تكمّل: ' + f.l + at; bad = f.k; }
    else if (num && v !== '' && v != null) { if (isNaN(v)) err = 'اكتب رقم صحيح في: ' + f.l + at; else if (v < 0) err = f.l + at + ' ما ينفعش يبقى بالسالب'; else if (f.pos && !v) err = f.l + at + ' لازم يبقى أكبر من صفر'; else if (f.t === 'pct' && v > 100) err = f.l + ' لحد 100% بس'; if (err) bad = f.k; }
  }
  vFormFields().forEach(function (f) { chk(f, r, ''); if (f.t === 'lines') (r[f.k] || []).forEach(function (x, i) { f.sub.forEach(function (s) { if (!s.calc && !s.ro && (!s.price || vR.price(r.project))) chk(s, x, ' (سطر ' + (i + 1) + ')'); }); }); });
  if (!err && t.check) err = t.check(r, fm.old) || '';
  if (err) { $('v_err').innerHTML = '<div class="alert err" role="alert">' + esc(err) + '</div>'; $('v_err').scrollIntoView({ block: 'nearest' }); if (bad && $('vf_' + bad)) $('vf_' + bad).focus(); return; }
  var isNew = !fm.old, c = fm.c;
  if (isNew && !t.fix) delete r.id;
  delete r._k; delete r._v;
  if (V.saving) return; V.saving = true; busy('بحفظ…');
  (t.save ? t.save(r, fm.old) : vRpc('v36_save', { p_kind: c, p_rec: r, p_ver: fm.old ? fm.old._v : null }))
    .then(function (res) { return vLoad(1).then(function () { return res || r; }); })
    .then(function (res) {
      V.saving = false; done(); if (V.fm) V.fm.dirty = false; vClose(); toast('✔ اتحفظ');
      if (isNew && t.told) t.told(res);
      if (isNew && !t.stay && !(S.view === 'x' && /^(emp|me)(\/|$)/.test(V.p))) vgo(c + '/' + encodeURIComponent(res.id)); else vRR();
    }, function (e) {
      V.saving = false; done(); if (/^AUTH:/.test(e.message)) return fail(e);
      if ($('v_err')) { $('v_err').innerHTML = '<div class="alert err" role="alert">' + esc(e.message) + '</div>'; $('v_err').scrollIntoView({ block: 'nearest' }); } else toast(e.message, 5000);
    });
}
function vPhotos(k, input) {
  var fs = Array.prototype.slice.call(input.files).slice(0, 6); input.value = '';
  fs.reduce(function (p, f) { return p.then(function () { return vShrink(f); }).then(function (d) { V.fm.r[k] = (V.fm.r[k] || []).concat(d); V.fm.dirty = true; }); }, Promise.resolve()).then(function () { vFormDraw(); }).catch(function () { toast('الصورة دي مش راضية تفتح.', 3000); });
}
function vShrink(file) {
  return new Promise(function (res, rej) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { var k = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', .6)); }; im.onerror = rej; im.src = u; });
}
/** مسودة ← مراجعة ← معتمد/مرفوض. بيستخدمها أغلب الأنواع. */
function vFlowSteps(k, r, owner, more) {
  var may = vMay(k, r.project), who = VROLE[vFlow(k)];
  return [{ id: 'send', l: 'إرسال للمراجعة', did: 'اتبعت للمراجعة', to: 'قيد المراجعة', ic: 'upload', can: (r.status === 'مسودة' || r.status === 'مرفوض') && owner, self: false, next: k },
    { id: 'ok', l: 'اعتماد', did: 'اتعتمد', to: 'معتمد', can: r.status === 'قيد المراجعة' && may, who: who },
    { id: 'no', l: 'رفض', did: 'اترفض', to: 'مرفوض', ic: 'x', bad: true, can: r.status === 'قيد المراجعة' && may, who: who }].concat(more || []);
}
function vWaitMsg(k) { return function (r) { return r.status === 'قيد المراجعة' ? 'مستني اعتماد: <b>' + VROLE[vFlow(k)] + '</b>' : ''; }; }
/** كل اللي مستني اعتمادي، من كل الأنواع. */
function vTasks() {
  return vC('tasks', function () {
    var o = []; Object.keys(V.T).forEach(function (c) { var t = V.T[c]; if (t.steps) vAll(c).forEach(function (r) { if ((r.status === 'قيد المراجعة' || r.status === 'موافقة أولى') && vSees(c, r) && (r.by !== vMe() || vR.sup()) && t.steps(r).some(function (s) { return s.can && !s.bad && s.id !== 'send'; })) o.push({ c: c, r: r }); }); });
    return o;
  });
}

/* ================= بحث في قوايم الاختيار =================
   أي قايمة اختيار فيها أكتر من 8 اختيارات بيظهر فوقها مربع بحث بيصفّي الاختيارات.
   قوايم الأدوار (data-srch="0") ثابتة وقصيرة: من غير بحث.
   الاختيار المتحدد بيفضل موجود وانت بتبحث، والبحث مش بيفرّق بين أ/إ/ا ولا ة/ه ولا ى/ي. */
var VSRCH_MIN = 8;
function vSrchAdd(sel) {
  if (sel.dataset.srch || sel.multiple || sel.disabled || sel.options.length <= VSRCH_MIN || !sel.parentNode) return;
  sel.dataset.srch = '1';
  sel._srchAll = sel.innerHTML;
  var box = document.createElement('input');
  box.type = 'search'; box.className = 'vsrch'; box.placeholder = 'ابحث…'; box.setAttribute('autocomplete', 'off'); box.style.cssText = 'margin-bottom:6px;padding:7px 12px;font-size:.92em';
  box.addEventListener('input', function () { vSrchRun(sel, box.value); });
  sel.parentNode.insertBefore(box, sel);
}
function vSrchRun(sel, q) {
  var cur = sel.value, words = vNorm(q).split(/\s+/).filter(Boolean), tpl = document.createElement('select');
  tpl.innerHTML = sel._srchAll;
  Array.prototype.slice.call(tpl.options).forEach(function (o) {
    var keep = !words.length || o.value === '' || o.value === cur || words.every(function (w) { return vNorm(o.textContent).indexOf(w) >= 0; });
    if (!keep) o.parentNode.removeChild(o);
  });
  Array.prototype.slice.call(tpl.querySelectorAll('optgroup')).forEach(function (g) { if (!g.children.length) g.parentNode.removeChild(g); });
  sel.innerHTML = tpl.innerHTML; sel.value = cur;
}
function vSrchScan(root) { Array.prototype.forEach.call((root || document).querySelectorAll('select:not([data-srch])'), vSrchAdd); }
(function () {
  var t = null;
  function go() { t = null; vSrchScan(document); }
  new MutationObserver(function () { if (!t) t = setTimeout(go, 60); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', go);
})();