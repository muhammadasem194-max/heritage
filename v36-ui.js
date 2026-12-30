/**
 * V36 — الشكل: القايمة الجانبية، الرئيسية، البحث، الإدارات، دورة الاعتماد، وسجل الحركة.
 * بيبدّل دوال العرض بتاعة v35 بالجديدة، وباقي الشاشات بتتفتح زي ما هي.
 */
Object.assign(ICONS, {
  box: '<path d="m12 3 8 4.5v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>',
  truck: '<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  tag: '<path d="M3 4h8l10 10-7 7L3 11zM7.500 8v.01"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM8 8h8m-8 4h8"/>',
  wallet: '<path d="M3 7h16a2 2 0 0 1 2 2v10H5a2 2 0 0 1-2-2zM3 7l12-4v4M16 13h5v3h-5z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.700M3 4v4h4M12 7v5l4 2"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2m0-15a3 3 0 0 1 0 6m3 3a5 5 0 0 1 3 5v1"/>',
  swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>'
});

// ================= القايمة =================
var VMAP = { hr: 'hrhome', projects: 'sector', teams: 'projects', finance: 'fin', procurement: 'proc', restoration: 'dep/restoration', siteeng: 'dep/siteeng' };
/** كل مجموعة: [المفتاح، الاسم، الأيقونة، العناصر]. العنصر: [المسار أو go:شاشة، الأيقونة، الاسم، يبان؟، رقم] */
function vMenu() {
  var hr = canDept('hr'), hh = hr && vR.hr(), pr = canDept('projects') || vR.fin() || vR.proc() || techAll(), tk = vTasks().length;
  var cnt = function (c) { return vTasks().filter(function (x) { return x.c === c; }).length; }, pg = function (c) { return !V.T[c].page || !!V.T[c].page(); };
  return [
    ['me', '', '', [['go:home', 'home', 'الرئيسية', 1], ['tasks', 'check', 'مطلوب مني', tk > 0 || canAccounts(), tk], ['me', 'user', 'ملفي', 1], ['go:att', 'clock', 'الحضور والانصراف', 1], ['go:leaves', 'calendar', 'الإجازات', 1, A.me && A.me.pendingLeaves || 0], ['go:voidday', 'clock', 'إلغاء حضور يوم', canVoidDay()], ['go:posts', 'megaphone', 'منشورات الشركة', canNotif()], ['go:notif', 'bell', 'الإشعارات', canNotif(), PROF && PROF.unread || 0]]],
    ['hr', DEPT_AR.hr, 'hr', [['hrhome', 'grid', 'لوحة الموارد البشرية', vHrCheck()], ['people', 'users', 'ملفات الموظفين والعمالة', vCan('people')], ['go:hrday', 'clock', 'كشفات الحضور', hr && hrP('att')], ['go:labor', 'helmet', 'العمالة اليومية', hr && canLabor()], ['go:hrpay', 'finance', 'المرتبات', hr && hrView('hrpay')], ['wages', 'wallet', 'يوميات العمال', hh || vR.finH()], ['pays', 'file', 'اعتماد كشوف المرتبات', hh || vR.finH(), cnt('pays')], ['adv', 'receipt', 'السلف', vR.advV(), cnt('adv')], ['docsdue', 'folder', 'العقود والمستندات', vCan('docsdue')], ['asset', 'box', 'العهد', hr && hrP('asset')], ['hires', 'user', 'تعيين موظف جديد', hr && hrP('hire')], ['go:hremps', 'edit', 'الحسابات الوظيفية والعمال', hr && hrView('hremps')], ['go:hrdev', 'lock', 'طلبات تغيير الموبايل', hr && hrView('hrdev'), hr && hrView('hrdev') ? attDevPend() : 0], ['go:workers', 'helmet', 'قايمة العمال', hr && hrP('work') && !hrView('hremps')], ['go:hrfix', 'clock', 'تصحيح الانصراف', hr && hrP('fix') && !hrP('att')], ['job', 'layers', 'دليل الوظايف', pg('job')], ['go:assign', 'users', 'التعيين على المشروعات', canProj()], ['go:hrsites', 'site', 'مواقع الشركة', hr && hrP('site')], ['hrreports', 'chart', 'تقارير الموارد البشرية', vCan('hrreports')], ['go:hrset', 'gear', 'إعدادات الحضور', hr && hrP('set')]]],
    ['projects', DEPT_AR.projects, 'projects', [['sector', 'grid', 'لوحة القطاع', canDept('projects')], ['projects', 'heritage', 'المشروعات', pr], ['dep/restoration', 'heritage', DEPT_AR.restoration, canDept('projects')], ['dep/siteeng', 'helmet', DEPT_AR.siteeng, canDept('projects')], ['dep/techoffice', 'map', DEPT_AR.techoffice, canDept('projects')], ['act', 'projects', 'البرنامج الزمني', pg('act')], ['log', 'file', 'تقارير الموقع اليومية', pg('log'), cnt('log')], ['mov', 'layers', 'الكميات المنفذة', pg('mov'), cnt('mov')], ['doc', 'folder', 'المستندات الفنية', pg('doc'), cnt('doc')], ['iss', 'warn', 'الجودة والمعوقات', pg('iss')], ['ext', 'receipt', 'المستخلصات', !vFinOn() && pg('ext')], ['go:labor', 'helmet', 'العمالة اليومية', canLabor() && !(hr && hrP('work'))], ['go:safety', 'vest', 'المخالفات والجزاءات', canCases()], ['prreports', 'chart', 'تقارير القطاع', canDept('projects')]]],
    ['docs', DEPT_AR.engineering, 'engineering', [['go:docs', 'grid', 'لوحة الإدارة الهندسية', canDept('docs')], ['go:heritage', 'camera', 'التوثيق قبل الأعمال', techMe().photos > 0 && canDept('docs')], ['go:techoffice', 'site', 'التوثيق أثناء الأعمال', techMe().photos > 0 && (canDept('docs') || canDept('projects'))], ['tenders', 'file', 'الدراسات والعطاءات', tnShow()], ['sat', 'calendar', 'إجازات السبت', vSatSee()]]],
    ['procurement', DEPT_AR.procurement, 'cart', [['proc', 'grid', 'لوحة المشتريات', vR.proc() || vR.fin()], ['req', 'file', 'طلبات الاحتياج', pg('req'), cnt('req')], ['po', 'cart', 'أوامر الشراء', pg('po'), cnt('po')], ['rec', 'truck', 'استلام المواد', pg('rec'), cnt('rec')], ['stock', 'box', 'رصيد المواد في المواقع', vBuyPg()], ['mat', 'layers', 'دليل المواد', pg('mat')], ['sup', 'users', 'الموردون', vR.price()], ['quo', 'tag', 'الأسعار', vR.price()]].concat(vFinOn() ? [] : [['inv', 'receipt', 'فواتير الموردين', vR.inv(1), cnt('inv')], ['pay', 'wallet', 'المدفوعات', vR.payV()], ['exp', 'finance', 'المصروفات', pg('exp'), cnt('exp')], ['costs', 'chart', 'تكاليف المشروعات', vR.cost()], ['bud', 'layers', 'ميزانيات المشروعات', vR.cost(), cnt('bud')]])],
    ['finance', DEPT_AR.finance, 'finance', [['fin', 'grid', 'لوحة المالية', vR.fin()], ['costs', 'chart', 'تكاليف المشروعات', vR.cost()], ['ext', 'receipt', 'المستخلصات', pg('ext')], ['inv', 'receipt', 'فواتير الموردين', vR.inv(1), cnt('inv')], ['pay', 'wallet', 'المدفوعات', vR.payV()], ['exp', 'finance', 'المصروفات', pg('exp'), cnt('exp')], ['bud', 'layers', 'ميزانيات المشروعات', vR.cost(), cnt('bud')]]],
    ['admin', 'الإدارة والنظام', 'gear', [['go:accounts', 'shield', 'الحسابات والصلاحيات', canAccounts(), PROF && PROF.pending_count || 0], ['org', 'layers', 'الهيكل والإدارات', vR.sup() || vR.hr()], ['flow', 'swap', 'دورة الاعتماد', vR.sup()], ['pperm', 'users', 'صلاحيات الأشخاص', vR.head()], ['pdef', 'shield', 'الصلاحيات الجاهزة', vR.head()], ['dperm', 'lock', 'صلاحيات الإدارات', !!V.perm && !!V.perm.owner], ['hist', 'history', 'سجل الحركة', vR.sup() || vR.hr()]]]
  ].map(function (g) { return [g[0], g[1], g[2], g[3].filter(function (x) { return x[3] && !vOff(x[0]); })]; }).filter(function (g) { return g[3].length && (g[0] !== 'finance' || vFinOn()); });
}
/** العنصر اللي منوّر في القايمة. */
function vCur() {
  if (S.view !== 'x') return 'go:' + (S.view === 'project' ? (S.mode === 'during' ? 'techoffice' : 'heritage') : S.view === 'list' || S.view === 'new' ? 'heritage' : navView());
  var a = V.p.split('/');
  return a[0] === 'dep' ? a[0] + '/' + a[1] : a[0] === 'tender' ? 'tenders' : a[0] === 'p' || a[0] === 'boq' ? 'projects' : a[0] === 'emp' ? (a[1] === vMe() ? 'me' : 'people') : a[0] === 'search' ? '' : a[0];
}
function menuHtml() {
  var cur = vCur(), h = '<div class="menu-brand"><img src="logo-dark.svg" alt=""><span>المرمم المصري<small>Egyrestorer</small></span></div>';
  if (!signedIn()) return h;
  vMenu().forEach(function (g) {
    var has = g[3].some(function (x) { return x[0] === cur; }), open = !g[1] || (g[0] in V.open ? V.open[g[0]] : has), n = vSum(g[3], function (x) { return x[4]; });
    if (g[1]) h += '<button class="menu-g' + (has ? ' has' : '') + '" aria-expanded="' + open + '" onclick="vMenuG(\'' + g[0] + '\',' + !open + ')">' + ic(g[2]) + '<span>' + g[1] + '</span>' + (n && !open ? '<em>' + n + '</em>' : '') + ic(open ? 'up' : 'down') + '</button>';
    if (open) h += (g[1] ? '<div class="menu-gs">' : '') + g[3].map(function (x) {
      var on = x[0] === cur, go1 = x[0].indexOf('go:') === 0 ? "go('" + x[0].slice(3) + "')" : "vgo('" + x[0] + "')";
      return '<button class="menu-it' + (on ? ' on' : '') + '"' + (on ? ' aria-current="page"' : '') + ' onclick="' + go1 + '">' + ic(x[1]) + '<span>' + x[2] + '</span>' + (x[4] ? '<em>' + x[4] + '</em>' : '') + '</button>';
    }).join('') + (g[1] ? '</div>' : '');
  });
  return h + '<div class="menu-foot"><button class="menu-it" onclick="toggleNight()"><span class="night-ic">' + nightIcon() + '</span><b class="night-tx" style="font-weight:inherit">' + (isNight() ? 'الوضع النهاري' : 'الوضع الليلي') + '</b></button>' +
    (PROF ? '<div class="menu-me"><span class="vav">' + vIni(PROF.full_name) + '</span><span><b class="nt">' + esc(PROF.full_name) + '</b><small>' + esc(vRoleName()) + '</small></span></div>' : '') + '</div>';
}
function vMenuG(k, on) { V.open[k] = on; var s = $('side'), y = s.scrollTop; s.innerHTML = menuHtml(); s.scrollTop = y; var b = document.querySelector('.menu-box'); if (b) { y = b.scrollTop; b.innerHTML = menuHtml(); b.scrollTop = y; } }
function vIni(n) { var a = String(n || '').trim().split(/\s+/); return '<span class="nt">' + esc((a[0] || '').charAt(0) + (a[1] ? ' ' + a[1].charAt(0) : '')) + '</span>'; }
function vRoleName() { if (!PROF) return ''; if (PROF.is_super_admin) return 'عضو مجلس إدارة'; var a = adminDepts(); return PROF.job_title || (a.length ? 'مدير ' + deptName(a[0]) : deptName((PROF.departments[0] || {}).id)); }

