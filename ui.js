/**
 * شكل التطبيق: القايمة (جانبية ثابتة على الكمبيوتر)، والشريط اللي تحت، وكارت الحضور بالساعة، والوضع الليلي، ونافذة «حسابي».
 * عرض بس: الصلاحيات كلها في sector.js والسيرفر.
 */
// ---------- الوضع الليلي ----------
function isNight() { return document.documentElement.classList.contains('night'); }
function nightIcon() { return ic(isNight() ? 'sun' : 'moon'); }
function toggleNight() {
  var on = document.documentElement.classList.toggle('night');
  try { localStorage.setItem('hc_night', on ? '1' : ''); } catch (e) { }
  Array.prototype.forEach.call(document.querySelectorAll('.night-ic'), function (b) { b.innerHTML = nightIcon(); });
  Array.prototype.forEach.call(document.querySelectorAll('.night-tx'), function (b) { b.textContent = isNight() ? 'الوضع النهاري' : 'الوضع الليلي'; });
}

// ---------- القايمة ----------
function menuHtml() {
  var it = function (view, ico, label, sub) {
    var on = navView() === view;
    return '<button class="menu-it' + (on ? ' on' : '') + (sub ? ' sub' : '') + '"' + (on ? ' aria-current="page"' : '') + ' onclick="go(\'' + view + '\')"><span>' + ico + '</span>' + label + (deptLocked(view) ? '<span class="lock">🔒</span>' : '') + '</button>';
  };
  return '<div class="menu-brand"><img src="logo.svg" alt=""><span>المرمم المصري</span></div>' + it('home', '🏠', 'الرئيسية') + it('att', '🕘', 'الحضور والانصراف') + it('leaves', '🌴', 'الإجازات') +
    '<div class="menu-h">الإدارات</div>' +
    it('docs', DEPT_IC.docs, DEPT_AR.engineering) + it('projects', DEPT_IC.projects, DEPT_AR.projects) +
    (signedIn() && canDept('projects') ? it('teams', '📋', 'المشروعات', 'sector') + SECTIONS.map(function (s) { return it(s.view, s.ic, deptName(s.id), 'sector'); }).join('') + (canLabor() ? it('labor', '👷', 'العمالة اليومية', 'sector') : '') + (canCases() ? it('safety', '🦺', 'المخالفات والجزاءات', 'sector') : '') : '') +
    (canProj() && !canDept('hr') ? it('assign', '👥', 'التعيين على المشروعات', 'sector') : '') +
    it('hr', DEPT_IC.hr, DEPT_AR.hr) + (canDept('hr') ? Object.keys(HR_VIEWS).filter(function (v) { return !HR_VIEWS[v].sub && hrView(v); }).map(function (v) { return it(v, HR_VIEWS[v].ic, HR_VIEWS[v].title, 'hr'); }).join('') : '') + (canProj() && canDept('hr') ? it('assign', '👥', 'التعيين على المشروعات', 'hr') : '') +
    it('finance', DEPT_IC.finance, DEPT_AR.finance) + it('procurement', DEPT_IC.procurement, DEPT_AR.procurement) +
    (canNotif() ? '<div class="menu-h">حسابي</div>' + it('posts', '📢', 'منشورات الشركة') + it('notif', '🔔', 'الإشعارات' + (PROF.unread ? ' <b class="chip on">' + PROF.unread + '</b>' : '')) : '') +
    (canAccounts() ? '<div class="menu-h">الإدارة</div>' + it('accounts', '🔑', 'الحسابات والصلاحيات') : '') +
    '<div class="menu-foot"><button class="menu-it" onclick="toggleNight()"><span class="night-ic">' + nightIcon() + '</span><b class="night-tx" style="font-weight:inherit">' + (isNight() ? 'الوضع النهاري' : 'الوضع الليلي') + '</b></button></div>';
}
function toggleMenu() {
  var m = $('menu');
  if (!m.classList.contains('hide')) return closeMenu();
  m.innerHTML = '<div class="menu-box">' + menuHtml() + '</div>';
  m.classList.remove('hide');
}
/** القايمة الثابتة والشريط اللي تحت بيترسموا مع كل شاشة. */
function drawNav() {
  document.body.setAttribute('data-view', S.view);
  document.body.classList.toggle('gate', !signedIn());
  document.body.classList.toggle('rec', techShut()); if (techShut()) return; // تسجيل مستقل من غير «الإدارة الفنية»: مفيش قوايم
  var side = $('side'), y = side.scrollTop;
  side.innerHTML = menuHtml(); side.scrollTop = y;
  var dep = S.view !== 'home' && (deptOf(S.view) || S.view === 'list' || S.view === 'new' || S.view === 'project' || S.view === 'assign' || S.view === 'labor' || S.view === 'safety');
  $('bar').innerHTML = [['home', 'home', 'الرئيسية', "go('home')", S.view === 'home'], ['depts', 'grid', 'الإدارات', 'goDepts()', !!dep], ['notif', 'bell', 'الإشعارات', "go('notif')", S.view === 'notif'], ['me', 'user', 'حسابي', 'openMe()', false]].map(function (x) {
    return '<button class="' + (x[4] ? 'on' : '') + '" onclick="' + x[3] + '"><span class="pill' + (x[0] === 'notif' && canNotif() && PROF.unread > 0 ? ' dot' : '') + '">' + ic(x[1]) + '</span><span>' + x[2] + '</span></button>';
  }).join('');
}
function goDepts() { if (S.view !== 'home') go('home'); setTimeout(function () { var el = $('depts'); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - document.querySelector('header').offsetHeight - 12, behavior: 'smooth' }); }, 30); }
/** نافذة «حسابي»: بياناتي، والوضع الليلي، واللغة، والخروج. */
function openMe() {
  if (!signedIn()) return loginSheet();
  var name = PROF ? PROF.full_name : A.me ? A.me.name || A.me.email : '', mail = PROF ? PROF.email : A.me ? A.me.email : '';
  $('menu').innerHTML = '<div class="login-box"><button class="login-x" onclick="closeMenu()" aria-label="إغلاق">✕</button><div class="dept-ic" style="margin:0 auto 8px;width:60px;height:60px;font-size:24px">' + ic('user') + '</div>' +
    '<h2 class="nt">' + esc(name) + '</h2>' + (PROF && PROF.job_title ? '<div><span class="chip sel">' + esc(PROF.job_title) + '</span></div>' : '') + '<div class="muted nt" dir="ltr">' + esc(mail) + '</div>' +
    (PROF ? '<div style="margin-top:6px">' + PROF.departments.map(function (d) { return '<span class="chip">' + deptName(d.id) + '</span>'; }).join('') + '</div>' : '') +
    '<button class="btn secondary block" style="margin-top:14px" onclick="toggleNight()"><span class="night-ic">' + nightIcon() + '</span><span class="night-tx">' + (isNight() ? 'الوضع النهاري' : 'الوضع الليلي') + '</span></button>' +
    '<button class="btn secondary block nt" style="margin-top:8px" onclick="I18N.toggle()">' + (I18N.lang === 'en' ? 'عربي' : 'English') + '</button>' +
    '<button class="btn ghost block" style="margin-top:8px" onclick="closeMenu();signOut()">' + ic('logout') + '<span>تسجيل خروج</span></button></div>';
  $('menu').classList.remove('hide');
}

