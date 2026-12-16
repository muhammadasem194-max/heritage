/**
 * تقارير المشروع (من كارت المشروع في «المشروعات»): لمدير المشروع، ومدير القطاع، والـ Super Admin.
 * نوع جديد من التقارير = سطر في PR_TYPES ودالة بترسمه جوه prBody.
 */
var PR_TYPES = [
  { id: 'force', title: 'قوة العمل اليومية', fn: function () { prForce(); } },
  { id: 'works', title: 'متابعة الأعمال', fn: function () { prWorks(); } }
];
/** فئات قوة العمل بالترتيب. الموظف اللي في أكتر من إدارة بيتعد مرة واحدة، في أول فئة تنطبق عليه. */
var PR_CATS = [
  { t: 'مهندسين المكتب الفني', is: function (d) { return d === 'techoffice'; } },
  { t: 'فريق الترميم', is: function (d) { return d === 'restoration'; } },
  { t: 'مهندسين الموقع', is: function (d) { return d === 'siteeng'; } },
  { t: 'الإدارة الهندسية', is: isEng },
  { t: 'إدارة القطاع', is: function (d) { return d === 'projects'; } }
];
function prNew() { return { pid: '', tab: 'force', day: today(), data: null, proj: null, type: 'day', date: today(), month: today().slice(0, 7) }; }
var PR = { pid: '' };
function canProjRep(pid) { return SB.signedIn() && (sectorHead() || !!(PROF && PROF.status === 'active' && (PROF.projects || []).some(function (p) { return p.id === pid && p.role === 'manager'; }))); }
function openPrep(pid) { PR = prNew(); PR.pid = pid; S.view = 'prep'; render(); }
function prRR() { var y = window.scrollY; renderPrep(); window.scrollTo(0, y); }
function prProject() { return S.projects.filter(function (p) { return p.id === PR.pid; })[0]; }
function renderPrep() {
  if (!canProjRep(PR.pid)) { $('app').innerHTML = '<div class="empty">تقارير المشروع لمدير المشروع ومدير القطاع بس.</div>'; return; }
  if (!secReady()) return;
  var p = prProject(); if (!p) { $('app').innerHTML = '<div class="empty">المشروع ده مش موجود.</div>'; return; }
  $('app').innerHTML = '<div class="card no-print"><h2 class="nt" style="margin:0">' + esc(p.name) + '</h2>' + (p.site ? '<div class="muted nt">' + esc(p.site) + '</div>' : '') + '</div>' +
    '<div class="tabs no-print">' + PR_TYPES.map(function (t) { return '<button class="' + (PR.tab === t.id ? 'on' : '') + '" onclick="PR.tab=\'' + t.id + '\';prRR()">' + t.title + '</button>'; }).join('') + '</div><div id="prBody"></div>';
  PR_TYPES.filter(function (t) { return t.id === PR.tab; })[0].fn();
}
/** اختيار يوم بسهمين. set = اسم الدالة اللي بتاخد التاريخ الجديد. */
function prDayHtml(day, set) {
  var en = I18N.lang === 'en', last = day >= today();
  return '<div class="row"><button class="round" aria-label="اليوم اللي قبله" onclick="' + set + '(addDays(\'' + day + '\',-1))">' + ic(en ? 'left' : 'right') + '</button><input type="date" data-q class="grow" aria-label="التاريخ" max="' + today() + '" value="' + day + '" onchange="' + set + '(this.value)">' +
    '<button class="round" aria-label="اليوم اللي بعده"' + (last ? ' disabled style="opacity:.4"' : '') + ' onclick="' + set + '(addDays(\'' + day + '\',1))">' + ic(en ? 'right' : 'left') + '</button></div>';
}
function prHead(title, sub) { return '<div class="rep-head"><img src="logo-dark.svg" alt=""><div class="grow"><div class="muted">المرمم المصري — Egyrestorer</div><h1>' + title + '</h1><div><b class="nt">' + esc(prProject().name) + '</b></div><div class="muted">' + sub + '</div></div></div>'; }

