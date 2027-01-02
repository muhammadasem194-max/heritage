/**
 * الدراسات والعطاءات: القايمة، وبيانات العطاء وفريقه، والمستندات، ومحتاج قرار، والسجل، واعتماد المديرين.
 * الصلاحيات كلها على السيرفر (دوال tn_* في phase26، وTenders.js). الشاشة بتخفي الزراير اللي مش من صلاحية الحساب بس.
 * المسارات: tenders/<الحالة>، tenders/approve، tender/<رقم>/<تبويب>. محتاج نت.
 * قاعدة الحفظ: «اتحفظ» و«اترفع» بيظهروا بس لما السيرفر يأكد الحاجة دي بالذات. رد ضاع = نفس العملية بنفس رقمها بتتبعت الأول.
 */
var TN = {};
/** أجزاء بتتركّب من ملفات تانية: tabs = تبويبات [اسم، عنوان، أيقونة، عدد(c)، رسم]، chk = سطور «جاهزية الدراسة». */
var TNX = { tabs: [], chk: [], open: {}, sub: 'دراسة المشروعات قبل الترسية: مستندات الطرح، وميعاد التقديم، وفريق العطاء', card: 'مستندات الطرح، وميعاد التقديم، وفريق العطاء.' };
var TN_ST = { study: ['تحت الدراسة', 'run', 'edit'], submitted: ['اتقدّم', 'wait', 'upload'], awarded: ['اترسى', 'ok', 'check'], lost: ['ما اترساش', 'bad', 'ban'] };
var TN_KIND = { site: 'الموقع', doc: 'مستند', boq: 'بند مقايسة', step: 'خطوة', place: 'مكان', damage: 'تلف', photo: 'صورة', question: 'سؤال' };
var TN_DOC = ['كراسة', 'مقايسة', 'لوحات', 'أخرى'];
var TN_F = { type: 'النوع', name: 'الاسم', ext: 'نوع الملف', note: 'ملاحظة', no: 'رقم البند', title: 'الوصف', unit: 'الوحدة', qty: 'الكمية', section: 'عنوان مجموعة', lvl: 'المستوى', sort: 'الترتيب', boq: 'بند المقايسة', noboq: 'مالوش بند', done: 'خلصت' };
var TN_MAX = 10 * 1024 * 1024; // السيرفر بيستلم الملف نص base64، أكبر بالتلت

