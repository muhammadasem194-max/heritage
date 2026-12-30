/**
 * العمالة اليومية: مدير المشروع (أو اللي بيكلّفه) بيسجّل كل يوم أسماء العمال الموجودين في موقعه، ورئيس القطاع والموارد البشرية بيشوفوا ويحمّلوا التقرير.
 * ومعاها المسميات الوظيفية، وقايمة عمال الشركة. القواعد الحقيقية على السيرفر (supabase/phase5_labor_titles.sql و phase8_labor_lead.sql).
 */
var JOB_TITLES = ['مهندس موقع', 'مهندس مكتب فني', 'أخصائي ترميم', 'مشرف ترميم', 'مدير مشروعات', 'رئيس قطاع', 'مدير إدارة'];
var CRAFTS = ['مرمم', 'فني ترميم', 'نجار', 'حداد', 'بنّا', 'مبيّض', 'نقاش', 'نحّات', 'كهربائي', 'سباك', 'عامل'];
/** يقدر يكتب المسميات الوظيفية؟ Super Admin ومدير الموارد البشرية. */
function canTitles() { return isSuper() || adminDepts().indexOf('hr') >= 0; }
function titleChip(t) { return t ? ' <span class="chip sel">' + esc(t) + '</span>' : ''; }
/** اختيار المسمى الوظيفي: القايمة، أو مسمى تاني بالكتابة. */
function titleSelect(email, cur) {
  var l = JOB_TITLES.slice(); if (cur && l.indexOf(cur) < 0) l.push(cur);
  return '<select aria-label="المسمى الوظيفي" data-e="' + esc(email) + '" data-c="' + esc(cur || '') + '" onchange="titleSet(this)"><option value="">— من غير مسمى —</option>' +
    l.map(function (t) { return '<option value="' + esc(t) + '"' + (t === cur ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '<option value="+">✍ اكتب مسمى بإيدك…</option></select>';
}
/** خانة كتابة المسمى بالإيد، مكان القايمة في نفس الكارت. */
function titleWrite(box, email, cur) {
  box.innerHTML = '<input aria-label="اكتب المسمى الوظيفي" placeholder="اكتب المسمى الوظيفي" maxlength="60" autocomplete="off"><div class="row" style="margin-top:8px"><button class="btn small grow">حفظ المسمى</button><button class="btn secondary small">رجوع للقايمة</button></div>';
  var i = box.querySelector('input'), b = box.querySelectorAll('button');
  var back = function () { box.innerHTML = titleSelect(email, cur); };
  var save = function () { var v = i.value.replace(/\s+/g, ' ').trim(); if (!v) { i.focus(); return toast('اكتب المسمى الأول', 2500); } titleSave(box, email, v); };
  b[0].onclick = save; b[1].onclick = back;
  i.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); save(); } else if (e.key === 'Escape') { e.stopPropagation(); back(); } };
  i.focus();
}
function titleSet(el) {
  var email = el.getAttribute('data-e'), cur = el.getAttribute('data-c');
  if (el.value === '+') return titleWrite(el.parentNode, email, cur);
  titleSave(el.parentNode, email, el.value, function () { el.value = cur; });
}
function titleSave(box, email, v, undo) {
  busy('بحفظ…');
  SB.rpc('set_job_title', { p_email: email, p_title: v }).then(function () {
    done(); toast('✔ اتحفظ المسمى الوظيفي', 2500);
    var set = function (u) { if (String(u.email).toLowerCase() === email.toLowerCase()) u.job_title = v; };
    (ACC.users || []).forEach(set); (STAFF.list || []).forEach(set); (SEC.people || []).forEach(set); if (PROF) set(PROF);
    if (S.view === 'accounts') accRR(); else if ($('empList')) { box.innerHTML = titleSelect(email, v); attEmpList(); }
  }).catch(function (e) { if (undo) undo(); fail(e); });
}

