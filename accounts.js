/**
 * الحسابات بإيميلات الشركة: الدخول، والتسجيل، ونسيت الباسورد، ولوحة الموافقات والصلاحيات.
 * القواعد الحقيقية على السيرفر (supabase/phase1.sql) — الواجهة بتعرض بس.
 */
var PROF = null; // بياناتي من Supabase بعد الدخول
var ACC = { mode: 'login', target: '', from: '', onlyFull: false, depts: null, users: null, tab: 'pending', dept: '', open: {} };
var COMPANY_DOMAIN = 'egyrestorer.com';
var STATUS_AR = { unverified: 'ما أكّدش الإيميل', pending: 'مستني الموافقة', active: 'مفعّل', rejected: 'مرفوض', suspended: 'موقوف' };
var STATUS_CHIP = { unverified: '', pending: 'stage-during', active: 'stage-after', rejected: '', suspended: 'stage-during' };

function deptName(id) { return DEPT_AR[id] || id; }
/** اسم دور المدير في القسم ده. */
function adminRole(id) { return id === 'projects' ? 'رئيس القطاع' : id === 'engineering' ? 'رئيس الإدارة الهندسية' : /^eng_/.test(id) ? 'مدير القسم' : 'مدير الإدارة'; }
function isSuper() { return !!(PROF && PROF.status === 'active' && PROF.is_super_admin); }
/** صلاحية «الإدارة الفنية» من السيرفر (phase29): open يفتحها، photos 0 مفيش صور / 1 يشوف / 2 حسب شغله، all (phase29b) المالك وعضو المجلس. قاعدة بيانات أقدم: زي ما كانت. */
function techMe() { return PROF && PROF.tech || { open: true, photos: 2, old: true }; }
/** المالك وعضو مجلس الإدارة: يشوف كل المشروعات والحضور والصور. عرض بس، ومش بيغيّر أي صلاحية تانية. */
function techAll() { return !!techMe().all; }
function techOpen() { return !!techMe().open; }
/** مشروعاتي اللي بتفتح لي. open = false (phase29): متعيّن عضو عادي، ومش مشرف ترميم ولا مهندس تنفيذ (زي مدير مشروع تاني). التسجيل اللي مكلّف بيه فيه شغّال. */
function myProjs() { return (PROF && PROF.projects || []).filter(function (p) { return p.open !== false; }); }
/** تسجيل مستقل من غير «الإدارة الفنية»: l = مكلّف بتسجيل العمالة، s = مسؤول سيفتي في مشروع متعيّن عليه. */
function techRec() {
  var on = function (l) { return (PROF.projects || []).some(function (p) { return (l || []).indexOf(p.id) >= 0; }); };
  return PROF ? (on(PROF.labor_lead) ? 'l' : '') + (on(PROF.safety_lead) ? 's' : '') : '';
}
/** شاشة الاختيار (light.html) بتعرف من هنا تظهر أنهي زراير. الحساب اللي لسه ما اتفعّلش: مفيش علامة، علشان يشوف حالته. */
function techSave() { try { if (PROF && PROF.status === 'active') localStorage.setItem('hc_tech', JSON.stringify({ e: String(PROF.email).toLowerCase(), o: techOpen() ? 1 : 0, r: techRec() })); else localStorage.removeItem('hc_tech'); } catch (e) { } }
function adminDepts() { return PROF && PROF.status === 'active' ? PROF.departments.filter(function (d) { return d.role === 'admin'; }).map(function (d) { return d.id; }) : []; }
function canAccounts() { return isSuper() || adminDepts().length > 0; }
function memberOf(id) { return isSuper() || !!(PROF && PROF.departments.some(function (d) { return d.id === id; })); }

/** يحمّل بياناتي من Supabase. */
function loadProfile() {
  if (!SB.signedIn()) { PROF = null; return Promise.resolve(null); }
  NT.state = NT.state || '';
  return SB.rpc('my_profile').then(function (p) {
    if (!p) throw new Error('AUTH: الحساب ده مش موجود — سجّل دخول تاني');
    PROF = p; techSave(); return p;
  });
}