/** بيانات العطاءات للحساب ده بس. لو الحساب اتغيّر بتبدأ من الأول. */
function tnS() { if (TN.me !== vMe()) TN = { me: vMe(), l: null, err: '', at: 0, run: null, t: {}, imp: {}, q: '', bq: '', ap: null, on: {}, files: {}, up: null, no: {}, tries: {} }; return TN; }
function tnId() {
  if (window.crypto.randomUUID) return crypto.randomUUID();
  var a = crypto.getRandomValues(new Uint8Array(16)); a[6] = a[6] & 15 | 64; a[8] = a[8] & 63 | 128;
  return Array.prototype.map.call(a, function (b, i) { return (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') + (b < 16 ? '0' : '') + b.toString(16); }).join('');
}
/** ممكن يبقى ليه عطاءات: الإدارة الهندسية، والمالك ومجلس الإدارة. غيرهم ما بنسألش السيرفر عنهم. */
function tnMay() { return !!PROF && PROF.status === 'active' && (isSuper() || techAll() || PROF.departments.some(function (d) { return isEng(d.id); })); }
/** يظهر في القايمة؟ لمدير، أو موظف القسم، أو اللي ليه عطاء يشوفه. */
var TN_TRY = false;
function tnShow() {
  if (TNX.boot && V.ready && PROF && PROF.status === 'active') { setTimeout(TNX.boot, 0); TNX.boot = null; } // شغل معاينة متساب على الموبايل من فتحة قبل كده، حتى لو صاحبه اتنقل من القسم
  var k = tnKept(); if (!tnMay()) return false;
  if (k && !TN_TRY && V.ready) { TN_TRY = true; setTimeout(tnBack, 0); } // الصفحة اتحملت من جديد، أو الدخول كان من المسار الخفيف
  var s = tnS(); if (!s.l && !s.run && (!s.err || Date.now() - s.at > 15000)) setTimeout(function () { tnListGet().catch(function () { }); }, 0);
  return memberOf('eng_tender') || tnMgr() || !!s.l && (s.l.create || s.l.list.length > 0);
}
/** مدير في واحدة من الإدارتين، معتمد أو لسه. ظهور القسم ليه ما بيدّيش صلاحية. */
function tnMgr() { return !!PROF && PROF.departments.some(function (d) { return d.role === 'admin' && (d.id === 'engineering' || d.id === 'eng_tender'); }); }
var TN_LIST_MS = 25000; // طلب علّق ومارجعش كان بيفضل ماسك القايمة، وكل إعادة بتستناه
/** المهلة بتفك الانتظار بس. الرد اللي يوصل بعدها بيتاخد برضه، لو لسه نفس الحساب وما وصلش رد لطلب أحدث منه: نت بطيء ما يخفيش القسم. */
function tnListGet() {
  var s = tnS(), n, p; if (s.run) return s.run; var from = Date.now(); n = s.ln = (s.ln || 0) + 1;
  return s.run = p = tnTime(vRpc('tn_list').then(function (l) {
    if (!l || !Array.isArray(l.list)) throw tnE('السيرفر رد رد مش مفهوم. جرّب تاني.'); // رد غير متوقع مش معناه «مفيش عطاءات»: القديم بيفضل
    if (s !== TN || s.me !== vMe() || n < (s.lg || 0)) return l;
    var had = JSON.stringify(s.l), nav = !s.l; s.lg = n; s.l = l; s.err = ''; if (TNX.listed) TNX.listed(l.list, from); if (s.run === p) { s.run = null; s.at = Date.now(); } else if (s.at && !s.run) s.at = Date.now();
    if (nav) drawNav(); if (had !== JSON.stringify(l)) tnDraw(); return l;
  }), TN_LIST_MS).then(function (l) { if (s.run === p) s.run = null; return l; }, function (e) { if (s.run === p) s.run = null; s.err = e.message; s.at = Date.now(); if (s === TN) tnDraw(); if (!s.l && TNX.backList && !tnAuth(e)) TNX.backList(); throw e; });
}

/** بيسحب اللي اتغيّر بس بعد آخر رقم عنده. */
function tnPull(id) {
  var s = tnS(), c = s.t[id] = s.t[id] || { items: {}, seq: 0, d: null, err: '', at: 0, run: null, pend: {}, last: {} };
  var box = null, step = function () {
    if (!c.seq) box = {}; // من الأول: القديم بيفضل معروض لحد ما الجديد يكمل، فسجل اتمسح ما بيفضلش من نسخة الموبايل
    return tnTime(vRpc('tn_pull', { p_tender: id, p_since: c.seq }), 60000).then(function (r) { r.items.forEach(function (i) { (box || c.items)[i.id] = i; }); c.seq = r.seq; var more = r.more, n = r.items.length; delete r.items; delete r.seq; c.new = c.new || n > 0; if (more) return step(); return r; });
  };
  if (c.run) return c.run.catch(function () { }).then(function () { return tnPull(id); });
  if (!c.d && TNX.back) setTimeout(function () { if (c.run && !c.d) TNX.back(id); }, 8000);
  return c.run = step().then(function (r) {
    if (box) c.items = box; var ch = c.new || c.kept || JSON.stringify(c.d) !== JSON.stringify(r); c.new = false; c.kept = 0; c.d = r; c.err = ''; c.at = Date.now(); c.run = null; c.hist = null; if (TNX.saved && (ch || Date.now() - (c.snap || 0) > 36e5)) { c.snap = Date.now(); TNX.saved(id, c); } return ch;
  }, function (e) {
    c.run = null; c.err = e.message; c.at = Date.now(); if (box) c.seq = 0;
    if (/مش مفتوح لحسابك/.test(e.message)) { c.d = null; c.items = {}; c.seq = 0; c.kept = 0; e.shut = c.shut = true; if (TNX.saved) TNX.saved(id, null); } else if (!c.d && TNX.back && !tnAuth(e)) TNX.back(id); throw e;
  });
}
function tnCur(id) { return tnS().t[id]; }
function tnAll(c, kind) {
  return Object.keys(c.items).map(function (k) { return c.items[k]; }).filter(function (i) { return i.kind === kind && !i.del; })
    .sort(function (a, b) { return (+a.data.sort || 0) - (+b.data.sort || 0) || a.seq - b.seq; });
}
var TN_LOST = 'ما اتأكدش إنه اتحفظ. النت وقف قبل ما الرد يوصل. جرّب تاني.', TN_NET = 'مفيش نت، ما اتحفظش. لما النت يرجع جرّب تاني.', TN_ODD = 'السيرفر رد رد مش مفهوم، ومش متأكدين إنه اتحفظ. جرّب تاني.', TN_ODDF = 'السيرفر رد رد مش مفهوم، والملف مش متأكد إنه اترفع.';
function tnE(m, k) { var e = new Error(m); if (k) e[k] = true; return e; }
function tnAuth(e) { return /^AUTH:/.test(e.message); }
/** نداء بيغيّر حاجة. e.lost = مش عارفين السيرفر نفّذ ولا لأ. غير كده السيرفر رفض، أو الطلب ما اتبعتش. */
function tnRpc(fn, a) {
  if (navigator.onLine === false) return Promise.reject(tnE(TN_NET));
  return vRpc(fn, a).catch(function (e) { throw tnAuth(e) || e.status >= 400 && e.status < 500 ? e : tnE(TN_LOST, 'lost'); });
}
/** مهلة: لو الرد ما جاش بنعتبره ضاع. الطلب نفسه ممكن يكون وصل، فالمحاولة الجاية لازم تبقى آمنة للتكرار. */
function tnTime(p, ms) { return new Promise(function (ok, no) { var t = setTimeout(function () { var e = tnE('السيرفر ما ردّش. جرّب تاني.', 'lost'); e.slow = true; no(e); }, ms); p.then(function (x) { clearTimeout(t); ok(x); }, function (e) { clearTimeout(t); no(e); }); }); }
function tnTrue(r) { if (r !== true) throw tnE(TN_ODD, 'lost'); return r; }

/** دفعة واحدة. كل عملية لازم ييجي لها رد واحد برقمها هي وبحالة معروفة. اللي ردها ما جاش بتفضل في pend بنفس رقمها. */
function tnSend(c, id, ops, again) {
  ops.forEach(function (o) { c.pend[o.op] = o; });
  var drop = function (o) { delete c.pend[o.op]; };
  return tnRpc('tn_push', { p_tender: id, p_ops: ops }).then(function (l) {
    var odd = 0, bad = [], out = ops.map(function (o) {
      var m = Array.isArray(l) ? l.filter(function (r) { return r && r.op === o.op; }) : [], r = m[0];
      if (m.length !== 1 || ['ok', 'same', 'conflict', 'held', 'error'].indexOf(r.status) < 0) { odd++; return null; }
      drop(o); if (r.status === 'error') { bad.push(r); return r; }
      c.last[o.id] = { op: o.op, base: o.base, ver: r.status === 'ok' || r.status === 'same' ? r.ver : 0, st: r.status, data: JSON.stringify(o.data || null), del: !!o.del }; return r;
    });
    if (odd) throw tnE(TN_ODD, 'lost');
    if (bad.length) { var e = tnE((ops.length > 1 ? bad.length + ' من ' + ops.length + ' ما اتحفظوش: ' : '') + (bad[0].error || TN_ODD)); throw e; }
    return out;
  }, function (e) { if (!e.lost && (!again || e.status && !tnAuth(e))) ops.forEach(drop); throw e; }); // عملية قديمة معلّقة ما بتتنسيش علشان النت أو الجلسة وقعوا
}
/** العمليات المعلّقة (كلها، أو على السجلات دي): بتتبعت تاني بنفس الرقم ونفس الكلام، والسيرفر بيرجّع نتيجتها من غير تكرار. */
function tnSettle(id, ids) {
  var c = tnCur(id), l = Object.keys(c.pend).map(function (k) { return c.pend[k]; }).filter(function (o) { return !ids || ids.indexOf(o.id) >= 0; });
  var go = function (i) { return i >= l.length ? Promise.resolve() : tnSend(c, id, l.slice(i, i + 100), true).catch(function (e) { if (l.slice(i, i + 100).some(function (o) { return c.pend[o.op]; })) throw e; }).then(function () { return go(i + 100); }); };
  return go(0);
}
function tnSameData(d, x) { return Object.keys(d || {}).every(function (k) { var a = d[k], b = (x || {})[k]; return (a || a === 0 ? a : '') === (b || b === 0 ? b : ''); }); }
/** عمليات ردها ضاع والمستخدم غيّر كلامه أو سابها: ما بتتبعتش تاني. بنسحب، واللي وصلت منها بنكمّل عليها، واللي ما وصلتش بتتنسي. */
function tnLook(id, ids) {
  var c = tnCur(id), l = Object.keys(c.pend).map(function (k) { return c.pend[k]; }).filter(function (o) { return ids.indexOf(o.id) >= 0; }); if (!l.length) return Promise.resolve();
  return tnPull(id).then(function () {
    l.forEach(function (o) {
      var i = c.items[o.id]; delete c.pend[o.op];
      if (i && i.upd === vMe() && i.ver > o.base && !!i.del === !!o.del && (o.del || tnSameData(o.data, i.data))) c.last[o.id] = { op: o.op, base: o.base, ver: i.ver, st: 'ok', data: JSON.stringify(o.data || null), del: !!o.del };
    });
  }, function (e) { if (e.shut) return tnSettle(id, ids); throw tnAuth(e) ? e : tnE(TN_LOST, 'lost'); }); // العطاء اتقفل عليه: السيرفر بيقول العملية حصل فيها إيه
}
/** op = {id, kind, base, data, del}. base = النسخة اللي المستخدم شافها. لو نسختنا إحنا دخلت بعدها، بنكمّل عليها من غير تعارض مع نفسنا. */
function tnPush(id, ops) {
  var c = tnCur(id), out = [], old = {}, same = [], diff = [];
  ops.forEach(function (o) { old[o.id] = c.last[o.id]; Object.keys(c.pend).forEach(function (k) { var x = c.pend[k]; if (x.id === o.id) (!!x.del === !!o.del && JSON.stringify(x.data || null) === JSON.stringify(o.data || null) ? same : diff).push(o.id); }); });
  same = same.filter(function (x) { return diff.indexOf(x) < 0; });
  return tnLook(id, diff).then(function () { return tnSettle(id, same); }).then(function () {
    ops = ops.map(function (o) {
      o = Object.assign({}, o, { op: tnId() }); if (o.del) o.seen = c.seq; var p = c.last[o.id];
      if (p && p.base === o.base) { if (p.data === JSON.stringify(o.data || null) && p.del === !!o.del && (p !== old[o.id] || p.st === 'ok' || p.st === 'same')) return Object.assign(o, { was: p }); o.prev = p.op; if (p.ver) o.base = p.ver; } return o;
    });
    var todo = ops.filter(function (o) { return !o.was; });
    var go = function (i) { return i >= todo.length ? null : tnSend(c, id, todo.slice(i, i + 100)).then(function (r) { out = out.concat(r); return go(i + 100); }); };
    return Promise.resolve(go(0)).then(function () { return ops.map(function (o) { return o.was ? { status: o.was.st, id: o.id, ver: o.was.ver } : out.shift(); }); });
  });
}
/** رسالة النتيجة لو مش حفظ عادي. */
function tnSaid(id, l) {
  var c = tnCur(id); l = Array.isArray(l) ? l.filter(Boolean) : []; var cf = l.filter(function (r) { return r.status === 'conflict'; });
  if (cf.length) return (cf.every(function (r) { var i = c.items[r.id]; return i && i.upd === vMe(); }) ? 'إنت عدّلت نفس السجل من مكان تاني.' : 'حد تاني عدّل نفس السجل قبلك.') + ' النسختين اتحفظوا، واختاروا من تبويب «محتاج قرار».';
  return l.some(function (r) { return r.status === 'held'; }) ? 'العطاء اتقفل أو إنت اتشلت من الفريق. شغلك اتحفظ لحد ما المدير يقرر.' : '';
}
/** بيرسم صفحة العطاءات المفتوحة في مكانها. مش فوق فورم مفتوح، ومن غير ما خانة البحث تفقد المؤشر. */
function tnDraw(id) {
  if (S.view !== 'x' || !/^tenders?(\/|$)/.test(V.p) || id && V.p.indexOf('tender/') === 0 && V.p.indexOf('tender/' + id) !== 0) return;
  var a = document.activeElement, k = a && a.id && $('app').contains(a) ? a.id : '', p = k && a.selectionStart; vLater();
  if (k && $(k) && document.activeElement !== $(k)) { $(k).focus({ preventScroll: true }); try { $(k).setSelectionRange(p, p); } catch (e) { } }
}
/** زرار بيقفل لوحده وقت شغله. key = الحاجة اللي بتتغيّر. */
function tnBtn(key, label, js, icn, cls) { var o = tnS().on[key]; return o ? '<button class="btn small ' + (cls || 'secondary') + '" disabled data-busy><span>' + (o === 'up' ? 'بيترفع…' : o === 'ask' ? 'بتأكد…' : 'بحفظ…') + '</span></button>' : vBtn(label, js, icn, cls); }
function tnIcon(i, l, js, key) { return '<button class="round" aria-label="' + l + '" title="' + l + '"' + (key && tnS().on[key] ? ' disabled data-busy' : '') + ' onclick="' + js + '">' + ic(i) + '</button>'; }
/** بينفّذ، ويسحب الجديد، ويرسم. الزرار اللي اتداس بس بيتقفل. done(c): لو الرد ضاع، نعرف من البيانات المسحوبة إنها حصلت. */
function tnDo(id, key, fn, msg, isDone) {
  var s = tnS(), keys = [].concat(key), end = function (m, ms) { keys.forEach(function (k) { delete s.on[k]; }); if (s !== TN) return; if (m) toast(m, ms); tnStale(); tnDraw(id); };
  if (keys.some(function (k) { return s.on[k]; })) return Promise.resolve();
  keys.forEach(function (k) { s.on[k] = 1; }); tnDraw(id);
  return Promise.resolve().then(fn).then(function (r) { return tnPull(id).catch(tnQuiet).then(function () { var x = tnSaid(id, r); end(x || msg, x ? 6000 : 3000); return r; }); }, function (e) {
    if (tnAuth(e)) { end(); fail(e); throw e; }
    return tnPull(id).then(function () { return true; }, function () { return false; }).then(function (ok) {
      if (ok && e.lost && isDone && isDone(tnCur(id))) { end(msg); return; } end(e.message, 6000); throw e;
    });
  });
}
function tnQuiet() { }
function tnStale() { tnS().at = 0; }
function tnDrive(op, id, a) { return ATT.call('tdrive', { op: op, args: Object.assign({ tender: id }, a) }).catch(function (e) { throw !e.message || /^(undefined|null)$|^(Cannot|null is|undefined is)/.test(e.message) ? tnE(TN_ODDF) : e; }); }

// ================= فورم صغير =================
/** fields: {k, l, t: text|area|num|date|sel|file, req, opt, hint, max, on}. save(قيم) بيرجّع Promise برسالة النجاح، والرفض بيظهر جوه الفورم.
 *  keep = {k: اسم الفورم في TNX.open، a: مدخلاته، st: حالة الحفظ}: لو الجلسة انتهت، الكلام بيتحفظ ويرجع بعد الدخول بنفس الحساب. */
function tnForm(title, fields, v, save, help, keep) {
  TN.f = { fields: fields, save: save, on: false, keep: keep, me: tnS().me };
  vModal(title, '<form class="tnf" onsubmit="tnSubmit();return false">' + (help ? '<div class="muted vfull">' + help + '</div>' : '') + fields.map(function (f) {
    var id = 'tn_' + f.k, x = v[f.k] == null ? '' : v[f.k], dirty = ' oninput="V.fm.dirty=true"', h;
    if (f.t === 'sel') h = '<select id="' + id + '" onchange="V.fm.dirty=true;' + (f.on || '') + '">' + f.opt.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(x) ? ' selected' : '') + (o[2] ? ' class="nt"' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
    else if (f.t === 'area') h = '<textarea id="' + id + '" maxlength="' + (f.max || 1500) + '"' + dirty + '>' + esc(x) + '</textarea>';
    else if (f.t === 'raw') h = f.html + '<input type="hidden" id="' + id + '" value="' + esc(x) + '">';
    else if (f.t === 'file') h = '<input id="' + id + '" type="file" onchange="V.fm.dirty=true;tnPicked(this)">';
    else h = '<input id="' + id + '" type="' + (f.t === 'date' ? 'date' : 'text') + '"' + (f.t === 'num' ? ' inputmode="decimal" dir="ltr"' : '') + ' maxlength="' + (f.max || 200) + '" value="' + esc(x) + '"' + dirty + '>';
    return '<div class="' + (f.full || f.t === 'area' || f.t === 'file' ? 'vfull' : '') + '"><label for="' + id + '">' + f.l + (f.req ? ' <span class="vq">*</span>' : '') + '</label>' + h + (f.hint ? '<small class="muted" id="' + id + '_h">' + f.hint + '</small>' : '') + '</div>';
  }).join('') + '<button type="submit" class="hide"></button></form><div id="tn_err" role="alert"></div>', '<button class="btn" id="tn_go" onclick="tnSubmit()">' + ic('check') + '<span>حفظ</span></button>');
  V.fm = { dirty: false };
}
function tnErr(m) { var e = $('tn_err'); if (e) { e.innerHTML = '<div class="alert err">' + esc(m) + '</div>'; e.scrollIntoView({ block: 'nearest' }); } else toast(m, 5000); }
function tnOpenF(F) { return !!F && TN.f === F && !!document.querySelector('#vm .tnf'); }
function tnVals(F) { var o = {}; F.fields.forEach(function (f) { var e = $('tn_' + f.k); if (f.t !== 'file') o[f.k] = e.value.trim(); }); return o; }
function tnSubmit() {
  var F = TN.f, bad = '', o; if (!tnOpenF(F) || F.on) return;
  o = tnVals(F);
  F.fields.forEach(function (f) {
    var x = f.t === 'file' ? o[f.k] = $('tn_' + f.k).files[0] || null : o[f.k];
    if (f.t === 'num' && x !== '') { x = o[f.k] = vNum(x); if (isNaN(x) || x < 0) bad = bad || 'اكتب رقم صح في «' + f.l + '»'; }
    if (f.req && (x === '' || x === null)) bad = bad || (f.t === 'file' ? 'اختار الملف الأول.' : f.t === 'raw' ? f.l : 'اكتب «' + f.l + '»');
  });
  if (bad) return tnErr(bad);
  // الخانات بتتقفل وقت الحفظ: اللي يتكتب بعد الإرسال مش هيتحفظ
  var b = $('tn_go'), on = function (y) { F.on = y; if (!tnOpenF(F)) return; Array.prototype.forEach.call(document.querySelectorAll('#vm .tnf input, #vm .tnf select, #vm .tnf textarea'), function (x) { x.disabled = y; }); b.disabled = y; if (y) b.setAttribute('data-busy', ''); else b.removeAttribute('data-busy'); b.querySelector('span').textContent = y ? 'بحفظ…' : 'حفظ'; };
  on(true); $('tn_err').innerHTML = '';
  Promise.resolve().then(function () { return F.save(o); }).then(function (m) {
    F.on = false; if (tnOpenF(F)) { TN.f = null; vClose(); } if (m !== false) toast(m || '✔ اتحفظ', m && m.length > 25 ? 6000 : 3000); tnStale(); tnDraw();
  }, function (e) { if (tnAuth(e)) return fail(e); on(false); if (tnOpenF(F)) tnErr(e.message); else toast(e.message, 6000); });
}
/** اسم المستند من اسم الملف، لو لسه فاضي. */
function tnPicked(i) { var f = i.files[0], n = $('tn_name'); if (f && n && !n.value.trim()) n.value = f.name.replace(/\.[^.]*$/, '').slice(0, 120); }
/** حالة حفظ سجل واحد من فورم: رقمه والنسخة اللي اتفتح عليها. */
function tnSt(old, st) { return st || { rid: old ? old.id : tnId(), base: old ? old.ver : 0 }; }
function tnSave1(id, kind, st, data) {
  return tnPush(id, [{ id: st.rid, kind: kind, base: st.base, data: data }]).then(function (r) { return tnPull(id).catch(tnQuiet).then(function () { return { id: st.rid, status: r[0].status, said: tnSaid(id, r) }; }); });
}

// ================= الجلسة انتهت وفيه كلام ما اتحفظش =================
var TN_KEEP = 'tn_keep';
/** اللي متساب من قبل الدخول. لو مش بتاع الحساب ده بيتمسح. */
function tnKept() {
  var k = null; try { k = JSON.parse(sessionStorage.getItem(TN_KEEP) || 'null'); } catch (e) { }
  if (k && (PROF && k.me !== vMe() || !(Date.now() - k.at < 36e5))) { tnUnkeep(); k = null; } return k; // ساعة بالكتير
}
function tnUnkeep() { try { sessionStorage.removeItem(TN_KEEP); } catch (e) { } }
/** قبل شاشة الدخول: الفورم المفتوح باسم الحساب. الملف المختار نفسه ما بيتحفظش. */
function tnKeep() {
  var F = TN.f, o = null;
  if (tnOpenF(F)) {
    if (F.keep && V.fm && V.fm.dirty) { var c = F.keep.id && TN.t[F.keep.id], st = F.keep.st; /* مش tnCur: الحساب خرج خلاص، وtnS هتفضّي كل حاجة */ o = { me: F.me, path: V.p, k: F.keep.k, id: F.keep.id, a: F.keep.a, st: st, v: tnVals(F), file: F.fields.some(function (f) { return f.t === 'file' && $('tn_' + f.k).files.length; }), pend: c ? Object.keys(c.pend).map(function (x) { return c.pend[x]; }).filter(function (x) { return x.id === st.rid; }) : [] }; }
    TN.f = null; vClose();
  } else if (TNX.keep) o = TNX.keep();
  if (!o) return; o.at = Date.now();
  try { sessionStorage.setItem(TN_KEEP, JSON.stringify(o)); } catch (e) { try { sessionStorage.setItem(TN_KEEP, JSON.stringify({ at: o.at, me: o.me, path: o.path, id: o.id, k: 'big' })); } catch (e2) { } }
}
/** بعد الدخول بنفس الحساب: الصفحة بتتفتح والكلام بيرجع مكانه. */
function tnBack() {
  var k = tnKept(); if (!k || !PROF || tnS().back) return; TN.back = true;
  Promise.resolve(V.ready ? 0 : vLoad()).then(function () { vgo(k.path); return k.id ? tnPull(k.id) : tnListGet(); }).then(function () {
    TN.back = false; tnUnkeep(); tnDraw();
    if (k.k === 'big') return toast('ملف المقايسة أكبر من إننا نحفظه مؤقتًا. اختار ملف Excel تاني.', 7000);
    var c = k.id && tnCur(k.id); (k.pend || []).forEach(function (o) { c.pend[o.op] = o; });
    TNX.open[k.k].apply(null, (k.a || []).concat([k])); if (V.fm) V.fm.dirty = true;
    toast(k.file ? 'كلامك رجع. اختار الملف تاني واحفظ.' : 'كلامك رجع زي ما كتبته. راجعه واحفظ.', 6000);
  }).catch(function (e) { TN.back = false; toast(e.message, 5000); });
}
(function () {
  var a = showSignIn, b = afterLogin, c = signOutNow;
  showSignIn = function (e) { tnKeep(); a(e); };
  afterLogin = function () { tnKept(); b(); if (PROF && PROF.status === 'active' && tnMay()) tnBack(); };
  signOutNow = function () { tnUnkeep(); TN = {}; c(); };
  window.addEventListener('beforeunload', function (e) { if (TN.up) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && signedIn() && tnMay()) tnTick(); });
})();
/** رجع للشاشة وبياناتها أقدم من 15 ثانية: بتتحدّث في الخلفية. */
function tnTick() {
  var p = S.view === 'x' ? V.p.split('/') : []; if (p[0] !== 'tender' && p[0] !== 'tenders' || p[1] === 'approve') return; var c = p[0] === 'tender' && tnCur(p[1]);
  if (c && !c.run && Date.now() - c.at > 15000) tnPull(p[1]).then(function (ch) { if (ch) tnDraw(p[1]); }, function () { tnDraw(p[1]); });
  else if (p[0] === 'tenders' && !tnS().run && Date.now() - TN.at > 15000) tnListGet().catch(tnQuiet);
}
/** السحب لتحت (refresh.js). */
function tnFresh() { if (!TN.t) return; TN.at = 0; TN.ap = null; Object.keys(TN.t).forEach(function (k) { TN.t[k].at = 0; TN.t[k].hist = null; }); }

// ================= القايمة =================
function tnChip(s) { var x = TN_ST[s] || [s, '']; return '<span class="vb ' + x[1] + '">' + x[0] + '</span>'; }
function tnDaysTo(d) { return Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 864e5); }
function tnDays(n) { return n === 1 ? '<span>يوم واحد</span>' : n === 2 ? '<span>يومين</span>' : '<b class="vn">' + n + '</b> <span>' + (n < 11 ? 'أيام' : 'يوم') + '</span>'; }
/** ميعاد التقديم، والباقي عليه لو لسه بيتدرس. */
function tnDue(t) {
  if (!t.due) return '<span class="muted">من غير ميعاد تقديم</span>';
  var n = tnDaysTo(t.due), h = '<span>التقديم</span> ' + vDate(t.due);
  if (t.status !== 'study') return h;
  return h + ' <span class="vb ' + (n < 0 ? 'bad' : n <= 7 ? 'wait' : '') + '">' + (n < 0 ? '<span>فات من</span> ' + tnDays(-n) : n === 0 ? 'النهارده' : '<span>فاضل</span> ' + tnDays(n)) + '</span>';
}
V.P.tenders = function (st) {
  V.title = 'الدراسات والعطاءات'; V.crumb = [['الرئيسية', 'home'], ['الدراسات والعطاءات']];
  if (!tnMay()) return vDeny();
  if (st === 'approve') return tnApprovePage(); if (TNX.pages && TNX.pages[st]) return TNX.pages[st]();
  var s = tnS(), l = s.l; st = TN_ST[st] ? st : 'all';
  if (!s.run && Date.now() - s.at > 15000) tnListGet().catch(tnQuiet);
  var top = TNX.top ? TNX.top() : ''; if (!l) return s.err ? top + tnFailed(s.err, 'TN.err=\'\';TN.at=0;vRR()') : '<div class="card"><div class="empty">بحمّل العطاءات…</div></div>';
  var n = function (k) { return l.list.filter(function (t) { return t.status === k; }).length; };
  V.after = tnListDraw;
  return vHero('الدراسات والعطاءات', TNX.sub, (l.create ? '<button class="btn small light" onclick="tnTenForm()">' + ic('plus') + '<span>عطاء جديد</span></button>' : '') + (tnOwner() ? '<button class="btn small light" onclick="vgo(\'tenders/approve\')">' + ic('shield') + '<span>اعتماد المديرين</span></button>' : '') + (TNX.hero ? TNX.hero() : '')) +
    top + (l.kept ? TNX.keptBar(l.kept, true) : tnWait(l)) + (l.list.length ? vTabs([['all', 'الكل', 'grid', l.list.length]].concat(Object.keys(TN_ST).map(function (k) { return [k, TN_ST[k][0], TN_ST[k][2], n(k)]; })), st, 'tenders') +
      '<div class="vbar"><input type="search" id="tn_q" data-q placeholder="ابحث باسم العطاء أو الجهة أو الرقم" aria-label="بحث" value="' + esc(s.q) + '" oninput="TN.q=this.value;tnListDraw()"></div><div id="tnl" data-st="' + st + '"></div>'
      : tnMgr() && !l.create ? '' : '<section class="card">' + vEmpty(l.create ? 'لسه مفيش عطاءات. دوس «عطاء جديد» علشان تبدأ.' : 'مفيش عطاءات مفتوحة لحسابك. مدير القسم هو اللي بيضيفك لفريق العطاء.') + '</section>');
};
function tnOwner() { return isSuper() && (!V.perm || V.perm.owner !== false); }
function tnFailed(m, js) { return '<div class="card"><div class="alert err">' + esc(m) + '</div><button class="btn" onclick="' + js + '">جرّب تاني</button></div>'; }
/** مدير لسه المالك ما اعتمدوش: القسم ظاهر له، والرسالة بتقول ناقص إيه. */
function tnWait(l) {
  if (l.create || !tnMgr()) return '';
  return '<div class="alert warn">' + (techAll() && !PROF.departments.some(function (d) { return d.id === 'engineering' && d.role === 'admin'; }) ? 'بتشوف العطاءات من غير تعديل.' : 'في انتظار اعتماد المالك. بعد الاعتماد تقدر تعمل العطاءات وتختار الفريق.') + '</div>';
}
function tnListDraw() {
  var e = $('tnl'); if (!e || !TN.l) return;
  var st = e.getAttribute('data-st'), w = vNorm(TN.q).split(' ').filter(Boolean), l = TN.l.list.filter(function (t) { var h = vNorm([t.no, t.name, t.client].join(' ')); return (st === 'all' || t.status === st) && w.every(function (x) { return h.indexOf(x) >= 0; }); });
  // اللي تحت الدراسة الأول، والأقرب ميعاد فوق
  var o = Object.keys(TN_ST); l.sort(function (a, b) { return o.indexOf(a.status) - o.indexOf(b.status) || (a.due || '9').localeCompare(b.due || '9'); });
  e.innerHTML = l.length ? '<div class="vcards">' + l.map(function (t) {
    var x = t.conflicts + t.held;
    return '<button class="vpc" onclick="vgo(\'tender/' + t.id + '\')"><span class="vpc-t"><span class="code nt">' + esc(t.no) + '</span>' + tnChip(t.status) + (t.move === 'moving' || t.move === 'undoing' ? ' <span class="vb bad">ما كملتش</span>' : '') + '</span><b class="nt">' + esc(t.name) + '</b><small class="nt">' + (t.client ? esc(t.client) : '&nbsp;') + '</small><span class="vpc-f"><span>' + tnDue(t) + '</span>' +
      (t.mine ? ' <span class="chip">في فريقك</span>' : '') + (x ? ' <span class="vb bad"><b>' + x + '</b> <span>محتاج قرار</span></span>' : '') + '</span></button>';
  }).join('') + '</div>' : '<section class="card">' + vEmpty('مفيش عطاءات بالاختيار ده.') + '</section>';
}
function tnFields() {
  return [{ k: 'name', l: 'اسم العطاء', req: 1, full: 1 }, { k: 'client', l: 'الجهة صاحبة الطرح' }, { k: 'due', l: 'ميعاد التقديم', t: 'date' }, { k: 'note', l: 'ملاحظة', t: 'area' }];
}
function tnSame(t, o) { var s = function (x, n) { return String(x == null ? '' : x).trim().slice(0, n); }; return s(t.name, 9999) === s(o.name, 9999) && s(t.client, 200) === s(o.client, 200) && s(t.due, 10) === s(o.due, 10) && s(t.note, 2000) === s(o.note, 2000); }
/** عطاء جديد أو تعديل بياناته. st.tried = كل كلام اتبعت من الفورم ده، علشان لو الرد ضاع نعرف نسختنا من نسخة حد تاني. */
function tnTenForm(id, back) {
  var t = id && tnCur(id).d.tender, st = back ? back.st : { rid: id || tnId(), base: t ? t.ver : 0, tried: [], open: false }, nw = !id;
  /** بيبص على اللي على السيرفر: true = الكلام ده هو المتسجل. وبيظبط رقم النسخة لو آخر نسخة بتاعتنا. */
  var look = function (o) {
    return tnPull(st.rid).then(function () { return tnCur(st.rid).d.tender; }, function (e) { if (e.shut) return null; throw e; }).then(function (x) {
      if (!x) return false; var mine = st.tried.some(function (y) { return tnSame(x, y); });
      if (mine && x.ver > st.base) st.base = x.ver; return mine && tnSame(x, o);
    });
  };
  tnForm(nw ? 'عطاء جديد' : 'تعديل بيانات العطاء', tnFields(), back ? back.v : t || {}, function (o) {
    var put = function (again) {
      st.open = true; st.tried.push(o);
      return tnRpc('tn_save', { p_id: st.rid, p: o, p_ver: st.base }).then(function (r) { if (!r || r.id !== st.rid || !tnSame(r, o)) throw tnE(TN_ODD, 'lost'); st.open = false; st.base = r.ver; }).catch(function (e) {
        if (tnAuth(e)) throw e; var was = st.base;
        return look(o).then(function (ok) { st.open = false; if (ok) return; if (!again && st.base > was) return put(true); throw e.lost ? tnE('ما اتحفظش. جرّب تاني.') : e; }, function (e2) { if (tnAuth(e2)) throw e2; throw e.lost ? tnE(TN_LOST) : e; });
      });
    };
    // محاولة قبلها ردها ما جاش: نعرف حصل فيها إيه الأول
    return (st.open ? look(o).catch(function (e) { throw tnAuth(e) ? e : tnE(TN_LOST); }) : Promise.resolve(false)).then(function (ok) { return ok ? null : put(); })
      .then(function () { return tnPull(st.rid).catch(tnQuiet); }).then(function () { return tnListGet().catch(tnQuiet); })
      .then(function () { if (nw) setTimeout(function () { vgo('tender/' + st.rid); }, 0); return nw ? '✔ العطاء اتعمل' : ''; });
  }, nw ? 'رقم العطاء بيتحدد لوحده، وإنت بتتضاف للفريق.' : '', { k: 'ten', id: id || '', a: [id || ''], st: st });
}
TNX.open.ten = tnTenForm;

// ================= اعتماد المديرين (المالك بس) =================
function tnApprovePage() {
  V.title = 'اعتماد المديرين'; V.crumb = [['الرئيسية', 'home'], ['الدراسات والعطاءات', 'tenders'], ['اعتماد المديرين']];
  if (!tnOwner()) return vDeny();
  var s = tnS(), h = vHero('اعتماد المديرين', 'الدور لوحده ما يكفيش: المدير بيدير العطاءات بعد ما تعتمده بالاسم');
  if (!s.ap) {
    // حالة الحساب (شغال أو موقوف) من بيانات الموظفين، بنسخة جديدة مع كل فتحة
    if (!s.apRun) s.apRun = Promise.all([vRpc('tn_approvals'), vRpc('v36_people').catch(function () { return V.ppl || {}; })]).then(function (r) {
      var on = {}; (r[1] && r[1].users || []).forEach(function (u) { on[u.id] = u; }); s.apRun = null;
      s.ap = (Array.isArray(r[0]) ? r[0] : []).map(function (x) { var u = on[x.user]; return Object.assign({}, x, { off: !!r[1] && !!r[1].users && !(u && u.on), sup: !!(u && u.sup) }); }); tnDraw();
    }, function (e) { s.apRun = null; s.ap = { err: e.message }; tnDraw(); });
    return h + '<div class="card"><div class="empty">بحمّل…</div></div>';
  }
  if (s.ap.err) return h + tnFailed(s.ap.err, 'TN.ap=null;vRR()');
  var part = function (d, what) {
    var l = s.ap.filter(function (x) { return x.dept === d; });
    return vSec(d === 'engineering' ? 'رئيس الإدارة الهندسية' : 'مدير قسم الدراسات والعطاءات', '<div class="muted" style="margin-bottom:8px">' + what + '</div>' + (l.length ? l.map(function (x) {
      var i = s.ap.indexOf(x), me = x.user === vMe(), key = 'a' + x.dept + x.user, ro = d === 'eng_tender' && x.sup && !me;
      var st = me ? 'إنت المالك، فصلاحيتك كاملة من غير اعتماد' : x.off ? 'الحساب موقوف، والاعتماد اتلغى. لما يتفعّل تاني هيحتاج اعتماد جديد' : ro ? 'عضو مجلس إدارة: بيشوف العطاءات من غير تعديل' : x.ok && !x.role ? 'مبقاش مدير القسم ده' : x.ok ? 'معتمد' : 'مش معتمد: محتاج اعتماد جديد قبل ما يدير العطاءات';
      return '<div class="vpr"><span class="vav">' + vIni(x.name) + '</span><span class="grow"><b class="nt">' + esc(x.name) + '</b><small>' + st + '</small>' + (s.no[key] ? '<small class="vq">' + esc(s.no[key]) + '</small>' : '') + '</span>' +
        (me || x.off || ro ? '' : x.ok ? tnBtn(key, 'إلغاء الاعتماد', 'tnApprove(' + i + ',false)', 'x', 'ghost') : tnBtn(key, 'اعتمده', 'tnApprove(' + i + ',true)', 'check', 'pri')) + '</div>';
    }).join('') : vEmpty('مفيش حد معيّن في الدور ده. عيّنه الأول من «الحسابات والصلاحيات».')));
  };
  return h + part('engineering', 'بيعمل العطاءات ويختار الفريق.') + part('eng_tender', 'بيعمل العطاءات ويختار الفريق ويغيّر الحالة.') +
    '<div class="muted">الاعتماد بيتلغي لوحده لو الحساب اتوقف أو دوره في القسم اتغيّر، وساعتها محتاج اعتماد جديد.</div>';
}
function tnApprove(i, on) {
  var s = TN, x = s.ap[i], key = 'a' + x.dept + x.user;
  askBox({ icon: on ? 'shield' : 'warn', title: on ? 'اعتماد ' + x.name + '؟' : 'إلغاء اعتماد ' + x.name + '؟', text: on ? 'هيقدر يعمل العطاءات ويديرها.' : 'مش هيقدر يدير العطاءات بعدها.', ok: on ? 'اعتمده' : 'إلغاء الاعتماد', cancel: 'رجوع', warn: !on }).then(function (y) {
    if (!y || s.on[key]) return; s.on[key] = 1; delete s.no[key]; tnDraw();
    var end = function () { delete s.on[key]; s.ap = null; tnDraw(); };
    tnRpc('tn_approve', { p_user: x.user, p_dept: x.dept, p_on: on }).then(tnTrue).then(function () { end(); toast(on ? '✔ اتعتمد' : 'الاعتماد اتلغى'); }, function (e) { if (tnAuth(e)) { delete s.on[key]; return fail(e); } s.no[key] = e.message; end(); toast(e.message, 5000); });
  });
}

// ================= صفحة العطاء =================
V.P.tender = function (id, tab) {
  V.title = 'العطاء'; V.crumb = [['الدراسات والعطاءات', 'tenders'], ['العطاء']];
  if (!tnMay()) return vDeny();
  if (!/^[0-9a-f-]{36}$/.test(id || '')) return vEmpty('الصفحة دي مش موجودة.');
  tnS(); var c = tnCur(id);
  if (!c || !c.run && Date.now() - c.at > 15000) { tnPull(id).then(function (ch) { if (ch) tnDraw(id); }, function () { tnDraw(id); }); c = tnCur(id); }
  if (!c.d) return (TNX.bar ? TNX.bar(id) : '') + (c.err ? tnFailed(c.err, 'TN.t={};vRR()') : '<div class="card"><div class="empty">بحمّل العطاء…</div></div>');
  var t = c.d.tender, dec = c.d.conflicts.length + c.d.held.length, w = c.d.can.write, tabs = [['info', 'البيانات', 'file'], ['docs', 'المستندات', 'folder', tnAll(c, 'doc').length], dec ? ['fix', 'محتاج قرار', 'warn', dec] : null, ['log', 'السجل', 'history']], draw = { info: tnInfo, docs: tnDocs, fix: tnFixTab, log: tnLog };
  TNX.tabs.forEach(function (x, i) { tabs.splice(2 + i, 0, [x[0], x[1], x[2], x[3](c)]); draw[x[0]] = x[4]; });
  if (c.kept) tabs = tabs.filter(function (x) { return x && (x[0] === 'steps' || x[0] === 'ins'); }); // الباقي مش على الموبايل
  var awt = !c.kept && TNX.award && TNX.award.tab(c, t); if (awt) { tabs.splice(tabs.length - 1, 0, awt); draw.award = TNX.award.draw; }
  tab = tabs.some(function (x) { return x && x[0] === tab; }) ? tab : c.kept ? 'ins' : 'info';
  V.title = t.name; V.crumb = [['الدراسات والعطاءات', 'tenders'], ['<span class="nt">' + esc(t.no) + '</span>']];
  var shut = t.status === 'awarded' || t.status === 'lost', mate = c.d.team.some(function (m) { return m.id === vMe() && m.on; });
  return '<section class="card vdh"><span class="vdh-i">' + ic('file') + '</span><div class="grow"><div class="row" style="gap:8px"><span class="code nt">' + esc(t.no) + '</span>' + tnChip(t.status) + '</div><h2 class="nt">' + esc(t.name) + '</h2><div class="muted"><span class="nt">' + esc(t.client) + '</span>' + (t.client ? ' · ' : '') + tnDue(t) + '</div></div>' + (c.d.can.manage && !shut && !c.kept ? '<div class="vacts">' + vBtn('تعديل', 'tnTenForm(\'' + id + '\')', 'edit') + '</div>' : '') + '</section>' +
    (c.kept ? TNX.keptBar(c.kept) : c.err ? '<div class="alert warn">البيانات دي من آخر تحميل، والتحديث وقف: ' + esc(c.err) + '</div>' : '') +
    (shut ? '<div class="alert warn">' + ic('lock') + ' <span>العطاء مقفول للقراية بس.</span>' + (TNX.award ? TNX.award.line(t) : '') + '</div>' : !w ? '<div class="alert warn row"><span class="grow">' + (c.d.can.manage && !mate ? 'التسجيل لفريق العطاء بس، وإنت مش فيه.' : 'بتشوف العطاء ده من غير تسجيل.') + '</span>' + (c.d.can.manage && !mate && tnFitMe() ? tnBtn('u' + vMe(), 'ضيفني للفريق', 'tnMember(\'' + id + '\',\'' + vMe() + '\',true)', 'plus') : '') + '</div>' : '') +
    vTabs(tabs, tab, 'tender/' + id) + draw[tab](id, c, t, w);
};
function tnFitMe() { return isSuper() || PROF.departments.some(function (d) { return isEng(d.id); }); }

function tnInfo(id, c, t, w) {
  var docs = tnAll(c, 'doc'), has = function (k) { return docs.some(function (d) { return d.data.type === k && d.file; }); }, no = docs.filter(function (d) { return !d.file; }).length, P = 'tender/' + id + '/';
  var chk = [[has('كراسة'), 'كراسة الشروط مرفوعة', 'كراسة الشروط لسه ما اترفعتش', 'docs'], [has('لوحات'), 'اللوحات مرفوعة', 'اللوحات لسه ما اترفعتش', 'docs']].concat(TNX.chk.map(function (x) { return [x[0](c)].concat(x.slice(1)); }), no ? [[false, '', 'فيه مستندات من غير ملف', 'docs']] : []);
  var team = c.d.team.filter(function (m) { return m.on; }), man = c.d.can.manage;
  var h = '<div class="vtwo"><div>' + vSec('جاهزية الدراسة', '<div class="vdocs">' + chk.map(function (x) { return '<div class="' + (x[0] ? 'ok' : '') + '">' + ic(x[0] ? 'check' : 'warn') + '<span class="grow"><b>' + (x[0] ? x[1] : x[2]) + '</b></span>' + vBtn('فتح', 'vgo(\'' + P + x[3] + '\',1)', '', 'ghost') + '</div>'; }).join('') + '</div>') +
    (t.note ? vSec('ملاحظة', '<div class="nt" style="white-space:pre-wrap">' + esc(t.note) + '</div>') : '') + '</div><div>';
  h += vSec('فريق العطاء', team.length ? team.map(function (m) { return '<div class="vpr"><span class="vav">' + vIni(m.name) + '</span><span class="grow"><b class="nt">' + esc(m.name) + '</b></span>' + (man ? tnIcon('x', 'شيل من الفريق', 'tnMemberOff(\'' + id + '\',\'' + m.id + '\')', 'u' + m.id) : '') + '</div>'; }).join('') : vEmpty('لسه مفيش حد في الفريق.'), man ? vBtn('إضافة عضو', 'tnMemberAdd(\'' + id + '\')', 'plus') : '');
  if (TNX.award && TNX.award.tab(c, t)) h += vSec('الترسية', vBtn(t.status !== 'awarded' ? 'اترسى' : t.move_state === 'done' ? 'تفاصيل الترسية' : 'كمّل', 'vgo(\'' + P + 'award\',1)', 'check', t.move_state === 'done' ? 'secondary' : 'pri'));
  if (man && t.status !== 'awarded') h += vSec('حالة العطاء', '<div class="vacts">' + ['study', 'submitted', 'lost'].filter(function (k) { return k !== t.status; }).map(function (k) { return tnBtn('status', { study: 'رجّعه تحت الدراسة', submitted: 'اتقدّم', lost: 'ما اترساش' }[k], 'tnStatus(\'' + id + '\',\'' + k + '\')', TN_ST[k][2], k === 'submitted' && t.status === 'study' ? 'pri' : 'secondary'); }).join('') + '</div>') +
    vSec('فولدر العطاء على الدرايف', '<div class="muted" style="margin-bottom:8px">بيتعمل لوحده مع أول ملف. الزرار ده لو الرفع قال إن الفولدر مش مظبوط.</div>' + tnBtn('setup', 'تجهيز الفولدر', 'tnSetup(\'' + id + '\')', 'folder', 'ghost'));
  return h + '</div></div>';
}
function tnStatus(id, k) {
  var x = { study: ['يرجع تحت الدراسة؟', 'الفريق هيقدر يسجّل فيه.', 'رجّعه'], submitted: ['العطاء اتقدّم؟', 'الفريق يقدر يكمّل تسجيل عادي بعدها.', 'اتقدّم'], lost: ['العطاء ما اترساش؟', 'هيتقفل للقراية بس. تقدر ترجّعه تحت الدراسة بعدين.', 'ما اترساش'] }[k];
  askBox({ icon: TN_ST[k][2], title: x[0], text: x[1], ok: x[2], cancel: 'رجوع', warn: k === 'lost' }).then(function (y) { if (y) tnDo(id, 'status', function () { return tnRpc('tn_set_status', { p_tender: id, p_status: k }).then(tnTrue); }, '✔ الحالة اتغيّرت', function (c) { return c.d.tender.status === k; }).catch(tnQuiet); });
}
function tnInTeam(c, u) { return c.d.team.some(function (m) { return m.id === u && m.on; }); }
function tnMember(id, u, on) { return tnDo(id, 'u' + u, function () { return tnRpc('tn_set_member', { p_tender: id, p_user: u, p_on: on }).then(tnTrue); }, on ? '✔ اتضاف للفريق' : 'اتشال من الفريق', function (c) { return tnInTeam(c, u) === on; }).catch(tnQuiet); }
function tnMemberOff(id, u) {
  var m = tnCur(id).d.team.filter(function (x) { return x.id === u; })[0];
  askBox({ icon: 'warn', title: 'تشيل ' + m.name + ' من الفريق؟', text: 'مش هيشوف العطاء بعدها. اللي سجّله بيفضل موجود.', ok: 'شيله', cancel: 'رجوع', warn: true }).then(function (y) { if (y) tnMember(id, u, false); });
}
function tnMemberAdd(id) {
  busy('بحمّل الموظفين…');
  vRpc('tn_people').then(function (l) {
    done(); var on = {}; tnCur(id).d.team.forEach(function (m) { if (m.on) on[m.id] = 1; }); l = (l || []).filter(function (p) { return !on[p.id]; });
    if (!l.length) return toast('كل موظفين الإدارة الهندسية في الفريق.', 4000);
    tnForm('إضافة عضو للفريق', [{ k: 'u', l: 'الموظف', t: 'sel', req: 1, full: 1, opt: [['', '— اختار —']].concat(l.map(function (p) { return [p.id, p.name + (p.job ? ' — ' + p.job : ''), 1]; })), hint: 'من موظفين الإدارة الهندسية بس.' }], {}, function (o) {
      return tnRpc('tn_set_member', { p_tender: id, p_user: o.u, p_on: true }).then(tnTrue).then(function () { return tnPull(id).catch(tnQuiet); }, function (e) {
        if (!e.lost) throw e; return tnPull(id).then(function () { if (!tnInTeam(tnCur(id), o.u)) throw e; }, function () { throw e; }); // الرد ضاع: اتضاف فعلًا؟
      }).then(function () { return '✔ اتضاف للفريق'; });
    });
  }, function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); toast(e.message, 5000); });
}
function tnSetup(id) { tnDo(id, 'setup', function () { return tnDrive('setup', id).then(tnTrue); }, '✔ الفولدر جاهز').catch(tnQuiet); }
function tnFail(e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); toast(e.message, 6000); }

