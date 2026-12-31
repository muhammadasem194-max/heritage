/**
 * V36 — قطاع المشروعات: لوحة القطاع، ملف المشروع (10 تبويبات)، البرنامج الزمني، التقارير اليومية، الكميات، المستندات، الجودة والمعوقات، وبند المقايسة.
 * التوثيق الفوتوغرافي (قبل وأثناء الأعمال) والمقايسة والعمالة والمخالفات: شاشات وبيانات v35 نفسها.
 */
var VHOME_PR = [DEPT_AR.projects, 'sector'], VDEPS = ['restoration', 'siteeng', 'techoffice'];
var VPST = ['قيد التجهيز', 'قيد التنفيذ', 'متوقف', 'مكتمل'], VPRI = ['منخفضة', 'متوسطة', 'عالية'];

// ================= حسابات =================
function vDays(a, b) { return Math.round((new Date(b) - new Date(a)) / 864e5); }
// الكمية الفعلية والمنفذة لكل بند (phase24، بتتدخل باليد). النسبة على التعاقدية أو الفعلية حسب اختيار كل واحد (hc_qmode على جهازه).
function vQMode() { try { return localStorage.getItem('hc_qmode') === 'a' ? 'a' : 'c'; } catch (e) { return 'c'; } }
function vQModeSet(m) { try { localStorage.setItem('hc_qmode', m); } catch (e) { } V.c = null; vRR(); }
/** تحذير لو الكميات الفعلية والمنفذة ما اتحمّلتش (نسب الإنجاز ساعتها مش صح). */
function vBqWarn() { return V.bqErr ? '<div class="alert err no-print">⚠ <span>الكميات الفعلية والمنفذة ما اتحمّلتش، فنسب الإنجاز والكميات اللي ظاهرة مش كاملة. رفع التقارير متوقف لحد ما تتحمّل.</span> <small class="nt" dir="auto">(' + esc(V.bqErr) + ')</small> <button class="btn small" onclick="vBqRetry()">جرّب تاني</button></div>' : ''; }
function vBqRetry() { busy('بحمّل الكميات…'); vLoad(1).then(function () { done(); if (V.bqErr) toast('لسه ما اتحمّلتش: ' + V.bqErr, 4000); vRR(); if (S.view === 'prep' && typeof prRR === 'function') prRR(); }, fail); }
function vQModeBtns() { var m = vQMode(); return vBqWarn() + '<div class="vsw no-print" style="margin-bottom:10px"><button class="' + (m === 'c' ? 'on' : '') + '" onclick="vQModeSet(\'c\')"><span><b>الإنجاز حسب التعاقدية</b><small>المنفذة ÷ الكمية التعاقدية</small></span></button><button class="' + (m === 'a' ? 'on' : '') + '" onclick="vQModeSet(\'a\')"><span><b>الإنجاز حسب الفعلية</b><small>المنفذة ÷ الكمية الفعلية</small></span></button></div>'; }
function vBq(pid, no) { return ((vDb().bqm || {})[pid] || {})[no] || null; }
function vQn(v) { return v == null || v === '' || isNaN(+v) ? null : +v; }
/** الكمية التعاقدية: من المقايسة لو اتحمّلت، وإلا اللي اتحفظ مع آخر تحديث. */
function vBqQ(pid, no) { var b = V.files[pid] ? vBoqItem(pid, no) : null, x = vBq(pid, no); return b ? vQn(b.qty) : x ? vQn(x.q) : null; }
/** نسبة إنجاز البند = المنفذة ÷ التعاقدية (أو الفعلية)، من غير سقف: المنفذ أكتر من التعاقدي بيطلع أكتر من 100%. null لو المنفذة ما اتدخلتش. الفعلية لو مش متسجلة بيرجع للتعاقدية. */
function vBqPct(pid, no, mode) {
  var x = vBq(pid, no), d = x ? vQn(x.d) : null; if (d == null) return null;
  var q = vBqQ(pid, no), a = vQn(x.a), base = (mode || vQMode()) === 'a' && a ? a : q;
  return base ? d / base * 100 : null;
}
/** الحصر المعتمد للنشاط (منفذ قبل التسجيل + الكميات المعتمدة لحد يوم D لو متحدد). */
function vActMeas(a, D) { return (+a.base || 0) + vSum(vAll('mov').filter(function (m) { return m.act === a.id && m.status === 'معتمد' && (!D || !m.date || m.date <= D); }), function (m) { return m.qty; }); }
function vActHasMeas(a, D) { return vAll('mov').some(function (m) { return m.act === a.id && m.status === 'معتمد' && (!D || !m.date || m.date <= D); }); }
/**
 * نسبة نشاط مربوط ببند ليه كمية منفذة (من غير سقف، زي vBqPct)، أو null لو مش مربوط أو المنفذة ما اتدخلتش.
 * نشاط لوحده على البند: نسبة البند. أكتر من نشاط على نفس البند (دور أرضي/أول مثلًا): اللي ليه حصر معتمد بياخد حصره،
 * والباقي من منفذ البند بيتوزّع على الباقيين حسب نصيب كل واحد من الكمية المخططة (total). كده مجموع الأنشطة = إنجاز البند.
 * في وضع «حسب الفعلية» كمية كل نشاط بتكبر بنفس نسبة الفعلية للتعاقدية (F)، فالحصر المعتمد بيتقسم على نفس الأساس.
 */
function vActBoqPct(a, mode, D) {
  mode = mode || vQMode();
  var P = a.boq ? vBqPct(a.project, a.boq, mode) : null; if (P == null) return null;
  var l = vAll('act').filter(function (x) { return x.project === a.project && x.boq === a.boq; });
  if (l.length < 2 || !(+a.total > 0)) return P;
  return vC('bqs:' + mode + ':' + (D || '') + ':' + a.project + '|' + a.boq, function () {
    var o = {}, x0 = vBq(a.project, a.boq), q = vBqQ(a.project, a.boq), F = mode === 'a' && q > 0 && vQn(x0.a) ? vQn(x0.a) / q : 1;
    var tot = function (x) { return (+x.total || 0) * F; }, left = P / 100 * vSum(l, tot), rest = [];
    l.forEach(function (x) { if (vActHasMeas(x, D)) { var m = vActMeas(x, D); left -= m; o[x.id] = tot(x) ? m / tot(x) * 100 : P; } else rest.push(x); });
    var Tr = vSum(rest, tot), pr = Tr ? Math.max(0, left) / Tr * 100 : 0;
    rest.forEach(function (x) { o[x.id] = pr; });
    return o;
  })[a.id];
}
/** النشاط المربوط ببند ليه كمية منفذة: نصيبه من منفذ البند (vActBoqPct). غير كده الحساب القديم (الحصر المعتمد). */
function vActDone(a) { return vC('done:' + vQMode() + a.id, function () { var p = vActBoqPct(a); return p != null ? p / 100 * (+a.total || 0) : vActMeas(a); }); }
function vActPct(a, m) { var p = vActBoqPct(a, m); if (p != null) return p; return a.total ? Math.min(100, vActDone(a) / a.total * 100) : 0; }
/** رقم عادي من غير HTML (للنص والـ Excel). */
function vNum0(n) { return (Math.round((+n || 0) * 100) / 100).toLocaleString('en-US'); }
/**
 * المدة الإضافية المستحقة: البرنامج الزمني اتعمل على الكمية التعاقدية، فالزيادة في الكمية الفعلية ليها مدة زيادة بنفس معدل الإنتاج المخطط.
 * أيام = الزيادة ÷ التعاقدية × المدة الأصلية. ولو الاستشاري اعتمد رقم تاني بيتكتب في a.ext (حتى لو صفر) وبيتحسب عليه.
 * {q: التعاقدية، t: الفعلية (أو التعاقدية)، more: الزيادة، auto: الأيام المحسوبة، man: المعتمدة أو null، days: اللي بيتحسب عليه، end: النهاية المعدّلة}
 */
function vActExt(a) {
  var dur = a.start && a.end ? Math.max(1, vDays(a.start, a.end)) : 0, x = a.boq ? vBq(a.project, a.boq) : null, q = a.boq ? vBqQ(a.project, a.boq) : null, t = x ? vQn(x.a) : null;
  if (!(q > 0)) q = null; if (!q || t == null) t = q;
  var more = q && t > q ? t - q : 0, auto = dur && more ? Math.ceil(more / q * dur) : 0, man = vQn(a.ext), days = man != null && man >= 0 ? Math.round(man) : auto;
  return { q: q, t: t, more: more, auto: auto, man: man != null && man >= 0 ? Math.round(man) : null, days: days, end: a.end && days ? addDays(a.end, days) : a.end };
}
/** أساس النسبة للنشاط المربوط ببند: الفعلية في وضع «حسب الفعلي» لو متسجلة، وإلا التعاقدية (زي vBqPct). */
function vActBase(a, e, m) { var x = a.boq ? vBq(a.project, a.boq) : null; return (m || vQMode()) === 'a' && x && vQn(x.a) ? vQn(x.a) : e.q; }
/**
 * المفروض يتنفذ لحد يوم D، كنسبة من أساس الحساب. الكمية التعاقدية بتتوزع على المدة الأصلية، والزيادة على المدة الإضافية بعدها.
 * لو الزيادة ما ليهاش مدة (الاستشاري كتب صفر)، الكمية كلها على المدة الأصلية. النشاط اللي مش مربوط بكمية: خط مستقيم لحد النهاية المعدّلة.
 */
function vActPlan(a, D, m) {
  D = D || today(); if (!a.start || !a.end) return 0;
  var e = vActExt(a), lin = function (from, to) { return D <= from ? 0 : D >= to ? 1 : vDays(from, D) / Math.max(1, vDays(from, to)); };
  if (!e.q) return lin(a.start, e.end) * 100;
  var qty = e.more && e.days ? (D <= a.end ? e.q * lin(a.start, a.end) : e.q + e.more * lin(a.end, e.end)) : e.t * lin(a.start, e.end);
  return qty / vActBase(a, e, m) * 100;
}
/**
 * الشريط على الخط الزمني مع الامتداد: الشريط الأصلي بيتملي بالمنفذ من التعاقدي، والامتداد (من النهاية الأصلية للمعدّلة) بخط متقطع وبيتملي بالمنفذ من الزيادة.
 * pc = نسبة المنفذ بأساس الحساب، pos = مكان التاريخ على الخط (%)، cls = كلاس اللون (ok/late/bad). بيرجّع {fill: ملء الشريط الأصلي %، ext: HTML الامتداد أو ''}.
 */
function vActBar(a, pc, m, pos, cls) {
  var e = vActExt(a), base = e.q ? vActBase(a, e, m) : 0, d = base ? pc * base / 100 : null;
  var fill = e.q && d != null ? Math.min(100, d / e.q * 100) : Math.min(100, pc);
  if (!e.days || !a.end || !(e.end > a.end)) return { fill: fill, ext: '' };
  var ef = e.more && d != null ? Math.max(0, Math.min(100, (d - e.q) / e.more * 100)) : 0;
  return { fill: fill, ext: '<b class="' + (cls || '') + '" title="مدة إضافية ' + e.days + ' يوم" style="inset-inline-start:' + pos(a.end) + '%;width:' + Math.max(1, pos(e.end) - pos(a.end)) + '%;background:transparent;border:1px dashed #8a6d3b;box-sizing:border-box"><em style="width:' + ef + '%"></em></b>' };
}
/** آخر تاريخ على الخط الزمني: أبعد نهاية معدّلة. */
function vActLast(l, get) { return l.reduce(function (m, x) { var a = get ? get(x) : x, e = vActExt(a).end || a.end; return e > m ? e : m; }, ''); }
/** نسبة النشاط لما يخلص كله (الفعلية من أساس الحساب): 140% مثلًا لو حسب التعاقدي والفعلية أكبر. */
function vActFull(a, m) { var e = vActExt(a); return e.q ? e.t / vActBase(a, e, m) * 100 : 100; }
/** متأخر = المنفذ أقل من المفروض بأكتر من 15 نقطة، أو النهاية المعدّلة فاتت وما خلصش الكمية الفعلية. pc = المنفذ لو محسوب برّه (تقرير بتاريخ قديم). */
function vActLate(a, D, m, pc) {
  D = D || today(); if (pc == null) pc = vActPct(a, m);
  var e = vActExt(a); if (a.status === 'مكتمل' || pc >= vActFull(a, m) - 1e-6) return false;
  return !!(e.end && e.end < D || vActPlan(a, D, m) - pc > 15 && a.start < D);
}
/** إنجاز المشروع = متوسط الأنشطة موزون بمدتها. */
function vProg(pid) {
  return vC('prog:' + pid, function () { var l = vAll('act').filter(function (a) { return a.project === pid; }), w = vSum(l, function (a) { return Math.max(1, vDays(a.start, a.end)); }) || 1; return { n: l.length, act: vSum(l, function (a) { return Math.min(100, vActPct(a)) * Math.max(1, vDays(a.start, a.end)); }) / w, /* البند ما يعدّيش 100% في نسبة المشروع */ plan: vSum(l, function (a) { return Math.min(100, vActPlan(a)) * Math.max(1, vDays(a.start, a.end)); }) / w, late: l.filter(function (a) { return vActLate(a); }).length }; });
}
function vLaborOn(pid, day) { if (!vPres(pid)) return []; var l = vLab(day.slice(0, 7)).filter(function (x) { return x.project === pid && x.day === day; })[0]; return l ? l.workers : []; }
function vForce(pid) { var t = vMembers(pid), st = t.filter(function (p) { return p.k === 'emp'; }); return { staff: st, here: st.length, labor: vLaborOn(pid, today()).length }; }
function vPics(pid) { var f = vFile(pid), b = 0; (f && f.rows || []).forEach(function (r) { b += (r.photos || []).length; }); return { before: b, during: vSum(vEntries(pid), function (e) { return e.photos.length; }), n: vEntries(pid).length }; }
function vIssOpen(pid) { return vAll('iss').filter(function (i) { return i.status !== 'مغلق' && (!pid || i.project === pid); }); }
function vActRow(a) { return { go: 'act/' + a.id, c: ['<b class="nt">' + esc(a.name) + '</b>', '<span class="nt">' + esc(vProjName(a.project)) + '</span>', vDate(a.end), '<span class="vpw">' + vPct(vActPct(a), vActLate(a) ? 'bad' : '') + '<b class="nt">' + Math.round(vActPct(a)) + '%</b></span>', vB(a.status) + (vActLate(a) ? ' ' + vB('متأخر') : '')] }; }
function vAdder(r) { return r.by === vMe(); }

// ================= أنواع السجلات =================
/** حقل المشروع: بيعرض المشروعات اللي الحساب يقدر يسجّل فيها بس. can = دالة بتاخد المشروع. */
function vPF(can) { return { k: 'project', l: 'المشروع', t: 'proj', req: true, re: true, lock: true, can: can }; }
function vPOk() { return canDept('projects'); }
/** صفحة وإضافة وتعديل لأي نوع سجل مربوط بتبويب في المشروع. */
function vTPg(k) { return function () { return vPOk() && vR.any(k); }; }
function vTW(k) { return function (id) { return vR.tab(id, k) >= 2; }; }
function vTAdd(k) { return function (p) { return vR.tab(p && p.project, k) >= 2; }; }
function vTEd(k) { return function (r) { return r.status !== 'معتمد' && (vR.runs(r.project) || vAdder(r) && vR.tab(r.project, k) >= 2); }; }
/** الكميات بتظهر للي المقايسة مفتوحة له بس. الباقي بيشوف النسبة واسم البند. */
function vQtyOk(r) { return vR.tab(r.project, 'boq') > 0; }
V.T.pinfo = { one: 'بيانات المشروع', many: 'المشروعات', pre: 'PI', ic: 'heritage', home: VHOME_PR, fix: true, stay: true, name: function (r) { return vProjName(r.id); }, see: function (r) { return vR.full(r.id); }, page: vPOk, add: function (d) { return !!d && vR.runs(d.id); }, edit: function (r) { return vR.runs(r.id); },
  help: 'اسم المشروع نفسه بييجي من «مواقع الشركة».',
  fields: [{ k: 'code', l: 'كود المشروع', t: 'text', req: true }, { k: 'short', l: 'الاسم المختصر', t: 'text', req: true }, { k: 'client', l: 'الجهة المالكة', t: 'text' }, { k: 'consultant', l: 'الاستشاري', t: 'text' }, { k: 'loc', l: 'الموقع', t: 'text' }, { k: 'contract', l: 'رقم العقد', t: 'text' }, { k: 'value', l: 'قيمة العقد', t: 'money', show: function () { return !VCOSTOFF && vR.head(); } }, { k: 'start', l: 'البداية', t: 'date' }, { k: 'end', l: 'النهاية', t: 'date' }, { k: 'status', l: 'الحالة', t: 'sel', req: true, badge: true, opt: VPST }, { k: 'need', l: 'العمالة المطلوبة في اليوم', t: 'num' }, { k: 'desc', l: 'وصف المشروع', t: 'area' }],
  check: function (r) { return r.start && r.end && r.end < r.start ? 'تاريخ النهاية لازم يبقى بعد البداية.' : ''; } };

