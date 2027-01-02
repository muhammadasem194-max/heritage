/**
 * الدراسات والعطاءات: نسخة العطاء على الموبايل علشان المعاينة تكمّل لو التطبيق اتقفل واتفتح من غير نت.
 * بتتخزّن للعطاءات اللي الحساب ده بيسجّل فيها بس، وفيها اللي المعاينة محتاجاه: الموقع والأماكن والخطوات والتلف والصور (أرقامها، مش الملفات) والأسئلة وأسماء الفريق.
 * من غير بنود المقايسة ولا المستندات ولا ملاحظة العطاء ولا أي سعر. بتتمسح مع الخروج (save في sb.js)، ومع دخول حساب تاني، ولو العطاء اتقفل على الحساب أو صاحبه اتشال من الفريق (من العطاء نفسه أو من أول قايمة توصل). وكل عطاء ليه مدته: 7 أيام من آخر مرة هو نفسه اتحمّل.
 * الشغل اللي لسه ما اترفعش مش هنا: ده في tenders-out.js وبيفضل باسم صاحبه.
 * c.kept = وقت النسخة، ومعناها إن العطاء المعروض منها ولسه ما اتسحبش من السيرفر. PROF.off = بيانات الحساب نفسها منها.
 */
var TNZ_DB = 'tn_snap', TNZ_KIND = ['site', 'place', 'step', 'damage', 'photo', 'question'], TNZ_DAYS = 7;
/** خطوة واحدة على القاعدة، وبتتقفل بعدها علشان المسح وقت الخروج ما يستناش. fn(المخزن، set) */
function tnzTx(mode, fn) {
  return new Promise(function (res, rej) {
    var r = indexedDB.open(TNZ_DB, 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('k'); }; r.onerror = r.onblocked = function () { rej(r.error || new Error('db')); };
    r.onsuccess = function () {
      var d = r.result, v, t; d.onversionchange = function () { d.close(); };
      try { t = d.transaction('k', mode); fn(t.objectStore('k'), function (x) { v = x; }); } catch (e) { d.close(); return rej(e); }
      t.oncomplete = function () { d.close(); res(v); }; t.onerror = t.onabort = function () { d.close(); rej(t.error || new Error('db')); };
    };
  });
}
function tnzWipe() { try { indexedDB.deleteDatabase(TNZ_DB); } catch (e) { } }
function tnzMail() { var s = SB.session(); return s && s.refresh ? String(s.email || '').toLowerCase() : ''; }
/** بيكتب باسم الحساب المفتوح. لو النسخة اللي على الموبايل لحساب تاني بتتمسح الأول. put = {مفتاح: قيمة أو null للمسح} */
function tnzPut(put) {
  var me = vMe(), mail = tnzMail(), p = PROF; if (MOCK || !me || !mail || !window.indexedDB) return Promise.resolve();
  var who = { id: me, email: mail, at: p.off ? 0 : Date.now(), p: { id: me, email: p.email, full_name: p.full_name, status: p.status, is_super_admin: p.is_super_admin, departments: p.departments, tech: p.tech, projects: [], unread: 0 } };
  return tnzTx('readwrite', function (k) {
    var q = k.get('me'); q.onsuccess = function () {
      if (q.result && q.result.id !== me) k.clear(); if (p.off) { if (!q.result) return; who = q.result; }
      k.put(who, 'me'); Object.keys(put).forEach(function (x) { if (put[x] === null) k.delete(x); else k.put(put[x], x); });
    };
  }).catch(tnQuiet).then(function () { if (tnzMail() !== mail) tnzWipe(); }); // خرج في نفس اللحظة
}
/** قايمة العطاءات وصلت كاملة من السيرفر: نسخة أي عطاء مش فيها، أو الحساب مش من فريقه، بتتمسح. اللي مستني الرفع في مخزن تاني (tenders-out.js) وما بيتلمسش.
 *  from = وقت طلب القايمة: عطاء اتخزّن بعدها (لسه مضاف للفريق) ما بيتمسحش بقايمة أقدم منه. */
