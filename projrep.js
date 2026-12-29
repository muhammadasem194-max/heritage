/**
 * تقارير المشروع (من كارت المشروع في «المشروعات»): لمدير المشروع، ورئيس القطاع، والـ Super Admin.
 * نوع جديد من التقارير = سطر في PR_TYPES ودالة بترسمه جوه prBody.
 */
var PR_TYPES = [
  { id: 'force', title: 'قوة العمل اليومية', fn: function () { prForce(); } },
  { id: 'works', title: 'متابعة الأعمال', fn: function () { prWorks(); } },
  { id: 'sched', title: 'البرنامج الزمني', fn: function () { prSched(); } },
  { id: 'drive', title: 'رفع على الدرايف', fn: function () { prDrive(); } }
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
/** رئيس الإدارة الهندسية (أدمن engineering). */
function engHead() { return isSuper() || adminDepts().indexOf('engineering') >= 0; }
function canProjRep(pid) { return techAll() || prMay(pid); }
/** صاحب التقرير الأصلي: هو اللي بيرفع على الدرايف. عضو المجلس بيشوف التقارير بس. */
function prMay(pid) { return SB.signedIn() && (sectorHead() || engHead() || !!(PROF && PROF.status === 'active' && (PROF.projects || []).some(function (p) { return p.id === pid && p.role === 'manager'; })) || prRepAcc(pid)); }
/** اتفتحتله «تقارير المشروع» من تبويب الصلاحيات. */
function prRepAcc(pid) { try { return typeof vMyAcc === 'function' && window.V && V.d &&!!(PROF && PROF.status === 'active') && +vMyAcc(pid).rep === 1; } catch (e) { return false; } }
function openPrep(pid) { PR = prNew(); PR.pid = pid; S.view = 'prep'; render(); }
function prRR() { var y = window.scrollY; renderPrep(); window.scrollTo(0, y); }
function prProject() { return S.projects.filter(function (p) { return p.id === PR.pid; })[0]; }
/** «متابعة الأعمال» لأصحاب صور التوثيق (المكتب الفني والإدارة الهندسية)، و«قوة العمل» لمدير المشروع. التصدير والرفع على الدرايف بنفس الكلام. */
function prPh() { return vR.tab(PR.pid, 'photos') > 0; }
function prOk(k) { return k === 'drive' ? prMay(PR.pid) : k === 'works' ? prPh() : k !== 'force' || vPres(PR.pid); }
function prTypes() { return PR_TYPES.filter(function (t) { return prOk(t.id); }); }
function renderPrep() {
  if (!canProjRep(PR.pid)) { $('app').innerHTML = '<div class="empty">تقارير المشروع لمدير المشروع ورئيس القطاع ورئيس الإدارة الهندسية، واللي اتفتحتله من تبويب «الصلاحيات».</div>'; return; }
  if (!secReady()) return;
  var p = prProject(); if (!p) { $('app').innerHTML = '<div class="empty">المشروع ده مش موجود.</div>'; return; }
  if (!prOk(PR.tab)) PR.tab = prTypes()[0].id;
  $('app').innerHTML = '<div class="card no-print"><h2 class="nt" style="margin:0">' + esc(p.name) + '</h2>' + (p.site ? '<div class="muted nt">' + esc(p.site) + '</div>' : '') + '</div>' +
    '<div class="tabs no-print">' + prTypes().map(function (t) { return '<button class="' + (PR.tab === t.id ? 'on' : '') + '" onclick="PR.tab=\'' + t.id + '\';prRR()">' + t.title + '</button>'; }).join('') + '</div><div id="prBody"></div>';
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
  (SEC.people || []).forEach(function (u) {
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

// ---------- البرنامج الزمني: المخطط لحد تاريخ التقرير قصاد المنفذ، حسب التعاقدي أو الفعلي ----------
/** PR.qm = 'c' (المنفذة ÷ التعاقدية) أو 'a' (المنفذة ÷ الفعلية). PR.sd = تاريخ التقرير (بيأثر على المخطط والتأخير؛ المنفذ هو آخر كمية متسجلة). */
function prSchedCalc() {
  var pid = PR.pid, m = PR.qm || vQMode(), D = PR.sd || today();
  var acts = vAll('act').filter(function (a) { return a.project === pid; }).sort(vActCmp);
  var pct = function (a) {
    var p = vActBoqPct(a, m, D); if (p != null) return p; // نصيب النشاط من منفذ البند (لو البند عليه أكتر من نشاط)
    if (!a.total) return 0;
    return Math.min(100, vActMeas(a, D) / a.total * 100);
  };
  // المخطط والتأخير بيحسبوا الزيادة في الكمية الفعلية عن التعاقدية على مدة إضافية (vActExt في v36-proj.js)
  var l = acts.map(function (a) {
    var x = { a: a, pc: pct(a), pl: vActPlan(a, D, m), ext: vActExt(a) };
    x.late = vActLate(a, D, m, x.pc);
    x.st = a.status === 'مكتمل' || x.pc >= vActFull(a, m) - 1e-6 ? 'done' : x.late ? 'late' : x.pc > 0 || a.status === 'قيد التنفيذ' ? 'run' : 'wait';
    return x;
  });
  var w = function (x) { return Math.max(1, vDays(x.a.start || D, x.a.end || D)); }, tw = vSum(l, w) || 1;
  return { l: l, m: m, D: D, plan: vSum(l, function (x) { return Math.min(100, x.pl) * w(x); }) / tw, act: vSum(l, function (x) { return Math.min(100, x.pc) * w(x); }) / tw, // البند اللي عدّى التعاقدي بيتحسب في المشروع 100% بس
    n: { done: l.filter(function (x) { return x.st === 'done'; }).length, run: l.filter(function (x) { return x.st === 'run'; }).length, late: l.filter(function (x) { return x.st === 'late'; }).length, wait: l.filter(function (x) { return x.st === 'wait'; }).length } };
}
/** عنوان المنفذ: منفذة البنود مالهاش تاريخ (آخر قيمة بس)، فلو التقرير لفترة فاتت لازم يتقال إن المنفذ لحد يوم الرفع. الكميات المعتمدة للأنشطة بتتحسب لحد تاريخ التقرير. */
function prActLbl(c) { return c.D < today() ? 'المنفذ (لحد تاريخ الرفع ' + fmtD(today()) + ')' : 'المنفذ'; }
/** البنود اللي كميتها الفعلية أكبر من التعاقدية، أو ليها مدة إضافية معتمدة: [[النشاط، البند، التعاقدي، الفعلي، الزيادة، المحسوبة، المعتمدة، النهاية الأصلية، المعدّلة]]. */
function prExtRows(c) {
  return c.l.filter(function (x) { return x.ext.more || x.ext.man != null && x.ext.man > 0; }).map(function (x) {
    var e = x.ext, u = x.a.unit || '';
    return [x.a.name, x.a.boq || '', vNum0(e.q) + ' ' + u, vNum0(e.t) + ' ' + u, e.more ? vNum0(e.more) + ' ' + u : '—', e.auto ? e.auto + ' يوم' : '—', e.man != null ? e.man + ' يوم' : '—', x.a.end ? fmtD(x.a.end) : '', e.end ? fmtD(e.end) : ''];
  });
}
var PR_EXT_HEADS = ['النشاط', 'البند', 'التعاقدي', 'الفعلي', 'الزيادة', 'المدة المحسوبة', 'المدة المعتمدة', 'النهاية الأصلية', 'النهاية المعدّلة'];
function prExtMax(c) { return c.l.reduce(function (n, x) { return Math.max(n, x.ext.days || 0); }, 0); }
function prSchedMode(m) { return m === 'a' ? 'حسب الكمية الفعلية (المنفذة ÷ الفعلية)' : 'حسب الكمية التعاقدية (المنفذة ÷ التعاقدية)'; }
function prSDay(d) { if (!d) d = today(); PR.sd = d; prRR(); }
function prSched() {
  if (typeof vAll !== 'function' || !vDb()) { $('prBody').innerHTML = '<div class="empty">بحمّل البرنامج الزمني…</div>'; return; }
  if (!PR.qm) PR.qm = vQMode(); if (!PR.sd) PR.sd = today();
  var c = prSchedCalc(), r = function (v) { return Math.round(v); }, diff = r(c.act) - r(c.plan);
  var top = '<div class="card no-print"><div class="vsw" style="margin-bottom:10px">' + [['c', 'حسب التعاقدي', 'المنفذة ÷ الكمية التعاقدية'], ['a', 'حسب الفعلي', 'المنفذة ÷ الكمية الفعلية']].map(function (t) { return '<button class="' + (c.m === t[0] ? 'on' : '') + '" onclick="PR.qm=\'' + t[0] + '\';prRR()"><span><b>' + t[1] + '</b><small>' + t[2] + '</small></span></button>'; }).join('') + '</div>' +
    '<label>تاريخ التقرير</label><input type="date" data-q value="' + c.D + '" onchange="prSDay(this.value)">' +
    '<div class="muted" style="margin-top:6px">التاريخ بيحدد المخطط والتأخير. منفذ البنود هو آخر كمية متسجلة (لحد تاريخ الرفع، مش لحد تاريخ التقرير)، والكميات المعتمدة للأنشطة بتتحسب لحد تاريخ التقرير.</div>' + (typeof vBqWarn === 'function' ? vBqWarn() : '') +
    (c.l.length ? '<div class="row" style="margin-top:10px"><button class="btn grow" onclick="prSchedPdf()">🖨 طباعة PDF</button><button class="btn secondary grow" onclick="prSchedXlsx()">⬇ Excel</button></div>' : '') + '</div>';
  if (!c.l.length) { $('prBody').innerHTML = top + '<div class="empty">مفيش أنشطة في البرنامج الزمني للمشروع ده.</div>'; return; }
  var kpi = vKpi([['المخطط لحد ' + fmtD(c.D), r(c.plan) + '%', 'calendar'], [prActLbl(c), r(c.act) + '%', 'check'], ['الفرق', (diff > 0 ? '+' : '') + diff + '%', 'chart', '', diff < 0 ? 'bad' : ''], ['الأنشطة', c.l.length, 'layers', '', '', c.n.done + ' خلصت · ' + c.n.run + ' شغالة · ' + c.n.late + ' متأخرة · ' + c.n.wait + ' لسه']]);
  var rows = c.l.map(function (x) {
    var a = x.a, d = r(x.pc) - r(x.pl);
    return { go: 'act/' + a.id, c: ['<span class="code" dir="ltr">' + esc(vActCode(a.note)) + '</span>', '<b class="nt">' + esc(a.name) + '</b>', '<span class="nt">' + esc(a.area || '') + '</span>', '<span class="code" dir="ltr">' + esc(a.boq || '') + '</span>', a.start ? fmtD(a.start) : '', a.end ? fmtD(a.end) : '', r(x.pl) + '%', '<span class="vpw">' + vPct(x.pc, x.late ? 'bad' : '') + '<b class="nt">' + r(x.pc) + '%</b></span>', '<b style="color:' + (d < 0 ? 'var(--bad,#b3261e)' : 'inherit') + '">' + (d > 0 ? '+' : '') + d + '%</b>', vB(a.status) + (x.late ? ' ' + vB('متأخر') : '')] };
  });
  var ex = prExtRows(c);
  $('prBody').innerHTML = top + '<div class="card"><div class="muted" style="margin-bottom:8px">' + prSchedMode(c.m) + '</div>' + kpi + vTable(['الكود', 'النشاط', 'المكان', 'البند', 'البداية', 'النهاية', 'المخطط', 'المنفذ', 'الفرق', 'الحالة'], rows) + '</div>' +
    (ex.length ? '<div class="card"><h2 style="margin-top:0">المدة الإضافية المستحقة (زيادة الكميات)</h2><div class="muted" style="margin-bottom:8px">الزيادة في الكمية الفعلية عن التعاقدية ليها مدة زيادة بنفس معدل الإنتاج المخطط، والتأخير بيتحسب على النهاية المعدّلة. لو الاستشاري اعتمد مدة تانية، اكتبها في النشاط («مدة إضافية معتمدة»). أكبر مدة: <b>' + prExtMax(c) + ' يوم</b>.</div>' +
      vTable(PR_EXT_HEADS, ex.map(function (r) { return { c: r.map(function (v, i) { return '<span class="nt">' + esc(v) + '</span>'; }) }; })) + '</div>' : '');
}
function prSchedPdf(blob) { // blob = يرجّع ملف PDF بدل الطباعة
  var c = prSchedCalc(), p = prProject(), r = function (v) { return Math.round(v); }, T = function (v) { return esc(String(v == null ? '' : v)); };
  var a = c.l.reduce(function (m, x) { return x.a.start && x.a.start < m ? x.a.start : m; }, '9'), b = vActLast(c.l, function (x) { return x.a; }), n = Math.max(1, vDays(a, b)), pos = function (d) { return Math.max(0, Math.min(100, vDays(a, d) / n * 100)); };
  var rows = c.l.map(function (x) {
    var t = x.a, d = r(x.pc) - r(x.pl), cls = x.st === 'done' ? 'ok' : x.late ? 'late' : '', xb = vActBar(t, x.pc, c.m, pos, cls), bar = t.start && t.end ? '<div class="lh-bar"><b class="' + cls + '" style="inset-inline-start:' + pos(t.start) + '%;width:' + Math.max(1.5, pos(t.end) - pos(t.start)) + '%"><em style="width:' + xb.fill + '%"></em></b>' + xb.ext + (c.D >= a && c.D <= b ? '<u style="inset-inline-start:' + pos(c.D) + '%"></u>' : '') + '</div>' : '';
    return '<tr' + (x.late ? ' class="off"' : '') + '><td dir="ltr">' + T(vActCode(t.note)) + '</td><td class="t">' + T(t.name) + '</td><td>' + T(t.area) + '</td><td dir="ltr">' + T(t.boq) + '</td><td>' + (t.start ? fmtD(t.start) : '') + '</td><td>' + (t.end ? fmtD(t.end) : '') + '</td><td class="gb">' + bar + '</td><td>' + r(x.pl) + '%</td><td><b>' + r(x.pc) + '%</b></td><td><b>' + (d > 0 ? '+' : '') + d + '%</b></td><td>' + T(t.status) + (x.late ? ' · متأخر' : '') + '</td></tr>';
  });
  var diff = r(c.act) - r(c.plan);
  return vLhTable({ blob: blob, title: 'البرنامج الزمني — المخطط والمنفذ', file: 'البرنامج الزمني ' + (p.name || '') + ' ' + c.D,
    who: '<span>المشروع: <b>' + esc(p.name) + '</b></span><span>حتى: <b>' + fmtD(c.D) + '</b></span><span>المخطط: <b>' + r(c.plan) + '%</b></span><span>' + prActLbl(c) + ': <b>' + r(c.act) + '%</b></span><span>الفرق: <b>' + (diff > 0 ? '+' : '') + diff + '%</b></span><span>متأخر: <b>' + c.n.late + '</b> من ' + c.l.length + '</span>',
    heads: ['الكود', 'النشاط', 'المكان', 'بند المقايسة', 'البداية', 'النهاية', 'الخط الزمني <small>(' + fmtD(a) + ' ← ' + fmtD(b) + ')</small>', 'المخطط', 'المنفذ', 'الفرق', 'الحالة'], rows: rows,
    note: 'الإنجاز ' + prSchedMode(c.m) + '. المخطط محسوب لحد ' + fmtD(c.D) + ' بالتوزيع على مدة كل نشاط' + (prExtRows(c).length ? ' (والزيادة في الكميات الفعلية عن التعاقدية على مدة إضافية: ' + prExtRows(c).map(function (r) { return r[0] + ' ' + (r[6] !== '—' ? r[6] + ' معتمدة' : r[5]) + ' لحد ' + r[8]; }).join('، ') + ')' : '') + '، والمنفذ للبنود هو آخر كمية متسجلة لحد تاريخ الرفع ' + fmtD(today()) + (c.D < today() ? ' (مش لحد ' + fmtD(c.D) + '، لأن الكميات المنفذة مالهاش تاريخ)' : '') + '، والكميات المعتمدة للأنشطة لحد تاريخ التقرير. الجزء الغامق في الخط الزمني هو المنفذ، والأحمر متأخر، والخط الرأسي هو تاريخ التقرير، والجزء المتقطع بعد الشريط هو المدة الإضافية لزيادة الكميات. ' + c.l.length + ' نشاط.' });
}
function prSchedXlsx() {
  var c = prSchedCalc(), p = prProject(), r = function (v) { return Math.round(v); };
  vCsv('البرنامج الزمني ' + (p.name || '') + ' ' + c.D, ['الكود', 'النشاط', 'المكان', 'بند المقايسة', 'البداية', 'النهاية', 'المخطط %', prActLbl(c) + ' %', 'الفرق %', 'الحالة'], c.l.map(function (x) {
    var t = x.a; return [vActCode(t.note), t.name, t.area || '', t.boq || '', t.start || '', t.end || '', r(x.pl), r(x.pc), r(x.pc) - r(x.pl), (t.status || '') + (x.late ? ' · متأخر' : '')];
  }).concat([[], ['الإجمالي (' + prSchedMode(c.m) + ')', '', '', '', '', fmtD(c.D), r(c.plan), r(c.act), r(c.act) - r(c.plan), c.n.late + ' متأخر من ' + c.l.length]])
    .concat(prExtRows(c).length ? [[], ['المدة الإضافية المستحقة (زيادة الكميات)'], PR_EXT_HEADS].concat(prExtRows(c)) : []));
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

// ---------- رفع التقارير على الدرايف: أسبوع أو شهر لحد اليوم المختار ----------
/** الأسبوعي = 7 أيام آخرها اليوم المختار. الشهري = من بعد نفس اليوم في الشهر اللي قبله لحد اليوم المختار. */
function prDrvPeriod(k, d) {
  if (k !== 'm') return { from: addDays(d, -6), to: d };
  var y = +d.slice(0, 4), m = +d.slice(5, 7) - 1, day = +d.slice(8, 10), last = new Date(y, m, 0).getDate();
  return { from: addDays(ymd(new Date(y, m - 1, Math.min(day, last))), 1), to: d };
}
/** التقارير اللي ينفع تترفع، واللي متعلّم عليها. */
var PR_DRV = ['works', 'sched', 'force'];
function prDrvL() { return PR_DRV.filter(prOk); }
function prDrvPicked() { return prDrvL().filter(function (k) { return PR.dsel && PR.dsel[k]; }); }
function prDrvAll() { var on = prDrvPicked().length < prDrvL().length; prDrvL().forEach(function (k) { PR.dsel[k] = on; }); prRR(); }
function prDDay(d) { if (!d || d > today()) d = today(); PR.dd = d; PR.dres = null; prRR(); }
function prDrive() {
  if (!PR.dk) PR.dk = 'w'; if (!PR.dd) PR.dd = today(); if (!PR.dsel) PR.dsel = { works: true, sched: true, force: true };
  var p = prProject(), per = prDrvPeriod(PR.dk, PR.dd), sch = typeof vAll === 'function' && vDb();
  PR_DRV.forEach(function (k) { if (!prOk(k)) PR.dsel[k] = false; });
  var h = '<div class="card no-print"><h2 style="margin-top:0">⬆ رفع التقارير على الدرايف</h2><div class="row">' + [['w', 'أسبوعي'], ['m', 'شهري']].map(function (t) {
    return '<button class="btn small ' + (PR.dk === t[0] ? '' : 'ghost') + '" onclick="PR.dk=\'' + t[0] + '\';PR.dres=null;prRR()">' + t[1] + '</button>'; }).join('') + '</div>' +
    '<label>' + (PR.dk === 'm' ? 'آخر يوم في الشهر اللي عايزه' : 'آخر يوم في الأسبوع اللي عايزه') + '</label>' + prDayHtml(PR.dd, 'prDDay') +
    '<div class="alert" style="margin-top:10px"><span>الفترة</span>: <b>' + fmtDate(per.from) + ' ← ' + fmtDate(per.to) + '</b></div>' +
    '<div class="row"><div class="muted grow">اختار التقارير اللي عايز ترفعها (ملفات PDF):</div><button class="btn ghost small" onclick="prDrvAll()">' + (prDrvPicked().length === prDrvL().length ? 'شيل الكل' : 'اختار الكل') + '</button></div>' +
    [['works', 'متابعة الأعمال بالصور' + (p.during ? '' : ' <b>(التوثيق أثناء الأعمال لسه ما بدأش، فمش هيطلع)</b>')],
      ['sched', '<span>البرنامج الزمني A3 لحد</span> ' + fmtDate(per.to) + ' (<span>' + prSchedMode(PR.qm || (sch ? vQMode() : 'c')) + '</span>)'],
      ['force', 'قوة العمل لكل يوم في الفترة']].filter(function (t) { return prOk(t[0]); }).map(function (t) {
      return '<label class="row" style="margin-top:6px"><input type="checkbox" style="width:auto"' + (PR.dsel[t[0]] ? ' checked' : '') + ' onchange="PR.dsel[\'' + t[0] + '\']=this.checked;prRR()"> <span class="muted">' + t[1] + '</span></label>';
    }).join('') +
    '<div class="muted" style="margin-top:6px"><span>مكانهم في فولدر المشروع:</span> <span class="nt">التقارير / ' + (PR.dk === 'm' ? 'شهري' : 'أسبوعي') + ' / ' + per.from + ' إلى ' + per.to + '</span>. <span>لو رفعت نفس الفترة تاني، الملفات القديمة بتتبدّل.</span></div>' +
    (typeof vBqWarn === 'function' ? vBqWarn() : '') + '<button class="btn block" style="margin-top:10px" onclick="prDriveGo()"' + (typeof V !== 'undefined' && V.bqErr ? ' disabled' : '') + '>⬆ ' + (prDrvPicked().length === prDrvL().length ? 'رفع الكل على الدرايف' : 'رفع المختار على الدرايف (' + prDrvPicked().length + ')') + '</button></div>' + prRemHtml();
  var r = PR.dres;
  if (r) h += '<div class="card">' + (r.ok.length ? '<div class="alert ok">✔ <span>اترفعوا</span>: ' + r.ok.map(esc).join('، ') + '</div>' : '') +
    r.bad.map(function (e) { return '<div class="alert err">✕ ' + esc(e) + '</div>'; }).join('') +
    r.skip.map(function (e) { return '<div class="alert warn">' + esc(e) + '</div>'; }).join('') +
    (r.url ? '<a class="btn secondary block" target="_blank" rel="noopener" href="' + esc(r.url) + '">📂 افتح الفولدر على الدرايف</a>' : '') + '</div>';
  $('prBody').innerHTML = h + '<div id="prDrvBox" style="position:fixed;left:0;top:0;width:700px;visibility:hidden;pointer-events:none;z-index:-1"></div>';
}
// ---------- تذكير رفع التقارير (phase24): إشعار لرئيس الإدارة الهندسية بس ----------
var PR_DOW = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
function prRemHtml() {
  var r = PR.rem;
  if (r === undefined) {
    PR.rem = null; var pr = PR;
    SB.rpc('report_remind_get', { p_project: PR.pid }).then(function (x) { if (PR !== pr) return; PR.rem = x || false; if (S.view === 'prep' && PR.tab === 'drive') prRR(); },
      function (e) { if (PR !== pr) return; PR.rem = false; if (/^AUTH:/.test(e.message)) fail(e); });
    return '';
  }
  if (!r) return '';
  var ed = !!r.can_edit, dis = ed ? '' : ' disabled';
  var w = '<label class="row" style="gap:6px"><input type="checkbox" id="rmWOn"' + (r.w_on ? ' checked' : '') + dis + '> <b>التذكير الأسبوعي</b></label>' +
    '<div class="row" style="gap:8px"><select id="rmWDow" class="grow"' + dis + '>' + PR_DOW.map(function (d, i) { return '<option value="' + i + '"' + (+r.w_dow === i ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select>' +
    '<input type="time" id="rmWTime" class="grow" value="' + esc(r.w_time) + '"' + dis + '></div>';
  var m = '<label class="row" style="gap:6px;margin-top:10px"><input type="checkbox" id="rmMOn"' + (r.m_on ? ' checked' : '') + dis + '> <b>التذكير الشهري</b></label>' +
    '<div class="row" style="gap:8px"><select id="rmMDay" class="grow"' + dis + '>' + Array.apply(null, Array(31)).map(function (x, i) { return '<option value="' + (i + 1) + '"' + (+r.m_day === i + 1 ? ' selected' : '') + '>' + (i + 1) + '</option>'; }).join('') + '</select>' +
    '<input type="time" id="rmMTime" class="grow" value="' + esc(r.m_time) + '"' + dis + '></div>';
  return '<div class="card no-print"><h2 style="margin-top:0">🔔 التذكير</h2><div class="muted" style="margin-bottom:8px">إشعار على الموبايل لرئيس الإدارة الهندسية في الميعاد ده علشان يرفع التقارير. لو الشهر أقصر من اليوم المختار، التذكير بيوصل آخر يوم في الشهر.</div>' + w + m +
    (ed ? '<button class="btn secondary block" style="margin-top:10px" onclick="prRemSave()">حفظ التذكير</button>' : '<div class="muted" style="margin-top:8px">رئيس الإدارة الهندسية بس اللي يغيّر الميعاد.</div>') + '</div>';
}
function prRemSave() {
  var t = function (id) { return $(id).value || '16:45'; };
  var p = { w_on: $('rmWOn').checked, w_dow: +$('rmWDow').value, w_time: t('rmWTime'), m_on: $('rmMOn').checked, m_day: +$('rmMDay').value, m_time: t('rmMTime') };
  busy('بحفظ التذكير…');
  SB.rpc('report_remind_set', { p_project: PR.pid, p: p }).then(function () { done(); PR.rem = Object.assign({}, PR.rem, p); toast('✔ اتحفظ التذكير', 3000); prRR(); }).catch(fail);
}
/** الإشعار بيفتح x:prep/<المشروع>/<w|m>: تبويب «رفع على الدرايف» للمشروع ده، والأسبوعي أو الشهري متختار. */
function prFromNotif(pid, k) {
  var open = function () { openPrep(pid); PR.tab = 'drive'; PR.dk = k === 'm' ? 'm' : 'w'; render(); };
  if (S.projects && S.projects.some(function (p) { return p.id === pid; })) return open();
  busy(); api('listProjects').then(function (l) { S.projects = l; S.projectsLoaded = true; done(); open(); }).catch(fail);
}
/** بيستنى صور التقرير (ويعيد اللي فشل مرة). بيرجّع عدد الصور اللي ما وصلتش. */
function prImgWait(box) {
  var t0 = Date.now(), last = -1, again = false;
  function ok(i) { return !!i.getAttribute('src') && i.complete && i.naturalWidth > 0; }
  function bad(i) { return !!i.getAttribute('data-failed') || !!i.getAttribute('src') && i.complete && !i.naturalWidth; }
  loadImages();
  return new Promise(function (res) {
    (function wait() {
      var l = [].slice.call(box.querySelectorAll('img[data-fid]')), n = l.filter(ok).length, left = l.filter(function (i) { return !ok(i); }), failed = left.filter(bad);
      if (!left.length) return res(0);
      if (n !== last) { last = n; t0 = Date.now(); }
      busy('بجهّز صور متابعة الأعمال… ' + n + ' / ' + l.length);
      if (left.length > failed.length && Date.now() - t0 < PRINT_STALL) return setTimeout(wait, 300);
      if (left.length === failed.length && !again) {
        again = true; failed.forEach(function (i) { ['data-loading', 'data-failed', 'src'].forEach(function (k) { i.removeAttribute(k); }); i.setAttribute('data-fresh', '1'); });
        last = -1; t0 = Date.now(); loadImages(); return setTimeout(wait, 300);
      }
      res(left.length);
    })();
  });
}
/** قوة العمل لكل يوم في الفترة: الموظفين اللي سجّلوا حضور في موقع المشروع، والعمال من العمالة اليومية. */
function prForceRange(per) {
  var days = [], d = per.from, pid = PR.pid, out = {}, k = 0;
  while (d <= per.to && d <= today()) { days.push(d); d = addDays(d, 1); }
  var soft = function (e) { if (/^AUTH:/.test(e.message)) throw e; return { err: e.message }; };
  function next() {
    if (k >= days.length) return Promise.resolve();
    var day = days[k++]; busy('بحمّل قوة العمل… ' + k + ' / ' + days.length);
    return Promise.all([ATT.call('projectDay', { project: pid, date: day }).catch(soft), SB.rpc('labor_day', { p_project: pid, p_day: day }).catch(soft)])
      .then(function (r) { out[day] = { att: r[0] || {}, labor: r[1] || {} }; }).then(next);
  }
  return Promise.all([next(), next(), next()]).then(function () {
    var tr = {}, rows = [], sumS = 0, sumW = 0, nW = 0, attErr = '', noSite = false;
    days.forEach(function (day) {
      var a = out[day].att, lb = out[day].labor, ws = lb.workers || [], known = !a.err && (a.sites || []).length;
      if (a.err) attErr = a.err; else if (!(a.sites || []).length) noSite = true;
      // يوميات العمال: يوم كامل 1 ونص يوم 0.5 (laborVal) في كل الأرقام، ومن الأيام اللي اتسجّلت بس
      var st = known ? (a.people || []).length : null, wv = lb.saved ? prR1(ws.reduce(function (n, w) { return n + laborVal(w); }, 0)) : 0; sumS += st || 0; sumW += wv; if (lb.saved) nW++;
      if (lb.saved) ws.forEach(function (w) { var t = w.j || 'من غير مهنة'; tr[t] = prR1((tr[t] || 0) + laborVal(w)); });
      rows.push([fmtDate(day), st == null ? '—' : st, lb.err ? '—' : lb.saved ? wv : '—', st == null && !lb.saved ? '—' : prR1((st || 0) + wv), lb.err ? esc(lb.err) : !lb.saved ? 'العمالة ما اتسجّلتش' : esc(lb.note || '')]);
    });
    var trades = Object.keys(tr).map(function (t) { return [esc(t), tr[t]]; }).sort(function (x, y) { return y[1] - x[1]; }), n = days.length || 1;
    var title = 'تقرير قوة العمل — ' + (PR.dk === 'm' ? 'شهري' : 'أسبوعي');
    return '<div class="rep">' + prHead(title, fmtDate(per.from) + ' ← ' + fmtDate(per.to)) +
      (attErr ? '<div class="alert warn"><span>حضور الموظفين ما اتحمّلش</span>: ' + esc(attErr) + '</div>' : noSite ? '<div class="alert warn">المشروع ده مش مربوط بموقع حضور، فعدد الموظفين مش ظاهر.</div>' : '') +
      rpStat([[days.length, 'يوم'], [Math.round(sumS / n * 10) / 10, 'متوسط الموظفين في اليوم'], [prR1(sumW / (nW || 1)), 'متوسط يوميات العمال في اليوم' + (nW < days.length ? ' (' + nW + ' يوم اتسجّل)' : '')], [prR1(sumS + sumW), 'إجمالي يوميات قوة العمل']]) +
      '<h2>كل يوم</h2>' + rpTable(['اليوم', 'موظفين حاضرين', 'يوميات العمال (نص اليوم = 0.5)', 'الإجمالي', 'ملاحظات'], rows) +
      '<h2>يوميات العمال بالمهنة</h2>' + (trades.length ? rpTable(['المهنة', 'يوميات (نص اليوم = 0.5)'], trades) : '<div class="muted">مفيش عمالة متسجلة في الفترة.</div>') + '</div>';
  });
}
function prR1(v) { return Math.round(v * 10) / 10; }
/** أقصى حجم لملف واحد بيترفع: رفع الدرايف المباشر لحد 5 ميجا، والسيرفر بيستلم الملف نص base64 (أكبر بالتلت). */
var PR_DRV_MAX = 4 * 1024 * 1024;
function prDriveGo() {
  if (typeof V !== 'undefined' && V.bqErr) return toast('الكميات الفعلية والمنفذة ما اتحمّلتش، فالتقارير هتطلع بأرقام غلط. دوس «جرّب تاني» الأول.', 5000);
  var pr = PR, p = prProject(), per = prDrvPeriod(PR.dk, PR.dd), files = [], res = { ok: [], bad: [], skip: [], url: '' }, tag = per.from + ' إلى ' + per.to;
  var nm = function (t) { return safeFile(t + ' ' + (p.name || '') + ' ' + tag).trim() + '.pdf'; };
  var add = function (name) { return function (b) { if (b) files.push({ name: name, blob: b }); }; };
  var oops = function (what) { return function (e) { if (/^AUTH:/.test(e.message)) throw e; res.bad.push(what + ': ' + e.message); }; };
  var want = {}; prDrvL().forEach(function (k) { want[k] = !PR.dsel || !!PR.dsel[k]; });
  if (!want.works && !want.sched && !want.force) return toast('اختار تقرير واحد على الأقل', 2500);
  busy('بجهّز التقارير…');
  // 1) متابعة الأعمال
  var step = !want.works ? Promise.resolve() : !p.during ? (res.skip.push('متابعة الأعمال ما طلعتش: التوثيق أثناء الأعمال لسه ما بدأش في المشروع ده.'), Promise.resolve())
    : (PR.proj ? Promise.resolve(PR.proj) : api('getProject', PR.pid).then(function (x) { PR.proj = x; return x; })).then(function (x) {
      S.project = x; var box = $('prDrvBox');
      box.innerHTML = worksHtml({ type: PR.dk === 'm' ? 'month' : 'week', from: per.from, to: per.to });
      return prImgWait(box).then(function (miss) {
        if (miss) res.skip.push('متابعة الأعمال: ' + miss + ' صورة ما اتحمّلتش وطلعت فاضية.');
        var html = box.innerHTML; box.innerHTML = '';
        return pdfSave(html, 'متابعة الأعمال', false, true, PR_DRV_MAX);
      }).then(function (parts) { // الصور كتير: الملف بيتقسم أجزاء علشان الرفع ما يفشلش
        parts.forEach(function (b, i) { add(nm('متابعة الأعمال' + (parts.length > 1 ? ' - جزء ' + (i + 1) + ' من ' + parts.length : '')))(b); });
      });
    }).catch(oops('متابعة الأعمال'));
  // 2) البرنامج الزمني لحد آخر يوم في الفترة
  if (want.sched) step = step.then(function () {
    if (!(typeof vAll === 'function' && vDb())) { res.skip.push('البرنامج الزمني ما طلعش: لسه بيتحمّل، جرّب تاني بعد ثواني.'); return; }
    var was = PR.sd; PR.sd = per.to;
    var c = prSchedCalc(); if (!c.l.length) { PR.sd = was; res.skip.push('البرنامج الزمني ما طلعش: مفيش أنشطة للمشروع ده.'); return; }
    var pr2 = prSchedPdf(true); PR.sd = was;
    return pr2.then(add(nm('البرنامج الزمني')));
  }).catch(oops('البرنامج الزمني'));
  // 3) قوة العمل
  if (want.force) step = step.then(function () { return prForceRange(per); }).then(function (html) { return pdfSave(html, 'قوة العمل', false, true); }).then(add(nm('قوة العمل'))).catch(oops('قوة العمل'));
  step.then(function () {
    if (!files.length) return;
    busy('برفع ' + files.length + ' ملف على الدرايف…');
    return api('saveReports', PR.pid, ['التقارير', PR.dk === 'm' ? 'شهري' : 'أسبوعي', tag], files).then(function (r) {
      res.url = r.url; res.bad = res.bad.concat(r.bad);
      files.forEach(function (f) { if (!r.bad.some(function (b) { return b.indexOf(f.name + ':') === 0; })) res.ok.push(f.name); });
    });
  }).then(function () {
    done(); if (PR !== pr) return; PR.dres = res; if (S.view === 'prep') prRR();
    if (res.ok.length) toast('✔ اترفع ' + res.ok.length + ' ملف على الدرايف', 4000);
  }).catch(function (e) { done(); fail(e); });
}
