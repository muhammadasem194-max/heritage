/**
 * V36 — العقد والمستخلصات (الفلوس الداخلة للشركة): رئيس القطاع بيعملها، والمالية بتشوف بس، ومحدش تاني.
 */
Object.assign(VST, { 'اتقدّم': 'wait', 'اتحصّل': 'ok' });
V.T.ext = { one: 'مستخلص', many: 'المستخلصات', pre: 'EXT', ic: 'receipt', home: VHOME_FN, nameL: 'المستخلص', name: function (r) { return 'مستخلص رقم ' + r.no; }, about: 'الفلوس اللي الشركة بتاخدها من الجهة المالكة. بيعملها رئيس القطاع، والمالية بتشوفها للتحصيل.', page: function () { return vR.any('contract', 1); }, see: function (r) { return vR.tab(r.project, 'contract') > 0; },
  add: function () { return vR.head(); }, edit: function (r) { return vR.head() && r.status !== 'اتحصّل'; }, del: function (r) { return vR.head() && r.status === 'مسودة'; }, cols: ['project', 'date', 'amount', 'status', 'got'], filters: ['project', 'status'], first: function () { return 'مسودة'; }, total: function (r) { return r.amount; }, totalL: 'الإجمالي',
  fields: [{ k: 'project', l: 'المشروع', t: 'proj', req: true, lock: true }, { k: 'no', l: 'رقم المستخلص', t: 'num', req: true, pos: true, def: function (p) { return p.project ? vAll('ext').reduce(function (m, r) { return r.project === p.project ? Math.max(m, +r.no || 0) : m; }, 0) + 1 : ''; } }, { k: 'from', l: 'أعمال من يوم', t: 'date' }, { k: 'to', l: 'لحد يوم', t: 'date' }, { k: 'date', l: 'تاريخ المستخلص', t: 'date', req: true }, { k: 'amount', l: 'قيمة المستخلص', t: 'money', req: true, pos: true }, { k: 'note', l: 'ملاحظات', t: 'area' }, { k: 'got', l: 'تاريخ التحصيل', t: 'date', ro: true }, { k: 'status', l: 'الحالة', t: 'st', ro: true }],
  check: function (r, old) { return r.from && r.to && r.to < r.from ? 'تاريخ «لحد يوم» لازم يبقى بعد «من يوم».' : vAll('ext').some(function (x) { return x.project === r.project && +x.no === +r.no && (!old || x.id !== old.id); }) ? 'رقم المستخلص ده متسجل في نفس المشروع.' : ''; },
  steps: function (r) { var h = vR.head(); return [{ id: 'sub', l: 'اتقدّم للجهة المالكة', did: 'المستخلص اتقدّم', to: 'اتقدّم', ic: 'upload', self: false, can: h && r.status === 'مسودة' }, { id: 'got', l: 'اتحصّل', did: 'المستخلص اتحصّل', to: 'اتحصّل', ic: 'wallet', self: false, can: h && r.status === 'اتقدّم', act: function (x) { x.got = today(); } }, { id: 'back', l: 'رجوع خطوة', did: 'رجع خطوة', to: r.status === 'اتحصّل' ? 'اتقدّم' : 'مسودة', ic: 'x', bad: true, self: false, can: h && r.status !== 'مسودة', act: function (x) { x.got = ''; } }]; } };
function vTabContract(p) {
  var l = vAll('ext').filter(function (r) { return r.project === p.id; }), sum = function (f) { return vSum(l.filter(f), function (r) { return r.amount; }); }, sub = sum(function (r) { return r.status !== 'مسودة'; }), got = sum(function (r) { return r.status === 'اتحصّل'; }), v = +p.value || 0, f = vFin(p.id);
  return vKpi([['قيمة العقد', v ? vMoney(v) : 'لسه ما اتسجلتش', 'file'], ['مستخلصات اتقدّمت', vMoney(sub), 'receipt', '', '', v ? Math.round(sub / v * 100) + '% من العقد' : ''], ['اتحصّل', vMoney(got), 'wallet', '', '', sub - got > 0 ? 'لسه ' + vText(vMoney(sub - got)) : ''], ['الباقي من العقد', v ? vMoney(v - sub) : '—', 'layers']]) +
    vSec('العقد قصاد التكلفة', vKV([['رقم العقد', '<span class="nt">' + esc(p.contract || '') + '</span>'], ['الجهة المالكة', '<span class="nt">' + esc(p.client || '') + '</span>'], ['قيمة العقد', v ? vMoney(v) : ''], ['التكلفة المتوقعة', vMoney(f.forecast)], ['الفرق المتوقع', v ? vMoney(v - f.forecast) : '']]), vR.head() ? vBtn('تعديل قيمة العقد', 'vForm(\'pinfo\',\'' + (vGet('pinfo', p.id) ? p.id : '') + '\',{id:\'' + p.id + '\'})', 'edit', 'ghost') : '') +
    vCardHead('المستخلصات') + vListBox('ext', { project: p.id }, 'ext_p');
}

// ================= مقاولين الباطن =================
/*
 * كارت المقاول وبنوده: مدير المشروع بيضيفها (ورئيس القطاع). البنود بالأسعار بيشوفها اللي بيدير المشروع واللي بيشوف التكاليف.
 * المستخلصات: رئيس القطاع، والشخص اللي هو حدده للمشروع (v36_subx). محدش تاني بيشوفها، والسيرفر هو اللي بيمنع.
 * المدفوع من المستخلصات المعتمدة بينزل في تكاليف المشروع تحت «مقاولو باطن» (v36_subpaid).
 */
