/**
 * V36 — الهيكل والإدارات، والدرجات الوظيفية، ودليل الوظايف، ومهن العمالة.
 * الإدارات المقفولة بتظهر في الهيكل بس، وما حدّش بيتضاف لها لحد ما عضو مجلس الإدارة يفتحها.
 * الإدارة المالية مقفولة: الفواتير والدفع والمصروفات بتروح للمشتريات، والسلف والمرتبات للموارد البشرية.
 */
DEPT_AR.board = 'مجلس الإدارة';

// ================= الهيكل =================
/** الإدارات اللي ممكن تبقى مقفولة. كلها مقفولة لحد ما عضو مجلس الإدارة يفتح واحدة. */
var VCLOSABLE = ['finance', 'qhse', 'legal', 'adminaff', 'it'];
/** المجموعات تحت مجلس الإدارة: [المفتاح، الاسم، الإدارات والأقسام]. */
var VORG = [['projects', 'قطاع المشروعات', ['projects', 'restoration', 'siteeng', 'techoffice']], ['engineering', 'الإدارة الهندسية', ['engineering', 'eng_heritage', 'eng_arch', 'eng_tender']], ['support', 'الإدارات المساندة', ['hr', 'procurement', 'stores']], ['closed', 'إدارات ممكن تتفتح بعدين', VCLOSABLE]];
/** شغل الإدارة المالية وهي مقفولة: [الشغل، بيروح لمين]. */
var VFINMOVE = [['تسجيل فواتير الموردين واعتمادها', 'المشتريات'], ['تسجيل المدفوعات للموردين', 'المشتريات'], ['اعتماد أمر الشراء', 'مدير المشتريات'], ['اعتماد المصروفات المباشرة', 'مدير المشتريات'], ['تكاليف المشروعات والميزانيات (عرض)', 'المشتريات'], ['الاعتماد النهائي للسلف وصرفها', 'مدير الموارد البشرية'], ['اعتماد كشف المرتبات وصرفه', 'مدير الموارد البشرية'], ['يوميات العمال', 'الموارد البشرية'], ['العقد والمستخلصات (عرض)', 'رئيس القطاع ومجلس الإدارة بس']];
function vClosed(id) { return VCLOSABLE.indexOf(id) >= 0 && !(vDb().dopen || {})[id]; }
function vFinOn() { return !vClosed('finance'); }
/** الإدارات اللي ينفع حد يتضاف لها. board = مجلس الإدارة (لدليل الوظايف بس). */
function vOpenDepts(board) { return (board ? ['board'] : []).concat(['projects', 'restoration', 'siteeng', 'techoffice', 'engineering', 'eng_heritage', 'eng_arch', 'eng_tender', 'hr', 'procurement', 'stores'], VCLOSABLE.filter(function (d) { return !vClosed(d); })).map(function (d) { return [d, DEPT_AR[d]]; }); }
/** الشاشات القديمة (الحسابات، شجرة الإدارات، رجوع الصفحات) بتتظبط على الإدارات المفتوحة. */
function vOrgSync() {
  SBMock.DEPTS.forEach(function (d) { if (VCLOSABLE.indexOf(d.id) >= 0) { d.closed = vClosed(d.id); d.hidden = d.closed; } });
  DEPT_TREE = [['engineering', ['eng_heritage', 'eng_arch', 'eng_tender']], ['projects', ['restoration', 'siteeng', 'techoffice']]].concat(['procurement', 'stores', 'hr'].concat(VCLOSABLE.filter(function (d) { return !vClosed(d); })).map(function (d) { return [d, []]; }));
  var to = vFinOn() ? [DEPT_AR.finance, 'fin'] : [DEPT_AR.procurement, 'proc']; VHOME_FN[0] = to[0]; VHOME_FN[1] = to[1];
  V.T.ext.home = vFinOn() ? VHOME_FN : VHOME_PR;
  if (vAll('job').length) JOB_TITLES = vAll('job').slice().sort(vJobSort).map(function (j) { return j.name; }); // اختيارات الوظيفة في شاشات v35 من دليل الوظايف
}
function vStaffIn(id) { return vPeople().filter(function (p) { return p.on && p.k === 'emp' && p.deps.some(function (d) { return d.id === id; }); }); }
V.P.org = function () {
  if (!vR.sup() && !vR.hr()) return vDeny(); V.title = 'الهيكل والإدارات'; V.crumb = [['الرئيسية', 'home'], ['الهيكل والإدارات']];
  var row = function (id) {
    var c = vClosed(id), n = vStaffIn(id).length, can = vR.sup() && VCLOSABLE.indexOf(id) >= 0;
    return '<div class="vpr"><span class="grow"><b>' + esc(DEPT_AR[id]) + '</b><small class="muted">' + (c ? 'مقفولة لحد ما نطوّرها' : n + ' موظف') + '</small></span>' + (c ? vB('مقفولة') : '') + (can ? vBtn(c ? 'فتح' : 'قفل', 'vOrgSet(\'' + id + '\',' + (c ? 1 : 0) + ')', c ? 'check' : 'lock', 'ghost') : '') + '</div>';
  };
  var board = vPeople().filter(function (p) { return p.on && p.sup; }).length;
  return vHero('الهيكل والإدارات', 'كل الإدارات تحت مجلس الإدارة. الإدارات المقفولة بتفضل في الهيكل، وما حدّش بيتضاف لها لحد ما عضو مجلس الإدارة يفتحها.') +
    vSec('مجلس الإدارة', '<div class="vpr"><span class="grow"><b>' + DEPT_AR.board + '</b><small class="muted">' + board + ' عضو</small></span></div>') +
    '<div class="vprg">' + VORG.map(function (g) { return vSec(g[1], g[2].map(row).join('')); }).join('') + '</div>' +
    (vFinOn() ? '' : vSec('شغل الإدارة المالية وهي مقفولة', vTable(['الشغل', 'بيروح لـ'], VFINMOVE.filter(function (x) { return !VCOSTOFF || !/المصروفات|تكاليف|المستخلصات/.test(x[0]); }).map(function (x) { return { c: [esc(x[0]), '<b>' + esc(x[1]) + '</b>'] }; })) + '<div class="muted" style="margin-top:8px">' + (VCOSTOFF ? '' : 'اعتماد ميزانية المشروع بيفضل عند رئيس القطاع. ') + 'ولو الإدارة المالية اتفتحت، الشغل ده بيرجع لها.</div>'));
};
function vOrgSet(id, open) {
  if (!vR.sup()) return toast('فتح الإدارات وقفلها لعضو مجلس الإدارة بس.', 3000);
  if (!open && vStaffIn(id).length) return toast('الإدارة دي فيها موظفين. انقلهم لإدارة تانية الأول.', 4000);
  askBox({ icon: 'layers', title: (open ? 'تفتح ' : 'تقفل ') + DEPT_AR[id] + '؟', text: open ? 'الإدارة هتظهر في القايمة والهيكل، والموارد البشرية هتقدر تضيف لها موظفين.' + (id === 'finance' ? ' والفواتير والدفع والمصروفات والسلف والمرتبات هترجع لها.' : '') : 'الإدارة هتختفي من القايمة، وما حدّش هيقدر يتضاف لها.' + (id === 'finance' ? ' وشغلها هيروح للمشتريات والموارد البشرية.' : ''), ok: open ? 'افتح' : 'اقفل', cancel: 'إلغاء' }).then(function (y) {
    if (!y) return;
    vDo(vRpc('v36_set_dept_open', { p_dept: id, p_open: !!open }), function () { ACC.depts = null; toast('✔ اتحفظ'); if (typeof drawNav === 'function') drawNav(); vRR(); });
  });
}