V.T.act = { one: 'نشاط', many: 'البرنامج الزمني', pre: 'ACT', ic: 'projects', home: VHOME_PR, nameL: 'النشاط', name: function (r) { return r.name; }, about: 'كل نشاط مربوط ببند من المقايسة. نسبة الإنجاز بتتحسب من الكميات المعتمدة.', page: vTPg('plan'), see: vR.site('plan'), sort: function (a, b) { return vActCmp(a, b); },
  add: vTAdd('plan'), edit: function (r) { return vR.tab(r.project, 'plan') >= 2; }, del: function (r) { return vR.tab(r.project, 'plan') >= 2; }, used: function (r) { return vAll('mov').some(function (m) { return m.act === r.id; }) ? 'النشاط ده عليه كميات متسجلة، فما ينفعش يتحذف.' : ''; }, cols: ['project', 'dept', 'start', 'end', 'pct', 'status'], filters: ['project', 'dept', 'status'], first: function () { return 'لم يبدأ'; },
  badge: function (r) { return vActLate(r) ? vB('متأخر') : ''; }, xls: vActXls, pdf: vActPdf,
  fields: [vPF(vTW('plan')), { k: 'name', l: 'النشاط', t: 'text', req: true }, { k: 'dept', l: 'الإدارة المسؤولة', t: 'dept', req: true, opt: VDEPS }, { k: 'boq', l: 'بند المقايسة', t: 'boq', re: true, on: function (o) { var b = vBoqItem(o.project, o.boq); if (b) { o.unit = b.unit || o.unit; if (!o.total) o.total = b.qty; if (!o.name) o.name = boqShort(b.title); } } }, { k: 'area', l: 'المكان', t: 'text' }, { k: 'unit', l: 'الوحدة', t: 'text', req: true }, { k: 'total', l: 'الكمية المخططة', t: 'num', req: true, pos: true, show: vQtyOk }, { k: 'base', l: 'منفذ قبل التسجيل', t: 'num', show: vQtyOk, def: function () { return 0; } }, { k: 'start', l: 'البداية', t: 'date', req: true }, { k: 'end', l: 'النهاية', t: 'date', req: true }, { k: 'ext', l: 'مدة إضافية معتمدة (أيام)', t: 'num', show: function (r) { return !!r.boq; }, hint: function (r) { var e = vActExt(Object.assign({}, r, { ext: '' })); return (e.more ? 'المحسوبة تلقائي: ' + e.auto + ' يوم لزيادة ' + vNum0(e.more) + ' عن التعاقدي. ' : 'مفيش زيادة في الكمية الفعلية عن التعاقدي. ') + 'سيبها فاضية علشان تتحسب تلقائي، أو اكتب اللي الاستشاري اعتمده.'; } }, { k: 'owner', l: 'المسؤول', t: 'person', list: function (r) { return vMembers(r.project).filter(function (p) { return p.k === 'emp'; }); } }, { k: 'status', l: 'الحالة', t: 'sel', badge: true, req: true, opt: ['لم يبدأ', 'قيد التنفيذ', 'متوقف', 'مكتمل'], def: function () { return 'لم يبدأ'; } },
    { k: 'done', l: 'المنفذ', t: 'num', show: vQtyOk, calc: vActDone, unit: function (r) { return r.unit; } }, { k: 'pct', l: 'الإنجاز', t: 'pct', calc: vActPct }, { k: 'planned', l: 'المفروض النهارده', t: 'pct', calc: function (r) { return vActPlan(r); } }, { k: 'xext', l: 'المدة الإضافية', t: 'text', calc: function (r) { var e = vActExt(r); return e.days ? e.days + ' يوم ' + (e.man != null ? '(معتمدة)' : '(محسوبة تلقائي)') + (e.more ? ' لزيادة ' + vNum0(e.more) + ' ' + (r.unit || '') : '') + ' · النهاية المعدّلة ' + e.end : e.more ? 'الزيادة ' + vNum0(e.more) + ' من غير مدة إضافية (معتمدة صفر)' : ''; } }, { k: 'note', l: 'وصف العمل', t: 'area' }],
  check: function (r) { return r.end < r.start ? 'تاريخ النهاية لازم يبقى بعد البداية.' : +r.base > +r.total ? 'المنفذ أكبر من الكمية المخططة.' : ''; },
  extra: function (r) { var e = r.boq ? vEntries(r.project).filter(function (x) { return x.boq === r.boq; }) : []; return (!vQtyOk(r) ? '' : vSec('الكميات المنفذة', vTable(['الكود', 'التاريخ', 'الكمية', 'سجّلها', 'الحالة'], vRows('mov').filter(function (m) { return m.act === r.id; }).map(function (m) { return { go: 'mov/' + m.id, c: ['<span class="code">' + m.id + '</span>', vDate(m.date), vN(m.qty) + ' ' + esc(r.unit), '<span class="nt">' + esc(vPName(m.by)) + '</span>', vB(m.status)] }; })), vR.tab(r.project, 'boq') >= 2 && vActDone(r) < r.total ? vBtn('تسجيل كمية', 'vForm(\'mov\',\'\',{project:\'' + r.project + '\',act:\'' + r.id + '\'})', 'plus', '') : '')) + (r.boq && vR.tab(r.project, 'photos') ? vSec('صور البند أثناء الأعمال', vShots(r.project, e), vBtn('فتح التوثيق', 'vOpenDoc(\'' + r.project + '\',\'during\',\'' + jsArgP(r.boq) + '\')', 'camera', 'secondary')) : '') + (!vR.buys(r.project) && !vR.mayReq(r.project) ? '' : vSec('طلبات الاحتياج', vTable(['الطلب', 'البيان', 'الحالة'], vRows('req').filter(function (q) { return q.act === r.id; }).map(function (q) { return { go: 'req/' + q.id, c: ['<span class="code">' + q.id + '</span>', '<span class="nt">' + esc(q.name) + '</span>', vB(q.status)] }; })))); } };

V.T.mov = { one: 'كمية منفذة', many: 'الكميات المنفذة', pre: 'QTY', ic: 'layers', home: VHOME_PR, nameL: 'النشاط', name: function (r) { var a = vGet('act', r.act); return a ? a.name : r.act; }, about: 'الكمية بتتحسب في الإنجاز بعد اعتماد مدير المشروع.', page: vTPg('boq'), see: function (r) { return vR.full(r.project) && vQtyOk(r) || vMay('mov', r.project); }, add: vTAdd('boq'), edit: vTEd('boq'), del: vTEd('boq'), cols: ['project', 'date', 'qty', 'status'], filters: ['project', 'status'], first: function () { return 'قيد المراجعة'; },
  fields: [vPF(vTW('boq')), { k: 'act', l: 'النشاط', t: 'ref', to: 'act', req: true, re: true, only: function (a, r) { return a.project === r.project && a.status !== 'مكتمل'; } }, { k: 'date', l: 'التاريخ', t: 'date', req: true }, { k: 'qty', l: 'الكمية', t: 'num', req: true, pos: true, unit: function (r) { return (vGet('act', r.act) || {}).unit; }, hint: function (r) { var a = vGet('act', r.act); return a ? 'المتبقي: ' + vN(a.total - vActDone(a)) + ' ' + esc(a.unit) : ''; } }, { k: 'note', l: 'ملاحظة', t: 'area' }, { k: 'status', l: 'الحالة', t: 'st', ro: true }],
  check: function (r, old) { var a = vGet('act', r.act); if (!a || a.project !== r.project) return 'اختار نشاط من نفس المشروع.'; if (r.date > today()) return 'التاريخ لسه ما جاش.'; var left = a.total - vActDone(a) - vSum(vAll('mov').filter(function (m) { return m.act === r.act && m.status === 'قيد المراجعة' && (!old || m.id !== old.id); }), function (m) { return m.qty; }); return r.qty > left + 1e-6 ? 'الكمية أكبر من المتبقي في النشاط (' + Math.max(0, left) + ' ' + a.unit + ').' : ''; },
  put: function (r) { V.c = null; var a = vGet('act', r.act); if (r.status === 'معتمد' && a) a.status = vActDone(a) >= a.total ? 'مكتمل' : 'قيد التنفيذ'; }, told: function (r) { vNote(vWho('mov', r.project), 'كمية جديدة مستنية اعتمادك: ' + V.T.mov.name(r), vProjName(r.project), 'mov/' + r.id); }, wait: vWaitMsg('mov'), steps: function (r) { return vFlowSteps('mov', r, vAdder(r) || vR.runs(r.project), null).map(function (s) { s.self = false; return s; }); } };

V.T.log = { one: 'تقرير يومي', many: 'تقارير الموقع اليومية', pre: 'LOG', ic: 'file', home: VHOME_PR, nameL: 'التقرير', name: function (r) { return 'تقرير ' + vProjName(r.project) + ' — ' + fmtD(r.date); }, about: 'تقرير واحد لكل مشروع في اليوم. العمالة والصور والكميات بتتجمع فيه لوحدها.', page: vTPg('daily'), see: vR.site('daily', 'log'), add: vTAdd('daily'), edit: vTEd('daily'), del: vTEd('daily'), cols: ['project', 'date', 'force', 'weather', 'status'], filters: ['project', 'status'], first: function () { return 'مسودة'; },
  fields: [vPF(vTW('daily')), { k: 'date', l: 'اليوم', t: 'date', req: true }, { k: 'weather', l: 'الطقس', t: 'sel', req: true, opt: ['مناسب للعمل', 'حر شديد', 'أمطار', 'رياح وأتربة'] }, { k: 'sv', l: 'مشرف الموقع', t: 'person', list: function (r) { return vMembers(r.project).filter(function (p) { return p.k === 'emp'; }); } }, { k: 'summary', l: 'أعمال اليوم', t: 'area', req: true }, { k: 'obstacles', l: 'المعوقات', t: 'area' }, { k: 'materials', l: 'مواد وصلت أو اتستخدمت', t: 'area' }, { k: 'equipment', l: 'المعدات', t: 'area' }, { k: 'photos', l: 'صور عامة للموقع', t: 'photos' }, { k: 'force', l: 'العمالة', t: 'num', calc: function (r) { return vPres(r.project) ? vLaborOn(r.project, r.date).length : ''; } }, { k: 'status', l: 'الحالة', t: 'st', ro: true }],
  check: function (r, old) { if (r.date > today()) return 'التاريخ لسه ما جاش.'; return vAll('log').some(function (x) { return x.project === r.project && x.date === r.date && (!old || x.id !== old.id); }) ? 'فيه تقرير متسجل للمشروع ده في نفس اليوم.' : ''; },
  wait: vWaitMsg('log'), steps: function (r) { return vFlowSteps('log', r, vTEd('daily')(r)).map(function (s) { s.self = false; return s; }); },
  extra: function (r) {
    var w = vLaborOn(r.project, r.date), e = vEntries(r.project).filter(function (x) { return x.date === r.date; }), m = vAll('mov').filter(function (x) { return x.project === r.project && x.date === r.date; }), i = vAll('iss').filter(function (x) { return x.project === r.project && x.date === r.date; });
    return (!vPres(r.project) ? '' : vSec('العمالة في اليوم ده (' + w.length + ')', w.length ? vBars(vCount(w, function (x) { return x.j || 'من غير حرفة'; })) : vEmpty('مفيش كشف عمالة لليوم ده.'), canLabor() ? vBtn('كشف العمالة', 'vOut(\'openLabor\',\'' + r.project + '\')', 'helmet', 'ghost') : '')) + (!vR.tab(r.project, 'photos') ? '' : vSec('صور التوثيق في اليوم ده', vShots(r.project, e), vBtn('فتح التوثيق', 'vOpenDoc(\'' + r.project + '\',\'during\')', 'camera', 'secondary'))) +
      (!vQtyOk(r) ? '' : vSec('الكميات المنفذة', vTable(['النشاط', 'الكمية', 'الحالة'], m.map(function (x) { return { go: 'mov/' + x.id, c: ['<b class="nt">' + esc(V.T.mov.name(x)) + '</b>', vN(x.qty), vB(x.status)] }; })))) + (!vR.tab(r.project, 'quality') ? '' : vSec('ملاحظات الجودة والمعوقات', vTable(['الملاحظة', 'النوع', 'الحالة'], i.map(function (x) { return { go: 'iss/' + x.id, c: ['<b class="nt">' + esc(x.name) + '</b>', esc(x.type), vB(x.status)] }; }))));
  } };

V.T.doc = { one: 'مستند', many: 'المستندات الفنية', pre: 'DOC', ic: 'folder', home: VHOME_PR, nameL: 'المستند', name: function (r) { return r.name; }, about: 'رسومات، استفسارات، اعتماد مواد، وطلبات فحص واستلام.', page: vTPg('docs'), see: vR.site('docs', 'doc'), add: vTAdd('docs'), edit: function (r) { return r.status !== 'معتمد' && vR.tab(r.project, 'docs') >= 2; }, del: vTEd('docs'), cols: ['project', 'type', 'rev', 'due', 'status'], filters: ['project', 'type', 'status'], first: function () { return 'مسودة'; }, badge: function (r) { return r.due && r.due < today() && r.status !== 'معتمد' ? vB('متأخر') : ''; },
  fields: [vPF(vTW('docs')), { k: 'name', l: 'عنوان المستند', t: 'text', req: true }, { k: 'type', l: 'النوع', t: 'sel', req: true, opt: ['رسومات تنفيذية', 'استفسار فني RFI', 'اعتماد مواد', 'طلب فحص واستلام', 'حصر كميات', 'مستندات المشروع'] }, { k: 'ref', l: 'رقم المستند', t: 'text', req: true }, { k: 'rev', l: 'المراجعة', t: 'text', req: true, def: function () { return 'R00'; } }, { k: 'dept', l: 'الإدارة', t: 'dept', opt: VDEPS, req: true }, { k: 'boq', l: 'بند المقايسة', t: 'boq' }, { k: 'date', l: 'التاريخ', t: 'date', req: true }, { k: 'due', l: 'مطلوب قبل', t: 'date' }, { k: 'owner', l: 'المسؤول', t: 'person', list: function (r) { return vMembers(r.project).filter(function (p) { return p.k === 'emp'; }); } }, { k: 'note', l: 'ملاحظات', t: 'area' }, { k: 'status', l: 'الحالة', t: 'st', ro: true }],
  check: function (r, old) { return r.due && r.due < r.date ? 'تاريخ «مطلوب قبل» لازم يبقى بعد تاريخ المستند.' : vAll('doc').some(function (x) { return x.ref === r.ref && x.rev === r.rev && (!old || x.id !== old.id); }) ? 'رقم المستند ده متسجل بنفس المراجعة.' : ''; },
  wait: vWaitMsg('doc'), steps: function (r) { return vFlowSteps('doc', r, vR.tab(r.project, 'docs') >= 2, [{ id: 'rev', l: 'إصدار مراجعة جديدة', did: 'مراجعة جديدة', to: 'مسودة', ic: 'refresh', self: false, can: r.status === 'معتمد' && vR.tab(r.project, 'docs') >= 2, act: function (x) { x.rev = 'R' + pad((+String(x.rev).replace(/\D/g, '') || 0) + 1, 2); x.reply = ''; } }]).map(function (s) { s.self = false; return s; }); } };

