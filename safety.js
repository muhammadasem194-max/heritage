/**
 * المخالفات والجزاءات:
 *   مسؤول السيفتي (واحد لكل مشروع) بيصوّر المخالفة ويختار المسؤول عنها ← مدير المشروع يوافق ← المخالف يوصله إشعار.
 *   مدير المشروع يقدر يسجّل مخالفة بنفسه، وبتتعتمد على طول (هو صاحب الموافقة).
 *   الخانة بتظهر لمدير المشروع ومسؤول السيفتي ورئيس القطاع بس. غيرهم بيفتح اللي يخصه من الإشعار.
 *   الجزاء: مدير المشروع لأي حد في مشروعه، ورئيس القطاع لأي حد في إداراته.
 * القواعد الحقيقية على السيرفر (supabase/phase12_safety.sql). الصور في فولدر المشروع، وبترفع في الخلفية من upload.js.
 */
var SAFETY_FOLDER = '98 - السيفتي';
var SF_TYPES = ['عدم ارتداء الخوذة', 'عدم ارتداء حزام الأمان', 'عدم ارتداء حذاء السلامة', 'عدم ارتداء السترة العاكسة', 'شغل على سقالة غير آمنة', 'شغل كهرباء من غير تأمين', 'عدم تأمين منطقة الشغل', 'مخلفات أو خامات في ممرات الموقع', 'تدخين في مكان ممنوع'];
var SF_ACTS = [['warn', 'إنذار'], ['days', 'خصم أيام'], ['money', 'خصم مبلغ']];
var SF_ST = { pending: ['مستنية الموافقة', 'warn'], approved: ['اتوافق عليها', 'stage-after'], rejected: ['اترفضت', ''], cancelled: ['ملغي', ''] };
function sfNew() { return { data: null, month: today().slice(0, 7), proj: '', kind: '', form: null, people: {}, projects: null, leadOpen: false, leadPid: '' }; }
var SF = {};

// ---------- مين يعمل إيه ----------
function sfHr() { return isSuper() || adminDepts().indexOf('hr') >= 0; }
/** مشروعات أنا مسؤول السيفتي فيها. */
function sfSafe() { var l = PROF && PROF.status === 'active' && PROF.safety_lead || []; return (PROF && PROF.projects || []).filter(function (p) { return l.indexOf(p.id) >= 0; }); }
/** مشروعات أقدر أوافق وأسجّل جزاءات فيها. */
function sfRuns() { return !SB.signedIn() || !PROF || PROF.status !== 'active' ? [] : sectorHead() ? SF.projects || [] : (PROF.projects || []).filter(function (p) { return p.role === 'manager'; }); }
function canCases() { return SB.signedIn() && !!PROF && PROF.status === 'active' && (sectorHead() || sfSafe().length > 0 || sfRuns().length > 0); }
/** أنا مدير المشروع ده نفسه؟ مخالفتي بتتعتمد على طول. */
function sfBoss(pid) { return (PROF && PROF.status === 'active' && PROF.projects || []).some(function (p) { return p.id === pid && p.role === 'manager'; }); }
/** مشروعات أقدر أسجّل مخالفة فيها: مسؤول السيفتي، أو مدير المشروع. */
function sfRec() { var s = sfSafe(); return (PROF && PROF.projects || []).filter(function (p) { return sfBoss(p.id) || s.indexOf(p) >= 0; }); }
function caseTaskHtml() {
  var n = SB.signedIn() && PROF && PROF.status === 'active' && PROF.cases_due || 0;
  return n ? '<button class="task" onclick="go(\'safety\')"><span class="dept-ic">' + ic('vest') + '</span><span class="grow"><b>مخالفات سيفتي مستنية موافقتك</b><span class="nt">' + n + '</span></span><span>←</span></button>' : '';
}
function openSafety(pid, from) { var f = SF.form; SF = sfNew(); SF.form = f || null; SF.proj = pid || ''; S.from = from || S.from || ''; S.view = 'safety'; render(); }
function sfRR() { var y = window.scrollY; renderSafety(); window.scrollTo(0, y); }
function sfUid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
  return Array.prototype.map.call(b, function (x, i) { return ([4, 6, 8, 10].indexOf(i) >= 0 ? '-' : '') + pad(x.toString(16), 2); }).join('');
}
function sfAct(c) { return c.action === 'warn' ? 'إنذار' : c.action === 'days' ? 'خصم ' + (+c.amount) + ' يوم' : c.action === 'money' ? 'خصم ' + (+c.amount).toLocaleString('en-US') + ' جنيه' : ''; }