// ================= المستندات =================
var TN_MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }; // اللي بيتفتح جوه المتصفح. غيرهم بيتحمّل بس
var TN_PRICE = 'ارفعه من غير أسعار: الفريق كله ومجلس الإدارة يقدروا يفتحوا الملف ده.';
function tnName(d) { return d.name + (d.ext ? '.' + d.ext : ''); }
function tnWho(c, u) { var m = c.d.team.filter(function (x) { return x.id === u; })[0]; return m ? m.name : ''; }
function tnDocs(id, c, t, w) {
  var l = tnAll(c, 'doc'), s = tnS();
  var add = w ? vBtn('إضافة مستند', 'tnDocForm(\'' + id + '\')', 'plus', 'pri') : '';
  if (!l.length) return vSec('مستندات الطرح', vEmpty(w ? 'ارفع كراسة الشروط والمقايسة واللوحات هنا.' : 'لسه مفيش مستندات.'), add);
  return '<div class="vch big"><h3>مستندات الطرح</h3>' + add + '</div>' + TN_DOC.map(function (k) {
    var g = l.filter(function (d) { return d.data.type === k; }); if (!g.length) return '';
    return vSec(k, (k === 'مقايسة' && w ? '<div class="muted" style="margin-bottom:8px">' + TN_PRICE + '</div>' : '') + g.map(function (d) {
      var a = '\'' + id + '\',\'' + d.id + '\'', who = tnWho(c, d.by), up = s.up && s.up.rid === d.id, on = up || s.on[d.id];
      var pick = function (lb, i, cls) { return on ? '' : '<label class="btn small ' + cls + '" style="margin:0">' + ic(i) + '<span>' + lb + '</span><input type="file" class="hide" onchange="tnNewFile(' + a + ',this)"></label>'; };
      return '<div class="vpr tnd"' + (on ? ' data-busy' : '') + '><span class="dept-ic">' + ic(/^(jpe?g|png|webp)$/.test(d.data.ext) ? 'image' : 'file') + '</span><span class="grow"><b class="nt">' + esc(tnName(d.data)) + '</b><small>' + (who ? '<span class="nt">' + esc(who) + '</span> · ' : '') + vDate(d.at) + '</small>' + (d.data.note ? '<small class="nt">' + esc(d.data.note) + '</small>' : '') + (d.file ? '' : '<span class="vb wait">' + (up ? 'بيترفع… ما تقفلش التطبيق' : 'الملف لسه ما اترفعش') + '</span>') + '</span><span class="vacts">' +
        (d.file ? vBtn(TN_MIME[d.data.ext] ? 'فتح' : 'تحميل', 'tnOpen(' + a + ')', TN_MIME[d.data.ext] ? 'external' : 'download', 'secondary') + (w ? pick('نسخة جديدة', 'upload', 'ghost') : '') : w && !on ? (s.files[d.id] ? vBtn('كمّل الرفع', 'tnRetry(' + a + ')', 'upload', 'pri') : '') + pick(s.files[d.id] ? 'ملف تاني' : 'ارفع الملف', 'upload', s.files[d.id] ? 'ghost' : '') : '') +
        (w ? tnIcon('edit', 'تعديل', 'tnDocForm(' + a + ')', on ? d.id : '') + tnIcon('trash', 'مسح', 'tnDel(' + a + ')', on ? d.id : '') : '') + '</span></div>';
    }).join(''), '<em class="vcnt">' + g.length + '</em>');
  }).join('');
}
function tnExt(f) { var m = /\.([A-Za-z0-9]{1,8})$/.exec(f.name); return m ? m[1].toLowerCase() : ''; }
function tnBig(f) { return !f.size ? 'الملف ده فاضي.' : f.size > TN_MAX ? 'الملف ' + Math.ceil(f.size / 1048576) + ' ميجا، وأقصى حجم 10 ميجا. صغّره أو قسّمه.' : ''; }
/** ينفع نرفع دلوقتي؟ رفع واحد في المرة. */
function tnCanUp(f) { return tnBig(f) || (TN.up ? 'فيه ملف بيترفع دلوقتي. استنى لما يخلص.' : navigator.onLine === false ? 'مفيش نت، والملف ما اترفعش.' : ''); }
/** بيرفع الملف على سجل اتعمل للملف ده بالذات، فأي ملف على السجل ده يبقى هو. بيرجّع ok أو held، والرسالة من رد السيرفر. */
function tnUp(id, rid, f, olds) {
  var s = tnS(), c = tnCur(id); s.up = { id: id, rid: rid }; s.on[rid] = 'up'; s.files[rid] = { f: f, olds: olds || [] }; tnDraw(id);
  var there = function () { return tnPull(id).then(function () { var x = c.items[rid]; if (x && x.del) throw tnE(TN_GONE, 'gone'); return !!(x && x.file); }, function (e) { if (tnAuth(e)) throw e; return false; }); };
  return there().then(function (y) { // المحاولة اللي فاتت وصلت والرد ضاع
    if (y) return 'ok';
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1] || ''); }; r.onerror = function () { no(tnE('مش قادر أقرا الملف. اختاره تاني.')); }; r.readAsDataURL(f); })
      .then(function (b) { return tnDrive('upload', id, { item: rid, b64: b, size: f.size, mime: TN_MIME[tnExt(f)] || 'application/octet-stream' }); })
      .then(function (r) { if (!r || r.status !== 'ok' && r.status !== 'held' || typeof r.file !== 'string' || !r.file) throw tnE(TN_ODDF); return there().then(function (z) { if (r.status === 'ok' && !z && c.d) throw tnE(TN_ODDF); return r.status; }); })
      .catch(function (e) { if (tnAuth(e) || e.gone) throw e; return there().then(function (z) { if (z) return 'ok'; throw e; }); });
  }).then(function (st) {
    var o = s.files[rid].olds; delete s.files[rid]; if (st !== 'ok') return st;
    // السجل القديم الفاضي: بعد ما الجديد اتأكد، ولو لسه فاضي، وبتاع نفس الشخص بس. سجل الزميل ممكن ملفه لسه بيترفع
    var dead = o.map(function (x) { return c.items[x]; }).filter(function (x) { return x && !x.del && !x.file && x.by === vMe(); }); return (dead.length ? tnPush(id, dead.map(function (x) { return { id: x.id, kind: 'doc', base: x.ver, del: true }; })).then(function () { return tnPull(id); }).catch(tnQuiet) : Promise.resolve()).then(function () { return st; });
  }).then(function (st) { end(); return st; }, function (e) { if (e.gone) { delete s.files[rid]; e.at = [id, c.items[rid].data, f]; } end(); throw e; });
  function end() { s.up = null; delete s.on[rid]; tnStale(); if (s === TN) tnDraw(id); }
}
function tnUpSay(p) {
  var s = TN; return p.then(function (st) { toast(st === 'held' ? 'الملف وصل ومستني قرار المدير.' : '✔ الملف اترفع', st === 'held' ? 6000 : 3000); return st; }, function (e) { if (tnAuth(e)) { fail(e); throw e; } if (e.gone) { if (s === TN) tnGone.apply(null, e.at); throw e; } toast(e.message === TN_ODDF ? e.message : 'المستند متسجّل، بس الملف ما اترفعش: ' + e.message, 7000); throw e; });
}
var TN_GONE = 'المستند ده اتمسح وقت الرفع، فملفك مش ظاهر في العطاء. ضيفه كمستند جديد.';
/** السجل اتمسح والملف بيترفع. فورم مفتوح ما بيتقفلش علشان الرسالة. */
function tnGone(id, d, f) {
  if ($('vm') && !$('vm').classList.contains('hide')) return toast(TN_GONE, 8000);
  TN.take = function () { vClose(); tnAddFile(id, Object.assign({}, d, { ext: tnExt(f) }), f, []).catch(tnQuiet); };
  vModal('المستند اتمسح وقت الرفع', '<p>حد مسح المستند ده وملفك بيترفع، فملفك مش ظاهر في العطاء.</p><p class="nt">' + esc(tnName(d)) + '</p><div class="vacts"><button class="btn" onclick="TN.take()">' + ic('plus') + '<span>ضيفه كمستند جديد</span></button><button class="btn secondary" onclick="vClose()">' + ic('x') + '<span>مش محتاجه</span></button></div>', '');
}
function tnRetry(id, rid) { var x = TN.files[rid], bad = x ? tnCanUp(x.f) : 'اختار الملف تاني.'; if (bad) return toast(bad, 5000); tnUpSay(tnUp(id, rid, x.f, x.olds)).catch(tnQuiet); }
/** سجل جديد برقم جديد للملف ده، وبعدين الرفع عليه. from = السجل اللي اتداس منه: لو تسجيل السجل ردّه ضاع، المحاولة اللي بعدها بنفس الرقم. */
function tnAddFile(id, d, f, olds, from) {
  var s = tnS(), rid = from && s.tries[from] || tnId(); if (from) s.tries[from] = rid;
  return tnPush(id, [{ id: rid, kind: 'doc', base: 0, data: { type: d.type, name: d.name, note: d.note || '', ext: tnExt(f) } }]).then(function () { if (from) delete s.tries[from]; return tnUpSay(tnUp(id, rid, f, olds)); }, function (e) { if (tnAuth(e)) fail(e); else toast('الملف ما اترفعش: ' + e.message, 6000); throw e; });
}
/** «ارفع الملف» على سجل فاضي، أو «نسخة جديدة» لسجل عليه ملف. مفيش تبديل في مكانه: اختيار ملف = سجل جديد، فمحدش بيغطي على حد. */
function tnNewFile(id, rid, input) {
  var s = tnS(), f = input.files[0], c = tnCur(id), d = c.items[rid], had = !!d.file; input.value = ''; if (!f) return;
  var bad = tnCanUp(f) || (s.on[rid] ? 'استنى لما اللي قبله يخلص.' : ''); if (bad) return toast(bad, 5000);
  s.on[rid] = 'up'; tnDraw(id); var free = function () { delete s.on[rid]; tnDraw(id); };
  tnPull(id).catch(function (e) { if (!e.shut) throw e; }).then(function () {
    var x = c.items[rid]; free();
    if (!had && x && x.file) return tnTaken(id, rid, x.data, f);
    var olds = had ? [] : [rid].concat(s.files[rid] ? s.files[rid].olds : []);
    return tnAddFile(id, d.data, f, olds, rid).then(function (st) { if (had && st === 'ok') return tnOldOut(id, rid); }, tnQuiet);
  }, function (e) { free(); if (tnAuth(e)) return fail(e); toast('الملف ما اترفعش: ' + e.message, 5000); });
}
function tnTaken(id, rid, d, f) {
  TN.take = function () { vClose(); tnAddFile(id, d, f, []).catch(tnQuiet); };
  vModal('فيه ملف مرفوع خلاص', '<p>المستند ده عليه ملف اترفع قبل كده، وملفك ما اترفعش.</p><p class="nt">' + esc(tnName(d)) + '</p><div class="vacts"><button class="btn" onclick="vClose();tnOpen(\'' + id + '\',\'' + rid + '\')">' + ic('external') + '<span>افتح الموجود</span></button><button class="btn secondary" onclick="TN.take()">' + ic('plus') + '<span>ضيف ملفك كمستند جديد</span></button></div>', '');
}
function tnOldOut(id, rid) {
  var i = tnCur(id).items[rid]; if (!i || i.del) return;
  return askBox({ icon: 'trash', title: 'تمسح النسخة القديمة؟', text: 'النسخة الجديدة اترفعت. القديمة: ' + tnName(i.data) + ' (' + vText(vDate(i.at)) + ')', ok: 'امسح القديمة', cancel: 'سيبها', warn: true }).then(function (y) { if (y) tnDelNow(id, rid); });
}
function tnDocHint() { var h = $('tn_type_h'); if (h) h.style.display = $('tn_type').value === 'مقايسة' ? '' : 'none'; }
function tnDocForm(id, rid, back) {
  var old = rid && tnCur(id).items[rid], v = back ? back.v : old ? old.data : { type: TN_DOC.filter(function (k) { return !tnAll(tnCur(id), 'doc').some(function (d) { return d.data.type === k; }); })[0] || 'أخرى' }, st = tnSt(old, back && back.st);
  tnForm(old ? 'تعديل المستند' : 'إضافة مستند', (old ? [] : [{ k: 'file', l: 'الملف', t: 'file', req: 1, hint: 'أقصى حجم 10 ميجا.' }]).concat([{ k: 'type', l: 'النوع', t: 'sel', req: 1, on: 'tnDocHint()', hint: TN_PRICE, opt: TN_DOC.map(function (x) { return [x, x]; }) }, { k: 'name', l: 'اسم المستند', req: 1, max: 120 }, { k: 'note', l: 'ملاحظة', t: 'area', max: 500 }]), v, function (o) {
    var f = o.file, bad = f && tnCanUp(f); if (bad) throw new Error(bad);
    return tnSave1(id, 'doc', st, { type: o.type, name: o.name, note: o.note, ext: old ? old.data.ext || '' : tnExt(f) }).then(function (x) {
      if (old) { if (old.file && x.status !== 'held') tnDrive('fix', id).catch(tnQuiet); return x.said; } // اسم الملف على الدرايف بيتبع الاسم الجديد
      setTimeout(function () { tnUpSay(tnUp(id, x.id, f)).catch(tnQuiet); }, 0); return false;
    });
  }, '', { k: 'doc', id: id, a: [id, rid || ''], st: st });
  tnDocHint();
}
TNX.open.doc = tnDocForm;
function tnOpen(id, rid) {
  var d = tnCur(id).items[rid], m = TN_MIME[d.data.ext], w = m && window.open('', '_blank'); // لازم تتفتح مع الضغطة نفسها
  busy('بفتح الملف…');
  tnDrive('read', id, { id: d.file }).then(function (r) {
    if (!r || typeof r.b64 !== 'string') throw tnE('الملف ما اتفتحش. جرّب تاني.');
    done(); var s = atob(r.b64), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    // النوع من عندنا مش من الملف: ملف متسمّي صورة وجواه صفحة ما يشتغلش جوه التطبيق
    var b = new Blob([a], { type: m || 'application/octet-stream' }); if (w) w.location.href = URL.createObjectURL(b); else saveFile(b, safeFile(d.data.name) + (d.data.ext ? '.' + d.data.ext : ''));
  }).catch(function (e) { if (w) w.close(); tnFail(e); });
}
function tnDel(id, rid) {
  var i = tnCur(id).items[rid], n = i.data.name || i.data.title;
  askBox({ icon: 'trash', title: 'مسح ' + TN_KIND[i.kind] + '؟', text: String(n).slice(0, 160) + (i.data.section ? '\nالبنود اللي تحته مش هتتمسح، وهتبقى تحت العنوان اللي قبله.' : ''), ok: 'امسح', cancel: 'رجوع', warn: true }).then(function (y) { if (y) tnDelNow(id, rid); });
}
function tnDelNow(id, rid) {
  var i = tnCur(id).items[rid]; if (!i) return;
  return tnDo(id, rid, function () { return tnPush(id, [{ id: rid, kind: i.kind, parent: i.parent, base: i.ver, del: true }]); }, 'اتمسح', function (c) { return !c.items[rid] || c.items[rid].del; }).then(function () { if (i.file) tnDrive('fix', id).catch(tnQuiet); }).catch(tnQuiet);
}