V.T.iss = { one: 'ملاحظة', many: 'الجودة والمعوقات', pre: 'ISS', ic: 'warn', home: VHOME_PR, nameL: 'الملاحظة', name: function (r) { return r.name; }, about: 'ملاحظات الجودة ومعوقات التنفيذ. مخالفات السيفتي والجزاءات ليها شاشتها زي ما هي.', page: vTPg('quality'), see: vR.site('quality'), add: vTAdd('quality'), edit: function (r) { return r.status !== 'مغلق' && vR.tab(r.project, 'quality') >= 2; }, del: function (r) { return vAdder(r) && r.status === 'مفتوح' || vR.runs(r.project); }, cols: ['project', 'type', 'priority', 'due', 'status'], filters: ['project', 'type', 'priority', 'status'], first: function () { return 'مفتوح'; }, badge: function (r) { return r.due && r.due < today() && r.status !== 'مغلق' ? vB('متأخر') : ''; },
  fields: [vPF(vTW('quality')), { k: 'type', l: 'النوع', t: 'sel', req: true, opt: ['ملاحظة جودة', 'معوق تنفيذ', 'ملاحظة سلامة'] }, { k: 'name', l: 'الملاحظة', t: 'text', req: true }, { k: 'area', l: 'المكان', t: 'text' }, { k: 'boq', l: 'بند المقايسة', t: 'boq' }, { k: 'priority', l: 'الأهمية', t: 'sel', req: true, badge: true, opt: VPRI, def: function () { return 'متوسطة'; } }, { k: 'date', l: 'التاريخ', t: 'date', req: true }, { k: 'due', l: 'تتقفل قبل', t: 'date' }, { k: 'owner', l: 'المسؤول', t: 'person', list: function (r) { return vMembers(r.project).filter(function (p) { return p.k === 'emp'; }); } }, { k: 'action', l: 'الإجراء المطلوب', t: 'area' }, { k: 'photos', l: 'صور الملاحظة', t: 'photos' }, { k: 'status', l: 'الحالة', t: 'st', ro: true }],
  steps: function (r) { var w = vR.tab(r.project, 'quality') >= 2, g = vR.runs(r.project); return [{ id: 'go', l: 'بدء المعالجة', did: 'بدأت المعالجة', to: 'قيد المعالجة', ic: 'play', self: false, can: r.status === 'مفتوح' && w }, { id: 'chk', l: 'طلب المراجعة', did: 'اتطلبت المراجعة', to: 'قيد المراجعة', ic: 'upload', self: false, can: r.status === 'قيد المعالجة' && w, next: 'log' }, { id: 'ok', l: 'قفل الملاحظة', did: 'اتقفلت', to: 'مغلق', self: false, can: r.status === 'قيد المراجعة' && g }, { id: 'back', l: 'رجوع للمعالجة', did: 'رجعت للمعالجة', to: 'قيد المعالجة', bad: true, ic: 'x', self: false, can: (r.status === 'قيد المراجعة' || r.status === 'مغلق') && g }]; },
  extra: function (r) { var e = vEntries(r.project).filter(function (x) { return r.boq ? x.boq === r.boq : x.date === r.date; }); return !vR.tab(r.project, 'photos') ? '' : vSec(r.boq ? 'صور التوثيق لنفس البند' : 'صور التوثيق في نفس اليوم', vShots(r.project, e), vBtn('فتح التوثيق', 'vOpenDoc(\'' + r.project + '\',\'during\',\'' + jsArgP(r.boq || '') + '\')', 'camera', 'secondary')); } };

// ================= التوثيق الفوتوغرافي =================
/** يفتح شاشة توثيق v35 جوه ملف المشروع. no = بند معيّن. */
function vOpenDoc(pid, mode, no) {
  if (mode === 'coding' ? !canCode() : !vDocOk(pid)) return toast(mode === 'coding' ? 'التكويد والمساقط لموظفين الإدارة الهندسية بس.' : 'توثيق المشروع مش من صلاحيتك في المشروع ده.', 3500);
  if (mode === 'before' && (!canEng() && !canBefore(pid) || !vR.tab(pid, 'photos'))) return toast('التوثيق قبل الأعمال بيفتحه موظفين الإدارة الهندسية بس.', 3500);
  if (mode === 'during' && !canDept('projects') && !canEng()) return toast(DEPT_LOCK.projects, 3500);
  if (S.view === 'x') V.stack.push({ p: V.p, y: window.scrollY });
  S.mode = mode; V.inApp = 'project'; busy('بفتح التوثيق…');
  api('listProjects').then(function (l) {
    S.projects = l; S.projectsLoaded = true; var li = l.filter(function (x) { return x.id === pid; })[0];
    if (!li || li.empty) { done(); if (mode === 'coding') { if (!runsProject(pid)) return toast('المشروع ده لسه ما اتجهّزش للتوثيق. مدير المشروع هو اللي بيجهّزه (كود المبنى والأدوار).', 4500); mode = 'before'; } openProject(pid, mode); if (S.view === 'x') V.stack.pop(); else V.inApp = S.view; return; }
    return api('getProject', pid).then(function (p) { S.project = p; S.view = 'project'; S.tab = 'site'; S.dtab = 'log'; S.level = p.levels[0] ? p.levels[0].code : null; S.space = null; S.zone = ''; S.capture = null; W = null; LOGF = no ? '=' + no : ''; LOG_LIMIT = 30; done(); render(); if (no) setTimeout(function () { var e = $('workEntries'); if (e) e.scrollIntoView({ behavior: 'smooth' }); }, 80); });
  }).catch(fail);
}
/** خانة «التكويد والمساقط» في ملف المشروع: ملخص وزرار بيفتح شاشة التكويد. لموظفين الإدارة الهندسية ومجلس الإدارة بس. */
function vTabCoding(p) {
  if (!canCode()) return vDeny('التكويد والمساقط لموظفين الإدارة الهندسية بس.');
  var f = vFile(p.id), rows = f && f.rows || [], sp = rows.filter(function (r) { return r.kind === 'space'; }).length, el = rows.filter(function (r) { return r.kind !== 'space' && r.kind !== 'zone'; }).length;
  if (!f) return vSec('التكويد والمساقط', vEmpty('المشروع ده لسه ما اتجهّزش للتوثيق (كود المبنى والأدوار).') + (vR.runs(p.id) ? '<div style="text-align:center">' + vBtn('تجهيز المشروع', 'vOpenDoc(\'' + p.id + '\',\'coding\')', 'plus', '') + '</div>' : ''));
  return vSec('التكويد والمساقط', vKpi([['الأدوار', (f.levels || []).length, 'layers'], ['الفراغات', sp, 'grid'], ['العناصر', el, 'box']]) + '<div class="muted">استيراد التكويد من مشروع Claude، والأدوار، والمساقط، وسجل العناصر. التكويد ده واحد للتوثيق قبل الأعمال وأثناء الأعمال.</div>', vBtn('فتح التكويد والمساقط', 'vOpenDoc(\'' + p.id + '\',\'coding\')', 'layers', ''));
}
/** شاشة التوثيق بتتفتح للي التوثيق أو تعديل المقايسة من صلاحيته. */
function vDocOk(pid) { return vR.tab(pid, 'photos') > 0 || vR.tab(pid, 'boq') >= 2; }
/** صور مصغرة من التوثيق أثناء الأعمال. */
function vShots(pid, es, max) {
  var l = []; es.forEach(function (e) { e.photos.forEach(function (p) { l.push([p, e]); }); });
  return l.length ? '<div class="vshots">' + l.slice(0, max || 8).map(function (x) { var b = vBoqItem(pid, x[1].boq); return '<button onclick="vOpenDoc(\'' + pid + '\',\'during\',\'' + jsArgP(x[1].boq) + '\')"><img data-fid="' + esc(x[0].t || x[0].f) + '" alt="صورة توثيق"><span class="nt">' + esc(x[1].boq) + ' · ' + esc(b ? boqShort(b.title) : '') + '</span><small>' + vDate(x[1].date) + ' · ' + esc(x[1].place || (x[1].codes || []).join('، ')) + '</small></button>'; }).join('') + '</div>' + (l.length > (max || 8) ? '<div class="muted">و' + (l.length - (max || 8)) + ' صورة تانية في التوثيق.</div>' : '') : vEmpty('مفيش صور متسجلة هنا لسه.');
}
function vPhotoSwitch(pid, cur) { var n = vPics(pid); return '<div class="vsw no-print"><button class="' + (cur === 'before' ? 'on' : '') + '" onclick="vOpenDoc(\'' + pid + '\',\'before\')">' + ic(canEng() || canBefore(pid) ? 'camera' : 'lock') + '<span><b>قبل الأعمال</b><small>' + n.before + ' صورة · الصور حسب الفراغات</small></span></button><button class="' + (cur === 'during' ? 'on' : '') + '" onclick="vOpenDoc(\'' + pid + '\',\'during\')">' + ic('site') + '<span><b>أثناء الأعمال</b><small>' + n.during + ' صورة · ' + n.n + ' توثيق</small></span></button></div>'; }
function vTabPhotos(p) {
  var f = vFile(p.id), rows = (f && f.rows || []).filter(function (r) { return (r.photos || []).length; }), e = vEntries(p.id), can = canDocument(p.id) && vBoq(p.id).length;
  if (!f) return vPhotoSwitch(p.id) + vSec('التوثيق', vEmpty('المشروع ده لسه ما اتجهّزش للتوثيق.') + (vR.runs(p.id) ? '<div style="text-align:center">' + vBtn('تجهيز المشروع للتوثيق', 'vOpenDoc(\'' + p.id + '\',\'during\')', 'plus', '') + '</div>' : ''));
  return vPhotoSwitch(p.id) + vSec('قبل الأعمال', !canEng() && !canBefore(p.id) ? '<div class="muted">' + ic('lock') + ' تفاصيل التوثيق قبل الأعمال عند الإدارة الهندسية.</div>' : rows.length ? '<div class="vshots">' + rows.slice(0, 4).map(function (r) { return '<button onclick="vOpenDoc(\'' + p.id + '\',\'before\')"><img data-fid="' + esc(r.photos[0].f || r.photos[0]) + '" alt="صورة قبل الأعمال"><span class="code">' + esc(r.code || '') + '</span><small class="nt">' + esc(r.usage || r.description || '') + ' · ' + r.photos.length + ' صورة</small></button>'; }).join('') + '</div>' : vEmpty('لسه مفيش صور قبل الأعمال.'), canEng() ? vBtn('فتح صور قبل الأعمال', 'vOpenDoc(\'' + p.id + '\',\'before\')', 'camera', 'secondary') : '') +
    vSec('أثناء الأعمال', vShots(p.id, e), vBtn(can ? 'توثيق جديد' : 'فتح التوثيق', 'vOpenDoc(\'' + p.id + '\',\'during\')', 'camera', ''));
}

// ================= ملف المشروع =================
function vPTabs(pid) { var lv = function (k) { return vR.tab(pid, k) > 0; }; return [['overview', 'نظرة عامة', 'grid'], ['team', 'الفريق والعمالة', 'users'], ['plan', 'البرنامج الزمني', 'calendar'], ['daily', 'التقارير اليومية', 'file'], ['photos', 'التوثيق الفوتوغرافي', 'camera'], ['coding', 'التكويد والمساقط', 'layers'], ['docs', 'المستندات', 'folder'], ['quality', 'الجودة والمعوقات', 'warn', lv('quality') ? vIssOpen(pid).length : 0], ['boq', 'المقايسة والكميات', 'layers'], ['buy', 'المشتريات', 'cart'], ['cost', 'التكاليف', 'chart'], ['contract', 'العقد والمستخلصات', 'receipt'], ['subs', 'مقاولين الباطن', 'users'], ['perm', 'الصلاحيات', 'shield']].filter(function (t) { return t[0] === 'overview' || (t[0] === 'subs' ? vSbSees(pid) : t[0] === 'coding' ? canCode() : lv(t[0])) || t[0] === 'buy' && (vR.mayReq(pid) || vR.mayRec(pid)); }); }
function vPHead(pid, tab) {
  var p = vProj(pid), g = vProg(pid), m = vMgr(pid); if (!p) return '';
  return '<nav class="vcr no-print">' + vLink('home', 'الرئيسية') + '<i>‹</i>' + vLink('projects', 'المشروعات') + '<i>‹</i><span class="nt">' + esc(p.short) + '</span></nav><section class="card vph"><div class="row"><div class="grow"><div class="vdh-c"><span class="code">' + esc(p.code) + '</span> ' + vB(p.status) + (vR.full(pid) && g.late ? ' ' + vB('متأخر') : '') + '</div><h2 class="nt">' + esc(p.name) + '</h2><div class="muted">' + ic('pin') + '<span class="nt">' + esc(p.loc || '') + '</span> · ' + ic('user') + (m ? '<span class="nt">' + esc(m.n) + '</span>' : 'من غير مدير') + '</div></div><div class="vacts">' + (vR.runs(pid) ? vBtn('تعديل البيانات', 'vForm(\'pinfo\',\'' + (vGet('pinfo', pid) ? pid : '') + '\',{id:\'' + pid + '\'})', 'edit', 'ghost') : '') + (canProjRep(pid) ? vBtn('تقارير المشروع', 'vOut(\'openPrep\',\'' + pid + '\')', 'chart', 'secondary') : '') + (chatProject(pid) ? vBtn('المحادثة', 'openChat(\'' + pid + '\')', 'chat', 'secondary') : '') + '</div></div>' +
    (!vR.full(pid) ? '' : '<div class="vprog"><span>المنفذ <b class="nt">' + Math.round(g.act) + '%</b></span>' + vPct(g.act) + '<span>المخطط <b class="nt">' + Math.round(g.plan) + '%</b></span>' + vPct(g.plan, 'plan') + '</div>') + '</section>' + vTabs(vPTabs(pid), tab, 'p/' + pid);
}
V.P.p = function (pid, tab) {
  var p = vProj(pid); tab = tab || 'overview'; if (!p) return vEmpty('المشروع ده مش موجود.'); if (!vR.seesP(pid)) return vDeny('المشروع ده للمتعيّنين عليه بس.');
  V.title = p.short; if (!vPTabs(pid).some(function (t) { return t[0] === tab; })) tab = 'overview';
  var f = { overview: vTabOver, team: vTabTeam, plan: vTabPlan, daily: function (x) { return vListBox('log', { project: x.id }, 'log_p'); }, photos: vTabPhotos, coding: vTabCoding, docs: function (x) { return vListBox('doc', { project: x.id }, 'doc_p'); }, quality: vTabQuality, boq: vTabBoq, buy: vTabBuy, cost: function (x) { return vCostBody(x.id); }, contract: vTabContract, subs: vTabSubs, perm: vTabPerm }[tab];
  return vPHead(pid, tab) + f(p);
};
function vTabOver(p) {
  if (!vR.full(p.id)) return vTabOverBuy(p);
  var on = function (k) { return vR.tab(p.id, k) > 0; }, f = vSiteOk(p.id) ? vSite(p.id) : null, n = on('photos') ? vPics(p.id) : null, iss = on('quality') ? vIssOpen(p.id) : [], late = !on('plan') ? [] : vAll('act').filter(function (a) { return a.project === p.id && vActLate(a); }), log = vRows('log', { project: p.id })[0], fin = vR.cost(p.id) && vFin(p.id), left = p.end ? vDays(today(), p.end) : null;
  return vKpi([vSiteOk(p.id) ? ['الموجودين النهارده', !f ? '…' : f.err ? '—' : f.here + f.labor, 'users', on('team') ? 'p/' + p.id + '/team' : '', '', !f ? 'بحمّل…' : f.err ? esc(f.err) : f.here + ' موظف · ' + f.labor + ' عامل' + (p.need ? ' من ' + p.need : '')] : null, ['فاضل على النهاية', left == null ? '—' : left < 0 ? 'خلصت المدة' : left + ' <small>يوم</small>', 'calendar', 'p/' + p.id + '/plan'], on('quality') ? ['ملاحظات مفتوحة', iss.length, 'warn', 'p/' + p.id + '/quality', iss.length ? 'warn' : ''] : null, on('photos') ? ['صور التوثيق', n.before + n.during, 'camera', 'p/' + p.id + '/photos', '', n.before + ' قبل · ' + n.during + ' أثناء'] : null, fin ? ['التكلفة المتوقعة', vMoney(fin.forecast), 'finance', 'p/' + p.id + '/cost', fin.budget && fin.forecast > fin.budget ? 'warn' : '', fin.budget ? 'من ميزانية ' + vText(vMoney(fin.budget)) : 'من غير ميزانية'] : null]) + (typeof tnaBox === 'function' ? tnaBox(p.id) : '') +
    '<div class="vtwo">' + vSec('بيانات المشروع', vKV([['الجهة المالكة', '<span class="nt">' + esc(p.client || '') + '</span>'], ['الاستشاري', '<span class="nt">' + esc(p.consultant || '') + '</span>'], ['رقم العقد', '<span class="nt">' + esc(p.contract || '') + '</span>'], ['البداية', vDate(p.start)], ['النهاية', vDate(p.end)]]) + (p.desc ? '<p class="nt" style="margin:12px 0 0">' + esc(p.desc) + '</p>' : '')) +
    (!on('plan') && !on('quality') ? '' : vSec('محتاج متابعة', late.length || iss.length ? late.slice(0, 3).map(function (a) { return '<button class="vtask" onclick="vgo(\'act/' + a.id + '\')"><span class="dept-ic">' + ic('calendar') + '</span><span class="grow"><b class="nt">' + esc(a.name) + '</b><small>منفذ ' + Math.round(vActPct(a)) + '% والمفروض ' + Math.round(vActPlan(a)) + '%</small></span>' + vB('متأخر') + '</button>'; }).join('') + iss.slice(0, 3).map(function (i) { return '<button class="vtask" onclick="vgo(\'iss/' + i.id + '\')"><span class="dept-ic">' + ic('warn') + '</span><span class="grow"><b class="nt">' + esc(i.name) + '</b><small>' + i.type + '</small></span>' + vB(i.priority) + '</button>'; }).join('') : '<div class="muted">مفيش تأخير ولا ملاحظات مفتوحة.</div>')) + '</div>' +
    (!on('daily') ? '' : vSec('آخر تقرير يومي', log ? '<b>' + vLink('log/' + log.id, vDate(log.date)) + '</b> ' + vB(log.status) + '<p class="nt">' + esc(log.summary) + '</p>' + (log.obstacles ? '<div class="alert warn">المعوقات: <span class="nt">' + esc(log.obstacles) + '</span></div>' : '') : vEmpty('مفيش تقارير يومية لسه.'), vR.tab(p.id, 'daily') >= 2 ? vBtn('تقرير جديد', 'vForm(\'log\',\'\',{project:\'' + p.id + '\'})', 'plus', 'secondary') : '')) +
    (!on('photos') ? '' : vSec('آخر صور التوثيق أثناء الأعمال', vShots(p.id, vEntries(p.id), 4), vLink('p/' + p.id + '/photos', 'كل الصور')));
}
/** نظرة عامة للمشتريات والمالية: التعريف بالمشروع وملخص المشتريات، والمالية معاها التكلفة. العقد في تبويبه لوحده. */
function vTabOverBuy(p) {
  var cost = vR.cost(p.id), f = vFin(p.id), m = vMgr(p.id), rq = vRows('req', { project: p.id }), po = vRows('po', { project: p.id }), left = p.end ? vDays(today(), p.end) : null, tx = function (v) { return '<span class="nt">' + esc(v || '') + '</span>'; };
  return vKpi([['فاضل على النهاية', left == null ? '—' : left < 0 ? 'خلصت المدة' : left + ' <small>يوم</small>', 'calendar'], ['طلبات مستنية أمر شراء', rq.filter(function (r) { return r.status === 'معتمد' && r.lines.some(function (x) { return vReqLeft(r.id, x.mat) > 0; }); }).length, 'file', 'p/' + p.id + '/buy', '', 'من ' + rq.length + ' طلب'], ['أوامر معتمدة', vMoney(f.order), 'cart', 'p/' + p.id + '/buy'], ['المستلم', vMoney(f.received), 'truck', 'p/' + p.id + '/buy'], ['اتفوتر', vMoney(f.invoiced), 'receipt', 'p/' + p.id + '/buy'], cost ? ['التكلفة المتوقعة', vMoney(f.forecast), 'finance', 'p/' + p.id + '/cost', f.budget && f.forecast > f.budget ? 'warn' : '', f.budget ? 'من ميزانية ' + vText(vMoney(f.budget)) : 'من غير ميزانية'] : null]) +
    '<div class="vtwo">' + vSec('بيانات المشروع', vKV([['المكان', tx(p.loc)], ['مدير المشروع', m ? tx(m.n) : 'من غير مدير'], cost ? ['الجهة المالكة', tx(p.client)] : null, cost ? ['رقم العقد', tx(p.contract)] : null, ['البداية', vDate(p.start)], ['النهاية', vDate(p.end)]])) +
    vSec('آخر أوامر الشراء', vTable(['الأمر', 'المورد', 'الإجمالي', 'الحالة'], po.slice(0, 4).map(function (o) { return { go: 'po/' + o.id, c: ['<span class="code">' + o.id + '</span>', '<b class="nt">' + esc(V.T.po.name(o)) + '</b>', vMoney(vPoTotal(o)), vB(o.status) + ' ' + vB(vPoSt(o))] }; })), vLink('p/' + p.id + '/buy', 'كل المشتريات')) + '</div>';
}
function vTabTeam(p) {
  var on = vPres(p.id), f = vForce(p.id), w = vMembers(p.id).filter(function (x) { return x.k === 'wrk'; }), l = vLaborOn(p.id, today()), open = function (x) { return vR.hf(x.id) || vR.runs(p.id) || x.id === vMe(); };
  return vKpi([['موظفين', f.staff.length, 'users', '', '', 'الحضور من شاشة الحضور'], on ? ['عمالة النهارده', f.labor, 'helmet', '', p.need && f.labor + f.here < p.need ? 'warn' : '', p.need ? 'المطلوب ' + p.need : ''] : null, ['عمال مسجلين على المشروع', w.length, 'vest']]) +
    vSec('الموظفين', vTable(['الاسم', 'الوظيفة', 'الإدارة', 'الدور'].concat(on ? ['النهارده'] : []), f.staff.sort(function (a, b) { return (b.projs.some(function (x) { return x.id === p.id && x.role === 'manager'; }) ? 1 : 0) - (a.projs.some(function (x) { return x.id === p.id && x.role === 'manager'; }) ? 1 : 0); }).map(function (x) { return { go: open(x) ? 'emp/' + x.id : '', c: ['<b class="nt">' + esc(x.n) + '</b>', '<span class="nt">' + esc(x.job) + '</span>', vDeps(x), x.projs.some(function (y) { return y.id === p.id && y.role === 'manager'; }) ? vB('مدير المشروع') : VPR[vPRole(p.id, x.id)].n].concat(on ? [vTodayOf(x)] : []) }; })), (canProj() ? vBtn('التعيين', 'go(\'assign\')', 'edit', 'ghost') : '') + (vR.tab(p.id, 'perm') ? vBtn('الصلاحيات', 'vgo(\'p/' + p.id + '/perm\')', 'shield', 'ghost') : '')) +
    (!on && !laborRuns(p.id) ? '' : vSec('العمالة النهارده', !on ? '<div class="muted">إنت مسؤول تسجيل العمالة في المشروع ده.</div>' : l.length ? vTable(['العامل', 'الحرفة', 'اليوم'], l.map(function (x) { var q = vPeople().filter(function (y) { return y.k === 'wrk' && (x.c ? y.code === x.c : y.n === x.n); })[0]; return { go: q && open(q) ? 'emp/' + q.id : '', c: ['<b class="nt">' + esc(x.n) + '</b>', '<span class="nt">' + esc(x.j || '') + '</span>', laborVal(x) === 1 ? 'يوم كامل' : laborVal(x) ? 'نص يوم' : 'سهرة'] }; })) : vEmpty('كشف عمالة النهارده لسه ما اتسجّلش.'), canLabor() && (laborRuns(p.id) || laborViewer()) ? vBtn(laborRuns(p.id) ? 'تسجيل العمالة' : 'كشف العمالة', 'vOut(\'openLabor\',\'' + p.id + '\')', 'helmet', '') : ''));
}
function vTabPlan(p) { VACT_ORD.src = null; var l = vRows('act', { project: p.id }); return (vR.tab(p.id, 'plan') >= 2 ? vActImpHtml(p.id) : '') + (l.length ? vQModeBtns() + vSec('الخط الزمني', vGantt(l)) : '') + vListBox('act', { project: p.id }, 'act_p'); }