var VSBT = ['ترميم أحجار', 'ترميم أخشاب', 'ترميم معادن', 'زخارف وجص', 'مباني وتشطيبات', 'نجارة', 'حدادة', 'دهانات', 'كهرباء', 'سباكة', 'تكييف', 'سقالات', 'أعمال أخرى'];
function vSbSees(pid) { return vR.full(pid) || vR.cost(pid) || vR.subx(pid); }
function vSbPrice(pid) { return !VCOSTOFF && vR.runs(pid) || vR.cost(pid) || vR.subx(pid); }
function vSbiVal(i) { return vR2((+i.qty || 0) * (+i.price || 0)); }
function vSbiName(i) { var b = vBoqItem(i.project, i.boq); return (i.boq ? i.boq + ' — ' : '') + (b ? boqShort(b.title) : i.desc || ''); }
/** الكمية اللي اتصرفت في مستخلصات قبل كده للبند ده (غير المستخلص ده). */
function vSbiDone(id, not) { return vSum(vAll('sbx').filter(function (x) { return x.id !== not; }), function (x) { return vSum((x.lines || []).filter(function (l) { return l.item === id; }), function (l) { return l.qty; }); }); }
function vSbxGross(r) { return vR2(vSum(r.lines || [], function (l) { var i = vGet('sbi', l.item); return (+l.qty || 0) * (i ? +i.price || 0 : 0); })); }
function vSbxNet(r) { return vR2(vSbxGross(r) - (+r.ded || 0)); }
function vSbxFill(r) {
  if (r.sub && !r.no) r.no = vAll('sbx').reduce(function (m, x) { return x.sub === r.sub ? Math.max(m, +x.no || 0) : m; }, 0) + 1;
  r.lines = vAll('sbi').filter(function (i) { return i.project === r.project && i.sub === r.sub; }).map(function (i) { var o = (r.lines || []).filter(function (l) { return l.item === i.id; })[0]; return { item: i.id, qty: o ? o.qty : '' }; });
}

V.T.sbc = { one: 'مقاول باطن', many: 'مقاولين الباطن', pre: 'SUB', ic: 'users', home: VHOME_PR, nameL: 'المقاول', name: function (r) { return r.name; }, about: 'كارت تعريف لكل مقاول باطن في المشروع. بيضيفه مدير المشروع، وبعدها يحدد بنوده من المقايسة.', page: vPOk, see: function (r) { return vSbSees(r.project); },
  add: function (p) { return !!(p && p.project) && vR.runs(p.project); }, edit: function (r) { return vR.runs(r.project); }, del: function (r) { return vR.runs(r.project); }, cols: ['project', 'trade', 'phone'], filters: ['project', 'trade'], print: false,
  used: function (r) { return vAll('sbi').some(function (i) { return i.sub === r.id; }) || vAll('sbx').some(function (x) { return x.sub === r.id; }) ? 'المقاول ده عليه بنود أو مستخلصات. احذفها الأول.' : ''; },
  fields: [vPF(function (id) { return vR.runs(id); }), { k: 'name', l: 'اسم المقاول أو الشركة', t: 'text', req: true }, { k: 'trade', l: 'التخصص', t: 'sel', req: true, opt: VSBT }, { k: 'phone', l: 'التليفون', t: 'text' }, { k: 'person', l: 'المسؤول عنده', t: 'text' }, { k: 'note', l: 'ملاحظات', t: 'area' }],
  check: function (r, old) { return vAll('sbc').some(function (x) { return x.project === r.project && x.name === r.name && (!old || x.id !== old.id); }) ? 'المقاول ده متسجل في نفس المشروع.' : ''; },
  extra: function (r) {
    var it = vAll('sbi').filter(function (i) { return i.sub === r.id; }), pr = vSbPrice(r.project);
    if (VCOSTOFF) return '';
    return vSec('بنود المقاول', vTable(['البند', 'الوحدة', 'الكمية'].concat(pr ? ['السعر', 'القيمة'] : []), it.map(function (i) { return { go: 'sbi/' + i.id, c: ['<b class="nt">' + esc(vSbiName(i)) + '</b>', '<span class="nt">' + esc(i.unit || '') + '</span>', vN(i.qty)].concat(pr ? [vMoney(+i.price || 0), vMoney(vSbiVal(i))] : []) }; }), pr && it.length ? ['<b>الإجمالي</b>', '', '', '', '<b>' + vMoney(vSum(it, vSbiVal)) + '</b>'] : null),
      vR.runs(r.project) ? vBtn('اختيار بنود من المقايسة', 'vSbPick(\'' + jsArgP(r.id) + '\')', 'plus', 'secondary') : '');
  } };

V.T.sbi = { one: 'بند مقاول باطن', many: 'بنود مقاولين الباطن', pre: 'SBI', ic: 'layers', home: VHOME_PR, nameL: 'البند', name: function (r) { return vSbiName(r); }, page: vPOk, see: function (r) { return vSbPrice(r.project); },
  add: function (p) { return !!(p && p.project) && vR.runs(p.project); }, edit: function (r) { return vR.runs(r.project); }, del: function (r) { return vR.runs(r.project); }, cols: ['sub', 'qty', 'price'], filters: ['project', 'sub'], print: false,
  used: function (r) { return vSbiDone(r.id) ? 'البند ده عليه مستخلصات، فما ينفعش يتحذف.' : ''; },
  fields: [vPF(function (id) { return vR.runs(id); }), { k: 'sub', l: 'المقاول', t: 'ref', to: 'sbc', req: true, only: function (x, r) { return x.project === r.project; } },
    { k: 'boq', l: 'بند المقايسة', t: 'boq', re: true, on: function (o) { var b = vBoqItem(o.project, o.boq); if (b) { o.unit = b.unit || ''; if (!o.qty) o.qty = +b.qty || ''; } } },
    { k: 'desc', l: 'البيان (لو مش من المقايسة)', t: 'text', show: function (r) { return !r.boq; } }, { k: 'unit', l: 'الوحدة', t: 'text', req: true },
    { k: 'qty', l: 'الكمية المتفق عليها', t: 'num', req: true, pos: true, hint: function (r) { var b = vBoqItem(r.project, r.boq); return b ? 'كمية المقايسة: ' + vText(vN(b.qty)) + ' ' + esc(b.unit || '') : ''; } },
    { k: 'price', l: 'سعر الوحدة للمقاول', t: 'money', req: true, pos: true }, { k: 'val', l: 'القيمة', t: 'money', calc: vSbiVal }, { k: 'note', l: 'ملاحظات', t: 'area' }],
  check: function (r, old) { var s = vGet('sbc', r.sub); if (!s || s.project !== r.project) return 'اختار مقاول من نفس المشروع.'; if (!r.boq && !r.desc) return 'اختار بند من المقايسة أو اكتب البيان.'; return r.boq && vAll('sbi').some(function (x) { return x.sub === r.sub && x.boq === r.boq && (!old || x.id !== old.id); }) ? 'البند ده متعيّن للمقاول ده خلاص.' : old && +r.qty < vSbiDone(old.id) ? 'الكمية أقل من اللي اتصرف في المستخلصات (' + vSbiDone(old.id) + ').' : ''; } };

