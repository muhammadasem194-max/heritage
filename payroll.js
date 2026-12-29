/**
 * تقفيلة المرتبات: ورقة لكل موظف وكشف مجمّع على ورقة الشركة (PDF و Excel)، بنفس الشهر والفلتر بتوع الشيت الشهري (SH في sheets.js).
 * الأيام والساعات من الشيت، والمرتبات من Supabase (phase11_payroll.sql): للـ Super Admin ومدير الموارد البشرية بس.
 */
function pyNew() { return { month: '', data: null, open: '', rules: false }; }
var PY = pyNew();
var PY_COLS = [['sal', 'الأساسي'], ['pre', 'خارج مدة العمل'], ['abs', 'الغياب'], ['short', 'العجز'], ['over', 'الإضافي'], ['extra', 'أيام زيادة'], ['bonus', 'مكافآت'], ['deduct', 'خصومات'], ['advance', 'سلف'], ['net', 'الصافي']];
function payAdmin() { return SB.signedIn() && (isSuper() || adminDepts().indexOf('hr') >= 0); }
function pyR(n) { return Math.round((n + 1e-9) * 100) / 100; }
function pyM(n) { return (n < 0 ? '-' : '') + Math.abs(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

function attPay() {
  if (!payAdmin()) { $('attBody').innerHTML = hrTabs() + '<div class="empty">المرتبات للـ Super Admin ومدير الموارد البشرية بس.</div>'; return; }
  shCtl('تقفيلة المرتبات', 'pyDraw()');
  if (!SH.data) return shLoad();
  if (!PY.data || PY.month !== SH.month) return pyLoad();
  pyDraw();
}
function pyLoad() {
  var m = SH.month; busy('بحمّل المرتبات…');
  return SB.rpc('payroll_month', { p_month: m }).then(function (d) { done(); if (SH.month !== m) return; PY.month = m; PY.data = d; if (S.view === 'hrpay') attRR(); }).catch(fail);
}

// ---------- الحساب ----------
/** كل اللي ليهم مرتب في الشهر: اللي في الشيت، والمعفيين من البصمة (مرتبهم من غير خصم حضور)، ومنهم اللي حسابه اتقفل بعد آخر يوم عمل (الشهور اللي بعده بتتشال تحت). */
function pyPeople() {
  var have = {}, l = [];
  SH.data.employees.forEach(function (e) { have[e.email] = 1; });
  shList().forEach(function (e) { if (e.active !== false || e.present || e.last) l.push({ email: e.email, name: e.name, e: e }); });
  (STAFF.list || []).forEach(function (u) { var em = String(u.email).toLowerCase(); if (!have[em] && (u.status === 'active' || u.status === 'suspended' && SH.data.lasts && SH.data.lasts[em]) && u.attendance_required === false && fltHit(SH, em, u.full_name)) l.push({ email: em, name: u.full_name || em, e: null }); });
  return l.filter(function (p) { var u = staffOf(p.email), z = pyLast(p); return !(u && u.hire_date && u.hire_date.slice(0, 7) > SH.month) && !(z && z.slice(0, 7) < SH.month); }).sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); });
}
/** آخر يوم عمل: من الشيت، أو من السيرفر للمعفي من البصمة. */
function pyLast(p) { return p.e && p.e.last || SH.data.lasts && SH.data.lasts[p.email] || ''; }
function pyItem(email) { return PY.data.people.filter(function (x) { return x.email === email; })[0] || {}; }
/** اليوم = المرتب ÷ divisor، والساعة = اليوم ÷ ساعات الموظف. العجز والإضافي هما صافي الشهر من الشيت. */
function pyCalc(p) {
  var R = PY.data.rules, it = pyItem(p.email), u = staffOf(p.email) || {}, s = p.e ? shCalc(p.e) : null, sal = +it.salary || 0, day = sal / R.divisor, hour = s && s.day ? day / (s.day / 60) : 0;
  var hired = u.hire_date && u.hire_date.slice(0, 7) === SH.month ? +u.hire_date.slice(8) - 1 : 0;
  // ساب الشغل في الشهر: المرتب لحد آخر يوم عمل (عدد الأيام من أول الشهر × قيمة اليوم)، واللي بعده بيتشال
  var z = pyLast(p), end = z.slice(0, 7) === SH.month && +z.slice(8) < attMonthDays(SH.month).length ? +z.slice(8) : 0;
  var pre = pyR(Math.min(sal, hired * day)), post = end ? pyR(Math.min(sal - pre, Math.max(0, sal - end * day))) : 0;
  var o = { p: p, s: s, has: it.salary != null, day: day, hour: hour, preDays: hired, lastDay: end, preOnly: pre, post: post, note: it.note || '', sal: sal, pre: pyR(pre + post), abs: 0, short: 0, over: 0, extra: 0, bonus: +it.bonus || 0, deduct: +it.deduct || 0, advance: +it.advance || 0 };
  if (s) {
    var none = !s.upto && s.salary && !s.balance && !s.free && !s.extra && !s.target; // ما حضرش ولا يوم في الشهر كله
    o.abs = pyR(none ? sal - o.pre : Math.min(sal - o.pre, s.salary * day));
    o.short = pyR(s.short / 60 * hour * R.short); o.over = pyR(s.over / 60 * hour * R.over); o.extra = pyR(s.extra * day * R.extra);
  }
  o.net = pyR(o.sal - o.pre - o.abs - o.short + o.over + o.extra + o.bonus - o.deduct - o.advance);
  return o;
}
function pySum(l) { var t = {}; PY_COLS.forEach(function (c) { t[c[0]] = pyR(l.reduce(function (n, x) { return n + x[c[0]]; }, 0)); }); return t; }
/** الكشف ده لمين؟ بيتكتب في عنوانه. */
function pyScope() {
  var pr = SH.proj && (STAFF.list || []).map(function (u) { return u.projects.concat(u.gone || []).filter(function (p) { return p.id === SH.proj; })[0]; }).filter(Boolean)[0];
  return [SH.dept ? DEPT_AR[SH.dept] : '', pr ? 'مشروع ' + pr.name : '', SH.q ? 'بحث: ' + SH.q : ''].filter(Boolean).join(' — ') || 'الشركة كلها';
}
function pyUnfinished() { return SH.month === A.me.now.date.slice(0, 7); }