// ================= ربط شاشات v35 بالجديدة =================
(function () {
  var go0 = go, back0 = goBack, render0 = render, dur0 = renderDuring, proj0 = renderProject, draw0 = drawNav, gate0 = renderGate;
  function push() { if (S.view === 'x') V.stack.push({ p: V.p, y: window.scrollY }); }
  go = function (view, from) {
    if (/^x:/.test(view)) return vgo(view.slice(2));
    if (view === 'home') { if (S.view === 'labor' && !laborLeave()) return; V.stack = []; V.inApp = ''; S.from = ''; S.view = 'home'; return render(); }
    if (VMAP[view] && signedIn()) { var dep = deptOf(view); if (dep && !canDept(dep)) { closeMenu(); return toast(DEPT_LOCK[dep], 3500); } return vgo(VMAP[view]); }
    push(); go0(view, from); if (S.view === 'x') V.stack.pop(); else V.inApp = S.view;
  };
  /** يفتح شاشة v35 من صفحة جديدة، والرجوع بيرجّع لنفس الصفحة. */
  vOut = function (fn) { push(); window[fn].apply(null, [].slice.call(arguments, 1)); V.inApp = S.view === 'x' && fn === 'openProject' ? 'project' : S.view; };
  goBack = function () {
    if (S.view === 'x') return vBack();
    var top = V.stack[V.stack.length - 1];
    if (top && top.p && V.inApp === S.view && !(S.view === 'safety' && SF.form)) {
      if (S.view === 'labor' && !laborLeave()) return;
      if (S.view === 'project' || S.view === 'prep') { S.project = null; W = null; }
      if (S.view === 'chat') return closeChat();
      V.inApp = ''; return vBack();
    }
    back0();
  };
  render = function () {
    if (techShut() && !recOk(S.view)) return toLight();
    V.c = null;
    if (VMAP[S.view] && signedIn()) { V.p = VMAP[S.view]; S.view = 'x'; }
    if (S.view !== 'x' || !signedIn()) { render0(); return vSaveUi(); }
    closeMenu(); if (PX) photoClose(); camClose(); drawNav(); $('backBtn').classList.remove('hide'); vRender(); drawNav(); window.scrollTo(0, 0); vSaveUi();
  };
  function vSaveUi() { try { if (S.view === 'x') sessionStorage.setItem('v36_p', V.p); else sessionStorage.removeItem('v36_p'); } catch (e) { } }
  // التوثيق الفوتوغرافي بتاع v35 بيظهر جوه ملف المشروع
  function chrome() { if (S.project && S.view === 'project') { V.c = null; $('app').insertAdjacentHTML('afterbegin', '<div class="v36 no-print">' + vPHead(S.project.id, S.mode === 'coding' ? 'coding' : 'photos') + (S.mode === 'coding' || !vR.tab(S.project.id, 'photos') ? '' : vPhotoSwitch(S.project.id, S.mode === 'during' ? 'during' : 'before')) + '</div>'); vTabSee(); } }
  renderDuring = function () { dur0(); chrome(); };
  renderProject = function () { proj0(); chrome(); };
  drawNav = function () { draw0(); if (S.view === 'x' && $('bar').children[1]) { var p = V.p.split('/')[0]; if (p !== 'me' && p !== 'tasks') $('bar').children[1].classList.add('on'); } };
  goDepts = function () { toggleMenu(); };
})();
var vOut;

