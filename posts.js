/**
 * منشورات الشركة: بينشرها الـ Super Admin ومدير الموارد البشرية، وبتظهر لكل الناس في الرئيسية لحد ما يدوسوا «قريته».
 * المنشور ينفع يبقى إجازة رسمية بتاريخ، وسيرفر الحضور بيقراها من company_holidays. السيرفر نفسه في supabase/phase9_posts.sql
 */
var PO = { who: '', data: null, at: 0, busy: false, form: null, prev: false, names: null };

function canPost() { return SB.signedIn() && hrP('post', 2); }
/** حساب تاني دخل على نفس الجهاز: ما يشوفش حاجة من اللي قبله. */
function postsMine() { var w = PROF ? PROF.email : ''; if (PO.who !== w) PO = { who: w, data: null, at: 0, busy: false, form: null, prev: false, names: null }; return PO; }
function postsFetch() {
  var mine = postsMine();
  return SB.rpc('posts_list').then(function (d) { mine.data = d || { posts: [] }; mine.at = Date.now(); return mine.data; });
}
function postGet(id) { return PO.data.posts.filter(function (p) { return p.id === id; })[0]; }
function postDay(d) { return '<span class="nt" dir="ltr">' + d.split('-').reverse().join('/') + '</span>'; }
function postBody(p) {
  return (p.holiday_from ? '<div class="post-hol">' + ic('calendar') + '<span><b>إجازة رسمية</b>' + (p.holiday_dept_name ? ' <b class="nt">لـ' + esc(p.holiday_dept_name) + ' بس</b>' : '') + ' <span>' + ATT_DOW[attDow(p.holiday_from)] + '</span> ' + postDay(p.holiday_from) +
    (p.holiday_to > p.holiday_from ? ' <span>لحد</span> <span>' + ATT_DOW[attDow(p.holiday_to)] + '</span> ' + postDay(p.holiday_to) : '') + '</span></div>' : '') +
    (p.body ? '<div class="post-tx nt">' + esc(p.body) + '</div>' : '');
}
function postCard(p, acts) {
  return '<article class="card post' + (p.important ? ' imp' : '') + '"><div class="row"><h2 class="grow nt">' + esc(p.title) + '</h2>' + (p.important ? '<span class="chip warn">مهم</span>' : '') + (p.ended ? '<span class="chip">انتهى</span>' : p.read === false ? '<span class="chip on">جديد</span>' : '') + '</div>' +
    postBody(p) + '<div class="muted post-by"><span class="nt">' + esc(p.author) + '</span> · <span class="nt" dir="ltr">' + new Date(p.created_at).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) + '</span>' + (p.updated_at ? ' · <span>اتعدّل</span>' : '') + '</div>' + (acts || '') + '</article>';
}

// ---------- الرئيسية ----------
function postsHomeHtml() {
  if (!canNotif()) return '';
  postsMine();
  if (!PO.busy && Date.now() - PO.at > 300000) {
    var mine = PO; mine.busy = true; mine.at = Date.now(); // لو فشل، نجرّب تاني بعد 5 دقايق
    postsFetch().then(function () { mine.busy = false; if (S.view === 'home' && PO === mine) { var y = window.scrollY; renderHome(); window.scrollTo(0, y); } }).catch(function () { mine.busy = false; });
  }
  var l = PO.data ? PO.data.posts.filter(function (p) { return p.show; }) : [];
  if (!l.length) return '';
  l.sort(function (a, b) { return (b.important ? 1 : 0) - (a.important ? 1 : 0); });
  return '<section class="posts" aria-label="منشورات الشركة">' + l.slice(0, 3).map(function (p) { return postCard(p, '<div class="row post-acts"><button class="btn small" onclick="postRead(\'' + jsArg(p.id) + '\')">✔ قريته</button></div>'); }).join('') +
    (l.length > 3 ? '<button class="btn ghost block" onclick="go(\'posts\')">كل المنشورات الجديدة (' + l.length + ')</button>' : '') + '</section>';
}
function postRead(id) {
  var p = postGet(id), was = p.show; p.read = true; p.show = false; postsDraw();
  SB.rpc('read_post', { p_id: id }).then(function (n) { if (PROF && n !== null) { PROF.unread = +n || 0; drawUnread(); } if (p.reads != null) p.reads++; if (S.view !== 'posts' || !PO.form) postsDraw(); })
    .catch(function (e) { p.read = false; p.show = was; postsDraw(); fail(e); });
}
function postsDraw() { var y = window.scrollY; if (S.view === 'home') renderHome(); else if (S.view === 'posts') renderPosts(); window.scrollTo(0, y); }
// التطبيق كان مقفول في الخلفية: نجيب الجديد أول ما يرجع
document.addEventListener('visibilitychange', function () { if (!document.hidden && S.view === 'home' && signedIn() && Date.now() - PO.at > 300000 && $('overlay').style.display !== 'flex') postsDraw(); });

