/**
 * الإجازات: طلبات الموظف ورصيده، وطلبات القسم للي بيوافق. ومعاها دليل الموظفين (الأقسام والمشروعات).
 * مشترك بين التطبيق الكامل (index.html) ومسار الحضور والانصراف (light.html): نسخة واحدة بس.
 */
// ---------- دليل الموظفين (الأقسام والمشروعات) ----------
/** من حسابات الشركة: staff_directory في supabase/phase4_staff.sql. لو مش متاح، الشاشات تشتغل من غير تصنيف. */
var STAFF = { list: null, by: {} };
function staffLoad() {
  if (STAFF.list) return Promise.resolve(STAFF.list);
  var set = function (l) { STAFF.list = l || []; STAFF.by = {}; STAFF.list.forEach(function (u) { STAFF.by[String(u.email).toLowerCase()] = u; }); return STAFF.list; };
  if (!SB.signedIn()) return Promise.resolve(set([]));
  return SB.rpc('staff_directory').then(set, function () { return set([]); });
}
function staffOf(email) { return STAFF.by[String(email || '').toLowerCase()]; }
/** إدارة الموظف ومشروعاته في سطر واحد. */
function staffLine(email) {
  var u = staffOf(email); if (!u) return '';
  var t = (u.job_title ? ['<b>' + esc(u.job_title) + '</b>'] : []).concat(u.departments.map(function (d) { return esc(deptName(d)); })).concat(u.projects.map(function (p) { return '<span class="nt">🏗 ' + esc(p.name) + '</span>' + (p.role === 'manager' ? ' (<span>مدير المشروع</span>)' : ''); }));
  return t.length ? '<div class="muted">' + t.join(' · ') + '</div>' : '';
}
function nameHit(q, name, email) { var k = attNameKey(q); return !k || attNameKey(name).indexOf(k) >= 0 || String(email || '').toLowerCase().indexOf(String(q).trim().toLowerCase()) >= 0; }