// ---------- قوة العمل اليومية ----------
function prDay(d) { if (!d || d > today()) d = today(); PR.day = d; PR.data = null; prRR(); }
/** الموظفين: المتعيّنين (من حسابات الشركة) واللي سجّلوا حضورهم في موقع المشروع (من سيرفر الحضور). العمال: من العمالة اليومية. */
function prForce() {
  var top = '<div class="card no-print">' + prDayHtml(PR.day, 'prDay');
  if (!PR.data) {
    $('prBody').innerHTML = top + '</div>'; busy('بجهّز التقرير…');
    var pr = PR, day = PR.day, soft = function (e) { if (/^AUTH:/.test(e.message)) throw e; return { err: e.message }; };
    return Promise.all([ATT.call('projectDay', { project: PR.pid, date: day }).catch(soft), SB.rpc('labor_day', { p_project: PR.pid, p_day: day }).catch(soft)]).then(function (r) {
      done(); if (PR !== pr || PR.day !== day) return; PR.data = { att: r[0], labor: r[1] }; if (S.view === 'prep') prRR();
    }).catch(fail);
  }
  $('prBody').innerHTML = top + '<div class="row" style="margin-top:10px"><button class="btn grow" onclick="printPage(\'قوة العمل \' + prProject().name + \' \' + PR.day)">🖨 طباعة / PDF</button><button class="btn secondary grow" onclick="prForceXlsx()">⬇ Excel</button></div></div>' + prForceHtml(prForceCalc());
}
function prForceCalc() {
  var at = {}, seen = {}, a = PR.data.att, lb = PR.data.labor, cats = PR_CATS.map(function (c) { return { t: c.t, all: [] }; }), other = { t: 'إدارات تانية', all: [] }, visit = { t: 'حضروا من غير تعيين', all: [], guest: true };
  (a.people || []).forEach(function (x) { at[x.email] = x; });
  SEC.people.forEach(function (u) {
    var r = projRole(u, PR.pid); if (!r) return;
    var em = String(u.email).toLowerCase(), i = PR_CATS.map(function (c) { return u.departments.some(function (d) { return c.is(d.id); }); }).indexOf(true);
    seen[em] = 1; (i < 0 ? other : cats[i]).all.push({ n: secName(u), j: u.job_title || '', mgr: r === 'manager', at: at[em] });
  });
  (a.people || []).forEach(function (x) { if (!seen[x.email]) visit.all.push({ n: x.name, j: '', at: x }); });
  var ws = lb.workers || [], tr = {};
  ws.forEach(function (w) { var k = w.j || 'من غير مهنة', t = tr[k] = tr[k] || { t: k, n: 0, d: 0, h: 0, s: 0, names: [] }; t.n++; if (w.h) t.h++; else if (w.d !== false) t.d++; if (w.s) t.s++; t.names.push(w.n); });
  var g = cats.concat(other, visit).filter(function (c) { return c.all.length; });
  g.forEach(function (c) { c.here = c.all.filter(function (x) { return x.at; }); });
  return { groups: g, trades: Object.keys(tr).map(function (k) { return tr[k]; }).sort(function (x, y) { return y.n - x.n; }), staff: g.reduce(function (n, c) { return n + c.here.length; }, 0), assigned: g.reduce(function (n, c) { return n + (c.guest ? 0 : c.all.length); }, 0),
    workers: ws.length, saved: !!lb.saved, note: lb.note || '', attErr: a.err || '', noSite: !a.err && !(a.sites || []).length, labErr: lb.err || '' };
}
function prForceHtml(f) {
  var isT = PR.day === today(), known = !f.attErr && !f.noSite;
  var who = function (x) { return '<div class="lb-w"><div class="grow"><b class="nt">' + esc(x.n) + '</b>' + (x.mgr ? ' <span class="chip sel">مدير المشروع</span>' : '') + (x.j ? ' <small class="muted nt">' + esc(x.j) + '</small>' : '') + '</div>' +
    (x.at ? '<span class="chip stage-after"><span>حاضر</span> <span dir="ltr">' + esc(x.at.in) + (x.at.out ? ' – ' + esc(x.at.out) : '') + '</span></span>' : known ? '<span class="chip">ما سجّلش في الموقع</span>' : '') + '</div>'; };
  return '<div class="rep">' + prHead('تقرير قوة العمل اليومية', fmtDate(PR.day) + (isT ? ' · <span>لحد دلوقتي</span>' : '')) +
    (f.attErr ? '<div class="alert warn"><span>حضور الموظفين ما اتحمّلش</span>: ' + esc(f.attErr) + '</div>' : f.noSite ? '<div class="alert warn">المشروع ده مش مربوط بموقع حضور، فالظاهر هو المتعيّنين بس.</div>' : '') +
    (f.labErr ? '<div class="alert warn"><span>العمالة ما اتحمّلتش</span>: ' + esc(f.labErr) + '</div>' : !f.saved ? '<div class="alert warn">عمالة اليوم ده لسه ما اتسجّلتش.</div>' : '') +
    rpStat([[known ? f.staff + f.workers : '—', 'إجمالي قوة العمل'], [known ? f.staff : '—', 'موظف حاضر'], [f.assigned, 'موظف متعيّن'], [f.saved ? f.workers : '—', 'عامل']]) +
    '<h2>الموظفين</h2>' + (f.groups.length ? rpTable(['الفئة', 'المتعيّنين', 'الحاضرين في الموقع'], f.groups.map(function (c) { return ['<span>' + I18N.tr(c.t) + '</span>', c.guest ? 0 : c.all.length, known ? c.here.length : 0]; })) : '<div class="muted">لسه محدش متعيّن على المشروع.</div>') +
    '<h2>العمال</h2>' + (f.trades.length ? rpTable(['المهنة', 'العدد', 'يوم كامل', 'نص يوم', 'سهرة'], f.trades.map(function (t) { return [esc(t.t), t.n, t.d, t.h, t.s]; })) : '<div class="muted">' + (f.saved ? 'اتسجّل إن مفيش عمالة.' : 'مفيش أسماء متسجلة.') + '</div>') +
    (f.note ? '<div style="margin-top:8px"><span class="muted">ملاحظات</span>: <span class="nt">' + esc(f.note) + '</span></div>' : '') +
    (f.groups.length || f.trades.length ? '<h2>الأسماء</h2>' : '') + f.groups.map(function (c) { return '<h3>' + c.t + '</h3>' + c.all.map(who).join(''); }).join('') +
    f.trades.map(function (t) { return '<h3 class="nt">' + esc(t.t) + ' (' + t.n + ')</h3><div class="nt">' + t.names.map(esc).join('، ') + '</div>'; }).join('') + '</div>';
}
function prForceXlsx() {
  var f = prForceCalc(), p = prProject(), known = !f.attErr && !f.noSite, rows = [['تقرير قوة العمل اليومية — ' + p.name], [fmtD(PR.day)], [], ['الفئة', 'المتعيّنين', 'الحاضرين في الموقع']], heads = [0, 3];
  f.groups.forEach(function (c) { rows.push([c.t, c.guest ? 0 : c.all.length, known ? c.here.length : '']); });
  rows.push([]); heads.push(rows.length); rows.push(['المهنة', 'عدد العمال', 'يوم كامل', 'نص يوم', 'سهرة']);
  f.trades.forEach(function (t) { rows.push([t.t, t.n, t.d, t.h, t.s]); });
  rows.push([], ['إجمالي قوة العمل', known ? f.staff + f.workers : '']);
  var names = [['الفئة', 'الاسم', 'الوظيفة', 'الحضور', 'الانصراف']];
  f.groups.forEach(function (c) { c.all.forEach(function (x) { names.push([c.t, x.n, x.j, x.at ? x.at.in : '', x.at ? x.at.out : '']); }); });
  (PR.data.labor.workers || []).forEach(function (w) { names.push(['عامل', w.n, w.j || '', '', '']); });
  saveFile(xlsxBlob([{ name: 'قوة العمل', rows: rows, heads: heads, widths: [32, 14, 20, 10, 10] }, { name: 'الأسماء', rows: names, heads: [0], widths: [26, 32, 22, 11, 11] }]), 'قوة العمل ' + safeFile(p.name) + ' ' + PR.day + '.xlsx');
  toast('✔ الملف اتحمّل', 3000);
}