// ================= استيراد الأنشطة (لصق من Excel أو JSON) =================
/** VAI[pid] = {open, text, pv}. كل صف بيتحفظ نشاط عادي (v36_save)، والموجود بيتحدّث بالكود أو الاسم، ومفيش حاجة بتتمسح. */
var VAI = {}, VACT_ST = ['لم يبدأ', 'قيد التنفيذ', 'متوقف', 'مكتمل'];
var VACT_COLS = ['كود النشاط', 'النشاط', 'الإدارة المسؤولة', 'بند المقايسة', 'المكان', 'الوحدة', 'الكمية المخططة', 'منفذ قبل التسجيل', 'البداية', 'النهاية', 'الحالة', 'وصف العمل'];
/** ترتيب الجدول الزمني بالأدوار (عمود المكان): الدور اللي بيبدأ الأول ييجي الأول، وجوه الدور بتاريخ البداية وبعدين كود النشاط. */
var VACT_ORD = { src: null };
function vActArea(a) { return String(a.area || '').trim() || 'من غير مكان'; }
function vActRank() { var l = vAll('act'); if (VACT_ORD.src !== l || VACT_ORD.n !== l.length) { var m = {}; l.forEach(function (a) { var k = a.project + '|' + vActArea(a); if (a.start && (!m[k] || a.start < m[k])) m[k] = a.start; }); VACT_ORD = { src: l, n: l.length, m: m }; } return VACT_ORD.m; }
function vActCmp(a, b) {
  if (a.project !== b.project) return a.project < b.project ? -1 : 1;
  var m = vActRank(), xa = vActArea(a), xb = vActArea(b);
  if (xa !== xb) { var sa = m[a.project + '|' + xa] || '9', sb = m[b.project + '|' + xb] || '9'; return sa !== sb ? (sa < sb ? -1 : 1) : xa.localeCompare(xb, 'ar'); }
  var da = a.start || '9', db = b.start || '9'; if (da !== db) return da < db ? -1 : 1;
  var ca = vActCode(a.note) || a.name || '', cb = vActCode(b.note) || b.name || ''; return ca < cb ? -1 : ca > cb ? 1 : (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
function vActCode(note) { var m = /^\s*\[([^\]]+)\]/.exec(note || ''); return m ? m[1].trim() : ''; }
function vActDep(v) { v = String(v || '').trim(); return VDEPS.indexOf(v) >= 0 ? v : VDEPS.filter(function (k) { return DEPT_AR[k] === v; })[0] || ''; }
/** التاريخ: 2027-01-10 أو 2027/1/10 أو 10/1/2027 (يوم/شهر/سنة). */
function vActDate(s) {
  s = String(s == null ? '' : s).trim().replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 0x660; }).replace(/[T\s].*$/, '');
  var m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/.exec(s), y, mo, d;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; } else if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(s))) { y = +m[3]; mo = +m[2]; d = +m[1]; } else return '';
  var t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0') : '';
}
/** تاريخ Excel كرقم (46032) ← 2026-01-10. */
function vXlDate(v) { v = String(v == null ? '' : v).trim(); if (!/^\d{5}(\.\d+)?$/.test(v)) return v; var d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+v) * 864e5); return d.toISOString().slice(0, 10); }
/** src = نص (لصق أو CSV أو JSON) أو صفوف شيت «الأنشطة» من ملف Excel. */
function vActParse(pid, src) {
  var grid = Array.isArray(src) ? src : null, text = grid ? '' : String(src || '').replace(/^\uFEFF/, '').trim();
  var raw = [], out = { rows: [], errs: [], warn: [], add: 0, upd: 0, bad: 0 };
  if (grid) {
    var hd = -1; grid.slice(0, 8).forEach(function (c, i) { if (hd < 0 && (/^(كود النشاط|الكود|code)$/i.test(String(c[0] || '').trim()) || /^(النشاط|اسم النشاط|name)$/i.test(String(c[1] || '').trim()))) hd = i; });
    grid.forEach(function (c, i) {
      if (i <= hd) return;
      c = c.map(function (x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); });
      if (!c.some(Boolean)) return;
      raw.push({ n: i + 1, code: c[0], name: c[1], dept: c[2], boq: c[3], area: c[4], unit: c[5], total: c[6], base: c[7], start: vXlDate(c[8]), end: vXlDate(c[9]), status: c[10], note: c[11] });
    });
  } else if (!text) { out.errs.push({ n: '', m: 'اختار ملف الأنشطة الأول' }); return out; }
  else if (/^[\[{]/.test(text)) {
    try { var j = JSON.parse(text), a = Array.isArray(j) ? j : (j.activities || j.acts || []); a.forEach(function (x, i) { x = x || {}; raw.push({ n: i + 1, code: x.code, name: x.name, dept: x.dept, boq: x.boq, area: x.area, unit: x.unit, total: x.total, base: x.base, start: x.start, end: x.end, status: x.status, note: x.note }); }); }
    catch (e) { out.errs.push({ n: '', m: 'الـ JSON مش سليم', v: e.message }); return out; }
  } else {
    var first = text.split('\n')[0], delim = text.indexOf('\t') >= 0 ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
    parseDelim(text, delim).forEach(function (c, i) {
      c = c.map(function (x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); });
      if (!c.some(Boolean)) return;
      if (!raw.length && (/^(النشاط|اسم النشاط|name)$/i.test(c[1] || '') || /^(كود النشاط|الكود|code)$/i.test(c[0] || ''))) return; // سطر العناوين
      raw.push({ n: i + 1, code: c[0], name: c[1], dept: c[2], boq: c[3], area: c[4], unit: c[5], total: c[6], base: c[7], start: c[8], end: c[9], status: c[10], note: c[11] });
    });
  }
  if (!raw.length) { out.errs.push({ n: '', m: 'مالقيتش أنشطة — اتأكد من ترتيب الأعمدة' }); return out; }
  var acts = vAll('act').filter(function (a) { return a.project === pid; }), seen = {}, used = {};
  raw.forEach(function (x) {
    var e = [], str = function (v) { return String(v == null ? '' : v).trim(); };
    var code = str(x.code), name = str(x.name), boq = str(x.boq), note = str(x.note), st = str(x.status) || 'لم يبدأ', dep = vActDep(x.dept), b = boq ? vBoqItem(pid, boq) : null;
    if (!name) e.push('اسم النشاط فاضي');
    if (!dep) e.push(str(x.dept) ? ['الإدارة مش من القايمة', str(x.dept)] : 'الإدارة المسؤولة فاضية');
    if (VACT_ST.indexOf(st) < 0) e.push(['الحالة مش من القايمة', st]);
    if (boq && !b) e.push(['بند المقايسة مش موجود في مقايسة المشروع', boq]);
    var s = vActDate(x.start), en = vActDate(x.end);
    if (!s) e.push('تاريخ البداية غلط'); if (!en) e.push('تاريخ النهاية غلط'); if (s && en && en < s) e.push('النهاية قبل البداية');
    var unit = boq ? str(x.unit) || (b && b.unit) || '' : '%', tot = boq ? vNum(x.total) : 100, base = vNum(x.base);
    if (boq && tot === null && b) tot = vQn(b.qty);
    if (boq && (tot === null || isNaN(tot) || tot <= 0)) e.push('الكمية المخططة لازم تبقى رقم أكبر من صفر');
    if (boq && !unit) e.push('الوحدة فاضية');
    if (base === null) base = 0; if (isNaN(base) || base < 0) e.push('«منفذ قبل التسجيل» لازم يبقى رقم'); else if (base > tot) e.push('المنفذ قبل التسجيل أكبر من الكمية المخططة');
    var key = code ? 'c:' + code : 'n:' + name; if (seen[key]) e.push(['النشاط متكرر في اللي لصقته، أول مرة في سطر', seen[key]]); seen[key] = x.n;
    if (code && note.indexOf('[' + code + ']') < 0) note = ('[' + code + '] ' + note).trim();
    var old = (code ? acts.filter(function (a) { return vActCode(a.note) === code; })[0] : null) || acts.filter(function (a) { return a.name === name && (!code || !vActCode(a.note)); })[0];
    if (old && used[old.id]) old = null; if (old) used[old.id] = 1;
    var hasMov = old && vAll('mov').some(function (m) { return m.act === old.id; });
    if (hasMov) { base = +old.base || 0; if (!isNaN(tot) && tot < vActDone(old)) e.push(['الكمية المخططة أقل من المنفذ المتسجل', vActDone(old)]); }
    var rec = Object.assign({}, old || {}, { project: pid, name: name, dept: dep, boq: boq, area: str(x.area), unit: unit, total: tot, base: base, start: s, end: en, status: st, note: note });
    delete rec._k; delete rec._v; if (!old) delete rec.id;
    if (e.length) { out.bad++; e.forEach(function (m) { out.errs.push(Array.isArray(m) ? { n: x.n, m: m[0], v: m[1] } : { n: x.n, m: m }); }); } else if (old) out.upd++; else out.add++;
    out.rows.push({ n: x.n, code: code, rec: rec, old: old || null, bad: e.length > 0, mov: !!hasMov });
  });
  // تنبيه: مجموع الكميات المخططة لكل بند (بعد الاستيراد) مقارنة بكمية المقايسة
  var sum = {}, mine = {}; out.rows.forEach(function (r) { if (r.old) mine[r.old.id] = 1; if (r.rec.boq && !r.bad) sum[r.rec.boq] = (sum[r.rec.boq] || 0) + (+r.rec.total || 0); });
  acts.forEach(function (a) { if (!mine[a.id] && a.boq && sum[a.boq] != null) sum[a.boq] += +a.total || 0; });
  Object.keys(sum).forEach(function (no) { var b = vBoqItem(pid, no), q = b ? vQn(b.qty) : null; if (q != null && !isNaN(q) && Math.abs(sum[no] - q) > 1e-6) out.warn.push({ no: no, v: (Math.round(sum[no] * 100) / 100) + ' / ' + q + (b.unit ? ' ' + b.unit : '') }); });
  return out;
}
function vActImpHtml(pid) {
  var s = VAI[pid] = VAI[pid] || {}, P = jsArgP(pid);
  if (!s.open) return vSec('استيراد الأنشطة', '<div class="muted">ارفع ملف Excel بتاع الأنشطة وربطها ببنود المقايسة (شيت «الأنشطة»)، وهتشوف معاينة قبل الحفظ.</div>' +
    '<div class="muted" style="margin-top:6px">مفيش أنشطة؟ نزّل «ملف أنشطة من البنود»: سطر لكل بند في المقايسة، املا البداية والنهاية، وامسح البنود اللي مش عايزها، وارفعه هنا.</div>',
    '<div class="row" style="gap:6px">' + vBtn('ملف أنشطة من البنود', 'vActFromBoq(\'' + P + '\')', 'download', 'ghost') + vBtn('استيراد', 'VAI[\'' + P + '\'].open=1;vRR()', 'upload', 'secondary') + '</div>');
  var h = '<div class="muted">اختار ملف Excel اللي فيه شيت <b>«الأنشطة»</b> بالـ 12 عمود دول بالترتيب:<br><b>' + VACT_COLS.map(function (c) { return '<span>' + c + '</span>'; }).join(' · ') + '</b><br>ده نفس الملف اللي بيطلع من زرار Excel تحت. النشاط اللي مالوش بند مقايسة وحدته % وكميته 100. ومفيش نشاط بيتمسح.</div>' +
    '<div class="row" style="margin-top:10px"><label class="btn secondary small" style="margin:0">' + ic('upload') + '<span>' + (s.file ? 'اختار ملف تاني' : 'اختار ملف Excel') + '</span><input type="file" accept=".xlsx,.csv" class="hide" onchange="vActImpFile(\'' + P + '\',this)"></label>' + (s.file ? '<span class="nt muted">' + esc(s.file) + '</span>' : '') + '<div class="grow"></div><button class="btn ghost small" onclick="VAI[\'' + P + '\']={};vRR()">إلغاء</button></div>';
  var pv = s.pv;
  if (pv) {
    h += '<div class="alert ' + (pv.errs.length ? 'err' : 'ok') + '">' + pv.add + ' نشاط جديد · ' + pv.upd + ' هيتحدّث · ' + pv.bad + ' فيه أخطاء</div>';
    if (pv.errs.length) h += '<div class="alert err">' + pv.errs.slice(0, 40).map(function (e) { return '✕ ' + (e.n ? '<span>سطر</span> <span class="nt">' + e.n + '</span>: ' : '') + '<span>' + esc(e.m) + '</span>' + (e.v != null && e.v !== '' ? ' <span class="nt">«' + esc(e.v) + '»</span>' : ''); }).join('<br>') + (pv.errs.length > 40 ? '<br>… و' + (pv.errs.length - 40) + ' غلطة كمان' : '') + '</div>';
    if (pv.warn.length) h += '<div class="alert warn">' + pv.warn.map(function (w) { return '⚠ <span>بند</span> <span class="nt">' + esc(w.no) + '</span>: <span>مجموع الكميات المخططة مش زي كمية المقايسة</span> <span class="nt" dir="ltr">(' + esc(w.v) + ')</span>'; }).join('<br>') + '<br><small>التنبيهات دي ما بتمنعش الحفظ.</small></div>';
    if (pv.rows.length) h += '<div style="max-height:50vh;overflow:auto">' + vTable(['السطر', 'الكود', 'النشاط', 'الإدارة', 'البند', 'الكمية', 'البداية', 'النهاية', 'الحالة', ''], pv.rows.map(function (r) {
      var x = r.rec; return { c: [r.n, x && r.code ? '<span class="code">' + esc(r.code) + '</span>' : '', '<b class="nt">' + esc(x.name) + '</b>', x.dept ? esc(DEPT_AR[x.dept]) : '', x.boq ? '<span class="code">' + esc(x.boq) + '</span>' : '', isNaN(x.total) || x.total === null ? '' : vN(x.total) + ' <small class="nt">' + esc(x.unit) + '</small>', x.start ? vDate(x.start) : '', x.end ? vDate(x.end) : '', vB(x.status), r.bad ? vB('غلط') : r.old ? vB('تحديث') + (r.mov ? ' <small class="muted">المنفذ زي ما هو</small>' : '') : vB('جديد')] };
    })) + '</div>';
    if (!pv.errs.length && pv.rows.length) h += '<div class="row" style="margin-top:10px"><button class="btn block" onclick="vActImpSave(\'' + P + '\')">✔ حفظ ' + pv.rows.length + ' نشاط</button></div>';
  }
  return vSec('استيراد الأنشطة', h);
}
/** المعاينة بتستنى مقايسة المشروع تتحمّل الأول، علشان البنود ما تطلعش «مش موجودة» غلط. */
/** ملف Excel (شيت «الأنشطة») أو CSV. */
function vActImpFile(pid, input) {
  var f = input.files[0], s = VAI[pid]; input.value = ''; if (!f || !s) return;
  var r = new FileReader(), xl = /\.xlsx$/i.test(f.name);
  if (!xl && !/\.csv$/i.test(f.name)) return toast('اختار ملف Excel (.xlsx).', 3500);
  r.onload = function () {
    (xl ? xlsxRead(r.result).then(function (l) {
      var g = l.filter(function (x) { return String(x.name).trim() === 'الأنشطة'; })[0] || l.filter(function (x) { return x.slice(0, 8).some(function (c) { return /^كود النشاط$/.test(String(c[0] || '').trim()); }); })[0] || (l.length === 1 ? l[0] : null);
      if (!g) throw new Error('مالقيتش شيت «الأنشطة» في الملف.');
      return g;
    }) : Promise.resolve(String(r.result))).then(function (src) { s.src = src; s.file = f.name; s.pv = null; vActImpPv(pid); }).catch(function (e) { toast(e.message, 5000); });
  };
  if (xl) r.readAsArrayBuffer(f); else r.readAsText(f, 'utf-8');
}
function vActImpPv(pid) {
  var s = VAI[pid];
  var go = function () { s.pv = vActParse(pid, s.src); vRR(); };
  if (V.files[pid] || V.files[pid] === false) return go();
  vFile(pid); busy('بحمّل مقايسة المشروع…');
  var n = 0, t = setInterval(function () { var g = V.files[pid]; if (g || g === false || ++n > 120) { clearInterval(t); done(); if (g === undefined || g === null) return toast('مقايسة المشروع ما اتحمّلتش. جرّب المعاينة تاني.', 4000); go(); } }, 150);
}
function vActImpSave(pid) {
  var s = VAI[pid], pv = s && s.pv; if (!pv || pv.errs.length || !pv.rows.length || V.saving) return;
  var ok = 0;
  var run = pv.rows.reduce(function (p, r) { return p.then(function () { return vRpc('v36_save', { p_kind: 'act', p_rec: r.rec, p_ver: r.old ? r.old._v : null }).then(function () { ok++; }); }); }, Promise.resolve())
    .catch(function (e) { throw new Error((ok ? 'اتحفظ ' + ok + ' نشاط بس، ووقف عند سطر ' + pv.rows[ok].n + ': ' : '') + e.message); });
  vDo(run, function () { VAI[pid] = {}; toast('✔ اتحفظ ' + ok + ' نشاط', 4000); vRR(); }, function () { s.pv = null; vRR(); });
}
/** Excel الأنشطة بنفس أعمدة الاستيراد (شيت «الأنشطة»)، علشان يتعدّل ويترفع تاني. */
function vActXls(l, pre) {
  var p = vProj(pre.project) || {}, rows = l.slice().sort(vActCmp).map(function (a) {
    var code = vActCode(a.note), n = function (v) { v = vQn(v); return v == null || isNaN(v) ? '' : v; };
    return [code, a.name || '', DEPT_AR[a.dept] || a.dept || '', a.boq || '', a.area || '', a.unit || '', n(a.total), n(a.base), a.start || '', a.end || '', a.status || '', String(a.note || '').replace(/^\s*\[[^\]]+\]\s*/, '')];
  });
  saveFile(xlsxBlob([{ name: 'الأنشطة', heads: [0], rows: [VACT_COLS].concat(rows), widths: [12, 40, 22, 12, 18, 9, 13, 13, 12, 12, 12, 40] }]), safeFile('البرنامج الزمني ' + (p.short || '')) + '.xlsx');
  toast('✔ الملف اتحمّل', 2500);
}
/** ملف أنشطة جاهز من المقايسة: سطر لكل بند (الكود = رقم البند)، والتواريخ فاضية يملاها هو. البنود اللي ليها نشاط بالفعل ما بتتكررش. */
function vActFromBoq(pid) {
  var go = function () {
    var p = vProj(pid) || {}, l = vBoq(pid);
    if (!l.length) return toast('مقايسة المشروع فاضية. ارفع المقايسة الأول من تبويب «المقايسة والكميات».', 4500);
    var has = {}; vAll('act').forEach(function (a) { if (a.project === pid && a.boq) has[a.boq] = 1; });
    var rows = l.filter(function (b) { return !has[b.no]; }).map(function (b) { var q = vQn(b.qty); return [b.no, boqBrief(b.title), DEPT_AR.siteeng, b.no, '', b.unit || '', q == null || isNaN(q) ? '' : q, 0, '', '', 'لم يبدأ', '']; });
    if (!rows.length) return toast('كل بنود المقايسة ليها أنشطة بالفعل.', 4000);
    saveFile(xlsxBlob([{ name: 'الأنشطة', heads: [0], rows: [VACT_COLS].concat(rows), widths: [12, 40, 22, 12, 18, 9, 13, 13, 12, 12, 12, 40] }]), safeFile('أنشطة من البنود ' + (p.short || '')) + '.xlsx');
    toast('✔ الملف اتحمّل: ' + rows.length + ' بند. املا البداية والنهاية وارفعه.', 5000);
  };
  if (V.files[pid] || V.files[pid] === false) return go();
  vFile(pid); busy('بحمّل مقايسة المشروع…');
  var n = 0, t = setInterval(function () { var g = V.files[pid]; if (g || g === false || ++n > 120) { clearInterval(t); done(); if (g === undefined || g === null) return toast('مقايسة المشروع ما اتحمّلتش. جرّب تاني.', 4000); go(); } }, 150);
}
/** صفحات A3 بالعرض على ورقة الشركة: جدول بيتقسّم لوحده، وراس الجدول بيتكرر في كل صفحة. rows = ['<tr>…</tr>'] */
function vLhTable(o) {
  var box = document.createElement('div'), th = '<thead><tr>' + o.heads.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead>';
  var top = function (i, n) { return '<div class="lh-meta"><span>تاريخ الإصدار: ' + fmtD(today()) + '</span><span>صفحة ' + i + ' / ' + n + '</span></div><h1>' + o.title + '</h1>' + (o.who ? '<div class="lh-who">' + o.who + '</div>' : ''); };
  var page = function (i, n, rows, last) { return lhPage(top(i, n) + '<table class="lh-grid">' + th + '<tbody>' + rows.join('') + '</tbody></table>' + (last && o.note ? '<div class="lh-note">' + o.note + '</div>' : ''), 'a3'); };
  box.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1';
  box.innerHTML = page(99, 99, [], true); document.body.appendChild(box);
  var pg = box.firstChild, tb = pg.querySelector('tbody'), lim = pg.querySelector('.lh-foot').offsetTop - 10 - (pg.querySelector('.lh-note') ? pg.querySelector('.lh-note').offsetHeight + 8 : 0), y0 = pg.getBoundingClientRect().top, out = [[]];
  o.rows.forEach(function (r) {
    tb.insertAdjacentHTML('beforeend', r);
    if (tb.lastElementChild.getBoundingClientRect().bottom - y0 > lim && out[out.length - 1].length) { tb.innerHTML = r; out.push([r]); } else out[out.length - 1].push(r);
  });
  box.remove();
  var html = out.map(function (l, i) { return page(i + 1, out.length, l, i === out.length - 1); }).join('');
  if (o.blob) return pdfSave(html, o.file, 'a3', true); // ملف PDF من غير تنزيل (للرفع على الدرايف)
  lhPrint(html, o.file, true);
}
/** PDF البرنامج الزمني: الأنشطة اللي في القايمة (بالفلتر) وخط زمني لكل نشاط. */
function vActPdf(l, pre) {
  if (!l.length) return toast('مفيش أنشطة في القايمة.', 3000);
  l = l.slice().sort(vActCmp);
  var one = pre && pre.project, a = l.reduce(function (m, x) { return x.start && x.start < m ? x.start : m; }, '9'), b = vActLast(l), n = Math.max(1, vDays(a, b)), pos = function (d) { return Math.max(0, Math.min(100, vDays(a, d) / n * 100)); }, T = function (v) { return esc(vText(String(v == null ? '' : v))); };
  var rows = l.map(function (x) {
    var pc = vActPct(x), late = vActLate(x), cls = x.status === 'مكتمل' ? 'ok' : late ? 'late' : '', xb = vActBar(x, pc, null, pos, cls), bar = x.start && x.end ? '<div class="lh-bar"><b class="' + cls + '" style="inset-inline-start:' + pos(x.start) + '%;width:' + Math.max(1.5, pos(x.end) - pos(x.start)) + '%"><em style="width:' + xb.fill + '%"></em></b>' + xb.ext + (today() >= a && today() <= b ? '<u style="inset-inline-start:' + pos(today()) + '%"></u>' : '') + '</div>' : '';
    return '<tr' + (late ? ' class="off"' : '') + '><td dir="ltr">' + T(vActCode(x.note)) + '</td>' + (one ? '' : '<td class="t">' + T(vProjName(x.project)) + '</td>') + '<td class="t">' + T(x.name) + '</td><td>' + T(DEPT_AR[x.dept] || x.dept) + '</td><td dir="ltr">' + T(x.boq) + '</td><td>' + T(x.area) + '</td><td>' + (x.total != null && x.total !== '' ? T(vN(x.total)) + ' ' + T(x.unit) : '') + '</td><td>' + (x.start ? fmtD(x.start) : '') + '</td><td>' + (x.end ? fmtD(x.end) : '') + '</td><td class="gb">' + bar + '</td><td><b>' + Math.round(pc) + '%</b></td><td>' + T(x.status) + (late ? ' · متأخر' : '') + '</td></tr>';
  });
  var heads = ['الكود'].concat(one ? [] : ['المشروع'], ['النشاط', 'الإدارة المسؤولة', 'بند المقايسة', 'المكان', 'الكمية المخططة', 'البداية', 'النهاية', 'الخط الزمني <small>(' + fmtD(a) + ' ← ' + fmtD(b) + ')</small>', 'الإنجاز', 'الحالة']);
  vLhTable({ title: 'البرنامج الزمني', who: one ? '<span>المشروع: <b>' + esc(vProjName(pre.project)) + '</b></span>' : '', heads: heads, rows: rows, file: 'البرنامج الزمني ' + (one ? (vProj(pre.project) || {}).short || '' : today()),
    note: 'الإنجاز محسوب ' + (vQMode() === 'a' ? 'من الكمية الفعلية' : 'من الكمية التعاقدية') + ' للبنود اللي اتدخلتلها كمية منفذة. الجزء الغامق في الخط الزمني هو المنفذ، والأحمر متأخر' + (today() >= a && today() <= b ? '، والخط الرأسي هو النهارده' : '') + '، والجزء المتقطع بعد الشريط هو المدة الإضافية لزيادة الكميات. ' + l.length + ' نشاط.' });
}
function vGantt(l) {
  var a = l.reduce(function (m, x) { return x.start < m ? x.start : m; }, l[0].start), b = vActLast(l), n = Math.max(1, vDays(a, b)), pos = function (d) { return Math.max(0, Math.min(100, vDays(a, d) / n * 100)); }, ms = [], d = a.slice(0, 7) + '-01';
  while (d <= b) { if (d >= a) ms.push(d); d = ymd(new Date(+d.slice(0, 4), +d.slice(5, 7), 1)); }
  return '<div class="vgw"><div class="vg"><div class="vg-m"><span></span><div>' + ms.map(function (m) { return '<i style="inset-inline-start:' + pos(m) + '%">' + MONTHS_AR[+m.slice(5, 7) - 1] + '</i>'; }).join('') + '</div></div>' + l.map(function (x, i) { var g = vActArea(x), one = l.every(function (y) { return y.project === l[0].project; }), sep = one && l.some(function (y) { return vActArea(y) !== vActArea(l[0]); }) && (i === 0 || vActArea(l[i - 1]) !== g) ? '<div class="vg-h"><b class="nt">' + esc(g) + '</b> <small>(' + l.filter(function (y) { return vActArea(y) === g; }).length + ')</small></div>' : ''; return sep + '<button class="vg-r" onclick="vgo(\'act/' + x.id + '\')"><span class="nt">' + esc(x.name) + '</span><div>' + (today() >= a && today() <= b ? '<u style="inset-inline-start:' + pos(today()) + '%"></u>' : '') + '<b class="' + (x.status === 'مكتمل' ? 'ok' : vActLate(x) ? 'bad' : '') + '" style="inset-inline-start:' + pos(x.start) + '%;width:' + Math.max(1.5, pos(x.end) - pos(x.start)) + '%"><em style="width:' + vActBar(x, vActPct(x), null, pos).fill + '%"></em><small class="nt">' + Math.round(vActPct(x)) + '%</small></b>' + vActBar(x, vActPct(x), null, pos, x.status === 'مكتمل' ? 'ok' : vActLate(x) ? 'bad' : '').ext + '</div></button>'; }).join('') + '</div></div><div class="muted">الخط الرأسي هو النهارده. الجزء الغامق هو المنفذ، والأحمر متأخر، والجزء المتقطع بعد الشريط هو المدة الإضافية لزيادة الكميات.</div>';
}
function vTabQuality(p) { return (canCases() && (canProjRep(p.id) || sfSafe().some(function (x) { return x.id === p.id; })) ? vNavs([]) + '<button class="vnav" onclick="vOut(\'openSafety\',\'' + p.id + '\',\'teams\')"><span class="dept-ic">' + ic('vest') + '</span><span class="grow"><b>المخالفات والجزاءات</b><small>مخالفات السيفتي بالصور وجزاءات الموظفين والعمال</small></span>' + ic('left') + '</button>' : '') + vListBox('iss', { project: p.id }, 'iss_p'); }
function vBoqStat(pid, no) { var a = vAll('act').filter(function (x) { return x.project === pid && x.boq === no; }), e = vEntries(pid).filter(function (x) { return x.boq === no; }), pc = null; e.slice().reverse().forEach(function (x) { if (x.percent != null) pc = x.percent; }); return { acts: a, done: vSum(a, vActDone), e: e, ph: vSum(e, function (x) { return x.photos.length; }), pct: pc }; }
// ================= بحث في بنود المقايسة (بالرقم أو بالكلام) =================
/** VBS[pid] = اللي مكتوب في خانة البحث. الجدول بيترسم كله، والبحث بيخفي الصفوف اللي مش مطابقة من غير ما يعيد الرسم. */
var VBS = {};
function vNzAr(s) { return String(s == null ? '' : s).replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 0x660; }).toLowerCase().replace(/[.\-_\/]+/g, '-').replace(/\s+/g, ' ').trim(); }
/** كل كلمة في البحث لازم تبقى في رقم البند (5-3 بتلاقي 5-3 و5-3-1 وك-5-3) أو في البيان. */
function vBoqHit(b, q) {
  var n = vNzAr(b.no), t = vNzAr(b.title) + ' ' + vNzAr(boqShort(b.title));
  return q.split(' ').every(function (w) { return !w || n === w || n.indexOf(w + '-') === 0 || n.slice(-(w.length + 1)) === '-' + w || n.indexOf('-' + w + '-') >= 0 || t.indexOf(w) >= 0; });
}
function vBoqFind(pid, v) {
  if (v != null) VBS[pid] = v;
  var q = vNzAr(VBS[pid]), l = vBoq(pid), all = l.filter(function (b) { return !b.section; }).length, box = $('vbs_t'), c = $('vbs_n'), x = $('vbs_x'), m = 0;
  if (!box) return;
  [].forEach.call(box.querySelectorAll('tbody tr'), function (tr, i) { var b = l[i], ok = !q || !b || !b.section && vBoqHit(b, q); tr.style.display = ok ? '' : 'none'; if (ok && b && !b.section) m++; });
  if (c) c.textContent = q ? m + ' بند من ' + all : all + ' بند';
  if (x) x.style.display = q ? '' : 'none';
}
function vBoqFindHtml(pid) {
  var P = jsArgP(pid);
  setTimeout(function () { vBoqFind(pid); }, 0);
  return '<div class="row no-print" style="margin-bottom:8px;gap:8px"><input type="search" data-q class="grow" id="vbs_q" placeholder="بحث برقم البند أو بالكلام… مثلًا 5-3 أو حقن شروخ" value="' + esc(VBS[pid] || '') + '" oninput="vBoqFind(\'' + P + '\',this.value)"><button class="btn ghost small" id="vbs_x" style="display:none" onclick="$(\'vbs_q\').value=\'\';vBoqFind(\'' + P + '\',\'\')">✕</button></div><div class="muted no-print" id="vbs_n" style="margin-bottom:6px"></div>';
}
function vTabBoq(p) {
  var full = vR.full(p.id), ed = vR.tab(p.id, 'boq') >= 2, l = vBoq(p.id), P = jsArgP(p.id), pc = function (v) { return v == null ? '—' : '<span class="vpw">' + vPct(v) + '<b class="nt">' + Math.round(v) + '%</b></span>'; },
    H = ['رقم البند', 'مختصر منطوق البند', 'الوحدة', 'الكمية التعاقدية', 'الكمية الفعلية'].concat(full ? ['الكمية المنفذة', 'الإنجاز من التعاقدي', 'الإنجاز من الفعلي'] : [], ed ? [''] : []),
    rows = l.map(function (b) {
      var x = vBq(p.id, b.no), a = x ? vQn(x.a) : null, d = x ? vQn(x.d) : null;
      return { go: 'boq/' + p.id + '/' + b.no, c: ['<span class="code">' + esc(b.no) + '</span>', '<b class="nt">' + esc(boqShort(b.title)) + '</b>', '<span class="nt">' + esc(b.unit || '') + '</span>', vN(+b.qty || 0), a == null ? '—' : vN(a)]
        .concat(full ? [d == null ? '—' : vN(d), pc(vBqPct(p.id, b.no, 'c')), pc(a ? vBqPct(p.id, b.no, 'a') : null)] : [], ed ? ['<button class="btn ghost small" title="تحديث الكميات" onclick="event.stopPropagation();vBqEdit(\'' + P + '\',\'' + jsArgP(b.no) + '\')">' + ic('edit') + '</button>'] : []) };
    });
  V.x1 = function () { vBoqXls(p, full); };
  V.p1 = function () { vBoqPdf(p, full); };
  return vBqWarn() + (vBoqUpOk(p.id) && (VBI[p.id] || {}).open ? vBoqUpHtml(p.id) : '') + (ed && VBQ[p.id] ? vBqUpHtml(p.id) : '') + vSec('بنود المقايسة', l.length ? (ed ? '<div class="muted" style="margin-bottom:8px">الكمية الفعلية والكمية المنفذة بتتدخل باليد من زرار ✏ جنب البند، أو كلها مرة واحدة من «رفع ملف الكميات»: نزّل ملف Excel، وعدّل العمودين «الكمية الفعلية» و«الكمية المنفذة»، وارفعه. والمنفذة بتظهر في نسبة إنجاز أنشطة البند في البرنامج الزمني.</div>' : '') + vBoqFindHtml(p.id) + '<div id="vbs_t">' + vTable(H, rows) + '</div>' : vEmpty('المقايسة لسه ما اترفعتش.'),
    (l.length ? vBtn('Excel', 'V.x1()', 'download', 'ghost') + vBtn('طباعة PDF', 'V.p1()', 'print', 'ghost') : '') + (ed && l.length && full ? '<label class="btn small secondary" style="margin:0">' + ic('upload') + '<span>رفع ملف الكميات</span><input type="file" accept=".xlsx" class="hide" onchange="vBqFile(\'' + P + '\',this)"></label>' : '') + (vBoqUpOk(p.id) && !(VBI[p.id] || {}).open ? vBtn(l.length ? 'تحديث المقايسة' : 'رفع المقايسة', 'VBI[\'' + P + '\']={open:1};vRR()', 'upload', 'secondary') : '')) + (full ? vListBox('mov', { project: p.id }, 'mov_p') : '');
}
/** Excel المقايسة بنفس ترتيب شيت «المقايسة» بتاع المهارة (9 أعمدة)، علشان يتعدّل ويترفع تاني. اللي مش بيشوف المنفذ أعمدته 6-8 فاضية. */
function vBoqXls(p, full) {
  var l = vBoq(p.id), c = function (v) { return { v: v, s: 'cell' }; }, n = function (v) { v = vQn(v); return v == null || isNaN(v) ? '' : v; };
  var H = ['رقم البند', 'مختصر منطوق البند', 'الوحدة', 'الكمية التعاقدية', 'الكمية الفعلية', full ? 'الكمية المنفذة' : '', full ? 'الإنجاز من التعاقدي' : '', full ? 'الإنجاز من الفعلي' : '', 'منطوق البند كامل'];
  var rows = l.map(function (b, i) {
    var x = vBq(p.id, b.no) || {}, r = i + 2;
    return [c(b.no), c(boqShort(b.title)), c(b.unit || ''), c(+b.qty || 0), c(n(x.a))].concat(full ? [c(n(x.d)), { v: '', s: 'pct', f: 'IF(OR(D' + r + '="",D' + r + '=0,F' + r + '=""),"",F' + r + '/D' + r + ')' }, { v: '', s: 'pct', f: 'IF(OR(E' + r + '="",E' + r + '=0,F' + r + '=""),"",F' + r + '/E' + r + ')' }] : [c(''), c(''), c('')], [c(b.title || '')]);
  });
  saveFile(xlsxBlob([{ name: 'المقايسة', heads: [0], rows: [H].concat(rows), widths: [10, 45, 9, 15, 15, 15, 15, 15, 70] }]), safeFile('مقايسة ' + p.short) + '.xlsx');
  toast('✔ الملف اتحمّل', 2500);
}
function vBoqPdf(p, full) {
  var l = vBoq(p.id); if (!l.length) return;
  var T = function (v) { return esc(String(v == null ? '' : v)); }, pc = function (v) { return v == null ? '—' : Math.round(v) + '%'; };
  var rows = l.map(function (b) {
    var x = vBq(p.id, b.no), a = x ? vQn(x.a) : null, d = x ? vQn(x.d) : null;
    return '<tr><td dir="ltr">' + T(b.no) + '</td><td class="t">' + T(boqShort(b.title)) + '</td><td>' + T(b.unit) + '</td><td>' + vN(+b.qty || 0) + '</td><td>' + (a == null ? '—' : vN(a)) + '</td>' + (full ? '<td>' + (d == null ? '—' : vN(d)) + '</td><td><b>' + pc(vBqPct(p.id, b.no, 'c')) + '</b></td><td><b>' + pc(a ? vBqPct(p.id, b.no, 'a') : null) + '</b></td>' : '') + '</tr>';
  });
  vLhTable({ title: 'المقايسة والكميات', who: '<span>المشروع: <b>' + esc(vProjName(p.id)) + '</b></span>', heads: ['رقم البند', 'مختصر منطوق البند', 'الوحدة', 'الكمية التعاقدية', 'الكمية الفعلية'].concat(full ? ['الكمية المنفذة', 'الإنجاز من التعاقدي', 'الإنجاز من الفعلي'] : []), rows: rows, file: 'مقايسة ' + p.short,
    note: l.length + ' بند. الإنجاز من التعاقدي = المنفذة ÷ التعاقدية، والإنجاز من الفعلي = المنفذة ÷ الفعلية.' });
}
// ================= تحديث الكميات الفعلية والمنفذة من ملف Excel =================
/** VBQ[pid] = {file, pv}. بيقرا رقم البند (عمود 1) والفعلية (عمود 5) والمنفذة (عمود 6) بس. الخانة الفاضية = الكمية زي ما هي. */
var VBQ = {};
function vBqFile(pid, input) {
  var f = input.files[0]; input.value = ''; if (!f) return;
  if (!/\.xlsx$/i.test(f.name)) return toast('اختار ملف Excel (.xlsx).', 3500);
  var r = new FileReader();
  r.onload = function () {
    xlsxRead(r.result).then(function (l) {
      var g = l.filter(function (x) { return String(x.name).trim() === 'المقايسة'; })[0] || l[0];
      if (!g) throw new Error('الملف فاضي.');
      VBQ[pid] = { file: f.name, pv: vBqParse(pid, g) }; vRR(); window.scrollTo(0, 0);
    }).catch(function (e) { toast(e.message, 5000); });
  };
  r.readAsArrayBuffer(f);
}
function vBqParse(pid, g) {
  var out = { items: [], errs: [], warn: [], miss: [], same: 0 }, seen = {}, cl = function (v) {
    v = normNum(v); if (v === '') return '';
    if (!/^\d+(\.\d+)?(e-?\d+)?$/i.test(v) || isNaN(+v)) return null;
    return String(Math.round(+v * 1e4) / 1e4);
  };
  g.forEach(function (c, i) {
    var no = String(c[0] == null ? '' : c[0]).trim(); if (!no || /^رقم/.test(no)) return;
    var b = vBoqItem(pid, no); if (!b) { if (String(c[3] || c[4] || c[5] || '').trim()) out.miss.push(no); return; }
    if (seen[no]) return out.errs.push({ n: i + 1, m: 'البند متكرر في الملف', v: no }); seen[no] = 1;
    var a = cl(c[4]), d = cl(c[5]), x = vBq(pid, no) || {}, oa = vQn(x.a), od = vQn(x.d);
    if (a === null) out.errs.push({ n: i + 1, m: 'الكمية الفعلية مش رقم', v: c[4] });
    if (d === null) out.errs.push({ n: i + 1, m: 'الكمية المنفذة مش رقم', v: c[5] });
    if (a === null || d === null) return;
    var na = a === '' ? oa : +a, nd = d === '' ? od : +d;
    if (na === oa && nd === od) { out.same++; return; }
    var q = +b.qty || 0, base = na ? na : q;
    if (nd != null && base && nd > base + 1e-9) out.warn.push({ no: no, v: vN(nd) + ' / ' + vN(base) });
    out.items.push({ no: no, t: boqShort(b.title), u: b.unit || '', oa: oa, od: od, na: na, nd: nd, rec: { no: no, q: String(q), a: na == null ? '' : String(na), d: nd == null ? '' : String(nd) } });
  });
  return out;
}
function vBqUpHtml(pid) {
  var s = VBQ[pid], pv = s.pv, P = jsArgP(pid), q = function (o, n) { return o === n ? (n == null ? '—' : vN(n)) : '<s class="muted">' + (o == null ? '—' : vN(o)) + '</s> ← <b>' + (n == null ? '—' : vN(n)) + '</b>'; };
  var h = '<div class="muted">الملف: <span class="nt">' + esc(s.file) + '</span>. بيتقري منه رقم البند والكمية الفعلية والكمية المنفذة بس، والخانة الفاضية بتسيب الكمية زي ما هي. المقايسة نفسها مش بتتغيّر.</div>';
  h += '<div class="alert ' + (pv.errs.length ? 'err' : 'ok') + '"><span class="nt">' + pv.items.length + '</span> <span>بند هيتحدّث</span> · <span class="nt">' + pv.same + '</span> <span>من غير تغيير</span>' + (pv.errs.length ? ' · <span class="nt">' + pv.errs.length + '</span> <span>غلطة</span>' : '') + '</div>';
  if (pv.errs.length) h += '<div class="alert err">' + pv.errs.slice(0, 30).map(function (e) { return '✕ <span>سطر</span> <span class="nt">' + e.n + '</span>: <span>' + esc(e.m) + '</span> <span class="nt">«' + esc(e.v) + '»</span>'; }).join('<br>') + '</div>';
  if (pv.miss.length) h += '<div class="alert warn">⚠ <span>البنود دي مش موجودة في مقايسة المشروع ومش هتتحفظ:</span> <span class="nt" dir="ltr">' + esc(pv.miss.slice(0, 30).join('، ')) + (pv.miss.length > 30 ? ' …' : '') + '</span></div>';
  if (pv.warn.length) h += '<div class="alert warn">' + pv.warn.slice(0, 20).map(function (w) { return '⚠ <span>بند</span> <span class="nt">' + esc(w.no) + '</span>: <span>المنفذة أكبر من الكمية</span> <span class="nt" dir="ltr">(' + esc(w.v) + ')</span>'; }).join('<br>') + '<br><small>التنبيهات دي ما بتمنعش الحفظ.</small></div>';
  if (pv.items.length) h += '<div style="max-height:50vh;overflow:auto">' + vTable(['رقم البند', 'مختصر منطوق البند', 'الكمية الفعلية', 'الكمية المنفذة'], pv.items.map(function (x) { return { c: ['<span class="code">' + esc(x.no) + '</span>', '<span class="nt">' + esc(x.t) + '</span>', q(x.oa, x.na), q(x.od, x.nd)] }; })) + '</div>';
  h += '<div class="row" style="margin-top:10px"><button class="btn ghost" onclick="VBQ[\'' + P + '\']=null;vRR()">إلغاء</button><div class="grow"></div>' + (!pv.errs.length && pv.items.length ? '<button class="btn" onclick="vBqUpSave(\'' + P + '\')">✔ حفظ كميات ' + pv.items.length + ' بند</button>' : '') + '</div>';
  return vSec('تحديث الكميات من Excel', h);
}
function vBqUpSave(pid) {
  var s = VBQ[pid], pv = s && s.pv; if (!pv || pv.errs.length || !pv.items.length || V.saving) return;
  var l = pv.items.map(function (x) { return x.rec; }), parts = [];
  for (var i = 0; i < l.length; i += 3000) parts.push(l.slice(i, i + 3000));
  vDo(parts.reduce(function (p, x) { return p.then(function () { return vRpc('v36_set_bq', { p_project: pid, p_items: x }); }); }, Promise.resolve()), function () { VBQ[pid] = null; toast('✔ اتحفظت كميات ' + l.length + ' بند', 4000); vRR(); });
}
/** تحديث الكمية الفعلية والمنفذة لبند (v36_set_bq). فاضي = مش متسجلة. */
function vBqEdit(pid, no) {
  var b = vBoqItem(pid, no), x = vBq(pid, no) || {}, P = jsArgP(pid), N = jsArgP(no), who = x.by && vPerson(x.by);
  if (!b) return toast('البند ده مش موجود في المقايسة.', 3000);
  vModal('تحديث كميات البند ' + esc(no), '<p class="nt"><b>' + esc(boqShort(b.title)) + '</b></p><div class="muted">الكمية التعاقدية: <b class="nt">' + vN(+b.qty || 0) + ' ' + esc(b.unit || '') + '</b></div>' +
    '<div class="emp-two"><div><label>الكمية الفعلية (' + esc(b.unit || '') + ')</label><input id="v_bqa" inputmode="decimal" dir="ltr" value="' + (vQn(x.a) == null ? '' : vQn(x.a)) + '" placeholder="بعد الحصر على الطبيعة"></div>' +
    '<div><label>الكمية المنفذة (' + esc(b.unit || '') + ')</label><input id="v_bqd" inputmode="decimal" dir="ltr" value="' + (vQn(x.d) == null ? '' : vQn(x.d)) + '" placeholder="لحد النهارده"></div></div>' +
    (x.at ? '<div class="muted">آخر تحديث: ' + vDate(String(x.at).slice(0, 10)) + (who ? ' · <span class="nt">' + esc(who.n) + '</span>' : '') + '</div>' : '') + '<div class="muted">سيب الخانة فاضية لو لسه ما اتحددتش. كل تحديث بيتسجّل في سجل الحركة.</div><div id="v_err"></div>',
    '<button class="btn" onclick="vBqOk(\'' + P + '\',\'' + N + '\')">' + ic('check') + '<span>حفظ</span></button>');
}
function vBqOk(pid, no) {
  var rd = function (id) { var v = normNum($(id).value); return v === '' ? '' : v; }, a = rd('v_bqa'), d = rd('v_bqd'), b = vBoqItem(pid, no);
  if ([a, d].some(function (v) { return v !== '' && !/^\d{1,12}(\.\d{1,4})?$/.test(v); })) return toast('اكتب أرقام بس (لحد 4 أرقام بعد العلامة).', 3500);
  vClose(); vDo(vRpc('v36_set_bq', { p_project: pid, p_items: [{ no: no, q: b ? String(+b.qty || 0) : '', a: a, d: d }] }), function () { toast('✔ الكميات اتحفظت'); vRR(); });
}
/** رقم مكتوب بالعربي أو بفاصلة: 1٬250٫5 ← 1250.5 */
function normNum(s) { return String(s == null ? '' : s).trim().replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 0x660; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 0x6F0; }).replace(/[٬,\s]/g, '').replace('٫', '.'); }function vOpenBoq(pid) { vOpenDoc(pid, 'during'); var n = 0, t = setInterval(function () { if (S.view === 'project' && S.project && S.project.id === pid && $('overlay').style.display === 'none') { clearInterval(t); goDTab('boq'); } else if (++n > 40) clearInterval(t); }, 100); }
// ================= رفع المقايسة من تبويب «المقايسة والكميات» =================
/** نفس مقايسة التوثيق أثناء الأعمال (boq وقت التجهيز، وduring.boq بعد مرحلة أثناء الأعمال)، فاللي يترفع هنا بيظهر هناك وانت بتختار البند. VBI[pid] = {open, text, pv} */
var VBI = {};
/** الزرار بيظهر لأي حد عنده تعديل على المقايسة (عضو مجلس الإدارة دايمًا). المقايسة بتترفع وقت تجهيز المشروع، من غير ما يتنقل لمرحلة أثناء الأعمال. */
function vBoqUpOk(pid) { return vR.tab(pid, 'boq') >= 2 && canDocs(); }
function vBoqUpHtml(pid) {
  var s = VBI[pid], P = jsArgP(pid), has = vBoq(pid).length, f = vFile(pid), x = V.files[pid];
  var cancel = '<button class="btn ghost small" onclick="VBI[\'' + P + '\']={};vRR()">إلغاء</button>';
  if (x === undefined || x === null) return vSec('رفع المقايسة المعتمدة', '<div class="muted">بحمّل ملف المشروع…</div>');
  if (!f) return vSec('رفع المقايسة المعتمدة', '<div class="muted">ملف التوثيق بتاع المشروع مش متاح دلوقتي. جرّب تاني بعد شوية.</div><div class="row" style="margin-top:8px">' + cancel + '</div>');
  var h = '<div class="muted">من Excel: حدد الأعمدة بالترتيب <b><span>رقم البند</span> · <span>البيان</span> · <span>الوحدة</span> · <span>الكمية</span></b> وانسخها والصقها هنا. ولو معاها <b><span>الكمية الفعلية</span> · <span>الكمية المنفذة</span></b> بيتحفظوا: بأسامي الأعمدة لو نسخت سطر العناوين (والفئة والسعر والإجمالي بيتسابوا)، أو العمودين 5 و6 لو من غير عناوين. الخانة الفاضية ما بتمسحش الكمية المتسجلة، وهتشوف القديم والجديد قبل الحفظ. ولو فيه «منطوق البند كامل» بيبقى هو البيان. السطر اللي مالوش رقم بيبقى مجموعة. أو ارفع ملف Excel أو CSV.</div>' +
    '<textarea id="vbi_t" style="min-height:130px;margin-top:10px;font-size:13px" dir="auto" placeholder="1-1	إزالة البياض المتهالك للحوائط حتى طبقة الحجر	م2	350" oninput="VBI[\'' + P + '\'].text=this.value;VBI[\'' + P + '\'].pv=null">' + esc(s.text || '') + '</textarea>' +
    '<div class="row" style="margin-top:8px"><label class="btn ghost small" style="margin:0">ملف Excel أو CSV<input type="file" accept=".csv,.txt,.json,.xlsx,.xls" class="hide" onchange="vBoqUpFile(\'' + P + '\',this)"></label><button class="btn ghost small" onclick="VBI[\'' + P + '\']={};vRR()">إلغاء</button><div class="grow"></div><button class="btn secondary" onclick="vBoqUpPv(\'' + P + '\')">معاينة</button></div>';
  var pv = s.pv;
  if (pv) {
    var items = pv.items.filter(function (x) { return !x.section; }), grp = pv.items.length - items.length;
    pv.errors.forEach(function (e) { h += '<div class="alert err">✕ ' + esc(e) + '</div>'; });
    var qd = pv.qd || [], ovr = qd.filter(function (x) { return x.over; });
    h += '<div class="alert ' + (pv.errors.length ? 'warn' : 'ok') + '"><span class="nt">' + items.length + '</span> <span>بند</span> · <span class="nt">' + grp + '</span> <span>مجموعة</span>' + (qd.length ? ' · <span class="nt">' + qd.length + '</span> <span>بند الكمية الفعلية أو المنفذة فيه هتتغيّر</span>' : '') + '</div>';
    h += '<div class="muted">' + (pv.hdr ? 'الأعمدة اتقرت بأساميها من سطر العناوين (الفئة والسعر والإجمالي والنسب بيتسابوا).' : 'مفيش سطر عناوين: العمود 5 = الكمية الفعلية والعمود 6 = الكمية المنفذة (ترتيب ملف المقايسة بتاع التطبيق).') + ' الخانة الفاضية بتسيب الكمية المتسجلة زي ما هي.</div>';
    if (qd.length) {
      var q = function (o, n) { return o === n ? (n == null ? '—' : vN(n)) : '<s class="muted">' + (o == null ? '—' : vN(o)) + '</s> ← <b>' + (n == null ? '—' : vN(n)) + '</b>'; };
      h += '<div class="vch"><h3>الكميات: القديم ← الجديد</h3></div><div style="max-height:40vh;overflow:auto">' + vTable(['رقم البند', 'البيان', 'الكمية الفعلية', 'الكمية المنفذة'], qd.map(function (x) {
        return { c: ['<span class="code">' + esc(x.no) + '</span>', '<span class="nt">' + esc(x.t) + '</span>', q(x.oa, x.na), q(x.od, x.nd) + (x.over ? ' <span class="chip warn">متسجلة قبل كده</span>' : '')] };
      })) + '</div>';
      if (ovr.length) h += '<div class="alert warn">⚠ <span class="nt">' + ovr.length + '</span> <span>بند ليه كمية منفذة متسجلة قبل كده (اتدخلت بإيد المهندسين أو من رفع قبل كده) والملف فيه رقم تاني.</span>' +
        '<label class="row" style="margin-top:8px"><input type="checkbox" style="width:auto" ' + (s.ovr ? 'checked' : '') + ' onchange="VBI[\'' + P + '\'].ovr=this.checked"> <span>اكتب الكميات المنفذة الجديدة فوق المتسجلة في البنود دي</span></label><small>لو سبتها من غير علامة، الكميات المنفذة المتسجلة بتفضل زي ما هي، والجديد بيتحفظ بس في البنود اللي ما كانش فيها منفذة.</small></div>';
    }
    if (pv.items.length) h += '<div style="max-height:50vh;overflow:auto">' + vTable(['رقم البند', 'البيان', 'الوحدة', 'الكمية'], pv.items.slice(0, 400).map(function (x) {
      return x.section ? { c: ['', '<b class="nt">' + esc(x.title) + '</b>', '', ''] } : { c: ['<span class="code">' + esc(x.no) + '</span>', '<span class="nt">' + esc(x.title) + '</span>', '<span class="nt">' + esc(x.unit || '') + '</span>', esc(x.qty || '')] };
    })) + (pv.items.length > 400 ? '<div class="muted">… و' + (pv.items.length - 400) + ' سطر كمان</div>' : '') + '</div>';
    if (!pv.errors.length) h += '<div class="row" style="margin-top:10px">' + (has
      ? '<button class="btn" onclick="vBoqUpSave(\'' + P + '\',\'merge\')">✔ تحديث وإضافة</button><button class="btn ghost" onclick="vBoqUpSave(\'' + P + '\',\'replace\')">استبدال المقايسة كلها</button>'
      : '<button class="btn block" onclick="vBoqUpSave(\'' + P + '\',\'replace\')">✔ اعتماد المقايسة</button>') + '</div>';
  }
  return vSec(has ? 'تحديث المقايسة' : 'رفع المقايسة المعتمدة', h);
}
function vBoqUpPv(pid) { var s = VBI[pid]; if ($('vbi_t')) s.text = $('vbi_t').value; s.pv = vBoqUpDiff(pid, parseBoq(s.text)); s.ovr = false; vRR(); }
/**
 * الكميات الفعلية والمنفذة في الملف مقارنة باللي متسجل: pv.qd = [{no, t, oa, od, na, nd, over}].
 * الخانة الفاضية = الكمية زي ما هي (ما بتمسحش). over = البند ليه منفذة متسجلة والملف فيه رقم تاني.
 */