TNX.listed = function (l, from) {
  var me = vMe(), mine = {}; if (MOCK || !me || !window.indexedDB || PROF.off || !l.every(function (t) { return t && t.id; })) return Promise.resolve(); l.forEach(function (t) { if (t.mine) mine['t:' + t.id] = 1; });
  return tnzTx('readwrite', function (k) {
    var q = k.get('me'); q.onsuccess = function () {
      if (!q.result || q.result.id !== me) return; var g = k.openCursor(); g.onsuccess = function () { var c = g.result; if (!c) return; if (String(c.key).indexOf('t:') === 0 && !mine[c.key] && !(c.value.at > from)) { var t = tnS().t[c.key.slice(2)]; c.delete(); if (t) t.snap = 0; /* لو رجع للفريق بيتخزّن مع أول سحب */ } c.continue(); };
    };
  }).catch(tnQuiet);
};
function tnzOld(at) { var d = (Date.now() - at) / 864e5; return !(d < TNZ_DAYS && d > -1); }
/** كل اللي على الموبايل للحساب ده: {me، t: {رقم: نسخة}، dt}. أو null. */
function tnzRead() {
  var mail = tnzMail(); if (MOCK || !mail || !window.indexedDB) return Promise.resolve(null);
  return tnzTx('readonly', function (k, set) {
    var o = { t: {} }, q = k.openCursor(); set(o);
    q.onsuccess = function () { var c = q.result; if (!c) return; if (String(c.key).indexOf('t:') === 0) o.t[c.key.slice(2)] = c.value; else o[c.key] = c.value; c.continue(); };
  }).then(function (o) {
    if (!o.me) return null; if (o.me.email !== mail || PROF && PROF.id !== o.me.id || tnzOld(o.me.at)) { tnzWipe(); return null; }
    var old = Object.keys(o.t).filter(function (x) { return tnzOld(o.t[x].at); }); old.forEach(function (x) { delete o.t[x]; });
    return old.length ? tnzTx('readwrite', function (k) { old.forEach(function (x) { k.delete('t:' + x); }); }).catch(tnQuiet).then(function () { return o; }) : o;
  }, function () { return null; });
}
/** اللي بيتخزّن من العطاء. أي خانة مش مكتوبة هنا ما بتتخزّنش. */
function tnzPick(id, c) {
  var t = c.d.tender, d = { tender: { id: t.id, no: t.no, name: t.name, client: t.client, due: t.due, status: t.status, ver: t.ver }, can: c.d.can, team: c.d.team, conflicts: [], held: [] }; if (c.d.link) d.link = c.d.link; if (c.d.left) d.left = c.d.left;
  return { id: id, at: Date.now(), d: d, items: Object.keys(c.items).map(function (k) { return c.items[k]; }).filter(function (i) { return !i.del && TNZ_KIND.indexOf(i.kind) >= 0; }) };
}
/** بعد كل سحب فيه جديد. العطاء اللي بيتفرّج عليه من غير تسجيل ما بيتخزّنش. */
TNX.saved = function (id, c) { var x = {}; x['t:' + id] = c && c.d && c.d.can && c.d.can.write ? tnzPick(id, c) : null; return tnzPut(x); };
/** العطاء ما اتحمّلش من السيرفر: بيتعرض من الموبايل لو عليه. */
TNX.back = function (id) {
  var s = tnS(), c = s.t[id]; if (!c || c.d || c.reading) return; c.reading = true;
  return tnzRead().then(function (o) { c.reading = false; var z = o && o.t[id]; if (!z || s !== TN || c.d || c.shut) return; tnzUse(c, z); tnDraw(id); });
};
function tnzUse(c, z) { c.items = {}; z.items.forEach(function (i) { c.items[i.id] = i; }); c.d = z.d; c.kept = z.at; if (!c.run) c.seq = 0; }
/** القايمة من العطاءات اللي على الموبايل بس. */
TNX.backList = function () {
  var s = tnS(); if (s.l) return; return tnzRead().then(function (o) {
    var k = o ? Object.keys(o.t) : []; if (!k.length || s !== TN || s.l) return;
    s.l = { create: false, kept: Math.min.apply(null, k.map(function (x) { return o.t[x].at; })), list: k.map(function (x) { var t = o.t[x].d.tender; return { id: t.id, no: t.no, name: t.name, client: t.client, due: t.due, status: t.status, move: '', mine: true, conflicts: 0, held: 0 }; }) }; drawNav(); tnDraw();
  });
};
/** الوقت اللي اتحمّلت فيه، بالساعة. */
function tnzAt(ms) { return '<span class="nt vn" dir="ltr">' + esc(vAt(new Date(ms).toISOString())) + '</span>'; }
TNX.keptBar = function (at, list) { return '<div class="alert warn" role="status"><span>' + (list ? 'النت مش واصل. دي العطاءات اللي اتفتحت على الموبايل ده بس، من آخر تحميل:' : 'النت مش واصل. ده آخر تحميل للمعاينة على الموبايل:') + '</span> ' + tnzAt(at) + (list ? '' : '<br><span>كمّل عادي: اللي بتسجله بيتحفظ على الموبايل ويترفع لما النت يرجع. بنود المقايسة والمستندات محتاجة نت.</span>') + '</div>'; };