V.T.sbx = { one: 'مستخلص مقاول باطن', many: 'مستخلصات مقاولين الباطن', pre: 'CRT', ic: 'receipt', home: VHOME_PR, nameL: 'المستخلص', name: function (r) { var s = vGet('sbc', r.sub); return 'مستخلص ' + (r.no || '') + ' — ' + (s ? s.name : ''); }, about: 'بيعملها رئيس القطاع أو الشخص اللي حدده للمشروع، ومحدش تاني بيشوفها.', page: function () { return vR.head() || Object.keys(vDb().sbxm || {}).some(function (p) { return vR.subx(p); }); }, see: function (r) { return vR.subx(r.project); },
  add: function (p) { return !!(p && p.project) && vR.subx(p.project); }, edit: function (r) { return vR.head() || r.status === 'مسودة' && vR.subx(r.project); }, del: function (r) { return r.status === 'مسودة' && vR.subx(r.project); }, cols: ['project', 'date', 'net', 'cash', 'status'], filters: ['project', 'sub', 'status'], first: function () { return 'مسودة'; }, total: vSbxNet, totalL: 'الصافي',
  fields: [vPF(function (id) { return vR.subx(id); }), { k: 'sub', l: 'المقاول', t: 'ref', to: 'sbc', req: true, re: true, lock: true, only: function (x, r) { return x.project === r.project; }, on: function (o) { vSbxFill(o); } },
    { k: 'no', l: 'رقم المستخلص', t: 'num', req: true, pos: true, def: function (p) { return p.sub ? vAll('sbx').reduce(function (m, x) { return x.sub === p.sub ? Math.max(m, +x.no || 0) : m; }, 0) + 1 : ''; } },
    { k: 'from', l: 'أعمال من يوم', t: 'date' }, { k: 'to', l: 'لحد يوم', t: 'date' }, { k: 'date', l: 'تاريخ المستخلص', t: 'date', req: true },
    { k: 'lines', l: 'الكميات المنفذة في المستخلص ده', t: 'lines', req: true, fixed: true, none: 'اختار المقاول الأول، وبنوده هتظهر هنا.', hint: 'اكتب الكمية المنفذة في الفترة دي بس، مش الإجمالي.', sum: vSbxGross,
      sub: [{ k: 'item', l: 'البند', t: 'ref', to: 'sbi', ro: true, wide: true }, { k: 'left', l: 'المتبقي', t: 'num', ro: true, html: function (l) { var i = vGet('sbi', l.item); return i ? vN(vR2(i.qty - vSbiDone(i.id, l._r && l._r.id))) + ' <small class="nt">' + esc(i.unit || '') + '</small>' : '—'; } }, { k: 'qty', l: 'الكمية', t: 'num' }, { k: 'value', l: 'القيمة', t: 'money', ro: true, html: function (l) { var i = vGet('sbi', l.item); return vMoney(vR2((+l.qty || 0) * (i ? +i.price || 0 : 0))); } }] },
    { k: 'gross', l: 'إجمالي الأعمال', t: 'money', calc: vSbxGross }, { k: 'ded', l: 'الاستقطاعات', t: 'money', hint: 'تأمين أو خصومات أو دفعة مقدمة. بتتكتب باليد.' }, { k: 'dedNote', l: 'سبب الاستقطاعات', t: 'text' },
    { k: 'net', l: 'الصافي المستحق', t: 'money', calc: vSbxNet }, { k: 'cash', l: 'المدفوع للمقاول', t: 'money', hint: 'بينزل في تكاليف المشروع بعد اعتماد المستخلص.' }, { k: 'left', l: 'المتبقي للمقاول', t: 'money', calc: function (r) { return vR2(vSbxNet(r) - (+r.cash || 0)); } }, { k: 'note', l: 'ملاحظات', t: 'area' }, { k: 'status', l: 'الحالة', t: 'st', ro: true }],
  check: function (r, old) {
    if (!(r.lines || []).some(function (l) { return +l.qty > 0; })) return 'اكتب كمية لبند واحد على الأقل.';
    var bad = (r.lines || []).filter(function (l) { var i = vGet('sbi', l.item); return i && +l.qty > i.qty - vSbiDone(i.id, old && old.id) + 1e-6; })[0];
    if (bad) return 'الكمية في «' + vSbiName(vGet('sbi', bad.item)) + '» أكبر من المتبقي.';
    if (vSbxNet(r) < 0) return 'الاستقطاعات أكبر من إجمالي الأعمال.';
    if (+r.cash > vSbxNet(r) + 1e-6) return 'المدفوع أكبر من الصافي المستحق.';
    if (r.from && r.to && r.to < r.from) return 'تاريخ «لحد يوم» لازم يبقى بعد «من يوم».';
    return vAll('sbx').some(function (x) { return x.sub === r.sub && +x.no === +r.no && (!old || x.id !== old.id); }) ? 'رقم المستخلص ده متسجل للمقاول ده.' : '';
  },
  save: function (r, old) { r.lines = (r.lines || []).filter(function (l) { return +l.qty > 0; }).map(function (l) { return { item: l.item, qty: +l.qty }; }); return vRpc('v36_save', { p_kind: 'sbx', p_rec: r, p_ver: old ? old._v : null }); },
  steps: function (r) { var h = vR.head(); return [{ id: 'ok', l: 'اعتماد المستخلص', did: 'المستخلص اتعتمد', to: 'معتمد', ic: 'check', self: false, can: h && r.status === 'مسودة' }, { id: 'back', l: 'رجوع مسودة', did: 'المستخلص رجع مسودة', to: 'مسودة', ic: 'x', bad: true, self: false, can: h && r.status === 'معتمد' }]; } };