// ---------- الصفحة ----------
function renderSafety() {
  if (!canNotif()) { $('app').innerHTML = '<div class="empty">الصفحة دي لحسابات إيميلات الشركة.</div>'; return; }
  if (!SF.people) SF = sfNew();
  if (SF.form) return sfFormDraw();
  if (!SF.data || sectorHead() && !SF.projects) {
    var sf = SF, m = SF.month; $('app').innerHTML = ''; busy();
    return Promise.all([SB.rpc('cases_list', { p_from: m + '-01', p_to: ymd(new Date(+m.slice(0, 4), +m.slice(5, 7), 0)) }), sectorHead() ? laborLoadProjects() : null]).then(function (r) {
      done(); if (SF !== sf || SF.month !== m) return; SF.data = r[0] || []; SF.projects = r[1]; if (S.view === 'safety' && !SF.form) sfRR();
    }).catch(fail);
  }
  var runs = sfRuns(), safe = sfRec(), all = canCases() || sfHr(), ps = {}, h = '';
  if (safe.length || runs.length) h += '<div class="card"><div class="row">' + (safe.length ? '<button class="btn grow" onclick="sfForm(\'violation\')">📷 <span>تسجيل مخالفة</span></button>' : '') +
    (runs.length ? '<button class="btn ' + (safe.length ? 'secondary ' : '') + 'grow" onclick="sfForm(\'penalty\')">تسجيل جزاء</button>' : '') + '</div>' + (runs.length ? sfLeadHtml(runs) : '') + '</div>';
  SF.data.forEach(function (c) { if (c.project) ps[c.project] = c.project_name; });
  runs.concat(safe).forEach(function (p) { ps[p.id] = p.name; });
  if (SF.proj && !ps[SF.proj]) SF.proj = '';
  var pl = Object.keys(ps).sort(function (a, b) { return ps[a].localeCompare(ps[b], 'ar'); });
  h += '<div class="card"><div class="emp-two"><div><label style="margin-top:0">الشهر</label><input type="month" data-q max="' + today().slice(0, 7) + '" value="' + SF.month + '" onchange="SF.month=this.value||today().slice(0,7);SF.data=null;sfRR()"></div>' +
    '<div><label style="margin-top:0">النوع</label><select data-q onchange="SF.kind=this.value;sfRR()">' + fltOpt('', 'الكل', SF.kind) + fltOpt('violation', 'مخالفات السيفتي', SF.kind) + fltOpt('penalty', 'الجزاءات', SF.kind) + '</select></div></div>' +
    (all && pl.length > 1 ? '<label>المشروع</label><select data-q onchange="SF.proj=this.value;sfRR()">' + fltOpt('', 'كل المشروعات', SF.proj) + pl.map(function (p) { return fltOpt(p, ps[p], SF.proj, true); }).join('') + '</select>' : '') + '</div>';
  h += upMine().filter(function (j) { return j.kind === 'safety'; }).map(function (j) { return '<div class="entry"><div class="row"><b class="grow nt">' + esc(j.label) + '</b><span class="chip warn">' + (j.failed ? '⚠ ما اتبعتتش' : '⬆ بتترفع') + '</span></div><div class="muted">' + (sfBoss(j.pid) ? 'هتتسجّل أول ما الصور تترفع.' : 'هتوصل لمدير المشروع أول ما الصور تترفع.') + '</div></div>'; }).join('');
  var l = SF.data.filter(function (c) { return (!SF.kind || c.kind === SF.kind) && (!SF.proj || c.project === SF.proj); });
  var due = l.filter(function (c) { return c.can_decide; }), rest = l.filter(function (c) { return !c.can_decide; });
  if (due.length) h += '<h3 class="section-head"><span>مستنية موافقتك</span> (' + due.length + ')</h3>' + due.map(sfCard).join('');
  h += (due.length && rest.length ? '<h3 class="section-head">الباقي</h3>' : '') + rest.map(sfCard).join('');
  if (!l.length) h += '<div class="empty">مفيش مخالفات ولا جزاءات في الشهر ده.</div>';
  $('app').innerHTML = h; sfPics();
}
function sfCard(c) {
  var st = SF_ST[c.status], pen = c.kind === 'penalty', i = SF.data.indexOf(c), seePics = canDept('projects') || canDept('docs');
  return '<div class="entry"><div class="row"><div class="grow"><b class="nt">' + esc(c.name) + '</b>' + (c.on_me ? ' <span class="chip on">عليك</span>' : '') + (c.worker ? ' <small class="muted nt">' + esc(c.worker.j || '') + (c.worker.c ? ' · ' + esc(c.worker.c) : '') + '</small>' : '') + '</div>' +
    '<span class="chip' + (pen ? ' sel' : '') + '">' + (pen ? 'جزاء' : 'مخالفة سيفتي') + '</span></div>' +
    '<div style="margin:4px 0"><span class="nt">' + esc(c.title) + '</span></div>' + (c.note ? '<div class="muted nt" style="white-space:pre-line">' + esc(c.note) + '</div>' : '') +
    '<div>' + (pen ? '<span class="chip stage-during">' + (c.action === 'warn' ? 'إنذار' : '<span>خصم</span> <span>' + (+c.amount).toLocaleString('en-US') + '</span> <span>' + (c.action === 'days' ? 'يوم' : 'جنيه') + '</span>') + '</span>' : '') + (pen && c.status === 'approved' ? '' : '<span class="chip ' + st[1] + '">' + st[0] + '</span>') + '</div>' +
    (c.photos.length ? seePics ? '<div class="up-pics">' + c.photos.map(function (p, k) { return '<button class="up-pic" aria-label="' + I18N.tr('افتح الصورة') + ' ' + (k + 1) + '" onclick="sfPic(' + i + ',' + k + ')"><img alt="" data-sf="' + esc(p.t || p.f) + '"></button>'; }).join('') + '</div>' : '<div class="muted"><span>الصور عند مدير المشروع</span>: ' + c.photos.length + '</div>' : '') +
    '<div class="muted"><span>' + fmtDate(c.day) + '</span>' + (c.project_name ? ' · <span class="nt">' + esc(c.project_name) + '</span>' : '') + '</div>' +
    (c.by ? '<div class="muted"><span>سجّلها</span>: <span class="nt">' + esc(c.by) + '</span></div>' : '') + (c.decided_by && !(c.status === 'approved' && c.decided_by === c.by) ? '<div class="muted"><span>' + (c.status === 'approved' ? 'وافق عليها' : c.status === 'rejected' ? 'رفضها' : 'ألغاها') + '</span>: <span class="nt">' + esc(c.decided_by) + '</span></div>' : '') +
    (c.reply ? '<div class="muted"><span>الرد</span>: <span class="nt">' + esc(c.reply) + '</span></div>' : '') +
    (c.can_decide ? '<input data-q id="sf_r' + i + '" style="margin-top:8px" maxlength="500" placeholder="رد أو سبب (اختياري)" aria-label="رد أو سبب (اختياري)"><div class="row" style="margin-top:8px"><button class="btn grow" onclick="sfDecide(' + i + ',true)">✔ موافقة</button><button class="btn secondary grow" onclick="sfDecide(' + i + ',false)">رفض</button></div>' +
      '<div class="muted" style="margin-top:6px">' + (c.user ? 'أول ما توافق، المخالف هيوصله إشعار.' : 'ده عامل مالوش حساب على التطبيق، فمش هيوصله إشعار. بلّغه في الموقع.') + '</div>' : '') +
    (c.can_punish || c.can_cancel ? '<div class="row" style="margin-top:8px">' + (c.can_punish ? '<button class="btn small" onclick="sfPunish(' + i + ')">تسجيل جزاء عليها</button>' : '') + (c.can_cancel ? '<button class="btn ghost small" onclick="sfCancel(' + i + ')">' + (c.status === 'pending' ? 'سحب المخالفة' : 'إلغاء') + '</button>' : '') + '</div>' : '') + '</div>';
}
/** الصور المصغّرة: تلاتة في المرة. */
function sfPics() {
  var l = [].slice.call(document.querySelectorAll('img[data-sf]')), n = 0;
  function next() { var im = l[n++]; if (!im) return; return api('imageUrl', im.getAttribute('data-sf')).then(function (u) { im.src = u; }, function () { im.parentNode.classList.add('err'); }).then(next); }
  next(); next(); next();
}
function sfPic(i, k) {
  var c = SF.data[i]; if (!c) return;
  PX = { up: 'case', i: k, title: c.title, list: c.photos.map(function (p, n) { return { name: safeFile('مخالفة ' + c.name + ' ' + c.day) + '_' + pad(n + 1, 2) + '.jpg', get: function () { return api('imageUrl', p.f); } }; }) };
  photoShow();
}
function sfDone(msg) { SF.data = null; return loadProfile().then(function () { done(); toast(msg, 3000); if (S.view === 'safety') sfRR(); }); }
/** اتحلّت من حد تاني أو اتغيّرت الصلاحية: نقول السبب ونحمّل الجديد. */
function sfFail(e) { if (/^AUTH:/.test(e.message)) return fail(e); done(); alert(e.message); if (S.view === 'safety' && !SF.form) { SF.data = null; sfRR(); } }
function sfDecide(i, ok) {
  var c = SF.data[i], r = $('sf_r' + i).value.trim(); busy('بحفظ…');
  SB.rpc('decide_violation', { p_id: c.id, p_ok: ok, p_reply: r }).then(function () { return sfDone(!ok ? '✔ اترفضت، ومسؤول السيفتي اتبلّغ' : c.user ? '✔ اتوافق عليها، والمخالف وصله إشعار' : '✔ اتوافق عليها'); }).catch(sfFail);
}
function sfCancel(i) {
  var c = SF.data[i];
  askBox({ icon: 'warn', title: c.status === 'pending' ? 'تسحب المخالفة؟' : c.kind === 'penalty' ? 'تلغي الجزاء؟' : 'تلغي المخالفة؟', text: c.name + ' · ' + c.title, ok: 'أيوه', cancel: 'لأ' }).then(function (y) {
    if (!y) return; busy('بحفظ…'); SB.rpc('cancel_case', { p_id: c.id }).then(function () { return sfDone('✔ اتلغت'); }).catch(sfFail);
  });
}