// ---------- الشاشة ----------
function pyDraw() {
  var el = $('shBody'); if (!el) return;
  if (!PY.data || PY.month !== SH.month) return;
  var l = pyPeople().map(pyCalc), open = l.filter(function (x) { return x.p.email === PY.open; })[0], h = '';
  var warn = (pyUnfinished() ? '<div class="alert warn" style="margin-top:0">الشهر لسه ما خلصش. الأرقام دي مبدئية.</div>' : '') + ((STAFF.list || []).length ? '' : '<div class="alert warn">بيانات الموظفين ما اتحمّلتش. حدّث الصفحة قبل ما تطبع.</div>');
  if (open) {
    var it = pyItem(open.p.email), f = function (id, t, v) { return '<div><label>' + t + '</label><input id="' + id + '" inputmode="decimal" dir="ltr" value="' + (v == null || v === 0 && id !== 'py_sal' ? '' : v) + '"></div>'; };
    el.innerHTML = '<div class="card no-print">' + warn + '<div class="row"><h3 class="grow nt" style="margin:0">' + esc(open.p.name) + '</h3><button class="btn ghost small" onclick="PY.open=\'\';pyDraw()">رجوع للكل</button></div>' +
      '<div class="emp-two">' + f('py_sal', 'المرتب الشهري (جنيه)', it.salary) + f('py_bonus', 'مكافآت وبدلات الشهر ده', it.bonus) + f('py_ded', 'خصومات الشهر ده', it.deduct) + f('py_adv', 'سلف الشهر ده', it.advance) + '</div><label>ملاحظات</label><input id="py_note" maxlength="200" value="' + esc(it.note || '') + '">' +
      '<div class="muted">المرتب بيمشي من الشهر ده ولقدّام، والشهور اللي فاتت ما بتتغيّرش.</div>' +
      '<div class="row" style="margin-top:10px"><button class="btn grow" onclick="pySave()">حفظ</button><button class="btn secondary grow" onclick="pySave(true)">حفظ والتالي</button></div>' +
      '<div class="row" style="margin-top:10px"><button class="btn secondary grow" onclick="pyPrint(PY.open)">🖨 طباعة / PDF</button><button class="btn secondary grow" onclick="pyXlsx(PY.open)">⬇ Excel</button></div></div><div class="lh-view">' + pySlip(open) + '</div>';
    shFit(el); return;
  }
  var t = pySum(l), miss = l.filter(function (x) { return !x.has; }).length, R = PY.data.rules;
  h += '<div class="card no-print">' + warn + (miss ? '<div class="alert warn"><span>موظفين من غير مرتب متسجل</span>: <b>' + miss + '</b></div>' : '') +
    '<div class="rep-stats"><div><b>' + l.length + '</b>موظف</div><div><b>' + pyM(t.sal) + '</b>إجمالي الأساسي</div><div><b>' + pyM(t.net) + '</b>إجمالي الصافي</div></div>' +
    '<div class="row" style="margin-top:10px"><button class="btn grow" onclick="pyPrint()"' + (l.length ? '' : ' disabled') + '>🖨 الكشف المجمّع</button><button class="btn secondary grow" onclick="pyXlsx()"' + (l.length ? '' : ' disabled') + '>⬇ Excel</button></div>' +
    '<button class="btn ghost block" style="margin-top:8px" onclick="pyPrint(\'*\')"' + (l.length ? '' : ' disabled') + '>🖨 <span>ورقة لكل موظف</span> (' + l.length + ')</button><div class="muted" style="margin-top:6px">الكشف بيطلع للي ظاهرين في الفلتر بس.</div></div>';
  h += '<div class="card no-print"><div class="row"><h3 class="grow" style="margin:0">قواعد الحساب</h3><button class="btn ghost small" onclick="PY.rules=!PY.rules;pyDraw()">' + (PY.rules ? 'قفل' : 'تعديل') + '</button></div>' +
    (PY.rules ? '<div class="emp-two">' + [['divisor', 'المرتب مقسوم على كام يوم'], ['over', 'ساعة الإضافي بكام ساعة'], ['short', 'ساعة العجز بكام ساعة'], ['extra', 'يوم الإجازة اللي اشتغله بكام يوم']].map(function (x) { return '<div><label>' + x[1] + '</label><input id="pr_' + x[0] + '" inputmode="decimal" dir="ltr" value="' + R[x[0]] + '"></div>'; }).join('') + '</div><div class="muted">القواعد بتمشي من الشهر ده ولقدّام. اكتب 0 علشان البند ما يتحسبش.</div><button class="btn" style="margin-top:10px" onclick="pySaveRules()">حفظ القواعد</button>'
      : '<div class="muted"><span>المرتب مقسوم على كام يوم</span>: ' + R.divisor + ' · <span>ساعة الإضافي بكام ساعة</span>: ' + R.over + ' · <span>ساعة العجز بكام ساعة</span>: ' + R.short + ' · <span>يوم الإجازة اللي اشتغله بكام يوم</span>: ' + R.extra + '</div>') + '</div>';
  h += l.length ? '<div class="table-wrap sh-sum" style="max-height:none"><table><tr><th>الموظف</th><th>الأساسي</th><th>الخصومات</th><th>الإضافات</th><th>الصافي</th></tr>' + l.map(function (x) {
    var m = pyR(x.pre + x.abs + x.short + x.deduct + x.advance), a = pyR(x.over + x.extra + x.bonus);
    return '<tr onclick="PY.open=\'' + jsArg(x.p.email) + '\';pyDraw();window.scrollTo(0,0)"><td><button class="sh-nm nt">' + esc(x.p.name) + '</button>' + (x.s ? '' : ' <span class="chip">معفي من البصمة</span>') + '</td>' + (x.has ? '<td>' + pyM(x.sal) + '</td><td' + (m ? ' style="color:var(--err)"' : '') + '>' + (m ? pyM(m) : '—') + '</td><td' + (a ? ' style="color:var(--ok)"' : '') + '>' + (a ? pyM(a) : '—') + '</td><td><b>' + pyM(x.net) + '</b></td>' : '<td colspan="4" class="muted">المرتب لسه ما اتسجّلش</td>') + '</tr>';
  }).join('') + '</table></div><div class="muted no-print" style="margin:8px 4px">دوس على اسم الموظف علشان تكتب مرتبه وتشوف ورقته.</div>' : '<div class="empty">مفيش موظف بالبحث ده.</div>';
  el.innerHTML = h;
}
/** رقم من خانة. فاضي = empty، وغلط = NaN. */
function pyNum(id, empty) { var v = normDigits($(id).value).replace(/[,\s٬]/g, '').replace('٫', '.'); return v === '' ? empty : /^\d+(\.\d+)?$/.test(v) ? +v : NaN; }
function pySave(next) {
  var a = { p_email: PY.open, p_month: SH.month, p_salary: pyNum('py_sal', null), p_bonus: pyNum('py_bonus', 0), p_deduct: pyNum('py_ded', 0), p_advance: pyNum('py_adv', 0), p_note: $('py_note').value.trim() };
  if ([a.p_salary, a.p_bonus, a.p_deduct, a.p_advance].some(function (n) { return n !== null && isNaN(n); })) return alert('اكتب أرقام بس في خانات الفلوس.');
  var l = pyPeople(), i = l.map(function (p) { return p.email; }).indexOf(PY.open);
  busy('بحفظ…');
  SB.rpc('save_payroll', a).then(function () { PY.data = null; if (next) PY.open = l[i + 1] ? l[i + 1].email : ''; done(); toast('✔ اتحفظ'); attRR(); if (next) window.scrollTo(0, 0); }).catch(fail);
}
function pySaveRules() {
  var a = { p_month: SH.month, p_divisor: pyNum('pr_divisor', NaN), p_over: pyNum('pr_over', NaN), p_short: pyNum('pr_short', NaN), p_extra: pyNum('pr_extra', NaN) };
  if ([a.p_divisor, a.p_over, a.p_short, a.p_extra].some(isNaN)) return alert('اكتب رقم في كل خانة.');
  busy('بحفظ…');
  SB.rpc('save_payroll_rules', a).then(function () { PY.data = null; PY.rules = false; done(); toast('✔ اتحفظ'); attRR(); }).catch(fail);
}