function vTabSubs(p) {
  var pid = p.id, cs = vAll('sbc').filter(function (x) { return x.project === pid; }), it = vSbPrice(pid) ? vAll('sbi').filter(function (x) { return x.project === pid; }) : [], xs = vR.subx(pid) ? vAll('sbx').filter(function (x) { return x.project === pid; }) : [], ok = xs.filter(function (x) { return x.status === 'معتمد'; }), who = (vDb().sbxm || {})[pid];
  return vKpi([['المقاولين', cs.length, 'users'], vSbPrice(pid) ? ['قيمة التعاقدات', vMoney(vSum(it, vSbiVal)), 'file', '', '', it.length + ' بند'] : null, vR.subx(pid) ? ['مستخلصات معتمدة', vMoney(vSum(ok, vSbxNet)), 'receipt', '', '', ok.length + ' مستخلص'] : null, vR.subx(pid) || vR.cost(pid) ? ['المدفوع', vMoney(vR.subx(pid) ? vSum(ok, function (x) { return x.cash; }) : vSubPaid(pid)), 'wallet'] : null]) +
    (vR.head() && !VCOSTOFF ? vSec('المسؤول عن المستخلصات', '<div class="muted">' + (who ? 'بيعمل مستخلصات مقاولين الباطن في المشروع ده: <b class="nt">' + esc(vPName(who)) + '</b>. محدش غيره وغير رئيس القطاع بيشوفها.' : 'لسه محدش متحدد. رئيس القطاع بس اللي بيعمل المستخلصات.') + '</div>', vBtn(who ? 'تغيير' : 'تحديد شخص', 'vSbxWho(\'' + pid + '\')', 'user', 'ghost')) : '') +
    vCardHead('كروت المقاولين') + vListBox('sbc', { project: pid }, 'sbc_p') +
    (vSbPrice(pid) ? vCardHead('بنود المقاولين') + vListBox('sbi', { project: pid }, 'sbi_p') : '') +
    (vR.subx(pid) ? vCardHead('المستخلصات') + vListBox('sbx', { project: pid }, 'sbx_p') : '');
}
/** رئيس القطاع بيحدد مين يعمل المستخلصات في المشروع. */
function vSbxWho(pid) {
  var cur = (vDb().sbxm || {})[pid] || '', l = vPeople().filter(function (p) { return p.on && p.k === 'emp'; }).sort(function (a, b) { return a.n.localeCompare(b.n, 'ar'); });
  vModal('المسؤول عن مستخلصات مقاولين الباطن', '<p class="muted">الشخص ده بس (ومعاه رئيس القطاع) هو اللي بيعمل المستخلصات ويشوفها في المشروع ده.</p><select id="v_sbx"><option value="">— رئيس القطاع بس —</option>' + l.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === cur ? ' selected' : '') + '>' + esc(p.n + (p.job ? ' — ' + p.job : '')) + '</option>'; }).join('') + '</select><div id="v_err"></div>',
    '<button class="btn" onclick="vSbxWhoOk(\'' + pid + '\')">' + ic('check') + '<span>حفظ</span></button>');
}
function vSbxWhoOk(pid) { var u = $('v_sbx').value || null; vClose(); vDo(vRpc('v36_set_sbx', { p_project: pid, p_user: u }), function () { vLoad(1).then(function () { toast('✔ اتحفظ'); vRR(); }); }); }
/** اختيار بنود للمقاول من قايمة المقايسة مرة واحدة. */
function vSbPick(sid) {
  var s = vGet('sbc', sid), have = vAll('sbi').filter(function (i) { return i.sub === sid; }).map(function (i) { return i.boq; }), l = vBoq(s.project).filter(function (b) { return have.indexOf(b.no) < 0; });
  if (!l.length) return toast(vBoq(s.project).length ? 'كل بنود المقايسة متعيّنة للمقاول ده.' : 'المقايسة لسه ما اترفعتش.', 3500);
  V.sbp = { sid: sid, q: '' };
  vModal('بنود ' + esc(s.name), '<p class="muted">علّم على البنود، وبعدها اكتب الكمية والسعر لكل بند من صفحته.</p><input type="search" placeholder="🔍 بحث في البنود" oninput="V.sbp.q=this.value;vSbPickDraw()"><div id="v_sbp" class="vsbp"></div><div id="v_err"></div>', '<button class="btn" onclick="vSbPickOk()">' + ic('check') + '<span>إضافة البنود المختارة</span></button>');
  vSbPickDraw();
}
function vSbPickDraw() {
  var s = vGet('sbc', V.sbp.sid), have = vAll('sbi').filter(function (i) { return i.sub === s.id; }).map(function (i) { return i.boq; }), q = vNorm(V.sbp.q || ''), sel = V.sbp.sel = V.sbp.sel || {};
  $('v_sbp').innerHTML = vBoq(s.project).filter(function (b) { return have.indexOf(b.no) < 0 && (!q || vNorm(b.no + ' ' + b.title).indexOf(q) >= 0); }).slice(0, 200).map(function (b) { return '<label class="vchk"><input type="checkbox"' + (sel[b.no] ? ' checked' : '') + ' onchange="V.sbp.sel[\'' + jsArgP(b.no) + '\']=this.checked"><span class="code">' + esc(b.no) + '</span> <span class="nt">' + esc(boqShort(b.title)) + '</span> <small class="muted">' + vText(vN(b.qty)) + ' ' + esc(b.unit || '') + '</small></label>'; }).join('') || '<div class="muted">مفيش بنود.</div>';
}
function vSbPickOk() {
  var s = vGet('sbc', V.sbp.sid), nos = Object.keys(V.sbp.sel || {}).filter(function (k) { return V.sbp.sel[k]; });
  if (!nos.length) { $('v_err').innerHTML = '<div class="alert err">علّم على بند واحد على الأقل.</div>'; return; }
  vClose(); busy('بحفظ…');
  nos.reduce(function (p, no) { var b = vBoqItem(s.project, no); return p.then(function () { return vRpc('v36_save', { p_kind: 'sbi', p_rec: { project: s.project, sub: s.id, boq: no, unit: b.unit || '', qty: +b.qty || 0, price: 0 } }); }); }, Promise.resolve())
    .then(function () { return vLoad(1); }).then(function () { done(); toast('✔ اتضاف ' + nos.length + ' بند. اكتب سعر كل بند.', 4000); vRR(); }, function (e) { done(); toast(e.message, 5000); vLoad(1).then(vRR); });
}
/** صفحة بند المقايسة: مقاولين الباطن المتعيّنين عليه، وزرار تعيين مقاول. */
(function () {
  var base = V.P.boq;
  V.P.boq = function (pid, no) {
    var h = base(pid, no), n = decodeURIComponent(no || ''), b = vBoqItem(pid, n);
    if (!b || !vSbPrice(pid)) return h;
    var l = vAll('sbi').filter(function (i) { return i.project === pid && i.boq === n; });
    return h + vSec('مقاولين الباطن على البند ده', vTable(['المقاول', 'الكمية', 'السعر', 'القيمة'], l.map(function (i) { var s = vGet('sbc', i.sub); return { go: 'sbi/' + i.id, c: ['<b class="nt">' + esc(s ? s.name : '') + '</b>', vN(i.qty) + ' <small class="nt">' + esc(i.unit || '') + '</small>', vMoney(+i.price || 0), vMoney(vSbiVal(i))] }; })),
      vR.runs(pid) && vAll('sbc').some(function (s) { return s.project === pid; }) ? vBtn('تعيين مقاول للبند', 'vForm(\'sbi\',\'\',{project:\'' + pid + '\',boq:\'' + jsArgP(n) + '\',unit:\'' + jsArgP(b.unit || '') + '\',qty:\'' + (+b.qty || '') + '\'})', 'plus', 'secondary') : '');
  };
})();
// ================= مهندس المتابعة، والمواقع اللي مش مشروعات =================
/** مهندس المتابعة من الإدارة الهندسية في المشروع (v36_set_efu). */
function vEfu(pid) { return (vDb().efum || {})[pid] || ''; }
function vEngPeople() { return vPeople().filter(function (p) { return p.on && p.k === 'emp' && p.deps.some(function (d) { return d.id === 'engineering' || d.id === 'eng_heritage' || d.id === 'eng_arch'; }); }).sort(function (a, b) { return a.n.localeCompare(b.n, 'ar'); }); }
function vEfuSet(pid) {
  var cur = vEfu(pid), l = vEngPeople();
  if (!l.length) return toast('مفيش موظفين في الإدارة الهندسية لسه.', 3500);
  vModal('مهندس المتابعة من الإدارة الهندسية', '<p class="muted">بيتابع المشروع من الإدارة الهندسية، وبيوصله إشعار بالتعيين.</p><select id="v_efu"><option value="">— من غير —</option>' + l.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === cur ? ' selected' : '') + '>' + esc(p.n + (p.job ? ' — ' + p.job : '')) + '</option>'; }).join('') + '</select><div id="v_err"></div>',
    '<button class="btn" onclick="vEfuOk(\'' + pid + '\')">' + ic('check') + '<span>حفظ</span></button>');
}
function vEfuOk(pid) { var u = $('v_efu').value || null; vClose(); vDo(vRpc('v36_set_efu', { p_project: pid, p_user: u }), function () { vLoad(1).then(function () { toast('✔ اتحفظ'); vRR(); }); }); }
/** المسؤولين عن التوثيق قبل الأعمال في المشروع (v36_set_bwr): رئيس الإدارة الهندسية بيختارهم من قسم التراث أو المكتب الفني بالموقع. */
function vBwr(pid) { return (vDb().bwrm || {})[pid] || []; }
function vBwrSet() { return isSuper() || vR.adm('engineering'); }
function vBwrPeople(pid) {
  return vPeople().filter(function (p) {
    return p.on && p.k === 'emp' && (p.deps.some(function (d) { return d.id === 'eng_heritage'; }) || p.deps.some(function (d) { return d.id === 'techoffice'; }) && p.projs.some(function (x) { return x.id === pid; }));
  }).sort(function (a, b) { return a.n.localeCompare(b.n, 'ar'); });
}
function vBwrEdit(pid) {
  var cur = vBwr(pid), l = vBwrPeople(pid);
  if (!l.length) return toast('مفيش حد في قسم التراث أو المكتب الفني المتعيّن على المشروع ده.', 4000);
  vModal('المسؤولين عن التوثيق قبل الأعمال', '<p class="muted">هما بس اللي يسجّلوا في التوثيق قبل الأعمال للمشروع ده (مع رئيس الإدارة الهندسية). باقي الإدارة الهندسية بيشوفوا بس. اللي يتضاف بيوصله إشعار.</p>' +
    l.map(function (p) { var tof = !p.deps.some(function (d) { return d.id === 'eng_heritage'; }); return '<label class="row" style="gap:8px;margin:6px 0"><input type="checkbox" class="v_bwr" value="' + esc(p.id) + '"' + (cur.indexOf(p.id) >= 0 ? ' checked' : '') + '><span class="grow nt">' + esc(p.n) + '<small class="muted"> — ' + esc(p.job || (tof ? 'المكتب الفني' : 'قسم التراث')) + '</small></span></label>'; }).join('') + '<div id="v_err"></div>',
    '<button class="btn" onclick="vBwrOk(\'' + pid + '\')">' + ic('check') + '<span>حفظ</span></button>');
}
function vBwrOk(pid) {
  var ids = [].slice.call(document.querySelectorAll('.v_bwr')).filter(function (x) { return x.checked; }).map(function (x) { return x.value; });
  vClose(); vDo(vRpc('v36_set_bwr', { p_project: pid, p_users: ids }), function () { vLoad(1).then(function () { toast('✔ اتحفظ'); vRR(); }); });
}
/** الموقع ده مش مشروع (زي الفرع الرئيسي): بيتشال من المشروعات ويفضل موقع حضور. */
function vNpSet(pid, on) {
  var p = vProj(pid) || { name: vProjName(pid) };
  askBox({ icon: 'heritage', title: on ? 'ده مش مشروع؟' : 'ترجّعه مشروع؟', text: on ? '«' + p.name + '» هيتشال من قايمة المشروعات والتكاليف، ويفضل موقع حضور وانصراف زي ما هو.' : '«' + p.name + '» هيرجع يظهر في قايمة المشروعات.', ok: on ? 'شيله من المشروعات' : 'رجّعه', cancel: 'إلغاء' }).then(function (y) {
    if (!y) return;
    vDo(vRpc('v36_set_np', { p_project: pid, p_on: !!on }), function () { vLoad(1).then(function () { toast('✔ اتحفظ'); if (on) vgo('projects'); else vRR(); }); });
  });
}
(function () {
  var over = vTabOver;
  vTabOver = function (p) {
    var h = over(p); if (!vR.full(p.id)) return h;
    var u = vEfu(p.id), can = vR.efuSet(), bw = vBwr(p.id);
    return vSec('المتابعة من الإدارة الهندسية', (u ? '<div>مهندس المتابعة: <b class="nt">' + esc(vPName(u)) + '</b></div>' : '<div class="alert warn">' + ic('warn') + ' المشروع ده لسه مالوش مهندس متابعة من الإدارة الهندسية.</div>') +
      '<div style="margin-top:6px">مسؤولين التوثيق قبل الأعمال: ' + (bw.length ? '<b class="nt">' + bw.map(function (x) { return esc(vPName(x)); }).join('، ') + '</b>' : '<span class="muted">لسه محدش (رئيس الإدارة الهندسية بس)</span>') + '</div>',
      (can ? vBtn(u ? 'تغيير' : 'تعيين مهندس متابعة', 'vEfuSet(\'' + p.id + '\')', 'user', u ? 'ghost' : '') : '') + (vBwrSet() ? vBtn('مسؤولين قبل الأعمال', 'vBwrEdit(\'' + p.id + '\')', 'camera', 'ghost') : '') + (vR.head() ? vBtn('ده مش مشروع', 'vNpSet(\'' + p.id + '\',1)', 'x', 'ghost') : '')) + h;
  };
  var list = V.P.projects;
  V.P.projects = function (st) {
    var h = list(st); if (!canDept('projects') && !vR.fin() && !vR.proc()) return h;
    var no = vR.efuSet() ? vProjects().filter(function (p) { return !vEfu(p.id); }) : [], np = vR.head() ? (vDb().npl || []) : [];
    return h + vEfuMissingHtml() +
      (np.length ? vSec('مواقع مش مشروعات', np.map(function (id) { return '<div class="vpr"><span class="grow"><b class="nt">' + esc(vProjName(id)) + '</b><small class="muted">موقع حضور بس</small></span>' + vBtn('رجّعه مشروع', 'vNpSet(\'' + id + '\',0)', 'refresh', 'ghost') + '</div>'; }).join('')) : '');
  };
})();
/** تنبيه في الرئيسية لرئيس الإدارة الهندسية ورئيس القطاع: مشروعات لسه مالهاش مهندس متابعة. */
function vEfuMissingHtml() {
  if (!vR.efuSet()) return '';
  var l = vProjects(true).filter(function (p) { return !vEfu(p.id) && p.status !== 'مكتمل'; });
  return l.length ? vSec('مشروعات من غير مهندس متابعة من الإدارة الهندسية', '<div class="muted">كل مشروع لازم يبقى فيه حد من الإدارة الهندسية بيتابعه.</div>' + l.map(function (p) { return '<div class="vpr"><span class="grow"><b class="nt">' + esc(p.short || p.name) + '</b></span>' + vBtn('تعيين', 'vEfuSet(\'' + p.id + '\')', 'user', 'ghost') + '</div>'; }).join('')) : '';
}