// ================= الدرجات =================
var VGRADES = [['1', 'د1 — مجلس الإدارة'], ['2', 'د2 — رئيس قطاع أو إدارة'], ['3', 'د3 — مدير إدارة أو قسم'], ['4', 'د4 — رئيس قسم أو مدير مشروع'], ['5', 'د5 — أول'], ['6', 'د6 — متخصص'], ['7', 'د7 — مساعد أو مشرف'], ['8', 'د8 — متدرب']];
function vGradeName(g) { var x = VGRADES.filter(function (z) { return z[0] === String(g); })[0]; return x ? x[1] : String(g || ''); }

// ================= مهن العمالة =================
/** قايمة واحدة للعمالة اليومية، متقسمة 4 مجموعات. أي مهنة جديدة بتضيفها الموارد البشرية هنا. */
var VTRADES = [['ترميم', ['مرمم أحجار', 'مرمم أخشاب', 'مرمم معادن', 'مرمم زخارف وجص', 'فني ترميم', 'نحّات']], ['بناء وتشطيب', ['بنّا', 'نجار', 'حداد', 'مبيّض', 'نقاش', 'فني سقالات']], ['تركيبات', ['كهربائي', 'سباك']], ['عمالة عامة', ['عامل']]];
function vTradeList() { return [].concat.apply([], VTRADES.map(function (g) { return g[1]; })); }
function vTrades() { return vTradeList().map(function (n) { var g = VTRADES.filter(function (x) { return x[1].indexOf(n) >= 0; })[0]; return [n, n + ' (' + g[0] + ')']; }); }
CRAFTS = vTradeList(); // شاشة العمالة اليومية بتاعة v35