// ================= محتاج قرار =================
function tnVal(c, k, v) { var y = v != null && v !== '' && TNX.val && TNX.val(c, k, v); if (y) return y; if (k === 'boq') { var b = c.items[v]; return b ? (b.data.no || '') + ' — ' + boqShort(b.data.title) : v; } return v === true ? '✔' : v === false || v == null || v === '' ? '—' : String(v); }
function tnFixTab(id, c, t) {
  var lock = t.status === 'awarded' || t.status === 'lost', can = (c.d.can.write || c.d.can.manage) && !lock, h = '';
  c.d.conflicts.forEach(function (x) {
    var i = c.items[x.item] || { data: {}, kind: 'doc' }, a = i.data, b = x.mine, ks = Object.keys(Object.assign({}, a, b)).filter(function (k) { return k !== 'sort' && k !== 'n' && JSON.stringify(a[k]) !== JSON.stringify(b[k]); });
    var who = tnWho(c, x.by_user), side = function (tl, d, del, ch) { return '<div class="tnv"><b>' + tl + '</b>' + (del ? '<div class="vb bad">ممسوح</div>' : (ks.length ? vKV(ks.map(function (k) { return [TNX.lab && TNX.lab(i.kind, k) || TN_F[k] || k, '<span class="nt">' + esc(tnVal(c, k, d[k])) + '</span>']; })) : '<div class="muted">نفس البيانات، والترتيب بس اللي مختلف.</div>') + (TNX.geo ? TNX.geo(i.kind, d) : '')) + (can ? tnBtn('c' + x.id, 'اختار دي', 'tnPick(\'' + id + '\',' + (+x.id) + ',\'' + ch + '\')', 'check', 'pri') : '') + '</div>'; };
    h += vSec('<span>' + (TN_KIND[i.kind] || '') + '</span>: <span class="nt">' + esc(boqShort(a.title || a.name || i.code || a.text || '')) + '</span>', '<div class="muted">اتنين عدّلوا نفس السجل. اختاروا النسخة اللي تفضل، والتانية بتفضل في السجل.</div><div class="vtwo" style="margin-top:8px">' + side('النسخة الحالية', a, i.del, 'server') + side('<span>تعديل</span> <span class="nt">' + esc(who || '؟') + '</span>', b, x.mine_deleted, 'mine') + '</div>');
  });
  if (c.d.held.length) h += vSec('شغل محجوز', '<div class="muted">وصل من حد اتشال من الفريق، أو بعد ما العطاء اتقفل. ما بيدخلش العطاء غير لما تقبله.</div>' + (lock ? '<div class="alert warn">' + (t.status === 'awarded' ? 'العطاء مترسي. علشان الشغل ده يدخل لازم المالك أو رئيس الإدارة الهندسية يرجع عن الترسية الأول.' : 'العطاء مقفول. رجّعه تحت الدراسة الأول علشان تقبل الشغل ده.') + '</div>' : '') + c.d.held.map(function (x) {
    var d = x.op && x.op.data || {}, i = c.items[x.item];
    return '<div class="vpr tnd"><span class="grow"><b><span>' + (TN_KIND[x.op ? x.op.kind : i && i.kind] || 'ملف') + '</span> <span class="nt">' + esc(boqShort(d.title || d.name || d.text || d.address || i && (i.data.name || i.data.title) || '')) + '</span></b>' + (TNX.geo && x.op && x.op.data && !x.op.del ? TNX.geo(x.op.kind, d, true) : '') + '<small><span class="nt">' + esc(x.name || '') + '</span> · ' + (x.reason === 'removed' ? 'اتشال من الفريق' : 'بعد قفل العطاء') + ' · ' + vDate(x.at) + (x.op && x.op.del ? ' · <span>طلب مسح</span>' : '') + '</small></span><span class="vacts">' + (lock ? '' : tnBtn('h' + x.id, 'اقبله', 'tnHeld(\'' + id + '\',' + (+x.id) + ',true)', 'check')) + tnBtn('h' + x.id, 'ارفضه', 'tnHeld(\'' + id + '\',' + (+x.id) + ',false)', 'x', 'ghost') + '</span></div>';
  }).join(''));
  return h;
}
function tnPick(id, cid, ch) {
  var x = tnCur(id).d.conflicts.filter(function (y) { return +y.id === cid; })[0], i = tnCur(id).items[x.item];
  tnDo(id, 'c' + cid, function () { return tnRpc('tn_resolve', { p_conflict: cid, p_choice: ch, p_ver: i.ver }).then(function (r) { if (!r || r.id !== x.item) throw tnE(TN_ODD, 'lost'); }); }, '✔ اتحفظ الاختيار', function (c) {
    var n = c.items[x.item]; return !c.d.conflicts.some(function (y) { return +y.id === cid; }) && (ch === 'server' ? n && n.ver === i.ver : n && n.ver > i.ver && n.upd === vMe());
  }).catch(tnQuiet);
}
/** قرار المدير. الرسالة من رد السيرفر على الشغل ده بالذات. */
function tnHeld(id, hid, yes) {
  var msg = '', go = function () {
    tnDo(id, 'h' + hid, function () {
      return tnRpc('tn_held_decide', { p_tender: id, p_ids: [hid], p_accept: yes }).then(function (l) {
        if (Array.isArray(l) && !l.length) { msg = 'غيرك قرر في الشغل ده خلاص.'; return; }
        var r = Array.isArray(l) && l.length === 1 && +l[0].held === hid ? l[0] : {}; if (r.status === 'error') throw new Error(r.error || TN_ODD);
        msg = yes ? { ok: '✔ دخل العطاء', same: '✔ دخل العطاء', conflict: 'دخل كتعارض ومحتاج اختيار.' }[r.status] : r.status === 'rejected' && 'اترفض'; if (!msg) throw tnE(TN_ODD, 'lost');
      });
    }, '').then(function () { toast(msg, msg.length > 18 ? 6000 : 3000); if (yes) tnDrive('fix', id).catch(tnQuiet); }).catch(tnQuiet);
  };
  if (yes) return go();
  askBox({ icon: 'warn', title: 'ترفض الشغل ده؟', text: 'مش هيدخل العطاء، ومش هتقدر ترجّعه من هنا.', ok: 'ارفضه', cancel: 'رجوع', warn: true }).then(function (y) { if (y) go(); });
}