function vBoqUpDiff(pid, pv) {
  var qd = [], bad = [];
  pv.items.forEach(function (x) {
    if (x.section || x.aq == null && x.dq == null) return;
    var a = vQ4(x.aq), d = vQ4(x.dq), num = function (v) { return v === '' || /^\d{1,12}(\.\d{1,4})?$/.test(v); };
    if (!num(a) || !num(d)) return bad.push(x.no);
    var o = vBq(pid, x.no) || {}, oa = vQn(o.a), od = vQn(o.d), na = a === '' ? oa : +a, nd = d === '' ? od : +d;
    if (na === oa && nd === od) return;
    qd.push({ no: x.no, t: boqShort(x.title), q: vQ4(x.qty), oa: oa, od: od, na: na, nd: nd, over: od != null && nd !== od });
  });
  if (bad.length) pv.errors.push('الكمية الفعلية أو المنفذة مش رقم في البنود دي: ' + bad.slice(0, 15).join('، ') + (bad.length > 15 ? ' …' : ''));
  pv.qd = qd; return pv;
}
function vBoqUpFile(pid, input) {
  var f = input.files[0]; if (!f) return;
  if (/\.xls$/i.test(f.name)) { input.value = ''; return alert('الملف ده Excel قديم (.xls).\nافتحه في Excel واحفظه بصيغة xlsx وارفعه تاني.'); }
  var r = new FileReader();
  if (/\.xlsx$/i.test(f.name)) { // شيت «المقايسة» (أو أول شيت) بيتحوّل لنفس شكل اللصق من Excel
    input.value = '';
    r.onload = function () {
      xlsxRead(r.result).then(function (l) {
        var g = l.filter(function (x) { return String(x.name).trim() === 'المقايسة'; })[0] || l[0]; if (!g) throw new Error('الملف فاضي.');
        var s = VBI[pid]; s.text = g.map(function (c) { return c.map(function (x) { return String(x == null ? '' : x).replace(/[\t\r\n]+/g, ' ').trim(); }).join('\t'); }).filter(function (t) { return t.replace(/\t/g, '').trim(); }).join('\n'); s.pv = vBoqUpDiff(pid, parseBoq(s.text)); s.ovr = false; vRR();
      }).catch(function (e) { toast(e.message, 5000); });
    };
    return r.readAsArrayBuffer(f);
  }
  r.onload = function () { var s = VBI[pid]; s.text = String(r.result); s.pv = vBoqUpDiff(pid, parseBoq(s.text)); s.ovr = false; vRR(); };
  r.readAsText(f, 'utf-8');
}
/** رقم من Excel زي 69.78400000000001 بيتقرّب لـ 4 أرقام بعد العلامة. اللي مش رقم بيرجع زي ما هو علشان يتقال عليه غلط. */
function vQ4(v) { v = normNum(v); return v !== '' && /^\d+(\.\d+)?(e-?\d+)?$/i.test(v) && !isNaN(+v) ? String(Math.round(+v * 1e4) / 1e4) : v; }
function vBoqUpSave(pid, mode, force) {
  var s = VBI[pid]; if (!s || !s.pv || s.pv.errors.length) return;
  if (!force && mode === 'replace' && vBoq(pid).length && !confirm('استبدال المقايسة الحالية كلها بالجديدة؟')) return;
  // الكميات: بنبعت الفعلية والمنفذة الاتنين دايمًا (القديم مكان الفاضي)، فالخانة الفاضية عمرها ما بتمسح. المنفذة المتسجلة ما بتتغيّرش إلا بالعلامة في المعاينة
  var items = s.pv.items.map(function (x) { if (x.section || x.aq == null && x.dq == null) return x; var y = Object.assign({}, x); delete y.aq; delete y.dq; return y; });
  var str = function (v) { return v == null ? '' : String(v); }, qs = [];
  (s.pv.qd || []).forEach(function (x) {
    var d = x.over && !s.ovr ? x.od : x.nd;
    if (x.na === x.oa && d === x.od) return;
    qs.push({ no: x.no, q: /^\d{1,12}(\.\d{1,6})?$/.test(x.q) ? x.q : '', a: str(x.na), d: str(d) });
  });
  busy('بحفظ المقايسة…');
  api('saveBoq', pid, items, mode, !!force).then(function (p) {
    V.files[pid] = p; V.c = null; if (S.project && S.project.id === pid) S.project = p; if (typeof BQ !== 'undefined') BQ.open = {};
    return (qs.length ? vRpc('v36_set_bq', { p_project: pid, p_items: qs }).then(function () { return vLoad(1); }) : Promise.resolve()).then(function () {
      VBI[pid] = {}; done(); toast('✔ اتحفظت المقايسة: ' + vBoq(pid).length + ' بند' + (qs.length ? ' · وكميات ' + qs.length + ' بند' : ''), 4000); vRR();
    }, function (e) { VBI[pid] = {}; done(); toast('المقايسة اتحفظت، بس الكميات الفعلية والمنفذة ما اتحفظتش: ' + e.message, 6000); vRR(); });
  }).catch(function (e) {
    var m = /^BOQ_PENDING:(.*)/.exec(e && e.message || '');
    if (!m) return fail(e);
    done();
    if (confirm('البنود دي بدأ عليها رفع صور ومش موجودة في المقايسة الجديدة:\n' + m[1] + '\nلو كمّلت، اللي صوره لسه بتترفع هيحتاج يختار بند تاني. تكمّل؟')) vBoqUpSave(pid, mode, true);
  });
}
/** إشعار تذكير التقارير (phase24): x:prep/<المشروع>/<w|m> بيفتح «رفع على الدرايف» في تقارير المشروع. */
V.P.prep = function (pid, k) {
  setTimeout(function () { prFromNotif(decodeURIComponent(pid || ''), k); }, 0);
  return '<div class="empty">بفتح تقارير المشروع…</div>';
};
V.P.boq = function (pid, no) {
  var p = vProj(pid); no = decodeURIComponent(no || ''); var b = p && vBoqItem(pid, no); if (!p || !vR.tab(pid, 'boq')) return vDeny(); if (!b) return vEmpty('البند ده مش موجود في المقايسة.');
  var full = vR.full(pid), ph = full && vR.tab(pid, 'photos') > 0, s = vBoqStat(pid, no), q = +b.qty || 0, rq = vAll('req').filter(function (r) { return r.project === pid && (r.boq === no || s.acts.some(function (a) { return a.id === r.act; })); }), iss = vAll('iss').filter(function (i) { return i.project === pid && i.boq === no; }), pr = vR.price(pid), cost = pr ? vSum(vAll('po').filter(function (o) { return rq.some(function (r) { return r.id === o.req; }) && o.status === 'معتمد'; }), vPoTotal) : 0;
  V.title = 'بند ' + no; V.crumb = [['الرئيسية', 'home'], ['المشروعات', 'projects'], ['<span class="nt">' + esc(p.short) + '</span>', 'p/' + pid + '/boq'], ['بند ' + esc(no)]];
  return '<section class="card vdh"><div class="vdh-i">' + ic('layers') + '</div><div class="grow"><div class="vdh-c"><span class="code">' + esc(no) + '</span></div><h2 class="nt">' + esc(boqShort(b.title)) + '</h2><p class="nt" style="margin:6px 0 0">' + esc(b.title) + '</p></div><div class="vacts">' + (vR.tab(pid, 'boq') >= 2 ? vBtn('تحديث الكميات', 'vBqEdit(\'' + jsArgP(pid) + '\',\'' + jsArgP(no) + '\')', 'edit', 'secondary') : '') + (ph ? vBtn('صور البند', 'vOpenDoc(\'' + pid + '\',\'during\',\'' + jsArgP(no) + '\')', 'camera', '') : '') + '</div></section>' +
    vKpi([['الكمية التعاقدية', vN(q) + ' <small class="nt">' + esc(b.unit || '') + '</small>', 'layers'], ['الكمية الفعلية', vBq(pid, no) && vQn(vBq(pid, no).a) != null ? vN(vQn(vBq(pid, no).a)) : '—', 'layers'], !full ? null : ['الكمية المنفذة', vBq(pid, no) && vQn(vBq(pid, no).d) != null ? vN(vQn(vBq(pid, no).d)) : '—', 'check', '', '', [['من التعاقدي', vBqPct(pid, no, 'c')], ['من الفعلي', vBq(pid, no) && vQn(vBq(pid, no).a) ? vBqPct(pid, no, 'a') : null]].filter(function (x) { return x[1] != null; }).map(function (x) { return Math.round(x[1]) + '% ' + x[0]; }).join(' · ')], !ph ? null : ['التوثيق', s.e.length, 'camera', '', '', s.ph + ' صورة' + (s.pct != null ? ' · آخر نسبة ' + s.pct + '%' : '')], pr ? ['مشتريات معتمدة', vMoney(cost), 'cart'] : null]) +
    (!ph ? '' : vSec('صور التوثيق أثناء الأعمال', vShots(pid, s.e))) + (!full || !vR.tab(pid, 'plan') ? '' : vSec('الأنشطة في البرنامج الزمني', vTable(['النشاط', 'المشروع', 'النهاية', 'الإنجاز', 'الحالة'], s.acts.map(vActRow)), vR.tab(pid, 'plan') >= 2 ? vBtn('إضافة نشاط', 'vForm(\'act\',\'\',{project:\'' + pid + '\',boq:\'' + jsArgP(no) + '\',unit:\'' + jsArgP(b.unit || '') + '\',total:\'' + q + '\'})', 'plus', 'secondary') : '')) +
    (!vR.buys(pid) ? '' : vSec('طلبات الاحتياج', vTable(['الطلب', 'البيان', 'الحالة'], rq.map(function (r) { return { go: 'req/' + r.id, c: ['<span class="code">' + r.id + '</span>', '<span class="nt">' + esc(r.name) + '</span>', vB(r.status)] }; })))) + (!full || !vR.tab(pid, 'quality') ? '' : vSec('ملاحظات الجودة والمعوقات', vTable(['الملاحظة', 'النوع', 'الحالة'], iss.map(function (i) { return { go: 'iss/' + i.id, c: ['<b class="nt">' + esc(i.name) + '</b>', esc(i.type), vB(i.status)] }; }))));
};