// ================= الإجازات =================
var LV = { report: null, auto: false, tab: 'mine', form: false, add: false, data: null, year: '', q: '', dept: '', proj: '' };
var LEAVE_CHIP = { pending: 'stage-during', approved: 'stage-after', rejected: '', cancelled: '' };
function openLeaves() { S.view = 'leaves'; LV.tab = S.from === 'hr' ? 'req' : 'mine'; LV.form = false; LV.add = false; LV.data = null; LV.q = LV.dept = LV.proj = ''; render(); }
function lvTab(t) { LV.tab = t; LV.form = false; LV.add = false; renderLeaves(); }
function lvRR() { var y = window.scrollY; renderLeaves(); window.scrollTo(0, y); }
/** أيام الطلب الجديد: المأمورية بكل أيامها (أي يوم)، وأي نوع تاني بأيام العمل بس. */
function lvDays(from, to, type) {
  if (!attValidDate(from) || !attValidDate(to) || to < from) return 0;
  return attLeaveDays({ type: type, from: from, to: to, requested: A.me.now.date }, A.me.settings).length;
}
/** أيام الإجازة الأسبوعية والرسمية اللي في المأمورية (الجديدة بس، attMissionAny): بتتحسب أيام زيادة مدفوعة. سبت خطة السبت مش محسوب هنا. */
function lvMisOff(l, settings) {
  if (l.type !== 'mission' || !attValidDate(l.from) || !attValidDate(l.to) || l.to < l.from) return 0;
  var st = attStFor(settings, l.email);
  return attLeaveDays(l, st).length - attWorkDays(l.from, l.to, st).length;
}
/** سطر في كارت الموافقة: المأمورية فيها أيام إجازة هتتحسب أيام زيادة مدفوعة. */
function lvMisOffHtml(l) {
  var n = lvMisOff(l, A.me.settings);
  return n ? '<div class="muted">⚠ <span>المأمورية دي فيها</span> <b>' + n + '</b> <span>يوم إجازة أسبوعية أو رسمية، ولو اتوافق عليها هيتحسبوا أيام زيادة مدفوعة.</span></div>' : '';
}
function fmtRange(l) { return (l.from === l.to ? fmtDayAr(l.from) : fmtDayAr(l.from) + ' ← ' + fmtDayAr(l.to)) + (LEAVE_HALF[l.half] ? ' · نص يوم (' + LEAVE_HALF[l.half] + ')' : attIsQuarter(l) ? ' · ربع يوم (' + LEAVE_QUARTER_AR + ')' : ''); }
function renderLeaves() {
  if (!A.me || A.me.lite) { $('app').innerHTML = ''; busy('بحمّل بياناتك…'); return ATT.call('me').then(function (me) { A.me = me; done(); renderLeaves(); }).catch(fail); }
  var me = A.me, all = hrP('leave'), admin = all || !!me.leaveApprover, hr = all && S.from === 'hr', h = '';
  if (admin) {
    h += '<div class="tabs no-print">' + (hr ? [] : [['mine', 'إجازاتي']]).concat([['req', 'الطلبات' + (me.pendingLeaves ? ' (' + me.pendingLeaves + ')' : '')], ['bal', all ? 'الأرصدة' : 'أرصدة القسم']]).map(function (t) {
      return '<button class="' + (LV.tab === t[0] ? 'on' : '') + '" onclick="lvTab(\'' + t[0] + '\')">' + t[1] + '</button>';
    }).join('') + '</div>';
  }
  h += '<div id="lvBody"></div>';
  $('app').innerHTML = h;
  var tab = admin ? LV.tab : 'mine';
  if (tab === 'mine') lvMine();
  else if (!LV.data) lvLoad();
  else if (tab === 'req') lvRequests();
  else lvBalances();
}
function lvLoad() {
  busy('بحمّل الإجازات…');
  Promise.all([ATT.call('leaves', { year: LV.year }), staffLoad()]).then(function (r) { LV.data = r[0]; done(); lvRR(); }).catch(fail);
}
// ---------- التصنيف والبحث (الطلبات والأرصدة) ----------
function lvIds(v) { return Array.isArray(v) ? v : String(v || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
function lvDeptHit(ids, d) { return ids.some(function (x) { return d === 'projects' ? inSector(x) : d === 'engineering' ? isEng(x) : x === d; }); }
function lvHit(email, name, l) {
  if (!nameHit(LV.q, name, email)) return false;
  var u = staffOf(email), ds = u ? u.departments : lvIds(l && l.depts), ps = u ? u.projects.map(function (p) { return p.id; }) : lvIds(l && l.projects);
  return (!LV.dept || lvDeptHit(ds, LV.dept)) && (!LV.proj || ps.indexOf(LV.proj) >= 0);
}
function lvFilterHtml() {
  var ds = [], ps = {}, seen = {};
  LV.data.balances.concat(LV.data.leaves).forEach(function (x) {
    if (seen[x.email]) return; seen[x.email] = 1;
    var u = staffOf(x.email); if (!u) return;
    ds = ds.concat(u.departments); u.projects.forEach(function (p) { ps[p.id] = p.name; });
  });
  var opt = function (v, t, sel, nt) { return '<option' + (nt ? ' class="nt"' : '') + ' value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(t) + '</option>'; };
  var dl = Object.keys(DEPT_AR).filter(function (d) { return lvDeptHit(ds, d); }), pl = Object.keys(ps).sort(function (a, b) { return ps[a].localeCompare(ps[b], 'ar'); });
  return '<div class="card no-print"><input data-q id="lv_q" type="search" placeholder="🔍 ابحث باسم الموظف" aria-label="ابحث باسم الموظف" value="' + esc(LV.q) + '" oninput="LV.q=this.value;lvDraw()">' +
    (dl.length || pl.length ? '<div class="row"><div class="grow"><label>الإدارة</label><select id="lv_dept" onchange="LV.dept=this.value;lvDraw()">' + opt('', 'كل الإدارات', LV.dept) + dl.map(function (d) { return opt(d, DEPT_AR[d], LV.dept); }).join('') + '</select></div>' +
      '<div class="grow"><label>المشروع</label><select id="lv_proj" onchange="LV.proj=this.value;lvDraw()">' + opt('', 'كل المشروعات', LV.proj) + pl.map(function (p) { return opt(p, ps[p], LV.proj, true); }).join('') + '</select></div></div>' : '') + '</div>';
}
function lvDraw() { var el = $('lvList'); if (el) el.innerHTML = LV.tab === 'bal' ? lvBalList() : lvReqList(); }
function lvTypeOptions(sel) {
  return Object.keys(LEAVE_TYPES).map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + LEAVE_TYPES[k] + '</option>'; }).join('');
}
function lvFormHtml(forAdmin) {
  var today = A.me.now.date, day = forAdmin ? today : attAnnualFirst(today, A.me.settings); // أول اختيار «اعتيادية»
  LV.report = null; LV.auto = true;
  return '<div class="card"><h3>' + (forAdmin ? 'تسجيل إجازة لموظف' : 'طلب إجازة') + '</h3>' +
    (forAdmin ? '<label>الموظف</label><select id="lv_emp">' + LV.data.balances.map(function (b) { return '<option value="' + esc(b.email) + '">' + esc(b.name) + '</option>'; }).join('') + '</select>' : '') +
    '<label>نوع الإجازة</label><select id="lv_type" onchange="' + (forAdmin ? 'lvHalfOpts();lvCount()' : 'lvType()') + '">' + lvTypeOptions('annual') + '</select><div id="lv_rule" class="muted" style="margin-top:4px"></div>' +
    '<div id="lv_halfBox"><label>المدة</label><select id="lv_half" onchange="lvHalf()">' + lvHalfHtml('annual') + '</select></div>' +
    '<div class="row"><div class="grow"><label>من</label><input id="lv_from" type="date" value="' + day + '" onchange="LV.auto=false;if($(\'lv_to\').value<this.value||$(\'lv_type\').value===\'excuse\'||$(\'lv_half\').value)$(\'lv_to\').value=this.value;lvCount()"></div>' +
    '<div class="grow"><label>لحد</label><input id="lv_to" type="date" value="' + day + '" onchange="lvCount()"></div></div>' +
    '<div id="lv_count" class="muted" style="margin-top:4px"></div>' +
    (forAdmin ? '' : '<div id="lv_rep" class="hide"><label>التقرير الطبي (مطلوب)</label><label class="btn ghost block" style="margin:0">⬆ <span>اختار صورة أو PDF</span><input type="file" accept="image/*,application/pdf" class="hide" onchange="lvPick(this)"></label>' +
      '<div id="lv_repName" style="margin-top:6px"></div><div class="muted">التقرير بتفتحه إنت والموارد البشرية بس.</div></div>') +
    '<label>' + (forAdmin ? 'ملاحظة' : 'السبب (اختياري)') + '</label><textarea id="lv_note" rows="2"></textarea>' +
    (forAdmin ? '<div class="muted">الإجازة اللي بتسجّلها الإدارة بتتسجل «موافقة» على طول.</div>' : '') +
    '<div class="row" style="margin-top:12px"><button class="btn grow" onclick="lvSubmit(' + (forAdmin ? 'true' : 'false') + ')">' + (forAdmin ? 'تسجيل' : 'ابعت الطلب') + '</button>' +
    '<button class="btn ghost" onclick="LV.form=false;LV.add=false;lvRR()">إلغاء</button></div></div>';
}
/** اختيارات المدة حسب النوع: الساعات لإذن التأخير بس، ونص اليوم لباقي الإجازات. */
function lvHalfHtml(t) {
  return t === 'excuse' ? Object.keys(LEAVE_HOURS).map(function (k) { return '<option value="' + k + '">' + LEAVE_HOURS[k] + '</option>'; }).join('')
    : '<option value="">يوم كامل أو أكتر</option><option value="am">نص يوم: ' + LEAVE_HALF.am + '</option><option value="pm">نص يوم: ' + LEAVE_HALF.pm + '</option>';
}
/** النوع اتغيّر: نبدّل اختيارات المدة، واللي مختاره بيفضل لو لسه موجود. */
function lvHalfOpts() {
  var el = $('lv_half'), v = el.value; el.innerHTML = lvHalfHtml($('lv_type').value); el.value = v;
  if (el.selectedIndex < 0) el.selectedIndex = 0;
  $('lv_to').disabled = !!el.value;
}
function lvCount() {
  var t = $('lv_type') ? $('lv_type').value : '', n = lvDays($('lv_from').value, $('lv_to').value, t), el = $('lv_count');
  if (el && n && $('lv_half') && LEAVE_HOURS[$('lv_half').value]) { el.innerHTML = '<b>إذن تأخير ' + LEAVE_HOURS[$('lv_half').value] + '</b> <span>(التأخير لحد المدة دي ما بيتحسبش)</span>'; return; }
  if (el && n && $('lv_half') && $('lv_half').value) { el.innerHTML = '<b>نص يوم</b> (بيتحسب 0.5 يوم)'; return; }
  if (el && n && t === 'mission') { var mo = lvMisOff({ type: t, from: $('lv_from').value, to: $('lv_to').value, requested: A.me.now.date }, A.me.settings); el.innerHTML = '<b>' + n + '</b> <span>يوم مأمورية</span>' + (mo ? ' <span>(منهم</span> <b>' + mo + '</b> <span>يوم إجازة أسبوعية أو رسمية بيتحسب يوم زيادة)</span>' : ''); return; }
  if (el) el.innerHTML = n ? '<b>' + n + '</b> يوم عمل (من غير أيام الإجازة الأسبوعية)' : '<span style="color:var(--err)">الفترة دي ما فيهاش أيام عمل، أو التاريخ غلط.</span>';
}
/** نص يوم: يوم واحد بس، فـ «لحد» بيبقى نفس «من». */
function lvHalf() {
  var h = $('lv_half').value, to = $('lv_to');
  if (h) to.value = $('lv_from').value;
  to.disabled = !!h || $('lv_type').value === 'excuse';
  lvCount();
}
/** نوع الإجازة اتغيّر: الشرط بتاعه، ومكان التقرير للمرضية بس، وتاريخ مناسب لو الموظف لسه ما اختارش. */
function lvType() {
  var t = $('lv_type').value, f = $('lv_from'), to = $('lv_to'), today = A.me.now.date, first = attAnnualFirst(today, A.me.settings);
  if (t === 'annual' && f.value < first) { f.value = first; LV.auto = true; if (to.value < first) to.value = first; }
  else if (t !== 'annual' && LV.auto) { f.value = to.value = today; }
  if (t === 'excuse') { to.value = f.value > today ? (f.value = today) : f.value; }
  f.min = t === 'annual' ? attDateAdd(today, ANNUAL_AHEAD) : attDateAdd(today, t === 'mission' ? -7 : -30);
  f.max = to.max = t === 'excuse' ? today : '';
  lvHalfOpts();
  var noHalf = t === 'mission'; if (noHalf) $('lv_half').value = '';
  $('lv_halfBox').classList.toggle('hide', noHalf);
  if ($('lv_half').value) to.value = f.value;
  to.disabled = t === 'excuse' || !!$('lv_half').value;
  $('lv_rep').classList.toggle('hide', t !== 'sick');
  $('lv_rule').textContent = t === 'annual' ? 'الإجازة الاعتيادية لازم تتطلب قبلها بـ 3 أيام على الأقل. أول يوم متاح: ' + fmtDayAr(first)
    : t === 'sick' ? 'لازم ترفع التقرير الطبي مع الطلب. تقدر تبعته لحد 30 يوم من بداية الإجازة.'
    : t === 'excuse' ? 'لو اتأخرت لظرف طارئ: اختار المدة واليوم واكتب السبب. لو اتوافق عليه، التأخير لحد المدة دي ما بيتحسبش من مرات فترة السماح ولا مخالفة، ومش بيتخصم من رصيدك. والتأخير اللي بعد المدة بيتحسب عادي.'
    : t === 'mission' ? 'لو طالع مأمورية شغل ومش رايح موقع: اختار اليوم (أو الأيام)، في أي يوم حتى الجمعة أو الإجازة الرسمية، واكتب المأمورية فين وليه. اطلبها قبلها أو في نفس اليوم، أو بعدها بحد أقصى 7 أيام. لو اتوافق عليها، اليوم ما بيتحسبش غياب ولا بيتخصم من رصيدك، ولو رحت موقع بعدها التأخير ما بيتحسبش. ولو عندك نص يوم إجازة في نفس اليوم، المأمورية بتتحسب في النص التاني. والمأمورية في يوم إجازة أسبوعية أو رسمية (أو سبت إجازتك في خطة السبت المعتمدة) بتتحسب يوم زيادة مدفوع.' : '';
  lvCount();
}
function lvPick(input) {
  var f = input.files[0], el = $('lv_repName'), no = function (m) { done(); input.value = ''; alert(m); };
  LV.report = null; el.innerHTML = '';
  if (!f) return;
  var pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
  if (!pdf && !/^image\//.test(f.type)) return no('اختار صورة أو ملف PDF.');
  if (pdf && f.size > 5 * 1024 * 1024) return no('ملف التقرير كبير. أقصى حجم 5 ميجا.');
  busy('بجهّز التقرير…');
  (pdf ? new Promise(function (ok, bad) {
    var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1]); }; r.onerror = function () { bad(new Error('مش قادر أقرا الملف.')); }; r.readAsDataURL(f);
  }) : compressImage(f, 2000, 0.8).then(function (i) { return i.data; })).then(function (b64) {
    LV.report = { b64: b64 }; done(); el.innerHTML = '✔ <b class="nt">' + esc(f.name) + '</b>';
  }).catch(function (e) { no(e.message); });
}
/** التقرير الطبي في كارت الطلب: زرار لصاحبه وللموارد البشرية، وسطر بس للمديرين. */
function lvRepHtml(l) {
  if (!l.hasReport) return '';
  return A.me.role === 'admin' || l.email === A.me.email ? '<button class="btn ghost small" style="margin-top:6px" onclick="lvReport(\'' + jsArg(l.id) + '\',\'' + jsArg(l.from) + '\')">📄 <span>فتح التقرير الطبي</span></button>'
    : '<div class="muted">التقرير الطبي مرفق ✔</div>';
}
function lvReport(id, from) {
  busy('بفتح التقرير…');
  ATT.call('leaveReport', { id: id }).then(function (r) {
    done();
    var bin = atob(r.b64), a = new Uint8Array(bin.length), name = 'تقرير طبي ' + from;
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    var b = new Blob([a], { type: r.mime });
    if (r.mime === 'application/pdf') { saveFile(b, name + '.pdf'); return toast('✔ التقرير نزل على جهازك', 3000); }
    var u = URL.createObjectURL(b);
    PX = { up: true, i: 0, title: name, list: [{ name: name + '.jpg', get: function () { return Promise.resolve(u); } }] };
    photoShow();
  }).catch(fail);
}
function lvSubmit(forAdmin) {
  var l = { type: $('lv_type').value, from: $('lv_from').value, to: $('lv_to').value, note: $('lv_note').value, half: $('lv_half').value };
  if (l.half) l.to = l.from;
  if (!lvDays(l.from, l.to, l.type)) return alert('اختار فترة فيها أيام عمل.');
  var rule = forAdmin ? '' : attLeaveRule(l, A.me.now.date, A.me.settings, !!LV.report);
  if (!rule && l.type === 'excuse' && !attExcuseHours(l)) rule = LEAVE_HOURS_MSG;
  if (rule) return alert(rule);
  busy(forAdmin ? 'بسجّل الإجازة…' : 'ببعت الطلب…');
  var call = forAdmin ? ATT.call('leaveAdd', { email: $('lv_emp').value, leave: l }) : ATT.call('leaveRequest', { leave: l, report: l.type === 'sick' ? LV.report : undefined });
  call.then(function () {
    done(); toast(forAdmin ? '✔ اتسجلت الإجازة' : '✔ الطلب اتبعت للإدارة', 4000);
    LV.form = false; LV.add = false; LV.report = null; LV.data = null; A.day = null; A.rep = null; A.me = null;
    renderLeaves();
  }).catch(function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); alert('ما اتبعتش:\n' + e.message); });
}