// ---------- الورق ----------
/** سطور ورقة الموظف: [البند، البيان، المبلغ، +1 أو -1]. */
function pyLines(x) {
  var s = x.s, R = PY.data.rules, l = [['المرتب الأساسي', '', x.sal, 1]], d = function (n, w) { return n + ' ' + w; };
  if (x.preOnly) l.push(['أيام قبل التعيين', d(x.preDays, 'يوم'), x.preOnly, -1]);
  if (x.post) l.push(['بعد آخر يوم عمل', 'آخر يوم ' + x.lastDay + '/' + +SH.month.slice(5), x.post, -1]);
  if (s) {
    l.push(['غياب وإجازات من الراتب', d(s.salary, 'يوم') + ' × ' + pyM(x.day) + (s.forgotCut ? ' (منهم ' + s.forgotCut + ' نسيان انصراف)' : ''), x.abs, -1], ['عجز ساعات', shTime(s.short) + ' ساعة × ' + pyM(x.hour * R.short), x.short, -1],
      ['ساعات إضافية', shTime(s.over) + ' ساعة × ' + pyM(x.hour * R.over), x.over, 1], ['أيام إجازة اشتغلها', d(s.extra, 'يوم') + ' × ' + pyM(x.day * R.extra), x.extra, 1]);
  } else l.push(['الحضور', 'معفي من البصمة', 0, 1]);
  return l.concat([['مكافآت وبدلات', '', x.bonus, 1], ['خصومات', '', x.deduct, -1], ['سلف', '', x.advance, -1]]);
}
function pyMeta(x) { var i = shInfo(x.p); return (i.job ? '<span>الوظيفة: <b>' + esc(i.job) + '</b></span>' : '') + (i.dept ? '<span>الإدارة: <b>' + esc(i.dept) + '</b></span>' : ''); }
function pySlip(x) {
  var s = x.s, i = shInfo(x.p), v = function (n) { return n || '-'; };
  return lhPage('<div class="lh-meta"><span>تاريخ الإصدار: ' + fmtD(A.me.now.date) + '</span><span>' + (i.code ? 'كود الموظف: <b dir="ltr">' + esc(i.code) + '</b>' : '') + '</span></div><h1>تقفيلة مرتب — ' + shMonthAr(SH.month) + '</h1>' +
    '<div class="lh-who"><span>الاسم: <b>' + esc(x.p.name) + '</b></span>' + pyMeta(x) + '</div>' +
    (s ? '<table class="lh-tot"><tr><th>الساعات المستهدفة</th><th>الساعات الفعلية</th><th>الإضافي</th><th>العجز</th><th>أيام من الرصيد</th><th>أيام من الراتب</th><th>أيام إجازة اشتغلها</th></tr><tr><td>' + shTime(s.target) + '</td><td>' + shTime(s.actual) + '</td><td>' + (s.over ? shTime(s.over) : '-') + '</td><td>' + (s.short ? shTime(s.short) : '-') + '</td><td>' + v(s.balance) + '</td><td>' + v(s.salary) + '</td><td>' + v(s.extra) + '</td></tr></table>' : '') +
    '<table class="lh-pay"><tr><th>البند</th><th>البيان</th><th>إضافة (جنيه)</th><th>خصم (جنيه)</th></tr>' + pyLines(x).map(function (r) { var m = r[2] ? pyM(r[2]) : '-'; return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td class="ok">' + (r[3] > 0 ? m : '') + '</td><td class="er">' + (r[3] < 0 ? m : '') + '</td></tr>'; }).join('') +
    '<tr class="net"><td colspan="2">صافي المرتب</td><td colspan="2">' + pyM(x.net) + ' جنيه</td></tr></table>' + (x.note ? '<div class="lh-note">ملاحظات: ' + esc(x.note) + '</div>' : '') +
    '<div class="lh-note">' + (pyUnfinished() ? 'الشهر لسه ما خلصش، والأرقام دي مبدئية. ' : '') + (s ? 'قيمة اليوم = المرتب ÷ ' + PY.data.rules.divisor + '، وقيمة الساعة = اليوم ÷ ' + pyR(s.day / 60) + ' ساعات.' : '') + '</div>' + lhSign());
}
/** الكشف المجمّع: 20 موظف في الصفحة، والإجمالي والتوقيع في آخر صفحة. */
function pyList(l) {
  var N = 20, n = Math.max(1, Math.ceil(l.length / N)), t = pySum(l), out = '', c = function (k, v) { return k !== 'sal' && k !== 'net' && !v ? '-' : pyM(v); };
  for (var g = 0; g < n; g++) out += lhPage('<div class="lh-meta"><span>تاريخ الإصدار: ' + fmtD(A.me.now.date) + '</span><span>صفحة ' + (g + 1) + ' من ' + n + '</span></div><h1>كشف مرتبات — ' + shMonthAr(SH.month) + '</h1><div class="lh-who"><span>الكشف: <b>' + esc(pyScope()) + '</b></span><span>عدد الموظفين: <b>' + l.length + '</b></span></div>' +
    '<table class="lh-list"><tr><th>م</th><th>الموظف</th>' + PY_COLS.map(function (x) { return '<th>' + x[1] + '</th>'; }).join('') + '</tr>' +
    l.slice(g * N, g * N + N).map(function (x, i) { return '<tr><td>' + (g * N + i + 1) + '</td><td class="who">' + esc(x.p.name) + '</td>' + (x.has ? PY_COLS.map(function (k) { return '<td>' + c(k[0], x[k[0]]) + '</td>'; }).join('') : '<td colspan="' + PY_COLS.length + '">المرتب لسه ما اتسجّلش</td>') + '</tr>'; }).join('') +
    (g === n - 1 ? '<tr class="net"><td colspan="2">الإجمالي</td>' + PY_COLS.map(function (k) { return '<td>' + c(k[0], t[k[0]]) + '</td>'; }).join('') + '</tr>' : '') + '</table>' + (g === n - 1 ? '<div class="lh-note">المبالغ بالجنيه المصري.' + (pyUnfinished() ? ' الشهر لسه ما خلصش، والأرقام دي مبدئية.' : '') + '</div>' + lhSign() : ''));
  return out;
}
/** email = ورقة موظف، '*' = ورقة لكل موظف في الفلتر، فاضي = الكشف المجمّع. */
function pyPrint(email) {
  var l = pyPeople().map(pyCalc); if (email && email !== '*') l = l.filter(function (x) { return x.p.email === email; });
  if (email) l = l.filter(function (x) { return x.has; });
  if (!l.length) return toast('المرتب لسه ما اتسجّلش', 3000);
  lhPrint(email ? l.map(pySlip).join('') : pyList(l), (email ? 'تقفيلة مرتب ' : 'كشف مرتبات ') + SH.month + ' ' + (email && email !== '*' ? l[0].p.name : pyScope()));
}
function pyXlsx(email) {
  var l = pyPeople().map(pyCalc); if (email) l = l.filter(function (x) { return x.p.email === email && x.has; });
  if (!l.length) return toast('المرتب لسه ما اتسجّلش', 3000);
  busy('بجهّز ملف Excel…');
  fetch('lh-top.jpg').then(function (r) { return r.ok ? r.arrayBuffer() : null; }, function () { return null; }).then(function (b) {
    var img = b ? new Uint8Array(b) : null, c = function (v, s, f) { return { v: v, s: s, f: f }; }, sheet, name;
    if (email) {
      var x = l[0], i = shInfo(x.p), L = pyLines(x), z = 5 + L.length;
      name = 'تقفيلة مرتب ' + SH.month + ' ' + x.p.name;
      sheet = { name: shTab(x.p.name, {}), widths: [30, 36, 18, 18], heights: { 0: 108, 1: 26 }, img: img, imgCols: 4, fit: true, merges: ['A1:D1', 'A2:D2', 'A3:B3', 'C3:D3', 'A' + (z + 1) + ':B' + (z + 1), 'C' + (z + 1) + ':D' + (z + 1), 'A' + (z + 3) + ':B' + (z + 3), 'C' + (z + 3) + ':D' + (z + 3)],
        rows: [[], [c('تقفيلة مرتب — ' + shMonthAr(SH.month), 'title')], [c('الاسم: ' + x.p.name, 'name'), '', c([i.job, i.dept].filter(Boolean).join(' — '), 'name')], [], ['البند', 'البيان', 'إضافة', 'خصم'].map(function (t) { return c(t, 'head'); })]
          .concat(L.map(function (r) { return [c(r[0], 'cell'), c(r[1], 'cell'), c(r[3] > 0 ? r[2] : '', 'money'), c(r[3] < 0 ? r[2] : '', 'money')]; }), [[c('صافي المرتب (جنيه)', 'label'), c('', 'label'), c(x.net, 'sumMoney', 'SUM(C6:C' + z + ')-SUM(D6:D' + z + ')'), c('', 'sumMoney')], [], [c('مدير الإدارة المالية', 'name'), '', c('مدير إدارة الموارد البشرية', 'name')]]) };
    } else {
      var a = 6, e = a + l.length - 1, t = pySum(l), K = 'EFGHIJKLMN'.split('');
      name = 'كشف مرتبات ' + SH.month + ' ' + pyScope();
      sheet = { name: 'كشف المرتبات', widths: [5, 28, 22, 30, 13, 12, 12, 12, 12, 12, 12, 12, 12, 14], heights: { 0: 270, 1: 26, 4: 30 }, img: img, imgCols: 14, fit: true, wide: true, merges: ['A1:N1', 'A2:N2', 'A3:N3', 'A' + (e + 1) + ':D' + (e + 1), 'A' + (e + 3) + ':G' + (e + 3), 'H' + (e + 3) + ':N' + (e + 3)],
        rows: [[], [c('كشف مرتبات — ' + shMonthAr(SH.month), 'title')], [c(pyScope() + ' — المبالغ بالجنيه المصري', 'name')], [], ['م', 'الموظف', 'الوظيفة', 'الإدارة'].concat(PY_COLS.map(function (k) { return k[1]; })).map(function (h) { return c(h, 'head'); })]
          .concat(l.map(function (x, n) { var i = shInfo(x.p), q = a + n; return [c(n + 1, 'cell'), c(x.p.name, 'cell'), c(i.job, 'cell'), c(i.dept, 'cell')].concat(PY_COLS.map(function (k) { return c(x.has || k[0] === 'net' ? x[k[0]] : '', 'money', k[0] === 'net' ? 'E' + q + '-F' + q + '-G' + q + '-H' + q + '+I' + q + '+J' + q + '+K' + q + '-L' + q + '-M' + q : ''); })); }),
            [[c('الإجمالي', 'label'), c('', 'label'), c('', 'label'), c('', 'label')].concat(PY_COLS.map(function (k, n) { return c(t[k[0]], 'sumMoney', 'SUM(' + K[n] + a + ':' + K[n] + e + ')'); })), [], [c('مدير الإدارة المالية', 'name'), '', '', '', '', '', '', c('مدير إدارة الموارد البشرية', 'name')]]) };
    }
    saveFile(xlsxBlob([sheet]), safeFile(name) + '.xlsx'); done(); toast('✔ الملف اتحمّل', 3000);
  }).catch(fail);
}