// ================= العمالة =================
// how: إضافة العمال من القايمة ولا بالإيد. sel: المتعلّم عليهم في القايمة. workers: قايمة الشركة.
function laborNew(pid) { return { pid: pid || '', day: today(), data: null, list: [], note: '', dirty: false, tab: 'day', rep: null, month: today().slice(0, 7), how: 'list', q: '', sel: {}, pickOpen: false, leadOpen: false, workers: null }; }
var LB = { pid: '', list: [], dirty: false };
/** المشروعات اللي بسجّل عمالتها: أنا مديرها، أو المدير كلّفني بيها. */
function myLabor() { var l = PROF && PROF.labor_lead || []; return PROF && PROF.status === 'active' ? (PROF.projects || []).filter(function (p) { return p.role === 'manager' || l.indexOf(p.id) >= 0; }) : []; }
/** يوميات العمال للموارد البشرية (والمالك)، ورئيس القطاع بيشوف كل المشروعات عرض بس. أسماء النهارده لمدير المشروع واللي بيسجّل ورئيس القطاع، والسيرفر بيرجّع لغيرهم الأيام اللي فاتت. */
function laborViewer() { return SB.signedIn() && (sectorHead() || hrP('work')); }
function laborPast(pid) { return !techMe().old && !techAll() && !sectorHead() && !laborRuns(pid); }
function canLabor() { return SB.signedIn() && !!PROF && (myLabor().length > 0 || laborViewer()); }
function laborRuns(pid) { return myLabor().some(function (p) { return p.id === pid; }); }
function laborProjects() { return laborViewer() ? LB.projects || [] : myLabor(); }
/** مهمة النهارده في الرئيسية: المشروعات اللي لسه ما اتسجّلتش عمالتها. */
function laborTaskHtml() {
  var l = PROF && PROF.status === 'active' && PROF.labor_due || [];
  return l.map(function (p) {
    return '<button class="task" onclick="openLabor(\'' + jsArg(p.id) + '\')"><span class="dept-ic">' + ic('helmet') + '</span><span class="grow"><b>مهمة النهارده: سجّل العمالة</b><span class="nt">' + esc(p.name) + '</span></span><span>←</span></button>';
  }).join('');
}
function openLabor(pid) { if (!laborLeave()) return; LB = laborNew(pid); S.from = HR_VIEWS[S.view] ? 'hr' : S.view === 'hr' || S.view === 'home' || S.view === 'teams' ? S.view : S.from; S.view = 'labor'; render(); }
function laborLeave() { if (!LB.dirty) return true; if (!confirm('فيه أسماء لسه ما اتحفظتش. تسيبها؟')) return false; LB.dirty = false; return true; }
/** السيرفر بيرجّع المشروعات اللي اتعيّن عليها حد بس. رئيس القطاع والـ Super Admin بنكمّلهم بباقي المشروعات، واللي من غير مدير في الآخر. */
function laborLoadProjects() {
  if (!sectorHead()) return SB.rpc('labor_projects').then(function (l) { return l || []; });
  var miss = function (e) { if (/^AUTH:/.test(e.message)) throw e; toast('قايمة المشروعات ما اتحمّلتش كلها. افتح الصفحة تاني.', 4000); return []; };
  return Promise.all([SB.rpc('labor_projects'), api('listProjects').catch(miss), secLoad()]).then(function (r) {
    var out = (r[0] || []).slice(), seen = {};
    out.forEach(function (p) { seen[p.id] = 1; });
    r[1].forEach(function (p) { if (!seen[p.id]) out.push({ id: p.id, name: p.name }); });
    if (!SEC.err) out.forEach(function (p) { p.noMgr = !SEC.people.some(function (u) { return projRole(u, p.id) === 'manager'; }); });
    return out.sort(function (a, b) { return (a.noMgr ? 1 : 0) - (b.noMgr ? 1 : 0) || String(a.name).localeCompare(String(b.name), 'ar'); });
  });
}
function renderLabor() {
  if (!canLabor()) { $('app').innerHTML = '<div class="empty">تسجيل العمالة لمدير المشروع أو المسؤول اللي كلّفه بس.</div>'; return; }
  if (!LB.how) LB = laborNew(LB.pid); // الصفحة اتفتحت من غير openLabor
  if (laborViewer() && !LB.projects) {
    $('app').innerHTML = ''; busy();
    return laborLoadProjects().then(function (l) { LB.projects = l; done(); if (S.view === 'labor') renderLabor(); }).catch(fail);
  }
  var ps = laborProjects();
  if (!ps.length) { $('app').innerHTML = hrTabs() + '<div class="empty">لسه مفيش مشروعات ليها مدير مشروع. حدّد مدير لكل مشروع من «التعيين على المشروعات».</div>'; return; }
  if (!ps.some(function (p) { return p.id === LB.pid; })) LB.pid = (ps.filter(function (p) { return laborRuns(p.id); })[0] || ps[0]).id;
  var past = laborPast(LB.pid); if (past) LB.tab = 'month';
  var h = hrTabs() + '<div class="card"><label style="margin-top:0">المشروع</label><select class="nt" aria-label="المشروع" onchange="if(laborLeave()){LB.pid=this.value;LB.data=null;LB.rep=null;LB.leadOpen=false}renderLabor()">' + ps.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === LB.pid ? ' selected' : '') + '>' + esc(p.name) + (p.noMgr ? ' — لسه من غير مدير' : '') + '</option>'; }).join('') + '</select>' +
    (ps.some(function (p) { return p.id === LB.pid && p.noMgr; }) ? '<div class="alert warn"><span>المشروع ده لسه مالوش مدير.</span> <span>مدير المشروع هو اللي بيسجّل العمالة.</span> <button class="btn small" onclick="if(laborLeave())go(\'assign\')">تحديد المدير</button></div>' : '') + '</div>' +
    '<div class="tabs">' + (past ? [] : [['day', 'عمالة اليوم']]).concat([['month', 'كشف الشهر']]).map(function (t) { return '<button class="' + (LB.tab === t[0] ? 'on' : '') + '" onclick="LB.tab=\'' + t[0] + '\';renderLabor()">' + t[1] + '</button>'; }).join('') + '</div><div id="lbBody"></div>';
  $('app').innerHTML = h;
  if (LB.tab === 'month') laborMonth(); else laborDay();
}
function laborDay() {
  LB.day = LB.day || today();
  if (!LB.data) {
    busy('بحمّل العمالة…');
    var pid = LB.pid, day = LB.day;
    return SB.rpc('labor_day', { p_project: pid, p_day: day }).then(function (d) {
      done(); if (S.view !== 'labor' || LB.pid !== pid || LB.day !== day) return;
      LB.data = d; LB.list = (d.workers || []).map(function (w) { return { n: w.n, j: w.j || '', c: w.c || '', d: w.d !== false && !w.h, h: !!w.h, s: !!w.s }; }); // القديم من غير d و s = يوم كامل
      LB.sel = {}; LB.note = d.note || ''; LB.dirty = false; renderLabor();
    }).catch(fail);
  }
  var d = LB.data, run = d.can_save === undefined ? laborRuns(LB.pid) : d.can_save, open = run && LB.day <= today() && LB.day >= addDays(today(), -7), isToday = LB.day === today();
  if (open) laborPrefill();
  var h = '<div class="card"><div class="row"><button class="round" aria-label="اليوم اللي قبله" onclick="laborGo(-1)">' + ic(I18N.lang === 'en' ? 'left' : 'right') + '</button><input type="date" class="grow" aria-label="التاريخ" max="' + today() + '" value="' + LB.day + '" onchange="if(this.value&&laborLeave()){LB.day=this.value;LB.data=null}renderLabor()">' +
    '<button class="round" aria-label="اليوم اللي بعده"' + (isToday ? ' disabled style="opacity:.4"' : '') + ' onclick="laborGo(1)">' + ic(I18N.lang === 'en' ? 'right' : 'left') + '</button></div>' +
    (d.saved ? '<div class="alert ok">✔ <span>اتسجّلت</span> · <span class="nt">' + esc(d.by || '') + '</span> · <span dir="ltr">' + new Date(d.at).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) + '</span></div>' : '<div class="alert warn">' + (isToday ? 'عمالة النهارده لسه ما اتسجّلتش.' : 'اليوم ده ما اتسجّلتش عمالته.') + '</div>') + '</div>' + laborLeadHtml(d);
  if (open) {
    h += '<div class="card"><h2>إضافة عمال</h2><div class="tabs">' + [['list', 'من قايمة الشركة'], ['hand', 'كتابة بالإيد']].map(function (t) { return '<button class="' + (LB.how === t[0] ? 'on' : '') + '" onclick="LB.how=\'' + t[0] + '\';laborRR()">' + t[1] + '</button>'; }).join('') + '</div>';
    if (LB.how === 'hand') h += '<form class="row" onsubmit="laborAdd();return false"><input data-q id="lb_n" class="grow" maxlength="80" placeholder="اسم العامل" aria-label="اسم العامل" autocomplete="off"><input data-q id="lb_j" list="lb_crafts" style="width:120px" maxlength="40" placeholder="المهنة" aria-label="المهنة" autocomplete="off">' + craftsList('lb_crafts') + '<button class="btn secondary" type="submit">إضافة</button></form>' +
      '<div class="muted" style="margin-top:6px">الاسم المكتوب بالإيد بيتسجّل في المشروع ده بس.</div>';
    else h += laborPickHtml();
    var known = laborKnownLeft();
    if (known.length) h += '<div class="muted" style="margin-top:12px">اشتغلوا في المشروع قبل كده. دوس على اللي حضر:</div><div style="margin:4px 0 8px">' + known.map(function (w, i) { return '<button class="chip tog nt" onclick="laborAddKnown(' + i + ')">+ ' + esc(w.n) + (w.j ? ' <small class="muted">' + esc(w.j) + '</small>' : '') + '</button>'; }).join('') + '</div>' +
      '<button class="btn ghost small" onclick="laborAddAll()">ضيف الكل</button>';
    h += '</div><div class="card"><h2>الموجودين في الموقع (' + LB.list.length + ')</h2>' + (LB.pre && LB.preFor === LB.pid + '|' + LB.day && !d.saved ? '<div class="alert warn"><span>جهّزنا عمال المشروع المتعيّنين عليه (' + LB.pre + ') على إنهم «مش متأكد». علّم ✓ حاضر قدام اللي حضر بس، واللي يفضل «مش متأكد» مش هيتسجّل حاضر ولا هياخد يومية.</span>' + (LB.list.some(function (w) { return w.u; }) ? ' <button class="btn small" onclick="laborOkAll()">✓ كلهم حضروا</button>' : '') + '</div>' : '') + laborTotals() +
      (LB.list.map(function (w, i) {
        return '<div class="lb-w"><span class="muted">' + (i + 1) + '</span><div class="grow"><b class="nt">' + esc(w.n) + '</b>' + workerSub(w) + (w.u ? ' <span class="chip warn">مش متأكد</span>' : '') + '</div><button class="lb-x" aria-label="حذف" onclick="LB.list.splice(' + i + ',1);LB.dirty=true;laborRR()">✕</button>' +
          (w.u ? '<div class="lb-sh"><button onclick="laborOk(' + i + ')">✓ <span>حاضر</span></button></div></div>' :
          '<div class="lb-sh">' + [['d', 'يوم كامل'], ['h', 'نص يوم'], ['s', 'سهرة']].map(function (k) { return '<button class="' + (w[k[0]] ? 'on' : '') + '" aria-pressed="' + w[k[0]] + '" onclick="laborShift(' + i + ',\'' + k[0] + '\')">' + (w[k[0]] ? '✓ ' : '') + '<span>' + k[1] + '</span></button>'; }).join('') + '</div></div>');
      }).join('') || '<div class="muted">لسه مفيش أسماء.</div>') +
      '<label>ملاحظات (اختياري)</label><textarea data-q maxlength="500" oninput="LB.note=this.value;LB.dirty=true">' + esc(LB.note) + '</textarea>' +
      '<button class="btn block" style="margin-top:10px" onclick="laborSave()">✔ <span id="lbSave">' + (laborSure().length ? 'حفظ العمالة' : 'مفيش عمالة في اليوم ده') + '</span></button></div>';
  } else {
    h += '<div class="card"><h2>الموجودين في الموقع (' + LB.list.length + ')</h2>' + laborTotals() + (LB.list.map(function (w, i) { return '<div class="lb-w"><span class="muted">' + (i + 1) + '</span><div class="grow"><b class="nt">' + esc(w.n) + '</b>' + workerSub(w) + '</div><div>' + (w.d ? '<span class="chip">يوم كامل</span>' : '') + (w.h ? '<span class="chip">نص يوم</span>' : '') + (w.s ? '<span class="chip sel">سهرة</span>' : '') + '</div></div>'; }).join('') || '<div class="muted">' + (d.saved ? 'اتسجّل إن مفيش عمالة.' : 'مفيش أسماء متسجلة.') + '</div>') +
      (LB.note ? '<div class="muted" style="margin-top:8px">' + esc(LB.note) + '</div>' : '') + (run ? '<div class="muted" style="margin-top:8px">التسجيل والتعديل لآخر 7 أيام بس.</div>' : '') + '</div>';
  }
  $('lbBody').innerHTML = h;
  if (open && LB.how === 'list') { laborPickDraw(); laborWorkersLoad(); }
}
function craftsList(id) { return '<datalist id="' + id + '">' + CRAFTS.map(function (c) { return '<option value="' + c + '">'; }).join('') + '</datalist>'; }
function workerSub(w) { var t = [w.j, w.c].filter(Boolean).join(' · '); return t ? '<small class="nt">' + esc(t) + '</small>' : ''; }
function laborTotals() {
  if (!LB.list.length) return '';
  var l = laborSure(), un = LB.list.length - l.length;
  return '<div class="muted" style="margin-bottom:6px"><span>يوم كامل</span>: <b>' + l.filter(function (w) { return w.d; }).length + '</b> · <span>نص يوم</span>: <b>' + l.filter(function (w) { return w.h; }).length + '</b> · <span>سهرة</span>: <b>' + l.filter(function (w) { return w.s; }).length + '</b>' + (un ? ' · <span>مش متأكد</span>: <b>' + un + '</b>' : '') + '</div>';
}

