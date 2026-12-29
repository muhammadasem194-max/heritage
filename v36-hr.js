/**
 * V36 — الموارد البشرية: لوحة الإدارة، ملف الموظف والعامل، العقود والمستندات، العهد، السلف، يوميات العمال، اعتماد كشوف المرتبات، والتقارير.
 * الحضور والإجازات والمرتبات نفسها شغالة بشاشات وحسابات v35.
 */
var VDOCS = ['عقد العمل أو التكليف', 'إثبات الشخصية', 'المؤهل أو شهادة المهنة', 'مستندات التأمين', 'شهادة السلامة'];
var VCT = ['محدد المدة', 'غير محدد المدة', 'تكليف مشروع', 'تدريب'];
var VHOME_HR = [DEPT_AR.hr, 'hrhome'];
/** يعدّل العقد والمستندات؟ */
function vDocEd() { return hrP('docs', 2); }

// ================= حسابات =================
function vMonth() { return today().slice(0, 7); }
function vDocsOk(p) { var d = p.x.docs || {}; return VDOCS.filter(function (x) { return d[x]; }).length; }
function vCState(p) { var e = p.x.end; if (!e) return p.x.ctype === 'غير محدد المدة' ? 'ساري' : 'ناقص البيانات'; return e < today() ? 'منتهي' : e <= addDays(today(), 45) ? 'قرب يخلص' : 'ساري'; }
/** حضور الشخص في شهر: أيام وساعات وتأخير. الموظف من البصمة، والعامل من كشف العمالة اليومي. */
/** حضور الموظفين بالبصمة في شاشة «كشفات الحضور» (نظام الحضور لوحده)، فهنا null للموظف. العامل من كشف العمالة اليومي. */
function vAttOf(p, m) {
  var o = { days: 0, hours: 0, late: 0, rows: [] };
  if (p.k !== 'wrk') return null;
  if (p.k === 'wrk') {
    vLab(m).filter(function (l) { return l.day.slice(0, 7) === m; }).sort(function (a, b) { return a.day < b.day ? 1 : -1; }).forEach(function (l) {
      l.workers.filter(function (w) { return w.c ? w.c === p.code : w.n === p.n; }).forEach(function (w) { var v = laborVal(w); o.days += v; o.nights = (o.nights || 0) + (w.s ? 1 : 0); o.rows.push({ day: l.day, pid: l.project, v: v, s: w.s }); });
    });
    return o;
  }
}
/** النهارده: العامل من كشف العمالة. الموظف من شاشة «كشفات الحضور» (فاضي هنا). */
function vTodayOf(p) {
  if (p.k === 'wrk' && vPres()) { var l = vLab(vMonth()).filter(function (x) { return x.day === today() && x.workers.some(function (w) { return w.c ? w.c === p.code : w.n === p.n; }); })[0]; return l ? 'حاضر' : techMe().old || p.projs.some(function (x) { return vPres(x.id); }) ? 'مش في كشف النهارده' : ''; }
  return '';
}
/** رصيد الإجازات: بتاعي بس من نظام الحضور. الباقي في شاشة الإجازات. */
function vBal(p) { return p.id === vMe() && A.me && A.me.balance || null; }
function vPayOf(p) { return vPayM(vMonth()).filter(function (x) { return p.email && x.email === String(p.email).toLowerCase(); })[0]; }
function vSalary(p) {
  if (p.k === 'wrk') return +p.x.wage || 0;
  var x = vPayOf(p); return x ? +x.salary || 0 : 0;
}
function vAdvInst(a) { return Math.round(a.amount / Math.max(1, a.months || 1) * 100) / 100; }
function vAdvLeft(a) { return Math.max(0, Math.round((a.amount - vSum(a.posted || [], function (x) { return x.v; })) * 100) / 100); }
/** قسط السلفة المستحق في شهر (صفر لو اترحّل أو لسه ما بدأش). */
function vAdvDue(a, m) { return a.status !== 'تم الصرف' || a.start > m || (a.posted || []).some(function (x) { return x.m === m; }) ? 0 : Math.min(vAdvInst(a), vAdvLeft(a)); }
function vProjsOf(p) { return p.projs.map(function (x) { return vLink('p/' + x.id, '<span class="nt">' + esc(vProjName(x.id)) + '</span>') + (x.role === 'manager' ? ' <small>(مدير المشروع)</small>' : ''); }).join('، '); }
function vDeps(p) { return p.deps.map(function (d) { return esc(DEPT_AR[d.id] || d.id) + (d.role === 'admin' ? ' <small>(مدير)</small>' : ''); }).join('، '); }

// ================= أنواع السجلات =================
V.T.hrx = { one: 'بيانات الموظف', many: 'ملفات الموظفين والعمالة', pre: 'HR', ic: 'user', home: VHOME_HR, fix: true, stay: true, name: function (r) { return vPName(r.id); }, see: function (r) { return vR.hf(r.id); }, add: function (r) { return r && r.id ? vR.hf(r.id, 2) : hrP('file', 2) || hrP('work', 2); }, edit: function (r) { return vR.hf(r.id, 2); }, page: function () { return hrP('file') || hrP('work'); },
  fields: [{ k: 'job', l: 'الوظيفة أو المهنة', t: 'sel', req: true, re: true, show: function (r) { return vIsW(r.id) || vR.hr(); }, def: function (x) { var p = vPerson(x.id); return p ? p.job : ''; }, opt: function (r) { return vIsW(r.id) ? vTrades() : vJobsFor(r.id); }, on: function (o) { var j = vJob(o.job); if (j) o.grade = j.grade; o.spec = ''; } },
    { k: 'grade', l: 'الدرجة', t: 'sel', opt: function () { return VGRADES; }, show: function (r) { return !vIsW(r.id) && vR.hr(); } }, { k: 'spec', l: 'التخصص', t: 'sel', opt: function (r) { return vJobSpecs(r.job); }, show: function (r) { return !vIsW(r.id) && vR.hr() && vJobSpecs(r.job).length > 0; } },
    { k: 'phone', l: 'التليفون', t: 'text' }, { k: 'address', l: 'العنوان', t: 'text' }, { k: 'edu', l: 'المؤهل', t: 'text' }, { k: 'emer', l: 'للطوارئ (اسم ورقم)', t: 'text' },
    { k: 'ctype', l: 'نوع العقد', t: 'sel', opt: VCT, show: vDocEd }, { k: 'start', l: 'بداية العقد', t: 'date', show: vDocEd }, { k: 'end', l: 'نهاية العقد', t: 'date', show: function (r) { return vDocEd() && r.ctype !== 'غير محدد المدة'; } },
    { k: 'project', l: 'المشروع الحالي', t: 'proj', show: function (r) { return r.id && r.id.charAt(0) === 'w'; } }, { k: 'wage', l: 'اليومية (جنيه)', t: 'money', show: function (r) { return vR.hr() && r.id && r.id.charAt(0) === 'w'; } }, { k: 'note', l: 'ملاحظات', t: 'area' }],
  put: function (r) { vSyncJob(r.id, r.job); },
  check: function (r) { return r.start && r.end && r.end < r.start ? 'نهاية العقد لازم تبقى بعد بدايته.' : ''; } };

/** عامل جديد. الموظف بيسجّل بنفسه بإيميل الشركة، وبعد ما يتفعّل الموارد البشرية بتكمّل ملفه. */
V.T.newp = { one: 'عامل', many: 'إضافة عامل', pre: 'NP', ic: 'helmet', home: VHOME_HR, stay: true, name: function (r) { return r.n; }, page: function () { return false; }, see: function () { return false; }, add: function () { return hrP('work', 2); },
  help: 'الموظف الجديد بتسجّله من «تعيين موظف جديد». هنا بتضيف عامل يومية.',
  fields: [{ k: 'n', l: 'الاسم', t: 'text', req: true }, { k: 'code', l: 'الكود', t: 'text', hint: 'مثال: W-150' },
    { k: 'job', l: 'المهنة', t: 'sel', req: true, opt: function () { return vTrades(); } }, { k: 'hire', l: 'بداية الشغل', t: 'date', req: true }, { k: 'project', l: 'المشروع', t: 'proj' }, { k: 'pay', l: 'اليومية (جنيه)', t: 'money', show: function () { return vR.hr(); } }],
  check: function (r) { return r.code && vPeople().some(function (p) { return p.code && p.code.toLowerCase() === r.code.toLowerCase(); }) ? 'الكود ده متسجل لحد تاني.' : ''; },
  save: function (r) {
    return vRpc('v36_new_worker', { p_name: r.n, p_trade: r.job, p_code: r.code || '', p_info: { start: r.hire, ctype: 'تكليف مشروع', end: addDays(r.hire, 364), docs: {}, project: r.project || '', wage: r.pay === '' || r.pay == null ? '' : r.pay } })
      .then(function (id) { return { id: id, made: id }; });
  }, told: function (r) { vgo('emp/' + r.made); } };

