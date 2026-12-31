/**
 * السلف: القواعد والحسابات المشتركة بين التطبيق الكامل (V.T.adv في v36-hr.js) ومسار الحضور (light.html)، نسخة واحدة بس، وتحتها شاشة مسار الحضور.
 * في مسار الحضور الملف ده بينزل لما الموظف يفتح «السلف» بس.
 */
// ================= مشترك =================
function vMoney(n) { return '<span class="nt vn" dir="ltr">' + (Math.round(n * 100) / 100).toLocaleString('en-US') + '</span> <small>ج.م</small>'; }
function vNum(s) { s = String(s == null ? '' : s).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 0x660; }).replace(/[,\s٬]/g, '').replace('٫', '.'); return s === '' ? null : /^-?\d+(\.\d+)?$/.test(s) ? +s : NaN; }
var VROLE = { mgr: 'مدير المشروع', head: 'رئيس قطاع المشروعات', proc: 'مدير المشتريات', fin: 'المدير المالي', hr: 'مدير الموارد البشرية', sup: 'عضو مجلس إدارة بس' };
function vAdvInst(a) { return Math.round(a.amount / Math.max(1, a.months || 1) * 100) / 100; }
function vAdvLeft(a) { return Math.max(0, Math.round((a.amount - (a.posted || []).reduce(function (s, x) { return s + (+x.v || 0); }, 0)) * 100) / 100); }
/** الأقساط الباقية: فرق القروش من تقريب القسط (1000 على 3) ما يتعدّش قسط زيادة. */
function vAdvRest(a) { var l = Math.round(vAdvLeft(a) * 100); return l ? Math.max(1, Math.ceil((l - a.months / 2) / Math.max(1, Math.round(vAdvInst(a) * 100)))) : 0; }
var ADV_HELP = 'السلفة بتتسدد على أقساط شهرية لحد 24 شهر.';
/** خانات الطلب. */
var ADV_F = [{ k: 'amount', l: 'المبلغ', t: 'money', req: true, pos: true }, { k: 'months', l: 'يتسدد على كام شهر', t: 'num', req: true, pos: true, def: function () { return 1; } }, { k: 'start', l: 'أول شهر خصم', t: 'month', req: true, def: function () { return vMonth(); } }, { k: 'date', l: 'تاريخ الطلب', t: 'date', req: true }, { k: 'reason', l: 'السبب', t: 'area', req: true }];
/** نفس فحص my_adv_save. old = السجل قبل التعديل: طلب مستني من شهر فات بيتعدّل من غير ما الشهر يتغيّر. بيرجّع [عربي، إنجليزي] أو null.
 * back = مدير الموارد البشرية أو المالك من التطبيق الكامل: أول خصم ينفع يبقى الشهر اللي فات كمان (شهر واحد بس)، علشان كشفه بيتقفل بعد ما الشهر يخلص. */
function advRule(r, old, back) {
  var m = (typeof A !== 'undefined' && A.me && A.me.now ? A.me.now.date : today()).slice(0, 7), from = back ? new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 2, 1)).toISOString().slice(0, 7) : m;
  if (r.months > 24 || r.months % 1) return ['عدد الشهور رقم صحيح لحد 24.', 'Months must be a whole number, up to 24.'];
  if (r.amount < 1 || r.amount > 1e7 || Math.round(r.amount * 100) / 100 !== r.amount) return ['المبلغ من جنيه لحد 10 مليون، وبعد العلامة رقمين بالكتير.', 'The amount must be 1 to 10 million, with at most two decimals.'];
  if (!(old && old.start === r.start) && (r.start < from || r.start > +m.slice(0, 4) + 1 + m.slice(4))) return [back ? 'أول شهر خصم من الشهر اللي فات لحد سنة من الشهر ده.' : 'أول شهر خصم لازم يبقى من الشهر ده لحد سنة.', 'The first deduction month must be from this month up to one year ahead.'];
  return null;
}
function advCheck(r, old, back) { return (advRule(r, old, back) || [''])[0]; }

// ================= السلف في مسار الحضور (light.html) =================
/**
 * سلف صاحب الحساب بس: my_advances و my_adv_save و my_adv_del (phase32c). السيرفر بيعرف مين من تسجيل الدخول، والشاشة ما بتبعتش أي اسم.
 * البيانات بتتطلب لما التبويب يتفتح بس، وما بتتحفظش على الموبايل. الاعتماد كله زي ما هو في التطبيق الكامل.
 */
