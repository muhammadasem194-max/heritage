/**
 * الصور بعد الرفع: فتح الصورة بحجمها من جوه التطبيق (حسابات الشركة مالهاش دخول مباشر على الدرايف)،
 * وتنزيلها على الجهاز، ورفع نسخة معدّلة مكانها (الأصل بيفضل محفوظ ويترجع)، وتعديل بيانات التوثيق نفسه.
 */
var PX = null; // {list: [{f, name, o}], i, entry, row, orig}، أو up لصور لسه بتترفع (كل صورة ليها get بيرجّع الرابط)
function photoUrl(p, id) { return p.get ? p.get() : api('imageUrl', id); }
function photoOpen(entryId, fid) {
  var e = S.project.during.entries.filter(function (x) { return x.id === entryId; })[0]; if (!e) return;
  PX = { entry: entryId, list: e.photos, i: Math.max(0, e.photos.map(function (p) { return p.f; }).indexOf(fid)), title: e.boq + ' · ' + (entrySpace(S.project, e) || '') };
  photoShow();
}
function photoOpenRow(rowId, fid) {
  var r = S.project.rows.filter(function (x) { return x.id === rowId; })[0]; if (!r) return;
  PX = { row: rowId, list: r.photos.map(function (f, i) { return { f: f, name: (r.code || 'photo') + '_' + pad(i + 1, 2) + '.jpg' }; }), i: Math.max(0, r.photos.indexOf(fid)), title: r.code || r.label || '' };
  photoShow();
}
function photoShow() { $('photoBox').classList.remove('hide'); document.body.style.overflow = 'hidden'; photoDraw(); }
function photoClose() { PX = null; $('photoBox').classList.add('hide'); $('photoBox').innerHTML = ''; document.body.style.overflow = ''; }
function photoStep(n) { if (!PX) return; PX.i = (PX.i + n + PX.list.length) % PX.list.length; PX.orig = false; photoDraw(); }
function photoDraw() {
  var p = PX.list[PX.i], id = PX.orig && p.o ? p.o : p.f, many = PX.list.length > 1, ent = PX.entry && entryById(PX.entry), can = !PX.up && (!PX.entry || !!ent && canEditEntry(S.project.id, ent));
  $('photoBox').innerHTML = '<div class="pv-head"><b class="grow nt" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(PX.title) + '</b>' + (many ? '<span dir="ltr">' + (PX.i + 1) + ' / ' + PX.list.length + '</span>' : '') +
    '<button class="login-x" style="position:static" onclick="photoClose()" aria-label="إغلاق">✕</button></div>' +
    '<div class="stage"><div id="pxWait">بحمّل الصورة…</div><img id="pxImg" class="hide" alt="الصورة"></div>' +
    (p.ed ? '<div class="muted" style="text-align:center;color:inherit;opacity:.85"><span>اتعدّلت بواسطة</span> <span class="nt">' + esc(p.ed.by || '') + '</span> · <span dir="ltr">' + esc(String(p.ed.at || '').slice(0, 10)) + '</span></div>' : '') +
    '<div class="acts">' + (many ? '<button class="btn ghost" onclick="photoStep(-1)" aria-label="الصورة اللي قبلها">' + ic(I18N.lang === 'en' ? 'left' : 'right') + '</button>' : '') +
    '<button class="btn" onclick="photoSave()">⬇ <span>تنزيل الصورة</span></button>' +
    (can ? '<label class="btn ghost" style="margin:0">⬆ <span>رفع نسخة معدّلة</span><input type="file" accept="image/*" class="hide" onchange="photoReplace(this)"></label>' : '') +
    (p.o ? '<button class="btn ghost" onclick="PX.orig=!PX.orig;photoDraw()">' + (PX.orig ? 'عرض المعدّلة' : 'عرض الأصل') + '</button>' + (can ? '<button class="btn ghost" onclick="photoRestore()">↻ <span>رجّع الأصل</span></button>' : '') : '') +
    (many ? '<button class="btn ghost" onclick="photoStep(1)" aria-label="الصورة اللي بعدها">' + ic(I18N.lang === 'en' ? 'right' : 'left') + '</button>' : '') + '</div>';
  var here = PX, k = PX.i, o = PX.orig;
  photoUrl(p, id).then(function (u) {
    if (PX !== here || PX.i !== k || PX.orig !== o) return;
    var im = $('pxImg'); im.onload = function () { $('pxWait') && $('pxWait').classList.add('hide'); im.classList.remove('hide'); }; im.src = u;
  }).catch(function (e) { if (PX === here && PX.i === k && $('pxWait')) $('pxWait').textContent = 'الصورة ما اتفتحتش: ' + (e.message || e).replace(/^AUTH:\s*/, ''); });
}
function photoSave() {
  var p = PX.list[PX.i], id = PX.orig && p.o ? p.o : p.f, name = p.name || 'photo_' + (PX.i + 1) + '.jpg';
  busy('بنزّل الصورة…');
  photoUrl(p, id).then(function (u) { return fetch(u); }).then(function (r) { return r.blob(); }).then(function (b) { done(); saveFile(b, /\.\w{3,4}$/.test(name) ? name : name + '.jpg'); }).catch(fail);
}
function photoReplace(input) {
  var f = input.files[0], px = PX; input.value = ''; if (!f || !px) return;
  if (px.entry && !entryOpen(px.entry)) return;
  if (!/^image\//.test(f.type)) return alert('اختار ملف صورة');
  if (!confirm(px.entry ? 'ترفع الصورة دي مكان الصورة الحالية؟\nالصورة الأصلية هتفضل محفوظة وتقدر ترجّعها.' : 'ترفع الصورة دي مكان الصورة الحالية؟\nالنسخة القديمة بتفضل في سجل نسخ الدرايف 30 يوم.')) return;
  var ph = px.list[px.i], pid = S.project.id;
  busy('برفع النسخة المعدّلة…');
  compressImage(f, 2400, 0.9).then(function (a) {
    return px.row ? api('replaceRowPhoto', pid, px.row, ph.f, a.data) : compressImage(f, 420, 0.7).then(function (b) { return api('replaceEntryPhoto', pid, px.entry, ph.f, a.data, b.data); });
  }).then(function (p) { photoDone(p, px, '✔ النسخة المعدّلة اترفعت'); }).catch(fail);
}
function photoRestore() {
  var px = PX, ph = px.list[px.i];
  if (!entryOpen(px.entry)) return;
  if (!confirm('ترجّع الصورة الأصلية؟\nالنسخة المعدّلة هتروح سلة مهملات الدرايف.')) return;
  busy('برجّع الأصل…');
  api('restoreEntryPhoto', S.project.id, px.entry, ph.f).then(function (p) { photoDone(p, px, '✔ رجعت الصورة الأصلية'); }).catch(fail);
}
function photoDone(p, px, msg) {
  if (!S.project || S.project.id !== p.id) { done(); return; }
  S.project = p; done(); toast(msg, 3000);
  if (px.entry) { var e = p.during.entries.filter(function (x) { return x.id === px.entry; })[0]; if (e) px.list = e.photos; if ($('workEntries')) drawWorkEntries(); }
  else if (S.mode !== 'during') keepScroll(render);
  if (PX === px) { px.orig = false; photoDraw(); }
}
document.addEventListener('keydown', function (e) {
  if (!PX || /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) return;
  if (e.key === 'Escape') { e.stopImmediatePropagation(); photoClose(); } // الشاشة اللي ورا الصورة تفضل مفتوحة else if (e.key === 'ArrowLeft') photoStep(I18N.lang === 'en' ? -1 : 1); else if (e.key === 'ArrowRight') photoStep(I18N.lang === 'en' ? 1 : -1);
});

// ---------- مين يعدّل أو يحذف توثيق متسجّل ----------
var ENTRY_LOCK = 'التعديل للي وثّق الشغل خلال أسبوع بس. بعد كده كلّم الإدارة الهندسية.';
var ENTRY_DEL_LOCK = 'الحذف للي وثّق الشغل في نفس اليوم بس. بعد كده كلّم الإدارة الهندسية.';
/** اللي وثّق يعدّل لمدة أسبوع من يوم التوثيق (اليوم نفسه + 6 أيام)، ويحذف في نفس اليوم بس. */
var EDIT_DAYS = 7;
function myUid() { return SB.signedIn() && PROF ? PROF.id || '' : ''; }
/** أنا اللي وثّقت ده النهارده؟ التوثيق القديم مفيهوش رقم الحساب، فبنقارن بالاسم. */
function myEntryWithin(e, days) {
  var me = myUid(); if (!me || !e.created) return false;
  var age = Math.round((new Date(today()) - new Date(ymd(new Date(e.created)))) / 864e5);
  if (!(age >= 0 && age < days)) return false;
  return e.uid ? e.uid === me : !!e.by && (e.by === PROF.full_name || e.by === PROF.email);
}
/** مدير المشروع بيشوف التوثيق وينزّله بس. لو ليه وظيفة بتشوف كل المشروعات (رئيس قطاع أو إدارة، أو الإدارة الهندسية) بيوثّق ويعدّل بحكم وظيفته. */
function canDocument(pid) { return writesProject(pid) || !viewsAllProjects() && !runsProject(pid); }
/** اللي بيشوفوا كل المشروعات في أي وقت، واللي وثّق لحد آخر اليوم. الصور اللي لسه بتترفع مالهاش دعوة بالقفل ده. */
function canEditEntry(pid, e) { return writesProject(pid) || canDocument(pid) && myEntryWithin(e, EDIT_DAYS); }
function canDeleteEntry(pid, e) { return writesProject(pid) || canDocument(pid) && myEntryWithin(e, 1); }
function entryById(id) { return S.project.during.entries.filter(function (x) { return x.id === id; })[0]; }
/** بعد نص الليل والشاشة لسه مفتوحة: نقول السبب ونشيل الزراير. */
function entryOpen(id) {
  var e = entryById(id); if (e && canEditEntry(S.project.id, e)) return true;
  toast(ENTRY_LOCK, 4500); if ($('workEntries')) drawWorkEntries(); if (PX) photoDraw(); return false;
}
function entryDelOpen(id) {
  var e = entryById(id); if (e && canDeleteEntry(S.project.id, e)) return true;
  toast(ENTRY_DEL_LOCK, 4500); if ($('workEntries')) drawWorkEntries(); if (PX) photoDraw(); return false;
}

// ---------- سجل التوثيق: بحث وتعديل ----------
var LOGF = '';
/** صور بند واحد: من تبويب المقايسة. */
function logFilter(no) { LOGF = '=' + no; LOG_LIMIT = 30; S.dtab = 'log'; render(); setTimeout(function () { var el = $('workEntries'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 60); }
function logMatch(e) {
  if (!LOGF) return true;
  if (LOGF[0] === '=') return e.boq === LOGF.slice(1);
  var q = LOGF.trim().toLowerCase(), it = boqItem(e.boq) || {}, w = entryWhere(e);
  return (e.boq + ' ' + (it.title || '') + ' ' + w.space + ' ' + w.elem + ' ' + e.codes.join(' ') + ' ' + (e.note || '') + ' ' + (e.by || '') + ' ' + e.date).toLowerCase().indexOf(q) >= 0;
}
/** يفتح التوثيق في نفس الفورم علشان يتعدّل. */
function editWork(id) {
  var e = entryById(id); if (!e || !entryOpen(id)) return;
  if (W && !W.edit && (W.photos.length || W.note) && !confirm('فيه توثيق جديد لسه ما اتحفظش. تسيبه وتفتح التعديل؟')) return;
  var r = entryRows(S.project, e)[0], sp = r ? (r.kind === 'space' ? r.code : r.space) : null, row = sp && rowByCode(sp);
  if (r && r.kind !== 'space' && levelEls(r.level).indexOf(r) >= 0) { sp = LEVEL_SP; row = r; } // عنصر على الدور من غير فراغ
  W = newWork();
  Object.assign(W, { edit: id, date: e.date, boq: e.boq, stage: e.stage, percent: e.percent == null ? '' : e.percent, note: e.note || '', level: e.level || row && row.level || W.level, space: e.place ? null : sp, free: !!e.place, place: e.place || '',
    codes: e.codes.filter(function (c) { var x = rowByCode(c); return x && x.kind !== 'space'; }), elem: e.elem || '', elemNote: e.elemNote || '' });
  rr(); window.scrollTo({ top: $('tab').offsetTop - 70, behavior: 'smooth' });
}
function saveEdit(entry) {
  busy('بحفظ التعديل…');
  api('editWorkEntry', S.project.id, W.edit, entry).then(function (p) { S.project = p; W = null; done(); toast('✔ اتحفظ التعديل', 3000); rr(); }).catch(fail);
}