// ================= تعيين موظف جديد =================
// الموارد البشرية بتسجّل بيانات الموظف قبل ما ييجي، وتبعتله لينك التطبيق وخطوات عمل الحساب (واتساب وإيميل الشركة) من غير أي باسورد.
// أول ما يعمل حسابه بنفس الإيميل ويأكّده، الحساب بيتفعّل لوحده بالإدارة والوظيفة (new_hire_apply في phase16_new_hires.sql).
var VHIRE_ATT = ['مطلوب منه البصمة', 'معفي من البصمة'];
function vHireJobs(dept) { var l = vAll('job').filter(function (j) { return j.dept === dept; }); return (l.length ? l : vAll('job')).slice().sort(vJobSort).map(vJobOpt); }
/** الإدارة والوظيفة لمدير الموارد البشرية بس (new_hire_save في phase30). غيره بيعدّل باقي البيانات. */
function vHireTop() { return vR.hr(); }
V.T.hire = { one: 'موظف جديد', many: 'تعيين موظف جديد', pre: 'HIRE', ic: 'user', home: VHOME_HR, stay: true, fix: true, name: function (r) { return r.n; },
  page: function () { return false; }, see: function () { return false; }, add: function () { return vR.hr(); }, edit: function (r) { return hrP('hire', 2) && r.state !== 'active'; },
  help: 'اكتب بيانات الموظف الجديد. بعد الحفظ تقدر تبعتله لينك التطبيق وخطوات عمل الحساب على الواتساب وعلى إيميل الشركة. أول ما يعمل حسابه بنفس الإيميل، الحساب بيتفعّل لوحده بالإدارة والوظيفة دي.',
  fields: [{ k: 'n', l: 'الاسم', t: 'text', req: true }, { k: 'email', l: 'إيميل الشركة', t: 'text', req: true, ltr: 'email', hint: 'name@egyrestorer.com — لازم يكون معمول الأول من الـ IT' },
    { k: 'phone', l: 'رقم الموبايل', t: 'text', req: true, ltr: 'tel', hint: 'علشان رسالة الواتساب. مثال: 01012345678' },
    { k: 'dept', l: 'الإدارة', t: 'sel', req: true, re: true, show: vHireTop, opt: function () { return vOpenDepts(false); }, on: function (o) { o.job = ''; o.grade = ''; o.spec = ''; } },
    { k: 'job', l: 'الوظيفة', t: 'sel', req: true, re: true, show: vHireTop, opt: function (r) { return vHireJobs(r.dept); }, on: function (o) { var j = vJob(o.job); o.grade = j ? j.grade : ''; o.spec = ''; } },
    { k: 'grade', l: 'الدرجة', t: 'sel', show: vHireTop, opt: function () { return VGRADES; } }, { k: 'spec', l: 'التخصص', t: 'sel', opt: function (r) { return vJobSpecs(r.job); }, show: function (r) { return vHireTop() && vJobSpecs(r.job).length > 0; } },
    { k: 'hire', l: 'تاريخ استلام العمل', t: 'date', req: true }, { k: 'code', l: 'كود الموظف', t: 'text' },
    { k: 'att', l: 'البصمة', t: 'sel', req: true, re: true, opt: VHIRE_ATT, def: function () { return VHIRE_ATT[0]; } },
    { k: 'annual', l: 'رصيد الإجازة السنوي (أيام)', t: 'num', hint: 'سيبه فاضي علشان ياخد الرصيد الافتراضي.', show: function (r) { return hrP('set', 2) && r.att !== VHIRE_ATT[1]; } }],
  check: function (r, old) {
    if (old && r.email.toLowerCase() !== old.email) return 'الإيميل ما يتغيّرش. امسح التعيين ده واعمل واحد جديد.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) return 'إيميل الشركة مش مظبوط.';
    if (!/^\+?[0-9]{8,15}$/.test(String(r.phone).replace(/[\s-]/g, ''))) return 'رقم الموبايل مش مظبوط.';
    return '';
  },
  save: function (r) {
    var em = r.email.toLowerCase(), att = r.att !== VHIRE_ATT[1];
    return vRpc('new_hire_save', { p: { email: em, full_name: r.n, phone: String(r.phone).replace(/[\s-]/g, ''), dept: r.dept, job: r.job, grade: r.grade || '', spec: r.spec || '', hire_date: r.hire, emp_code: r.code || '', att: att } })
      .then(function () {
        V.hires = null;
        if (!att || !hrP('set', 2)) return; // من غير صلاحية إعدادات الحضور: بيدخل القايمة لوحده بالرصيد الافتراضي
        // شيت الحضور: بيتسجّل من دلوقتي بالرصيد ده (ولو ما اتسجّلش، بيتضاف لوحده أول ما يفتح الحضور)
        return ATT.call('saveEmployee', { employee: { email: em, name: r.n, role: 'employee', active: true, annual: r.annual === '' || r.annual == null ? '' : r.annual, since: r.hire } })
          .catch(function (e) { toast('التعيين اتحفظ، بس ما اتضافش لشيت الحضور: ' + e.message, 6000); });
      }).then(function () { return { id: em, made: em }; });
  }, told: function (r) { vgo('hires'); vHireLoad().then(function () { vHireSend(r.made); }); } };

function vHireLoad() { return vRpc('new_hire_list').then(function (l) { l.forEach(function (x) { x.att = x.att ? VHIRE_ATT[0] : VHIRE_ATT[1]; }); V.hires = l; }, function (e) { V.hires = []; toast(e.message, 5000); }); }
function vHireOf(em) { return (V.hires || []).filter(function (x) { return x.email === em; })[0]; }
var VHIRE_ST = { waiting: 'لسه ما عملش حسابه', unverified: 'عمل حسابه ومستني يأكد الإيميل', pending: 'مستني موافقة', rejected: 'اترفض', active: 'اتفعّل' };
/** نص الرسالة (الواتساب). نفس رسالة الإيميل في attend-core.js، ومن غير أي باسورد. */
function vHireMsg(h) {
  return 'أهلًا ' + h.n + '،\nمرحبًا بيك في المرمم المصري.\n\nالوظيفة: ' + h.job + ' — ' + (DEPT_AR[h.dept] || '') + '\n' + (h.hire ? 'تاريخ استلام العمل: ' + h.hire + '\n' : '') + 'إيميل الشركة بتاعك: ' + h.email + '\n(باسورد الإيميل هتاخده من مسؤول الـ IT، وغيّره أول ما تدخل.)\n\n' +
    'علشان تدخل تطبيق الشركة:\n1. افتح اللينك ده من موبايلك إنت:\n' + location.origin + location.pathname.replace(/[^/]*$/, '') + '\n2. اختار «حساب جديد»، واكتب إيميل الشركة، واختار باسورد ليك إنت وما تقولوش لحد.\n3. أكّد الإيميل من الرسالة اللي هتوصلك على إيميل الشركة.\n4. حسابك هيتفعّل لوحده بوظيفتك وإدارتك.\n\nمهم: أول موبايل تدخل منه هو اللي هيتسجّل باسمك، والحضور بيتسجّل منه بس.';
}
function vHireSend(em) {
  var h = vHireOf(em); if (!h) return;
  vModal('إرسال بيانات الدخول لـ ' + esc(h.n), '<div class="muted" style="margin-bottom:8px">الرسالة فيها لينك التطبيق وإيميل الشركة وخطوات عمل الحساب. ما فيهاش أي باسورد.</div><div class="card nt" style="white-space:pre-wrap;font-size:14px">' + esc(vHireMsg(h)) + '</div>',
    '<button class="btn" onclick="vHireWa(\'' + jsArg(em) + '\')">' + ic('chat') + '<span>واتساب</span></button><button class="btn secondary" onclick="vHireMail(\'' + jsArg(em) + '\')">' + ic('mail') + '<span>إيميل الشركة</span></button>');
}
function vHireSent(em) { vRpc('new_hire_sent', { p_email: em }).then(function () { return vHireLoad(); }).then(function () { if (V.p === 'hires') vRR(); }, function () { }); }
function vHireWa(em) {
  var h = vHireOf(em); if (!h) return;
  var ph = String(h.phone).replace(/[^0-9]/g, ''); if (/^0\d{10}$/.test(ph)) ph = '20' + ph.slice(1);
  window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(vHireMsg(h)), '_blank');
  vClose(); vHireSent(em);
}
function vHireMail(em) {
  busy('ببعت الإيميل…');
  ATT.call('hireMail', { email: em }).then(function () { done(); vClose(); toast('✔ الإيميل اتبعت على إيميل الشركة'); vHireSent(em); }).catch(fail);
}
function vHireEdit(em) { vDb().hire = V.hires || []; vForm('hire', em); }
function vHireNew() { vDb().hire = V.hires || []; vForm('hire'); }
function vHireDel(em) {
  var h = vHireOf(em); if (!h) return;
  askBox({ icon: 'trash', title: 'تمسح تعيين ' + h.n + '؟', text: 'لو عمل حسابه بعد كده، هيستنى موافقة عادية زي أي حساب جديد.', ok: 'مسح', cancel: 'رجوع', warn: true }).then(function (yes) {
    if (!yes) return; busy();
    vRpc('new_hire_delete', { p_email: em }).then(function () { return vHireLoad(); }).then(function () { done(); toast('✔ اتمسح'); vRR(); }).catch(fail);
  });
}
V.P.hires = function () {
  if (!hrP('hire')) return vDeny(); V.title = 'تعيين موظف جديد'; V.crumb = [['الرئيسية', 'home'], VHOME_HR, ['تعيين موظف جديد']];
  if (!V.hires) { vHireLoad().then(function () { if (V.p === 'hires') vRR(); }); return '<div class="card"><div class="muted">بيتحمّل…</div></div>'; }
  var rows = V.hires.map(function (h) {
    var on = h.state === 'active', b = function (l, js, icn, cls) { return '<button class="btn small ' + (cls || 'ghost') + '" onclick="' + js + '">' + ic(icn) + '<span>' + l + '</span></button>'; }, q = '\'' + jsArg(h.email) + '\'';
    return { c: ['<b class="nt">' + esc(h.n) + '</b><div class="muted" dir="ltr" style="text-align:right">' + esc(h.email) + '</div>', '<span class="nt">' + esc(h.job) + '</span><div class="muted">' + esc(DEPT_AR[h.dept] || h.dept) + '</div>', vDate(h.hire), '<span dir="ltr">' + esc(h.phone) + '</span>',
      vB(VHIRE_ST[h.state] || h.state) + (on && h.used ? '<div class="muted">' + vDate(String(h.used).slice(0, 10)) + '</div>' : ''), h.sent ? vDate(String(h.sent).slice(0, 10)) : 'لسه',
      on || !hrP('hire', 2) ? '' : '<div class="row" style="gap:4px;flex-wrap:wrap">' + b('إرسال', 'vHireSend(' + q + ')', 'chat', 'secondary') + b('تعديل', 'vHireEdit(' + q + ')', 'edit') + b('مسح', 'vHireDel(' + q + ')', 'trash') + '</div>'] };
  });
  return vHero('تعيين موظف جديد', 'سجّل بيانات الموظف قبل ما ييجي، وابعتله لينك التطبيق. حسابه بيتفعّل لوحده أول ما يعمله.', vR.hr() ? vBtn('موظف جديد', 'vHireNew()', 'plus', 'light') : '') +
    vSec('التعيينات (' + rows.length + ')', vTable(['الموظف', 'الوظيفة', 'استلام العمل', 'الموبايل', 'الحالة', 'اتبعتله', ''], rows) +
      '<div class="muted" style="margin-top:8px">إيميل الشركة نفسه بيتعمل من الـ IT، وباسورده بيتسلّم للموظف يدًا بيد. التطبيق ما بيبعتش أي باسورد.</div>');
};