// ---------- مسؤول السيفتي لكل مشروع ----------
function sfLeadHtml(runs) {
  var h = '<button class="btn ghost block" style="margin-top:10px" aria-expanded="' + SF.leadOpen + '" onclick="SF.leadOpen=!SF.leadOpen;sfRR()">🦺 <span>مسؤول السيفتي في المشروع</span> ' + (SF.leadOpen ? '▴' : '▾') + '</button>';
  if (!SF.leadOpen) return h;
  if (!runs.some(function (p) { return p.id === SF.leadPid; })) SF.leadPid = runs.some(function (p) { return p.id === SF.proj; }) ? SF.proj : runs[0].id;
  var pp = SF.people[SF.leadPid]; if (!pp) sfPeople(SF.leadPid, sfRR);
  h += '<label>المشروع</label><select class="nt" data-q onchange="SF.leadPid=this.value;sfRR()">' + runs.map(function (p) { return fltOpt(p.id, p.name, SF.leadPid, true); }).join('') + '</select>';
  if (!pp) return h + '<div class="muted" style="margin-top:8px">بحمّل الموظفين…</div>';
  var l = pp.staff.filter(function (u) { return !u.mgr && !vPrNone(SF.leadPid, u.id); });
  return h + (l.length ? '<label>المسؤول</label><select class="nt" data-q id="sf_lead">' + fltOpt('', I18N.tr('— من غير مسؤول —'), pp.lead ? pp.lead.id : '') + l.map(function (u) { return fltOpt(u.id, u.n, pp.lead ? pp.lead.id : '', true); }).join('') + '</select>' +
    '<button class="btn block" style="margin-top:8px" onclick="sfSetLead()">حفظ التكليف</button><div class="muted" style="margin-top:6px">المسؤول بيصوّر المخالفات ويسجّلها، ومدير المشروع بيوافق عليها.</div>' : '<div class="alert warn">مفيش موظفين متعيّنين على المشروع ده. عيّن موظف الأول من «التعيين على المشروعات».</div>');
}
function sfPeople(pid, then) {
  var sf = SF; if (sf.people['?' + pid]) return; sf.people['?' + pid] = true;
  SB.rpc('case_people', { p_project: pid || null }).then(function (r) { sf.people[pid] = r; }, function (e) { if (/^AUTH:/.test(e.message)) return fail(e); sf.people[pid] = { staff: [], workers: [], lead: null, err: e.message }; })
    .then(function () { sf.people['?' + pid] = false; if (SF === sf && S.view === 'safety') then(); });
}
function sfSetLead() {
  var pid = SF.leadPid, id = $('sf_lead').value || null; busy('بحفظ…');
  SB.rpc('set_safety_lead', { p_project: pid, target: id }).then(function () { delete SF.people[pid]; SF.leadOpen = false; return sfDone(id ? '✔ اتكلّف، وهيوصله إشعار' : '✔ المشروع بقى من غير مسؤول سيفتي'); }).catch(sfFail);
}