// ---------- الرئيسية ----------
var DEPT_SUB = { docs: 'التصميم والتوثيق الفني', projects: 'المتابعة والتنفيذ', hr: 'شؤون الموظفين', finance: 'المصروفات والمستحقات', procurement: 'قريبًا' };
function helloHtml() {
  var name = signedIn() && PROF ? String(PROF.full_name || '').trim().split(/\s+/)[0] : '';
  return '<div class="hello"><div><h2><span>أهلًا</span>' + (name ? ' <span class="nt">' + esc(name) + '</span>' : '') + '</h2><div class="muted">' + new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '</div></div>' +
    '<button class="round night-ic" onclick="toggleNight()" title="الوضع الليلي" aria-label="الوضع الليلي">' + nightIcon() + '</button></div>';
}
function clockText() { var d = new Date(), h = d.getHours() % 12 || 12; return h + ':' + pad(d.getMinutes(), 2) + (d.getHours() < 12 ? (I18N.lang === 'en' ? ' AM' : ' ص') : (I18N.lang === 'en' ? ' PM' : ' م')); }
setInterval(function () { var c = document.getElementById('homeClock'); if (c) { var t = clockText(); if (c.textContent !== t) c.textContent = t; } }, 1000);
/** كارت الحضور. الحالة بتظهر لما سيرفر الحضور يرد. */
function attFeature() {
  var me = signedIn() && A.me, st = '';
  if (me && me.employee && !me.exempt) { var l = (me.today || [])[(me.today || []).length - 1]; st = !l ? 'لسه ما سجّلتش' : l.type === 'in' ? 'حاضر' : 'انصرفت'; }
  return '<button class="feature" onclick="go(\'att\')"><span class="feature-top"><b>' + ic('clock') + '<span>الحضور والانصراف</span></b>' + (st ? '<span class="feature-st">' + st + '</span>' : '') + '</span>' +
    '<span><span class="feature-clock nt" id="homeClock" style="display:block">' + clockText() + '</span><span class="feature-cap" style="display:block">سجّل حضورك وانصرافك من موقعك</span></span>' +
    '<span class="feature-go"><span>فتح الحضور</span><span>←</span></span></button>';
}
function homeTile(view, ico, title, sub, badge, dept) {
  var lock = deptLocked(view), end = (badge ? '<span class="chip stage-during">' + badge + '</span>' : '') + (dept ? '<span class="muted">' + (lock ? '🔒' : '←') + '</span>' : '');
  return '<button class="tile" onclick="go(\'' + view + '\')">' + (dept ? '<span class="tile-top"><span class="dept-ic">' + ico + '</span><span>' + end + '</span></span>' : '<span class="dept-ic">' + ico + '</span>') +
    '<span class="txt"><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + (dept ? '' : end) + '</span></button>';
}
// صور الكارت: [الملف، الجزء اللي يبان]. بتقلب كل 6 ثواني، والصورة بتتحمّل لما ييجي دورها بس (ومن غير نت الحالية بتفضل).
var HERO = [['hero1.jpg', '50% 45%'], ['hero2.jpg', '50% 50%'], ['hero3.jpg', '50% 60%'], ['hero4.jpg', '50% 45%'], ['hero5.jpg', '50% 60%'], ['hero6.jpg', '50% 40%']], heroAt = 0, heroTry = 0;
function heroNext() {
  var card = document.querySelector('.company'), old = card && card.querySelector('img.bg:last-of-type');
  if (!old || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var r = card.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
  var n = heroTry = (heroTry + 1) % HERO.length, im = new Image();
  im.className = 'bg'; im.alt = ''; im.style.objectPosition = HERO[n][1]; im.style.opacity = 0;
  im.onload = function () {
    if (!card.isConnected) return;
    card.insertBefore(im, card.querySelector('.company-in')); im.getBoundingClientRect(); im.style.opacity = 1; heroAt = n;
    setTimeout(function () { old.remove(); }, 1300);
  };
  im.src = HERO[n][0];
}
setInterval(heroNext, 6000);
function companyHtml() {
  return '<div class="company"><img class="bg" src="' + HERO[heroAt][0] + '" style="object-position:' + HERO[heroAt][1] + '" alt=""><div class="company-in"><img src="logo.svg" alt="Egyrestorer">' +
    '<div class="tag">المرمم المصري — الشركة الرائدة في ترميم التراث والتشكيل المعماري في مصر</div>' +
    '<h2>خبراء ترميم وصيانة التراث المعماري والحفاظ على المباني الأثرية</h2>' +
    '<a class="btn small" href="' + SITE_URL + '" target="_blank" rel="noopener">زيارة الموقع ↗</a></div></div>';
}
/** قبل الدخول: اللوجو على زخرفة هندسية، والدخول من الشريط اللي فوق. */
function renderGate() {
  $('app').innerHTML = '<section class="gate-in"><img src="logo.svg" alt="Egyrestorer"><p>الشركة الرائدة في ترميم التراث والتشكيل المعماري في مصر</p></section>';
}
/** سؤال بتصميم التطبيق. بيرجّع Promise: true لو وافق. o = {icon, title, text, ok, cancel, warn} */
function askBox(o) {
  return new Promise(function (res) {
    var b = $('ask'), was = document.activeElement;
    function end(v) { b.classList.add('hide'); b.innerHTML = ''; b.onclick = b.onkeydown = null; if (was && was.isConnected) was.focus(); res(v); }
    b.innerHTML = '<div class="login-box" role="alertdialog" aria-modal="true" aria-labelledby="askT" aria-describedby="askP"><div class="dept-ic ask-ic">' + ic(o.icon) + '</div><h2 id="askT">' + esc(o.title) + '</h2><div id="askP" class="' + (o.warn ? 'alert warn' : 'muted') + '" style="white-space:pre-line">' + esc(o.text) + '</div>' +
      '<div class="ask-acts"><button class="btn" data-a="1">' + esc(o.ok) + '</button><button class="btn secondary" data-a="0">' + esc(o.cancel) + '</button></div></div>';
    b.classList.remove('hide');
    b.onclick = function (e) { var t = e.target.closest('[data-a]'); if (t) end(t.getAttribute('data-a') === '1'); else if (e.target === b) end(false); };
    b.onkeydown = function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); return end(false); }
      if (e.key === 'Tab') { e.preventDefault(); var l = b.querySelectorAll('button'); (document.activeElement === l[0] ? l[1] : l[0]).focus(); }
    };
    b.querySelector('[data-a="0"]').focus();
  });
}
function renderHome() {
  if (!signedIn()) return renderGate();
  var acc = canAccounts(), h = helloHtml() + accStatusCard() + postsHomeHtml() + caseTaskHtml() + laborTaskHtml() + notifHomeCard();
  h += '<div class="home-cols"><div>' + attFeature() + '<div class="tiles' + (acc ? '' : ' one') + '">' +
    homeTile('leaves', '🌴', 'الإجازات', 'الطلبات والأرصدة', A.me && A.me.pendingLeaves ? A.me.pendingLeaves + ' طلب إجازة' : '') +
    (acc ? homeTile('accounts', '🔑', 'الحسابات', 'المستخدمون والأدوار', PROF.pending_count ? PROF.pending_count + ' طلب' : '') : '') + '</div></div>' +
    '<div id="depts"><div class="section-head">الإدارات</div><div class="tiles depts">' +
    homeTile('docs', DEPT_IC.docs, DEPT_AR.engineering, DEPT_SUB.docs, '', true) + homeTile('projects', DEPT_IC.projects, DEPT_AR.projects, DEPT_SUB.projects, '', true) +
    homeTile('hr', DEPT_IC.hr, DEPT_AR.hr, DEPT_SUB.hr, '', true) + homeTile('finance', DEPT_IC.finance, DEPT_AR.finance, DEPT_SUB.finance, '', true) + homeTile('procurement', DEPT_IC.procurement, DEPT_AR.procurement, DEPT_SUB.procurement, '', true) + '</div></div></div>' + companyHtml();

  $('app').innerHTML = h;
  if (signedIn() && !A.me && (Auth.token() || MOCK && !SB.signedIn() || PROF && PROF.status === 'active')) attOnce('me').then(function (me) { A.me = me; if (S.view === 'home') { var y = window.scrollY; renderHome(); window.scrollTo(0, y); } }).catch(function () { });
}

// الكيبورد مفتوح: نخفي الشريط اللي تحت علشان ما يغطيش على الكتابة
document.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea')) document.body.classList.add('typing'); });
document.addEventListener('focusout', function () { setTimeout(function () { var a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA)$/.test(a.tagName)) document.body.classList.remove('typing'); }, 50); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !PX && !$('menu').classList.contains('hide')) closeMenu(); });