// ================= نافذة الدخول =================
function loginSheet(target, from, err, onlyFull) {
  ACC.target = target || ''; ACC.from = from || ''; ACC.onlyFull = !!onlyFull; ACC.err = err || '';
  ACC.mode = 'login';
  drawSheet();
}
function accMode(m) { ACC.mode = m; ACC.err = ''; drawSheet(); }
function drawSheet() {
  var keep = {}; // ما نمسحش اللي الموظف كتبه لما نعرض غلطة (ماعدا الباسورد)
  Array.prototype.forEach.call(document.querySelectorAll('#menu input[id]:not([type=password]):not([type=checkbox])'), function (i) { keep[i.id] = i.value; });
  var keepDeps = Array.prototype.map.call(document.querySelectorAll('.rg_dep:checked'), function (c) { return c.value; });
  if (keep.rg_email && !keep.lg_email) keep.lg_email = keep.rg_email;
  if (keep.fg_email && !keep.lg_email) keep.lg_email = keep.fg_email;
  if (keep.lg_email) { keep.rg_email = keep.rg_email || keep.lg_email; keep.fg_email = keep.fg_email || keep.lg_email; }
  ACC.keepDeps = keepDeps.length ? keepDeps : ACC.keepDeps;
  var m = $('menu'), h = '<div class="login-box"><button class="login-x" onclick="closeMenu()" aria-label="إغلاق">✕</button><img src="logo-dark.svg" alt="" class="login-logo">';
  var err = ACC.err ? '<div class="alert err">' + esc(ACC.err) + '</div>' : '';
  var mode = ACC.mode;
  if (mode === 'login') {
    h += '<h2>تسجيل الدخول</h2><div class="muted">' + (ACC.onlyFull ? 'الإدارة دي بتفتح بإيميل الشركة. ادخل بيه مرة واحدة ومش هيتطلب منك تاني.' : 'الدخول بإيميل الشركة فقط') + '</div>' + err +
      '<form onsubmit="accLogin();return false" class="login-form"><input id="lg_email" type="email" dir="ltr" autocomplete="username" placeholder="name@' + COMPANY_DOMAIN + '">' +
      '<input id="lg_pw" type="password" dir="ltr" autocomplete="current-password" placeholder="الباسورد">' +
      '<button class="btn block big" type="submit">دخول</button></form>' +
      '<div class="row login-links"><a href="#" onclick="accMode(\'register\');return false">حساب جديد</a><a href="#" onclick="accMode(\'forgot\');return false">نسيت الباسورد</a></div>';
  } else if (mode === 'register') {
    h += '<h2>حساب جديد</h2><div class="muted">الحساب بيشتغل بعد ما تأكّد إيميلك ومدير إدارتك يوافق.</div>' + err +
      '<form onsubmit="accRegister();return false" class="login-form"><input id="rg_name" placeholder="الاسم بالكامل" autocomplete="name">' +
      '<input id="rg_email" type="email" dir="ltr" autocomplete="username" placeholder="name@' + COMPANY_DOMAIN + '">' +
      '<input id="rg_pw" type="password" dir="ltr" autocomplete="new-password" placeholder="باسورد (8 حروف على الأقل)">' +
      '<input id="rg_pw2" type="password" dir="ltr" autocomplete="new-password" placeholder="اكتب الباسورد تاني">' +
      '<div class="muted" style="text-align:right;margin-top:4px">القسم أو الأقسام اللي إنت تابع ليها:</div><div id="rg_depts" class="dept-picks">بحمّل الأقسام…</div>' +
      '<button class="btn block big" type="submit">سجّل</button></form>' +
      '<div class="login-links"><a href="#" onclick="accMode(\'login\');return false">عندي حساب — دخول</a></div>';
  } else if (mode === 'sent') {
    h += '<h2>افتح إيميلك</h2><div class="alert ok">بعتنالك لينك تأكيد على <b dir="ltr">' + esc(ACC.sentTo) + '</b>. افتحه من الموبايل ده.</div>' +
      '<div class="muted">بعد التأكيد حسابك هيستنى موافقة مدير إدارتك، وهيوصلك إنه اتفعّل لما تدخل.<br>اللينك صالح 24 ساعة. لو ما وصلكش، بُص في الـ Spam.</div>' +
      '<div class="login-links"><a href="#" onclick="accResend();return false">ابعت اللينك تاني</a><a href="#" onclick="accMode(\'login\');return false">رجوع للدخول</a></div>';
  } else if (mode === 'forgot') {
    h += '<h2>نسيت الباسورد</h2><div class="muted">اكتب إيميل الشركة، وهيوصلك لينك تعمل بيه باسورد جديد.</div>' + err +
      '<form onsubmit="accForgot();return false" class="login-form"><input id="fg_email" type="email" dir="ltr" placeholder="name@' + COMPANY_DOMAIN + '">' +
      '<button class="btn block big" type="submit">ابعت اللينك</button></form>' +
      '<div class="login-links"><a href="#" onclick="accMode(\'login\');return false">رجوع للدخول</a></div>';
  } else if (mode === 'newpw') {
    h += '<h2>باسورد جديد</h2>' + err +
      '<form onsubmit="accNewPw();return false" class="login-form"><input id="np_pw" type="password" dir="ltr" autocomplete="new-password" placeholder="الباسورد الجديد (8 حروف على الأقل)">' +
      '<input id="np_pw2" type="password" dir="ltr" autocomplete="new-password" placeholder="اكتبه تاني">' +
      '<button class="btn block big" type="submit">حفظ</button></form>';
  }
  m.innerHTML = h + '</div>';
  Object.keys(keep).forEach(function (id) { var i = $(id); if (i) i.value = keep[id]; });
  m.classList.remove('hide');
  if (mode === 'register') accLoadDepts();
  var first = m.querySelector('input'); if (first && !/Mobi/.test(navigator.userAgent)) first.focus();
}
function accLoadDepts() {
  (ACC.depts ? Promise.resolve(ACC.depts) : SB.departments()).then(function (d) {
    ACC.depts = d; var el = $('rg_depts'); if (!el) return;
    var on = ACC.keepDeps || [];
    el.innerHTML = d.map(function (x) { var c = on.indexOf(x.id) >= 0; return '<label class="chip tog' + (c ? ' sel' : '') + '"><input type="checkbox" class="rg_dep hide" value="' + esc(x.id) + '"' + (c ? ' checked' : '') + ' onchange="this.parentNode.classList.toggle(\'sel\',this.checked)">' + esc(x.name) + '</label>'; }).join('');
  }).catch(function (e) { var el = $('rg_depts'); if (el) el.textContent = e.message; });
}
function accBusy(t) { busy(t); }
function accFail(e) { done(); ACC.err = (e && e.message || String(e)).replace(/^AUTH:\s*/, ''); drawSheet(); }
function validCompanyEmail(e) { return new RegExp('^[^@\\s]+@' + COMPANY_DOMAIN.replace(/\./g, '\\.') + '$', 'i').test(String(e || '').trim()); }