// ---------- مسؤول التسجيل: مدير المشروع بيكلّفه مرة واحدة، وبيفضل لحد ما يغيّره ----------
function laborLeadHtml(d) {
  if (d.lead === undefined) return ''; // السيرفر لسه على النسخة القديمة
  if (!d.team) return d.lead ? '<div class="card lb-lead"><div class="grow"><small>مسؤول تسجيل العمالة</small><b class="nt">' + esc(d.lead.name) + '</b></div></div>' : '';
  var h = '<div class="card lb-lead"><div class="grow"><small>مسؤول تسجيل العمالة</small>' + (d.lead ? '<b class="nt">' + esc(d.lead.name) + '</b>' : '<b>إنت (مدير المشروع)</b>') + '</div>' +
    '<button class="btn secondary small" aria-expanded="' + LB.leadOpen + '" onclick="LB.leadOpen=!LB.leadOpen;laborRR()">' + (LB.leadOpen ? 'إلغاء' : d.lead ? 'تغيير' : 'تكليف موظف') + '</button>';
  if (LB.leadOpen) h += '<div class="lb-full">' + (d.team.length ? '<label>اختار من موظفين المشروع</label><select class="nt" id="lb_lead" aria-label="مسؤول تسجيل العمالة"><option value="">' + I18N.tr('أنا بسجّل بنفسي (من غير تكليف)') + '</option>' + d.team.map(function (u) { return '<option value="' + esc(u.id) + '"' + (d.lead && d.lead.id === u.id ? ' selected' : '') + '>' + esc(u.name) + '</option>'; }).join('') + '</select>' +
      '<button class="btn block" style="margin-top:8px" onclick="laborSetLead()">حفظ التكليف</button><div class="muted" style="margin-top:6px">التكليف لمرة واحدة، وبيفضل لنهاية المشروع أو لحد ما تغيّره. وإنت تقدر تسجّل وتعدّل في أي وقت.</div>'
      : '<div class="alert warn">مفيش موظفين متعيّنين على المشروع غيرك. التعيين عند رئيس القطاع أو مدير الإدارة.</div>') + '</div>';
  return h + '</div>';
}
function laborSetLead() {
  var id = $('lb_lead').value || null, lb = LB, pid = LB.pid, u = LB.data.team.filter(function (x) { return x.id === id; })[0] || null;
  busy('بحفظ…');
  SB.rpc('set_labor_lead', { p_project: pid, target: id }).then(function () {
    done(); toast(u ? '✔ اتكلّف، وهيوصله إشعار' : '✔ التسجيل بقى عليك إنت', 3000);
    if (LB !== lb || LB.pid !== pid || !LB.data) return;
    LB.data.lead = u; LB.leadOpen = false; if (S.view === 'labor') laborRR();
  }).catch(fail);
}

