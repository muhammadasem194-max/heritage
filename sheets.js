/**
 * شغل مدير الموارد البشرية: الشيت الشهري على ورقة الشركة (PDF و Excel)، وفلاتر الموظفين والعمال، وتقارير الشركة والمواقع.
 * حساب الشيت نفسه في attend-core.js (attSheet).
 */
var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
/** بيانات التواصل في آخر ورقة الشركة. الفاضي ما بيظهرش. */
var LETTERHEAD = { address: '', phone: '', email: '', web: 'www.egyrestorer.com' };

// ================= التبويبات اللي فوق الشاشات =================
/** الشاشة دي تبع أنهي خانة في القايمة؟ */
function navView() { return S.view === 'prep' ? 'teams' : S.view === 'hrsheet' || S.view === 'hrpay' || S.view === 'hrfix' || S.view === 'labor' && S.from === 'hr' ? 'hrday' : S.view === 'workers' || S.view === 'hrdev' ? 'hremps' : S.view; }
function hrTabRow(l) { return '<div class="tabs no-print">' + l.map(function (t) { return '<button class="' + (t[2] ? 'on' : '') + '" onclick="go(\'' + t[0] + '\')">' + t[1] + '</button>'; }).join('') + '</div>'; }
/** كشفات الحضور: الموظفين (اليوم والشيت الشهري) والعمال. وملفات الموظفين والعمال. */
function hrTabs() {
  var v = S.view, h = '';
  if (navView() === 'hrday') {
    if (hrP('att') && canLabor()) h += hrTabRow([['hrday', 'الموظفين', v !== 'labor'], ['labor', 'العمال', v === 'labor']]);
    if (v !== 'labor') h += hrTabRow([['hrday', 'حضور اليوم'], ['hrsheet', 'الشيت الشهري'], ['hrfix', 'تصحيح الانصراف'], ['hrpay', 'المرتبات']].filter(function (t) { return hrView(t[0]); }).map(function (t) { return [t[0], t[1], v === t[0]]; }));
  } else if (navView() === 'hremps') {
    var dn = attDevPend();
    h += hrTabRow([['hremps', 'الموظفين'], ['workers', 'العمال'], ['hrdev', 'طلبات تغيير الموبايل' + (dn ? ' (' + dn + ')' : '')]].filter(function (t) { return t[0] === 'workers' ? SB.signedIn() && hrP('work') : hrView(t[0]); }).map(function (t) { return [t[0], t[1], v === t[0]]; }));
  }
  return h;
}