// ---------- صفحة المنشورات ----------
function openPosts() { postsMine(); PO.data = null; PO.names = null; S.view = 'posts'; render(); }
function renderPosts() {
  if (!canNotif()) { $('app').innerHTML = '<div class="empty">المنشورات لحسابات إيميلات الشركة.</div>'; return; }
  postsMine();
  if (!PO.data) { $('app').innerHTML = ''; busy(); postsFetch().then(function () { done(); if (S.view === 'posts') renderPosts(); }).catch(fail); return; }
  var boss = canPost() && PO.data.can_post, h = '';
  if (boss && PO.form) h = PO.prev ? postPreview() : postForm();
  else if (boss) h = '<button class="btn block" onclick="postNew()">📢 منشور جديد</button>';
  h += '<h3 class="section-head">منشورات الشركة</h3>' + (PO.data.posts.length ? '' : '<div class="empty">مفيش منشورات لسه.</div>');
  h += PO.data.posts.map(function (p) {
    var q = "'" + esc(p.id) + "'", a = p.read ? '' : '<button class="btn small" onclick="postRead(' + q + ')">✔ قريته</button>';
    if (boss) a += '<button class="btn ghost small" aria-expanded="' + !!(PO.names && PO.names.id === p.id) + '" onclick="postWho(' + q + ')"><span>قراه</span> <b>' + p.reads + '</b> / <b>' + p.total + '</b></button><button class="btn ghost small" onclick="postEdit(' + q + ')">تعديل</button><button class="btn secondary small" onclick="postDel(' + q + ')">حذف</button>';
    return postCard(p, (a ? '<div class="row post-acts">' + a + '</div>' : '') + (boss && PO.names && PO.names.id === p.id ? postNames(PO.names.list) : ''));
  }).join('');
  $('app').innerHTML = h;
}
function postNames(l) {
  function part(t, r) { var x = l.filter(function (u) { return u.read === r; }); return '<div class="post-who"><b>' + t + '</b> (' + x.length + ')<div class="nt">' + (x.map(function (u) { return esc(u.n); }).join('، ') || '—') + '</div></div>'; }
  return part('لسه ما قراهوش', false) + part('قراه', true);
}
function postWho(id) {
  if (PO.names && PO.names.id === id) { PO.names = null; return postsDraw(); }
  postKeep(); busy();
  SB.rpc('post_readers', { p_id: id }).then(function (l) { PO.names = { id: id, list: l || [] }; done(); postsDraw(); }).catch(fail);
}
function postNew() { PO.form = { id: null, title: '', body: '', important: false, expires: '', hol: false, from: '', to: '', dept: '', notify: true }; PO.prev = false; renderPosts(); $('po_t').focus(); }
function postEdit(id) {
  var p = postGet(id);
  (PO.form && postDirty() ? askBox({ icon: 'edit', title: 'فيه منشور لسه ما اتنشرش', text: 'لو فتحت المنشور ده للتعديل، اللي كتبته هيتمسح.', ok: 'افتح للتعديل', cancel: 'رجوع', warn: true }) : Promise.resolve(true)).then(function (ok) {
    if (!ok) return;
    PO.form = { id: id, title: p.title, body: p.body, important: p.important, expires: p.expires_on || '', hol: !!p.holiday_from, from: p.holiday_from || '', to: p.holiday_to || '', dept: p.holiday_dept || '', notify: false };
    PO.form.was = JSON.stringify(PO.form); PO.prev = false; renderPosts(); window.scrollTo(0, 0); $('po_t').focus();
  });
}
function postForm() {
  var f = PO.form, dis = f.hol ? '' : ' hide';
  return '<div class="card"><h2>' + (f.id ? 'تعديل المنشور' : 'منشور جديد') + '</h2>' +
    '<label for="po_t">العنوان</label><input id="po_t" maxlength="120" value="' + esc(f.title) + '" placeholder="مثلًا: إجازة عيد الفطر">' +
    '<label for="po_b">النص</label><textarea id="po_b" rows="5" maxlength="2000">' + esc(f.body) + '</textarea>' +
    '<label class="post-ck"><input type="checkbox" id="po_i"' + (f.important ? ' checked' : '') + '><span>منشور مهم (يظهر الأول وبلون مميز)</span></label>' +
    '<label class="post-ck"><input type="checkbox" id="po_h"' + (f.hol ? ' checked' : '') + ' onchange="$(\'po_hd\').classList.toggle(\'hide\',!this.checked)"><span>ده إعلان إجازة رسمية</span></label>' +
    '<div id="po_hd" class="' + dis.trim() + '"><div class="post-dates"><div><label for="po_f">من يوم</label><input type="date" id="po_f" value="' + esc(f.from) + '" onchange="if(!$(\'po_to\').value||$(\'po_to\').value<this.value)$(\'po_to\').value=this.value"></div><div><label for="po_to">لحد يوم</label><input type="date" id="po_to" value="' + esc(f.to) + '"></div></div><label for="po_d">الإجازة لمين</label><select id="po_d"><option value="">الشركة كلها</option>' + (PO.data.depts || []).map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === f.dept ? ' selected' : '') + '>' + esc(x.name) + ' بس</option>'; }).join('') + '</select>' +
      '<div class="muted">الأيام دي مش هتتحسب غياب في تقرير الحضور، ولا هتتخصم من رصيد الإجازات. لو اخترت إدارة: الإشعار بيوصل لأعضائها بس، والإجازة بتتحسب ليهم بس (الإدارة الهندسية معاها قسم التراث والقسم المعماري).</div></div>' +
    '<label for="po_e">يختفي من الرئيسية بعد يوم (اختياري)</label><input type="date" id="po_e" value="' + esc(f.expires) + '"><div class="muted">لو سبته فاضي، هيفضل ظاهر لكل واحد لحد ما يدوس «قريته». والإجازة الرسمية بتختفي بعد ما تخلص.</div>' +
    (f.id ? '<label class="post-ck"><input type="checkbox" id="po_n"' + (f.notify ? ' checked' : '') + '><span>ابعت إشعار تاني للكل، ويظهر لهم كأنه جديد</span></label>' : '') +
    '<div class="row" style="margin-top:14px"><button class="btn grow" onclick="postReview()">مراجعة قبل النشر</button><button class="btn secondary" onclick="postCancel()">إلغاء</button></div></div>';
}
/** اللي مكتوب في الفورم يتحفظ في الذاكرة قبل أي إعادة رسم. */
function postKeep() {
  var f = PO.form; if (!f || !$('po_t')) return;
  f.title = $('po_t').value.replace(/\s+/g, ' ').trim(); f.body = $('po_b').value.trim(); f.important = $('po_i').checked; f.hol = $('po_h').checked;
  f.from = $('po_f').value; f.to = $('po_to').value; f.dept = f.hol ? $('po_d').value : ''; f.expires = $('po_e').value; if ($('po_n')) f.notify = $('po_n').checked;
}
function postDirty() { postKeep(); var f = PO.form; if (!f) return false; if (!f.id) return !!(f.title || f.body || f.hol); var x = Object.assign({}, f); delete x.was; return JSON.stringify(x) !== f.was; }
function postCancel() {
  (postDirty() ? askBox({ icon: 'edit', title: 'تلغي المنشور؟', text: 'اللي كتبته هيتمسح.', ok: 'إلغاء المنشور', cancel: 'أكمّل كتابة', warn: true }) : Promise.resolve(true)).then(function (ok) { if (ok) { PO.form = null; PO.prev = false; renderPosts(); } });
}
function postReview() {
  postKeep(); var f = PO.form, bad = function (id, m) { $(id).focus(); toast(m, 3500); };
  if (f.title.length < 3) return bad('po_t', 'اكتب عنوان المنشور');
  if (f.hol && !(f.from && f.to)) return bad(f.from ? 'po_to' : 'po_f', 'اختار بداية ونهاية الإجازة الرسمية');
  if (f.hol && f.to < f.from) return bad('po_to', 'نهاية الإجازة قبل بدايتها');
  if (!f.hol && !f.body) return bad('po_b', 'اكتب نص المنشور');
  PO.prev = true; renderPosts(); window.scrollTo(0, 0);
}
function postPreview() {
  var f = PO.form, send = !f.id || f.notify;
  return '<h3 class="section-head">المنشور هيظهر كده</h3>' + postCard({ title: f.title, body: f.body, important: f.important, holiday_from: f.hol ? f.from : '', holiday_to: f.hol ? f.to : '', holiday_dept_name: postDeptName(f.dept), author: PROF.full_name, created_at: new Date().toISOString() }) +
    '<div class="alert ' + (send ? 'warn' : 'ok') + '">' + (send ? (f.dept ? '<span>الإشعار هيوصل لأعضاء</span> <b class="nt">' + esc(postDeptName(f.dept)) + '</b> <span>بس</span>' : '<span>هيوصل لكل الحسابات المفعّلة، وعددهم</span> <b>' + PO.data.audience + '</b>') : 'التعديل هيظهر للكل من غير إشعار جديد.') + '</div>' +
    '<div class="row"><button class="btn grow" onclick="postSend()">' + (f.id ? 'حفظ التعديل' : '📢 نشر للكل') + '</button><button class="btn secondary" onclick="PO.prev=false;renderPosts()">رجوع للتعديل</button></div>';
}
function postSend() {
  var f = PO.form, isNew = !f.id; busy(isNew ? 'بنشر…' : 'بحفظ…');
  SB.rpc('save_post', { p_id: f.id, p_title: f.title, p_body: f.body, p_important: f.important, p_expires: f.expires || null, p_from: f.hol ? f.from : null, p_to: f.hol ? f.to : null, p_notify: isNew || f.notify, p_dept: f.hol && f.dept || null })
    .then(function () { PO.form = null; PO.prev = false; PO.names = null; postsHolidays(); return postsFetch(); })
    .then(function () { done(); toast(isNew ? '✔ المنشور اتنشر' : '✔ التعديل اتحفظ', 3000); if (S.view === 'posts') renderPosts(); }).catch(fail);
}
function postDeptName(id) { var x = id && (PO.data.depts || []).filter(function (d) { return d.id === id; })[0]; return x ? x.name : ''; }
function postDel(id) {
  var p = postGet(id); postKeep();
  askBox({ icon: 'trash', title: 'تحذف المنشور؟', text: p.holiday_from ? 'هيختفي من عند الكل، وأيام الإجازة الرسمية هترجع أيام شغل عادية في تقرير الحضور.' : 'هيختفي من عند الكل.', ok: 'حذف المنشور', cancel: 'رجوع', warn: true }).then(function (ok) {
    if (!ok) return; busy();
    SB.rpc('delete_post', { p_id: id }).then(function () { if (PO.form && PO.form.id === id) PO.form = null; PO.names = null; postsHolidays(); return postsFetch(); }).then(function () { done(); toast('✔ المنشور اتحذف', 2500); postsDraw(); }).catch(fail);
  });
}
/** أيام الإجازات ممكن تكون اتغيّرت: شاشات الحضور تتحمّل من جديد. */
function postsHolidays() { A.me = null; A.admin = null; A.day = null; A.rep = null; LV.data = null; }