// ================= إجازات السبت للإدارة الهندسية =================
/** الخطة على السيرفر (v36_sat_*). كل موظف ليه سبتين في الشهر: مجموعة أ الأول والتالت، ومجموعة ب التاني والرابع. */
var VSAT = { m: '', d: null, err: '', edit: null, em: '', dirty: 0, home: '', hs: undefined };
function vSatSee() { return canDept('docs') || vR.hr(); }
function vSatBoss() { return !!PROF && adminDepts().indexOf('engineering') >= 0 || isSuper(); }
function vMonthAdd(m, n) { var d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); }
function vSatMonthAr(m) { return new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1)).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric', timeZone: 'UTC' }); }
function vSatDays(m) { var n = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate(), o = []; for (var i = 1; i <= n; i++) { var d = m + '-' + (i < 10 ? '0' : '') + i; o.push({ d: d, dow: new Date(d + 'T00:00:00Z').getUTCDay() }); } return o; }
function vSatSats(m) { return vSatDays(m).filter(function (x) { return x.dow === 6; }).map(function (x) { return x.d; }); }
function vSatFmt(d) { return ATT_DOW[attDow(d)] + ' ' + (+d.slice(8)) + '/' + (+d.slice(5, 7)); }
function vSatLoad(m) {
  VSAT.m = m; VSAT.d = null; VSAT.err = '';
  return vRpc('v36_sat_get', { p_month: m }).then(function (d) { if (VSAT.m === m) { VSAT.d = d; vRR(); } }, function (e) { if (VSAT.m === m) { VSAT.err = e.message; vRR(); } });
}
/** توزيع تلقائي: مجموعتين متساويتين، واللي على نفس المشروع أو نفس القسم يتفرّقوا قدر الإمكان. */
function vSatAuto(team, m) {
  var s = vSatSats(m), A = [], B = [], days = {};
  function shared(p, g) { return g.reduce(function (n, q) { return n + p.projects.filter(function (x) { return q.projects.indexOf(x) >= 0; }).length; }, 0); }
  function same(p, g) { return g.filter(function (q) { return q.dept === p.dept; }).length; }
  team.slice().sort(function (a, b) { return b.projects.length - a.projects.length || a.name.localeCompare(b.name, 'ar'); }).forEach(function (p) {
    var sa = shared(p, A) * 100 + same(p, A) * 10 + A.length, sb = shared(p, B) * 100 + same(p, B) * 10 + B.length;
    (Math.abs(A.length - B.length) >= 2 ? (A.length < B.length ? A : B) : sa <= sb ? A : B).push(p);
  });
  A.forEach(function (p) { days[p.id] = [s[0], s[2]]; }); B.forEach(function (p) { days[p.id] = [s[1], s[3]]; });
  return days;
}
/** اتنين على نفس المشروع إجازة في نفس اليوم. */
function vSatClash(team, days) {
  var out = [];
  for (var i = 0; i < team.length; i++) for (var j = i + 1; j < team.length; j++) {
    var a = team[i], b = team[j], pr = a.projects.filter(function (x) { return b.projects.indexOf(x) >= 0; });
    if (!pr.length) continue;
    (days[a.id] || []).forEach(function (d) { if ((days[b.id] || []).indexOf(d) >= 0) out.push({ d: d, a: a.name, b: b.name, p: pr.map(vProjName).join('، ') }); });
  }
  return out;
}
function vSatGroup(m, l) { var s = vSatSats(m), k = (l || []).slice().sort().join(); return k === [s[0], s[2]].join() ? 'أ' : k === [s[1], s[3]].join() ? 'ب' : 'خاص'; }
function vSatChips(l) { return (l || []).length ? l.slice().sort().map(function (d) { return '<span class="chip' + (attDow(d) === 6 ? '' : ' warn') + '">' + vSatFmt(d) + '</span>'; }).join(' ') : '<span class="muted">مفيش أيام</span>'; }
function vSatDept(d) { return d === 'eng_heritage' ? 'التراث' : d === 'eng_arch' ? 'المعماري' : 'الإدارة'; }
V.P.sat = function (m) {
  V.title = 'إجازات السبت';
  if (!vSatSee()) return vDeny();
  var today = ymd(new Date()), cur = today.slice(0, 7);
  m = /^\d{4}-\d{2}$/.test(m || '') ? m : +today.slice(8) >= 20 ? vMonthAdd(cur, 1) : cur;
  var head = vHero('إجازات السبت — الإدارة الهندسية', 'الجمعة إجازة للكل، وكل موظف ليه سبتين في الشهر. اللي على نفس المشروع ما ينزلوش مع بعض قدر الإمكان.',
    vBtn('الشهر اللي قبله', 'vgo(\'sat/' + vMonthAdd(m, -1) + '\',1)', 'right', 'ghost') + vBtn('الشهر اللي بعده', 'vgo(\'sat/' + vMonthAdd(m, 1) + '\',1)', 'left', 'ghost'));
  if (VSAT.m !== m) { vSatLoad(m); return head + vSec(vSatMonthAr(m), '<div class="muted">بحمّل الخطة…</div>'); }
  if (VSAT.err) return head + '<div class="alert err">' + esc(VSAT.err) + '</div>';
  if (!VSAT.d) return head + vSec(vSatMonthAr(m), '<div class="muted">بحمّل الخطة…</div>');
  var d = VSAT.d, team = d.team || [], boss = !!d.boss, h = head, me = vMe(), ok = d.status === 'معتمد';
  var st = ok ? '<span class="chip stage-after">معتمدة' + (d.at ? ' · ' + vDate(d.at) : '') + '</span>' : d.status ? '<span class="chip warn">مسودة</span>' : '<span class="chip warn">لسه ما اتعملتش</span>';
  if (boss) {
    if (VSAT.em !== m) { VSAT.em = m; VSAT.dirty = 0; VSAT.edit = d.status ? JSON.parse(JSON.stringify(d.days)) : vSatAuto(team, m); }
    var ed = VSAT.edit, cl = vSatClash(team, ed), none = team.filter(function (t) { return !(ed[t.id] || []).length; });
    h += vSec('خطة ' + vSatMonthAr(m), '<div class="row" style="gap:6px;flex-wrap:wrap">' + st + (VSAT.dirty || !d.status ? '<span class="chip">' + (d.status ? 'فيه تعديل لسه ما اتحفظش' : 'توزيع مقترح، لسه ما اتحفظش') + '</span>' : '') + '</div>' +
      (team.length ? vTable(['الموظف', 'القسم', 'المجموعة', 'أيام الإجازة', ''], team.map(function (t) {
        var g = vSatGroup(m, ed[t.id]);
        return { c: ['<b class="nt">' + esc(t.name) + '</b>' + (t.projects.length ? '<small class="muted"> · ' + t.projects.length + ' مشروع</small>' : ''), vSatDept(t.dept), g, vSatChips(ed[t.id]),
          '<span class="row" style="gap:4px">' + vBtn('أ', 'vSatSet(\'' + t.id + '\',\'a\')', '', g === 'أ' ? '' : 'ghost') + vBtn('ب', 'vSatSet(\'' + t.id + '\',\'b\')', '', g === 'ب' ? '' : 'ghost') + vBtn('أيام تانية', 'vSatPick(\'' + t.id + '\')', 'edit', 'ghost') + '</span>'] };
      })) : '<div class="muted">مفيش موظفين في الإدارة الهندسية مطلوب منهم بصمة.</div>') +
      (cl.length ? '<div class="alert warn" style="margin-top:8px">' + ic('warn') + ' اتنين على نفس المشروع إجازة في نفس اليوم:<br>' + cl.map(function (c) { return vSatFmt(c.d) + ': <span class="nt">' + esc(c.a) + '</span> و<span class="nt">' + esc(c.b) + '</span> (<span class="nt">' + esc(c.p) + '</span>)'; }).join('<br>') + '</div>' : team.length ? '<div class="muted" style="margin-top:8px">' + ic('check') + ' مفيش اتنين على نفس المشروع إجازة في نفس اليوم.</div>' : '') +
      (none.length ? '<div class="alert warn" style="margin-top:8px">من غير أيام إجازة: <span class="nt">' + none.map(function (t) { return esc(t.name); }).join('، ') + '</span></div>' : ''),
      '<span class="row" style="gap:6px;flex-wrap:wrap">' + vBtn('توزيع تلقائي من جديد', 'vSatReAuto()', 'refresh', 'ghost') + (ok ? '' : vBtn('حفظ مسودة', 'vSatSave(false)', 'check', 'secondary')) +
        vBtn(ok ? 'اعتماد التعديل' : 'اعتماد وإرسال الإشعارات', 'vSatSave(true)', 'check', '') + '</span>');
    var pend = (d.reqs || []).filter(function (r) { return r.status === 'مستني'; });
    h += vSec('طلبات تغيير يوم الإجازة' + (pend.length ? ' (' + pend.length + ')' : ''), (d.reqs || []).length ? (d.reqs || []).map(function (r) {
      var t = team.filter(function (x) { return x.id === r.user; })[0];
      return '<div class="vpr"><span class="grow"><b class="nt">' + esc(t ? t.name : vPName(r.user)) + '</b><small class="muted">' + vSatFmt(r.from) + ' ← ' + vSatFmt(r.to) + (r.note ? ' · <span class="nt">' + esc(r.note) + '</span>' : '') + (r.reply ? ' · الرد: <span class="nt">' + esc(r.reply) + '</span>' : '') + '</small></span>' +
        (r.status === 'مستني' ? vBtn('موافقة', 'vSatDecide(' + r.id + ',\'ok\')', 'check', '') + vBtn('رفض', 'vSatDecide(' + r.id + ',\'no\')', 'x', 'ghost') : '<span class="chip">' + esc(r.status) + '</span>') + '</div>';
    }).join('') : '<div class="muted">مفيش طلبات.</div>');
    return h;
  }
  var mine = team.filter(function (t) { return t.id === me; })[0];
  if (!ok) h += vSec(vSatMonthAr(m), '<div class="muted">' + ic('clock') + ' خطة الشهر ده لسه ما اتعتمدتش من رئيس الإدارة الهندسية. أول ما تتعتمد هيوصلك إشعار بأيامك.</div>');
  if (ok && mine) {
    var my = (d.days[me] || []).slice().sort(), fut = my.filter(function (x) { return x >= today; });
    h += vSec('أيام إجازتي — ' + vSatMonthAr(m), vSatChips(my) +
      (fut.length ? '<h4 style="margin:14px 0 6px">طلب تغيير يوم</h4><div class="row" style="gap:8px;flex-wrap:wrap"><label class="grow">بدل يوم<select id="vs_from">' + fut.map(function (x) { return '<option value="' + x + '">' + vSatFmt(x) + '</option>'; }).join('') + '</select></label>' +
        '<label class="grow">ياخد يوم<input id="vs_to" type="date" min="' + (today > m + '-01' ? today : m + '-01') + '" max="' + vSatDays(m).slice(-1)[0].d + '"></label></div><label>السبب (اختياري)<input id="vs_note" maxlength="300"></label>' +
        '<div class="muted">ممكن تختار أي يوم شغل في نفس الشهر، مش لازم سبت. الطلب بيروح لرئيس الإدارة الهندسية.</div>' + vBtn('ابعت الطلب', 'vSatReq()', 'check', '') : ''));
    var myr = (d.reqs || []).filter(function (r) { return r.user === me; });
    if (myr.length) h += vSec('طلباتي', myr.map(function (r) { return '<div class="vpr"><span class="grow">' + vSatFmt(r.from) + ' ← ' + vSatFmt(r.to) + (r.reply ? '<small class="muted"> · الرد: <span class="nt">' + esc(r.reply) + '</span></small>' : '') + '</span><span class="chip">' + esc(r.status) + '</span>' + (r.status === 'مستني' ? vBtn('إلغاء', 'vSatDecide(' + r.id + ',\'cancel\')', 'x', 'ghost') : '') + '</div>'; }).join(''));
  }
  var others = team.filter(function (t) { return t.id !== me; });
  if (ok && others.length) h += vSec('توزيعة ' + (vR.hr() ? 'الإدارة الهندسية' : 'القسم'), vTable(['الموظف', 'القسم', 'أيام الإجازة'], others.map(function (t) { return { c: ['<b class="nt">' + esc(t.name) + '</b>', vSatDept(t.dept), vSatChips(d.days[t.id])] }; })));
  if (!mine && !others.length && ok) h += vSec(vSatMonthAr(m), '<div class="muted">إنت مش في توزيعة إجازات السبت.</div>');
  return h;
};
function vSatSet(id, g) { var s = vSatSats(VSAT.m); VSAT.edit[id] = g === 'a' ? [s[0], s[2]] : [s[1], s[3]]; VSAT.dirty = 1; vRR(); }
function vSatReAuto() { VSAT.edit = vSatAuto(VSAT.d.team || [], VSAT.m); VSAT.dirty = 1; vRR(); }
function vSatPick(id) {
  var t = (VSAT.d.team || []).filter(function (x) { return x.id === id; })[0], cur = VSAT.edit[id] || [];
  vModal('أيام إجازة ' + esc(t ? t.name : ''), '<div class="muted">علّم على أيام إجازته في الشهر ده (السبت متعلّم بلون مختلف).</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:4px;margin-top:8px">' +
    vSatDays(VSAT.m).filter(function (x) { return x.dow !== 5; }).map(function (x) { return '<label class="vchk"' + (x.dow === 6 ? ' style="font-weight:700"' : '') + '><input type="checkbox" class="vs_pk" value="' + x.d + '"' + (cur.indexOf(x.d) >= 0 ? ' checked' : '') + '> ' + vSatFmt(x.d) + '</label>'; }).join('') + '</div>',
    '<button class="btn" onclick="vSatPickOk(\'' + id + '\')">' + ic('check') + '<span>تمام</span></button>');
}
function vSatPickOk(id) { VSAT.edit[id] = [].slice.call(document.querySelectorAll('.vs_pk:checked')).map(function (i) { return i.value; }); VSAT.dirty = 1; vClose(); vRR(); }
function vSatDone(d) { done(); VSAT.d = d; VSAT.edit = JSON.parse(JSON.stringify(d.days)); VSAT.dirty = 0; VSAT.em = d.month; if (d.month === VSAT.home) VSAT.hs = d.status; vRR(); }
function vSatFail(e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); toast(e.message, 5000); }
function vSatSave(ok) {
  var go1 = function () { busy('بحفظ الخطة…'); vRpc('v36_sat_save', { p_month: VSAT.m, p_days: VSAT.edit, p_ok: !!ok }).then(function (d) { vSatDone(d); toast(ok ? '✔ الخطة اتعتمدت، والإشعارات اتبعتت' : '✔ اتحفظت مسودة', 4000); }, vSatFail); };
  if (!ok) return go1();
  askBox({ icon: 'calendar', title: 'اعتماد خطة ' + vSatMonthAr(VSAT.m) + '؟', text: 'كل موظف في الخطة هيوصله إشعار بأيام إجازته.', ok: 'اعتماد', cancel: 'لسه' }).then(function (y) { if (y) go1(); });
}
function vSatReq() {
  var f = $('vs_from').value, t = $('vs_to').value, n = $('vs_note').value;
  if (!t) return toast('اختار اليوم اللي عايزه بداله.', 3500);
  busy('ببعت الطلب…'); vRpc('v36_sat_swap', { p_month: VSAT.m, p_from: f, p_to: t, p_note: n }).then(function (d) { vSatDone(d); toast('✔ الطلب اتبعت لرئيس الإدارة الهندسية', 4000); }, vSatFail);
}
function vSatDecide(id, step) {
  var reply = '';
  if (step === 'no') { reply = prompt('سبب الرفض (اختياري):', ''); if (reply === null) return; }
  if (step === 'cancel' && !confirm('تلغي الطلب ده؟')) return;
  busy('بحفظ…'); vRpc('v36_sat_decide', { p_id: id, p_step: step, p_reply: reply }).then(function (d) { vSatDone(d); toast('✔ اتحفظ'); }, vSatFail);
}
/** تنبيه في الرئيسية لرئيس الإدارة الهندسية: من يوم 20، لو خطة الشهر الجاي لسه ما اتعتمدتش. */
function vSatHomeHtml() {
  if (!PROF || adminDepts().indexOf('engineering') < 0) return '';
  var t = ymd(new Date()); if (+t.slice(8) < 20) return '';
  var nm = vMonthAdd(t.slice(0, 7), 1);
  if (VSAT.home !== nm) { VSAT.home = nm; vRpc('v36_sat_get', { p_month: nm }).then(function (d) { VSAT.hs = d.status; if (d.status !== 'معتمد' && S.view === 'home') render(); }, function () { }); return ''; }
  if (VSAT.hs === undefined || VSAT.hs === 'معتمد') return '';
  return vSec('إجازات السبت لشهر ' + vSatMonthAr(nm), '<div class="alert warn">' + ic('calendar') + ' خطة الشهر الجاي ' + (VSAT.hs ? 'محفوظة مسودة ولسه' : 'لسه') + ' ما اتعتمدتش. لازم تتعتمد قبل أول الشهر علشان المهندسين يعرفوا أيامهم.</div>', vBtn('افتح الخطة', 'vgo(\'sat/' + nm + '\')', 'calendar', ''));
}