function lvMine() {
  var me = A.me, h = '';
  if (!me.employee) {
    $('lvBody').innerHTML = '<div class="alert warn">إيميلك مش متسجل كموظف، فمفيش رصيد إجازات ليك.' + (me.role === 'admin' ? ' (إنت مدير: الطلبات والأرصدة في التبويبات اللي فوق.)' : ' كلّم الإدارة.') + '</div>';
    return;
  }
  var b = me.balance;
  h += '<div class="card"><h2>رصيدك ' + b.year + '</h2><div class="rep-stats"><div><b>' + Math.max(0, b.remaining) + '</b>متبقي</div><div><b>' + b.used + '</b>اتاخد</div><div><b>' + b.pending + '</b>مستني الموافقة</div><div><b>' + b.annual + '</b>الرصيد السنوي</div></div>' +
    '<div class="muted">العارضة: اتاخد ' + b.casualUsed + ' من ' + b.casualMax + (b.sick ? ' · مرضي: ' + b.sick + ' يوم' : '') + (b.unpaid ? ' · بدون أجر: ' + b.unpaid + ' يوم' : '') + (b.salary ? ' · بخصم من الراتب (الرصيد ما كفاش): ' + b.salary + ' يوم' : '') + '</div></div>';
  h += LV.form ? lvFormHtml(false) : '<button class="btn block big" onclick="LV.form=true;lvRR();lvCount()">+ طلب إجازة أو مأمورية</button>';
  h += '<div class="card"><h3>طلباتك</h3>' + (me.leaves.length ? me.leaves.map(function (l) {
    return '<div class="entry"><div class="row"><span class="chip ' + LEAVE_CHIP[l.status] + '">' + LEAVE_STATUS[l.status] + '</span><b class="grow">' + LEAVE_TYPES[l.type] + ' — ' + attLeaveDur(l) + '</b>' +
      (l.status === 'pending' ? '<button class="btn ghost small" onclick="lvCancel(\'' + jsArg(l.id) + '\')">إلغاء الطلب</button>' : '') + '</div>' +
      '<div class="muted">' + fmtRange(l) + (l.note ? ' · ' + esc(l.note) : '') + '</div>' + lvStageHtml(l) +
      (l.reply ? '<div class="muted">رد الإدارة: ' + esc(l.reply) + '</div>' : '') + lvRepHtml(l) + '</div>';
  }).join('') : '<div class="muted">مفيش طلبات لسه.</div>') + '</div>';
  $('lvBody').innerHTML = h;
  if (LV.form) lvType();
}
function lvCancel(id) {
  if (!confirm('تلغي طلب الإجازة ده؟')) return;
  busy('بلغي الطلب…');
  ATT.call('leaveCancel', { id: id }).then(function () { done(); toast('✔ الطلب اتلغى'); A.me = null; LV.data = null; renderLeaves(); }).catch(fail);
}