// ================= دليل الوظايف =================
/** [الإدارة، الوظيفة، الدرجة، التخصصات، الدور الجاهز في المشروع]. */
var VJOB0 = [
  ['board', 'عضو مجلس إدارة', 1, '', ''],
  ['projects', 'رئيس قطاع المشروعات', 2, '', ''], ['projects', 'مدير مشروع', 4, '', ''], ['projects', 'فرد أمن', 7, 'شيفت صباحي أو مسائي · 12 ساعة', ''],
  ['techoffice', 'مدير المكتب الفني', 3, '', 'toh'], ['techoffice', 'مهندس مكتب فني أول', 5, 'حصر وكميات · برامج زمنية · مستخلصات · رسومات تنفيذية', 'toh'], ['techoffice', 'مهندس مكتب فني', 6, 'حصر وكميات · برامج زمنية · مستخلصات · رسومات تنفيذية', 'toe'], ['techoffice', 'مهندس مكتب فني مساعد', 7, 'حصر وكميات · برامج زمنية · مستخلصات · رسومات تنفيذية', 'toe'],
  ['restoration', 'مدير إدارة الترميم والصيانة', 3, '', 'spec'], ['restoration', 'رئيس قسم ترميم', 4, 'أحجار · أخشاب · معادن · زخارف وجص · تصوير جداري', 'spec'], ['restoration', 'أخصائي ترميم أول', 5, 'أحجار · أخشاب · معادن · زخارف وجص · تصوير جداري', 'spec'], ['restoration', 'أخصائي ترميم', 6, 'أحجار · أخشاب · معادن · زخارف وجص · تصوير جداري', 'spec'], ['restoration', 'مشرف ترميم', 7, 'أحجار · أخشاب · معادن · زخارف وجص · تصوير جداري', 'fore'],
  ['siteeng', 'مدير إدارة التنفيذ والإشراف', 3, '', 'sup'], ['siteeng', 'مهندس تنفيذ أول', 5, 'مدني · معماري · كهرباء · ميكانيكا', 'sup'], ['siteeng', 'مهندس تنفيذ', 6, 'مدني · معماري · كهرباء · ميكانيكا', 'sup'], ['siteeng', 'مسؤول سلامة', 6, '', 'svr'], ['siteeng', 'مشرف موقع', 7, '', 'svr'],
  ['engineering', 'رئيس الإدارة الهندسية', 2, '', ''], ['eng_heritage', 'مدير قسم التراث المعماري', 3, '', ''], ['eng_heritage', 'قائد فريق توثيق وترميم', 4, 'رفع وتوثيق · تصوير توثيقي · خرايط تلف · تقارير حالة · منهجيات ترميم · نمذجة HBIM', ''], ['eng_heritage', 'أخصائي ترميم معماري أول', 5, 'رفع وتوثيق · تصوير توثيقي · خرايط تلف · تقارير حالة · منهجيات ترميم · نمذجة HBIM', ''], ['eng_heritage', 'أخصائي ترميم معماري', 6, 'رفع وتوثيق · تصوير توثيقي · خرايط تلف · تقارير حالة · منهجيات ترميم · نمذجة HBIM', ''], ['eng_heritage', 'أخصائي ترميم معماري مساعد', 7, 'رفع وتوثيق · تصوير توثيقي · خرايط تلف · تقارير حالة · منهجيات ترميم · نمذجة HBIM', ''],
  ['eng_arch', 'مدير القسم المعماري', 3, '', ''], ['eng_arch', 'قائد فريق معماري', 4, 'تصميم · رسومات تنفيذية · تفاصيل معمارية · تنسيق الكهرباء والميكانيكا · نمذجة BIM', ''], ['eng_arch', 'مهندس معماري أول', 5, 'تصميم · رسومات تنفيذية · تفاصيل معمارية · تنسيق الكهرباء والميكانيكا · نمذجة BIM', ''], ['eng_arch', 'مهندس معماري', 6, 'تصميم · رسومات تنفيذية · تفاصيل معمارية · تنسيق الكهرباء والميكانيكا · نمذجة BIM', ''], ['eng_arch', 'مهندس معماري مساعد', 7, 'تصميم · رسومات تنفيذية · تفاصيل معمارية · تنسيق الكهرباء والميكانيكا · نمذجة BIM', ''], ['engineering', 'رسّام هندسي', 7, '', ''],
  ['procurement', 'مدير المشتريات', 3, '', ''], ['procurement', 'مسؤول مشتريات أول', 5, '', ''], ['procurement', 'مسؤول مشتريات', 6, '', ''],
  ['hr', 'مدير الموارد البشرية', 3, '', ''], ['hr', 'أخصائي موارد بشرية أول', 5, '', ''], ['hr', 'أخصائي موارد بشرية', 6, '', ''],
  ['stores', 'مسؤول المخازن', 4, '', ''], ['stores', 'أمين مخزن أول', 5, 'مخزن رئيسي · مخزن موقع', ''], ['stores', 'أمين مخزن', 6, 'مخزن رئيسي · مخزن موقع', '']];
