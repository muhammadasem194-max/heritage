/**
 * node tools/test-advance.js [جزء]     الأجزاء: light request lost states link mock same approve back down (من غير اسم: كلهم مع بعض)
 * السلف في مسار الحضور على 390×844 في Chrome مخفي ببروفايل مؤقت. السيرفر هنا في الذاكرة بنفس قواعد phase32c (المتجربة على Postgres في heritage-server: tests/my-advances.test.js). كل البيانات وهمية.
 * SHOT=<فولدر> بيحفظ صور الشاشات. OLD=<commit> نسخة المقارنة. NEW=<commit> يشغّل نفس الاختبار على commit قديم بدل ملفات الفولدر (لازم يفشل قبل الإصلاح).
 */
var assert = require('assert'), cp = require('child_process'), path = require('path'), X = require('./chrome-lab.js'), wait = X.wait, OLD = process.env.OLD || 'ce11e81', SHOT = process.env.SHOT, n = 0;
var EM = X.PROFILE.email, W = 'قيد المراجعة', FREE = '$("overlay").style.display!=="flex"', ATT = 'window.A&&A.me&&document.querySelector("#attBody input[type=file]")&&' + FREE, TAB = 'document.querySelector("#ltTabs button:nth-child(3)")', LIST = '$("advBody")&&ADV.list&&!ADV.r&&' + FREE;
var ok = function (t, v) { assert.ok(v, t); n++; }, eq = function (t, a, b) { assert.deepStrictEqual(a, b, t); n++; };
var MOVED = 'الطلب اتعدّل بعد ما فتحته. راجع البيانات الجديدة وبعدها اختار تاني.';
var REC = { amount: 6000, months: 6, start: '2027-01', date: '2026-12-20', reason: 'مصاريف مدارس' };
function rec(id, o) { return Object.assign({ id: id, status: W, mine: true, _v: 1 }, REC, o); }
var DEMO = [rec('ADV-0005'), rec('ADV-0004', { amount: 3000, months: 3, status: 'موافقة أولى' }), rec('ADV-0003', { amount: 2000, months: 2, status: 'مرفوض', reply: 'فيه سلفة لسه ما خلصتش', reason: 'سفر' }), rec('ADV-0002', { amount: 1000, months: 3, start: '2026-11', status: 'تم الصرف', paid: '2026-10-28', posted: [{ m: '2026-11', v: 333.33 }], reason: 'علاج' })];
function api(u, body, L) {
  var f = u.split('/').pop().split('?')[0], a = JSON.parse(body || '{}'), D = L.D; if (/script\.google/.test(u)) return;
  if (L.srv) { var z = L.srv(f, a); if (z) return z; }
  if (f === 'my_profile') return [Object.assign({}, X.PROFILE, { is_super_admin: !!L.sup, tech: { open: !!L.tech, photos: 0, all: false }, labor_lead: [], safety_lead: [], unread: 0, pending_count: 0 }), 5];
  if (!/^my_adv/.test(f)) return;
  L.calls.push([f, a]); if (L.fail) return [{ message: L.fail[0] }, 5, L.fail[1]];
  var x = D.filter(function (y) { return a.p_id ? y.id === a.p_id : f === 'my_adv_save' && y.key === a.p_key; })[0];
  if (f === 'my_advances') return [{ list: D, flow: { adv: 'hr', adv2: 'hr' } }, L.slow || 5];
  if (x && x.status !== W) return [{ message: 'الطلب ده اتراجع خلاص، فما ينفعش يتعدّل.' }, 5, 400];
  if (f === 'my_adv_del') { L.D = D.filter(function (y) { return y !== x; }); return [true, 5]; }
  if (x && !a.p_id && x._v > 1) return [Object.assign({ kept: true }, x), 5];
  var y = !x && D.filter(function (y) { return Object.keys(a.p_rec).every(function (k) { return y[k] === a.p_rec[k]; }); })[0]; if (y) return [Object.assign({ dup: true }, y), 5];
  if (!x) { x = { id: 'ADV-' + (100 + D.length), key: a.p_key, status: W, mine: true, _v: 0 }; D.unshift(x); }
  Object.assign(x, a.p_rec); x._v++; return L.drop ? [{ message: 'bad gateway' }, 5, 502] : [x, L.slow || 5];
}
async function run(o, fn) {
  var L = await X.lab({ set: o.set || X.files(process.env.NEW), api: api }); L.D = o.D || []; L.calls = []; L.tech = o.tech; L.sup = o.sup; L.srv = o.srv; if (o.day) L.me = Object.assign({}, L.me, { now: Object.assign({}, L.me.now, { date: o.day }) });
  await L.pre('if(location.pathname.indexOf("/heritage/")===0){localStorage.hc_sb=' + JSON.stringify(JSON.stringify({ access: o.mock ? 'mock:u1' : 'fake', refresh: 'fake', exp: 4e12, email: EM })) + ';localStorage.hc_dev="d' + 'a'.repeat(24) + '";localStorage.hc_tech=' + JSON.stringify(JSON.stringify({ e: EM, o: o.tech ? 1 : 0, r: '' })) + (o.en ? ';localStorage.hc_lang="en"' : '') + (o.mock ? ';localStorage.hc_sb_mock=' + JSON.stringify(JSON.stringify({ users: [{ id: 'u1', email: EM, pw: 'fake-only', full_name: 'موظف تجربة', status: 'active', is_super_admin: false, attendance_required: true, created_at: '2026-01-01T00:00:00Z', departments: [{ id: 'restoration', role: 'employee' }] }] })) : '') + '}');
  try { await L.go(o.url || ''); if (!o.raw) await L.until(ATT); await fn(L); eq('مفيش أخطاء في الصفحة', L.errs, []); } finally { await L.close(); }
}
var open = async function (L) { await L.ev(TAB + '.click();0'); await L.until(LIST); }, txt = function (L) { return L.ev('$("advBody").innerText'); }, saves = function (L) { return L.calls.filter(function (c) { return c[0] === 'my_adv_save'; }); };
var fill = function (L, o) { return L.ev(Object.keys(o).map(function (k) { return '$("adv_' + k + '").value=' + JSON.stringify(o[k]) + ';$("adv_' + k + '").oninput();'; }).join('') + '0'); }, err = function (L) { return L.ev('($("adv_err")||{}).innerText||""'); };
var shot = async function (L, f) { if (!SHOT) return; await wait(250); await L.shot(path.join(SHOT, f + '.png')); };
var T = {
  /** فتح الحضور: ولا ملف ولا طلب زيادة عن النسخة اللي قبلها، والسلف بتتطلب مع التبويب بس. */
  light: async function () {
    var seen = async function (set) { var r; await run({ set: set, D: DEMO.slice() }, async function (L) { await wait(1500); r = { js: await L.ev('performance.getEntriesByType("resource").map(function(e){return e.name}).filter(function(u){return /\\.js/.test(u)}).map(function(u){return u.split("/").pop().replace(/\\?v=\\d+/,"")}).sort()'), api: L.api.slice().sort(), html: await L.ev('$("attBody").innerHTML') }; if (set !== NEW) return ok('قبل التعديل: مفيش تبويب سلف', !(await L.ev('!!' + TAB)));
      eq('مفيش طلب سلف قبل التبويب', L.calls, []); ok('ملف السلف ما نزلش', !(await L.ev('!!window.ADV'))); await open(L); eq('طلب واحد مع التبويب', L.calls.map(function (c) { return c[0]; }), ['my_advances']); ok('ولا مبلغ بيتحفظ على الموبايل', !(await L.ev('JSON.stringify(localStorage)+JSON.stringify(sessionStorage)')).match(/6000|ADV-/));
      await L.ev('$("ltTabs").children[0].click();0'); await L.until(ATT); await L.ev('$("ltTabs").children[1].click();0'); await L.until('$("lvBody")&&$("lvBody").innerHTML&&' + FREE); await open(L); eq('السلف من الإجازات كمان', await L.ev('S.view'), 'adv'); }); return r; }, NEW = X.files(process.env.NEW);
    var r = await Promise.all([seen(X.files(OLD)), seen(NEW)]); ok('قايمة الملفات مش فاضية', r[0].js.length > 5);
    eq('طلبات وملفات وشاشة الحضور زي ' + OLD + ' بالظبط', r[1], r[0]);
  },
  request: async function () {
    await run({}, async function (L) {
      await open(L); ok('فاضي', /مفيش طلبات سلف لسه/.test(await txt(L))); await L.ev('advOpen();0'); await shot(L, '2-form-empty');
      eq('البداية: الشهر ده وتاريخ السيرفر', await L.ev('[$("adv_months").value,$("adv_start").value,$("adv_date").value]'), ['1', '2026-12', '2026-12-28']);
      for (var c of [[{}, /لازم تكمّل: المبلغ/], [{ amount: 'abc' }, /رقم صحيح في: المبلغ/], [{ amount: '0' }, /أكبر من صفر/], [{ amount: '٦٠٠٠', months: '25' }, /لازم تكمّل: السبب/], [{ reason: 'س' }, /لحد 24/]]) { await fill(L, c[0]); await L.ev('advSend();0'); ok('الفحص: ' + c[1], c[1].test(await err(L))); }
      for (c of [[{ months: '6', amount: '0.5' }, /من جنيه/], [{ amount: '100.005' }, /رقمين بالكتير/], [{ amount: '6000', start: '2026-11' }, /من الشهر ده لحد سنة/], [{ start: '2028-01' }, /من الشهر ده لحد سنة/]]) { await fill(L, c[0]); await L.ev('advSend();0'); ok('7: ' + JSON.stringify(c[0]), c[1].test(await err(L))); }
      eq('7: الحدود مقبولة، وطلب من شهر فات بيتعدّل', await L.ev('[advCheck({amount:1,months:1,start:"2026-12"}),advCheck({amount:100.25,months:1,start:"2027-12"}),advCheck({amount:5,months:1,start:"2026-10"},{start:"2026-10"})]'), ['', '', '']); await fill(L, { amount: '٦٠٠٠' });
      eq('ولا طلب اتبعت', saves(L).length, 0); await fill(L, { months: '6', reason: 'مصاريف <b>مدارس</b>', start: '2027-01' }); ok('القسط بيتحسب', /1,000/.test(await L.ev('$("adv_calc").innerText'))); await shot(L, '3-form');
      L.slow = 500; await L.ev('$("toast").textContent="";$("adv_send").click();$("adv_send").click();advSend();0'); await wait(200); eq('قبل رد السيرفر ما بيقولش اتبعت', await L.ev('$("toast").textContent'), ''); await L.until(LIST); L.slow = 0;
      eq('دوستين وتلاتة: طلب واحد', [saves(L).length, L.D.length], [1, 1]); ok('اتبعت بعد التأكيد', /الطلب اتبعت/.test(await L.ev('$("toast").textContent'))); var a = saves(L)[0][1]; eq('اللي اتبعت: الخانات بس، من غير اسم', Object.keys(a.p_rec).sort(), ['amount', 'date', 'months', 'reason', 'start']); eq('الأرقام العربي اتحولت', a.p_rec.amount, 6000);
      ok('ظاهر ومستني مين', /مستني موافقة: مدير الموارد البشرية/.test(await txt(L)) && !(await L.ev('!!document.querySelector("#advBody .entry .muted b")'))); await shot(L, '4-sent');
      await L.ev('advOpen("' + L.D[0].id + '");0'); await fill(L, { amount: '4500' }); await L.ev('advSend();0'); await L.until(LIST); eq('تعديل نفس الطلب', [L.D.length, L.D[0].amount, saves(L)[1][1].p_id, saves(L)[1][1].p_ver], [1, 4500, L.D[0].id, 1]);
      L.D[0].status = 'معتمد'; await L.ev('advOpen("' + L.D[0].id + '");0'); await fill(L, { amount: '9000' }); await L.ev('advSend();0'); await L.until('$("adv_err").innerText'); ok('اتراجع وهو بيعدّل: السبب بيظهر والمبلغ زي ما هو', /اتراجع خلاص/.test(await err(L)) && L.D[0].amount === 4500);
      await L.ev('advClose();0'); await L.until(LIST + '&&/اتوافق عليها/.test($("advBody").innerText)'); ok('والقايمة اتحدّثت من غير زرار تعديل', !/تعديل/.test(await txt(L)));
      L.D[0].status = W; await L.ev('advLoad();0'); await L.until('/إلغاء الطلب/.test($("advBody").innerText)'); await L.ev('advDel("' + L.D[0].id + '");0'); await L.until(LIST + '&&!ADV.list.length'); eq('إلغاء بعد سؤال', [L.D.length, L.alerts.length], [0, 1]);
    });
  },
  /** الرد ضاع: السيرفر سجّل والموبايل ما عرفش. */
  lost: async function () {
    await Promise.all([run({}, async function (L) {
      await open(L); await L.ev('advOpen();0'); await fill(L, { amount: '700', reason: 'ظرف' }); L.drop = true; await L.ev('$("toast").textContent="";advSend();0'); await L.until('$("adv_err").innerText');
      ok('ما بيقولش اتبعت', /ما وصلناش تأكيد/.test(await err(L)) && !(await L.ev('$("toast").textContent'))); eq('السيرفر سجّل فعلًا', L.D.length, 1); await shot(L, '7-lost'); L.drop = false; await L.ev('advSend();0'); await L.until(LIST); eq('المحاولة التانية: نفس المفتاح وطلب واحد', [L.D.length, saves(L)[0][1].p_key === saves(L)[1][1].p_key, saves(L)[0][1].p_key.length], [1, true, 32]);
      await L.ev('advOpen();0'); await fill(L, { amount: '800', reason: 'تاني' }); await L.ev('advSend();0'); await L.until(LIST); eq('طلب جديد فعلًا: مفتاح جديد', [L.D.length, saves(L)[2][1].p_key !== saves(L)[0][1].p_key], [2, true]);
    }), run({}, async function (L) { // النت قطع بعد ما الطلب وصل، وبعدها رجع من الفورم
      await open(L); await L.ev('advOpen();0'); await fill(L, { amount: '700', reason: 'ظرف' }); await L.ev('window.F0=fetch;window.fetch=function(){return F0.apply(this,arguments).then(function(){throw new TypeError("net")})};advSend();0'); await L.until('$("adv_err").innerText'); ok('نت قطع', /ما وصلناش تأكيد/.test(await err(L)));
      await L.ev('window.fetch=F0;advClose();0'); await L.until(LIST); ok('بينبّه، والطلب بيظهر في القايمة من السيرفر', /ممكن يكون وصل/.test(L.alerts[0]) && (await L.ev('ADV.list.length')) === 1);
    }), run({}, async function (L) { // 1 و6: نافذة تانية، وتعديل من مكان تاني قبل إعادة الإرسال
      await open(L); await L.ev('advOpen();0'); await fill(L, { amount: '700', reason: 'ظرف' }); await L.ev('advSend();0'); await L.until(LIST); await L.ev('advOpen();0'); await fill(L, { amount: '700', reason: 'ظرف' }); await L.ev('advSend();0'); await L.until(LIST);
      ok('1: نفس الطلب من فورم جديد: طلب واحد، وبيقول إنه متسجّل', L.D.length === 1 && (await L.ev('ADV.list.length')) === 1 && /متسجّل من شوية/.test(await L.ev('$("toast").textContent')));
      await L.ev('advOpen();0'); await fill(L, { amount: '900', reason: 'ستة' }); L.drop = true; await L.ev('advSend();0'); await L.until('$("adv_err").innerText'); L.drop = false; L.D[0].amount = 650; L.D[0]._v = 2; await L.ev('advSend();0'); await L.until(LIST); ok('6: التعديل الأحدث فضل، وظاهر، ومش بيقول اتبعت', L.D[0].amount === 650 && /650/.test(await txt(L)) && /واتعدّل بعدها/.test(await L.ev('$("toast").textContent')));
    }), run({}, async function (L) { // السيرفر ما بيردّش خالص
      await open(L); await L.ev('ADV_WAIT=300;advOpen();0'); await fill(L, { amount: '700', reason: 'ظرف' }); L.slow = 1500; await L.ev('$("toast").textContent="";advSend();0'); await L.until('$("adv_err").innerText'); ok('اتأخر: الشاشة ما بتقفش', /ما وصلناش تأكيد/.test(await err(L)) && await L.ev(FREE)); await wait(1600); eq('الرد المتأخر ما بيلخبطش الفورم', await L.ev('[!!ADV.r,$("toast").textContent]'), [true, '']);
    }), run({}, async function (L) {
      L.fail = ['Could not find the function', 404]; await L.ev(TAB + '.click();0'); await L.until('$("advBody")&&/بتتجهّز/.test($("advBody").innerText)'); L.fail = ['x', 500]; await L.ev('advLoad();0'); await L.until('/ما اتحمّلتش/.test($("advBody").innerText)'); await L.ev('$("ltTabs").children[0].click();0'); await L.until(ATT); ok('السلف واقعة والحضور شغّال', true);
      L.fail = null; L.D = DEMO.slice(); L.slow = 600; await L.ev(TAB + '.click();0'); await L.until('window.ADV&&S.view==="adv"'); await L.ev('localStorage.hc_sb=JSON.stringify({access:"b",refresh:"b",exp:4e12,email:"other@example.invalid"});openAdv();0'); eq('حساب تاني على نفس الموبايل: القديم اتمسح على طول', await L.ev('[ADV.who,ADV.list]'), ['other@example.invalid', null]);
    })]);
  },
  /** 2: المدير بيوافق على النسخة المرسومة قدّامه بس، حتى لو الجديدة اتحمّلت في الخلفية. باقي الأنواع بتنادي v36_step زي ما هي. */
  approve: async function () {
    var U = '00000000-0000-0000-0000-0000000000aa', mk = function (amt, v) { return Object.assign({}, REC, { _k: 'adv', _v: v, id: 'ADV-0001', person: U, by: U, status: W, amount: amt }); }, req = { _k: 'asset', _v: 7, id: 'AST-0001', name: 'لابتوب', cat: 'أجهزة', person: U, by: U, status: 'مسلمة', date: '2026-12-01' };
    var go = function (gone, fn) {
      var R = mk(1200, 1), C = [];
      return run({ tech: true, sup: true, url: '?app=1', raw: true, set: gone === 'old' ? X.files(OLD) : X.files(process.env.NEW), srv: function (f, a) {
        if (f === 'v36_load') return [{ records: [R, req], access: [], settings: {} }, 5]; if (f === 'v36_people') return [{ users: [{ id: U, n: 'موظف تجربة', on: true, deps: [], projs: [] }], workers: [] }, 5];
        if (f === 'adv_step' && !gone) { C.push([f, a]); if (a.p_ver !== R._v) return [{ message: MOVED }, 5, 400]; R = Object.assign({}, R, { status: { ok1: 'موافقة أولى', ok2: 'معتمد', paid: 'تم الصرف' }[a.p_step], _v: R._v + 1 }); return [R, 5]; }
        if (f === 'adv_step') return [{ message: 'Could not find the function' }, 5, 404];
        if (f === 'v36_step') { C.push([f, a]); if (a.p_kind === 'adv') R = Object.assign({}, R, { status: 'موافقة أولى', _v: R._v + 1 }); return [R, 5]; }
      } }, async function (L) {
        await L.until('window.V&&V.ready&&V.T&&V.T.adv&&' + FREE, 20000);
        await fn(L, C, { edit: function () { R = mk(9000000, 2); }, press: async function (l) { await L.ev('$("toast").textContent="";Array.from(document.querySelectorAll(".vacts button")).filter(function(b){return b.innerText.trim()===' + JSON.stringify(l) + '})[0].click();0'); await L.until('$("v_note")'); await L.ev('vAskOk(0);0'); await L.until('$("toast").textContent&&' + FREE); await wait(200); }, page: async function (p) { await L.ev('vgo(' + JSON.stringify(p) + ');0'); await L.until('document.querySelector(".vacts button")'); }, now: function () { return R; } });
      });
    };
    await Promise.all([go(false, async function (L, C, H) {
      await H.page('adv/ADV-0001'); H.edit(); await L.ev('vLoad(1).then(function(){return 0})'); ok('الصفحة لسه عارضة 1,200 والبيانات الجديدة في الخلفية', /1,200/.test(await L.ev('$("app").innerText')) && await L.ev('vGet("adv","ADV-0001").amount') === 9000000);
      await H.press('موافقة'); eq('2: الموافقة اتبعتت بالنسخة المرسومة، والسيرفر رفض', [C.length, C[0][1], H.now().status, await L.ev('$("toast").textContent')], [1, { p_id: 'ADV-0001', p_step: 'ok1', p_ver: 1, p_note: '' }, W, MOVED]);
      await L.until('/9,000,000/.test($("app").innerText)'); await shot(L, '9-approve-changed'); ok('2: المبلغ الجديد ظهر قدّامه لوحده', true);
      await H.press('موافقة'); await H.press('اعتماد نهائي'); await H.press('تسجيل الصرف'); eq('2: بعد ما شافه: التلات خطوات، وكل واحدة بنسختها', [C.slice(1).map(function (x) { return [x[0], x[1].p_step, x[1].p_ver]; }), H.now().status], [[['adv_step', 'ok1', 2], ['adv_step', 'ok2', 3], ['adv_step', 'paid', 4]], 'تم الصرف']);
      C.length = 0; await H.page('asset/AST-0001'); eq('العهدة: نفس الزرار القديم', await L.ev('document.querySelector(".vacts button").getAttribute("onclick")'), "vStep('asset','AST-0001','back')"); await H.press('استرداد العهدة'); eq('العهدة: نفس النداء القديم', C, [['v36_step', { p_kind: 'asset', p_id: 'AST-0001', p_step: 'back', p_note: '' }]]);
    }), go(true, async function (L, C, H) { await H.page('adv/ADV-0001'); await H.press('موافقة'); eq('2: القاعدة من غير phase32c: الاعتماد بيرجع لـ v36_step', [C.map(function (x) { return [x[0], x[1]]; }), H.now().status], [[['v36_step', { p_kind: 'adv', p_id: 'ADV-0001', p_step: 'ok1', p_note: '' }]], 'موافقة أولى']);
    }), go('old', async function (L, C, H) { await H.page('adv/ADV-0001'); H.edit(); await H.press('موافقة'); eq('قبل التعديل: ' + OLD + ' وافق على 9,000,000 وهو شايف 1,200', [C[0][0], H.now().status, H.now().amount], ['v36_step', 'موافقة أولى', 9000000]); })]);
  },
  /** أول خصم الشهر اللي فات: مدير الموارد البشرية والمالك من التطبيق الكامل بس، وشهر واحد. الموظف من الشهر ده (وفي مسار الحضور: request). day = يوم السيرفر هو يوم الجهاز، علشان الشهرين ما يختلفوش. */
  back: async function () {
    var U = X.PROFILE.id, one = function (o, want, saved) { var C = []; return run(Object.assign({ tech: true, url: '?app=1', raw: true, day: new Date().toLocaleDateString('en-CA'), srv: function (f, a) {
      if (f === 'my_profile' && o.hr) return [Object.assign({}, X.PROFILE, { departments: [{ id: 'hr', role: 'admin' }], tech: { open: true, photos: 0, all: false }, labor_lead: [], safety_lead: [], pending_count: 0 }), 5];
      if (f === 'v36_people') return [{ users: [{ id: U, n: 'موظف تجربة', on: true, deps: [], projs: [] }], workers: [] }, 5]; if (f === 'v36_save') { C.push(a.p_rec.start); return [Object.assign({ id: 'ADV-0001', status: W, _v: 1 }, a.p_rec), 5]; }
    } }, o), async function (L) {
      await L.until('window.V&&V.ready&&V.T&&V.T.adv&&' + FREE, 20000);
      eq(o.who + ': اللي فات، وقبله، والشهر ده، وبعد سنة، وبعد 13 شهر', await L.ev('[-1,-2,0,12,13].map(function(n){return !V.T.adv.check({amount:1000,months:3,start:vMonthAdd(vMonth(),n)})})'), want);
      eq(o.who + ': يناير بيرجع لديسمبر', await L.ev('(function(){var a=A.me;A.me={now:{date:"2027-01-05"}};var r=["2026-12","2026-11"].map(function(s){return !V.T.adv.check({amount:1000,months:3,start:s})});A.me=a;return r})()'), [want[0], false]);
      await L.ev('vForm("adv","",{person:PROF.id});Object.assign(V.fm.r,{amount:1000,months:3,start:vMonthAdd(vMonth(),-1),reason:"س"});vSubmit();0'); if (saved) await L.until('!$("vm")||$("vm").classList.contains("hide")'); else await L.until('$("v_err").innerText'); eq(o.who + ': الفورم نفسها', C.length, saved);
    }); };
    await one({ who: 'المالك', sup: true }, [true, false, true, true, false], 1); await one({ who: 'مدير الموارد البشرية', hr: true }, [true, false, true, true, false], 1); await one({ who: 'موظف في التطبيق الكامل' }, [false, false, true, true, false], 0);
  },
  /** 8: ملف السلف ما نزلش: رسالة صغيرة والحضور مكانه، والدوسة التانية بتشتغل. */
  down: async function () {
    await run({ D: DEMO.slice(), raw: true }, async function (L) {
      L.hook = function (n, q, r) { if (n === 'attend-adv.js') { q.socket.destroy(); return true; } }; await L.go('?x=1'); await L.until('window.openAttend'); await L.ev('window.openAttend();0'); await L.until(ATT); var h = await L.ev('$("attBody").innerHTML');
      await L.ev('$("toast").textContent="";' + TAB + '.click();0'); await L.until('$("noFiles")||$("toast").textContent&&' + FREE); eq('8: الحضور فضل زي ما هو', await L.ev('[!!$("noFiles"),S.view,!!$("attBody")&&$("attBody").innerHTML===' + JSON.stringify(h) + ',/السلف ما نزلتش/.test($("toast").textContent)]'), [false, 'att', true, true]); await shot(L, '10-file-missing');
      L.hook = null; await open(L); eq('8: الدوسة التانية فتحت', await L.ev('ADV.list.length'), 4);
    });
  },
  states: async function () {
    await Promise.all([run({ D: DEMO.concat(rec('ADV-0001', { mine: false })) }, async function (L) {
      await open(L); var t = await txt(L), row = function (id) { return L.ev('document.querySelector("[data-adv=\\"' + id + '\\"]").innerText'); };
      ok('مستني: تعديل وإلغاء', /مستني موافقة[\s\S]*تعديل[\s\S]*إلغاء الطلب/.test(await row('ADV-0005'))); ok('موافقة أولى', /مستني الاعتماد النهائي: مدير الموارد البشرية/.test(await row('ADV-0004')) && !/تعديل/.test(await row('ADV-0004'))); ok('رفض وسببه', /اترفضت[\s\S]*السبب: فيه سلفة لسه ما خلصتش/.test(await row('ADV-0003')));
      ok('اتصرفت: المتبقي والأقساط الباقية واللي اتخصم', /اتصرفت[\s\S]*28\/10\/2026[\s\S]*المتبقي: 666\.67[\s\S]*أقساط باقية: 2[\s\S]*11\/2026 \(333\.33/.test(await row('ADV-0002'))); eq('الأقساط الباقية مع فرق القروش', await L.ev('[[1000,3,0],[1000,3,333.33],[1000,3,999.99],[1000,3,1000],[200,3,66.67],[6000,6,1000],[1000,24,41.67]].map(function(x){return vAdvRest({amount:x[0],months:x[1],posted:x[2]?[{v:x[2]}]:[]})})'), [3, 2, 1, 0, 2, 5, 23]); ok('إجمالي المتبقي', /المتبقي عليك: 666\.67/.test(t)); ok('سلفة سجّلها المدير باسمه: من غير تعديل', !/تعديل/.test(await row('ADV-0001')));
      eq('مفيش سحب بالعرض', await L.ev('document.documentElement.scrollWidth<=innerWidth'), true); await shot(L, '1-list'); await L.ev('window.scrollTo(0,9999);0'); await shot(L, '1b-list-end');
      await L.ev('$("ltTabs").children[0].click();0'); await L.until(ATT); await L.ev('scrollTo(0,0);0'); await shot(L, '0-attendance-tab');
    }), run({ D: DEMO.slice(), en: true }, async function (L) { await open(L); var t = await L.ev('$("app").innerText'); ok('إنجليزي', /Advances[\s\S]*You still owe[\s\S]*EGP[\s\S]*Waiting for: HR manager/.test(t)); await L.ev('advOpen();0'); ok('فورم إنجليزي', !/[؀-ۿ]/.test(await txt(L))); await shot(L, '8-english'); })]);
  },
  /** إشعار الرد: اللي مالوش «الإدارة الفنية» بيفتح السلف هنا. واللي عنده بيفتح التبويب برضه من الحضور. */
  link: async function () {
    await Promise.all([run({ D: DEMO.slice(), url: '?go=x%3Aadv%2FADV-0003', raw: true }, async function (L) { await L.until('window.ADV&&' + LIST); eq('من إشعار', [await L.ev('S.view'), L.alerts], ['adv', []]); }),
      run({ D: DEMO.slice(), url: '?lt=adv', raw: true }, async function (L) { await L.until('window.ADV&&' + LIST); ok('راجع من التطبيق الكامل', true); }),
      run({ D: DEMO.slice(), tech: true, raw: true }, async function (L) { await L.until('document.querySelector(".pick2 button")'); await L.ev('openAttend();0'); await L.until(ATT); await open(L); eq('صاحب «الإدارة الفنية» عنده نفس التبويب', (await L.ev('ADV.list')).length, 4); })]);
  },
  /** وضع التجربة ?mock=1: الملف ما بيكسرش التطبيق الكامل، والطلب بيتسجّل في الذاكرة ويفضل بعد التحديث. */
  mock: async function () {
    await Promise.all([run({ url: '?mock=1&app=1', mock: true, raw: true }, async function (L) { await L.until('window.V&&V.T&&V.T.adv', 20000); ok('التطبيق الكامل', await L.ev('typeof advCheck==="function"')); }),
      run({ url: '?mock=1', mock: true, raw: true }, async function (L) { await L.until('window.openAttend'); await L.ev('openAttend();0'); await L.until('window.A&&A.me&&' + TAB + '&&' + FREE); await open(L); await L.ev('advOpen();0'); await fill(L, { amount: '900', months: '3', reason: 'تجربة' }); await L.ev('advSend();0'); await L.until('ADV.list.length===1&&' + LIST); await L.ev('ADV.list=null;advLoad();0'); await L.until('ADV.list'); eq('بعد التحديث', await L.ev('ADV.list.length'), 1); })]);
  },
  /** التطبيق الكامل: نفس الخانات والحسابات والفورم بالظبط قبل النقل وبعده. */
  same: async function () {
    var look = async function (set) { var r; await run({ set: set, tech: true, url: '?app=1', raw: true }, async function (L) {
      await L.until('window.V&&V.ready&&V.T&&V.T.adv&&' + FREE, 20000);
      r = await L.ev('(function(){var a={id:"ADV-1",person:PROF.id,by:PROF.id,amount:1000,months:3,start:"2026-11",date:"2026-12-01",reason:"س",status:"تم الصرف",posted:[{m:"2026-11",v:333.33}]},w=Object.assign({},a,{id:"ADV-2",status:"قيد المراجعة",posted:[]});V.ppl={users:[{id:PROF.id,n:"س",on:true,deps:[],projs:[]}],workers:[]};vDb().adv=[a,w];V.c=null;var t=V.T.adv,o={f:t.fields.map(function(f){return JSON.stringify(f)}),h:t.help,c:[25,1.5,3].map(function(m){return t.check({amount:1000,start:vMonth(),months:m})}),i:vAdvInst(a),l:vAdvLeft(a),d:[vAdvDue(a,"2026-11"),vAdvDue(a,"2026-12")],w:t.wait(w),x:t.extra(a),n:["١٢٫٥","1,000","x",""].map(String).map(vNum).map(String),m:vMoney(1234.567),pay:vEmpPay(vPerson(PROF.id),false,true)};vForm("adv","",{person:PROF.id});o.form=document.querySelector(".vm-c").innerHTML;return o})()'); }); return r; };
    var r = await Promise.all([look(X.files(OLD)), look(X.files(process.env.NEW))]); assert.ok(r[0].form.length > 500 && r[0].i === 333.33 && r[0].l === 666.67); eq('التطبيق الكامل زي ' + OLD + ' بالحرف', r[1], r[0]);
  }
};
(async function () {
  var one = process.argv[2]; if (one) { await T[one](); return console.log('✔ ' + one + ': ' + n); }
  var bad = 0, left = Object.keys(T); // 3 أجزاء في المرة، علشان الجهاز ما يتحمّلش ويفشّل الاختبار
  var next = function () { var k = left.shift(); return k && one1(k).then(next); }, one1 = function (k) { return new Promise(function (r) { cp.execFile(process.execPath, [__filename, k], { maxBuffer: 1e8 }, function (e, o, er) { console.log(o.trim() + (e ? '✘ ' + k + '\n' + (er || e.message).slice(0, 1500) : '')); if (e) bad++; r(); }); }); };
  await Promise.all([next(), next(), next()]);
  console.log(bad ? '✘ ' + bad + ' أجزاء فشلت' : 'OK'); process.exitCode = bad ? 1 : 0;
})().catch(function (e) { console.error(e); process.exitCode = 1; });