function lvRequests() {
  var d = LV.data, h = '', hr = hrP('leave', 2);
  if (hr) h += LV.add ? lvFormHtml(true) : '<button class="btn block big" onclick="LV.add=true;lvRR();lvCount()">+ تسجيل إجازة لموظف</button>';
  h += '<div class="card no-print"><div class="row"><label class="grow" style="margin:0">سنة</label><input type="number" style="width:110px" value="' + d.year + '" onchange="LV.year=this.value;LV.data=null;lvRR()">' +
    '<button class="btn ghost small" onclick="LV.data=null;lvRR()">تحديث</button></div>' +
    '<div class="muted" style="margin-top:6px">الطلب بيعدّي على مدير القسم (وفي الإدارة الهندسية بعده رئيس الإدارة)، وبعده مدير المشروع. آخر موافقة هي النهائية، والموارد البشرية بتتبلّغ للعلم. الطلب اللي مالوش مدير بيروح لمجلس الإدارة.</div></div>' + lvFilterHtml() + '<div id="lvList"></div>';
  $('lvBody').innerHTML = h;
  lvDraw();
  if (LV.add) lvCount();
}
function lvReqList() {
  var d = LV.data, h = '', hr = hrP('leave', 2), all = d.leaves.filter(function (l) { return lvHit(l.email, l.name, l); });
  var pend = all.filter(function (l) { return l.status === 'pending' && l.canAct; }),
    waiting = all.filter(function (l) { return l.status === 'pending' && !l.canAct; }),
    rest = all.filter(function (l) { return l.status !== 'pending'; });
  h += '<h3 class="section-head">مستنية ردّك (' + pend.length + ')</h3>';
  if (!pend.length) h += '<div class="muted" style="margin:0 4px 12px">مفيش طلبات جديدة.</div>';
  var bal = {}; d.balances.forEach(function (b) { bal[b.email] = b; });
  pend.forEach(function (l) {
    var b = bal[l.email];
    h += '<div class="entry"><div class="row"><b class="grow">' + esc(l.name) + '</b><span class="chip">' + LEAVE_TYPES[l.type] + ' — ' + attLeaveDur(l) + '</span></div>' +
      staffLine(l.email) + '<div class="muted">' + fmtRange(l) + ' · اتطلب ' + esc(l.requested) + '</div>' + (l.note ? '<div>' + esc(l.note) + '</div>' : '') +
      lvStageHtml(l) + lvRepHtml(l) +
      (b && (l.type === 'annual' || l.type === 'casual') ? '<div class="muted">رصيده المتبقي بعد الطلب ده: ' + b.remaining + ' يوم</div>' : '') +
      lvMisOffHtml(l) +
      '<div class="row" style="margin-top:8px"><button class="btn grow" onclick="lvDecide(\'' + jsArg(l.id) + '\',\'approved\')">✔ ' + (l.chain && l.chain.split(',').slice(-1)[0] === l.stage ? 'موافقة نهائية' : LV_STAGE_OK[l.stage] || 'موافقة نهائية') + '</button>' +
      '<button class="btn ghost grow" onclick="lvDecide(\'' + jsArg(l.id) + '\',\'rejected\')">✕ رفض</button></div></div>';
  });
  if (waiting.length) {
    h += '<h3 class="section-head">مستنية حد تاني (' + waiting.length + ')</h3>';
    waiting.forEach(function (l) {
      h += '<div class="entry"><div class="row"><b class="grow">' + esc(l.name) + '</b><span class="chip">' + LEAVE_TYPES[l.type] + ' — ' + attLeaveDur(l) + '</span></div>' +
        staffLine(l.email) + '<div class="muted">' + fmtRange(l) + '</div>' + lvStageHtml(l) + lvRepHtml(l) + '</div>';
    });
  }
  h += '<h3 class="section-head">السجل</h3>';
  if (!rest.length) h += '<div class="muted" style="margin:0 4px">مفيش.</div>';
  rest.forEach(function (l) {
    h += '<div class="entry"><div class="row"><span class="chip ' + LEAVE_CHIP[l.status] + '">' + LEAVE_STATUS[l.status] + '</span><b class="grow">' + esc(l.name) + '</b><span>' + LEAVE_TYPES[l.type] + ' — ' + attLeaveDur(l) + '</span></div>' +
      staffLine(l.email) + '<div class="muted">' + fmtRange(l) + (l.reply ? ' · ' + esc(l.reply) : '') + '</div>' + lvSalHtml(l) + lvRepHtml(l) +
      (l.status === 'approved' && hr ? '<button class="btn ghost small" style="margin-top:6px" onclick="lvDecide(\'' + jsArg(l.id) + '\',\'rejected\',true)">إلغاء الموافقة</button>' : '') + '</div>';
  });
  return h;
}
/** فين الطلب دلوقتي في دورة الموافقة. */
var LV_STAGE = { lead: 'عند المدير المباشر', dept: 'عند مدير القسم', eng: 'عند رئيس الإدارة الهندسية', pm: 'عند مدير المشروع', sector: 'عند رئيس قطاع المشروعات', board: 'عند مجلس الإدارة', hr: 'عند الموارد البشرية' };
var LV_STAGE_OK = { lead: 'موافقة المدير المباشر', dept: 'موافقة مدير القسم', eng: 'موافقة رئيس الإدارة الهندسية', pm: 'موافقة مدير المشروع', sector: 'موافقة رئيس القطاع' };
var LV_WHO = { lead: 'المدير المباشر', dept: 'مدير القسم', eng: 'رئيس الإدارة الهندسية', pm: 'مدير المشروع', sector: 'رئيس القطاع', board: 'مجلس الإدارة' };
/** الأيام اللي هتتخصم من الراتب علشان الرصيد ما كفاش. */
function lvSalHtml(l) { return l.salaryDays && l.status !== 'rejected' && l.status !== 'cancelled' ? '<div><span class="chip stage-during">' + l.salaryDays + ' يوم بخصم من الراتب</span> <span class="muted">' + (l.days - l.salaryDays) + ' من الرصيد</span></div>' : ''; }
function lvStageHtml(l) {
  if (l.status !== 'pending') return lvSalHtml(l);
  if (l.chain) { // المسار الجديد: كل المراحل بالترتيب، واللي وافقوا عليهم علامة
    var done1 = {}; String(l.log || '').split(';').forEach(function (x) { var p = x.split('|'); if (p[0]) done1[p[0]] = p[2] || ''; });
    var ch = l.chain.split(','), last = ch.indexOf(l.stage) === ch.length - 1;
    return '<div><span class="chip warn">' + (LV_STAGE[l.stage] || '') + '</span> <span class="muted">' + ch.map(function (k) { return (done1[k] !== undefined ? '✔ ' : k === l.stage ? '⏳ ' : '') + LV_WHO[k]; }).join(' ← ') + '</span></div>' + lvSalHtml(l);
  }
  var ok = (l.deptBy ? ' <span class="muted">✔ مدير القسم وافق ' + esc(l.deptAt || '') + '</span>' : '') + (l.engBy ? ' <span class="muted">✔ رئيس الإدارة الهندسية وافق ' + esc(l.engAt || '') + '</span>' : '') + (l.pmBy ? ' <span class="muted">✔ مدير المشروع وافق ' + esc(l.pmAt || '') + '</span>' : '');
  return '<div><span class="chip warn">' + (LV_STAGE[l.stage] || LV_STAGE.hr) + '</span>' + ok + '</div>' + lvSalHtml(l);
}
function lvDecide(id, decision, undo) {
  var reply = '';
  if (decision === 'rejected') {
    reply = prompt(undo ? 'إلغاء الموافقة على الإجازة دي — السبب (اختياري):' : 'سبب الرفض (اختياري):', '');
    if (reply === null) return;
  }
  busy('بحفظ…');
  ATT.call('leaveDecide', { id: id, decision: decision, reply: reply }).then(function () {
    done(); toast(decision === 'approved' ? '✔ اتوافق على الإجازة' : '✔ اتحفظ');
    LV.data = null; A.me = null; A.day = null; A.rep = null; renderLeaves();
  }).catch(fail);
}
function lvBalances() { $('lvBody').innerHTML = lvFilterHtml() + '<div id="lvList"></div>'; lvDraw(); }
function lvBalList() {
  var d = LV.data, l = d.balances.filter(function (b) { return lvHit(b.email, b.name); });
  return '<div class="card"><h3>أرصدة الإجازات ' + d.year + '</h3><div class="table-wrap"><table><tr><th>الموظف</th><th>الرصيد</th><th>اتاخد</th><th>مستني</th><th>متبقي</th><th>عارضة</th><th>مرضي</th><th>بدون أجر</th></tr>' +
    l.map(function (b) {
      return '<tr><td><b>' + esc(b.name) + '</b>' + staffLine(b.email) + '</td><td>' + b.annual + '</td><td>' + b.used + '</td><td>' + (b.pending || '—') + '</td><td' + (b.remaining <= 0 ? ' style="color:var(--err)"' : '') + '><b>' + b.remaining + '</b></td><td>' +
        b.casualUsed + '/' + b.casualMax + '</td><td>' + (b.sick || '—') + '</td><td>' + (b.unpaid || '—') + '</td></tr>';
    }).join('') + '</table></div>' +
    (l.length ? '' : '<div class="muted">' + (d.balances.length ? 'مفيش موظف بالبحث ده.' : 'مفيش موظفين.') + '</div>') +
    (A.me.role === 'admin' ? '<div class="muted" style="margin-top:8px">تغيير رصيد موظف: من «إدارة ملفات الموظفين والعمالة» اضغط على اسمه.</div>' : '') + '</div>';
}