V.T.asset = { one: 'عهدة', many: 'العهد', pre: 'AST', ic: 'box', home: VHOME_HR, nameL: 'العهدة', name: function (r) { return r.name; }, about: 'الأجهزة والعدد والمعدات المسلّمة للموظفين والعمال.', page: function () { return hrP('asset'); },
  see: function (r) { return hrP('asset') || r.person === vMe(); }, add: function () { return hrP('asset', 2); }, edit: function () { return hrP('asset', 2); }, del: function () { return hrP('asset', 2); }, cols: ['person', 'cat', 'date', 'value', 'status'], filters: ['cat', 'status'],
  first: function () { return 'مسلمة'; },
  fields: [{ k: 'name', l: 'اسم العهدة', t: 'text', req: true }, { k: 'cat', l: 'النوع', t: 'sel', req: true, opt: ['أجهزة', 'عدد يدوية', 'معدات وقاية', 'أجهزة قياس', 'مفاتيح ومركبات'] }, { k: 'serial', l: 'الرقم المسلسل', t: 'text' }, { k: 'person', l: 'المستلم', t: 'person', req: true }, { k: 'date', l: 'تاريخ التسليم', t: 'date', req: true }, { k: 'value', l: 'القيمة', t: 'money' }, { k: 'status', l: 'الحالة', t: 'st', ro: true }, { k: 'back', l: 'تاريخ الاسترداد', t: 'date', ro: true }, { k: 'note', l: 'ملاحظات', t: 'area' }],
  steps: function (r) { var h = hrP('asset', 2); return [{ id: 'back', l: 'استرداد العهدة', did: 'اتستلمت من الموظف', to: 'مستردة', self: false, can: h && r.status === 'مسلمة', act: function (x) { x.back = today(); } }, { id: 'fix', l: 'تحويل للصيانة', did: 'راحت الصيانة', to: 'تحت الصيانة', self: false, ic: 'gear', can: h && r.status !== 'تحت الصيانة' }, { id: 'give', l: 'تسليم تاني', did: 'اتسلّمت تاني', to: 'مسلمة', self: false, can: h && r.status !== 'مسلمة', act: function (x) { x.date = today(); x.back = ''; } }]; } };

V.T.adv = { one: 'سلفة', many: 'السلف', pre: 'ADV', ic: 'receipt', home: VHOME_HR, nameL: 'صاحب السلفة', name: function (r) { return vPName(r.person); }, about: 'الموظف يطلب، الموارد البشرية توافق، والمالية تعتمد وتصرف. القسط بيترحّل على كشف المرتبات كل شهر.',
  page: function () { return vR.advV(); }, see: function (r) { return vR.advV() || r.person === vMe(); }, cols: ['amount', 'months', 'left', 'date', 'status'], filters: ['status'],
  edit: function (r) { return r.status === 'قيد المراجعة' && (r.by === vMe() || vR.hr()); }, del: function (r) { return r.status === 'قيد المراجعة' && (r.by === vMe() || vR.hr()); }, first: function () { return 'قيد المراجعة'; }, total: function (r) { return vAdvLeft(r); }, totalL: 'المتبقي',
  help: 'السلفة بتتسدد على أقساط شهرية لحد 24 شهر.',
  fields: [{ k: 'person', l: 'صاحب السلفة', t: 'person', req: true, list: function () { return vR.hr() ? vPeople().filter(function (p) { return p.on; }) : [vPerson(vMe())]; }, def: function () { return vMe(); } }, { k: 'amount', l: 'المبلغ', t: 'money', req: true, pos: true }, { k: 'months', l: 'يتسدد على كام شهر', t: 'num', req: true, pos: true, def: function () { return 1; } }, { k: 'start', l: 'أول شهر خصم', t: 'month', req: true, def: function () { return vMonth(); } }, { k: 'date', l: 'تاريخ الطلب', t: 'date', req: true }, { k: 'reason', l: 'السبب', t: 'area', req: true },
    { k: 'inst', l: 'القسط الشهري', t: 'money', calc: vAdvInst }, { k: 'left', l: 'المتبقي', t: 'money', calc: vAdvLeft }, { k: 'status', l: 'الحالة', t: 'st', ro: true }],
  check: function (r) { return r.months > 24 || r.months % 1 ? 'عدد الشهور رقم صحيح لحد 24.' : ''; }, told: function (r) { vNote(vWho('adv'), 'طلب سلفة جديد: ' + vPName(r.person), '', 'adv/' + r.id); },
  wait: function (r) { return r.status === 'قيد المراجعة' ? 'مستني موافقة: <b>' + VROLE[vFlow('adv')] + '</b>' : r.status === 'موافقة أولى' ? 'مستني الاعتماد النهائي: <b>' + VROLE[vFlow('adv2')] + '</b>' : ''; },
  steps: function (r) { var a = r.status === 'قيد المراجعة' && vMay('adv'), b = r.status === 'موافقة أولى' && vMay('adv2'); return [{ id: 'ok1', l: 'موافقة', did: 'موافقة الموارد البشرية', to: 'موافقة أولى', can: a, next: 'adv2', who: VROLE[vFlow('adv')] }, { id: 'ok2', l: 'اعتماد نهائي', did: 'اعتماد نهائي', to: 'معتمد', can: b, who: VROLE[vFlow('adv2')] }, { id: 'no', l: 'رفض', did: 'اترفضت', to: 'مرفوض', bad: true, ic: 'x', can: a || b }, { id: 'paid', l: 'تسجيل الصرف', did: 'اتصرفت', to: 'تم الصرف', ic: 'wallet', self: false, can: r.status === 'معتمد' && vR.finH(), act: function (x) { x.paid = today(); } }]; },
  extra: function (r) { return vSec('الأقساط اللي اتخصمت', vTable(['الشهر', 'المبلغ'], (r.posted || []).map(function (x) { return { c: [esc(shMonthAr(x.m)), vMoney(x.v)] }; }))); } };

V.T.pays = { one: 'كشف مرتبات', many: 'اعتماد كشوف المرتبات', pre: 'PAYS', ic: 'file', home: VHOME_HR, nameL: 'الكشف', name: function (r) { return (r.kind === 'wrk' ? 'يوميات العمال' : 'مرتبات الموظفين') + ' — ' + shMonthAr(r.month); }, about: 'الكشف بيتجمّد بأرقامه لحظة الإرسال، وبعد الاعتماد المالية بتسجّل الصرف. عشان تعمل كشف جديد: من «المرتبات» أو «يوميات العمال».',
  page: function () { return vR.hr() || vR.finH(); }, see: function () { return vR.hr() || vR.finH(); }, add: function () { return false; }, edit: function () { return false; }, del: function (r) { return vR.hr() && r.status !== 'معتمد' && r.status !== 'تم الصرف'; }, cols: ['month', 'count', 'total', 'status'], filters: ['status'],
  fields: [{ k: 'month', l: 'الشهر', t: 'month' }, { k: 'count', l: 'عدد الأفراد', t: 'num' }, { k: 'total', l: 'إجمالي الصافي', t: 'money' }, { k: 'date', l: 'تاريخ الإرسال', t: 'date' }, { k: 'status', l: 'الحالة', t: 'st' }, { k: 'lines', l: 'تفاصيل الكشف', t: 'lines', sub: [{ k: 'n', l: 'الاسم', t: 'text' }, { k: 'base', l: 'الأساسي', t: 'money' }, { k: 'plus', l: 'إضافات', t: 'money' }, { k: 'minus', l: 'خصومات', t: 'money' }, { k: 'net', l: 'الصافي', t: 'money' }] }],
  wait: vWaitMsg('pays'), steps: function (r) { return vFlowSteps('pays', r, vR.hr(), [{ id: 'paid', l: 'تسجيل الصرف', did: 'اتصرف', to: 'تم الصرف', ic: 'wallet', self: false, can: r.status === 'معتمد' && vR.finH() }]); } };