function accLogin() {
  var em = $('lg_email').value.trim(), pw = $('lg_pw').value;
  if (!validCompanyEmail(em)) { ACC.err = 'اكتب إيميل الشركة (@' + COMPANY_DOMAIN + ').'; return drawSheet(); }
  if (!pw) { ACC.err = 'اكتب الباسورد.'; return drawSheet(); }
  accBusy('بسجّل دخولك…');
  SB.signIn(em, pw).then(function () { Auth.clear(); return loadProfile(); }).then(function () { done(); afterLogin(); }).catch(accFail);
}
function afterLogin() {
  closeMenu(); A.me = null; STAFF.list = null; drawAcct();
  if (PROF && PROF.status !== 'active') { S.view = 'home'; return render(); }
  if (window.techShut && techShut()) return toLight(); // التطبيق الكامل بس
  toast('أهلًا ' + (PROF ? PROF.full_name : ''), 3000);
  render(); if (ACC.target) go(ACC.target, ACC.from);
}
function accRegister() {
  var name = $('rg_name').value.trim(), em = $('rg_email').value.trim(), pw = $('rg_pw').value, pw2 = $('rg_pw2').value;
  var deps = Array.prototype.map.call(document.querySelectorAll('.rg_dep:checked'), function (c) { return c.value; });
  var bad = !name ? 'اكتب اسمك.' : !validCompanyEmail(em) ? 'لازم إيميل الشركة (@' + COMPANY_DOMAIN + ').' : pw.length < 8 ? 'الباسورد لازم 8 حروف على الأقل.' :
    pw !== pw2 ? 'الباسوردين مش زي بعض.' : !deps.length ? 'اختار قسمك.' : '';
  if (bad) { ACC.err = bad; return drawSheet(); }
  accBusy('بعمل الحساب…');
  SB.signUp(name, em, pw, deps).then(function () { done(); ACC.sentTo = em.toLowerCase(); ACC.mode = MOCK ? 'login' : 'sent'; ACC.err = ''; if (MOCK) toast('التجريبي: الحساب اتعمل واتأكد — ادخل بيه', 4000); drawSheet(); }).catch(accFail);
}
function accResend() {
  accBusy('ببعت اللينك…');
  SB.resend(ACC.sentTo).then(function () { done(); toast('✔ اتبعت تاني', 3000); }).catch(accFail);
}
function accForgot() {
  var em = $('fg_email').value.trim();
  if (!validCompanyEmail(em)) { ACC.err = 'اكتب إيميل الشركة (@' + COMPANY_DOMAIN + ').'; return drawSheet(); }
  accBusy('ببعت اللينك…');
  SB.recover(em).then(function () { done(); ACC.mode = 'login'; ACC.err = ''; drawSheet(); toast('لو الإيميل متسجل، هيوصلك لينك تغيير الباسورد.', 5000); }).catch(accFail);
}
function accNewPw() {
  var pw = $('np_pw').value, pw2 = $('np_pw2').value;
  if (pw.length < 8) { ACC.err = 'الباسورد لازم 8 حروف على الأقل.'; return drawSheet(); }
  if (pw !== pw2) { ACC.err = 'الباسوردين مش زي بعض.'; return drawSheet(); }
  accBusy('بحفظ…');
  SB.setPassword(pw).then(loadProfile).then(function () { done(); toast('✔ اتغيّر الباسورد', 3000); afterLogin(); }).catch(accFail);
}