// ---------- الحساب نفسه من غير نت ----------
(function () {
  var load = loadProfile, wait = vWait, home = renderHome, trying = false;
  var got = function (p) { if (p.status === 'active' && tnMay()) tnzPut({}); else tnzWipe(); }; // الصلاحية اتشالت: النسخة بتتمسح مع أول نت
  var late = function (e) { if (tnAuth(e)) fail(e); };
  /** بيانات الحساب اتحمّلت بعد ما كنا شغالين من الموبايل. */
  var on = function () { TN.at = 0; Object.keys(TN.t || {}).forEach(function (k) { if (TN.t[k].kept || !TN.t[k].d) TN.t[k].at = 0; }); drawAcct(); if (TN.l && TN.l.kept) { TN.l = null; tnListGet().catch(tnQuiet); } if (S.view === 'home') render(); else vLater(); if (!V.ready) vLoad().then(vLater, tnQuiet); tnoKick(true); };
  loadProfile = function () {
    if (!SB.signedIn() || MOCK || PROF && !PROF.off) return load().then(function (p) { if (p && !MOCK) got(p); return p; });
    return new Promise(function (ok, no) {
      var over = false, use = function (e) {
        tnzRead().then(function (o) {
          if (over) return; if (!o || !Object.keys(o.t).length) { if (e) { over = true; no(e); } return; }
          over = true; PROF = Object.assign({}, o.me.p, { off: true }); tnoLoad().then(function () { tnoDraw(); }); ok(PROF);
        });
      }, t = setTimeout(use, 12000); // نت موجود بس ما بيردّش
      load().then(function (p) { clearTimeout(t); got(p); if (over) on(); else { over = true; ok(p); } }, function (e) {
        clearTimeout(t); if (over) return late(e); if (tnAuth(e) || e.status >= 400 && e.status < 500) { over = true; return no(e); } use(e);
      });
    });
  };
  /** النت رجع: بيانات الحساب الحقيقية، وبعدها كل حاجة بتتحمّل. */
  var again = function () {
    if (!PROF || !PROF.off || trying || navigator.onLine === false || !signedIn()) return; trying = true;
    load().then(function (p) { trying = false; got(p); on(); }, function (e) { trying = false; late(e); });
  };
  window.addEventListener('online', again); document.addEventListener('visibilitychange', function () { if (!document.hidden) again(); }); setInterval(again, 30000);
  // العطاءات بس اللي بتتفتح من غير باقي بيانات التطبيق. أي صفحة تانية بتقول إن البيانات ما اتحمّلتش
  vWait = function () { if (!V.ready && PROF && PROF.off && S.view === 'x' && /^tenders?(\/|$)/.test(V.p)) return false; return wait(); };
  renderHome = function () {
    home.apply(this, arguments);
    if (PROF && PROF.off && $('app')) $('app').insertAdjacentHTML('afterbegin', '<div class="v36"><div class="alert warn row" role="status"><span class="grow">النت مش واصل. المعاينة بس اللي شغالة من الموبايل، وباقي التطبيق لما النت يرجع.</span>' + vBtn('افتح العطاءات', 'vgo(\'tenders\')', 'camera', 'pri') + '</div></div>');
  };
})();