var ADV = { who: '', list: null, flow: {}, err: '', r: null, id: '', ver: null, key: '', sending: false, unsure: false, n: 0 }, ADV_WAIT = 25000;
var ADV_EN = document.documentElement.lang === 'en';
var ADV_LEN = { amount: 'Amount', months: 'Repay over how many months', start: 'First deduction month', date: 'Request date', reason: 'Reason' };
var ADV_WHO_EN = { mgr: 'project manager', head: 'projects sector head', proc: 'purchasing manager', fin: 'finance manager', hr: 'HR manager', sup: 'board' };
function advT(ar, en) { return ADV_EN ? en : ar; }
function advMoney(n) { return ADV_EN ? vMoney(n).replace('ج.م', 'EGP') : vMoney(n); }
function advLab(f) { return ADV_EN ? ADV_LEN[f.k] : f.l; }
function advSess() { return String((SB.session() || {}).email || '').toLowerCase(); }
function advMonth(m) { return '<bdi dir="ltr">' + esc(String(m || '').split('-').reverse().join('/')) + '</bdi>'; }
function advKey() { return [].map.call(crypto.getRandomValues(new Uint8Array(16)), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
/** نداء السيرفر. e.sure = السيرفر رد ورفض، فمفيش حاجة اتسجّلت. غير كده (نت أو تأخير أو عطل) مش معروف وصل ولا لأ. */
function advCall(fn, a) {
  var t, late = new Promise(function (r, no) { t = setTimeout(function () { no(new Error('late')); }, ADV_WAIT); });
  return Promise.race([SB.rpc(fn, a), late]).then(function (r) { clearTimeout(t); return r; }, function (e) {
    clearTimeout(t);
    if (e.status === 404) e = Object.assign(new Error(advT('السلف لسه بتتجهّز على السيرفر. جرّب بعد شوية.', 'Advances are not ready on the server yet. Try again later.')), { status: 404 });
    e.sure = e.status >= 400 && e.status < 500; throw e;
  });
}
function openAdv() {
  S.view = 'adv';
  if (ADV.who !== advSess()) ADV = { who: advSess(), list: null, flow: {}, err: '', r: null, id: '', ver: null, key: '', sending: false, unsure: false, n: ADV.n + 1 };
  render(); if (!ADV.r) advLoad();
}
function advLoad() {
  var me = ADV, n = ++ADV.n; ADV.err = '';
  return advCall('my_advances').then(function (r) {
    if (ADV !== me || ADV.n !== n) return; // حساب تاني أو تحميل أحدث
    ADV.list = r && r.list || []; ADV.flow = r && r.flow || {}; advDraw();
  }, function (e) {
    if (ADV !== me || ADV.n !== n) return;
    if (/^AUTH:/.test(e.message)) return fail(e);
    ADV.err = e.sure ? e.message : advT('السلف ما اتحمّلتش. اتأكد من النت وجرّب تاني.', 'Advances did not load. Check your internet and try again.'); advDraw();
  });
}
function renderAdv() { $('app').innerHTML = '<div id="advBody" class="nt"></div>'; advDraw(); }
function advDraw() {
  var el = $('advBody'); if (!el || S.view !== 'adv') return;
  if (ADV.r) { el.innerHTML = advFormHtml(); return advCalc(); }
  var l = ADV.list, err = ADV.err ? '<div class="alert err" role="alert">' + esc(ADV.err) + '</div><button class="btn ghost block" onclick="advLoad();advDraw()">' + advT('جرّب تاني', 'Try again') + '</button>' : '';
  if (!l) { el.innerHTML = '<div class="card">' + (err || '<div class="empty">' + advT('بحمّل سلفك…', 'Loading your advances…') + '</div>') + '</div>'; return; }
  var paid = l.filter(function (a) { return a.status === 'تم الصرف'; });
  el.innerHTML = err + (paid.length ? '<div class="card"><h2>' + advT('المتبقي عليك', 'You still owe') + ': ' + advMoney(paid.reduce(function (s, a) { return s + vAdvLeft(a); }, 0)) + '</h2></div>' : '') +
    '<button class="btn block big" onclick="advOpen()">+ ' + advT('طلب سلفة', 'Request an advance') + '</button><div class="card"><h3>' + advT('طلباتك', 'Your requests') + '</h3>' +
    (l.length ? l.map(advRow).join('') : '<div class="empty">' + advT('مفيش طلبات سلف لسه.', 'No advance requests yet.') + '</div>') + '</div>';
}
/** الحالة بكلام الموظف: [لون، العنوان، التفصيلة]. */
function advState(a) {
  var who = function (k) { var r = ADV.flow[k]; return esc((ADV_EN ? ADV_WHO_EN[r] : VROLE[r]) || ''); };
  return { 'قيد المراجعة': ['stage-during', advT('مستني', 'Waiting'), advT('مستني موافقة: ', 'Waiting for: ') + '<b>' + who('adv') + '</b>'],
    'موافقة أولى': ['stage-during', advT('موافقة أولى', 'First approval'), advT('مستني الاعتماد النهائي: ', 'Waiting for final approval: ') + '<b>' + who('adv2') + '</b>'],
    'معتمد': ['stage-after', advT('اتوافق عليها', 'Approved'), advT('لسه ما اتصرفتش.', 'Not paid out yet.')],
    'مرفوض': ['warn', advT('اترفضت', 'Rejected'), ''],
    'تم الصرف': ['stage-after', advT('اتصرفت', 'Paid out'), a.paid ? advT('يوم ', 'On ') + '<bdi dir="ltr">' + esc(String(a.paid).split('-').reverse().join('/')) + '</bdi>' : ''] }[a.status] || ['', esc(a.status), ''];
}
function advRow(a) {
  var s = advState(a), rest = vAdvRest(a), my = a.mine && a.status === 'قيد المراجعة', id = jsArg(a.id);
  return '<div class="entry" data-adv="' + esc(a.id) + '"><div class="row"><span class="chip ' + s[0] + '">' + s[1] + '</span><b class="grow">' + advMoney(a.amount) + '</b><small class="muted" dir="ltr">' + esc(a.id) + '</small></div>' +
    (s[2] ? '<div>' + s[2] + '</div>' : '') +
    (a.reply ? '<div class="alert ' + (a.status === 'مرفوض' ? 'err' : 'ok') + '">' + (a.status === 'مرفوض' ? advT('السبب', 'Reason') : advT('ملاحظة الاعتماد', 'Approval note')) + ': ' + esc(a.reply) + '</div>' : '') +
    '<div class="muted">' + advT('القسط', 'Instalment') + ': ' + advMoney(vAdvInst(a)) + ' × ' + esc(a.months) + ' · ' + advT('من', 'from') + ' ' + advMonth(a.start) + '</div>' +
    (a.status === 'تم الصرف' ? '<div class="alert ' + (rest ? 'warn' : 'ok') + '">' + (rest ? advT('المتبقي: ', 'Remaining: ') + advMoney(vAdvLeft(a)) + ' · ' + advT('أقساط باقية: ', 'Instalments left: ') + '<b>' + rest + '</b>' : advT('خلصت، مفيش أقساط باقية.', 'Fully repaid.')) + '</div>' : '') +
    ((a.posted || []).length ? '<div class="muted">' + advT('اتخصم: ', 'Deducted: ') + a.posted.map(function (x) { return advMonth(x.m) + ' (' + advMoney(x.v) + ')'; }).join('، ') + '</div>' : '') +
    '<div class="muted">' + advT('السبب', 'Reason') + ': ' + esc(a.reason) + '</div>' +
    (my ? '<div class="row" style="margin-top:8px"><button class="btn ghost small" onclick="advOpen(\'' + id + '\')">' + advT('تعديل', 'Edit') + '</button><button class="btn ghost small" onclick="advDel(\'' + id + '\')">' + advT('إلغاء الطلب', 'Cancel request') + '</button></div>' : '') + '</div>';
}
function advOpen(id) {
  var a = id && (ADV.list || []).filter(function (x) { return x.id === id; })[0], day = A.me && A.me.now ? A.me.now.date : new Date().toLocaleDateString('sv');
  if (id && !a) return;
  ADV.r = a ? {} : { amount: '', months: 1, start: day.slice(0, 7), date: day, reason: '' };
  if (a) ADV_F.forEach(function (f) { ADV.r[f.k] = a[f.k]; });
  ADV.old = a || null; ADV.id = a ? a.id : ''; ADV.ver = a ? a._v : null; ADV.key = a ? '' : advKey(); ADV.unsure = false; // نفس المفتاح مع كل محاولة لنفس الطلب
  advDraw(); window.scrollTo(0, 0);
}
function advFormHtml() {
  return '<div class="card"><h3>' + (ADV.id ? advT('تعديل طلب السلفة', 'Edit the request') : advT('طلب سلفة', 'Request an advance')) + '</h3><div class="muted">' + advT(ADV_HELP, 'Repaid in monthly instalments, up to 24 months.') + '</div>' + ADV_F.map(function (f) {
    var v = esc(ADV.r[f.k]), at = ' id="adv_' + f.k + '" oninput="ADV.r.' + f.k + '=this.value;$(\'adv_err\').innerHTML=\'\';advCalc()"';
    return '<label for="adv_' + f.k + '">' + advLab(f) + ' *</label>' + (f.t === 'area' ? '<textarea rows="2" maxlength="800"' + at + '>' + v + '</textarea>'
      : f.t === 'date' || f.t === 'month' ? '<input type="' + f.t + '" value="' + v + '"' + at + '>' : '<input inputmode="decimal" dir="ltr" maxlength="14" value="' + v + '"' + at + '>');
  }).join('') + '<div id="adv_calc" class="muted" style="margin-top:8px"></div><div id="adv_err"></div>' +
    '<div class="row" style="margin-top:12px"><button class="btn grow" id="adv_send" onclick="advSend()">' + (ADV.id ? advT('احفظ التعديل', 'Save changes') : advT('ابعت الطلب', 'Send request')) + '</button><button class="btn ghost" onclick="advClose()">' + advT('رجوع', 'Back') + '</button></div></div>';
}
function advRead() { var r = {}; ADV_F.forEach(function (f) { var v = ADV.r[f.k]; r[f.k] = f.t === 'money' || f.t === 'num' ? vNum(v) : String(v || '').trim(); }); return r; }
function advCalc() { var r = advRead(), el = $('adv_calc'); if (el) el.innerHTML = r.amount > 0 && r.months > 0 && !advCheck(r, ADV.old) ? advT('القسط الشهري', 'Monthly instalment') + ': ' + advMoney(vAdvInst(r)) : ''; }
/** نفس فحص الفورم في التطبيق الكامل (vSubmit)، والسيرفر بيفحص تاني. */
function advBad(r) {
  var bad = '', x; ADV_F.forEach(function (f) {
    var v = r[f.k]; if (bad) return;
    if (v === '' || v === null) bad = advT('لازم تكمّل: ', 'Please fill in: ') + advLab(f);
    else if (f.pos && isNaN(v)) bad = advT('اكتب رقم صحيح في: ', 'Enter a valid number in: ') + advLab(f);
    else if (f.pos && !(v > 0)) bad = advLab(f) + advT(' لازم يبقى أكبر من صفر', ' must be more than zero');
  });
  if (!bad) x = advRule(r, ADV.old);
  return bad || (x ? advT(x[0], x[1]) : '');
}
function advErr(t) { var e = $('adv_err'); if (!e) return alert(t); e.innerHTML = '<div class="alert err" role="alert">' + esc(t) + '</div>'; e.scrollIntoView({ block: 'nearest' }); }
/** بيقول «اتبعت» بعد ما السيرفر يرجّع رقم الطلب بس. */
function advSend() {
  if (ADV.sending || !ADV.r) return;
  var me = ADV, r = advRead(), bad = advBad(r), id = ADV.id; if (bad) return advErr(bad);
  ADV.sending = true; $('adv_err').innerHTML = ''; busy(id ? advT('بحفظ التعديل…', 'Saving…') : advT('ببعت الطلب…', 'Sending…'));
  advCall('my_adv_save', { p_id: id || null, p_key: ADV.key || null, p_rec: r, p_ver: ADV.ver }).then(function (x) {
    if (!x || !x.id) throw new Error('no id');
    me.sending = false; if (ADV !== me) return done(); done();
    ADV.r = null; ADV.n++; ADV.err = ''; ADV.list = [x].concat((ADV.list || []).filter(function (a) { return a.id !== x.id; })); advDraw(); window.scrollTo(0, 0);
    if (x.kept) return toast(advT('الطلب كان متسجّل واتعدّل بعدها، فما غيّرناش حاجة. راجعه في القايمة.', 'The request was already recorded and edited since, so nothing changed. Check it in the list.'), 6000);
    if (x.dup) return toast(advT('الطلب ده متسجّل من شوية، فما اتكررش.', 'This request was recorded a moment ago, so it was not repeated.'), 6000);
    toast(id ? advT('✔ التعديل اتحفظ', '✔ Changes saved') : advT('✔ الطلب اتبعت', '✔ Request sent'), 4000);
  }).catch(function (e) {
    me.sending = false; done(); if (ADV !== me) return;
    if (/^AUTH:/.test(e.message)) return fail(e);
    if (!e.sure) ADV.unsure = true;
    advErr(e.sure ? e.message : advT('ما وصلناش تأكيد من السيرفر. اتأكد من النت ودوس تاني: الطلب مش هيتسجّل مرتين.', 'The server did not confirm. Check your internet and press again: the request will not be recorded twice.'));
  });
}
/** رجوع من الفورم. القايمة من السيرفر من جديد، علشان لو الطلب كان وصل يظهر. */
function advClose() {
  if (ADV.sending) return;
  if (ADV.unsure && !confirm(advT('الطلب ممكن يكون وصل للسيرفر. هنحدّث القايمة، فبصّ عليها قبل ما تطلب تاني.', 'The request may have reached the server. The list will refresh: check it before requesting again.'))) return;
  if (ADV.unsure) ADV.list = null;
  ADV.r = null; advDraw(); advLoad();
}
function advDel(id) {
  if (ADV.sending || !confirm(advT('تلغي طلب السلفة ده؟ هيتمسح وما ينفعش يرجع.', 'Cancel this request? It will be deleted and cannot be restored.'))) return;
  var me = ADV; ADV.sending = true; busy(advT('بلغي الطلب…', 'Cancelling…'));
  advCall('my_adv_del', { p_id: id }).then(function (x) {
    me.sending = false; done(); if (ADV !== me) return; if (x !== true) throw new Error('no');
    ADV.n++; ADV.list = (ADV.list || []).filter(function (a) { return a.id !== id; }); advDraw(); toast(advT('✔ الطلب اتلغى', '✔ Request cancelled'), 4000);
  }).catch(function (e) {
    me.sending = false; done(); if (ADV !== me) return;
    if (/^AUTH:/.test(e.message)) return fail(e);
    alert(e.sure ? e.message : advT('ما وصلناش تأكيد إن الطلب اتلغى. هنحدّث القايمة.', 'The cancellation was not confirmed. The list will refresh.')); advLoad();
  });
}
/** النسخة التجريبية (?mock=1): نفس قواعد phase32c في الذاكرة. في التطبيق الكامل sb.js بينزل بعد الملف ده، والشاشة دي مش بتتفتح هناك. */
if (MOCK && window.SBMock) (function () {
  var rpc0 = SBMock.rpc, l = [], n = 0, no = function (m) { return Promise.reject(Object.assign(new Error(m), { status: 400 })); };
  SBMock.rpc = function (t, fn, a) {
    if (!/^my_adv/.test(fn)) return rpc0.apply(this, arguments);
    a = a || {};
    var x = l.filter(function (y) { return a.p_id ? y.id === a.p_id : fn === 'my_adv_save' && y.key === a.p_key; })[0];
    if (fn === 'my_advances') return this.wait({ list: JSON.parse(JSON.stringify(l)), flow: { adv: 'hr', adv2: 'hr' } });
    if (x && x.status !== 'قيد المراجعة') return no('الطلب ده اتراجع خلاص.');
    if (fn === 'my_adv_del') { l = l.filter(function (y) { return y !== x; }); return this.wait(true); }
    if (!x) l.unshift(x = { id: 'ADV-' + pad(++n, 4), key: a.p_key, status: 'قيد المراجعة', mine: true, _v: 0 });
    Object.assign(x, a.p_rec); x._v++; return this.wait(JSON.parse(JSON.stringify(x)));
  };
})();