// ================= حالة الحساب (قيد المراجعة …) =================
function accStatusCard() {
  if (!PROF || PROF.status === 'active') return '';
  var msg = {
    pending: '⏳ <b>حسابك قيد المراجعة.</b><br>مدير إدارتك (' + PROF.departments.map(function (d) { return deptName(d.id); }).join('، ') + ') لازم يوافق عليه الأول. هتقدر تستخدم الآب أول ما يتفعّل.',
    unverified: '📧 لسه ما أكّدتش إيميلك. افتح لينك التأكيد اللي وصلك.',
    rejected: '⛔ طلب الحساب اترفض. لو ده غلط، كلّم الإدارة.',
    suspended: '⛔ حسابك مقفول. كلّم الموارد البشرية.'
  }[PROF.status] || '';
  return '<div class="card acc-status"><div>' + msg + '</div><div class="row" style="margin-top:10px"><button class="btn ghost small" onclick="accRecheck()">🔄 اتفعّل؟ تحقّق تاني</button></div></div>';
}
function accRecheck() { busy('بتحقّق…'); loadProfile().then(function () { done(); A.me = null; render(); if (PROF.status === 'active') toast('✔ حسابك اتفعّل', 3000); }).catch(fail); }

// ================= لوحة الحسابات والصلاحيات =================
function openAccounts() { S.view = 'accounts'; ACC.users = null; render(); }
function renderAccounts() {
  if (!canAccounts()) { $('app').innerHTML = '<div class="empty">الصفحة دي لمديرين الإدارات بس.</div>'; return; }
  if (!ACC.users) {
    $('app').innerHTML = ''; busy('بحمّل الحسابات…');
    return Promise.all([SB.rpc('admin_users'), pnlLoad()]).then(function (r) { ACC.users = r[0] || []; done(); if (S.view === 'accounts') renderAccounts(); }).catch(fail);
  }
  var all = ACC.users, mine = isSuper() ? null : adminDepts();
  var list = all.filter(function (u) { return !ACC.dept || u.departments.some(function (d) { return d.id === ACC.dept; }); });
  var pend = list.filter(function (u) { return u.status === 'pending'; });
  var rest = list.filter(function (u) { return u.status !== 'pending' && u.status !== 'unverified'; });
  var unv = list.filter(function (u) { return u.status === 'unverified'; });
  var deps = isSuper() ? SBMock.DEPTS.filter(function (d) { return !d.closed; }).map(function (d) { return d.id; }) : SBMock.DEPTS.filter(function (d) { return !d.closed; }).map(function (d) { return d.id; }).filter(function (id) { return deptBosses(id).some(function (b) { return mine.indexOf(b) >= 0; }); });
  var h = '<div class="tabs no-print">' + [['pending', 'طلبات التسجيل' + (pend.length ? ' (' + pend.length + ')' : '')], ['all', 'الحسابات']].map(function (t) {
    return '<button class="' + (ACC.tab === t[0] ? 'on' : '') + '" onclick="ACC.tab=\'' + t[0] + '\';accRR()">' + t[1] + '</button>';
  }).join('') + '</div>';
  if (deps.length > 1) {
    h += '<div class="row" style="margin-bottom:10px"><select class="grow" onchange="ACC.dept=this.value;accRR()"><option value="">كل الأقسام' + (isSuper() ? '' : ' بتاعتي') + '</option>' +
      deptOptions(function (d) { return deps.indexOf(d) >= 0; }, ACC.dept) + '</select>' +
      '<button class="btn ghost small" onclick="ACC.users=null;renderAccounts()">تحديث</button></div>';
  }
  if (ACC.tab === 'pending') {
    if (!pend.length) h += '<div class="empty">مفيش حسابات مستنية موافقة.</div>';
    pend.forEach(function (u) { h += accUserCard(u, true); });
    if (unv.length) h += '<h3 class="section-head">لسه ما أكّدوش إيميلهم (' + unv.length + ')</h3>' + unv.map(function (u) { return accUserCard(u); }).join('');
  } else {
    if (!rest.length) h += '<div class="empty">مفيش حسابات.</div>';
    rest.forEach(function (u) { h += accUserCard(u); });
  }
  $('app').innerHTML = h;
}
function accRR() { var y = window.scrollY; pnlKeep(renderAccounts); window.scrollTo(0, y); }
function accUserCard(u, pending) {
  var me = PROF && u.id === PROF.id, open = ACC.open[u.id];
  var h = '<div class="entry"><div class="row"><div class="grow"><b>' + esc(u.full_name) + '</b>' + (me ? ' <span class="muted">(إنت)</span>' : '') +
    '<div class="muted" dir="ltr" style="text-align:right">' + esc(u.email) + '</div></div>' +
    (u.is_super_admin ? '<span class="chip on">Super Admin</span>' : '') + '<span class="chip ' + STATUS_CHIP[u.status] + '">' + STATUS_AR[u.status] + '</span></div>' +
    '<div style="margin-top:4px">' + (u.job_title ? '<span class="chip on">' + esc(u.job_title) + '</span>' : '') + u.departments.map(function (d) { return '<span class="chip' + (d.role === 'admin' ? ' sel' : '') + '">' + deptName(d.id) + (d.role === 'admin' ? ' — <span>' + adminRole(d.id) + '</span>' : '') + '</span>'; }).join('') +
    (!u.attendance_required ? '<span class="chip">معفي من البصمة</span>' : '') + (pnlSec(u.id) ? pnlSec(u.id).projects.map(pnlProjChip).join('') : '') + '</div>' +
    '<div class="muted" style="font-size:12px">سجّل ' + String(u.created_at || '').slice(0, 10) + (u.approved_by ? ' · وافق عليه ' + esc(u.approved_by) : '') + '</div>';
  if (pending) {
    h += '<div class="row" style="margin-top:8px"><button class="btn grow" onclick="accDo(\'approve_user\',{target:\'' + u.id + '\',approve:true},\'✔ الحساب اتفعّل\')">✔ موافقة</button>' +
      '<button class="btn ghost grow" onclick="if(confirm(\'ترفض حساب ' + jsArg(u.full_name) + '؟\'))accDo(\'approve_user\',{target:\'' + u.id + '\',approve:false},\'اترفض\')">✕ رفض</button></div>';
    h += accDelBtn(u);
  } else if (u.status === 'unverified') h += accDelBtn(u);
  else {
    if (u.status === 'rejected') h += accDelBtn(u);
    h += '<div class="row" style="margin-top:8px">' +
      (u.status === 'active' && !me ? '<button class="btn ghost small" onclick="if(confirm(\'توقف حساب ' + jsArg(u.full_name) + '؟ مش هيقدر يدخل الآب.\'))accDo(\'set_user_active\',{target:\'' + u.id + '\',active:false},\'اتوقف\')">⏸ إيقاف</button>' : '') +
      (u.status === 'suspended' || u.status === 'rejected' ? '<button class="btn small" onclick="accDo(\'set_user_active\',{target:\'' + u.id + '\',active:true},\'✔ اتفعّل\')">▶ تفعيل</button>' : '') +
      (canPanel() ? '<button class="btn ghost small" onclick="ACC.open[\'' + u.id + '\']=!ACC.open[\'' + u.id + '\'];accRR()">' + (open ? 'قفل' : '⚙ الوظيفة والمشاريع') + '</button>' : '') + '</div>';

    if (open && canPanel()) h += pnlHtml(u.email) + (isSuper() ? accSuperBox(u) : '');
  }
  return h + '</div>';
}
/** مسح طلب تسجيل اتعمل بالغلط (delete_signup في phase10_delete_signup.sql): للـ Super Admin، ولحساب عمره ما اتفعّل بس. */
function accDelBtn(u) { return isSuper() && !u.is_super_admin ? '<button class="btn ghost block small" style="margin-top:8px;color:var(--err)" onclick="accDel(\'' + u.id + '\')">🗑 <span>مسح الطلب</span></button>' : ''; }
function accDel(id) {
  var u = pnlFind(ACC.users, 'id', id); if (!u) return;
  askBox({ icon: 'trash', title: 'مسح طلب التسجيل؟', text: u.full_name + ' (' + u.email + '). الطلب هيتمسح نهائي ومش هيرجع، وصاحبه يقدر يسجّل من جديد بنفس الإيميل.', warn: true, ok: 'مسح الطلب', cancel: 'إلغاء' })
    .then(function (yes) { if (yes) accDo('delete_signup', { target: id }, '✔ الطلب اتمسح'); });
}
function accSuperBox(u) {
  return '<div class="acc-box"><b>صلاحيات خاصة</b>' +
    '<label class="row"><input type="checkbox" style="width:auto"' + (u.attendance_required ? '' : ' checked') + ' onchange="accDo(\'set_attendance_required\',{target:\'' + u.id + '\',val:!this.checked},\'✔ اتحفظ\')"> معفي من البصمة</label>' + accBoardBox(u) + '</div>';
}
/** علامة «عضو مجلس إدارة»: المالك بس اللي بيحطها. بيشوف كل المشروعات في «الإدارة الفنية» من غير تعديل، وصلاحياته التانية زي ما هي. */
function accBoardBox(u) {
  if (u.is_super_admin || u.status !== 'active' || !techAll()) return '';
  if (!ACC.board) {
    ACC.board = {}; SB.rpc('board_list').then(function (l) { (l || []).forEach(function (x) { ACC.board[x] = 1; }); ACC.boardOk = true; if ($('empPnl')) pnlRR(); else if (S.view === 'accounts') accRR(); }).catch(function (e) { ACC.board = null; toast(e.message, 4000); });
  }
  return '<label class="row"><input type="checkbox" style="width:auto"' + (ACC.boardOk ? '' : ' disabled') + (ACC.board && ACC.board[u.id] ? ' checked' : '') + ' onchange="accBoard(\'' + u.id + '\',this)"> <span>عضو مجلس إدارة (يشوف كل المشروعات، من غير تعديل)</span></label>';
}
function accBoard(id, el) {
  var u = pnlFind(ACC.users, 'id', id) || {}, on = el.checked;
  askBox({ icon: 'shield', title: on ? 'يبقى عضو مجلس إدارة؟' : 'شيل عضوية مجلس الإدارة؟', text: (u.full_name || '') + (on ? '. هيشوف كل المشروعات وحضور المواقع وصور التوثيق، من غير ما يعدّل فيها.' : '. هيرجع يشوف على قد صلاحياته بس.'), ok: 'تأكيد', cancel: 'إلغاء' }).then(function (yes) {
    if (!yes) { el.checked = !on; return; }
    ACC.board = null; ACC.boardOk = false; accDo('set_board', { target: id, val: on }, '✔ اتحفظ');
  });
}
function accDo(fn, args, ok) {
  busy('بحفظ…');
  SB.rpc(fn, args).then(function () {
    return Promise.all([SB.rpc('admin_users'), loadProfile()]);
  }).then(function (r) { ACC.users = r[0] || []; STAFF.list = null; return Promise.all([SEC.people ? secLoad() : null, canPos() ? staffLoad() : null]); })
    .then(function () { done(); toast(ok, 2500); if ($('empPnl')) pnlRR(); else if (canAccounts()) accRR(); else render(); })
    .catch(function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); alert(e.message); if ($('empPnl')) return pnlRR(); ACC.users = null; renderAccounts(); });
}