// ---------- قايمة عمال الشركة: بحث واختيار كذا واحد مرة واحدة ----------
function laborWorkersLoad() {
  var lb = LB; if (lb.workers || lb.wLoad || lb.wErr) return;
  lb.wLoad = true;
  SB.rpc('company_workers_list').then(function (l) { lb.workers = (l || []).filter(function (w) { return w.active !== false; }); }, function (e) { lb.wErr = e.message; })
    .then(function () { lb.wLoad = false; if (LB === lb && S.view === 'labor') { if (laborPrefill()) laborRR(); else laborPickDraw(); } });
}
/** يوم لسه ما اتسجّلش وقايمته فاضية: نجهّز العمال المتعيّنين على المشروع من ملفاتهم، ومدير المشروع (أو اللي ينوب عنه) يشيل الغايب ويحفظ. */
function laborPrefill() {
  var k = LB.pid + '|' + LB.day;
  if (!LB.workers || !LB.data || LB.data.saved || LB.list.length || LB.preFor === k) return false;
  // نفس شرط «open» في laborDay: يوم يتسجّل فيه (آخر 7 أيام) ومن حد يقدر يحفظ
  if (!(LB.data.can_save === undefined ? laborRuns(LB.pid) : LB.data.can_save) || LB.day > today() || LB.day < addDays(today(), -7)) return false;
  LB.preFor = k;
  var dirty = LB.dirty;
  LB.workers.forEach(function (w) { if (w.p && w.p === LB.pid && !laborHas(w) && laborPut(w.n, w.j, w.c)) LB.list[LB.list.length - 1].u = true; }); // مش متأكد لحد ما حد يعلّم عليه ✓ حاضر
  LB.dirty = dirty; // فتح اليوم لوحده مش تعديل. التأكيد (laborOk) هو اللي بيعلّم اليوم dirty، ومهمة «سجّل العمالة» بتفضل لحد ما يحفظ
  LB.pre = LB.list.length;
  return LB.pre > 0;
}
/** العمال اللي اتأكد حضورهم (المتجهزين «مش متأكد» مش منهم). */
function laborSure() { return LB.list.filter(function (w) { return !w.u; }); }
function laborOk(i) { var w = LB.list[i]; if (w) { delete w.u; LB.dirty = true; laborRR(); } }
function laborOkAll() { LB.list.forEach(function (w) { delete w.u; }); LB.dirty = true; laborRR(); }
function laborPickHtml() {
  return '<button class="lb-dd" aria-expanded="' + LB.pickOpen + '" onclick="LB.pickOpen=!LB.pickOpen;laborRR()"><span class="grow">اختار العمال</span><span aria-hidden="true">' + (LB.pickOpen ? '▴' : '▾') + '</span></button>' +
    (LB.pickOpen ? '<div class="lb-pick"><input data-q type="search" aria-label="ابحث بالاسم أو المهنة" placeholder="🔍 ابحث بالاسم أو المهنة" value="' + esc(LB.q) + '" oninput="LB.q=this.value;laborPickDraw()"><div id="lbPick"></div></div>' : '') +
    '<button class="btn block hide" id="lbPickAdd" style="margin-top:8px" onclick="laborAddPicked()"></button>';
}
function laborPickDraw() {
  var b = $('lbPickAdd'), el = $('lbPick'), n = laborPicked().length; if (!b) return;
  b.classList.toggle('hide', !n); b.innerHTML = '<span>إضافة المختارين</span> (' + n + ')';
  $('lbSave').textContent = laborSure().length || n ? 'حفظ العمالة' : 'مفيش عمالة في اليوم ده';
  if (!el) return;
  if (!LB.workers) { el.innerHTML = '<div class="muted" style="padding:10px">' + (LB.wErr ? 'قايمة العمال ما اتحمّلتش. اكتب الاسم بالإيد.' : 'بحمّل القايمة…') + '</div>'; return; }
  var l = workersFind(LB.workers, LB.q).filter(function (w) { return !laborHas(w); }), top = el.scrollTop;
  el.innerHTML = l.map(function (w) { return '<label><input type="checkbox" data-q ' + (LB.sel[w.id] ? 'checked ' : '') + 'onchange="laborPick(' + (+w.id) + ',this.checked)"><span class="grow nt">' + esc(w.n) + '</span>' + workerSub(w) + '</label>'; }).join('') ||
    '<div class="muted" style="padding:10px">' + (!LB.workers.length ? 'قايمة الشركة لسه فاضية. الموارد البشرية هي اللي بترفعها. تقدر تكتب الأسماء بالإيد.' : LB.q.trim() ? 'مفيش عامل بالاسم ده. تقدر تكتبه بالإيد.' : 'كل العمال متضافين.') + '</div>';
  el.scrollTop = top;
}
function laborPick(id, on) { LB.sel[id] = on; LB.dirty = LB.dirty || on; laborPickDraw(); }
function workersFind(l, q) { q = boqNorm(q).toLowerCase(); return l.filter(function (w) { return boqNorm(w.n + ' ' + w.j + ' ' + w.c).toLowerCase().indexOf(q) >= 0; }); }
function laborPicked() { return (LB.workers || []).filter(function (w) { return LB.sel[w.id] && !laborHas(w); }); }
function laborTakePicked() { var l = laborPicked(); l.forEach(function (w) { laborPut(w.n, w.j, w.c); }); LB.sel = {}; return l.length; }
function laborAddPicked() { var n = laborTakePicked(); LB.q = ''; LB.pickOpen = false; laborRR(); toast('✔ اتضافوا: ' + n, 2000); }