/** زرار البحث وشارة النسخة في الشريط اللي فوق. */
function vTopBar() {
  if ($('vSearchBtn')) return;
  $('langBtn').insertAdjacentHTML('beforebegin', '<button id="vSearchBtn" onclick="vgo(\'search\')" aria-label="بحث">' + ic('search') + '</button>');
}

// ================= التثبيت على الرئيسية =================
/** كل مستخدم بيثبّت لنفسه لحد 8 صفحات. الصفحة اللي اتقفلت صلاحيتها بتختفي من الرئيسية لوحدها. */
var VPIN_MAX = 8;
function vPins() { var d = vDb(); d.pins = d.pins || {}; return d.pins[vMe() || 'x'] = d.pins[vMe() || 'x'] || []; }
function vPinned(p) { return vPins().some(function (x) { return x.p === p; }); }
/** اسم الصفحة زي ما المستخدم شايفها: المشروع والتبويب، أو عنوان الصفحة. */
function vPinName(p, t0) {
  var a = p.split('/'), t;
  if (a[0] === 'p') { t = (vPTabs(a[1]).filter(function (x) { return x[0] === (a[2] || 'overview'); })[0] || [0, 'نظرة عامة'])[1]; return [vProjName(a[1]), t, 'heritage']; }
  if (a[0] === 'boq') return [vProjName(a[1]), 'بند ' + decodeURIComponent(a[2] || ''), 'layers'];
  var T = V.T[a[0]]; if (T && a[1]) { var r = vGet(a[0], decodeURIComponent(a[1])); return [r ? T.name(r) : a[1], T.one + ' ' + decodeURIComponent(a[1]), T.ic]; }
  if (T) return [T.many, T.home ? T.home[0] : '', T.ic];
  return [t0 || V.title || $('title').textContent, '', { sector: 'projects', proc: 'cart', fin: 'finance', hrhome: 'hr', costs: 'chart', stock: 'box' }[a[0]] || 'grid'];
}
function vPinBtn() { if (!signedIn() || /^(search|tasks)/.test(V.p)) return ''; var on = vPinned(V.p); return '<div class="vpinb no-print">' + vBtn(on ? 'مثبّتة على الرئيسية' : 'ثبّت على الرئيسية', 'vPin(' + (on ? 0 : 1) + ')', on ? 'check' : 'plus', on ? 'secondary' : 'ghost') + '</div>'; }
/** المثبّتة بتتحفظ على السيرفر لكل حساب. بتتغير على الشاشة على طول، ولو الحفظ فشل بترجع. */
function vPinPut(l, msg) {
  var old = vPins(); vDb().pins[vMe() || 'x'] = l; vLater();
  vRpc('v36_set_pins', { p_pins: l }).then(function () { if (msg) toast(msg); }).catch(function (e) { vDb().pins[vMe() || 'x'] = old; vLater(); toast(e.message, 4000); });
}
function vPin(on) {
  var l = vPins(), p = V.p;
  if (!on) return vPinPut(l.filter(function (x) { return x.p !== p; }), 'اتشالت من الرئيسية');
  if (vPinned(p)) return;
  if (l.length >= VPIN_MAX) return toast('ثبّتت ' + VPIN_MAX + ' صفحات. شيل واحدة من الرئيسية الأول.', 4000);
  vPinPut(l.concat([{ p: p, t: V.title || $('title').textContent }]), '✔ اتثبّتت على الرئيسية');
}
function vUnpin(p) { vPinPut(vPins().filter(function (x) { return x.p !== p; })); }
function vPinsHtml() {
  var l = vPins().filter(function (x) { return vCan(x.p); }); if (!l.length) return '';
  return '<div class="vch big"><h3>' + ic('pin') + ' المثبّتة</h3></div><div class="vpins">' + l.map(function (x) { var n = vPinName(x.p, x.t); return '<div>' + vNav(x.p, n[2] || 'grid', '<span class="nt">' + esc(n[0]) + '</span>', '<span class="nt">' + esc(n[1]) + '</span>') + '<button class="vpx" aria-label="شيلها من الرئيسية" title="شيلها من الرئيسية" onclick="vUnpin(\'' + jsArgP(x.p) + '\')">' + ic('x') + '</button></div>'; }).join('') + '</div>';
}