// ================= لوحة الموارد البشرية =================
/** يفتح لوحة الموارد البشرية؟ أي جزء مفتوح له غير قراية المنشورات. */
function vHrCheck() { return canDept('hr') && ['att', 'fix', 'leave', 'dev', 'site', 'set', 'file', 'docs', 'work', 'asset', 'adv', 'hire'].some(function (k) { return hrP(k); }); }
function vKpiHr() {
  var p = vPeople().filter(function (x) { return x.on; }), e = p.filter(function (x) { return x.k === 'emp'; }), here = p.filter(function (x) { var t = vTodayOf(x); return t === 'حاضر' || t === 'انصرف'; }).length, due = vDue(p);
  return vKpi([hrP('file') || hrP('work') ? ['قوة العمل', p.length, 'users', 'people', '', e.length + ' موظف · ' + (p.length - e.length) + ' عامل'] : null, techMe().old ? ['عمالة النهارده', here, 'helmet', '', '', 'من كشف العمالة اليومي'] : null, ['طلبات مستنية', vTasks().filter(function (x) { return x.c === 'adv' || x.c === 'pays'; }).length + (A.me && A.me.pendingLeaves || 0), 'check', 'tasks', '', 'إجازات وسلف وكشوف'], hrP('docs') ? ['عقود ومستندات محتاجة متابعة', due.length, 'folder', 'docsdue', due.length ? 'warn' : ''] : null]);
}
function vDue(l) { return l.filter(function (p) { return vCState(p) !== 'ساري' || vDocsOk(p) < VDOCS.length; }); }
V.P.hrhome = function () {
  if (!vHrCheck()) return vDeny(); V.title = DEPT_AR.hr; V.crumb = [['الرئيسية', 'home'], [DEPT_AR.hr]];
  var dv = hrView('hrdev') ? attDevPend() : 0, tk = vTasks().filter(function (x) { return x.c === 'adv' || x.c === 'pays'; }), end = vPeople().filter(function (p) { return p.on && /منتهي|قرب/.test(vCState(p)); }).sort(function (a, b) { return a.x.end < b.x.end ? -1 : 1; });
  return vHero(DEPT_AR.hr, 'ملفات الموظفين والعمالة، والحضور، والإجازات، والمرتبات', (hrP('hire') ? vBtn('تعيين موظف جديد', 'vgo(\'hires\')', 'user', 'light') : '') + (hrP('work', 2) ? vBtn('إضافة عامل', 'vForm(\'newp\')', 'plus', 'light') : '')) + vKpiHr() + vNavs([
    ['people', 'users', 'ملفات الموظفين والعمالة', 'ملف كامل لكل فرد'], hrP('att') ? ['go:hrday', 'clock', 'كشفات الحضور والانصراف', 'اليوم والشيت الشهري'] : null, !hrP('att') && hrP('fix') ? ['go:hrfix', 'clock', 'تصحيح الانصراف', 'اللي نسي يسجّل انصراف'] : null, hrP('leave') ? ['go:leaves', 'calendar', 'الإجازات', 'الطلبات والأرصدة', A.me && A.me.pendingLeaves || 0] : null, hrView('hrpay') ? ['go:hrpay', 'finance', 'المرتبات', 'تقفيلة الشهر وورقة كل موظف'] : null, ['wages', 'wallet', 'يوميات العمال', 'من كشف العمالة اليومي'], ['pays', 'file', 'اعتماد كشوف المرتبات', 'مراجعة واعتماد وصرف'], ['adv', 'receipt', 'السلف', 'الطلبات والأقساط'], ['docsdue', 'folder', 'العقود والمستندات', 'اللي قرب يخلص والناقص'], ['asset', 'box', 'العهد', 'الأجهزة والعدد المسلّمة'], canLabor() ? ['go:labor', 'helmet', 'العمالة اليومية', 'كشف كل موقع'] : null, canProj() ? ['go:assign', 'users', 'التعيين على المشروعات', 'توزيع الموظفين'] : null, hrP('site') ? ['go:hrsites', 'site', 'مواقع الشركة', 'المواقع ونطاق البصمة'] : null, canCases() ? ['go:safety', 'vest', 'المخالفات والجزاءات', 'السيفتي والجزاءات'] : null, ['hires', 'user', 'تعيين موظف جديد', 'بيانات الموظف ولينك التطبيق'], hrView('hremps') ? ['go:hremps', 'edit', 'الحسابات الوظيفية والعمال', 'الوظيفة والكود والتعيين'] : null, !hrView('hremps') && hrP('work') ? ['go:workers', 'helmet', 'قايمة العمال', 'الأسماء والمهن والأكواد'] : null, hrView('hrdev') ? ['go:hrdev', 'lock', 'طلبات تغيير الموبايل', 'موافقة أو رفض نقل الحساب لموبايل جديد', dv] : null, ['hrreports', 'chart', 'التقارير', 'قوة العمل والعقود والمرتبات'], hrP('set') ? ['go:hrset', 'gear', 'إعدادات الحضور', 'المواعيد والإجازات'] : null]) +
    '<div class="vtwo" style="margin-top:14px">' + vSec('مستني اعتمادك', (dv ? '<button class="vtask" onclick="go(\'hrdev\')"><span class="vav">📱</span><span class="grow"><b>طلبات تغيير الموبايل</b><small>' + dv + ' طلب مستني موافقة أو رفض</small></span></button>' : '') + (tk.length ? tk.map(vTaskRow).join('') : dv ? '' : '<div class="muted">مفيش سلف أو كشوف مستنياك.</div>')) + (!hrP('docs') ? '' : vSec('عقود محتاجة تجديد', end.length ? end.slice(0, 5).map(function (p) { return '<button class="vtask" onclick="vgo(\'emp/' + p.id + '/contract\')"><span class="vav">' + vIni(p.n) + '</span><span class="grow"><b class="nt">' + esc(p.n) + '</b><small>نهاية العقد ' + vDate(p.x.end) + '</small></span>' + vB(vCState(p)) + '</button>'; }).join('') : '<div class="muted">كل العقود سارية.</div>', vLink('docsdue', 'عرض الكل'))) + '</div>';
};

