/**
 * الدراسات والعطاءات: شغل المعاينة على الموبايل لحد ما السيرفر يأكده.
 * كل حفظ بيتكتب على الموبايل الأول (IndexedDB) وبعدين بيتبعت لوحده. السجل والصورة ما بيتمسحوش من الموبايل غير بعد رد السيرفر على الحاجة دي بالذات.
 * التطبيق ممكن يبقى مفتوح في نافذتين: اللي متخزن على الموبايل هو المرجع، وكل تعديل عليه بيقراه ويكتبه في خطوة واحدة.
 * شغلانة: {op: رقم العملية، ثابت في كل محاولة، وبيتغيّر لو الكلام اتغيّر قبل ما تتبعت، id: السجل، t: العطاء، me: صاحبها، kind، parent، base، data، ph: معاها صورة،
 *   prev: العملية اللي المستخدم كان شايفها وعدّل عليها، after: عملية على نفس السجل من نافذة تانية ما كانش شايفها، فبنستناها والسيرفر بيطلّع نسختين،
 *   tried: اتبعتت ومش عارفين ردها، done: السجل وصل والصورة لسه، fin: كله وصل ومستنيين السحب، stop: السيرفر رفضها ومحتاجة المستخدم، err، next، slow}
 */
var TNO = { l: [], mem: {}, ph: {}, n: 0, run: false, timer: 0, wait: 0, till: 0, auth: false, err: '', src: {}, told: false };
var TN_MS = { rpc: 45000, up: 180000 }; // المتصفح نفسه ممكن يستنى رد ما بيجيش كذا دقيقة
var TNODB = (function () {
  var opened = null;
  function open() {
    if (!opened) opened = new Promise(function (res, rej) {
      var r = indexedDB.open('tn_out', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('ops'); r.result.createObjectStore('ph'); };
      r.onsuccess = function () { r.result.onclose = r.result.onversionchange = function () { try { r.result.close(); } catch (e) { } opened = null; }; res(r.result); }; r.onerror = r.onblocked = function () { rej(r.error || new Error('db')); };
    }).catch(function (e) { opened = null; throw e; }); // المرة الجاية بنفتح من الأول
    return opened;
  }
  /** fn(السجلات، الصور، set): set(قيمة) هي اللي بترجع بعد ما الخطوة كلها تخلص. */
  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (res, rej) {
        var v, t; try { t = db.transaction(['ops', 'ph'], mode); } catch (e) { opened = null; throw e; }
        fn(t.objectStore('ops'), t.objectStore('ph'), function (x) { v = x; });
        t.oncomplete = function () { res(v); }; t.onerror = t.onabort = function () { rej(t.error || new Error('db')); };
      });
    });
  }
  var get = function (q, f) { q.onsuccess = function () { f(q.result); }; }, write = function (fn) { return tx('readwrite', fn); };
  return {
    write: write,
    all: function () { return tx('readonly', function (o, p, set) { get(o.getAll(), set); }); },
    photo: function (id) { return tx('readonly', function (o, p, set) { get(p.get(id), set); }); },
    put: function (r, ph) { return write(function (o, p) { o.put(r, r.op); if (ph) p.put(ph, r.id); }); }, // السجل وصورته مع بعض، أو ولا واحد
    /** يغيّر في الشغلانة اللي على الموبايل. بيرجّعها، أو ولا حاجة لو نافذة تانية خلّصتها أو بدّلتها. */
    mark: function (op, x) { return write(function (o, p, set) { get(o.get(op), function (r) { if (r) { Object.assign(r, x); o.put(r, op); set(r); } }); }); },
    /** fn(كل الشغل) بترجّع {put، del}: اللي يتكتب واللي يتمسح في نفس الخطوة. */
    edit: function (fn, ph) { return write(function (o, p, set) { get(o.getAll(), function (l) { var x = fn(l) || {}; if (x.del) { o.delete(x.del.op); if (x.del.ph && !x.put) p.delete(x.del.id); } if (x.put) { o.put(x.put, x.put.op); if (ph) p.put(ph, x.put.id); } set(x); }); }); },
    del: function (r) { return write(function (o, p) { o.delete(r.op); if (r.ph) p.delete(r.id); }); },
    /** يمسح شغل السجلات دي اللي المستخدم شافه (seen). safe: لو فيه تعديل ما شافوش بيرجّع 'new'، ولو حاجة منها اتبعتت بيرجّع false، وفي الحالتين ما بيمسحش ولا واحدة. */
    cut: function (me, ids, seen, safe) {
      return write(function (o, p, set) { get(o.getAll(), function (l) {
        if (safe && tnoNew(l, me, ids, seen)) return set('new');
        l = l.filter(function (r) { return r.me === me && ids.indexOf(r.id) >= 0 && seen[r.op]; }); if (safe && l.some(tnoSent)) return set(false);
        l.forEach(function (r) { o.delete(r.op); if (r.ph) p.delete(r.id); }); set(true);
      }); });
    }
  };
})();
/** فيه شغل على السجلات دي أو جواها المستخدم ما شافوش؟ (نافذة تانية كتبته) */
function tnoNew(l, me, ids, seen) { return l.some(function (r) { return r.me === me && !seen[r.op] && (ids.indexOf(r.id) >= 0 || ids.indexOf(r.parent) >= 0 || ids.indexOf((r.data || {}).gen) >= 0); }); }
function tnoSeen() { var o = {}; tnoMine().forEach(function (r) { o[r.op] = 1; }); return o; }
/** قبل أي مسح: بيقرا اللي على الموبايل نفسه. لو القراية وقعت بنكمّل، والمسح نفسه ما بيلمسش غير اللي في seen. */
function tnoFresh(ids, seen) { return TNODB.all().then(function (l) { return tnoNew(l, vMe(), ids, seen); }, function () { return false; }); }
var TNO_NEW = 'ما اتمسحش: فيه تعديل جديد عليه ما كنتش شايفه. راجعه، ولو لسه عايز تمسح دوس تاني.';
function tnoSent(r) { return !!(r.done || r.fin || r.tried && !r.stop); }
/** الشغل ده لصاحبه بس. حساب تاني على نفس الموبايل ما بيشوفوش وما بيرفعوش. */
function tnoMine(t) { var me = vMe(); return !me ? [] : TNO.l.filter(function (r) { return r.me === me && (!t || r.t === t); }).sort(function (a, b) { return a.at - b.at || a.n - b.n; }); }
function tnoSync(r, x) { Object.keys(r).forEach(function (k) { if (!(k in x)) delete r[k]; }); return Object.assign(r, x); }
function tnoPutIn(x) { var r = TNO.l.filter(function (y) { return y.op === x.op; })[0]; if (r) return tnoSync(r, x); TNO.l.push(x); return x; }
/** اللي في الذاكرة بيبقى زي اللي على الموبايل بالظبط، إلا اللي الموبايل ما قدرش يخزّنه. */
function tnoLoad() {
  return TNODB.all().then(function (l) {
    var on = {}, gone = {}; l.forEach(function (r) { on[r.op] = 1; });
    TNO.l = TNO.l.filter(function (r) { if (on[r.op] || TNO.mem[r.op]) return true; if (r.me === vMe()) gone[r.t] = 1; return false; });
    l.forEach(function (r) { if (!TNO.mem[r.op]) tnoPutIn(r); });
    Object.keys(gone).forEach(function (t) { var c = tnCur(t); if (c && c.d) tnPull(t).then(function () { tnoDraw(t); }, tnQuiet); }); // نافذة تانية رفعته: نجيب النسخة الجديدة
  }).catch(tnQuiet);
}
/** تغيير حالة شغلانة. بيرجّع false لو ما بقتش موجودة (نافذة تانية خلّصتها، أو المستخدم مسحها). */
function tnoMark(r, x) {
  var mem = function () { TNO.mem[r.op] = 1; return true; };
  if (TNO.l.indexOf(r) < 0) return Promise.resolve(false);
  if (TNO.mem[r.op]) { Object.assign(r, x); return TNODB.put(Object.assign({}, r), TNO.ph[r.id]).then(function () { delete TNO.mem[r.op]; return true; }, mem); }
  return TNODB.mark(r.op, x).then(function (y) { if (y) { tnoSync(r, y); return true; } TNO.l = TNO.l.filter(function (z) { return z !== r; }); return false; }, function () { Object.assign(r, x); return mem(); });
}
/** الصورة من الموبايل. لو القراية نفسها فشلت بيرفض، ودي غير إن الصورة مش موجودة. */
function tnoPhoto(id) { return TNO.ph[id] ? Promise.resolve(TNO.ph[id]) : TNODB.photo(id); }
/** حفظ سجل: على الموبايل الأول. st = {rid، base، op}: السجل، والنسخة اللي المستخدم شافها، والشغلانة اللي كانت مستنية عليه وقتها.
 *  لو النافذة التانية عدّلت من وراه، تعديله بيروح لوحده من غير prev، فالسيرفر بيحفظ النسختين للاختيار. بيرجّع رسالة صريحة إنه لسه ما وصلش السيرفر. */