var VDORD = ['board', 'projects', 'techoffice', 'restoration', 'siteeng', 'engineering', 'eng_heritage', 'eng_arch', 'eng_tender', 'procurement', 'hr', 'stores'].concat(VCLOSABLE);
function vJobSort(a, b) { var x = VDORD.indexOf(a.dept) - VDORD.indexOf(b.dept); return x || (+a.grade - +b.grade) || a.name.localeCompare(b.name, 'ar'); }
function vJob(n) { return n ? vAll('job').filter(function (j) { return j.name === n; })[0] : null; }
function vJobRole(n) { var j = vJob(n); return j && VPR[j.role] && !VPR[j.role].none ? j.role : ''; }
function vJobSpecs(n) { var j = vJob(n); return j && j.specs ? j.specs.split(/\s*[·,،]\s*/).filter(Boolean) : []; }
function vJobOpt(j) { return [j.name, j.name + ' (د' + j.grade + ')']; }
function vJobsOf(dept) { return vAll('job').filter(function (j) { return j.dept === dept; }).sort(vJobSort).map(vJobOpt); }
/** وظايف إدارات الشخص ده (ولو عضو مجلس إدارة: وظايف المجلس كمان). */
function vJobsFor(uid) {
  var p = vPerson(uid), ds = p ? p.deps.map(function (d) { return d.id; }) : []; if (p && p.sup) ds.push('board');
  var l = vAll('job').filter(function (j) { return ds.indexOf(j.dept) >= 0; }); return (l.length ? l : vAll('job')).slice().sort(vJobSort).map(vJobOpt);
}
function vIsW(id) { return String(id || '').charAt(0) === 'w'; }
/** الوظيفة بتتحفظ في حساب الموظف (أو العامل) نفسه علشان تظهر في كل الشاشات. */
/** السيرفر بيحفظها في الحساب مع ملف الموظف. هنا بنحدّث اللي ظاهر على الشاشة بس. */
function vSyncJob(id, job) { if (job && PROF && PROF.id === id) PROF.job_title = job; }
V.T.job = { one: 'وظيفة', many: 'دليل الوظايف', pre: 'JOB', ic: 'layers', home: VHOME_HR, nameL: 'الوظيفة', name: function (r) { return r.name; }, stay: true,
  about: 'الوظايف الثابتة لكل إدارة. الموارد البشرية بتختار منها في ملف الموظف بدل ما الوظيفة تتكتب بإيد. التخصص (أحجار، أخشاب، حصر...) في خانة لوحده.',
  page: function () { return vR.hr() || vR.sup(); }, see: function () { return vR.hr() || vR.sup(); }, add: function () { return vR.hr(); }, edit: function () { return vR.hr(); }, del: function () { return vR.hr(); },
  used: function (r) { var n = vPeople().filter(function (p) { return p.job === r.name; }).length; return n ? 'الوظيفة دي عليها ' + n + ' موظف. غيّر وظيفتهم الأول.' : ''; },
  cols: ['dept', 'grade', 'role', 'count'], filters: ['dept', 'grade'], sort: vJobSort, print: false,
  fields: [{ k: 'name', l: 'اسم الوظيفة', t: 'text', req: true }, { k: 'dept', l: 'الإدارة', t: 'sel', req: true, opt: function () { return vOpenDepts(true); } }, { k: 'grade', l: 'الدرجة', t: 'sel', req: true, opt: function () { return VGRADES; } },
    { k: 'specs', l: 'التخصصات', t: 'text', full: true, hint: 'افصل بينهم بـ « · » أو فاصلة. سيبها فاضية لو الوظيفة ملهاش تخصصات.' }, { k: 'role', l: 'الدور الجاهز في المشروعات', t: 'sel', opt: function () { return Object.keys(VPR).filter(function (k) { return !VPR[k].none; }).map(function (k) { return [k, VPR[k].n]; }); }, hint: 'سيبه فاضي لو الوظيفة دي ملهاش دور جوه المشروعات. اللي بيعيّن يقدر يغيّر الدور.' },
    { k: 'count', l: 'عدد الموظفين', t: 'num', calc: function (r) { return vPeople().filter(function (p) { return p.on && p.job === r.name; }).length; } }, { k: 'note', l: 'ملاحظات', t: 'area' }],
  check: function (r, old) { return vAll('job').some(function (j) { return j.name === r.name && (!old || j.id !== old.id); }) ? 'الوظيفة دي موجودة في الدليل.' : ''; },
  /** تغيير اسم الوظيفة بيغيّره عند كل اللي شايلينها. */
  put: function (r, before) { if (before && before.name && before.name !== r.name) vPeople().filter(function (p) { return p.job === before.name; }).forEach(function (p) { vSyncJob(p.id, r.name); var x = vGet('hrx', p.id); if (x) x.job = r.name; }); } };
