/**
 * العمالة اليومية: مدير المشروع بيسجّل كل يوم أسماء العمال الموجودين في موقعه، ومدير القطاع والموارد البشرية بيشوفوا ويحمّلوا التقرير.
 * ومعاها المسميات الوظيفية. القواعد الحقيقية على السيرفر (supabase/phase5_labor_titles.sql).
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
var LB = { pid: '', day: '', data: null, list: [], note: '', dirty: false, tab: 'day', rep: null, month: '' };
function myManaged() { return PROF && PROF.status === 'active' ? (PROF.projects || []).filter(function (p) { return p.role === 'manager'; }) : []; }
function laborViewer() { return SB.signedIn() && (sectorHead() || adminDepts().indexOf('hr') >= 0); }
function canLabor() { return SB.signedIn() && !!PROF && (myManaged().length > 0 || laborViewer()); }
function laborRuns(pid) { return myManaged().some(function (p) { return p.id === pid; }); }
/** مهمة النهارده في الرئيسية: المشروعات اللي لسه ما اتسجّلتش عمالتها. */
function laborTaskHtml() {
  var l = PROF && PROF.status === 'active' && PROF.labor_due || [];
  return l.map(function (p) {
    return '<button class="task" onclick="openLabor(\'' + esc(p.id) + '\')"><span class="dept-ic">' + ic('helmet') + '</span><span class="grow"><b>مهمة النهارده: سجّل العمالة</b><span class="nt">' + esc(p.name) + '</span></span><span>←</span></button>';
  }).join('');
}
function openLabor(pid) { if (!laborLeave()) return; LB = { pid: pid || '', day: today(), data: null, list: [], note: '', dirty: false, tab: 'day', rep: null, month: today().slice(0, 7) }; S.from = S.view === 'hr' || S.view === 'home' || S.view === 'teams' ? S.view : S.from; S.view = 'labor'; render(); }
function laborLeave() { if (!LB.dirty) return true; if (!confirm('فيه أسماء لسه ما اتحفظتش. تسيبها؟')) return false; LB.dirty = false; return true; }
/** السيرفر بيرجّع المشروعات اللي اتعيّن عليها حد بس. مدير القطاع والـ Super Admin بنكمّلهم بباقي المشروعات، واللي من غير مدير في الآخر. */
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
  if (!canLabor()) { $('app').innerHTML = '<div class="empty">تسجيل العمالة لمديرين المشروعات بس.</div>'; return; }
  if (laborViewer() && !LB.projects) {
    $('app').innerHTML = ''; busy();
    return laborLoadProjects().then(function (l) { LB.projects = l; done(); if (S.view === 'labor') renderLabor(); }).catch(fail);
  }
  var ps = laborViewer() ? LB.projects : myManaged();
  if (!ps.length) { $('app').innerHTML = '<div class="empty">لسه مفيش مشروعات ليها مدير مشروع. حدّد مدير لكل مشروع من «التعيين على المشروعات».</div>'; return; }
  if (!ps.some(function (p) { return p.id === LB.pid; })) LB.pid = (ps.filter(function (p) { return laborRuns(p.id); })[0] || ps[0]).id;
  var h = '<div class="card"><label style="margin-top:0">المشروع</label><select class="nt" aria-label="المشروع" onchange="if(laborLeave()){LB.pid=this.value;LB.data=null;LB.rep=null}renderLabor()">' + ps.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === LB.pid ? ' selected' : '') + '>' + esc(p.name) + (p.noMgr ? ' — لسه من غير مدير' : '') + '</option>'; }).join('') + '</select>' +
    (ps.some(function (p) { return p.id === LB.pid && p.noMgr; }) ? '<div class="alert warn"><span>المشروع ده لسه مالوش مدير.</span> <span>مدير المشروع هو اللي بيسجّل العمالة.</span> <button class="btn small" onclick="if(laborLeave())go(\'assign\')">تحديد المدير</button></div>' : '') + '</div>' +
    '<div class="tabs">' + [['day', 'عمالة اليوم'], ['month', 'كشف الشهر']].map(function (t) { return '<button class="' + (LB.tab === t[0] ? 'on' : '') + '" onclick="LB.tab=\'' + t[0] + '\';renderLabor()">' + t[1] + '</button>'; }).join('') + '</div><div id="lbBody"></div>';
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
      LB.data = d; LB.list = (d.workers || []).map(function (w) { return { n: w.n, j: w.j || '' }; }); LB.note = d.note || ''; LB.dirty = false; renderLabor();
    }).catch(fail);
  }
  var d = LB.data, run = laborRuns(LB.pid), open = run && LB.day <= today() && LB.day >= addDays(today(), -7), isToday = LB.day === today();
  var h = '<div class="card"><div class="row"><button class="round" aria-label="اليوم اللي قبله" onclick="laborGo(-1)">' + ic(I18N.lang === 'en' ? 'left' : 'right') + '</button><input type="date" class="grow" aria-label="التاريخ" max="' + today() + '" value="' + LB.day + '" onchange="if(this.value&&laborLeave()){LB.day=this.value;LB.data=null}renderLabor()">' +
    '<button class="round" aria-label="اليوم اللي بعده"' + (isToday ? ' disabled style="opacity:.4"' : '') + ' onclick="laborGo(1)">' + ic(I18N.lang === 'en' ? 'right' : 'left') + '</button></div>' +
    (d.saved ? '<div class="alert ok">✔ <span>اتسجّلت</span> · <span class="nt">' + esc(d.by || '') + '</span> · <span dir="ltr">' + new Date(d.at).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) + '</span></div>' : '<div class="alert warn">' + (isToday ? 'عمالة النهارده لسه ما اتسجّلتش.' : 'اليوم ده ما اتسجّلتش عمالته.') + '</div>') + '</div>';
  if (open) {
    var on = {}; LB.list.forEach(function (w) { on[boqNorm(w.n)] = 1; });
    var known = (d.known || []).filter(function (w) { return !on[boqNorm(w.n)]; });
    h += '<div class="card"><h2>الموجودين في الموقع (' + LB.list.length + ')</h2>' +
      (known.length ? '<div class="muted">دوس على اسم العامل اللي حضر:</div><div style="margin:4px 0 8px">' + known.map(function (w, i) { return '<button class="chip tog nt" onclick="laborAddKnown(' + i + ')">+ ' + esc(w.n) + (w.j ? ' <small class="muted">' + esc(w.j) + '</small>' : '') + '</button>'; }).join('') + '</div>' +
        '<button class="btn ghost small" style="margin-bottom:8px" onclick="laborAddAll()">ضيف الكل</button>' : '') +
      '<form class="row" onsubmit="laborAdd();return false"><input data-q id="lb_n" class="grow" maxlength="80" placeholder="اسم العامل" autocomplete="off"><input data-q id="lb_j" list="lb_crafts" style="width:120px" maxlength="40" placeholder="المهنة" autocomplete="off"><datalist id="lb_crafts">' + CRAFTS.map(function (c) { return '<option value="' + c + '">'; }).join('') + '</datalist><button class="btn secondary" type="submit">إضافة</button></form>' +
      '<div style="margin-top:10px">' + (LB.list.map(function (w, i) {
        return '<div class="bq-i" style="padding:8px 2px;align-items:center"><span class="muted">' + (i + 1) + '</span><b class="t nt">' + esc(w.n) + '</b>' + (w.j ? '<span class="chip">' + esc(w.j) + '</span>' : '') + '<button class="btn ghost small" aria-label="حذف" onclick="LB.list.splice(' + i + ',1);LB.dirty=true;renderLabor()">✕</button></div>';
      }).join('') || '<div class="muted">لسه مفيش أسماء.</div>') + '</div>' +
      '<label>ملاحظات (اختياري)</label><textarea data-q maxlength="500" oninput="LB.note=this.value;LB.dirty=true">' + esc(LB.note) + '</textarea>' +
      '<button class="btn block" style="margin-top:10px" onclick="laborSave()">✔ <span>' + (LB.list.length ? 'حفظ العمالة' : 'مفيش عمالة في اليوم ده') + '</span></button></div>';
  } else {
    h += '<div class="card"><h2>الموجودين في الموقع (' + LB.list.length + ')</h2>' + (LB.list.map(function (w, i) { return '<div class="bq-i" style="padding:8px 2px"><span class="muted">' + (i + 1) + '</span><b class="t nt">' + esc(w.n) + '</b>' + (w.j ? '<span class="chip">' + esc(w.j) + '</span>' : '') + '</div>'; }).join('') || '<div class="muted">' + (d.saved ? 'اتسجّل إن مفيش عمالة.' : 'مفيش أسماء متسجلة.') + '</div>') +
      (LB.note ? '<div class="muted" style="margin-top:8px">' + esc(LB.note) + '</div>' : '') + (run ? '<div class="muted" style="margin-top:8px">التسجيل والتعديل لآخر 7 أيام بس.</div>' : '') + '</div>';
  }
  $('lbBody').innerHTML = h;
}
function laborGo(n) { if (!laborLeave()) return; var d = addDays(LB.day, n); if (d > today()) return; LB.day = d; LB.data = null; renderLabor(); }
function laborPut(n, j) {
  n = String(n || '').replace(/\s+/g, ' ').trim(); if (!n) return false;
  if (LB.list.some(function (w) { return boqNorm(w.n) === boqNorm(n); })) { toast('الاسم ده موجود في القايمة', 2500); return false; }
  LB.list.push({ n: n, j: String(j || '').trim() }); LB.dirty = true; return true;
}
function laborRR() { var y = window.scrollY; renderLabor(); window.scrollTo(0, y); }
function laborAdd() { if (laborPut($('lb_n').value, $('lb_j').value)) { laborRR(); $('lb_n').focus(); } }
function laborKnownLeft() { var on = {}; LB.list.forEach(function (w) { on[boqNorm(w.n)] = 1; }); return (LB.data.known || []).filter(function (w) { return !on[boqNorm(w.n)]; }); }
function laborAddKnown(i) { var w = laborKnownLeft()[i]; if (w && laborPut(w.n, w.j)) laborRR(); }
function laborAddAll() { laborKnownLeft().forEach(function (w) { laborPut(w.n, w.j); }); laborRR(); }
function laborSave() {
  if ($('lb_n') && $('lb_n').value.trim() && !laborPut($('lb_n').value, $('lb_j').value)) return;
  if (!LB.list.length && !confirm('تسجّل إن مفيش عمالة في الموقع اليوم ده؟')) return renderLabor();
  busy('بحفظ العمالة…');
  SB.rpc('save_labor', { p_project: LB.pid, p_day: LB.day, p_workers: LB.list, p_note: LB.note }).then(function () {
    LB.dirty = false; LB.data = null; LB.rep = null; return loadProfile();
  }).then(function () { done(); toast('✔ اتحفظت العمالة', 3000); if (S.view === 'labor') render(); }).catch(fail);
}
function laborMonth() {
  LB.month = LB.month || today().slice(0, 7);
  var pid = LB.pid, m = LB.month, to = ymd(new Date(+m.slice(0, 4), +m.slice(5, 7), 0));
  if (!LB.rep) {
    busy('بحمّل الكشف…');
    return SB.rpc('labor_range', { p_project: pid, p_from: m + '-01', p_to: to }).then(function (r) { done(); if (LB.pid !== pid || LB.month !== m) return; LB.rep = r || []; if (S.view === 'labor') renderLabor(); }).catch(fail);
  }
  var by = laborSum(LB.rep), total = LB.rep.reduce(function (n, d) { return n + d.workers.length; }, 0);
  $('lbBody').innerHTML = '<div class="card"><label style="margin-top:0">الشهر</label><input type="month" value="' + m + '" max="' + today().slice(0, 7) + '" onchange="LB.month=this.value||today().slice(0,7);LB.rep=null;renderLabor()">' +
    '<div class="rep-stats"><div><b>' + LB.rep.length + '</b>يوم اتسجّل</div><div><b>' + by.length + '</b>عامل</div><div><b>' + total + '</b>يومية</div></div>' +
    (LB.rep.length ? '<button class="btn block" onclick="laborXlsx()">⬇ <span>تحميل الكشف (Excel)</span></button>' : '') + '</div>' +
    (by.length ? '<div class="table-wrap"><table><tr><th>العامل</th><th>المهنة</th><th>عدد الأيام</th></tr>' + by.map(function (w) { return '<tr><td class="nt"><b>' + esc(w.n) + '</b></td><td>' + esc(w.j || '—') + '</td><td>' + w.days + '</td></tr>'; }).join('') + '</table></div>' : '<div class="empty">مفيش عمالة متسجلة في الشهر ده.</div>') +
    LB.rep.slice().reverse().map(function (d) { return '<div class="list-item" style="margin-top:8px" onclick="if(laborLeave()){LB.tab=\'day\';LB.day=\'' + d.day + '\';LB.data=null;renderLabor()}"><b class="grow">' + fmtDate(d.day) + '</b><span class="chip">' + d.workers.length + ' عامل</span></div>'; }).join('');
}
function laborSum(rep) {
  var m = {}; rep.forEach(function (d) { d.workers.forEach(function (w) { var k = boqNorm(w.n); m[k] = m[k] || { n: w.n, j: '', days: 0 }; m[k].days++; if (w.j) m[k].j = w.j; }); });
  return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.days - a.days || a.n.localeCompare(b.n, 'ar'); });
}
function laborXlsx() {
  var p = (laborViewer() ? LB.projects : myManaged()).filter(function (x) { return x.id === LB.pid; })[0] || {}, by = laborSum(LB.rep), det = [['التاريخ', 'العامل', 'المهنة', 'ملاحظات', 'سجّلها']];
  LB.rep.forEach(function (d) { if (!d.workers.length) det.push([d.day, 'مفيش عمالة', '', d.note || '', d.by || '']); d.workers.forEach(function (w) { det.push([d.day, w.n, w.j || '', d.note || '', d.by || '']); }); });
  saveFile(xlsxBlob([{ name: 'الملخص', rows: [['كشف العمالة — ' + p.name], ['شهر ' + LB.month], [], ['العامل', 'المهنة', 'عدد الأيام']].concat(by.map(function (w) { return [w.n, w.j, w.days]; })), heads: [0, 3], widths: [32, 18, 12] },
    { name: 'التفاصيل', rows: det, heads: [0], widths: [13, 32, 18, 30, 24] }]), 'كشف العمالة ' + safeFile(p.name) + ' ' + LB.month + '.xlsx');
}
function safeFile(s) { return String(s || '').replace(/[\/\\:*?"<>|]+/g, '-'); }