// ================= لوحة القطاع والمشروعات والإدارات =================
function vKpiSector() { var ps = vProjects().filter(function (p) { return vR.full(p.id); }), f = ps.map(function (p) { return vForce(p.id); }), t = vTasks().filter(function (x) { return x.r.project; }).length; return vKpi([['مشروعات شغالة', ps.filter(function (p) { return p.status === 'قيد التنفيذ'; }).length, 'heritage', 'projects', '', 'من ' + ps.length], techMe().old ? ['قوة العمل في المشروعات', vSum(f, function (x) { return x.here + x.labor; }), 'users', '', '', vSum(f, function (x) { return x.here; }) + ' موظف متعيّن · ' + vSum(f, function (x) { return x.labor; }) + ' عامل النهارده'] : ['موظفين على المشروعات', vSum(f, function (x) { return x.here; }), 'users', '', '', 'حسب التعيين'], ['اعتمادات مستنية', t, 'check', 'tasks', t ? 'warn' : ''], ['ملاحظات مفتوحة', vIssOpen().filter(function (i) { return vR.tab(i.project, 'quality') > 0; }).length, 'warn', 'iss']]); }
function vPCard(p) {
  var full = vR.full(p.id), g = vProg(p.id), m = vMgr(p.id), n = vPics(p.id), i = vIssOpen(p.id).length;
  return '<button class="vpc" onclick="vgo(\'p/' + p.id + '\')"><span class="vpc-t"><span class="code">' + esc(p.code) + '</span>' + vB(p.status) + '</span><b class="nt">' + esc(p.name) + '</b><small>' + ic('pin') + '<span class="nt">' + esc(p.loc || '') + '</span></small><small>' + ic('user') + (m ? '<span class="nt">' + esc(m.n) + '</span>' : 'من غير مدير') + '</small>' + (!full ? '<span class="vpc-f">' + ic('cart') + vRows('req', { project: p.id }).length + ' طلب احتياج · ' + vRows('po', { project: p.id }).length + ' أمر شراء</span>' : '<span class="vpc-p"><span>المنفذ</span><b class="nt">' + Math.round(g.act) + '%</b></span>' + vPct(g.act, g.late ? 'bad' : '') + '<span class="vpc-f">' + [vR.tab(p.id, 'photos') ? ic('camera') + (n.before + n.during) + ' صورة' : '', vR.tab(p.id, 'quality') ? i + ' ملاحظة' : '', vR.tab(p.id, 'plan') ? g.late + ' متأخر' : ''].filter(Boolean).join(' · ') + '</span>') + '</button>';
}
V.P.sector = function () {
  if (!canDept('projects')) return vDeny(); V.title = DEPT_AR.projects; V.crumb = [['الرئيسية', 'home'], [DEPT_AR.projects]]; var tk = vTasks().filter(function (x) { return x.r.project; }), d = canDept('projects');
  return vHero(DEPT_AR.projects, 'متابعة التنفيذ والتوثيق والمكتب الفني في مكان واحد', canDept('hr') && hrP('site') ? vBtn('مشروع جديد من مواقع الشركة', 'go(\'hrsites\')', 'plus', 'light') : '') + vKpiSector() + '<div class="vch big"><h3>المشروعات</h3>' + vLink('projects', 'عرض الكل') + '</div><div class="vcards">' + (vProjects().map(vPCard).join('') || vEmpty('لسه مش متعيّن على مشروع.')) + '</div>' +
    (d ? '<div class="vch big"><h3>أقسام القطاع</h3></div>' + vNavs(VDEPS.map(function (x) { var n = vAll('act').filter(function (a) { return a.dept === x && a.status !== 'مكتمل' && vR.tab(a.project, 'plan') > 0; }).length; return ['dep/' + x, { restoration: 'heritage', siteeng: 'helmet', techoffice: 'map' }[x], DEPT_AR[x], n + ' نشاط شغال']; })) + '<div class="vch big"><h3>متابعة الموقع</h3></div>' + vNavs([['act', 'projects', 'البرنامج الزمني', 'كل الأنشطة'], ['log', 'file', 'التقارير اليومية', 'تقرير لكل مشروع كل يوم'], ['mov', 'layers', 'الكميات المنفذة', 'تسجيل واعتماد'], ['doc', 'folder', 'المستندات الفنية', 'رسومات واستفسارات وفحص'], ['iss', 'warn', 'الجودة والمعوقات', 'ملاحظات لحد ما تتقفل'], canLabor() ? ['go:labor', 'helmet', 'العمالة اليومية', 'كشف كل موقع'] : null, canCases() ? ['go:safety', 'vest', 'المخالفات والجزاءات', 'السيفتي والجزاءات'] : null, ['go:techoffice', 'camera', 'التوثيق أثناء الأعمال', 'صور كل مشروع'], ['req', 'cart', 'طلبات الاحتياج', 'طلب مواد للموقع'], ['prreports', 'chart', 'تقارير القطاع', 'قوة العمل والإنجاز']]) : '') +
    vSec('مستني اعتمادك', tk.length ? tk.slice(0, 6).map(vTaskRow).join('') : '<div class="muted">مفيش حاجة مستنياك.</div>');
};
V.P.projects = function (st) {
  if (!canDept('projects') && !vR.fin() && !vR.proc() && !techAll()) return vDeny(); V.title = 'المشروعات'; V.crumb = [['الرئيسية', 'home'], VHOME_PR, ['المشروعات']]; st = st || 'all';
  var l = vProjects(), n = function (s) { return l.filter(function (p) { return p.status === s; }).length; };
  return '<div class="vhd"><h2>المشروعات</h2><p class="muted">المشروعات هي مواقع الشركة، وأي موقع جديد بيظهر هنا لوحده.</p></div>' + vTabs([['all', 'الكل', 'grid', l.length]].concat(VPST.filter(n).map(function (s) { return [s, s, 'heritage', n(s)]; })), st, 'projects') + '<div class="vcards">' + (l.filter(function (p) { return st === 'all' || p.status === st; }).map(vPCard).join('') || vEmpty('مفيش مشروعات هنا.')) + '</div>';
};
V.P.dep = function (d, tab) {
  if (!canDept('projects') || VDEPS.indexOf(d) < 0) return vDeny(); tab = tab || 'work'; V.title = DEPT_AR[d]; V.crumb = [['الرئيسية', 'home'], VHOME_PR, [DEPT_AR[d]]];
  var a = vRows('act', { dept: d }), t = vPeople().filter(function (p) { return p.k === 'emp' && p.on && p.deps.some(function (x) { return x.id === d; }); });
  var ds = { restoration: 'أعمال الترميم والمعالجات والصيانة', siteeng: 'التنفيذ الهندسي والإشراف والفحص والاستلام', techoffice: 'الرسومات والحصر والاستفسارات والتوثيق' }[d];
  return vHero(DEPT_AR[d], ds, techMe().photos > 0 ? vBtn('التوثيق أثناء الأعمال', 'go(\'techoffice\')', 'camera', 'light') : '') + vKpi([['أنشطة شغالة', a.filter(function (x) { return x.status === 'قيد التنفيذ'; }).length, 'projects'], ['متأخر', a.filter(function (x) { return vActLate(x); }).length, 'warn', '', a.some(vActLate) ? 'warn' : ''], ['مستندات مفتوحة', vRows('doc', { dept: d }).filter(function (x) { return x.status !== 'معتمد'; }).length, 'folder'], ['موظفين', t.length, 'users']]) + vTabs([['work', 'الأعمال', 'projects'], ['docs', 'المستندات', 'folder'], ['team', 'الفريق', 'users']], tab, 'dep/' + d) +
    (tab === 'docs' ? vListBox('doc', { dept: d }, 'doc_d') : tab === 'team' ? vSec('الفريق', seesNames() || vR.hr() ? vTable(['الاسم', 'الوظيفة', 'المشروعات'].concat(techMe().old ? ['النهارده'] : []), t.map(function (p) { return { go: vR.hr() || p.projs.some(function (x) { return vR.runs(x.id); }) ? 'emp/' + p.id : '', c: ['<b class="nt">' + esc(p.n) + '</b>', '<span class="nt">' + esc(p.job) + '</span>', vProjsOf(p) || 'مش متعيّن'].concat(techMe().old ? [vTodayOf(p)] : []) }; })) : '<div class="muted">أسماء الفريق بتظهر للمديرين بس.</div>') : vListBox('act', { dept: d }, 'act_d'));
};
V.P.prreports = function (tab) {
  if (!canDept('projects')) return vDeny(); tab = tab === 'force' && !vPres() ? 'progress' : tab || 'progress'; V.title = 'تقارير القطاع'; V.crumb = [['الرئيسية', 'home'], VHOME_PR, ['التقارير']]; var ps = vProjects().filter(function (p) { return vR.full(p.id) && (tab !== 'force' || vPres(p.id)) && (tab === 'works' || vR.tab(p.id, tab === 'force' ? 'team' : 'plan') > 0); }), H, R, h = '';
  if (tab === 'progress') { H = ['المشروع', 'المنفذ', 'المخطط', 'الفرق', 'أنشطة متأخرة', 'فاضل']; R = ps.map(function (p) { var g = vProg(p.id); return { go: 'p/' + p.id + '/plan', c: ['<b class="nt">' + esc(p.short) + '</b>', Math.round(g.act) + '%', Math.round(g.plan) + '%', '<span class="nt" dir="ltr">' + (g.act - g.plan > 0 ? '+' : '') + Math.round(g.act - g.plan) + '%</span>', g.late, p.end ? vDays(today(), p.end) + ' يوم' : '—'] }; }); h = vSec('نسبة التنفيذ', vBars(ps.map(function (p) { return [p.short, Math.round(vProg(p.id).act), 'p/' + p.id]; }), function (v) { return v + '%'; })); }
  else if (tab === 'force') { H = ['المشروع', 'موظفين', 'عمالة النهارده', 'الإجمالي', 'المطلوب']; R = ps.map(function (p) { var f = vForce(p.id); return { go: 'p/' + p.id + '/team', c: ['<b class="nt">' + esc(p.short) + '</b>', f.staff.length, f.labor, f.here + f.labor, p.need || '—'] }; }); var cr = []; ps.forEach(function (p) { cr = cr.concat(vLaborOn(p.id, today())); }); h = vSec('عمالة النهارده حسب الحرفة', vBars(vCount(cr, function (x) { return x.j; }))); }
  else { H = ['المشروع', 'تقارير يومية', 'كميات معتمدة', 'توثيق', 'صور', 'ملاحظات مفتوحة', 'مستندات مفتوحة']; R = ps.map(function (p) { var n = vPics(p.id), on = function (k, v) { return vR.tab(p.id, k) > 0 ? v : '—'; }; return { go: 'p/' + p.id, c: ['<b class="nt">' + esc(p.short) + '</b>', on('daily', vAll('log').filter(function (x) { return x.project === p.id; }).length), on('boq', vAll('mov').filter(function (x) { return x.project === p.id && x.status === 'معتمد'; }).length), on('photos', n.n), on('photos', n.before + n.during), on('quality', vIssOpen(p.id).length), on('docs', vAll('doc').filter(function (x) { return x.project === p.id && x.status !== 'معتمد'; }).length)] }; }); }
  V.x1 = function () { vCsv('تقرير القطاع ' + today(), H, R.map(function (r) { return r.c; })); };
  return vHero('تقارير قطاع المشروعات', 'مجمّعة من كل المشروعات اللي ليك صلاحية عليها') + vTabs([['progress', 'الإنجاز', 'chart']].concat(vPres() ? [['force', 'قوة العمل', 'users']] : [], [['works', 'متابعة الأعمال', 'projects']]), tab, 'prreports') + h + vSec('التفاصيل', vTable(H, R), vBtn('Excel', 'V.x1()', 'download', 'ghost')) + (ps.some(function (p) { return canProjRep(p.id); }) ? vSec('تقارير كل مشروع (يومي وأسبوعي وشهري PDF)', ps.filter(function (p) { return canProjRep(p.id); }).map(function (p) { return '<button class="vtask" onclick="vOut(\'openPrep\',\'' + p.id + '\')"><span class="dept-ic">' + ic('chart') + '</span><span class="grow"><b class="nt">' + esc(p.name) + '</b></span>' + ic('left') + '</button>'; }).join('')) : '');
};