// ---------- متابعة الأعمال (من التوثيق أثناء الأعمال) ----------
function prWDay(d) { if (!d || d > today()) d = today(); PR.date = d; prRR(); }
function prWorks() {
  var p = prProject();
  if (!p.during) { $('prBody').innerHTML = '<div class="empty">التوثيق أثناء الأعمال لسه ما بدأش في المشروع ده. التقرير بيطلع منه أول ما يبدأ.</div>'; return; }
  if (!PR.proj) {
    var pr = PR; busy('بحمّل توثيق المشروع…');
    return api('getProject', PR.pid).then(function (x) { done(); if (PR !== pr) return; PR.proj = x; if (S.view === 'prep') prRR(); }).catch(fail);
  }
  S.project = PR.proj;
  var h = '<div class="card no-print"><div class="row">' + [['day', 'يومي'], ['week', 'أسبوعي'], ['month', 'شهري']].map(function (t) { return '<button class="btn small ' + (PR.type === t[0] ? '' : 'ghost') + '" onclick="PR.type=\'' + t[0] + '\';prRR()">' + t[1] + '</button>'; }).join('') + '</div>' +
    (PR.type === 'month' ? '<label>الشهر</label><input type="month" data-q max="' + today().slice(0, 7) + '" value="' + PR.month + '" onchange="PR.month=this.value||today().slice(0,7);prRR()">' : '<label>' + (PR.type === 'week' ? 'أي يوم في الأسبوع (الأسبوع من السبت للجمعة)' : 'اليوم') + '</label>' + prDayHtml(PR.date, 'prWDay')) +
    '<button class="btn block" style="margin-top:10px" onclick="printReport()">🖨 طباعة / PDF</button></div>';
  $('prBody').innerHTML = h + '<div id="report">' + worksHtml(PR) + '</div>';
  loadImages();
}