// ================= فلتر القطاع والمشروع =================
/** f = {q, dept, proj}. بيانات الموظف من دليل الموظفين. */
function fltHit(f, email, name) {
  if (!nameHit(f.q, name, email)) return false;
  var u = staffOf(email), ds = u ? u.departments : [], ps = u ? f === SH ? u.projects.concat(u.gone || []) : u.projects : []; // الشيت والمرتبات: ومشروعات اللي حسابه اتقفل (gone)
  return (!f.dept || lvDeptHit(ds, f.dept)) && (!f.proj || ps.some(function (p) { return p.id === f.proj; }));
}
function fltOpt(v, t, sel, nt) { return '<option' + (nt ? ' class="nt"' : '') + ' value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(t) + '</option>'; }
/** obj = اسم المتغير اللي فيه الفلتر، cb = اللي بيرسم القايمة بعد التغيير. */
function fltHtml(f, obj, cb) {
  var ds = [], ps = {};
  (STAFF.list || []).forEach(function (u) { ds = ds.concat(u.departments); (f === SH ? u.projects.concat(u.gone || []) : u.projects).forEach(function (p) { ps[p.id] = p.name; }); });
  var dl = Object.keys(DEPT_AR).filter(function (d) { return lvDeptHit(ds, d); }), pl = Object.keys(ps).sort(function (a, b) { return ps[a].localeCompare(ps[b], 'ar'); });
  return '<input data-q type="search" placeholder="🔍 ابحث باسم الموظف" aria-label="ابحث باسم الموظف" value="' + esc(f.q) + '" oninput="' + obj + '.q=this.value;' + cb + '">' +
    (dl.length || pl.length ? '<div class="emp-two"><div><label>القطاع أو الإدارة</label><select data-q onchange="' + obj + '.dept=this.value;' + cb + '">' + fltOpt('', 'الكل', f.dept) + dl.map(function (d) { return fltOpt(d, DEPT_AR[d], f.dept); }).join('') + '</select></div>' +
      '<div><label>المشروع</label><select data-q onchange="' + obj + '.proj=this.value;' + cb + '">' + fltOpt('', 'كل المشروعات', f.proj) + pl.map(function (p) { return fltOpt(p, ps[p], f.proj, true); }).join('') + '</select></div></div>' : '');
}

// ================= عمالة كل المشروعات في فترة =================
/** [{id, name, days: [سجل كل يوم]}]. */
function laborAll(from, to) {
  if (!laborViewer()) return Promise.resolve([]);
  return SB.rpc('labor_projects').then(function (l) {
    return Promise.all((l || []).map(function (p) { return SB.rpc('labor_range', { p_project: p.id, p_from: from, p_to: to }).then(function (d) { return { id: p.id, name: p.name, days: d || [] }; }); }));
  });
}

// ================= الشيت الشهري =================
var SH = { month: '', data: null, bal: {}, toBal: false, q: '', dept: '', proj: '', open: '' };
function shTime(m) { m = Math.round(m || 0); return Math.floor(m / 60) + ':' + pad(m % 60, 2); }
function shMonthAr(m) { return MONTHS_AR[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
function shLoad() {
  var m = SH.month, end = ymd(new Date(+m.slice(0, 4), +m.slice(5, 7), 0));
  busy('بجهّز الشيت…');
  return Promise.all([ATT.call('report', { from: m + '-01', to: end, bal: hrP('leave') ? undefined : 1 }), hrP('leave') ? ATT.call('leaves', { year: m.slice(0, 4) }) : null, staffLoad(), SB.rpc('v36_sat_get', { p_month: m }).catch(function () { return null; })]).then(function (r) {
    done(); if (SH.month !== m) return;
    SH.data = r[0]; SH.sat = r[3]; SH.bal = r[0].bal || {}; if (r[1]) r[1].balances.forEach(function (b) { SH.bal[b.email] = b.remaining; });
    if (S.view === 'hrsheet' || S.view === 'hrpay') attRR();
  }).catch(fail);
}
function shIsEng(email) { var u = staffOf(email); return !!u && u.departments.some(isEng); }
/** أيام الموظف في خطة السبت المعتمدة للشهر، أو undefined لو مفيش خطة أو مش في الفريق. */
function shSat(email) { var s = SH.sat; if (!s || s.month !== SH.month || s.status !== 'معتمد') return undefined; var t = (s.team || []).filter(function (x) { return x.email === email; })[0]; return t ? (s.days[t.id] || []) : undefined; }
function shCalc(e) { return attSheet(e, SH.month, A.me.now.date, SH.data.settings, { eng: shIsEng(e.email), sat: shSat(e.email), toBalance: SH.toBal, balance: SH.bal[e.email] || 0, hire: (staffOf(e.email) || {}).hire_date || '' }); }
function shList() { return SH.data.employees.filter(function (e) { return !(e.since && e.since.slice(0, 7) > SH.month) && fltHit(SH, e.email, e.name); }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); }); }
function shPick(m) { if (!/^\d{4}-\d{2}$/.test(m || '') || m > A.me.now.date.slice(0, 7)) m = A.me.now.date.slice(0, 7); SH.month = m; SH.data = null; SH.open = ''; PY.open = ''; attRR(); }
/** الشهر والفلتر فوق الشيت والمرتبات. draw = اللي بيرسم تحتهم. */
function shCtl(title, draw) {
  var now = A.me.now.date.slice(0, 7), last = attDateAdd(now + '-01', -1).slice(0, 7);
  if (!SH.month) SH.month = now;
  var h = hrTabs() + attHistAlert(A.admin) + '<div class="card no-print"><h3 style="margin-top:0">' + title + '</h3><input type="month" aria-label="الشهر" data-q max="' + now + '" value="' + SH.month + '" onchange="shPick(this.value)">' +
    '<div style="margin-top:6px">' + [[now, 'الشهر ده'], [last, 'الشهر اللي فات']].map(function (x) { return '<button class="chip tog' + (SH.month === x[0] ? ' sel' : '') + '" onclick="shPick(\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('') + '</div>' +
    (SH.month + '-01' >= ATT_RULES_FROM ? '<div class="muted" style="margin:8px 0">الغياب من غير إذن: كل يوم بيوم من الراتب ويوم من رصيد الإجازات. لو الرصيد خلص، يومين من الراتب.</div>' :
    '<label class="post-ck"><input type="checkbox" data-q ' + (SH.toBal ? 'checked ' : '') + 'onchange="SH.toBal=this.checked;attRR()"><span><b>اخصم الغياب من رصيد الإجازات</b><br><small class="muted">' + (SH.toBal ? 'الغياب من غير إجازة معتمدة بيتخصم من الرصيد، ولو الرصيد خلص بيتخصم من الراتب.' : 'القاعدة العامة: الغياب من غير إجازة معتمدة بيتخصم من الراتب.') + '</small></span></label>') +
    (SH.data ? fltHtml(SH, 'SH', draw) : '') + '</div><div id="shBody"></div>';
  $('attBody').innerHTML = h;
}
function attSheets() {
  shCtl('الشيت الشهري', 'shDraw()');
  if (!SH.data) return shLoad();
  shDraw();
}
function shFit(el) { var w = el.querySelector('.lh-view'); w.firstChild.style.zoom = Math.min(1, w.clientWidth / 794); }
function shDraw() {
  var el = $('shBody'); if (!el) return;
  var l = shList(), cur = SH.month === A.me.now.date.slice(0, 7), open = l.filter(function (e) { return e.email === SH.open; })[0], h = '';
  if (open) {
    el.innerHTML = '<div class="card no-print"><div class="row"><h3 class="grow nt" style="margin:0">' + esc(open.name) + '</h3><button class="btn ghost small" onclick="SH.open=\'\';shDraw()">رجوع للكل</button></div><div class="row" style="margin-top:10px"><button class="btn grow" onclick="shPrint(SH.open)">🖨 طباعة / PDF</button><button class="btn secondary grow" onclick="shXlsx(SH.open)">⬇ Excel</button></div></div><div class="lh-view">' + shPage(open) + '</div>';
    shFit(el); return;
  }
  if (!(STAFF.list || []).length) h += '<div class="alert warn">بيانات الإدارات ما اتحمّلتش، فيومين السبت بتوع الإدارة الهندسية مش محسوبين. حدّث الصفحة قبل ما تطبع.</div>';
  var rows = l.map(function (e) { return { e: e, s: shCalc(e) }; }), ow = shOwed(l), own = ow.filter(shMine), owed = ow.length - own.length;
  h += '<div class="card no-print">' + (cur ? '<div class="alert warn" style="margin-top:0">الشهر لسه ما خلصش. الحساب لحد آخر يوم خلص.</div>' : '') +
    '<div class="row"><button class="btn grow" onclick="shPrint()"' + (l.length ? '' : ' disabled') + '>🖨 <span>طباعة / PDF للكل</span> (' + l.length + ')</button><button class="btn secondary grow" onclick="shXlsx()"' + (l.length ? '' : ' disabled') + '>⬇ <span>Excel للكل</span></button></div>' +
    (hrP('leave', 2) && (SH.toBal || ow.length) ? '<div class="acc-box"><b>تسجيل الخصم في الأرصدة</b><div class="muted">الشيت بيعرض الخصم بس. لما تتأكد منه، سجّله علشان رصيد الموظفين ينقص فعلًا.</div><button class="btn small" style="margin-top:8px" onclick="shCommit()"' + (owed ? '' : ' disabled') + '><span>سجّل خصم الأيام دي</span> (' + owed + ')</button>' + (own.length ? '<div class="alert info" style="margin-top:8px">أيام غيابك إنت مش في العدد ده، والمالك هو اللي بيسجّلها: ' + own.map(function (x) { return '<span class="nt" dir="ltr">' + fmtD(x.from) + (x.to !== x.from ? ' – ' + fmtD(x.to) : '') + '</span>'; }).join('، ') + '</div>' : '') + '</div>' : '') + '</div>';
  h += l.length ? '<div class="table-wrap sh-sum" style="max-height:none"><table><tr><th>الموظف</th><th>المستهدف</th><th>الفعلي</th><th>إضافي</th><th>عجز</th><th>من الرصيد</th><th>من الراتب</th><th>نسيان الانصراف</th><th>اشتغل في إجازة</th></tr>' + rows.map(function (x) {
    var s = x.s;
    return '<tr onclick="SH.open=\'' + jsArg(x.e.email) + '\';shDraw();window.scrollTo(0,0)"><td><button class="sh-nm nt">' + esc(x.e.name) + '</button>' + (x.e.last ? ' <span class="chip">آخر يوم ' + fmtD(x.e.last) + '</span>' : x.e.active === false ? ' <span class="chip">موقوف</span>' : '') + '</td><td>' + shTime(s.target) + '</td><td>' + shTime(s.actual) + '</td><td' + (s.over ? ' style="color:var(--ok)"' : '') + '>' + (s.over ? shTime(s.over) : '—') + '</td><td' + (s.short ? ' style="color:var(--err)"' : '') + '>' + (s.short ? shTime(s.short) : '—') + '</td><td>' + (s.balance || '—') + '</td><td>' + (s.salary || '—') + '</td><td>' + (s.forgot ? s.forgot + (s.forgotCut ? ' <span style="color:var(--err)">(خصم ' + attDaysAr(s.forgotCut) + ')</span>' : '') : '—') + '</td><td>' + (s.extra || '—') + '</td></tr>';
  }).join('') + '</table></div><div class="muted no-print" style="margin:8px 4px">دوس على اسم الموظف علشان تشوف الشيت بتاعه.</div>' : '<div class="empty">مفيش موظف بالبحث ده.</div>';
  el.innerHTML = h;
}
/**
 * أيام الغياب اللي الشيت خصمها من الرصيد ولسه ما اتسجّلتش: [{email, from, to, pen, half}]، والأيام اللي ورا بعض في سطر.
 * pen: نصيب الرصيد من الغياب من غير إذن (بيتسجّل دايمًا، واليوم بيفضل غياب بخصم من الراتب). غير كده: الغياب العادي لما «من الرصيد» شغال.
 */
function shOwed(l) {
  var out = [];
  l.forEach(function (e) {
    shCalc(e).rows.forEach(function (r) {
      var pen = r.balPen > 0, half = pen && r.balPen < 1 ? (r.half === 'am' ? 'pm' : 'am') : ''; // نص يوم من الرصيد: بيتسجّل على النص اللي مش إجازة
      if (!pen && !(SH.toBal && r.off === 'balance' && r.absent && !r.half)) return; // يوم فيه نص إجازة متسجّلة: ما يتسجّلش عليه يوم كامل
      var p = out[out.length - 1];
      if (p && p.email === e.email && p.pen === pen && !p.half && !half && attDateAdd(p.to, 1) === r.date) p.to = r.date; else out.push({ email: e.email, from: r.date, to: r.date, pen: pen, half: half });
    });
  });
  return out;
}
/** سطر غياب للموارد البشرية نفسه: السيرفر بيرفض إنه يسجّله لنفسه، فبيتساب للمالك. */
function shMine(x) { return !isSuper() && !!A.me && x.email === String(A.me.email).toLowerCase(); }
function shCommit() {
  var l = shOwed(shList()).filter(function (x) { return !shMine(x); }), n = 0, bad = []; if (!l.length) return;
  if (!confirm('تسجّل خصم الغياب ده من رصيد الإجازات؟ هيتسجّل إجازة اعتيادية متوافق عليها لكل يوم، وتقدر تلغيها من «الإجازات».')) return;
  (function next() {
    if (n >= l.length) { done(); SH.data = null; LV.data = null; A.rep = null; if (bad.length) alert('ما اتسجّلوش:\n' + bad.join('\n')); else toast('✔ اتسجّل الخصم في الأرصدة', 3500); if (S.view === 'hrsheet') attRR(); return; }
    var x = l[n]; busy('بسجّل الخصم ' + (n + 1) + ' من ' + l.length + '…');
    ATT.call('leaveAdd', { email: x.email, leave: { type: 'annual', from: x.from, to: x.to, half: x.half, note: x.pen ? ATT_ABS_NOTE + ' (من الشيت الشهري)' : 'خصم غياب من الشيت الشهري' } }).catch(function (e) { bad.push(x.email + ' ' + x.from + ': ' + e.message); }).then(function () { n++; next(); });
  })();
}

// ---------- ورقة الشركة ----------
function shInfo(e) { var u = staffOf(e.email) || { departments: [], projects: [] }; return { job: u.job_title || '', dept: u.departments.map(deptName).join('، '), code: u.emp_code || '' }; }
/** اللي بيمضوا على ورق الموارد البشرية. */
function lhSign() { return '<div class="lh-sign"><span>مدير الإدارة المالية<i></i></span><span>مدير إدارة الموارد البشرية<i></i></span></div>'; }
/** المستند الرسمي بالعربي دايمًا (nt). */
function lhPage(body, cls) {
  var f = [LETTERHEAD.web, LETTERHEAD.email, LETTERHEAD.phone, LETTERHEAD.address].filter(Boolean);
  return '<div class="lh nt' + (cls ? ' ' + cls : '') + '" dir="rtl"><img class="lh-top" src="lh-top.jpg" alt=""><img class="lh-mark" src="lh-mark.jpg" alt=""><div class="lh-in">' + body + '</div><div class="lh-foot">' + f.map(function (x) { return '<span dir="ltr">' + esc(x) + '</span>'; }).join('') + '</div></div>';
}
function shPage(e) {
  var s = shCalc(e), i = shInfo(e), d = A.me.now.date;
  return lhPage('<div class="lh-meta"><span>تاريخ الإصدار: ' + fmtD(d) + '</span><span>' + (i.code ? 'كود الموظف: <b dir="ltr">' + esc(i.code) + '</b>' : '') + '</span></div>' +
    '<h1>كشف حضور وانصراف — ' + shMonthAr(SH.month) + '</h1><div class="lh-who"><span>الاسم: <b>' + esc(e.name) + '</b></span>' + (i.job ? '<span>الوظيفة: <b>' + esc(i.job) + '</b></span>' : '') + (i.dept ? '<span>الإدارة: <b>' + esc(i.dept) + '</b></span>' : '') + '</div>' +
    '<table class="lh-days"><tr><th>م</th><th>التاريخ</th><th>اليوم</th><th>الحضور</th><th>الانصراف</th><th>ساعات العمل الفعلية</th><th>المستهدف</th><th>ملاحظات</th></tr>' +
    s.rows.map(function (r, n) {
      return '<tr class="' + (r.weekend || r.holiday ? 'off' : '') + '"><td>' + (n + 1) + '</td><td>' + (+r.date.slice(8)) + '/' + (+r.date.slice(5, 7)) + '</td><td>' + r.dow + '</td><td>' + r.in + '</td><td>' + r.out + '</td><td>' + (r.present ? shTime(r.mins) : '') + '</td><td>' + (r.target ? shTime(r.target) : '') + '</td><td class="nts">' + esc(r.note.join(' · ')) + '</td></tr>';
    }).join('') + '</table>' +
    '<table class="lh-tot"><tr><th rowspan="2">الساعات المستهدفة</th><th colspan="4">الإجازات والغياب (يوم)</th><th rowspan="2">الساعات الفعلية</th><th rowspan="2">الإضافي</th><th rowspan="2">العجز</th><th rowspan="2">أيام إجازة اشتغلها</th></tr><tr><th>رسمية وأسبوعية</th><th>من الرصيد السنوي</th><th>من الراتب</th><th>بدون خصم</th></tr>' +
    '<tr><td>' + shTime(s.target) + '</td><td>' + s.official + '</td><td>' + (s.balance || '-') + '</td><td>' + (s.salary || '-') + '</td><td>' + (s.free || '-') + '</td><td>' + shTime(s.actual) + '</td><td class="ok">' + (s.over ? shTime(s.over) : '-') + '</td><td class="er">' + (s.short ? shTime(s.short) : '-') + '</td><td>' + (s.extra || '-') + '</td></tr></table>' +
    '<div class="lh-note">مستهدف الشهر كامل: ' + shTime(s.full) + ' ساعة. المستهدف المحسوب من غير أيام الإجازات والغياب' + (s.upto ? '، ولحد ' + fmtD(s.upto) : '') + '. كل يوم إجازة اشتغله الموظف بيتحسب يوم زيادة، وساعاته مش داخلة في الإضافي.' + (s.forgot ? ' نسيان تسجيل الانصراف: ' + s.forgot + ' مرة في الشهر' + (s.forgotCut ? '، والخصم ' + attDaysAr(s.forgotCut) + ' (من ضمن «من الراتب»).' : '، من غير خصم.') : '') + '</div>' + lhSign());
}
function shPrint(email) {
  var l = email ? SH.data.employees.filter(function (e) { return e.email === email; }) : shList(); if (!l.length) return;
  lhPrint(l.map(shPage).join(''), 'الشيت الشهري ' + SH.month + (email ? ' ' + l[0].name : ''));
}
/** يطبع صفحات على ورقة الشركة لوحدها، من غير هوامش المتصفح. title = اسم ملف الـ PDF. a3 = صفحات .lh.a3 على A3 بالعرض. */
function lhPrint(html, title, a3) {
  if (pdfPhone()) return pdfSave(html, title, a3 ? 'a3' : true);
  lhClean();
  var b = document.createElement('div'), st = document.createElement('style'), was = document.title;
  b.id = 'lhPrint'; b.innerHTML = html; st.id = 'lhStyle'; st.textContent = '@media print{@page{size:' + (a3 ? 'A3 landscape' : 'A4') + ';margin:0}}';
  document.head.appendChild(st); document.body.appendChild(b); document.body.classList.add('lh-on');
  // مش decode(): الصور جوه عنصر مخفي، وdecode ساعتها ما بيخلصش
  Promise.all([].map.call(b.querySelectorAll('img'), function (i) { return i.complete ? null : new Promise(function (r) { i.onload = i.onerror = r; }); })).then(function () {
    if ($('lhPrint') !== b) return;
    window.addEventListener('afterprint', function f() { window.removeEventListener('afterprint', f); document.title = was; setTimeout(function () { if ($('lhPrint') === b) lhClean(); }, 1500); });
    document.title = safeFile(title); window.print();
  });
}
function lhClean() { ['lhPrint', 'lhStyle'].forEach(function (i) { var x = $(i); if (x) x.remove(); }); document.body.classList.remove('lh-on'); }

// ---------- Excel ----------
/** اسم ورقة Excel: 31 حرف بالكتير، من غير الرموز الممنوعة، ومش متكرر. */
function shTab(name, used) {
  var b = String(name).replace(/[\[\]:*?\/\\']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 26) || 'موظف', n = b, i = 2;
  while (used[n]) n = b + ' ' + i++;
  used[n] = 1; return n;
}
/** ورقة موظف بمعادلات: لو كتبت ميعاد ناقص، الساعات والإضافي والعجز بيتحسبوا لوحدهم. */
function shSheet(e, img, used) {
  var s = shCalc(e), i = shInfo(e), R = 5, n = s.rows.length, a = R + 1, z = R + n, D = function (m) { return m / 1440; }, c = function (v, st, f) { return { v: v, s: st, f: f }; };
  var rows = [[], [c('كشف حضور وانصراف — ' + shMonthAr(SH.month), 'title')], [c('الاسم: ' + e.name, 'name'), '', '', '', c([i.job, i.dept].filter(Boolean).join(' — '), 'name')], [],
    ['م', 'التاريخ', 'اليوم', 'الحضور', 'الانصراف', 'ساعات العمل الفعلية', 'المستهدف', 'ملاحظات'].map(function (t) { return c(t, 'head'); })];
  s.rows.forEach(function (r, k) {
    var x = r.weekend || r.holiday ? 'Off' : '', q = R + 1 + k, one = r.pairs < 2;
    rows.push([c(k + 1, 'cell' + x), c((+r.date.slice(8)) + '/' + (+r.date.slice(5, 7)), 'cell' + x), c(r.dow, 'cell' + x), c(r.in ? D(attMins(r.in)) : '', 'time' + x), c(r.out ? D(attMins(r.out)) : '', 'time' + x),
      one ? c(D(r.mins), 'time' + x, 'IF(OR(D' + q + '="",E' + q + '=""),0,E' + q + '-D' + q + (r.in && r.out && attMins(r.out) < attMins(r.in) ? '+1' : '') + ')') : c(D(r.mins), 'time' + x), c(r.target ? D(r.target) : '', 'time' + x), c(r.note.join(' · '), 'cell' + x)]);
  });
  var T = 'G' + a + ':G' + z, H = 'F' + a + ':F' + z, q = z + 3;
  rows.push([], ['الساعات المستهدفة', '', 'رسمية وأسبوعية', 'من الرصيد السنوي', 'من الراتب', 'الساعات الفعلية', 'الإضافي', 'العجز'].map(function (t) { return c(t, 'label'); }),
    [c(D(s.target), 'sumTime', 'SUM(' + T + ')'), c('', 'sumTime'), c(s.official, 'sum'), c(s.balance, 'sum'), c(s.salary, 'sum'), c(D(s.actual), 'sumTime', 'SUMIF(' + T + ',">0",' + H + ')'), c(D(s.over), 'sumTime', 'MAX(0,ROUND(F' + q + '-A' + q + ',6))'), c(D(s.short), 'sumTime', 'MAX(0,ROUND(A' + q + '-F' + q + ',6))')],
    [c('أيام إجازة اشتغلها (يوم زيادة)', 'label'), c('', 'label'), c('', 'label'), c('بدون خصم', 'label'), c('', 'label'), c('مستهدف الشهر كامل', 'label'), c('', 'label'), c('', 'label')],
    [c(s.extra, 'sum'), c('', 'sum'), c('', 'sum'), c(s.free, 'sum'), c('', 'sum'), c(D(s.full), 'sumTime'), c('', 'sum'), c('', 'sum')], [],
    [c('مدير الإدارة المالية', 'name'), '', '', '', '', c('مدير إدارة الموارد البشرية', 'name')]);
  return { name: shTab(e.name, used), rows: rows, widths: [6, 10, 12, 12, 12, 15, 13, 34], heights: { 0: 127, 1: 26, 2: 20, 4: 32, [z + 1]: 32, [z + 3]: 20 }, img: img, imgCols: 8, fit: true,
    merges: ['A1:H1', 'A2:H2', 'A3:D3', 'E3:H3', 'A' + (q - 1) + ':B' + (q - 1), 'A' + q + ':B' + q, 'A' + (q + 1) + ':C' + (q + 1), 'D' + (q + 1) + ':E' + (q + 1), 'F' + (q + 1) + ':H' + (q + 1), 'A' + (q + 2) + ':C' + (q + 2), 'D' + (q + 2) + ':E' + (q + 2), 'F' + (q + 2) + ':H' + (q + 2), 'A' + (q + 4) + ':E' + (q + 4), 'F' + (q + 4) + ':H' + (q + 4)] };
}
function shXlsx(email) {
  var l = email ? SH.data.employees.filter(function (e) { return e.email === email; }) : shList(), used = { 'الملخص': 1 }; if (!l.length) return;
  busy('بجهّز ملف Excel…');
  fetch('lh-top.jpg').then(function (r) { return r.ok ? r.arrayBuffer() : null; }, function () { return null; }).then(function (b) {
    var img = b ? new Uint8Array(b) : null, t = function (m) { return { v: m / 1440, s: 'time' }; }, n = function (v) { return { v: v, s: 'cell' }; };
    var sum = [[{ v: 'ملخص الشيت الشهري — ' + shMonthAr(SH.month), s: 'title' }], [], ['الموظف', 'الإدارة', 'ساعات اليوم', 'المستهدف', 'الفعلي', 'الإضافي', 'العجز', 'من الرصيد', 'من الراتب', 'بدون خصم', 'أيام إجازة اشتغلها', 'مرات التأخير', 'نسيان الانصراف', 'خصم نسيان الانصراف (يوم)'].map(function (x) { return { v: x, s: 'head' }; })];
    l.forEach(function (e) { var s = shCalc(e); sum.push([n(e.name), n(shInfo(e).dept), t(s.day), t(s.target), t(s.actual), t(s.over), t(s.short), n(s.balance), n(s.salary), n(s.free), n(s.extra), n(e.lateDays), n(s.forgot), n(s.forgotCut)]); });
    var sheets = l.map(function (e) { return shSheet(e, img, used); });
    if (!email) sheets.unshift({ name: 'الملخص', rows: sum, widths: [28, 30, 12, 12, 12, 11, 11, 11, 11, 11, 16, 12, 12, 16], merges: ['A1:N1'], heights: { 0: 26, 2: 32 }, fit: true, wide: true });
    saveFile(xlsxBlob(sheets), safeFile('الشيت الشهري ' + SH.month + (email ? ' ' + l[0].name : '')) + '.xlsx'); done(); toast('✔ الملف اتحمّل', 3000);
  }).catch(fail);
}

// ================= تقارير الشركة والمواقع =================
var RP = { tab: 'company', labor: [], key: '' };
function hrReports() {
  var t = [['company', 'الشركة'], ['projects', 'المشروعات'], ['att', 'تقرير الحضور']];
  var head = '<div class="tabs no-print">' + t.map(function (x) { return '<button class="' + (RP.tab === x[0] ? 'on' : '') + '" onclick="RP.tab=\'' + x[0] + '\';attRR()">' + x[1] + '</button>'; }).join('') + '</div>';
  if (RP.tab === 'att') { attReport(); $('attBody').insertAdjacentHTML('afterbegin', head); return; }
  $('attBody').innerHTML = head + '<div class="card no-print">' + attRangeHtml() + '<div class="row" style="margin-top:12px"><button class="btn grow" onclick="rpXlsx()">⬇ Excel</button><button class="btn secondary grow" onclick="printPage((RP.tab===\'company\'?\'تقرير الشركة \':\'تقرير المشروعات \')+A.repFrom+\' إلى \'+A.repTo)">🖨 طباعة / PDF</button></div></div><div id="rpBody"></div>';
  if (!A.repFrom || !A.repTo || A.repTo < A.repFrom) { $('rpBody').innerHTML = '<div class="empty">اختار تاريخ البداية والنهاية</div>'; return; }
  var k = A.repFrom + A.repTo;
  if (A.rep && RP.key === k) { $('rpBody').innerHTML = RP.tab === 'company' ? rpCompany() : rpProjects(); return; }
  busy('بحسب التقرير…');
  Promise.all([A.rep || ATT.call('report', { from: A.repFrom, to: A.repTo }), laborAll(A.repFrom, A.repTo), staffLoad()]).then(function (r) { done(); if (k !== A.repFrom + A.repTo) return; A.rep = r[0]; RP.labor = r[1]; RP.key = k; if (S.view === 'hrrep') attRR(); }).catch(fail);
}
/** كل الأرقام من: تقرير الحضور، ودليل الموظفين (التعيينات)، ومواقع الشركة، وعمالة المشروعات. */
function rpData() {
  var by = {}, site = {}, days = attWorkDays(A.rep.from, A.rep.to, A.rep.settings).length, L = [];
  var P = function (id, name) { return by[id] = by[id] || { id: id, name: name, team: [], mgr: [], came: {}, visits: 0, late: {}, lateN: 0, lateMins: 0, absent: 0, leave: 0, workers: [], wDays: 0, wNights: 0, recDays: 0 }; };
  A.admin.sites.forEach(function (s) { var id = s.project || 's:' + s.name; site[s.name] = id; if (s.active !== false) P(id, s.name); });
  RP.labor.forEach(function (p) {
    var o = P(p.id, p.name), l = laborSum(p.days); o.workers = l; o.recDays = p.days.length;
    l.forEach(function (w) { o.wDays += w.days; o.wNights += w.nights; L.push(w); });
  });
  var emps = A.rep.employees.map(function (e) {
    var u = staffOf(e.email) || { departments: [], projects: [] };
    u.projects.forEach(function (p) { var o = P(p.id, p.name); o.team.push(e.name); if (p.role === 'manager') o.mgr.push(e.name); o.absent += e.absent; o.leave += e.leaveDays; });
    e.days.forEach(function (d) {
      if (!d.present) return; var n = d.pairs[0] && d.pairs[0].inSite || d.sites[0]; if (!n) return;
      var o = P(site[n] || 's:' + n, n); o.came[e.name] = (o.came[e.name] || 0) + 1; o.visits++;
      if (d.late) { o.late[e.name] = (o.late[e.name] || 0) + 1; o.lateN++; o.lateMins += d.late; }
    });
    return { e: e, depts: u.departments, projects: u.projects };
  });
  var depts = Object.keys(DEPT_AR).map(function (k) {
    var l = emps.filter(function (x) { return x.depts.indexOf(k) >= 0; }), t = function (f) { return l.reduce(function (n, x) { return n + x.e[f]; }, 0); };
    return { name: DEPT_AR[k], n: l.length, present: t('present'), absent: t('absent'), late: t('lateDays'), leave: t('leaveDays'), mins: t('mins') };
  }).filter(function (d) { return d.n; });
  var uniq = []; L.forEach(function (w) { if (!uniq.some(function (x) { return laborSame(x, w); })) uniq.push(w); });
  return { days: days, emps: emps, depts: depts, workers: uniq, projects: Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.team.length + b.workers.length - a.team.length - a.workers.length || a.name.localeCompare(b.name, 'ar'); }) };
}
function rpStat(l) { return '<div class="rep-stats">' + l.map(function (x) { return '<div><b>' + x[0] + '</b>' + x[1] + '</div>'; }).join('') + '</div>'; }
function rpHead(t) { return '<div class="rep-head"><img src="logo-dark.svg" alt=""><div class="grow"><h1>' + t + '</h1><div>من ' + fmtD(A.rep.from) + ' إلى ' + fmtD(A.rep.to) + '</div></div></div>'; }
function rpTable(heads, rows) { return '<div class="table-wrap" style="max-height:none"><table><tr>' + heads.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr>' + rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (i ? '' : ' class="nt"') + '>' + (c === 0 ? '—' : c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>'; }
function rpAvg(n, d) { return d ? +(n / d).toFixed(1) : 0; }
function rpNames(o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).map(function (n) { return esc(n) + ' (' + o[n] + ')'; }).join('، '); }
function rpCompany() {
  var d = rpData(), E = d.emps.map(function (x) { return x.e; }), t = function (f) { return E.reduce(function (n, e) { return n + e[f]; }, 0); }, top = function (f) { return E.filter(function (e) { return e[f]; }).sort(function (a, b) { return b[f] - a[f]; }).slice(0, 10); };
  var late = top('lateDays'), abs = top('absent');
  return '<div class="rep">' + rpHead('تقرير الشركة') +
    rpStat([[E.length, 'موظف'], [d.emps.filter(function (x) { return x.projects.length; }).length, 'متعيّنين على مشروعات'], [d.workers.length, 'عامل اشتغلوا'], [d.projects.length, 'مشروع']]) +
    rpStat([[rpAvg(t('present'), d.days), 'متوسط الحضور في اليوم'], [E.filter(function (e) { return e.lateDays; }).length, 'موظف اتأخر'], [t('absent'), 'يوم غياب'], [t('leaveDays'), 'يوم إجازة']]) +
    '<h2>الإدارات</h2>' + rpTable(['الإدارة', 'الموظفين', 'أيام حضور', 'أيام غياب', 'مرات التأخير', 'أيام إجازة'], d.depts.map(function (x) { return ['<span>' + I18N.tr(x.name) + '</span>', x.n, x.present, x.absent, x.late, x.leave]; })) +
    '<div class="muted" style="margin-top:4px">الموظف اللي في أكتر من إدارة بيتعد في كل واحدة.</div>' +
    '<h2>الأكتر تأخيرًا</h2>' + (late.length ? rpTable(['الموظف', 'مرات التأخير', 'إجمالي التأخير'], late.map(function (e) { return [esc(e.name), e.lateDays, minsAr(e.lateMins)]; })) : '<div class="muted">مفيش تأخير في الفترة دي.</div>') +
    '<h2>الأكتر غيابًا</h2>' + (abs.length ? rpTable(['الموظف', 'أيام غياب', 'أيام حضور'], abs.map(function (e) { return [esc(e.name), e.absent, e.present]; })) : '<div class="muted">مفيش غياب في الفترة دي.</div>') + '</div>';
}
function rpProjects() {
  var d = rpData();
  if (!d.projects.length) return '<div class="empty">لسه مفيش مواقع.</div>';
  return '<div class="rep">' + rpHead('تقرير المشروعات') + rpTable(['المشروع', 'الموظفين المتعيّنين', 'متوسط حضور الموظفين في اليوم', 'موظفين اتأخروا', 'مرات التأخير', 'العمال', 'متوسط العمال في اليوم', 'أيام اتسجّلت عمالتها'], d.projects.map(function (p) {
    return [esc(p.name), p.team.length, rpAvg(p.visits, d.days), Object.keys(p.late).length, p.lateN, p.workers.length, rpAvg(p.workers.length ? p.wDays : 0, p.recDays), p.recDays];
  })) + d.projects.map(function (p) {
    var ln = function (t, v) { return v ? '<div style="margin:4px 0"><span class="muted">' + t + '</span>: <span class="nt">' + v + '</span></div>' : ''; };
    return '<h3 class="nt">' + esc(p.name) + '</h3>' + (ln('مدير المشروع', p.mgr.map(esc).join('، ')) + ln('الموظفين المتعيّنين', p.team.map(esc).join('، ')) + ln('حضروا في الموقع (أيام)', rpNames(p.came)) + ln('اتأخروا (مرات)', rpNames(p.late)) +
      ln('العمال (أيام)', p.workers.map(function (w) { return esc(w.n) + (w.j ? ' - ' + esc(w.j) : '') + ' (' + w.days + ')'; }).join('، ')) + (p.wNights ? ln('سهرات', p.wNights) : '') || '<div class="muted">مفيش موظفين ولا عمالة متسجلين هنا في الفترة دي.</div>');
  }).join('') + '<div class="muted" style="margin-top:12px">الحضور والتأخير محسوبين على الموقع اللي الموظف سجّل حضوره منه.</div></div>';
}
function rpXlsx() {
  if (!A.rep || RP.key !== A.repFrom + A.repTo) return toast('التقرير لسه بيتحمّل.', 2500);
  var d = rpData(), per = 'من ' + fmtD(A.rep.from) + ' إلى ' + fmtD(A.rep.to), all = [['المشروع', 'العامل', 'الكود', 'المهنة', 'عدد الأيام', 'عدد السهرات']];
  d.projects.forEach(function (p) { p.workers.forEach(function (w) { all.push([p.name, w.n, w.c, w.j, w.days, w.nights]); }); });
  saveFile(xlsxBlob([
    { name: 'المشروعات', heads: [0, 2], widths: [34, 24, 18, 22, 16, 14, 14, 10, 14, 14, 12, 20], rows: [['تقرير المشروعات'], [per], ['المشروع', 'مدير المشروع', 'الموظفين المتعيّنين', 'متوسط حضور الموظفين', 'موظفين اتأخروا', 'مرات التأخير', 'التأخير (دقيقة)', 'العمال', 'أيام العمال', 'متوسط العمال', 'السهرات', 'أيام اتسجّلت عمالتها']].concat(d.projects.map(function (p) { return [p.name, p.mgr.join('، '), p.team.length, rpAvg(p.visits, d.days), Object.keys(p.late).length, p.lateN, p.lateMins, p.workers.length, p.wDays, rpAvg(p.wDays, p.recDays), p.wNights, p.recDays]; })) },
    { name: 'الإدارات', heads: [0, 2], widths: [34, 12, 12, 12, 14, 12, 12], rows: [['تقرير الإدارات'], [per], ['الإدارة', 'الموظفين', 'أيام حضور', 'أيام غياب', 'مرات التأخير', 'أيام إجازة', 'الساعات']].concat(d.depts.map(function (x) { return [x.name, x.n, x.present, x.absent, x.late, x.leave, +(x.mins / 60).toFixed(1)]; })) },
    { name: 'الموظفين', heads: [0], widths: [28, 30, 34, 12, 12, 14, 16, 12, 12], rows: [['الموظف', 'الإدارة', 'المشروعات', 'أيام حضور', 'أيام غياب', 'مرات التأخير', 'التأخير (دقيقة)', 'أيام إجازة', 'الساعات']].concat(d.emps.map(function (x) { return [x.e.name, x.depts.map(deptName).join('، '), x.projects.map(function (p) { return p.name; }).join('، '), x.e.present, x.e.absent, x.e.lateDays, x.e.lateMins, x.e.leaveDays, +(x.e.mins / 60).toFixed(1)]; })) },
    { name: 'العمال', heads: [0], widths: [34, 32, 12, 18, 12, 13], rows: all }]), 'تقرير الشركة والمشروعات ' + A.rep.from + ' - ' + A.rep.to + '.xlsx');
  toast('✔ التقرير اتحمّل', 3000);
}