// ================= الرئيسية =================
function vTaskRow(x) { var t = V.T[x.c], r = x.r; return '<button class="vtask" onclick="vgo(\'' + x.c + '/' + jsArgP(r.id) + '\')"><span class="dept-ic">' + ic(t.ic) + '</span><span class="grow"><b class="nt">' + esc(t.name(r)) + '</b><small>' + t.one + (r.project ? ' · <span class="nt">' + esc(vProjName(r.project)) + '</span>' : '') + '</small></span>' + vB(r.status) + ic('left') + '</button>'; }
function renderHome() {
  if (!signedIn() || !SB.signedIn()) return renderGate();
  if (!PROF) { $('app').innerHTML = '<div class="card"><div class="empty">بحمّل حسابك…</div></div>'; return; }
  if (PROF.status !== 'active') { $('app').innerHTML = '<div class="v36">' + accStatusCard() + '</div>'; return; }
  if (vWait()) return;
  V.c = null;
  var tk = vTasks(), name = PROF ? PROF.full_name.split(' ')[0] : 'عضو مجلس إدارة', ps = canDept('projects') || vR.fin() || vR.proc() || techAll() ? vProjects() : [];
  var k = vR.sup() || vR.head() ? vKpiSector() : vR.hr() ? vKpiHr() : vR.fin() && vFinOn() && !VCOSTOFF ? vKpiFin() : vR.proc() ? vKpiProc() : vKpiMine();
  var h = '<div class="v36">' + vHero('<span>أهلًا</span> <span class="nt">' + esc(name) + '</span>', new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + esc(vRoleName())) + vPinsHtml() + accStatusCard() + postsHomeHtml() + caseTaskHtml() + laborTaskHtml() + k + vEfuMissingHtml() + vSatHomeHtml() +
    '<div class="vtwo"><div>' + (tk.length ? vSec('مطلوب مني', tk.slice(0, 5).map(vTaskRow).join(''), tk.length > 5 ? vLink('tasks', 'عرض الكل (' + tk.length + ')') : '<em class="vcnt">' + tk.length + '</em>') : vSec('مطلوب مني', '<div class="muted">' + ic('check') + ' مفيش حاجة مستنياك دلوقتي.</div>')) + '</div><div>' + attFeature() + '</div></div>';
  if (ps.length) h += '<div class="vch big"><h3>المشروعات</h3>' + vLink('projects', 'عرض الكل') + '</div><div class="vcards">' + ps.slice(0, 3).map(vPCard).join('') + '</div>';
  h += '<div class="vch big"><h3>الإدارات</h3></div>' + vNavs([
    canDept('hr') ? ['go:hr', 'hr', DEPT_AR.hr, 'الملفات والحضور والإجازات والمرتبات'] : null, canDept('projects') ? ['go:projects', 'projects', DEPT_AR.projects, 'المتابعة والتنفيذ والتوثيق'] : null,
    canDept('docs') ? ['go:docs', 'engineering', DEPT_AR.engineering, 'التصميم والتوثيق الفني'] : null, canDept('procurement') ? ['go:procurement', 'cart', DEPT_AR.procurement, 'الطلبات والأوامر والموردين'] : null, canDept('finance') && vFinOn() ? ['go:finance', 'finance', DEPT_AR.finance, 'الفواتير والمدفوعات والتكاليف'] : null,
    ['go:leaves', 'calendar', 'الإجازات', 'الطلبات والأرصدة', A.me && A.me.pendingLeaves || 0], ['me', 'user', 'ملفي', 'بياناتي وعهدتي وسلفي'], canAccounts() ? ['go:accounts', 'shield', 'الحسابات والصلاحيات', 'المستخدمون والأدوار', PROF.pending_count] : null]) + '</div>' + companyHtml();
  $('app').innerHTML = h;
  if (signedIn() && !A.me && PROF && PROF.status === 'active') attOnce('me').then(function (me) { A.me = me; if (S.view === 'home') { var y = window.scrollY; renderHome(); drawNav(); window.scrollTo(0, y); } }).catch(function () { });
}
function vKpiMine() {
  var p = vPerson(vMe()) || { projs: [] }, as = vAll('act').filter(function (a) { return a.owner === vMe() && a.status !== 'مكتمل'; }), b = A.me && A.me.balance;
  return vKpi([['مشروعاتي', p.projs.length, 'heritage', 'projects'], ['أعمال مسؤول عنها', as.length, 'projects', 'act'], ['رصيد الإجازات', b ? Math.max(0, b.remaining) + ' <small>يوم</small>' : '…', 'calendar', 'me'], ['عهدتي', vAll('asset').filter(function (a) { return a.person === vMe() && a.status === 'مسلمة'; }).length, 'box', 'me/assets']]);
}
V.P.tasks = function () {
  V.title = 'مطلوب مني'; V.crumb = [['الرئيسية', 'home'], ['مطلوب مني']];
  var g = {}, tk = vTasks(); tk.forEach(function (x) { (g[x.c] = g[x.c] || []).push(x); });
  return vHero('مطلوب مني', 'كل اللي مستني اعتمادك من كل الإدارات') + (tk.length ? Object.keys(g).map(function (c) { return vSec(V.T[c].many, g[c].map(vTaskRow).join(''), '<em class="vcnt">' + g[c].length + '</em>'); }).join('') : vSec('الاعتمادات', vEmpty('مفيش حاجة مستنياك دلوقتي.'))) +
    vNavs([A.me && A.me.pendingLeaves ? ['go:leaves', 'calendar', 'طلبات الإجازات', 'مستنية ردك', A.me.pendingLeaves] : null, canAccounts() && PROF.pending_count ? ['go:accounts', 'shield', 'حسابات مستنية التفعيل', 'طلبات تسجيل جديدة', PROF.pending_count] : null]);
};

