/**
 * الدراسات والعطاءات: شغل المعاينة على الموبايل لحد ما السيرفر يأكده.
 * كل حفظ بيتكتب على الموبايل الأول (IndexedDB) وبعدين بيتبعت لوحده. السجل والصورة ما بيتمسحوش من الموبايل غير بعد رد السيرفر على الحاجة دي بالذات.
 * شغلانة: {op: رقم العملية، ثابت في كل محاولة، id: السجل، t: العطاء، me: صاحبها، kind، parent، base، prev، data، ph: معاها صورة،
 *   tried: اتبعتت ومش عارفين ردها، done: السجل وصل والصورة لسه، fin: كله وصل ومستنيين السحب، stop: السيرفر رفضها ومحتاجة المستخدم، err، next}
 */
var TNO = { l: [], mem: {}, ph: {}, n: 0, run: false, timer: 0, wait: 0, auth: false, err: '', last: {}, src: {}, ready: null };
var TNODB = (function () {
  var opened = null;
  function open() {
    if (!opened) opened = new Promise(function (res) {
      var r; try { r = indexedDB.open('tn_out', 1); } catch (e) { return res(null); }
      r.onupgradeneeded = function () { r.result.createObjectStore('ops'); r.result.createObjectStore('ph'); };
      r.onsuccess = function () { res(r.result); }; r.onerror = r.onblocked = function () { res(null); };
    });
    return opened;
  }
  function tx(mode, fn) {
    return open().then(function (db) {
      if (!db) throw new Error('no db');
      return new Promise(function (res, rej) {
        var t = db.transaction(['ops', 'ph'], mode), r = fn(t.objectStore('ops'), t.objectStore('ph'));
        t.oncomplete = function () { res(r && r.result); }; t.onerror = t.onabort = function () { rej(t.error || new Error('db')); };
      });
    });
  }
  return {
    all: function () { return tx('readonly', function (o) { return o.getAll(); }); },
    photo: function (id) { return tx('readonly', function (o, p) { return p.get(id); }); },
    put: function (r, ph) { return tx('readwrite', function (o, p) { o.put(r, r.op); if (ph) p.put(ph, r.id); }); }, // السجل وصورته مع بعض، أو ولا واحد
    del: function (r) { return tx('readwrite', function (o, p) { o.delete(r.op); if (r.ph) p.delete(r.id); }); }
  };
})();
/** الشغل ده لصاحبه بس. حساب تاني على نفس الموبايل ما بيشوفوش وما بيرفعوش. */
function tnoMine(t) { var me = vMe(); return !me ? [] : TNO.l.filter(function (r) { return r.me === me && (!t || r.t === t); }).sort(function (a, b) { return a.at - b.at || a.n - b.n; }); }
function tnoLoad() {
  return TNODB.all().then(function (l) {
    var have = {}; TNO.l.forEach(function (r) { have[r.op] = r; }); var on = {}; l.forEach(function (r) { on[r.op] = 1; });
    // اللي نافذة تانية رفعته ومسحته ما يفضلش هنا
    TNO.l = TNO.l.filter(function (r) { return on[r.op] || TNO.mem[r.op] || r.fresh; }).concat(l.filter(function (r) { return !have[r.op]; }));
  }, tnQuiet);
}
/** بيكتب الشغلانة على الموبايل. لو التخزين رفض بتفضل في الذاكرة، والشاشة بتقول ما تقفلش التطبيق. */
function tnoKeep(r, ph) {
  var o = Object.assign({}, r); delete o.fresh;
  return TNODB.put(o, ph).then(function () { delete r.fresh; if (!r.ph || ph) delete TNO.mem[r.op]; }, function () { TNO.mem[r.op] = 1; if (ph) TNO.ph[r.id] = ph; delete r.fresh; });
}
function tnoPhoto(id) { return TNO.ph[id] ? Promise.resolve(TNO.ph[id]) : TNODB.photo(id).catch(function () { return null; }); }
/** حفظ سجل: على الموبايل الأول. st = {rid، base}: رقم السجل والنسخة اللي المستخدم شافها. بيرجّع رسالة صريحة إنه لسه ما وصلش السيرفر. */
function tnoSave(t, kind, st, parent, data, ph) {
  var q = tnoMine(t).filter(function (r) { return r.id === st.rid; }), z = q[q.length - 1], p = TNO.last[st.rid], r;
  if (z && !z.tried && !z.done && !z.fin) { r = z; r.data = data; r.err = ''; r.stop = 0; r.next = 0; } // لسه ما اتبعتتش: نفس العملية بالكلام الجديد
  else {
    r = { op: tnId(), id: st.rid, t: t, me: vMe(), kind: kind, parent: parent || null, base: st.base, prev: '', data: data, ph: ph ? 1 : 0, at: Date.now(), n: ++TNO.n, tries: 0, next: 0, err: '', fresh: 1 };
    if (z) r.prev = z.op; else if (p && p.ver > st.base) { r.prev = p.op; if (p.was === st.base) r.base = p.ver; }
    else if (!st.base) { var i = tnCur(t) && tnCur(t).items[st.rid]; if (i && i.ver === 1 && i.by === vMe()) r.base = 1; } // إضافتنا وصلت قبل ما التطبيق يتقفل
    if (!TNO.l.length && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(tnQuiet);
    TNO.l.push(r);
  }
  return tnoKeep(r, ph).then(function () { tnoRun(); return TNO.mem[r.op] ? 'الموبايل مش قادر يخزّن. ما تقفلش التطبيق لحد ما الشغل يترفع.' : 'محفوظ على الموبايل، وهيترفع لوحده.'; });
}
function tnoDrop(r) { TNO.l = TNO.l.filter(function (x) { return x !== r; }); delete TNO.mem[r.op]; if (r.ph) delete TNO.ph[r.id]; return TNODB.del(r).catch(tnQuiet); }

// ---------- الرفع ----------
/** اللي ينفع يتبعت دلوقتي: اللي جوه مكان أو على صورة لسه ما وصلوش بيستنى، والتعديل بيستنى اللي قبله. */
function tnoNext() {
  var l = tnoMine(), now = Date.now(), un = {}; l.forEach(function (r) { if (!r.done && !r.fin) un[r.id] = 1; });
  return l.filter(function (r) { return !r.stop && r.next <= now && (r.done || r.fin || !un[r.parent] && !un[(r.data || {}).gen] && !l.some(function (x) { return x !== r && x.op === r.prev && !x.done && !x.fin; })); })[0];
}
function tnoLater(ms) { clearTimeout(TNO.timer); TNO.timer = setTimeout(tnoRun, ms); }
/** بعد الدخول، ورجوع النت، والرجوع للتطبيق، وزرار «ارفع دلوقتي». */
function tnoKick(all) {
  TNO.auth = false; TNO.wait = 0; if (all === true) tnoMine().forEach(function (r) { r.next = 0; if (r.stop && r.done) { r.stop = 0; r.tries = 0; } });
  return tnoLoad().then(function () { tnoDraw(); tnoRun(); });
}
function tnoNet(e) { return !!e.lost || navigator.onLine === false || e.message === TN_NET || UP_NET.test(e.message); }
function tnoRun() {
  if (TNO.run || TNO.auth || navigator.onLine === false || !signedIn() || !vMe() || PROF.status !== 'active' || !tnoMine().length) return;
  var me = vMe(), busy = false, stop = false;
  var loop = function () {
    var r = !stop && vMe() === me && tnoNext(); if (!r) return;
    return tnoOne(r, me).then(function () { TNO.wait = 0; TNO.err = ''; tnoDraw(r.t); }, function (e) {
      if (tnAuth(e)) { stop = TNO.auth = true; return; }
      if (tnoNet(e)) { stop = true; TNO.err = e.message; TNO.wait = Math.min(60000, (TNO.wait || 2000) * 2); r.next = Date.now() + TNO.wait + 1000; return; } // المرة الجاية غيرها ياخد دوره: حاجة واحدة ما توقّفش الباقي
      r.err = r.done && r.st === 'held' && /مش مفتوح لحسابك|فولدرات العطاء/.test(e.message) ? 'فولدر العطاء لسه ما اتجهزش. خلّي المدير يدوس «تجهيز الفولدر» في بيانات العطاء، وبعدها جرّب تاني.' : String(e.message).slice(0, 250); r.tries++; if (r.tries >= 4 || !r.done) r.stop = 1; r.next = Date.now() + 4000 * r.tries; return tnoKeep(r).then(function () { tnoDraw(r.t); });
    }).then(loop);
  };
  TNO.run = true; // نافذتين مفتوحين: واحدة بس اللي ترفع
  Promise.resolve(navigator.locks ? navigator.locks.request('tn_out', { ifAvailable: true }, function (k) { if (!k) { busy = true; return; } return tnoLoad().then(loop); }) : loop()).catch(function (e) { TNO.err = e.message; }).then(function () {
    TNO.run = false; tnoDraw(); if (vMe() !== me || TNO.auth) return;
    var l = tnoMine().filter(function (r) { return !r.stop; }); if (!l.length) return;
    tnoLater(busy ? 5000 : TNO.wait || Math.max(300, Math.min.apply(null, l.map(function (r) { return r.next || 0; })) - Date.now()));
  });
}
function tnoOne(r, me) {
  if (r.fin) return tnoFin(r);
  if (r.done) return tnoUp(r, me);
  r.tried = 1; // قبل الإرسال: لو التطبيق اتقفل دلوقتي، المحاولة الجاية بنفس الرقم ونفس الكلام
  return tnoKeep(r).then(function () {
    if (vMe() !== me) throw tnE(TN_LOST, 'lost'); var o = { op: r.op, id: r.id, kind: r.kind, parent: r.parent, base: r.base, data: r.data }; if (r.prev) o.prev = r.prev;
    return tnRpc('tn_push', { p_tender: r.t, p_ops: [o] });
  }).then(function (l) {
    var x = Array.isArray(l) && l.length === 1 && l[0] && l[0].op === r.op ? l[0] : {};
    if (x.status === 'error') { r.tried = 0; throw tnE(x.error || TN_ODD); } // السيرفر ما حفظش حاجة منها
    if (['ok', 'same', 'conflict', 'held'].indexOf(x.status) < 0) throw tnE(TN_ODD, 'lost');
    r.st = x.status; r.err = ''; r.tries = 0;
    if (x.ver && x.status !== 'conflict') { TNO.last[r.id] = { op: r.op, ver: x.ver, was: r.base }; tnoMine(r.t).forEach(function (y) { if (y.prev === r.op) { y.base = x.ver; tnoKeep(y); } }); }
    if (r.ph && x.status !== 'conflict') r.done = 1; else r.fin = 1;
    return tnoKeep(r);
  }, function (e) { if (!tnAuth(e) && !tnoNet(e)) r.tried = 0; throw e; });
}
function tnoUp(r, me) {
  return tnoPhoto(r.id).then(function (p) {
    if (!p) { r.tries = 9; throw tnE('الصورة مش موجودة على الموبايل ده. امسحها وصوّرها تاني.'); }
    if (vMe() !== me) throw tnE(TN_LOST, 'lost');
    var n = p.d.length * 3 / 4 - (/==$/.test(p.d) ? 2 : /=$/.test(p.d) ? 1 : 0);
    return tnDrive('upload', r.t, { item: r.id, b64: p.d, size: n, mime: 'image/jpeg' });
  }).then(function (x) {
    if (!x || x.status !== 'ok' && x.status !== 'held' || typeof x.file !== 'string' || !x.file) throw tnE(TN_ODDF);
    if (x.status === 'held') { r.st = 'held'; r.fin = 1; return tnoKeep(r); }
    return tnPull(r.t).then(function () {
      var i = tnCur(r.t).items[r.id]; if (i && !i.del && !i.file) throw tnE(TN_ODDF); // الرد قال اترفع والقاعدة مش شايفاه: النسخة اللي على الموبايل تفضل
      if (i && i.del) toast('حد مسح الصورة أو مكانها وقت الرفع.', 6000); r.fin = 1; return tnoKeep(r);
    }, function (e) { if (tnAuth(e)) throw e; if (!e.shut) throw tnE(e.message, 'lost'); r.fin = 1; return tnoKeep(r); });
  });
}
/** اتأكد. بنسحب الأول علشان السجل ما يختفيش من الشاشة، وبعدها بيتشال من الموبايل. */
function tnoFin(r) {
  return tnPull(r.t).catch(function (e) { if (tnAuth(e)) throw e; if (!e.shut) throw tnE(e.message, 'lost'); }).then(function () { return tnoDrop(r); }).then(function () {
    if (r.st === 'held') toast('العطاء اتقفل أو إنت اتشلت من الفريق. شغلك اتحفظ لحد ما المدير يقرر.', 6000);
    else if (r.st === 'conflict') toast('نفس السجل اتعدّل من مكان تاني. النسختين اتحفظوا، واختاروا من تبويب «محتاج قرار».', 6000);
    else if (!tnoMine().length) toast('✔ كله اتحفظ على السيرفر', 3000);
  });
}
/** بيمسح من الموبايل حاجة السيرفر ما استلمهاش، ومعاها اللي جواها. */
function tnoCut(t, ids) { return Promise.all(tnoMine(t).filter(function (r) { return ids.indexOf(r.id) >= 0; }).map(tnoDrop)).then(function () { tnoDraw(t); }); }
function tnoDraw(t) { if (TN.me) tnDraw(t); }

/** شريط الحالة: كام حاجة لسه على الموبايل، وإيه اللي واقف وليه. */
function tnoBar(t) {
  var l = tnoMine(t), ph = l.filter(function (r) { return r.ph; }).length, bad = l.filter(function (r) { return r.stop; }), mem = l.some(function (r) { return TNO.mem[r.op]; }); if (!l.length) return '';
  var why = TNO.auth ? 'الجلسة انتهت. سجّل دخول تاني علشان يترفع.' : navigator.onLine === false ? 'مفيش نت. هيترفع لوحده لما النت يرجع.' : TNO.err ? 'الرفع وقف، وبيجرّب تاني لوحده.' : l.length > bad.length ? 'بيترفع دلوقتي.' : '';
  return '<div class="alert warn tno" role="status"><div class="row"><span class="grow"><b class="vn">' + l.length + '</b> <span>حاجة لسه على الموبايل وما وصلتش السيرفر.</span>' + (ph ? ' <span>منها صور:</span> <b class="vn">' + ph + '</b>' : '') + (why ? '<br><span>' + why + '</span>' : '') + (mem ? '<br><b>الموبايل مش قادر يخزّن. ما تقفلش التطبيق لحد ما الشغل يترفع.</b>' : '') + '</span>' +
    (TNO.auth ? vBtn('سجّل دخول', 'fail(new Error(\'AUTH: سجّل دخول تاني علشان شغلك يترفع\'))', '', 'pri') : vBtn('ارفع دلوقتي', 'tnoKick(true)', 'upload', 'secondary')) + '</div>' +
    bad.map(function (r) { return '<div class="row tno-x"><span class="grow"><b><span>' + TN_KIND[r.kind] + '</span></b> <span class="nt">' + esc(boqShort(r.data.text || r.data.name || r.data.dtype || r.data.note || '')) + '</span><br><span>ما دخلش:</span> <span>' + esc(r.err) + '</span></span>' + vBtn('جرّب تاني', 'tnoAgain(\'' + r.op + '\')', '', 'secondary') + (r.done ? '' : vBtn('امسحه من الموبايل', 'tniDel(\'' + r.t + '\',\'' + r.id + '\')', 'trash', 'ghost')) + '</div>'; }).join('') + '</div>';
}
function tnoAgain(op) { tnoMine().forEach(function (r) { if (r.op === op) { r.stop = 0; r.tries = 0; r.next = 0; } }); tnoKick(); }
/** في قايمة العطاءات: شغل على الموبايل ده لأي عطاء، حتى لو العطاء نفسه ما اتفتحش (مفيش نت). */
TNX.top = function () {
  var by = {}; tnoMine().forEach(function (r) { by[r.t] = (by[r.t] || 0) + 1; });
  return Object.keys(by).length ? tnoBar() + '<div class="vacts" style="margin-bottom:12px">' + Object.keys(by).map(function (t) { var x = TN.l && TN.l.list.filter(function (y) { return y.id === t; })[0]; return vBtn(x ? '<span class="nt">' + esc(x.no + ' · ' + x.name) + '</span>' : 'افتح العطاء', 'vgo(\'tender/' + t + '/ins\')', 'camera', 'secondary'); }).join('') + '</div>' : '';
};
TNX.boot = function () { tnoKick(true); };
(function () {
  var b = afterLogin, c = signOutNow;
  afterLogin = function () { b(); if (PROF && PROF.status === 'active' && tnMay()) tnoKick(true); };
  signOutNow = function () { TNO.src = {}; TNO.last = {}; clearTimeout(TNO.timer); c(); }; // الشغل نفسه بيفضل باسم صاحبه لحد ما يدخل تاني
  window.addEventListener('online', function () { if (signedIn() && tnMay()) tnoKick(); });
  window.addEventListener('offline', function () { tnoDraw(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && signedIn() && tnMay() && !TNO.auth) tnoKick(); });
  window.addEventListener('beforeunload', function (e) { if (Object.keys(TNO.mem).length) { e.preventDefault(); e.returnValue = ''; } });
})();