// ---------- تسجيل مخالفة أو جزاء ----------
function sfForm(kind, o) {
  var ps = kind === 'violation' ? sfRec() : sfRuns();
  SF.form = Object.assign({ kind: kind, pid: ps.some(function (p) { return p.id === SF.proj; }) ? SF.proj : ps.length === 1 || kind === 'violation' ? ps[0].id : '', day: today(), who: null, q: '', title: '', note: '', action: 'warn', amount: '', photos: [], violation: null }, o || {});
  if (kind === 'penalty' && !sectorHead() && !SF.form.pid) SF.form.pid = ps[0].id;
  renderSafety(); window.scrollTo(0, 0);
}
function sfPunish(i) { var c = SF.data[i]; sfForm('penalty', { pid: c.project, who: c.user ? { id: c.user, n: c.name } : { n: c.worker.n, j: c.worker.j, c: c.worker.c }, title: c.title, violation: c.id }); }
function sfDirty() { var f = SF.form; return !!f && !!(f.photos.length || f.who || f.title.trim() || f.note.trim()); }
function sfClose() { if (sfDirty() && !confirm('تسيب اللي كتبته من غير حفظ؟')) return false; SF.form = null; renderSafety(); window.scrollTo(0, 0); return true; }
function sfFormRR() { var y = window.scrollY; sfFormDraw(); window.scrollTo(0, y); }
function sfFormDraw() {
  var f = SF.form, v = f.kind === 'violation', ps = v ? sfRec() : sfRuns(), none = !v && sectorHead(), pp = SF.people[f.pid];
  if (none && !SF.projects) { var sf = SF; busy(); return laborLoadProjects().then(function (l) { done(); sf.projects = l; if (SF === sf && S.view === 'safety') renderSafety(); }).catch(fail); }
  if (!pp) sfPeople(f.pid, function () { if (SF.form) sfFormRR(); });
  var h = '<div class="card"><h2>' + (v ? 'تسجيل مخالفة سيفتي' : 'تسجيل جزاء') + '</h2>';
  h += f.violation ? '<div class="muted nt">' + esc((ps.filter(function (p) { return p.id === f.pid; })[0] || {}).name || '') + '</div>' : ps.length > 1 || none ? '<label>المشروع</label><select data-q class="nt" onchange="SF.form.pid=this.value;SF.form.who=null;SF.form.q=\'\';sfFormRR()">' + (none ? fltOpt('', I18N.tr('من غير مشروع (كل إداراتك)'), f.pid) : '') + ps.map(function (p) { return fltOpt(p.id, p.name, f.pid, true); }).join('') + '</select>' : '<div class="muted nt">' + esc(ps[0] && ps[0].name || '') + '</div>';
  if (v) h += '<label>صور المخالفة</label><div class="thumbs" id="sfThumbs">' + sfThumbs() + '</div><div class="row"><label class="btn" style="margin:0">📷 كاميرا<input data-q type="file" accept="image/*" capture="environment" class="hide" onchange="sfPick(this)"></label><label class="btn ghost" style="margin:0">🖼 من المعرض<input data-q type="file" accept="image/*" multiple class="hide" onchange="sfPick(this)"></label></div>';
  h += '<label>' + (v ? 'المسؤول عن المخالفة' : 'الجزاء على مين؟') + '</label>';
  if (f.who) h += '<div class="list-item" style="cursor:default;background:var(--sel);margin:0"><div class="grow"><b class="nt">' + esc(f.who.n) + '</b>' + workerSub(f.who) + '</div>' + (f.violation ? '' : '<button class="btn ghost small" onclick="SF.form.who=null;sfFormRR()">تغيير</button>') + '</div>';
  else h += '<input data-q type="search" placeholder="🔍 ابحث بالاسم أو المهنة" aria-label="ابحث بالاسم أو المهنة" value="' + esc(f.q) + '" oninput="SF.form.q=this.value;sfWhoDraw()"><div class="sf-who" id="sfWho"></div>';
  h += '<label>' + (v ? 'المخالفة' : 'السبب') + '</label><input data-q id="sf_t" maxlength="120" autocomplete="off" placeholder="' + (v ? 'اكتبها، أو اختار من تحت' : 'اكتب السبب') + '" value="' + esc(f.title) + '" oninput="SF.form.title=this.value">' +
    (v ? '<div style="margin-top:6px">' + SF_TYPES.map(function (t, i) { return '<button class="chip tog" onclick="SF.form.title=SF_TYPES[' + i + '];$(\'sf_t\').value=SF.form.title">' + t + '</button>'; }).join('') + '</div>' : '');
  if (!v) h += '<label>الجزاء</label><div class="row">' + SF_ACTS.map(function (a) { return '<button class="btn small grow ' + (f.action === a[0] ? '' : 'ghost') + '" aria-pressed="' + (f.action === a[0]) + '" onclick="SF.form.action=\'' + a[0] + '\';SF.form.amount=\'\';sfFormRR()">' + a[1] + '</button>'; }).join('') + '</div>' +
    (f.action === 'warn' ? '' : '<label>' + (f.action === 'days' ? 'كام يوم؟' : 'المبلغ (جنيه)') + '</label><input data-q type="number" inputmode="decimal" dir="ltr" min="0" step="' + (f.action === 'days' ? '0.25' : '1') + '" value="' + esc(f.amount) + '" oninput="SF.form.amount=this.value"><div class="muted" style="margin-top:4px">الخصم ما بينزلش في المرتب لوحده. الموارد البشرية بيوصلها إشعار وبتكتبه في «خصومات».</div>');
  h += '<label>التاريخ</label><input data-q type="date" max="' + today() + '" min="' + addDays(today(), v ? -30 : -60) + '" value="' + f.day + '" onchange="SF.form.day=this.value||today()">' +
    '<label>تفاصيل (اختياري)</label><textarea data-q maxlength="1000" oninput="SF.form.note=this.value">' + esc(f.note) + '</textarea>' +
    '<div class="row" style="margin-top:12px"><button class="btn ghost" onclick="sfClose()">إلغاء</button><button class="btn grow" onclick="sfSave()">' + (!v ? '✔ تسجيل الجزاء' : sfBoss(f.pid) ? '✔ تسجيل المخالفة' : '✔ إرسال لمدير المشروع') + '</button></div>' +
    (v && sfBoss(f.pid) ? '<div class="muted" style="margin-top:6px">إنت مدير المشروع، فالمخالفة بتتعتمد على طول، ولو على موظف هيوصله إشعار.</div>' : '') + '</div>';
  $('app').innerHTML = h; if (!f.who) sfWhoDraw();
}
function sfWhoList() {
  var f = SF.form, pp = SF.people[f.pid]; if (!pp) return [];
  return pp.staff.filter(function (u) { return f.kind !== 'violation' || !u.mgr; }).map(function (u) { return { id: u.id, n: u.n, j: u.j || '', c: '' }; }).concat(pp.workers);
}
function sfWhoDraw() {
  var el = $('sfWho'), f = SF.form, pp = SF.people[f.pid]; if (!el) return;
  if (!pp) { el.innerHTML = '<div class="muted" style="padding:10px">بحمّل الأسماء…</div>'; return; }
  if (pp.err) { el.innerHTML = '<div class="alert err">' + esc(pp.err) + '</div>'; return; }
  var all = sfWhoList(), q = boqNorm(f.q).toLowerCase(), hit = function (w) { return boqNorm(w.n + ' ' + w.j + ' ' + w.c).toLowerCase().indexOf(q) >= 0; };
  var grp = function (t, staff) { var l = all.filter(function (w) { return !!w.id === staff && hit(w); }); return l.length ? '<div class="sf-h">' + t + '</div>' + l.slice(0, 60).map(function (w) { return '<button onclick="SF.form.who=sfWhoList()[' + all.indexOf(w) + '];sfFormRR()"><b class="nt">' + esc(w.n) + '</b>' + workerSub(w) + '</button>'; }).join('') + (l.length > 60 ? '<div class="muted" style="padding:8px">ابحث بالاسم علشان توصل للباقي.</div>' : '') : ''; };
  el.innerHTML = grp('الموظفين', true) + grp('عمالة الموقع', false) || '<div class="muted" style="padding:10px">' + (all.length ? 'مفيش حد بالاسم ده.' : 'مفيش موظفين ولا عمالة متسجلين في المشروع ده.') + '</div>';
}
function sfThumbs() { return SF.form.photos.map(function (p, i) { return '<span style="position:relative;display:inline-block"><img alt="" src="' + p.preview + '"><button class="btn ghost small" aria-label="حذف الصورة" style="position:absolute;top:3px;left:3px;padding:0 7px;background:var(--card)" onclick="SF.form.photos.splice(' + i + ',1);$(\'sfThumbs\').innerHTML=sfThumbs()">✕</button></span>'; }).join(''); }
function sfPick(input) {
  var l = [].slice.call(input.files), f = SF.form; input.value = ''; if (!l.length) return;
  upPrep(l, true).then(function (p) { f.photos = f.photos.concat(p); if (SF.form === f && $('sfThumbs')) $('sfThumbs').innerHTML = sfThumbs(); }).catch(fail);
}
function sfSave() {
  var f = SF.form, v = f.kind === 'violation', boss = v && sfBoss(f.pid), t = f.title.trim(); if (f.sending) return;
  if (UP.prep) return toast('ثانية واحدة، الصور بتتجهّز.', 2500);
  if (!f.who) return alert(v ? 'اختار المسؤول عن المخالفة' : 'اختار الشخص');
  if (!t) { $('sf_t').focus(); return toast(v ? 'اكتب المخالفة' : 'اكتب السبب', 2500); }
  if (!v && f.action !== 'warn' && !(+f.amount > 0)) return alert(f.action === 'days' ? 'اكتب كام يوم' : 'اكتب المبلغ');
  if (f.day < addDays(today(), v ? -30 : -60) || f.day > today()) return alert('التاريخ مش مظبوط');
  f.id = f.id || sfUid(); // نفس الرقم لو دوس تاني بعد ما النت قطع: ما بتتسجلش مرتين
  var a = { p_id: f.id, p_project: f.pid || null, p_day: f.day, p_user: f.who.id || null, p_worker: f.who.id ? null : { n: f.who.n, c: f.who.c || '' }, p_title: t, p_note: f.note.trim() };
  f.sending = true;
  if (v && f.photos.length) {
    var p = sfRec().filter(function (x) { return x.id === f.pid; })[0];
    return upAdd(p, { kind: 'safety', v: a, entry: { date: f.day, note: f.note.trim() }, label: f.who.n + ' · ' + t }, f.photos.map(function (x) { return { data: x.data, thumb: x.thumb }; })).then(function () {
      SF.form = null; toast(boss ? '✔ اتحفظت، وهتتسجّل أول ما الصور تترفع' : '✔ اتحفظت، وهتوصل لمدير المشروع أول ما الصور تترفع', 4000); if (S.view === 'safety') renderSafety();
    }).catch(function (e) { f.sending = false; fail(e); });
  }
  busy('بحفظ…');
  (v ? SB.rpc('add_violation', Object.assign(a, { p_photos: [] })) : SB.rpc('add_penalty', Object.assign(a, { p_action: f.action, p_amount: f.action === 'warn' ? null : +f.amount, p_violation: f.violation }))).then(function () {
    SF.form = null; return sfDone(boss ? (f.who.id ? '✔ المخالفة اتسجّلت، ووصله إشعار' : '✔ المخالفة اتسجّلت') : v ? '✔ اتبعتت لمدير المشروع' : f.who.id ? '✔ الجزاء اتسجّل، ووصله إشعار' : '✔ الجزاء اتسجّل');
  }).catch(function (e) { f.sending = false; done(); if (/^AUTH:/.test(e.message)) return fail(e); alert(e.message); });
}
/** صور المخالفة خلصت رفع واتبعتت (من upload.js). */
function sfSent() { SF.data = null; if (S.view === 'safety' && !SF.form) sfRR(); }