// ================= الوظيفة والمشاريع: نفس الجزء في «الحسابات» وفي «ملفات الموظفين» =================
// الوظيفة (user_departments) والمشاريع (project_members) منفصلين على السيرفر: تغيير واحدة ما يلمسش التانية.
/** الوظيفة يحددها الـ Super Admin ومدير الموارد البشرية، والمشاريع: canProj في sector.js. */
function canPos() { return SB.signedIn() && canTitles(); }
function canPanel() { return canPos() || canProj(); }
/** حساب الموظف ووظايفه. مدير الموارد البشرية بياخدها من دليل الموظفين (كل الشركة)، لأن «الحسابات» بتجيبله إدارته بس. */
function pnlAcc(email) {
  if (isSuper() || !canPos()) return pnlFind(ACC.users, 'email', email);
  var u = staffOf(email); return u && u.id && u.roles ? Object.assign({}, u, { departments: u.roles }) : null;
}
function pnlLoad() {
  var jobs = [];
  if (canPos()) jobs.push(staffLoad());
  if (canProj()) {
    if (!SEC.people) jobs.push(secLoad());
    if (!S.projectsLoaded) jobs.push(api('listProjects').then(function (l) { S.projects = l; S.projectsLoaded = true; }, function (e) { if (/^AUTH:/.test(e.message)) throw e; }));
  }
  return Promise.all(jobs);
}
function pnlFind(l, k, v) { return (l || []).filter(function (x) { return String(x[k]).toLowerCase() === String(v).toLowerCase(); })[0]; }
function pnlSec(id) { return pnlFind(SEC.people, 'id', id); }
function pnlProjChip(p) { return '<span class="chip' + (p.role === 'manager' ? ' sel' : '') + '">🏗 <span class="nt">' + esc(p.name) + '</span>' + (p.role === 'manager' ? ' — <span>مدير المشروع</span>' : '') + '</span>'; }
// ترتيب الإدارات والأقسام في القوايم
var DEPT_TREE = [['engineering', ['eng_heritage', 'eng_arch', 'eng_tender']], ['projects', ['restoration', 'siteeng', 'techoffice']], ['finance', []], ['procurement', []], ['hr', []]];
function deptParent(id) { var g = DEPT_TREE.filter(function (x) { return x[1].indexOf(id) >= 0; })[0]; return g ? g[0] : ''; }
/** خيارات القايمة: كل إدارة وتحتها أقسامها. ok(id) = يظهر؟ */
function deptOptions(ok, cur) {
  return DEPT_TREE.map(function (g) {
    var l = [g[0]].concat(g[1]).filter(ok);
    // الإدارة نفسها متسجلة بالفعل: تفضل عنوان فوق أقسامها
    return (l.length && l[0] !== g[0] ? '<option disabled>' + esc(deptName(g[0])) + '</option>' : '') + l.map(function (id) { return '<option value="' + id + '"' + (cur === id ? ' selected' : '') + '>' + (id === g[0] ? '' : '\u00a0\u00a0\u00a0– ') + esc(deptName(id)) + '</option>'; }).join('');
  }).join('');
}
/** تاريخ التعيين والكود (جزء «ملفات الموظفين»). */
function pnlInfoHtml(st) {
  if (!st || st.emp_code === undefined || !hrP('file')) return '';
  var can = vR.hf(st.id, 2), off = can ? '' : ' disabled';
  return '<div class="emp-two"><div><label>تاريخ التعيين</label><input type="date" id="pi_d_' + st.id + '" aria-label="تاريخ التعيين" value="' + esc(st.hire_date || '') + '"' + off + '></div>' +
    '<div><label>كود الموظف</label><input id="pi_c_' + st.id + '" aria-label="كود الموظف" dir="ltr" maxlength="30" autocomplete="off" value="' + esc(st.emp_code || '') + '"' + off + '></div></div>' +
    (can ? '<button class="btn small block" style="margin-top:8px" onclick="pnlInfo(\'' + st.id + '\',\'' + jsArg(st.email) + '\')">حفظ التاريخ والكود</button>' : '');
}
/** كارت الموظف: بيانات الوظيفة، وبعدها المشروع. */
function pnlHtml(email) {
  var a = pnlAcc(email), s = pnlFind(SEC.people, 'email', email), u = a || s, st = canPos() ? staffOf(email) : null;
  var no = !canPos() ? 'الوظيفة يحددها الـ Super Admin ومدير الموارد البشرية.' : isSuper() ? '' : a && a.id === PROF.id ? 'ما ينفعش تغيّر وظيفتك إنت. كلّم الـ Super Admin.' : a && a.is_super_admin ? 'وظيفة الـ Super Admin يغيّرها Super Admin بس' : '';
  if (!u) return '<div class="acc-box muted">' + (SEC.err ? esc(SEC.err) : 'الشخص ده لسه مالوش حساب مفعّل بإيميل الشركة، أو مش تابع لك.') + '</div>';
  var opt = function (o, cur) { return '<option value="' + o[0] + '"' + (cur === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; };
  var h = '<div class="acc-box emp"><h3>بيانات الوظيفة</h3><label>المسمى الوظيفي</label>' + (canTitles() ? '<div>' + titleSelect(u.email, u.job_title) + '</div>' : '<div>' + (esc(u.job_title) || '—') + '</div>') + '<label>الإدارة التابع ليها</label>';
  h += u.departments.map(function (d) {
    var up = deptParent(d.id), boss = deptBosses(d.id).indexOf(d.id) >= 0;
    return '<div class="emp-row"><div class="grow"><b>' + esc(deptName(d.id)) + '</b>' + (up ? '<small>' + esc(deptName(up)) + '</small>' : '') + '</div>' +
      (a && !no ? '<select aria-label="صفته في الإدارة" onchange="pnlDept(\'' + jsArg(a.email) + '\',\'' + d.id + '\',this.value)">' + [['employee', 'موظف']].concat(boss ? [['admin', adminRole(d.id)]] : [], [['', 'شيله من الإدارة']]).map(function (o) { return opt(o, d.role); }).join('') + '</select>'
        : '<span class="chip' + (d.role === 'admin' ? ' sel' : '') + '">' + (d.role === 'admin' ? adminRole(d.id) : 'موظف') + '</span>') + '</div>';
  }).join('');
  if (a && !no) h += '<select aria-label="إضافة إدارة أو قسم" onchange="if(this.value)pnlDept(\'' + jsArg(a.email) + '\',this.value,\'employee\')"><option value="">' + (a.departments.length ? '+ إدارة أو قسم تاني' : 'اختار الإدارة أو القسم') + '</option>' +
    deptOptions(function (id) { return !a.departments.some(function (x) { return x.id === id; }); }) + '</select>';
  else h += (u.departments.length ? '' : '<div>—</div>') + '<div class="muted">' + no + '</div>';
  h += pnlInfoHtml(st);
  h += '</div><div class="acc-box emp"><h3>المشروع التابع ليه</h3>';
  var mine = (s || a).projects || [];
  if (!canProj() || s && !s.can_assign) return h + (mine.map(function (p) { return '<div class="emp-row"><b class="grow nt">' + esc(p.name) + '</b><span class="chip' + (p.role === 'manager' ? ' sel' : '') + '">' + (p.role === 'manager' ? 'مدير المشروع' : 'موظف في المشروع') + '</span></div>'; }).join('') || '<div>مش متعيّن على مشروع</div>') +
    '<div class="muted">المشاريع يحددها الـ Super Admin ورئيس القطاع ومدير إدارته.</div></div>';
  if (!s) return h + '<div class="alert warn">' + (a && a.status !== 'active' ? 'الحساب لازم يكون مفعّل الأول.' : 'علشان يتعيّن على مشروع، لازم يكون في قطاع المشروعات أو الإدارة الهندسية. ضيفه للإدارة من فوق الأول.') + '</div></div>';
  var left = (S.projects || []).filter(function (p) { return !projRole(s, p.id); });
  h += s.projects.map(function (p) {
    return '<div class="emp-row"><b class="grow nt">' + esc(p.name) + '</b><select data-srch="0" aria-label="دوره في المشروع" onchange="pnlProj(\'' + s.id + '\',\'' + jsArg(p.id) + '\',this.value)">' + [['manager', 'مدير المشروع']].concat(vAsgOpts(), [['', 'شيله من المشروع']]).map(function (o) { return opt(o, vAsgVal(p.role, s.id, p.id)); }).join('') + '</select></div>';
  }).join('') || '<div>مش متعيّن على مشروع</div>';
  if (left.length) h += '<div class="emp-add"><label>اسم المشروع</label><select class="nt" id="pp_' + s.id + '" aria-label="اسم المشروع"><option value="">' + I18N.tr(s.projects.length ? '+ مشروع تاني' : 'اختار المشروع') + '</option>' + left.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('') + '</select>' +
    '<label>دوره في المشروع</label><div class="row"><select data-srch="0" class="grow" id="pr_' + s.id + '" aria-label="دوره في المشروع">' + vAsgOpts().map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === 'member:' + vPRole('', s.id) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '<option value="manager">مدير المشروع</option></select><button class="btn small" onclick="pnlAdd(\'' + s.id + '\')">تعيين</button></div></div>';
  else if (!S.projectsLoaded) h += '<div class="muted">قايمة المشروعات ما اتحمّلتش. افتح الصفحة تاني.</div>';
  return h + '<div class="muted" style="margin-top:8px">مدير المشروع بيسجّل العمالة ويوافق على إجازات فريقه في المشروع ده بس. بيشوف التوثيق من غير ما يعدّل فيه.</div></div>';
}
/** تاريخ التعيين وكود الموظف (set_employee_info في phase7_employee_info.sql). */
function pnlInfo(id, email) {
  var d = $('pi_d_' + id), c = $('pi_c_' + id), code = c.value.replace(/[\u0660-\u0669]/g, function (x) { return x.charCodeAt(0) - 0x660; }).replace(/\s+/g, ' ').trim();
  busy('بحفظ…');
  SB.rpc('set_employee_info', { p_email: email, p_hire_date: d.value || null, p_code: code }).then(function () {
    done(); toast('✔ اتحفظ', 2500);
    var u = staffOf(email); if (u) { u.hire_date = d.value || null; u.emp_code = code; }
    c.value = c.defaultValue = code; d.defaultValue = d.value;
  }).catch(function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); alert(e.message); });
}
/** إعادة الرسم ما تمسحش تاريخ أو كود مكتوب ولسه ما اتحفظش. */
function pnlKeep(draw) {
  var v = {}; Array.prototype.forEach.call(document.querySelectorAll('input[id^="pi_"]'), function (i) { if (i.value !== i.defaultValue) v[i.id] = i.value; });
  draw(); Object.keys(v).forEach(function (id) { if ($(id)) $(id).value = v[id]; });
}
/** نعيد رسم الجزء ده بس: ممكن يكون فيه بيانات لسه ما اتحفظتش في كارت الموظف. */
function pnlRR() {
  if (S.view === 'accounts') return accRR();
  if (!$('empPnl') || !A.edit) return;
  var draw = function () { if ($('empPnl') && A.edit) pnlKeep(function () { $('empPnl').innerHTML = pnlHtml(A.edit.v.email); }); };
  draw(); STAFF.list = null; staffLoad().then(function () { if ($('empList')) { attEmpList(); draw(); } });
}function pnlDept(email, dept, role) {
  var a = pnlAcc(email), s = pnlFind(SEC.people, 'email', email), ps = (s || a).projects || [];
  var stays = a.is_super_admin || a.departments.some(function (d) { return d.id !== dept && onProjects(d.id); });
  if (!role && onProjects(dept) && !stays && ps.length && !confirm('لو شلته من القسم ده مش هيبقى تابع لأي إدارة بتشتغل على المشاريع، وتعيينه هيقف على: ' + ps.map(function (p) { return p.name; }).join('، ') + '.\nتكمّل؟')) return pnlRR();
  accDo('set_membership', { target: a.id, dept: dept, new_role: role || null }, '✔ اتحفظ');
}
function pnlAdd(uid) { var p = $('pp_' + uid).value; if (!p) return toast('اختار المشروع الأول.', 2500); pnlProj(uid, p, $('pr_' + uid).value); }
function pnlProj(uid, pid, role) { projAssign(pid, uid, role || null, pnlRR); }