// ================= البحث =================
V.P.search = function () { V.title = 'بحث'; V.crumb = [['الرئيسية', 'home'], ['بحث']]; V.after = function () { var i = $('vq'); if (innerWidth > 800) i.focus(); vSearch(i.value); }; return vSec('بحث في التطبيق كله', '<input id="vq" data-q type="search" placeholder="اسم موظف، مشروع، كود، مورد، بند…" aria-label="بحث" value="' + esc(V.q || '') + '" oninput="V.q=this.value;vSearch(this.value)"><div id="vqr"></div>'); };
function vSearch(q) {
  var w = vNorm(q).split(' ').filter(Boolean), hit = function (s) { s = vNorm(s); return w.every(function (x) { return s.indexOf(x) >= 0; }); }, o = [];
  if (!w.length) { $('vqr').innerHTML = '<div class="muted" style="margin-top:10px">اكتب كلمة والنتايج هتظهر هنا من كل الأقسام اللي ليك صلاحية عليها.</div>'; return; }
  if (vCan('people')) { var pl = vPeople().filter(function (p) { return vR.hf(p.id) && hit([p.n, p.code, p.job].join(' ')); }); if (pl.length) o.push(['الموظفين والعمالة', pl.slice(0, 8).map(function (p) { return ['emp/' + p.id, 'user', p.n, p.job]; }), pl.length]); }
  var pj = vProjects().filter(function (p) { return hit([p.name, p.short, p.code, vR.full(p.id) || vR.cost(p.id) ? p.client : ''].join(' ')); }); if (pj.length) o.push(['المشروعات', pj.map(function (p) { return ['p/' + p.id, 'heritage', p.name, p.status]; }), pj.length]);
  vProjects().forEach(function (p) { var b = vBoq(p.id, 1).filter(function (x) { return hit(x.no + ' ' + x.title); }); if (b.length && vR.tab(p.id, 'boq') > 0) o.push(['بنود المقايسة — ' + p.short, b.slice(0, 6).map(function (x) { return ['boq/' + p.id + '/' + x.no, 'layers', x.no + ' — ' + boqShort(x.title), x.unit]; }), b.length]); });
  Object.keys(V.T).forEach(function (c) { var t = V.T[c]; if (t.page && !t.page()) return; var l = vRows(c).filter(function (r) { return hit([r.id, t.name(r), r.note, r.ref, r.area].join(' ')); }); if (l.length) o.push([t.many, l.slice(0, 6).map(function (r) { return [c + '/' + r.id, t.ic, t.name(r), r.id + (r.status ? ' · ' + r.status : '')]; }), l.length]); });
  $('vqr').innerHTML = o.length ? o.map(function (g) { return '<div class="vch" style="margin-top:16px"><h3 class="nt">' + esc(g[0]) + '</h3><em class="vcnt">' + g[2] + '</em></div>' + g[1].map(function (x) { return '<button class="vtask" onclick="vgo(\'' + jsArgP(x[0]) + '\')"><span class="dept-ic">' + ic(x[1]) + '</span><span class="grow"><b class="nt">' + esc(x[2]) + '</b><small class="nt">' + esc(x[3] || '') + '</small></span>' + ic('left') + '</button>'; }).join(''); }).join('') : vEmpty('مفيش نتيجة بالكلمة دي.');
}