JOB_TITLES = VJOB0.map(function (j) { return j[1]; }); // اختيارات الوظيفة في شاشات v35

/** مدير مكتب فني بالموقع: رئيس القطاع أو مدير المشروع بيحدده، ورئيس الإدارة الهندسية بيشترك في القرار. */
function vTohNote(pid, uid) {
  var l = vPeople().filter(function (p) { return p.k === 'emp' && p.deps.some(function (d) { return (d.id === 'engineering' || d.id === 'projects') && d.role === 'admin'; }); }).map(function (p) { return p.id; });
  vNote(l, 'مدير مكتب فني بالموقع: ' + vPName(uid), vProjName(pid) + ' · القرار مشترك بين رئيس القطاع ومدير المشروع ورئيس الإدارة الهندسية', 'p/' + pid);
}

/** رئيس الإدارة الهندسية بيشترك في اختيار «مدير مكتب فني بالموقع». */
function vEngToh() { return vR.adm('engineering'); }
/** الأدوار اللي رئيس الإدارة الهندسية يقدر يختار بينها للشخص ده: دوره الحالي، و«مدير مكتب فني بالموقع» أو الرجوع منه. */
function vTohOpts(pid, uid) {
  var c = vPRole(pid, uid), p = vPerson(uid), j = p && vJobRole(p.job) || 'toe';
  if (c !== 'toh' && !(p && p.deps.some(function (d) { return d.id === 'techoffice'; }))) return [c]; // من المكتب الفني بس
  return c === 'toh' ? ['toh', j === 'toh' ? 'toe' : j] : [c, 'toh'];
}