/**
 * إشعارات التليفون (Web Push) لحسابات الشركة.
 * الاشتراك بيتحفظ في Supabase (save_push_sub)، والإرسال من دالة push هناك (supabase/push-function.ts).
 */
var PUSH = (function () {
  var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  var supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  function ready() {
    return Promise.race([navigator.serviceWorker.ready, new Promise(function (r, j) { setTimeout(function () { j(new Error('التطبيق لسه بيجهّز نفسه. اقفله وافتحه تاني وجرّب.')); }, 8000); })]);
  }
  function current() { return supported ? ready().then(function (r) { return r.pushManager.getSubscription(); }).catch(function () { return null; }) : Promise.resolve(null); }
  /** on / off / denied / ios (محتاج يتثبّت الأول) / none (مش مدعوم) */
  function state() {
    if (MOCK) return Promise.resolve(localStorage.getItem('hc_push_mock') ? 'on' : 'off');
    if (!supported) return Promise.resolve(ios && !standalone ? 'ios' : 'none');
    if (Notification.permission === 'denied') return Promise.resolve('denied');
    if (Notification.permission !== 'granted') return Promise.resolve('off');
    return current().then(function (s) { return s ? 'on' : 'off'; });
  }
  function bytes(s) {
    var t = atob(s.replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(t.length);
    for (var i = 0; i < t.length; i++) o[i] = t.charCodeAt(i);
    return o;
  }
  function save(sub) {
    var j = sub.toJSON();
    return SB.rpc('save_push_sub', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
  }
  function enable() {
    if (MOCK) { localStorage.setItem('hc_push_mock', '1'); return Promise.resolve(); }
    return Notification.requestPermission().then(function (p) { // لازم أول حاجة بعد الدوسة، وإلا الآيفون بيرفض
      if (p !== 'granted') throw new Error('ما سمحتش بالإشعارات. افتح إعدادات التليفون ← الإشعارات، واسمح للتطبيق.');
      return Promise.all([ready(), SB.rpc('push_public_key')]);
    }).then(function (r) {
      if (!r[1]) throw new Error('الإشعارات لسه بتتجهّز على السيرفر.');
      var key = bytes(r[1]);
      return r[0].pushManager.getSubscription().then(function (s) {
        return s || r[0].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      });
    }).then(save);
  }
  /** قبل تسجيل الخروج: التليفون ده ما يوصلوش إشعارات الحساب تاني. */
  function disable() {
    if (MOCK) { localStorage.removeItem('hc_push_mock'); return Promise.resolve(); }
    if (!supported || Notification.permission !== 'granted') return Promise.resolve();
    var tok = SB.signedIn() ? SB.rpc.bind(null, 'delete_push_sub') : null;
    return current().then(function (s) {
      if (!s) return;
      return Promise.resolve(tok ? tok({ p_endpoint: s.endpoint }).catch(function () { }) : null).then(function () { return s.unsubscribe(); });
    }).catch(function () { });
  }
  /** كل ما التطبيق يفتح: نربط اشتراك التليفون بالحساب اللي داخل دلوقتي. */
  function sync() {
    if (MOCK || !supported || Notification.permission !== 'granted') return;
    current().then(function (s) { if (s) return save(s); }).catch(function () { });
  }
  return { state: state, enable: enable, disable: disable, sync: sync };
})();

var NT = { list: null, state: '' };
function canNotif() { return SB.signedIn() && !!PROF && PROF.status === 'active'; }
function openNotif() { S.view = 'notif'; NT.list = null; NT.state = ''; render(); }
function renderNotif() {
  if (!canNotif()) { $('app').innerHTML = '<div class="empty">الإشعارات لحسابات إيميلات الشركة.</div>'; return; }
  if (!NT.list) {
    $('app').innerHTML = ''; busy();
    Promise.all([SB.rpc('my_notifications'), PUSH.state()]).then(function (r) {
      NT.list = r[0] || []; NT.state = r[1]; done(); renderNotif();
      if (PROF.unread) { PROF.unread = 0; drawUnread(); SB.rpc('mark_notifications_read').catch(function () { }); }
    }).catch(fail);
    return;
  }
  var st = {
    on: '<div class="alert ok">✔ الإشعارات شغالة على التليفون ده.</div><div class="row"><button class="btn ghost small" onclick="notifTest()">ابعتلي إشعار تجربة</button><button class="btn ghost small" onclick="notifOff()">إيقاف</button></div>',
    off: '<div class="muted">هيوصلك إشعار على التليفون حتى لو التطبيق مقفول: منشورات الشركة، وطلبات الإجازات والرد عليها، والتعيين على مشروع، وتسجيل العمالة اليومي، والمخالفات والجزاءات، ورسايل محادثات مشروعاتك، والحسابات الجديدة.</div><button class="btn block" style="margin-top:10px" onclick="notifOn()">🔔 تشغيل الإشعارات</button>',
    denied: '<div class="alert warn">الإشعارات مقفولة من إعدادات التليفون. افتح إعدادات التليفون ← الإشعارات، واسمح للتطبيق، وبعدها ارجع هنا.</div>',
    ios: '<div class="alert warn">على الآيفون لازم تثبّت التطبيق الأول: من Safari دوس زرار المشاركة، وبعدها «إضافة إلى الشاشة الرئيسية». افتحه من الأيقونة الجديدة وارجع للصفحة دي.</div>',
    none: '<div class="alert warn">المتصفح ده مش بيدعم الإشعارات. افتح التطبيق من Chrome على الأندرويد، أو من Safari على الآيفون.</div>'
  }[NT.state];
  var h = '<div class="card"><h2>إشعارات التليفون</h2>' + st + '</div><h3 class="section-head">آخر الإشعارات</h3>';
  if (!NT.list.length) h += '<div class="empty">مفيش إشعارات لسه.</div>';
  NT.list.forEach(function (n) {
    var v = /^(att|leaves|accounts|projects|teams|labor|posts|safety|x:[\w\/.-]+)$/.test(n.view) ? n.view : '';
    h += '<div class="entry"' + (v ? ' style="cursor:pointer" onclick="go(\'' + v + '\')"' : '') + '><div class="row"><b class="grow">' + esc(n.title) + '</b>' + (n.read_at ? '' : '<span class="chip on">جديد</span>') + '</div>' +
      '<div style="white-space:pre-line">' + esc(n.body) + '</div><div class="muted" dir="ltr" style="text-align:right;font-size:12px">' + new Date(n.created_at).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) + '</div></div>';
  });
  $('app').innerHTML = h;
}
function notifOn() {
  var p = PUSH.enable(); busy('بشغّل الإشعارات…');
  p.then(function () { done(); toast('✔ الإشعارات اشتغلت', 3000); openNotif(); }).catch(function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); alert(e.message); openNotif(); });
}
function notifOff() { busy(); PUSH.disable().then(function () { done(); openNotif(); }); }
function notifTest() { busy(); SB.rpc('test_push').then(function () { done(); toast('✔ اتبعت. هيظهر خلال ثواني.', 4000); openNotif(); }).catch(fail); }
/** نقطة على زرار القايمة لو فيه إشعارات جديدة. */
function drawUnread() { if ($('bar').innerHTML) drawNav(); $('menuBtn').classList.toggle('dot', canNotif() && PROF.unread > 0); }
/** كارت في الرئيسية لحد ما الموظف يشغّل الإشعارات. */
function notifHomeCard() {
  if (!canNotif()) return '';
  if (NT.state === '') { PUSH.state().then(function (s) { NT.state = s; if (S.view === 'home' && (s === 'off' || s === 'ios')) renderHome(); }); }
  if (PROF.unread) return deptCard('notif', '🔔', 'الإشعارات', '', PROF.unread + ' جديد');
  return NT.state === 'off' || NT.state === 'ios' ? deptCard('notif', '🔔', 'شغّل إشعارات التليفون', 'علشان يوصلك كل جديد حتى لو التطبيق مقفول.') : '';
}