// ================= قايمة الأفراد =================
/** القسم id هو top نفسه أو قسم جواه (الإدارة الهندسية فيها قسم التراث والمعماري، والقطاع فيه إداراته) من DEPT_TREE. */
function vDeptUnder(id, top) { return id === top || (typeof DEPT_TREE !== 'undefined' ? DEPT_TREE : []).some(function (t) { return t[0] === top && t[1].indexOf(id) >= 0; }); }
function vPplRows() {
  var f = V.flt.ppl = V.flt.ppl || { q: '' }, q = vNorm(f.q);
  return vPeople().filter(function (p) { return vR.hf(p.id) && (!q || vNorm([p.n, p.code, p.job, p.email].join(' ')).indexOf(q) >= 0) && (!f.k || p.k === f.k) && (!f.d || p.k === 'emp' && p.deps.some(function (d) { return vDeptUnder(d.id, f.d); })) && (!f.p || (f.p === 'none' ? !p.projs.length : p.projs.some(function (x) { return x.id === f.p; }))) && (!f.s || (f.s === 'on') === !!p.on); });
}
/** خانة النهارده لمدير المشروع بس، ولغيره بتبقى حالة الحساب. */
function vPplH() { var h = VPPL_H.slice(0, hrP('docs') ? 8 : 6); if (!vPres()) h[5] = 'الحالة'; return h; }
var VPPL_H = ['الاسم', 'الكود', 'الوظيفة', 'الإدارة', 'المشروع', 'النهارده', 'العقد', 'المستندات'];
function vPplRow(p) { return ['<span class="vwho"><span class="vav">' + vIni(p.n) + '</span><b class="nt">' + esc(p.n) + '</b></span>', '<span class="code">' + esc(p.code) + '</span>', '<span class="nt">' + esc(p.job) + '</span>', p.k === 'wrk' ? 'عمالة' : vDeps(p), vProjsOf(p), esc(!p.on ? 'موقوف' : vPres() ? vTodayOf(p) : 'نشط'), vB(vCState(p)), vDocsOk(p) + ' / ' + VDOCS.length].slice(0, hrP('docs') ? 8 : 6); }
function vPplBody() {
  var l = vPplRows(), N = 12, n = Math.max(1, Math.ceil(l.length / N)), pg = Math.min(V.pg.ppl || 1, n);
  return '<div class="muted vcount">' + l.length + ' فرد</div>' + vTable(vPplH(), l.slice((pg - 1) * N, pg * N).map(function (p) { return { go: 'emp/' + p.id, c: vPplRow(p) }; })) + (n > 1 ? '<div class="vpg"><button class="btn ghost small" ' + (pg < 2 ? 'disabled' : '') + ' onclick="V.pg.ppl=' + (pg - 1) + ';vPplDraw()">السابق</button><span>' + pg + ' / ' + n + '</span><button class="btn ghost small" ' + (pg >= n ? 'disabled' : '') + ' onclick="V.pg.ppl=' + (pg + 1) + ';vPplDraw()">التالي</button></div>' : '');
}
function vPplDraw() { $('ppl').innerHTML = vPplBody(); }
function vPplF(k, v) { V.flt.ppl[k] = v; V.pg.ppl = 1; vPplDraw(); }
V.P.people = function () {
  if (!vCan('people')) return vDeny(); V.title = 'ملفات الموظفين والعمالة'; V.crumb = [['الرئيسية', 'home'], VHOME_HR, ['ملفات الموظفين والعمالة']];
  vPplRows(); var f = V.flt.ppl, sel = function (k, all, l) { return '<select aria-label="' + all + '" onchange="vPplF(\'' + k + '\',this.value)"><option value="">' + all + '</option>' + l.map(function (o) { return '<option value="' + o[0] + '"' + (f[k] === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
  return '<div class="vhd"><h2>ملفات الموظفين والعمالة</h2><p class="muted">افتح أي فرد علشان تشوف ملفه كامل.</p></div><section class="card vlist"><div class="vbar no-print"><input data-q type="search" placeholder="🔍 الاسم أو الكود أو الوظيفة" aria-label="بحث" value="' + esc(f.q) + '" oninput="vPplF(\'q\',this.value)">' + sel('k', 'موظفين وعمال', [['emp', 'موظفين'], ['wrk', 'عمال']]) + sel('d', 'كل الإدارات', Object.keys(DEPT_AR).map(function (d) { return [d, DEPT_AR[d]]; })) + sel('p', 'كل المشروعات', [['none', 'مش متعيّن على أي مشروع']].concat(vProjects(true).map(function (p) { return [p.id, p.short]; }))) + sel('s', 'كل الحالات', [['on', 'نشط'], ['off', 'موقوف']]) +
    '<span class="vbtns">' + vBtn('Excel', 'vCsv(\'ملفات الأفراد\',vPplH(),vPplRows().map(vPplRow))', 'download', 'ghost') + (hrP('work', 2) ? vBtn('إضافة عامل', 'vForm(\'newp\')', 'plus', '') : '') + '</span></div><div id="ppl">' + vPplBody() + '</div></section>';
};

// ================= ملف الموظف =================
V.P.me = function (tab) { if (!vPerson(vMe())) return vEmpty('مفيش ملف للحساب ده.'); return vEmp(vMe(), tab, 'me'); };
V.P.emp = function (id, tab) { return vEmp(id, tab, 'emp/' + id); };
function vEmp(id, tab, base) {
  var p = vPerson(id), hr = canDept('hr') && vR.hf(id), me = id === vMe(), ed = hr && vR.hf(id, 2); tab = tab || 'over';
  if (!p) return vEmpty('الملف ده مش موجود.');
  var boss = p.projs.some(function (x) { return vR.runs(x.id); }) || vR.sup();
  if (!hr && !me && !boss) return vDeny('ملف الموظف بيفتحه صاحبه، والموارد البشرية، ومدير مشروعه.');
  var full = hr || me, pay = me || vR.money(); V.title = p.n; V.crumb = [['الرئيسية', 'home']].concat(hr ? [VHOME_HR, ['ملفات الموظفين والعمالة', 'people']] : [], [['<span class="nt">' + esc(p.n) + '</span>']]);
  var tabs = [['over', 'نظرة عامة', 'grid'], full ? ['info', 'الشخصية والوظيفية', 'user'] : null, me || hr && hrP('docs') ? ['contract', 'العقد والمستندات', 'file'] : null, ['work', 'المشروع والحضور', 'site'], (me || hr && hrP('leave')) && p.k === 'emp' ? ['leaves', 'الإجازات', 'calendar'] : null, full && pay ? ['pay', 'الأجر والسلف', 'wallet'] : null, me || hr && hrP('asset') ? ['assets', 'العهدة', 'box'] : null];
  if (!tabs.some(function (t) { return t && t[0] === tab; })) tab = 'over';
  var h = '<section class="card vdh"><span class="vav xl">' + vIni(p.n) + '</span><div class="grow"><div class="vdh-c"><span class="code">' + esc(p.code) + '</span> ' + (p.on ? vB('نشط') : vB('موقوف')) + '</div><h2 class="nt">' + esc(p.n) + '</h2><div class="muted"><span class="nt">' + esc(p.job) + '</span> · ' + (p.k === 'wrk' ? 'عامل' : 'موظف') + '</div></div><div class="vacts no-print">' + (ed ? vBtn('تعديل الملف', 'vHrEdit(\'' + id + '\')', 'edit', '') + (p.sup && !vR.hr() ? '' : vBtn('تعديل الاسم', 'vRename(\'' + id + '\')', 'edit', 'ghost')) : '') + (full ? vBtn('طباعة الملف', 'vEmpPrint(\'' + id + '\')', 'print', 'ghost') : '') + (me ? vBtn('طلب سلفة', 'vForm(\'adv\',\'\',{person:\'' + id + '\'})', 'receipt', 'secondary') : '') + '</div></section>' + vTabs(tabs, tab, base);
  return h + ({ over: vEmpOver, info: vEmpInfo, contract: vEmpContract, work: vEmpWork, leaves: vEmpLeaves, pay: vEmpPay, assets: vEmpAssets }[tab])(p, hr, me, base);
}
function vHrEdit(id) { vForm('hrx', vGet('hrx', id) ? id : '', { id: id }); }
/** تعديل اسم الموظف أو العامل (مجلس الإدارة ومدير الموارد البشرية). الموظف: set_user_name، العامل: set_company_worker بنفس باقي بياناته. */
function vRename(id) {
  var p = vPerson(id); if (!p) return;
  vModal('تعديل الاسم', '<label>الاسم</label><input id="v_rn" maxlength="80" class="nt" value="' + esc(p.n) + '"><p class="muted">الاسم الجديد بيظهر في التطبيق كله.' + (p.k === 'emp' ? ' في شيت الحضور بيتغيّر لما الموارد البشرية تفتح ملفه في الحضور وتحفظه.' : '') + '</p><div id="v_err"></div>',
    '<button class="btn" onclick="vRenameOk(\'' + id + '\')">' + ic('check') + '<span>حفظ</span></button>');
}
function vRenameOk(id) {
  var p = vPerson(id), n = ($('v_rn').value || '').replace(/\s+/g, ' ').trim();
  if (n.length < 3) return toast('اكتب الاسم.', 3000);
  if (n === p.n) return vClose();
  var w = p.k === 'wrk' && (V.ppl.workers || []).filter(function (x) { return 'w' + x.id === id; })[0];
  if (p.k === 'wrk' && !w) return toast('العامل مش موجود.', 3000);
  vClose();
  vDo(w ? vRpc('set_company_worker', { p_id: w.id, p_name: n, p_trade: w.j || '', p_code: w.c || '', p_active: !!w.active }) : vRpc('set_user_name', { p_user: id, p_name: n }), function () { toast('✔ الاسم اتغيّر'); vRR(); });
}
function vEmpOver(p, hr, me, base) {
  var a = vAttOf(p, vMonth()), b = p.k === 'emp' && vBal(p), full = hr || me, dc = me || hr && hrP('docs'), as = vAll('asset').filter(function (x) { return x.person === p.id && x.status === 'مسلمة'; }), acts = vAll('act').filter(function (x) { return x.owner === p.id && x.status !== 'مكتمل'; });
  return vKpi([a ? ['أيام الحضور الشهر ده', a.days, 'clock', base + '/work'] : ['الحضور', '—', 'clock', base + '/work', '', 'من شاشة الحضور'], full && b ? ['رصيد الإجازات', Math.max(0, b.remaining) + ' <small>يوم</small>', 'calendar', base + '/leaves'] : null, dc ? ['المستندات المكتملة', vDocsOk(p) + ' / ' + VDOCS.length, 'folder', base + '/contract', vDocsOk(p) < VDOCS.length ? 'warn' : ''] : null, me || hr && hrP('asset') ? ['العهدة الحالية', as.length, 'box', base + '/assets'] : ['أعمال مسؤول عنها', acts.length, 'projects']]) +
    vSec('البيانات الأساسية', vKV([['الإدارة', p.k === 'wrk' ? 'عمالة المواقع' : vDeps(p)], ['الوظيفة', '<span class="nt">' + esc(p.job) + '</span>'], p.k === 'emp' && p.x.grade ? ['الدرجة', esc(vGradeName(p.x.grade))] : null, p.x.spec ? ['التخصص', '<span class="nt">' + esc(p.x.spec) + '</span>'] : null, ['المشروع', vProjsOf(p)], p.k === 'wrk' && vTodayOf(p) ? ['النهارده', vTodayOf(p)] : null, dc ? ['نوع العقد', esc(p.x.ctype || '')] : null, dc ? ['نهاية العقد', p.x.end ? vDate(p.x.end) + ' ' + vB(vCState(p)) : ''] : null, ['تاريخ التعيين', vDate(p.hire)], p.email ? ['الإيميل', '<span class="nt" dir="ltr">' + esc(p.email) + '</span>'] : null])) +
    (acts.length ? vSec('أعمال مسؤول عنها في البرنامج الزمني', vTable(['النشاط', 'المشروع', 'النهاية', 'الإنجاز', 'الحالة'], acts.map(vActRow))) : '');
}
function vEmpInfo(p, hr) {
  return vSec('البيانات الشخصية', vKV([['الاسم', '<span class="nt">' + esc(p.n) + '</span>'], ['الكود', '<span class="code">' + esc(p.code) + '</span>'], ['التليفون', p.x.phone ? '<span class="nt" dir="ltr">' + esc(p.x.phone) + '</span>' : ''], ['العنوان', '<span class="nt">' + esc(p.x.address || '') + '</span>'], ['المؤهل', '<span class="nt">' + esc(p.x.edu || '') + '</span>'], ['للطوارئ', '<span class="nt">' + esc(p.x.emer || '') + '</span>']]), hr && vR.hf(p.id, 2) ? vBtn('تعديل', 'vHrEdit(\'' + p.id + '\')', 'edit', 'ghost') : '') +
    vSec('البيانات الوظيفية', vKV([['النوع', p.k === 'wrk' ? 'عامل' : 'موظف'], ['الوظيفة', '<span class="nt">' + esc(p.job) + '</span>'], ['الإدارة', p.k === 'wrk' ? 'عمالة المواقع' : vDeps(p)], ['تاريخ التعيين', vDate(p.hire)], ['المشروعات', vProjsOf(p)], ['ملاحظات', '<span class="nt">' + esc(p.x.note || '') + '</span>']]), hr ? vBtn('الوظيفة والكود والإدارة', 'go(\'' + (p.k === 'wrk' ? 'workers' : 'hremps') + '\')', 'external', 'ghost') : '');
}
function vEmpContract(p, hr) {
  hr = hr && vDocEd() && vR.hf(p.id, 2);
  var d = p.x.docs || {}, left = p.x.end ? Math.round((new Date(p.x.end) - new Date(today())) / 864e5) : null;
  return vSec('العقد', vKV([['نوع العقد', esc(p.x.ctype || '')], ['البداية', vDate(p.x.start)], ['النهاية', vDate(p.x.end)], ['الحالة', vB(vCState(p)) + (left != null ? ' <small class="muted">' + (left < 0 ? 'خلص من ' + -left + ' يوم' : 'فاضل ' + left + ' يوم') + '</small>' : '')]]), (hr ? vBtn('تجديد سنة', 'vRenew(\'' + p.id + '\')', 'refresh', 'secondary') + vBtn('تعديل', 'vHrEdit(\'' + p.id + '\')', 'edit', 'ghost') : '') + vBtn('بيان العقد', 'vContract(\'' + p.id + '\')', 'print', 'ghost')) +
    vSec('المستندات', '<div class="vdocs">' + VDOCS.map(function (n, i) { return '<div class="' + (d[n] ? 'ok' : '') + '">' + ic(d[n] ? 'check' : 'warn') + '<span class="grow"><b>' + n + '</b><small>' + (d[n] ? 'اتسلّم ' + vDate(d[n]) : 'ناقص') + '</small></span>' + (hr ? vBtn(d[n] ? 'إلغاء' : 'اتسلّم', 'vDoc(\'' + p.id + '\',' + i + ')', '', d[n] ? 'ghost' : 'secondary') : '') + '</div>'; }).join('') + '</div>' + (hr ? '<div class="muted" style="margin-top:10px">هنا متابعة اتسلّم ولا لأ بس. رفع صور المستندات نفسها مستني تحدد تتحفظ فين ومين يشوفها.</div>' : ''), '<em class="vcnt">' + vDocsOk(p) + ' / ' + VDOCS.length + '</em>');
}
function vHrx(id) { return JSON.parse(JSON.stringify(vGet('hrx', id) || { id: id, docs: {} })); }
/** تعديل صغير في ملف الموظف (مستند اتسلّم، تجديد عقد) بيتحفظ على السيرفر زي التعديل العادي. */
function vHrxPut(x, msg) { var o = vGet('hrx', x.id); delete x._k; delete x._v; vDo(vRpc('v36_save', { p_kind: 'hrx', p_rec: x, p_ver: o ? o._v : null }), function () { toast(msg || '✔ اتحفظ'); vRR(); }); }
function vDoc(id, i) { if (!vDocEd() || !vR.hf(id, 2)) return; var x = vHrx(id), n = VDOCS[i]; x.docs = x.docs || {}; if (x.docs[n]) delete x.docs[n]; else x.docs[n] = today(); vHrxPut(x); }
function vRenew(id) { if (!vDocEd() || !vR.hf(id, 2)) return; var x = vHrx(id), s = x.end && x.end >= today() ? addDays(x.end, 1) : today(), e = addDays(String(+s.slice(0, 4) + 1) + s.slice(4).replace('-02-29', '-02-28'), -1); askBox({ icon: 'refresh', title: 'تجديد العقد سنة', text: 'من ' + fmtD(s) + ' لحد ' + fmtD(e), ok: 'تجديد', cancel: 'إلغاء' }).then(function (y) { if (!y) return; x.start = s; x.end = e; if (!x.ctype || x.ctype === 'غير محدد المدة') x.ctype = 'محدد المدة'; vHrxPut(x, '✔ العقد اتجدد'); }); }
function vPaper(title, p, rows, note) { lhPrint(lhPage('<div class="lh-meta"><span>تاريخ الإصدار: ' + fmtD(today()) + '</span><span>الكود: <b dir="ltr">' + esc(p.code) + '</b></span></div><h1>' + title + '</h1><table class="lh-tot" style="margin-top:14px">' + rows.map(function (r) { return '<tr><td style="width:34%;background:#f1e6d6">' + r[0] + '</td><td style="text-align:right;font-weight:400">' + esc(vText(String(r[1] || '—'))) + '</td></tr>'; }).join('') + '</table>' + (note ? '<div class="lh-note">' + note + '</div>' : '') + lhSign()), title + ' ' + p.n); }
function vContract(id) { var p = vPerson(id); vPaper('بيان عقد', p, [['الاسم', p.n], ['الوظيفة', p.job], ['نوع العقد', p.x.ctype], ['بداية العقد', vDate(p.x.start)], ['نهاية العقد', vDate(p.x.end)], ['حالة العقد', vCState(p)], ['المشروع', vProjsOf(p)], p.id === vMe() || vR.money() ? [p.k === 'wrk' ? 'اليومية' : 'المرتب الشهري', vSalary(p) ? vMoney(vSalary(p)) : ''] : null].filter(Boolean), 'ده بيان ببيانات العقد، مش نص العقد القانوني.'); }
function vEmpPrint(id) { var p = vPerson(id), a = vAttOf(p, vMonth()), b = p.k === 'emp' && vBal(p); vPaper('ملف ' + (p.k === 'wrk' ? 'عامل' : 'موظف'), p, [['الاسم', p.n], ['الوظيفة', p.job], ['الإدارة', p.k === 'wrk' ? 'عمالة المواقع' : vDeps(p)], ['المشروع', vProjsOf(p)], ['تاريخ التعيين', vDate(p.hire)], ['التليفون', p.x.phone]].concat(id === vMe() || hrP('docs') ? [['نوع العقد', p.x.ctype], ['نهاية العقد', vDate(p.x.end)], ['المستندات المكتملة', vDocsOk(p) + ' من ' + VDOCS.length]] : [], [a ? ['أيام الحضور الشهر ده', a.days] : null, b ? ['رصيد الإجازات', b.remaining + ' يوم'] : null, id === vMe() || hrP('asset') ? ['العهدة', vAll('asset').filter(function (x) { return x.person === id && x.status === 'مسلمة'; }).map(function (x) { return x.name; }).join('، ')] : null]).filter(Boolean)); }
/** حضور الموظف: لينك لشاشة الحضور بتاعته (أو كشفات الحضور للموارد البشرية). */
function vAttLink(p) { return p.id === vMe() ? vBtn('الحضور والانصراف', 'go(\'att\')', 'clock', 'secondary') : hrP('att') ? vBtn('كشفات الحضور', 'go(\'hrday\')', 'clock', 'secondary') : ''; }
function vEmpWork(p) {
  var m = V.wm || vMonth(), a = vAttOf(p, m), acts = vAll('act').filter(function (x) { return x.owner === p.id; });
  return vSec('المشروعات', p.projs.length ? vTable(['المشروع', 'الدور', 'الحالة'], p.projs.map(function (x) { var j = vProj(x.id) || {}; return { go: 'p/' + x.id, c: ['<b class="nt">' + esc(j.name || vProjName(x.id)) + '</b>', x.role === 'manager' ? 'مدير المشروع' : x.role === 'worker' ? 'عامل' : 'موظف في المشروع', vB(j.status)] }; })) : vEmpty('مش متعيّن على مشروع.')) +
    (a ? vSec('الحضور — ' + shMonthAr(m), vKpi([['أيام', a.days, 'calendar'], ['سهرات', a.nights || 0, 'moon']]) +
      vTable(['اليوم', 'المشروع', 'اتحسب', 'سهرة'], a.rows.map(function (r) { return { c: [vDate(r.day), '<span class="nt">' + esc(vProjName(r.pid)) + '</span>', r.v === 1 ? 'يوم كامل' : r.v ? 'نص يوم' : '—', r.s ? 'أيوه' : '—'] }; })),
      '<input type="month" data-q style="width:auto" aria-label="الشهر" max="' + vMonth() + '" value="' + m + '" onchange="V.wm=this.value||vMonth();vRR()">')
      : vSec('الحضور', '<div class="muted">الحضور والانصراف بالبصمة في شاشة الحضور.</div>', vAttLink(p))) +
    (acts.length ? vSec('الأعمال', vTable(['النشاط', 'المشروع', 'النهاية', 'الإنجاز', 'الحالة'], acts.map(vActRow))) : '');
}
function vEmpLeaves(p, hr, me) {
  var b = vBal(p);
  return (b ? vKpi([['الرصيد السنوي', b.annual, 'calendar'], ['اتاخد', b.used, 'check'], ['مستني الموافقة', b.pending, 'wait'], ['المتبقي', Math.max(0, b.remaining), 'calendar']]) : '') +
    vSec('الطلبات', '<div class="muted">طلبات الإجازات وموافقاتها في شاشة الإجازات.</div>', me ? vBtn('الإجازات', 'go(\'leaves\')', 'calendar', '') : hr ? vBtn('شاشة الإجازات', 'go(\'leaves\',\'hr\')', 'external', 'ghost') : '');
}
function vEmpPay(p, hr, me) {
  var s = vSalary(p), adv = vAll('adv').filter(function (a) { return a.person === p.id; }), a = vAttOf(p, vMonth()), x = p.k === 'emp' && vPayOf(p), it = x && (+x.bonus || +x.deduct || +x.advance || x.note) ? [{ m: vMonth(), o: x }] : [];
  return vKpi([[p.k === 'wrk' ? 'اليومية' : 'المرتب الشهري', s ? vMoney(s) : '—', 'finance'], a ? ['مستحق الشهر ده', vMoney(vWage(p, vMonth()).gross), 'wallet', '', '', a.days + ' يوم'] : null, ['متبقي من السلف', vMoney(vSum(adv.filter(function (y) { return y.status === 'تم الصرف'; }), vAdvLeft)), 'receipt']]) +
    (it.length ? vSec('إضافات وخصومات الشهر', vTable(['الشهر', 'مكافآت', 'خصومات', 'سلف', 'ملاحظة'], it.map(function (y) { return { c: [shMonthAr(y.m), vMoney(+y.o.bonus || 0), vMoney(+y.o.deduct || 0), vMoney(+y.o.advance || 0), '<span class="nt">' + esc(y.o.note || '') + '</span>'] }; })), hr ? vBtn('تقفيلة المرتبات', 'go(\'hrpay\')', 'external', 'ghost') : '') : '') +
    vSec('السلف', vTable(['الكود', 'المبلغ', 'القسط', 'المتبقي', 'الحالة'], adv.map(function (y) { return { go: 'adv/' + y.id, c: ['<span class="code">' + y.id + '</span>', vMoney(y.amount), vMoney(vAdvInst(y)), vMoney(vAdvLeft(y)), vB(y.status)] }; })), me || vR.hr() ? vBtn('طلب سلفة', 'vForm(\'adv\',\'\',{person:\'' + p.id + '\'})', 'plus', '') : '');
}
function vEmpAssets(p, hr) { return vSec('العهدة', vTable(['العهدة', 'النوع', 'التسليم', 'الحالة'], vAll('asset').filter(function (x) { return x.person === p.id; }).map(function (x) { return { go: 'asset/' + x.id, c: ['<b class="nt">' + esc(x.name) + '</b>', esc(x.cat), vDate(x.date), vB(x.status)] }; })), hrP('asset', 2) ? vBtn('تسليم عهدة', 'vForm(\'asset\',\'\',{person:\'' + p.id + '\'})', 'plus', '') : ''); }

// ================= العقود والمستندات =================
V.P.docsdue = function (f) {
  if (!vCan('docsdue')) return vDeny(); f = f || 'all'; V.title = 'العقود والمستندات'; V.crumb = [['الرئيسية', 'home'], VHOME_HR, ['العقود والمستندات']];
  var p = vPeople().filter(function (x) { return x.on && vR.hf(x.id); }), c = p.filter(function (x) { return vCState(x) !== 'ساري'; }), d = p.filter(function (x) { return vDocsOk(x) < VDOCS.length; }), l = f === 'end' ? c : f === 'docs' ? d : vDue(p);
  var rows = l.map(function (x) { var miss = VDOCS.filter(function (n) { return !(x.x.docs || {})[n]; }); return { go: 'emp/' + x.id + '/contract', c: ['<b class="nt">' + esc(x.n) + '</b>', x.k === 'wrk' ? 'عامل' : 'موظف', esc(x.x.ctype || ''), vDate(x.x.end), vB(vCState(x)), miss.length ? miss.join('، ') : 'كاملة'] }; }), H = ['الاسم', 'النوع', 'العقد', 'النهاية', 'حالة العقد', 'المستندات الناقصة'];
  V.x1 = function () { vCsv('العقود والمستندات', H, rows.map(function (r) { return r.c; })); };
  return vHero('العقود والمستندات', 'العقود اللي خلصت أو فاضل عليها 45 يوم، والمستندات الناقصة') + vTabs([['all', 'الكل', 'folder', vDue(p).length], ['end', 'العقود', 'calendar', c.length], ['docs', 'مستندات ناقصة', 'warn', d.length]], f, 'docsdue') + vSec('محتاجين متابعة', vTable(H, rows), vBtn('Excel', 'V.x1()', 'download', 'ghost'));
};

// ================= يوميات العمال =================
/** يومية كاملة أو نص، والسهرة بنص يومية . */
function vWage(p, m, pid) { var a = vAttOf(p, m), r = pid ? a.rows.filter(function (x) { return x.pid === pid; }) : a.rows, days = vSum(r, function (x) { return x.v; }), n = r.filter(function (x) { return x.s; }).length, w = +p.x.wage || 0, adv = pid ? 0 : vSum(vAll('adv').filter(function (x) { return x.person === p.id; }), function (x) { return vAdvDue(x, m) || vSum((x.posted || []).filter(function (y) { return y.m === m; }), function (y) { return y.v; }); }); return { days: days, n: n, wage: w, gross: days * w + n * w / 2, adv: adv, net: Math.max(0, days * w + n * w / 2 - adv) }; }
function vPays(kind, m) { return vAll('pays').filter(function (r) { return r.kind === kind && r.month === m; })[0]; }
V.P.wages = function (m, pid) {
  if (!vR.hr() && !vR.finH()) return vDeny(); m = m || vMonth(); pid = pid || ''; V.title = 'يوميات العمال'; V.crumb = [['الرئيسية', 'home'], VHOME_HR, ['يوميات العمال']];
  var l = vPeople().filter(function (p) { return p.k === 'wrk'; }).map(function (p) { return { p: p, w: vWage(p, m, pid) }; }).filter(function (x) { return x.w.days || x.w.n; }), H = ['العامل', 'الحرفة', 'المشروع', 'الأيام', 'سهرات', 'اليومية', 'المستحق', 'قسط سلفة', 'الصافي'];
  var rows = l.map(function (x) { return { go: 'emp/' + x.p.id + '/pay', c: ['<b class="nt">' + esc(x.p.n) + '</b>', '<span class="nt">' + esc(x.p.job) + '</span>', vProjsOf(x.p), x.w.days, x.w.n || '—', vMoney(x.w.wage), vMoney(x.w.gross), x.w.adv ? vMoney(x.w.adv) : '—', '<b>' + vMoney(x.w.net) + '</b>'] }; });
  V.x1 = function () { vCsv('يوميات العمال ' + m, H, rows.map(function (r) { return r.c; })); };
  var sh = vPays('wrk', m), t = vSum(l, function (x) { return x.w.net; });
  return vHero('يوميات العمال', 'محسوبة لوحدها من كشف العمالة اليومي. السهرة بنص يومية.') + '<section class="card"><div class="vbar"><input type="month" data-q aria-label="الشهر" max="' + vMonth() + '" value="' + m + '" onchange="vgo(\'wages/\'+(this.value||vMonth())+\'/' + pid + '\',1)"><select aria-label="المشروع" onchange="vgo(\'wages/' + m + '/\'+this.value,1)"><option value="">كل المشروعات</option>' + vProjects(true).map(function (p) { return '<option value="' + p.id + '"' + (p.id === pid ? ' selected' : '') + '>' + esc(p.short) + '</option>'; }).join('') + '</select><span class="vbtns">' + vBtn('Excel', 'V.x1()', 'download', 'ghost') + (!pid && vR.hr() && (!sh || sh.status === 'مرفوض' || sh.status === 'مسودة') && l.length ? vBtn('إرسال الكشف للاعتماد', 'vWageSend(\'' + m + '\')', 'upload', '') : '') + '</span></div>' + (sh ? '<div class="alert ok">كشف الشهر ده: ' + vLink('pays/' + sh.id, sh.id) + ' ' + vB(sh.status) + '</div>' : '') + vKpi([['عمال', l.length, 'helmet'], ['إجمالي الأيام', vN(vSum(l, function (x) { return x.w.days; })), 'calendar'], ['إجمالي الصافي', vMoney(t), 'wallet']]) + vTable(H, rows) + '</section>';
};
/** الكشف بيتبعت للاعتماد بأرقامه (السيرفر بيحفظه ويبعت الإشعار). */
function vSheetPut(kind, m, lines, then) {
  return vRpc('v36_pays_send', { p_kind: kind, p_month: m, p_lines: lines }).then(function (r) { return (then ? then() : Promise.resolve()).then(function () { return r; }); });
}
function vWageSend(m) {
  var l = vPeople().filter(function (p) { return p.k === 'wrk'; }).map(function (p) { var w = vWage(p, m); return { n: p.n, base: Math.round(w.days * w.wage), plus: Math.round(w.n * w.wage / 2), minus: w.adv, net: w.net }; }).filter(function (x) { return x.base || x.plus; });
  vDo(vSheetPut('wrk', m, l, function () { return vRpc('v36_adv_post', { p_kind: 'wrk', p_month: m }); }), function (r) { toast('✔ الكشف اتبعت للاعتماد'); vgo('pays/' + r.id); });
}
/** أقساط سلف الموظفين: السيرفر بيكتبها في خانة «سلف» ويعلّمها إنها اترحّلت في عملية واحدة. يا كله يا ولا حاجة، والضغط تاني ما بيخصمش تاني. */
function vPyAdv() {
  vDo(vRpc('v36_adv_apply', { p_month: SH.month }), function (n) { PY.data = null; toast(n ? '✔ اترحّل ' + n + ' قسط' : 'مفيش أقساط مستحقة لموظفين ليهم حساب.', 3000); attRR(); }, function () { PY.data = null; attRR(); });
}
// شريط الاعتماد والسلف فوق تقفيلة المرتبات بتاعة v35
(function () {
  var draw0 = pyDraw;
  pyDraw = function () {
    draw0(); var el = $('shBody'); if (!el || PY.open || !PY.data || PY.month !== SH.month) return; V.c = null;
    var m = SH.month, sh = vPays('emp', m), due = vAll('adv').filter(function (a) { return a.person.charAt(0) !== 'w' && vAdvDue(a, m); }), ok = !sh || sh.status === 'مرفوض' || sh.status === 'مسودة', all = !SH.q && !SH.dept && !SH.proj, own = !isSuper() && due.some(function (a) { return a.person === vMe(); });
    el.insertAdjacentHTML('afterbegin', '<div class="v36"><section class="card no-print">' + vCardHead('اعتماد الكشف والسلف') + (sh ? '<div class="alert ok">كشف الشهر ده: ' + vLink('pays/' + sh.id, sh.id) + ' ' + vB(sh.status) + '</div>' : '<div class="muted">كشف الشهر ده لسه ما اتبعتش للاعتماد.</div>') + (due.length ? '<div class="alert warn">أقساط سلف مستحقة الشهر ده: <b>' + due.length + '</b> بإجمالي ' + vMoney(vSum(due, function (a) { return vAdvDue(a, m); })) + (own ? '<div>فيهم قسط ليك إنت، فالمالك هو اللي يرحّل الأقساط.</div>' : '') + '</div>' : '') + '<div class="row" style="margin-top:8px">' + (due.length && ok && !own ? vBtn('ترحيل أقساط السلف للكشف', 'vPyAdv()', 'receipt', 'secondary') : '') + (ok && all ? vBtn('إرسال الكشف للاعتماد', 'vPySend()', 'upload', '') : '') + '</div>' + (ok && !all ? '<div class="muted">امسح الفلتر علشان تبعت الكشف كامل.</div>' : '') + '</section></div>');
  };
})();
function vPySend() { var l = pyPeople().map(pyCalc).filter(function (x) { return x.has; }); if (!l.length) return toast('مفيش مرتبات متسجلة.', 3000); vDo(vSheetPut('emp', SH.month, l.map(function (x) { return { n: x.p.name, base: x.sal, plus: pyR(x.over + x.extra + x.bonus), minus: pyR(x.pre + x.abs + x.short + x.deduct + x.advance), net: x.net }; })), function (r) { toast('✔ الكشف اتبعت للاعتماد'); vgo('pays/' + r.id); }); }

// ================= تقارير الموارد البشرية =================
function vCount(l, f) { var o = {}; l.forEach(function (x) { [].concat(f(x)).forEach(function (k) { if (k) o[k] = (o[k] || 0) + 1; }); }); return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).map(function (k) { return [k, o[k]]; }); }
/** أعمدة أفقية بسيطة: [[الاسم، الرقم، المسار]]. */
function vBars(l, fmt) { var m = Math.max.apply(null, l.map(function (x) { return x[1]; }).concat(1)); return l.length ? '<div class="vbars">' + l.map(function (x) { return '<div' + (x[2] ? ' class="go" onclick="vgo(\'' + jsArgP(x[2]) + '\')"' : '') + '><span class="nt">' + esc(x[0]) + '</span><i><b style="width:' + Math.max(1, x[1] / m * 100) + '%"></b></i><em>' + (fmt ? fmt(x[1]) : x[1]) + '</em></div>'; }).join('') + '</div>' : vEmpty('مفيش بيانات.'); }
V.P.hrreports = function (tab) {
  if (!vCan('hrreports')) return vDeny(); var tabs = [['force', 'قوة العمل', 'users'], hrP('att') || hrP('work') ? ['att', 'الحضور', 'clock'] : null, hrP('leave') ? ['leaves', 'الإجازات', 'calendar'] : null, vR.hr() ? ['pay', 'المرتبات', 'finance'] : null, hrP('docs') ? ['renew', 'التجديد', 'folder'] : null].filter(Boolean); if (!tabs.some(function (t) { return t[0] === tab; })) tab = 'force'; V.title = 'تقارير الموارد البشرية'; V.crumb = [['الرئيسية', 'home'], VHOME_HR, ['التقارير']];
  var p = vPeople().filter(function (x) { return x.on && vR.hf(x.id); }), m = vMonth(), h = '', H, R;
  if (tab === 'force') {
    h = '<div class="vtwo">' + vSec('حسب الإدارة', vBars(vCount(p, function (x) { return x.k === 'wrk' ? 'عمالة المواقع' : x.deps.map(function (d) { return DEPT_AR[d.id]; }); }))) + vSec('حسب المشروع', vBars(vCount(p, function (x) { return x.projs.length ? x.projs.map(function (y) { return vProjName(y.id); }) : 'من غير مشروع'; }))) + '</div>' + vSec('حسب الوظيفة', vBars(vCount(p, function (x) { return x.job; })));
  } else if (tab === 'att') { h = vSec('حضور الموظفين', '<div class="muted">حضور الموظفين بالبصمة في شاشة «كشفات الحضور».</div>', vBtn('كشفات الحضور', 'go(\'hrday\')', 'external', 'ghost')); H = ['العامل', 'الحرفة', 'أيام', 'سهرات']; R = p.filter(function (x) { return x.k === 'wrk'; }).map(function (x) { var a = vAttOf(x, m); return { go: 'emp/' + x.id + '/work', s: a.days, c: ['<b class="nt">' + esc(x.n) + '</b>', '<span class="nt">' + esc(x.job) + '</span>', a.days, a.nights || '—'] }; }).sort(function (a, b) { return b.s - a.s; }); }
  else if (tab === 'leaves') { h = vSec('أرصدة الإجازات', '<div class="muted">الأرصدة والطلبات في شاشة الإجازات.</div>', vBtn('شاشة الإجازات', 'go(\'leaves\',\'hr\')', 'external', 'ghost')); }
  else if (tab === 'pay') { H = ['الكشف', 'الأفراد', 'الصافي', 'الحالة']; R = vRows('pays').map(function (r) { return { go: 'pays/' + r.id, c: [esc(V.T.pays.name(r)), r.count, vMoney(r.total), vB(r.status)] }; }); var ba = {}; vPeople().filter(function (x) { return x.k === 'wrk'; }).forEach(function (x) { vProjects(true).forEach(function (j) { var g = vWage(x, m, j.id).gross; if (g) ba[j.id] = (ba[j.id] || 0) + g; }); }); h = vSec('يوميات العمال حسب المشروع — ' + shMonthAr(m), vBars(Object.keys(ba).map(function (k) { return [vProjName(k), ba[k], 'wages/' + m + '/' + k]; }), vMoney)); }
  else { H = ['الاسم', 'الحالة', 'نهاية العقد', 'المستندات']; R = vDue(p).map(function (x) { return { go: 'emp/' + x.id + '/contract', c: ['<b class="nt">' + esc(x.n) + '</b>', vB(vCState(x)), vDate(x.x.end), vDocsOk(x) + ' / ' + VDOCS.length] }; }); }
  if (H) { V.x1 = function () { vCsv('تقرير ' + tab + ' ' + m, H, R.map(function (r) { return r.c; })); }; h += vSec(tab === 'att' ? 'حضور العمال — ' + shMonthAr(m) : tab === 'leaves' ? 'أرصدة الإجازات' : tab === 'pay' ? 'كشوف المرتبات' : 'التجديد والمستندات', vTable(H, R), vBtn('Excel', 'V.x1()', 'download', 'ghost')); }
  return vHero('تقارير الموارد البشرية', 'أرقام محسوبة من البيانات المتسجلة', hrView('hrrep') ? vBtn('تقارير الشركة والمواقع', 'go(\'hrrep\')', 'external', 'light') : '') + vTabs(tabs, tab, 'hrreports') + h;
};