// ================= السجل =================
function tnLog(id, c) {
  if (!c.hist) { var at = c.hist = []; at.wait = 1; vRpc('tn_history', { p_tender: id }).then(function (l) { c.hist = l || []; tnDraw(id); }, function (e) { c.hist = { err: e.message }; tnDraw(id); }); }
  if (c.hist.err) return tnFailed(c.hist.err, 'tnCur(\'' + id + '\').hist=null;vRR()');
  if (c.hist.wait) return '<div class="card"><div class="empty">بحمّل السجل…</div></div>';
  var o = [];
  c.hist.forEach(function (x) { // نفس الحركة ورا بعض (زي رفع مقايسة) في سطر واحد
    var p = o[o.length - 1]; if (p && x.item && p.item && p.by === x.by && p.what === x.what && p.kind === (c.items[x.item] || {}).kind && Math.abs(Date.parse(p.at) - Date.parse(x.at)) < 6e4) return p.n++;
    o.push(Object.assign({ n: 1, kind: (c.items[x.item] || {}).kind }, x));
  });
  return vSec('سجل العطاء', '<ol class="vtr">' + o.map(function (x) {
    var i = c.items[x.item], w = /^إضافة (\w+)$/.exec(x.what), nm = x.n > 1 ? '' : i ? i.data.title || i.data.name || '' : '', note = /فولدرات|ملف متسجل/.test(x.what) ? '' : (TNX.award && TNX.award.note(x) || x.note || '').replace(/study|submitted|awarded|lost/g, function (k) { return TN_ST[k][0]; });
    return '<li><b>' + (w ? '<span>إضافة</span> <span>' + (TN_KIND[w[1]] || w[1]) + '</span>' : '<span>' + esc(x.what) + '</span>' + (i ? ' <span>' + TN_KIND[i.kind] + '</span>' : '')) + (x.n > 1 ? ' × ' + x.n : '') + '</b><span class="nt">' + esc(x.by || '') + '</span><time class="nt" dir="ltr">' + esc(vAt(x.at)) + '</time>' + (nm ? '<p class="nt">' + esc(boqShort(nm)) + '</p>' : '') + (note && x.n === 1 ? '<p' + (note === x.note ? ' class="nt"' : '') + '>' + esc(note) + '</p>' : '') + '</li>';
  }).join('') + '</ol>');
}
