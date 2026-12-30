/**
 * السحب لتحت للتحديث: بيحمّل بيانات الشاشة المفتوحة من السيرفر وإنت في مكانك.
 * من الرئيسية بيعيد تحميل التطبيق كله، فبيجيب النسخة الجديدة لو فيه.
 */
var PTR = { y: 0, x: 0, on: false, pull: 0, busy: false, MAX: 110, GO: 70 };

/** فيه كلام أو صور لسه ما اتحفظتش في الشاشة دي؟ التحديث ما يضيّعهاش. */
function ptrUnsaved() {
  if (S.view === 'new' || S.view === 'labor' && LB.dirty || S.view === 'posts' && PO.form || S.view === 'safety' && sfDirty() || UP.prep || UP.mem && upCount()) return true;
  if (S.view === 'project') {
    var c = S.capture;
    if (c && (c.draft || c.photos && c.photos.length)) return true;
    if (W && (W.edit || W.note || W.percent || W.boq || W.photos.length)) return true;
  }
  return [].some.call(document.querySelectorAll('#app input:not([data-q]), #app textarea'), function (i) {
    return i.type === 'file' ? i.files.length > 0 : i.type !== 'checkbox' && i.type !== 'radio' && i.value !== i.defaultValue;
  });
}
function ptrRefresh() {
  if (ptrUnsaved()) { toast('احفظ اللي كتبته الأول، وبعدها حدّث.', 3500); return Promise.resolve(); }
  if (navigator.onLine === false) { toast('مفيش اتصال بالنت.', 3000); return Promise.resolve(); }
  if (S.view === 'home') { location.reload(); return new Promise(function () { }); }
  var v = S.view, pid = S.project && S.project.id;
  return (SB.signedIn() ? loadProfile() : Promise.resolve()).then(function () {
    return v === 'project' ? api('getProject', pid) : null;
  }).then(function (p) {
    if (S.view !== v || p && (!S.project || S.project.id !== pid)) return; // راح شاشة تانية في النص
    if (p) { S.project = p; return render(); }
    var me = A.me;
    SEC.people = null; SEC.fresh = SB.signedIn(); S.projectsLoaded = false;
    LB.data = null; LB.rep = null; LB.projects = null; A.me = null; A.admin = null; A.day = null; A.rep = null; LV.data = null; STAFF.list = null; ACC.users = null; NT.list = null; PO.data = null; PO.names = null; SH.data = null; PY.data = null; SF.data = null; SF.people = {}; SF.projects = null; RP.key = ''; PR.data = null; PR.proj = null; CW.list = null; CW.at = null; CW.atLoad = false;
    if (v === 'voidday') { A.me = me; return vdRefresh(); } // بيستنى الأسماء واليوم المختار
    if (window.tnFresh) tnFresh();
    if (v === 'list') return loadProjects();
    render();
  }).catch(fail);
}
function ptrDraw(d) {
  var el = $('ptr');
  el.style.transform = 'translate(-50%,' + Math.round(d - 60) + 'px)';
  el.style.opacity = Math.min(1, d / PTR.GO);
  el.firstChild.style.transform = 'rotate(' + Math.round(d * 3) + 'deg)';
  el.classList.toggle('ready', d >= PTR.GO);
}
function ptrEnd(run) {
  if (!PTR.on) return;
  PTR.on = false;
  var el = $('ptr'); el.classList.add('back');
  if (!run || PTR.pull < PTR.GO) { PTR.pull = 0; return ptrDraw(0); }
  PTR.pull = 0; PTR.busy = true; ptrDraw(PTR.GO); el.classList.add('spin');
  ptrRefresh().then(function () { PTR.busy = false; el.classList.remove('spin'); ptrDraw(0); });
}
document.addEventListener('touchstart', function (e) {
  PTR.on = false; PTR.pull = 0;
  if (PTR.busy || e.touches.length !== 1 || window.scrollY > 0 || S.view === 'chat' || $('overlay').style.display === 'flex') return;
  var t = e.target;
  if (!t.closest || !t.closest('#app, header') || t.closest('.plan-svg, canvas, textarea, select, input[type=range]')) return;
  for (var n = t; n && n !== document.body; n = n.parentElement) if (n.scrollTop > 0) return; // جوه قايمة بتتحرك لوحدها
  PTR.on = true; PTR.y = e.touches[0].clientY; PTR.x = e.touches[0].clientX;
  $('ptr').style.top = document.querySelector('header').offsetHeight + 'px';
}, { passive: true });
document.addEventListener('touchmove', function (e) {
  if (!PTR.on) return;
  var dy = e.touches[0].clientY - PTR.y, dx = Math.abs(e.touches[0].clientX - PTR.x);
  if (e.touches.length !== 1 || window.scrollY > 0 || !PTR.pull && (dy < 0 || dx > 10 && dx > dy)) return ptrEnd(false);
  if (dy < 10) { PTR.pull = 0; return ptrDraw(0); }
  if (e.cancelable) e.preventDefault();
  $('ptr').classList.remove('back');
  PTR.pull = Math.min(PTR.MAX, (dy - 10) * 0.55);
  ptrDraw(PTR.pull);
}, { passive: false });
document.addEventListener('touchend', function () { ptrEnd(true); });
document.addEventListener('touchcancel', function () { ptrEnd(false); });
