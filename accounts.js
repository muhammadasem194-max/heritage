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
function adminRole(id) { return id === 'projects' ? 'مدير القطاع' : id === 'engineering' ? 'مدير الإدارة الهندسية' : 'مدير الإدارة'; }
function isSuper() { return !!(PROF && PROF.status === 'active' && PROF.is_super_admin); }
function adminDepts() { return PROF && PROF.status === 'active' ? PROF.departments.filter(function (d) { return d.role === 'admin'; }).map(function (d) { return d.id; }) : []; }
function canAccounts() { return isSuper() || adminDepts().length > 0; }
function memberOf(id) { return isSuper() || !!(PROF && PROF.departments.some(function (d) { return d.id === id; })); }

/** يحمّل بياناتي من Supabase. */
function loadProfile() {
  if (!SB.signedIn()) { PROF = null; return Promise.resolve(null); }
  NT.state = NT.state || '';
  return SB.rpc('my_profile').then(function (p) {
    if (!p) throw new Error('AUTH: الحساب ده مش موجود — سجّل دخول تاني');
    PROF = p; return p;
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
  var mode = SB.enabled() ? ACC.mode : 'google';
  if (mode === 'login') {
    h += '<h2>تسجيل الدخول</h2><div class="muted">' + (ACC.onlyFull ? 'الإدارة دي بتفتح بإيميل الشركة. ادخل بيه مرة واحدة ومش هيتطلب منك تاني.' : 'ادخل بإيميل الشركة (@' + COMPANY_DOMAIN + ').') + '</div>' + err +
      '<form onsubmit="accLogin();return false" class="login-form"><input id="lg_email" type="email" dir="ltr" autocomplete="username" placeholder="name@' + COMPANY_DOMAIN + '">' +
      '<input id="lg_pw" type="password" dir="ltr" autocomplete="current-password" placeholder="الباسورد">' +
      '<button class="btn block big" type="submit">دخول</button></form>' +
      '<div class="row login-links"><a href="#" onclick="accMode(\'register\');return false">حساب جديد</a><a href="#" onclick="accMode(\'forgot\');return false">نسيت الباسورد</a></div>' +
      '<div class="login-sep"><span>مش معاك إيميل شركة لسه؟</span></div>' +
      '<div class="row"><button class="btn ghost small grow" onclick="loginGo(\'staff\')">🕘 دخول الموظفين بجوجل</button><button class="btn ghost small grow" onclick="loginGo(\'full\')">🏛 دخول الإدارة بجوجل</button></div>';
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
  } else { // google
    h += '<h2>تسجيل الدخول</h2><div class="muted">' + (ACC.onlyFull
      ? (SB.signedIn() ? 'المشروعات لموظفين القطاع والإدارة الهندسية بس. لو إنت منهم، اطلب من الإدارة تضيفك للقسم من «الحسابات والصلاحيات». أو ادخل بحساب جوجل الإدارة:' : 'المشروعات محتاجة «تسجيل دخول الإدارة» بحساب جوجل (Google Drive)، أو ادخل بإيميل الشركة لو إنت من موظفين القطاع أو الإدارة الهندسية.')
      : 'سجّل دخول بحساب جوجل بتاعك علشان تكمّل.') + '</div>' + err +
      (ACC.onlyFull ? '' : '<button class="btn block big" style="margin-top:14px" onclick="loginGo(\'staff\')">🕘 تسجيل دخول الموظفين</button>') +
      '<button class="btn ' + (ACC.onlyFull ? '' : 'secondary ') + 'block" style="margin-top:' + (ACC.onlyFull ? '14px' : '0') + '" onclick="loginGo(\'full\')">🏛 تسجيل دخول الإدارة</button>' +
      (SB.enabled() && !ACC.onlyFull ? '<div class="login-links"><a href="#" onclick="accMode(\'login\');return false">الدخول بإيميل الشركة</a></div>' : '');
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
  toast('أهلًا ' + (PROF ? PROF.full_name : ''), 3000);
  if (ACC.target) go(ACC.target, ACC.from); else render();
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
    suspended: '⛔ حسابك موقوف. كلّم الإدارة.'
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
    return SB.rpc('admin_users').then(function (u) { ACC.users = u || []; done(); renderAccounts(); }).catch(fail);
  }
  var all = ACC.users, mine = isSuper() ? null : adminDepts();
  var list = all.filter(function (u) { return !ACC.dept || u.departments.some(function (d) { return d.id === ACC.dept; }); });
  var pend = list.filter(function (u) { return u.status === 'pending'; });
  var rest = list.filter(function (u) { return u.status !== 'pending' && u.status !== 'unverified'; });
  var unv = list.filter(function (u) { return u.status === 'unverified'; });
  var deps = isSuper() ? SBMock.DEPTS.map(function (d) { return d.id; }) : SBMock.DEPTS.map(function (d) { return d.id; }).filter(function (id) { return deptBosses(id).some(function (b) { return mine.indexOf(b) >= 0; }); });
  var h = '<div class="tabs no-print">' + [['pending', 'طلبات التسجيل' + (pend.length ? ' (' + pend.length + ')' : '')], ['all', 'الحسابات']].map(function (t) {
    return '<button class="' + (ACC.tab === t[0] ? 'on' : '') + '" onclick="ACC.tab=\'' + t[0] + '\';accRR()">' + t[1] + '</button>';
  }).join('') + '</div>';
  if (deps.length > 1) {
    h += '<div class="row" style="margin-bottom:10px"><select class="grow" onchange="ACC.dept=this.value;accRR()"><option value="">كل الأقسام' + (isSuper() ? '' : ' بتاعتي') + '</option>' +
      deps.map(function (d) { return '<option value="' + d + '"' + (ACC.dept === d ? ' selected' : '') + '>' + deptName(d) + '</option>'; }).join('') + '</select>' +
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
function accRR() { var y = window.scrollY; renderAccounts(); window.scrollTo(0, y); }
function accUserCard(u, pending) {
  var me = PROF && u.id === PROF.id, open = ACC.open[u.id];
  var h = '<div class="entry"><div class="row"><div class="grow"><b>' + esc(u.full_name) + '</b>' + (me ? ' <span class="muted">(إنت)</span>' : '') +
    '<div class="muted" dir="ltr" style="text-align:right">' + esc(u.email) + '</div></div>' +
    (u.is_super_admin ? '<span class="chip on">Super Admin</span>' : '') + '<span class="chip ' + STATUS_CHIP[u.status] + '">' + STATUS_AR[u.status] + '</span></div>' +
    '<div style="margin-top:4px">' + (u.job_title ? '<span class="chip on">' + esc(u.job_title) + '</span>' : '') + u.departments.map(function (d) { return '<span class="chip' + (d.role === 'admin' ? ' sel' : '') + '">' + deptName(d.id) + (d.role === 'admin' ? ' — <span>' + adminRole(d.id) + '</span>' : '') + '</span>'; }).join('') +
    (!u.attendance_required ? '<span class="chip">معفي من البصمة</span>' : '') + '</div>' +
    '<div class="muted" style="font-size:12px">سجّل ' + String(u.created_at || '').slice(0, 10) + (u.approved_by ? ' · وافق عليه ' + esc(u.approved_by) : '') + '</div>';
  if (pending) {
    h += '<div class="row" style="margin-top:8px"><button class="btn grow" onclick="accDo(\'approve_user\',{target:\'' + u.id + '\',approve:true},\'✔ الحساب اتفعّل\')">✔ موافقة</button>' +
      '<button class="btn ghost grow" onclick="if(confirm(\'ترفض حساب ' + esc(u.full_name).replace(/'/g, '') + '؟\'))accDo(\'approve_user\',{target:\'' + u.id + '\',approve:false},\'اترفض\')">✕ رفض</button></div>';
  } else if (u.status !== 'unverified') {
    h += '<div class="row" style="margin-top:8px">' +
      (u.status === 'active' && !me ? '<button class="btn ghost small" onclick="if(confirm(\'توقف حساب ' + esc(u.full_name).replace(/'/g, '') + '؟ مش هيقدر يدخل الآب.\'))accDo(\'set_user_active\',{target:\'' + u.id + '\',active:false},\'اتوقف\')">⏸ إيقاف</button>' : '') +
      (u.status === 'suspended' || u.status === 'rejected' ? '<button class="btn small" onclick="accDo(\'set_user_active\',{target:\'' + u.id + '\',active:true},\'✔ اتفعّل\')">▶ تفعيل</button>' : '') +
      (isSuper() ? '<button class="btn ghost small" onclick="ACC.open[\'' + u.id + '\']=!ACC.open[\'' + u.id + '\'];accRR()">' + (open ? 'قفل' : '⚙ الأقسام والصلاحيات') + '</button>' : '') + '</div>';
    if (canTitles()) h += '<label>المسمى الوظيفي</label><div>' + titleSelect(u.email, u.job_title) + '</div>';
    if (open && isSuper()) h += accSuperBox(u, me);
  }
  return h + '</div>';
}
function accSuperBox(u, me) {
  var role = {}; u.departments.forEach(function (d) { role[d.id] = d.role; });
  return '<div class="acc-box"><table>' + SBMock.DEPTS.map(function (d) {
    return '<tr><td>' + d.name + '</td><td><select onchange="accDo(\'set_membership\',{target:\'' + u.id + '\',dept:\'' + d.id + '\',new_role:this.value||null},\'✔ اتحفظ\')">' +
      [['', '—'], ['employee', 'موظف']].concat(deptBosses(d.id).indexOf(d.id) < 0 ? [] : [['admin', adminRole(d.id)]]).map(function (o) { return '<option value="' + o[0] + '"' + ((role[d.id] || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></td></tr>';
  }).join('') + '</table><div class="muted">المكتب الفني بيتبع مدير الإدارة الهندسية ومدير المشروع، فمالوش مدير قسم لوحده. مدير المشروع بيتحدد من «التعيين على المشروعات».</div>' +
    '<label class="row"><input type="checkbox" style="width:auto"' + (u.attendance_required ? '' : ' checked') + ' onchange="accDo(\'set_attendance_required\',{target:\'' + u.id + '\',val:!this.checked},\'✔ اتحفظ\')"> معفي من البصمة</label>' +
    '<label class="row"><input type="checkbox" style="width:auto"' + (u.is_super_admin ? ' checked' : '') + (me ? ' disabled' : '') + ' onchange="if(!this.checked||confirm(\'تدّي ' + esc(u.full_name).replace(/'/g, '') + ' صلاحية Super Admin؟ هيقدر يتحكم في كل حاجة.\'))accDo(\'set_super_admin\',{target:\'' + u.id + '\',val:this.checked},\'✔ اتحفظ\');else this.checked=false"> Super Admin (كل الصلاحيات)</label></div>';
}
function accDo(fn, args, ok) {
  busy('بحفظ…');
  SB.rpc(fn, args).then(function () {
    return Promise.all([SB.rpc('admin_users'), loadProfile()]);
  }).then(function (r) { ACC.users = r[0] || []; done(); toast(ok, 2500); if (canAccounts()) accRR(); else render(); })
    .catch(function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); alert(e.message); ACC.users = null; renderAccounts(); });
}