/** نفس العامل؟ الاسم واحد، والكود واحد أو مش مكتوب عند حد فيهم. */
function laborSame(a, b) { return boqNorm(a.n) === boqNorm(b.n) && (!a.c || !b.c || a.c === b.c); }
function laborHas(w) { return LB.list.some(function (x) { return laborSame(x, w); }); }
function laborShift(i, k) {
  var w = LB.list[i]; delete w.u; if (w[k] && (k === 's' ? !w.d && !w.h : !w.s)) return toast('لازم يوم كامل أو نص يوم أو سهرة. لو العامل ما حضرش، احذفه بـ ✕', 3000);
  w[k] = !w[k]; if (w[k] && k !== 's') w[k === 'd' ? 'h' : 'd'] = false; // يوم كامل أو نص يوم، مش الاتنين
  LB.dirty = true; laborRR();
}
function laborGo(n) { if (!laborLeave()) return; var d = addDays(LB.day, n); if (d > today()) return; LB.day = d; LB.data = null; renderLabor(); }
function laborPut(n, j, c) {
  var w = { n: String(n || '').replace(/\s+/g, ' ').trim(), j: String(j || '').trim(), c: String(c || ''), d: true, h: false, s: false }; if (!w.n) return false;
  var un = LB.list.filter(function (x) { return x.u && laborSame(x, w); })[0]; if (un) { delete un.u; LB.dirty = true; return true; } // متجهز ولسه مش متأكد: إضافته بالإيد تأكيد
  if (laborHas(w)) { toast('الاسم ده موجود في القايمة', 2500); return false; }
  LB.list.push(w); LB.dirty = true; return true;
}
function laborRR() { var y = window.scrollY; renderLabor(); window.scrollTo(0, y); }
function laborAdd() { if (laborPut($('lb_n').value, $('lb_j').value)) { laborRR(); $('lb_n').focus(); } }
function laborKnownLeft() { return (LB.data.known || []).filter(function (w) { return !laborHas(w); }); }
function laborAddKnown(i) { var w = laborKnownLeft()[i]; if (w && laborPut(w.n, w.j, w.c)) laborRR(); }
function laborAddAll() { laborKnownLeft().forEach(function (w) { laborPut(w.n, w.j, w.c); }); laborRR(); }
function laborSave() {
  if ($('lb_n') && $('lb_n').value.trim() && !laborPut($('lb_n').value, $('lb_j').value)) return;
  laborTakePicked(); // اتعلّم عليهم ولسه ما اتضافوش
  var sure = laborSure(), un = LB.list.length - sure.length;
  if (un && !confirm(un + ' عامل لسه «مش متأكد» (ما اتعلّمش عليهم ✓ حاضر). مش هيتسجّلوا حاضرين ولا هياخدوا يومية. تكمّل الحفظ؟')) return renderLabor();
  if (!sure.length && !confirm('تسجّل إن مفيش عمالة في الموقع اليوم ده؟')) return renderLabor();
  busy('بحفظ العمالة…');
  SB.rpc('save_labor', { p_project: LB.pid, p_day: LB.day, p_workers: sure.map(function (w) { var o = Object.assign({}, w); delete o.u; return o; }), p_note: LB.note }).then(function () {
    LB.dirty = false; LB.data = null; LB.rep = null; LB.pickOpen = false; return loadProfile();
  }).then(function () { done(); toast('✔ اتحفظت العمالة', 3000); if (S.view === 'labor') render(); }).catch(function (e) { if (S.view === 'labor' && LB.data) laborRR(); fail(e); });
}