function tnoSave(t, kind, st, parent, data, ph) {
  var me = vMe(), seen = st.op || '';
  var make = function (l, keep) {
    l = l.filter(function (r) { return r.me === me && r.id === st.rid; }).sort(function (a, b) { return a.at - b.at || a.n - b.n; }); var z = l[l.length - 1], own = z && z.op === seen, i = tnCur(t) && tnCur(t).items[st.rid];
    if (own && !keep && !tnoSent(z)) return { del: z, put: Object.assign({}, z, { op: tnId(), data: data, err: '', stop: 0, next: 0, tries: 0, tried: 0 }) }; // لسه ما اتبعتتش: بتتبدّل
    return { put: { op: tnId(), id: st.rid, t: t, me: me, kind: kind, parent: parent || null, base: !st.base && !z && i && !i.del && i.by === me && tnSameData(data, i.data) ? i.ver : st.base, prev: !z || own ? seen : '', after: z && !own ? z.op : '', data: data, ph: ph ? 1 : 0, at: Math.max(Date.now(), z ? z.at + 1 : 0), n: ++TNO.n, tries: 0, next: 0, err: '' } };
  };
  if (!TNO.l.length && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(tnQuiet);
  return (TNO.mem[seen] ? Promise.reject(new Error('mem')) : TNODB.edit(make, ph)).catch(function () { var x = make(TNO.l, true); TNO.mem[x.put.op] = 1; if (ph) TNO.ph[st.rid] = ph; return x; }).then(function (x) {
    if (x.del) TNO.l = TNO.l.filter(function (r) { return r.op !== x.del.op; }); tnoPutIn(x.put); tnoRun();
    return TNO.mem[x.put.op] ? 'الموبايل مش قادر يخزّن. ما تقفلش التطبيق لحد ما الشغل يترفع.' : 'محفوظ على الموبايل، وهيترفع لوحده.';
  });
}
function tnoDrop(r) { TNO.l = TNO.l.filter(function (x) { return x !== r; }); delete TNO.mem[r.op]; if (r.ph) delete TNO.ph[r.id]; return TNODB.del(r).catch(tnQuiet); }

// ---------- الرفع ----------
/** خطوة (أو خطوة أم) لسه السيرفر ما عندوش، وهتتبعت: اللي مربوط بيها بيستناها. لو هي نفسها واقفة أو مستنية حاجة واقفة ما بتوقّفش حد: القاعدة بتحتفظ برقمها، والربط بيكمل لما توصل. */
function tnoStepWait(l, t, id) {
  if (!id || tnCur(t) && tnCur(t).items[id]) return false; var left = l.filter(function (r) { return !r.done && !r.fin; }), dead = function (k, seen) { return !!k && seen.indexOf(k) < 0 && left.some(function (r) { return r.id === k && (r.stop || dead(r.parent, seen.concat(k)) || dead((r.data || {}).gen, seen.concat(k)) || dead((r.data || {}).place, seen.concat(k))); }); };
  return left.some(function (r) { return r.id === id; }) && !dead(id, []);
}
/** اللي ينفع يتبعت: اللي جوه مكان أو على صورة لسه ما وصلوش بيستنى، والتعديل بيستنى اللي قبله. ميعاد المحاولة (next) بيتشاف بره. */
function tnoCan() {
  var l = tnoMine(), un = {}; l.forEach(function (r) { if (!r.done && !r.fin) un[r.id] = 1; });
  return l.filter(function (r) { return !r.stop && (r.done || r.fin || !un[r.parent] && !un[(r.data || {}).gen] && !un[(r.data || {}).place] && !tnoStepWait(l, r.t, (r.data || {}).step) && !tnoStepWait(l, r.t, (r.data || {}).grp) && !l.some(function (x) { return x !== r && !x.done && !x.fin && (x.op === r.prev || x.op === r.after && !x.stop); })); });
}
function tnoNext() { var now = Date.now(); return tnoCan().filter(function (r) { return r.next <= now; })[0]; }
function tnoLater(ms) { clearTimeout(TNO.timer); TNO.timer = setTimeout(tnoRun, ms); }
/** بعد الدخول، ورجوع النت، والرجوع للتطبيق، وزرار «ارفع دلوقتي». */
function tnoKick(all) {
  var had = tnoMine().length; TNO.auth = false; TNO.wait = 0;
  return tnoLoad().then(function () {
    var shut = function (r) { return r.stop && /مش مفتوح لحسابك/.test(r.err); }; // ممكن الحساب كان موقوف ورجع: بيجرّب مرة مع كل رجوع للتطبيق
    return Promise.all(tnoMine().filter(function (r) { return shut(r) || all === true && (r.next || r.stop && r.done); }).map(function (r) { return tnoMark(r, shut(r) || r.stop && r.done ? { next: 0, stop: 0, tries: 0 } : { next: 0 }); }));
  }).then(function () {
    if (tnoMine().length && !tnMay() && !TNO.told) { TNO.told = true; toast('عندك شغل معاينة لسه على الموبايل. بيترفع لمدير القسم علشان يراجعه.', 6000); }
    if (had || tnoMine().length) tnoDraw(); tnoRun(); // من غير شغل مستني مفيش رسمة زيادة
  });
}
function tnoNet(e) { return !!e.lost || navigator.onLine === false || e.message === TN_NET || UP_NET.test(e.message); }
function tnoRun() {
  if (TNO.run || TNO.auth || navigator.onLine === false || !signedIn() || !vMe() || PROF.status !== 'active' || !tnoMine().length) return;
  var me = vMe(), busy = false, stop = false;
  var loop = function () {
    var r = !stop && vMe() === me && tnoNext(); if (!r) return;
    return tnoOne(r, me).then(function () { TNO.wait = 0; TNO.err = ''; tnoDraw(r.t); }, function (e) {
      if (tnAuth(e)) { stop = TNO.auth = true; return; }
      if (tnoNet(e)) { stop = true; TNO.err = e.message; TNO.wait = Math.min(60000, (TNO.wait || 2000) * 2); TNO.till = Date.now() + TNO.wait; return tnoMark(r, { next: TNO.till + 1000, slow: (r.slow || 0) + (e.slow ? 1 : 0) }); } // المرة الجاية غيرها ياخد دوره: حاجة واحدة ما توقّفش الباقي
      var n = r.tries + 1; return tnoMark(r, { tried: 0, tries: n, stop: n >= 4 || !r.done || /الرفع مقفول/.test(e.message) ? 1 : 0, next: Date.now() + 4000 * n, err: r.done && r.st === 'held' && /مش مفتوح لحسابك|فولدرات العطاء/.test(e.message) ? 'فولدر العطاء لسه ما اتجهزش. خلّي المدير يدوس «تجهيز الفولدر» في بيانات العطاء، وبعدها جرّب تاني.' : String(e.message).slice(0, 250) }).then(function () { return r.done ? 0 : tnoPass(r); }).then(function () { tnoDraw(r.t); });
    }).then(loop);
  };
  TNO.run = true; // نافذتين مفتوحين: واحدة بس اللي ترفع
  Promise.resolve(navigator.locks ? navigator.locks.request('tn_out', { ifAvailable: true }, function (k) { if (!k) { busy = true; return; } return tnoLoad().then(loop); }) : loop()).catch(function (e) { TNO.err = e.message; }).then(function () {
    TNO.run = false; tnoDraw(); if (vMe() !== me || TNO.auth) return;
    if (!tnoMine().some(function (r) { return !r.stop; })) return; var l = tnoCan();
    tnoLater(busy || !l.length ? 5000 : Math.max(300, Math.max(TNO.wait ? TNO.till : 0, Math.min.apply(null, l.map(function (r) { return r.next || 0; }))) - Date.now())); // أقرب ميعاد في الطابور، ومش قبل ما فترة النت الواقع تخلص
  });
}
/** السيرفر رفضها وما حفظش منها حاجة، والمستخدم عدّل عليها بعدها: التعديل الأخير بياخد مكانها. */
function tnoPass(r) {
  return TNODB.edit(function (l) { var y = l.filter(function (x) { return x.prev === r.op && x.id === r.id && x.me === r.me; })[0]; return y && l.some(function (x) { return x.op === r.op; }) ? { del: r, put: Object.assign(y, { prev: r.prev, base: r.base, after: r.after }) } : null; }).then(function (x) { return x.put && tnoLoad(); }, tnQuiet);
}
function tnoOne(r, me) {
  if (r.fin) return tnoFin(r);
  if (r.done) return tnoUp(r, me);
  return tnoMark(r, { tried: 1 }).then(function (ok) { // قبل الإرسال: لو التطبيق اتقفل دلوقتي، المحاولة الجاية بنفس الرقم ونفس الكلام. ومن هنا محدش يقدر يبدّل الكلام
    if (!ok) return tnoLoad(); if (vMe() !== me) throw tnE(TN_LOST, 'lost');
    var o = { op: r.op, id: r.id, kind: r.kind, parent: r.parent, base: r.base, data: r.data }; if (r.prev) o.prev = r.prev;
    return tnTime(tnRpc('tn_push', { p_tender: r.t, p_ops: [o] }), TN_MS.rpc).then(function (l) {
      var x = Array.isArray(l) && l.length === 1 && l[0] && l[0].op === r.op ? l[0] : {};
      if (x.status === 'error') throw tnE(x.error || TN_ODD); // السيرفر ما حفظش حاجة منها
      if (['ok', 'same', 'conflict', 'held'].indexOf(x.status) < 0) throw tnE(TN_ODD, 'lost');
      return tnoMark(r, Object.assign({ st: x.status, err: '', tries: 0 }, r.ph && x.status !== 'conflict' ? { done: 1 } : { fin: 1 }));
    });
  });
}
function tnoUp(r, me) {
  return tnoPhoto(r.id).catch(function () { throw tnE('مش قادر أقرا الصورة من الموبايل دلوقتي.', 'lost'); }).then(function (p) {
    if (!p && TNO.src[r.id]) p = { d: TNO.src[r.id].split(',')[1] };
    if (!p) { r.tries = 9; throw tnE('الصورة مش موجودة على الموبايل ده. امسحها وصوّرها تاني.'); }
    if (vMe() !== me) throw tnE(TN_LOST, 'lost');
    var n = p.d.length * 3 / 4 - (/==$/.test(p.d) ? 2 : /=$/.test(p.d) ? 1 : 0);
    return tnTime(tnDrive('upload', r.t, { item: r.id, b64: p.d, size: n, mime: 'image/jpeg' }), TN_MS.up * (1 + Math.min(2, r.slow || 0))); // الإعادة ما بتكررش: السيرفر بيدوّر على ملف السجل ده الأول
  }).then(function (x) {
    if (!x || x.status !== 'ok' && x.status !== 'held' || typeof x.file !== 'string' || !x.file) throw tnE(TN_ODDF);
    if (x.status === 'held') return tnoMark(r, { st: 'held', fin: 1 });
    return tnPull(r.t).then(function () {
      if (TNO.l.indexOf(r) < 0) return; var i = tnCur(r.t).items[r.id]; if (i && !i.del && !i.file) throw tnE(TN_ODDF); // الرد قال اترفع والقاعدة مش شايفاه: النسخة اللي على الموبايل تفضل
      if (i && i.del) toast('حد مسح الصورة أو مكانها وقت الرفع.', 6000); return tnoMark(r, { fin: 1 });
    }, function (e) { if (tnAuth(e)) throw e; if (!e.shut) throw tnE(e.message, 'lost'); return tnoMark(r, { fin: 1 }); });
  });
}
/** اتأكد. بنسحب الأول علشان السجل ما يختفيش من الشاشة، وبعدها بيتشال من الموبايل. */
function tnoFin(r) {
  return tnPull(r.t).catch(function (e) { if (tnAuth(e)) throw e; if (!e.shut) throw tnE(e.message, 'lost'); }).then(function () { return tnoDrop(r); }).then(function () {
    if (r.st === 'held' && !tnMay()) toast('شغلك وصل لمدير القسم علشان يراجعه.', 6000);
    else if (r.st === 'held') toast('العطاء اتقفل أو إنت اتشلت من الفريق. شغلك اتحفظ لحد ما المدير يقرر.', 6000);
    else if (r.st === 'conflict') toast('نفس السجل اتعدّل من مكان تاني. النسختين اتحفظوا، واختاروا من تبويب «محتاج قرار».', 6000);
    else if (!tnoMine().length) toast('✔ كله اتحفظ على السيرفر', 3000);
  });
}
/** بيمسح من الموبايل السجلات دي وصورها، اللي في seen بس. من غير all: لو حاجة منها اتبعتت للسيرفر بيرجّع false، ولو فيه تعديل جديد بيرجّع 'new'، ومش بيمسح. */
function tnoCut(t, ids, seen, all) {
  var mem = tnoMine(t).filter(function (r) { return TNO.mem[r.op] && ids.indexOf(r.id) >= 0; }); if (!all && mem.some(tnoSent)) return Promise.resolve(false);
  return TNODB.cut(vMe(), ids, seen, !all).catch(function () { return mem.length > 0; }).then(function (ok) { return ok === true ? Promise.all(mem.map(tnoDrop)).then(tnoLoad).then(function () { tnoDraw(t); return true; }) : tnoLoad().then(function () { tnoDraw(t); return ok; }); });
}
/** المدير رفض الشغل المحجوز قبل ما الصورة تترفع، أو الرفع اتقفل: صاحبها بس اللي يقرر يمسحها. */
function tnoKill(op) {
  var r = tnoMine().filter(function (x) { return x.op === op; })[0], seen = tnoSeen(); if (!r) return;
  askBox({ icon: 'trash', title: 'مسح من الموبايل؟', text: r.ph ? 'الصورة دي ما وصلتش السيرفر، ومش هترجع.' : 'ده لسه على الموبايل بس، ومش هيرجع.', ok: 'امسح', cancel: 'رجوع', warn: true }).then(function (y) {
    if (y) return tnoFresh([r.id], seen).then(function (n) { if (n) { toast(TNO_NEW, 7000); return tnoLoad().then(function () { tnoDraw(); }); } if (TNO.l.indexOf(r) >= 0 && r.stop) return tnoDrop(r).then(function () { tnoDraw(); }); });
  });
}
function tnoDraw(t) { if (!tnMay()) { if (S.view === 'home') vLater(); } else if (TN.me) tnDraw(t); }

/** شريط الحالة: كام حاجة لسه على الموبايل، وإيه اللي واقف وليه. */
function tnoBar(t) {
  var l = tnoMine(t), ph = l.filter(function (r) { return r.ph; }).length, bad = l.filter(function (r) { return r.stop; }), mem = l.some(function (r) { return TNO.mem[r.op]; }); if (!l.length) return '';
  var why = TNO.auth ? 'الجلسة انتهت. سجّل دخول تاني علشان يترفع.' : navigator.onLine === false ? 'مفيش نت. هيترفع لوحده لما النت يرجع.' : TNO.err ? 'الرفع وقف، وبيجرّب تاني لوحده.' : l.length > bad.length ? 'بيترفع دلوقتي.' : '';
  return '<div class="alert warn tno" role="status"><div class="row"><span class="grow"><b class="vn">' + l.length + '</b> <span>حاجة لسه على الموبايل وما وصلتش السيرفر.</span>' + (ph ? ' <span>منها صور:</span> <b class="vn">' + ph + '</b>' : '') + (tnMay() ? '' : '<br><span>إنت مش في القسم دلوقتي، فالشغل ده بيروح لمدير القسم يراجعه.</span>') + (why ? '<br><span>' + why + '</span>' : '') + (mem ? '<br><b>الموبايل مش قادر يخزّن. ما تقفلش التطبيق لحد ما الشغل يترفع.</b>' : '') + '</span>' +
    (TNO.auth ? vBtn('سجّل دخول', 'fail(new Error(\'AUTH: سجّل دخول تاني علشان شغلك يترفع\'))', '', 'pri') : vBtn('ارفع دلوقتي', 'tnoKick(true)', 'upload', 'secondary')) + '</div>' +
    bad.map(function (r) { return '<div class="row tno-x"><span class="grow"><b><span>' + TN_KIND[r.kind] + '</span></b> <span class="nt">' + esc(boqShort(r.data.text || r.data.name || r.data.dtype || r.data.note || '')) + '</span><br><span>ما دخلش:</span> <span>' + esc(r.err) + '</span></span>' + vBtn('جرّب تاني', 'tnoAgain(\'' + r.op + '\')', '', 'secondary') + vBtn('امسحه من الموبايل', r.st === 'held' || !tnCur(r.t) ? 'tnoKill(\'' + r.op + '\')' : 'tniDel(\'' + r.t + '\',\'' + r.id + '\')', 'trash', 'ghost') + '</div>'; }).join('') + '</div>';
}
function tnoAgain(op) { Promise.all(tnoMine().filter(function (r) { return r.op === op; }).map(function (r) { return tnoMark(r, { stop: 0, tries: 0, next: 0 }); })).then(tnoKick); }
/** في قايمة العطاءات: شغل على الموبايل ده لأي عطاء، حتى لو العطاء نفسه ما اتفتحش (مفيش نت). */
TNX.top = function () {
  var by = {}; tnoMine().forEach(function (r) { by[r.t] = (by[r.t] || 0) + 1; });
  return Object.keys(by).length ? tnoBar() + '<div class="vacts" style="margin-bottom:12px">' + Object.keys(by).map(function (t) { var x = TN.l && TN.l.list.filter(function (y) { return y.id === t; })[0]; return vBtn(x ? '<span class="nt">' + esc(x.no + ' · ' + x.name) + '</span>' : 'افتح العطاء', 'vgo(\'tender/' + t + '/ins\')', 'camera', 'secondary'); }).join('') + '</div>' : '';
};
TNX.boot = function () { tnoKick(true); };
/** صفحة العطاء لسه ما اتفتحتش (مفيش نت): اللي مستني على الموبايل بيبان برضه. */
TNX.bar = function (t) { return tnoBar(t); };
(function () {
  // اللي ليه شغل مستني بيترفع حتى لو اتنقل من القسم: السيرفر بيحجزه للمدير. غيره مفيش أي طلب زيادة.
  var b = afterLogin, c = signOutNow, h = renderHome, any = function () { return signedIn() && !!PROF && PROF.status === 'active' && (tnMay() || tnoMine().length > 0); };
  afterLogin = function () { b(); if (PROF && PROF.status === 'active') tnoKick(true); };
  signOutNow = function () { TNO.src = {}; TNO.told = false; clearTimeout(TNO.timer); c(); }; // الشغل نفسه بيفضل باسم صاحبه لحد ما يدخل تاني
  // حساب مش مفعّل: مفيش رفع، بس شاشته بتقول إن شغله لسه على الموبايل. ولما يتفعّل من نفس الشاشة بيكمّل لوحده
  var off = function () { var n = tnoMine().length, x = $('tnoh'); if (x) x.remove(); if (n && S.view === 'home' && PROF && PROF.status !== 'active' && $('app')) $('app').insertAdjacentHTML('beforeend', '<div class="v36" id="tnoh"><div class="alert warn"><b class="vn">' + n + '</b> <span>حاجة لسه على الموبايل وما وصلتش السيرفر.</span><br><span>هتترفع لما حسابك يتفعّل. ما تمسحش التطبيق ولا بيانات المتصفح.</span></div></div>'); };
  renderHome = function () {
    h.apply(this, arguments); if (!PROF || !signedIn() || !$('app')) return;
    if (PROF.status !== 'active') { if (TNO.off !== PROF.id) { TNO.off = PROF.id; tnoLoad().then(off); } return off(); }
    if (TNO.off) { TNO.off = ''; setTimeout(tnoKick, 0, true); }
    if (any() && !tnMay()) $('app').insertAdjacentHTML('afterbegin', '<div class="v36" id="tnoh">' + tnoBar() + '</div>');
  };
  window.addEventListener('online', function () { if (any()) tnoKick(); });
  window.addEventListener('offline', function () { if (any() && tnoMine().length) tnoDraw(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && any() && !TNO.auth) tnoKick(); });
  window.addEventListener('beforeunload', function (e) { if (Object.keys(TNO.mem).length) { e.preventDefault(); e.returnValue = ''; } });
})();