// ================= دورة الاعتماد، سجل الحركة =================
V.P.flow = function () {
  if (!vR.sup()) return vDeny(); V.title = 'دورة الاعتماد'; V.crumb = [['الرئيسية', 'home'], ['دورة الاعتماد']];
  return vHero('دورة الاعتماد', 'مين بيعتمد إيه. أي تغيير بيتحفظ على طول وبيمشي على كل الطلبات اللي لسه مستنية.') + '<section class="card"><div class="vflow">' + VFLOW.map(function (f) { return '<div><label for="fl_' + f[0] + '">' + f[1] + '</label><select id="fl_' + f[0] + '" onchange="vFlowSet(\'' + f[0] + '\',this.value)">' + Object.keys(VROLE).filter(function (k) { return k !== 'fin' || vFinOn(); }).map(function (k) { return '<option value="' + k + '"' + (vFlow(f[0]) === k ? ' selected' : '') + '>' + VROLE[k] + '</option>'; }).join('') + '</select></div>'; }).join('') + '</div><div class="muted" style="margin-top:12px">عضو مجلس إدارة بيقدر يعتمد أي خطوة. ورئيس القطاع بيقدر يعتمد مكان مدير المشروع. واللي سجّل الطلب ما يعتمدوش بنفسه. الإجازات ماشية بالتلات مراحل زي ما هي.</div></section>';
};
function vFlowSet(k, v) { vDo(vRpc('v36_set_flow', { p_key: k, p_role: v }), function () { toast('✔ اتحفظ'); vRR(); }, function () { vRR(); }); }
V.P.hist = function () {
  if (!vR.sup() && !vR.hr()) return vDeny(); V.title = 'سجل الحركة'; V.crumb = [['الرئيسية', 'home'], ['سجل الحركة']];
  var k = 'vhl' + Math.random().toString(36).slice(2, 9);
  setTimeout(function () {
    vRpc('v36_hist_list').then(function (l) {
      var e = $(k); if (!e) return;
      e.outerHTML = vTable(['الوقت', 'مين', 'الحركة', 'النوع', 'السجل', 'ملاحظة'], (l || []).slice(0, 150).map(function (h) { var t = V.T[h.c], x = t && vGet(h.c, h.id); return { go: h.c === 'hrx' ? 'emp/' + h.id : x ? h.c + '/' + h.id : '', c: ['<span class="nt vn" dir="ltr">' + esc(vAt(h.at)) + '</span>', '<span class="nt">' + esc(h.by) + '</span>', esc(h.what), t ? t.one : 'الإعدادات', x ? '<span class="nt">' + esc(h.c === 'hrx' ? vPName(h.id) : t.name(x)) + '</span>' : '<span class="nt">' + esc(h.c === 'hrx' ? vPName(h.id) : h.id) + '</span>', '<span class="nt">' + esc(h.note || '') + '</span>'] }; }));
    }).catch(function (e) { var x = $(k); if (x) x.textContent = e.message; });
  }, 0);
  return vHero('سجل الحركة', 'مين عمل إيه وإمتى في الأقسام الجديدة') + '<section class="card"><div id="' + k + '" class="muted">بحمّل…</div></section>';
};

// ================= التشغيل =================
function vBoot() {
  vTopBar();
  // خروج أو دخول بحساب تاني: بيانات الحساب القديم بتتشال من الذاكرة
  var out0 = signOutNow; signOutNow = function () { V.d = null; V.perm = null; V.permOk = false; V.dp = null; V.ready = false; V.err = ''; V.ppl = null; V.prj = null; V.files = {}; V.lab = {}; V.pay = {}; V.c = null; V.stack = []; out0(); };
  var p = sessionStorage.getItem('v36_p');
  if (p && SB.signedIn()) return loadProfile().then(function () { if (techShut()) return start(); drawAcct(); V.p = p; S.view = 'x'; render(); }).catch(function () { start(); });
  start();
}
