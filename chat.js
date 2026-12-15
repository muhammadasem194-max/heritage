/**
 * محادثة المشروع: للمتعيّنين على المشروع بس (حتى الـ Super Admin ما بيشوفهاش من التطبيق إلا لو متعيّن).
 * القواعد الحقيقية على السيرفر (project_chat و send_project_message في supabase/phase3_sector.sql).
 */
var CHAT = { pid: '', name: '', back: '', msgs: [], members: [], more: false, timer: 0, sig: '' };

function chatProject(pid) { return SB.signedIn() && PROF && PROF.status === 'active' ? (PROF.projects || []).filter(function (p) { return p.id === pid; })[0] : null; }
/** زرار المحادثة: بيظهر للمتعيّن على المشروع بس. */
function chatBtn(pid) {
  var p = chatProject(pid);
  return p ? '<button class="btn secondary block no-print" style="margin-top:10px" onclick="openChat(\'' + pid + '\')">💬 <span>محادثة المشروع</span>' + (p.unread ? ' <span class="chip on">' + p.unread + '</span>' : '') + '</button>' : '';
}
function openChat(pid) {
  var p = chatProject(pid);
  if (!p) return toast('المحادثة للمتعيّنين على المشروع بس.', 3000);
  CHAT = { pid: pid, name: p.name, back: S.view, msgs: [], members: [], more: false, timer: 0, sig: '' };
  S.view = 'chat'; render();
}
function closeChat() {
  var back = CHAT.back;
  clearInterval(CHAT.timer); CHAT.pid = ''; SEC.fresh = false; // عدّاد الرسايل يتحدّث
  S.view = back; render();
  if (back === 'project') loadProfile().then(function () { if (S.view === 'project') render(); }).catch(function () { });
}
function renderChat() {
  $('app').innerHTML = '<div class="chat"><div id="chatMembers" class="muted"></div><div id="chatList" class="chat-list" aria-live="polite"></div>' +
    '<form class="chat-form" onsubmit="chatSend();return false"><textarea id="chatText" rows="1" maxlength="2000" placeholder="اكتب رسالة…" aria-label="اكتب رسالة…"></textarea><button id="chatSendBtn" class="btn" type="submit">إرسال</button></form></div>';
  clearInterval(CHAT.timer);
  CHAT.timer = setInterval(function () {
    if (S.view !== 'chat') return clearInterval(CHAT.timer);
    if (document.visibilityState === 'visible') chatLoad().catch(function () { });
  }, 5000);
  busy(); chatLoad().then(done).catch(chatFail);
}
function chatFail(e) {
  done();
  if (/^AUTH:/.test(e.message)) return fail(e);
  alert(e.message);
}
/** آخر 50 رسالة (أو الأقدم منها)، وبتعلّم إن الرسايل اتقرت. */
function chatLoad(before) {
  var pid = CHAT.pid;
  return SB.rpc('project_chat', { p_project: pid, p_before: before || null }).then(function (r) {
    if (pid !== CHAT.pid || S.view !== 'chat') return;
    var first = r.messages.length ? r.messages[0].id : 0;
    if (before) { CHAT.msgs = r.messages.concat(CHAT.msgs); CHAT.more = r.more; }
    else {
      var older = CHAT.msgs.filter(function (m) { return m.id < first; });
      if (!older.length) CHAT.more = r.more;
      CHAT.msgs = older.concat(r.messages);
    }
    CHAT.members = r.members;
    chatDraw(!!before);
  });
}
function chatDraw(keepTop) {
  var el = $('chatList'); if (!el) return;
  var sig = JSON.stringify([CHAT.msgs, CHAT.more]);
  $('chatMembers').innerHTML = '<span>في المحادثة:</span> <span class="nt">' + CHAT.members.map(esc).join('، ') + '</span>';
  if (sig === CHAT.sig) return;
  var first = !CHAT.sig, bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80, h0 = el.scrollHeight, top0 = el.scrollTop, day = '';
  CHAT.sig = sig;
  var h = CHAT.more ? '<button class="btn ghost small" style="align-self:center" onclick="chatLoad(CHAT.msgs[0].id).catch(chatFail)">رسايل أقدم</button>' : '';
  if (!CHAT.msgs.length) h += '<div class="empty">لسه مفيش رسايل. ابدأ المحادثة.</div>';
  CHAT.msgs.forEach(function (m) {
    var d = new Date(m.at), ds = d.toLocaleDateString('en-GB');
    if (ds !== day) { day = ds; h += '<div class="chat-day" dir="ltr">' + ds + '</div>'; }
    h += '<div class="msg' + (m.mine ? ' mine' : '') + '">' + (m.mine ? '' : '<b class="nt">' + esc(m.name) + '</b>') +
      (m.deleted ? '<div class="muted">الرسالة اتمسحت</div>' : '<div class="msg-t nt" dir="auto">' + esc(m.body) + '</div>') +
      '<div class="msg-f"><span dir="ltr">' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + '</span>' +
      (m.mine && !m.deleted ? '<button onclick="chatDelete(' + (+m.id) + ')">مسح</button>' : '') + '</div></div>';
  });
  el.innerHTML = h;
  if (keepTop) el.scrollTop = top0 + el.scrollHeight - h0;
  else if (first || bottom) el.scrollTop = el.scrollHeight;
  else el.scrollTop = top0;
}
function chatSend() {
  var t = $('chatText'), b = $('chatSendBtn'), v = t.value.trim();
  if (!v || b.disabled) return;
  b.disabled = true;
  SB.rpc('send_project_message', { p_project: CHAT.pid, p_body: v }).then(function () {
    t.value = ''; b.disabled = false;
    return chatLoad().then(function () { var el = $('chatList'); if (el) el.scrollTop = el.scrollHeight; });
  }).catch(function (e) { b.disabled = false; chatFail(e); }); // الرسالة بتفضل مكتوبة لو ما اتبعتتش
}
function chatDelete(id) {
  if (!confirm('تمسح الرسالة دي من عند الكل؟')) return;
  SB.rpc('delete_project_message', { p_id: id }).then(function () { return chatLoad(); }).catch(chatFail);
}