// ---------- كشف الشهر ----------
function laborMonth() {
  LB.month = LB.month || today().slice(0, 7);
  var pid = LB.pid, m = LB.month, to = ymd(new Date(+m.slice(0, 4), +m.slice(5, 7), 0));
  if (!LB.rep) {
    busy('بحمّل الكشف…');
    return SB.rpc('labor_range', { p_project: pid, p_from: m + '-01', p_to: to }).then(function (r) { done(); if (LB.pid !== pid || LB.month !== m) return; LB.rep = r || []; if (S.view === 'labor') renderLabor(); }).catch(fail);
  }
  var by = laborSum(LB.rep), sum = function (k) { return by.reduce(function (n, w) { return n + w[k]; }, 0); };
  $('lbBody').innerHTML = '<div class="card"><label style="margin-top:0">الشهر</label><input type="month" value="' + m + '" max="' + today().slice(0, 7) + '" onchange="LB.month=this.value||today().slice(0,7);LB.rep=null;renderLabor()">' +
    (laborPast(pid) ? '<div class="muted" style="margin-top:8px">عمالة النهارده بتظهر لمدير المشروع ومسؤول التسجيل بس.</div>' : '') +
    '<div class="rep-stats"><div><b>' + LB.rep.length + '</b>يوم اتسجّل</div><div><b>' + by.length + '</b>عامل</div><div><b>' + sum('days') + '</b>يوم عمل</div><div><b>' + sum('nights') + '</b>سهرة</div></div>' +
    (LB.rep.length ? '<button class="btn block" onclick="laborXlsx()">⬇ <span>تحميل الكشف (Excel)</span></button>' : '') + '</div>' +
    (by.length ? '<div class="table-wrap"><table><tr><th>العامل</th><th>المهنة</th><th>عدد الأيام</th><th>عدد السهرات</th></tr>' + by.map(function (w) { return '<tr><td class="nt"><b>' + esc(w.n) + '</b>' + (w.c ? ' <small class="muted">' + esc(w.c) + '</small>' : '') + '</td><td>' + esc(w.j || '—') + '</td><td>' + w.days + '</td><td>' + w.nights + '</td></tr>'; }).join('') + '</table></div>' : '<div class="empty">مفيش عمالة متسجلة في الشهر ده.</div>') +
    LB.rep.slice().reverse().map(function (d) { return '<div class="list-item" style="margin-top:8px"' + (laborPast(pid) ? '' : ' onclick="if(laborLeave()){LB.tab=\'day\';LB.day=\'' + d.day + '\';LB.data=null;renderLabor()}"') + '><b class="grow">' + fmtDate(d.day) + '</b><span class="chip">' + d.workers.length + ' عامل</span></div>'; }).join('');
}
/** قيمة اليوم: كامل 1، ونص يوم 0.5. العمالة القديمة (من غير d و s) بتتحسب يوم كامل. */
function laborVal(w) { return w.h ? 0.5 : w.d !== false ? 1 : 0; }
/** تجميع الشهر. */
function laborSum(rep) {
  var l = []; rep.forEach(function (d) { d.workers.forEach(function (w) {
    var x = l.filter(function (y) { return laborSame(y, w); })[0]; if (!x) l.push(x = { n: w.n, j: '', c: '', days: 0, nights: 0 });
    x.days += laborVal(w); if (w.s) x.nights++; if (w.j) x.j = w.j; if (w.c) x.c = w.c;
  }); });
  return l.sort(function (a, b) { return b.days - a.days || b.nights - a.nights || a.n.localeCompare(b.n, 'ar'); });
}
function laborXlsx() {
  var p = laborProjects().filter(function (x) { return x.id === LB.pid; })[0] || {}, by = laborSum(LB.rep), det = [['التاريخ', 'العامل', 'الكود', 'المهنة', 'اليوم', 'سهرة', 'ملاحظات', 'سجّلها']];
  LB.rep.forEach(function (d) { if (!d.workers.length) det.push([d.day, 'مفيش عمالة', '', '', '', '', d.note || '', d.by || '']); d.workers.forEach(function (w) { det.push([d.day, w.n, w.c || '', w.j || '', laborVal(w), w.s ? 1 : 0, d.note || '', d.by || '']); }); });
  saveFile(xlsxBlob([{ name: 'الملخص', rows: [['كشف العمالة — ' + p.name], ['شهر ' + LB.month], [], ['العامل', 'الكود', 'المهنة', 'عدد الأيام', 'عدد السهرات']].concat(by.map(function (w) { return [w.n, w.c, w.j, w.days, w.nights]; })), heads: [0, 3], widths: [32, 12, 18, 12, 13] },
    { name: 'التفاصيل', rows: det, heads: [0], widths: [13, 32, 12, 18, 10, 8, 30, 24] }]), 'كشف العمالة ' + safeFile(p.name) + ' ' + LB.month + '.xlsx');
}
function safeFile(s) { return String(s || '').replace(/[\/\\:*?"<>|]+/g, '-'); }

// ================= قايمة عمال الشركة (الـ Super Admin ومدير الموارد البشرية) =================
function cwNew() { return { list: null, q: '', edit: null, imp: null, proj: '', trade: '', at: null, projs: [] }; }
var CW = cwNew();
/** العامل مالوش مشروع ثابت: بنعرف مشروعاته من عمالة آخر 90 يوم. at = {اسم العامل: [{c, id, name}]} */
function cwSites() {
  var cw = CW; if (cw.at || cw.atLoad) return; cw.atLoad = true;
  laborAll(addDays(today(), -90), today()).then(function (ps) {
    cw.at = {}; cw.projs = [];
    ps.forEach(function (p) { var l = laborSum(p.days); if (l.length) cw.projs.push({ id: p.id, name: p.name }); l.forEach(function (w) { var k = boqNorm(w.n); (cw.at[k] = cw.at[k] || []).push({ c: w.c, id: p.id, name: p.name }); }); });
    if (CW === cw && $('cwFlt')) { $('cwFlt').innerHTML = cwFltHtml(); cwDraw(); }
  }).catch(function (e) { cw.at = {}; if (/^AUTH:/.test(e.message)) fail(e); });
}
function cwAt(w) { return (CW.at && CW.at[boqNorm(w.n)] || []).filter(function (x) { return !x.c || !w.c || x.c === w.c; }); }
function cwFltHtml() {
  var tr = {}; CW.list.forEach(function (w) { if (w.j) tr[w.j] = 1; });
  return '<div><label>المشروع</label><select data-q onchange="CW.proj=this.value;cwDraw()">' + fltOpt('', 'كل المشروعات', CW.proj) + CW.projs.map(function (p) { return fltOpt(p.id, p.name, CW.proj, true); }).join('') + '</select></div>' +
    '<div><label>المهنة</label><select data-q onchange="CW.trade=this.value;cwDraw()">' + fltOpt('', 'كل المهن', CW.trade) + Object.keys(tr).sort().map(function (t) { return fltOpt(t, t, CW.trade, true); }).join('') + '</select></div>';
}
function renderWorkers() {
  if (!SB.signedIn() || !hrP('work')) { $('app').innerHTML = '<div class="empty">قايمة العمال للـ Super Admin ومدير الموارد البشرية بس.</div>'; return; }
  if (!CW.list) { $('app').innerHTML = ''; busy(); return SB.rpc('company_workers_list').then(function (l) { CW.list = l || []; done(); if (S.view === 'workers') renderWorkers(); }).catch(fail); }
  var e = CW.edit || { n: '', j: '', c: '' }, i = CW.imp, can = hrP('work', 2), h = hrTabs() + (!can ? '' : '<div class="card"><h2>رفع شيت العمال</h2><div class="muted">ملف Excel فيه عمود «الاسم»، ومعاه «المهنة» و«الكود» لو موجودين. الرفع بيضيف ويحدّث، وما بيمسحش حد.</div>' +
    (i ? '<div class="alert ok" style="margin-top:10px"><span>اتقرا من الشيت</span>: <b>' + i.length + '</b></div><div class="table-wrap"><table><tr><th>الاسم</th><th>المهنة</th><th>الكود</th></tr>' + i.slice(0, 5).map(function (w) { return '<tr class="nt"><td>' + esc(w.n) + '</td><td>' + esc(w.j || '—') + '</td><td>' + esc(w.c || '—') + '</td></tr>'; }).join('') + '</table></div>' +
        (i.length > 5 ? '<div class="muted">دول أول 5 أسماء للمراجعة.</div>' : '') + '<div class="row" style="margin-top:8px"><button class="btn grow" onclick="cwImport()">حفظ في القايمة</button><button class="btn secondary" onclick="CW.imp=null;renderWorkers()">إلغاء</button></div>'
      : '<div class="row" style="margin-top:10px"><label class="btn grow" style="margin:0;text-align:center">اختار ملف Excel<input type="file" accept=".xlsx" class="hide" data-q onchange="cwFile(this)"></label><button class="btn ghost" onclick="cwSample()">نموذج فاضي</button></div>') + '</div>' +
    '<div class="card emp"><h3>' + (e.id ? 'تعديل عامل' : 'إضافة عامل') + '</h3><form onsubmit="cwSave();return false"><label>اسم العامل</label><input id="cw_n" data-q maxlength="80" autocomplete="off" value="' + esc(e.n) + '"><div class="emp-two"><div><label>المهنة</label><input id="cw_j" data-q list="cw_cr" maxlength="40" autocomplete="off" value="' + esc(e.j) + '"></div><div><label>الكود (اختياري)</label><input id="cw_c" data-q dir="ltr" maxlength="30" autocomplete="off" value="' + esc(e.c) + '"></div></div>' + craftsList('cw_cr') +
    '<div class="row" style="margin-top:10px"><button class="btn grow" type="submit">حفظ</button>' + (e.id ? '<button class="btn secondary" type="button" onclick="CW.edit=null;renderWorkers()">إلغاء</button>' : '') + '</div></form></div>') +
    '<div class="card"><h2>عمال الشركة (' + CW.list.length + ')</h2><input data-q type="search" aria-label="ابحث بالاسم أو المهنة" placeholder="🔍 ابحث بالاسم أو المهنة" value="' + esc(CW.q) + '" oninput="CW.q=this.value;cwDraw()"><div class="emp-two" id="cwFlt">' + cwFltHtml() + '</div><div class="muted" style="margin-top:6px">مشروع العامل بيتعرف من كشوف العمالة في آخر 90 يوم.</div><div id="cwCount" class="muted"></div><div id="cwList"></div></div>';
  $('app').innerHTML = h; cwDraw(); cwSites();
}
function cwDraw() {
  var l = workersFind(CW.list, CW.q).filter(function (w) { return (!CW.trade || w.j === CW.trade) && (!CW.proj || cwAt(w).some(function (x) { return x.id === CW.proj; })); });
  $('cwCount').innerHTML = CW.q || CW.proj || CW.trade ? '<span>النتيجة</span>: <b>' + l.length + '</b>' : '';
  $('cwList').innerHTML = l.slice(0, 100).map(function (w) {
    return '<div class="lb-w"><div class="grow"><b class="nt">' + esc(w.n) + '</b>' + (w.active ? '' : ' <span class="chip warn">موقوف</span>') + workerSub(w) + cwAt(w).map(function (x) { return '<small>🏗 <span class="nt">' + esc(x.name) + '</span></small>'; }).join('') + '</div>' + (hrP('work', 2) ? '<button class="btn ghost small" onclick="cwEdit(' + (+w.id) + ')">تعديل</button><button class="btn secondary small" onclick="cwActive(' + (+w.id) + ')">' + (w.active ? 'إيقاف' : 'تشغيل') + '</button>' : '') + '</div>';
  }).join('') + (l.length > 100 ? '<div class="muted">ظاهر أول 100. ابحث بالاسم علشان توصل للباقي.</div>' : '') || '<div class="muted" style="margin-top:8px">' + (CW.list.length ? 'مفيش عامل بالبحث ده.' : 'القايمة لسه فاضية.') + '</div>';
}
function cwGet(id) { return Object.assign({}, CW.list.filter(function (w) { return +w.id === id; })[0]); }
function cwEdit(id) { CW.edit = cwGet(id); renderWorkers(); $('cw_n').focus(); }
/** يحفظ ويجيب القايمة من تاني. بيرجّع true لو اتحفظ. */
function cwPut(w) {
  busy('بحفظ…');
  return SB.rpc('set_company_worker', { p_id: w.id || null, p_name: w.n, p_trade: w.j, p_code: w.c, p_active: w.active }).then(function () { return SB.rpc('company_workers_list'); })
    .then(function (l) { CW.list = l || []; done(); toast('✔ اتحفظ', 2000); return true; }).catch(function (e) { fail(e); return false; });
}
function cwSave() {
  var w = Object.assign({ active: true }, CW.edit, { n: $('cw_n').value.replace(/\s+/g, ' ').trim(), j: $('cw_j').value.trim(), c: $('cw_c').value.trim() });
  if (!w.n) { $('cw_n').focus(); return toast('اكتب اسم العامل', 2500); }
  cwPut(w).then(function (ok) { if (ok) { CW.edit = null; if (S.view === 'workers') renderWorkers(); } });
}
function cwActive(id) { var w = cwGet(id); w.active = !w.active; cwPut(w).then(function (ok) { if (ok && $('cwList')) cwDraw(); }); }
function cwSample() { saveFile(xlsxBlob([{ name: 'العمال', rows: [['الاسم', 'المهنة', 'الكود']], heads: [0], widths: [34, 20, 14] }]), 'نموذج عمال الشركة.xlsx'); }
/** يلاقي صف العناوين في أول 20 صف من أي ورقة، وياخد الاسم والمهنة والكود بس. باقي الأعمدة ما بتتاخدش. */
function cwParse(sheets) {
  var N = /^((ال)?اسم( .*)?|(ال)?اسماء( .*)?|name)$/i, J = /مهن|وظيف|حرف|صنع|تخصص|trade|job/i, C = /^((ال)?كود|code)/i;
  for (var s = 0; s < sheets.length; s++) for (var r = 0; r < Math.min(20, sheets[s].length); r++) {
    var hd = sheets[s][r].map(boqNorm), at = function (re) { for (var i = 0; i < hd.length; i++) if (hd[i] && re.test(hd[i])) return i; return -1; }, n = at(N), j = at(J), c = at(C);
    if (n < 0) continue;
    var seen = {}, out = [], get = function (row, i, m) { return i < 0 ? '' : String(row[i] || '').replace(/\s+/g, ' ').trim().slice(0, m); };
    sheets[s].slice(r + 1).forEach(function (row) {
      var w = { n: get(row, n, 80), j: get(row, j, 40), c: get(row, c, 30) }, k = w.c ? 'c' + w.c.toLowerCase() : 'n' + boqNorm(w.n);
      if (!/[A-Za-zء-ي]/.test(w.n) || seen[k]) return;
      seen[k] = 1; out.push(w);
    });
    if (out.length) return out;
  }
  throw new Error('ما لقيتش عمود اسمه «الاسم» في الشيت. اكتب «الاسم» فوق عمود الأسماء وارفعه تاني.');
}
function cwFile(input) {
  var f = input.files[0]; if (!f) return; busy('بقرا الشيت…');
  f.arrayBuffer().then(xlsxRead).then(function (s) { CW.imp = cwParse(s); done(); renderWorkers(); }).catch(function (e) { input.value = ''; done(); alert(e.message); });
}
function cwImport() {
  var r; busy('بحفظ…');
  SB.rpc('import_company_workers', { p_rows: CW.imp }).then(function (x) { r = x; return SB.rpc('company_workers_list'); })
    .then(function (l) { CW.list = l || []; CW.imp = null; done(); toast('✔ جديد: ' + r.added + ' · اتحدّث: ' + r.updated, 4000); if (S.view === 'workers') renderWorkers(); }).catch(fail);
}
