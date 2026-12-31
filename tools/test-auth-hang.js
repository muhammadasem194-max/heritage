/**
 * node tools/test-auth-hang.js [commit]
 * تجديد الدخول اللي بيعلّق، والبصمة اللي ردها ضاع. من غير متصفح ولا نت: sb.js و attend-me.js الحقيقيين، وسيرفر دخول وهمي بقواعد Supabase،
 * وسيرفر حضور من attend-core.js نفسه. الوقت وهمي (ثانية ورا ثانية)، فالمهلات الحقيقية بتتجرب بأرقامها.
 * مع commit (زي 3ab55bc): نفس الاختبارات على الملفات القديمة، وبيقول مين نجح ومين فشل.
 */
var vm = require('vm'), fs = require('fs'), path = require('path'), cp = require('child_process'), assert = require('assert');
var root = path.join(__dirname, '..'), REV = process.argv[2] || '';
function src(f) { return REV ? cp.execFileSync('git', ['show', REV + ':' + f], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }) : fs.readFileSync(path.join(root, f), 'utf8'); }
var FILES = ['attend-core.js', 'sb.js', 'attend-me.js'].map(function (f) { return new vm.Script(src(f), { filename: f }); });
var MAIL = 'test@example.invalid', T0 = Date.parse('2026-12-28T06:00:00Z'); // 8 الصبح في القاهرة

/** عالم: ساعة، وتخزين مشترك بين النوافذ، وسيرفرين. */
function world() {
  var W = { now: T0, q: [], id: 0, store: {}, net: function () { return {}; }, auth: [], att: [], rot: 0, log: [], clockSkew: 0 };
  W.at = function (ms, f) { var t = { id: ++W.id, t: W.now + (+ms || 0), f: f }; W.q.push(t); return t.id; };
  W.off = function (id) { W.q = W.q.filter(function (x) { return x.id !== id; }); };
  /** بيمشّي الوقت لحد ms، وبيدّي الوعود فرصة تخلص بعد كل خطوة. */
  W.run = async function (ms, stop) {
    var end = W.now + ms, rest = async function () { for (var i = 0; i < 4; i++) await new Promise(function (r) { setImmediate(r); }); };
    await rest();
    while (!(stop && stop())) {
      var n = W.q.filter(function (x) { return x.t <= end; }).sort(function (a, b) { return a.t - b.t || a.id - b.id; })[0];
      if (!n) { W.now = end; break; }
      W.off(n.id); W.now = Math.max(W.now, n.t); n.f(); await rest();
    }
  };
  // ---------- سيرفر الدخول: قواعد Supabase ----------
  // الرمز الشغّال بيتبدّل. أبو الرمز الشغّال (الرد ضاع): بيرجّع نفس الشغّال. أقدم من كده: رفض، والجلسة بتتقفل
  W.chain = ['r0']; W.dead = false;
  W.refresh = function (tok) {
    var i = W.chain.indexOf(tok), last = W.chain.length - 1;
    if (W.dead || i < 0) return [400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' }];
    if (i === last) { W.chain.push('r' + (last + 1)); W.rot++; last++; }
    else if (i !== last - 1) { W.dead = true; return [400, { code: 400, error_code: 'refresh_token_already_used', msg: 'Invalid Refresh Token: Already Used' }]; }
    return [200, { access_token: 'a' + last, refresh_token: 'r' + last, expires_in: 3600, user: { email: MAIL } }];
  };
  // ---------- سيرفر الحضور: attend-core.js ----------
  W.recs = [];
  W.serve = function (C, b) {
    var d = new Date(W.now + 2 * 3600000).toISOString(), now = { date: d.slice(0, 10), time: d.slice(11, 16), mins: C.attMins(d.slice(11, 16)), iso: new Date(W.now).toISOString() };
    var pick = function (a, z) { return JSON.parse(JSON.stringify(W.recs.filter(function (r) { return r.date >= a && r.date <= z; }))); };
    var st = { owner: 'o@example.invalid', settings: function () { return {}; }, sites: function () { return [{ id: 's1', name: 'موقع التجربة', lat: 30, lng: 31, radius: 200, active: true }]; },
      employees: function () { return [{ email: MAIL, name: 'موظف تجربة', role: 'employee', sites: 'all', active: true, since: '2026-01-01', annual: 21, noFace: 1 }]; },
      recs: pick, today: function (e, x) { return pick(x, x); }, append: function (r) { W.recs.push(r); }, saveSelfie: function () { return 'pic'; }, dropSelfie: function () { },
      leaves: function () { return []; }, approvers: function () { return { dept: [], pm: [], hr: [], super: [] }; }, notify: function () { } };
    try { return { ok: true, data: C.attHandle(st, MAIL, b.action, b, now, { depts: [], deptAdmin: [], projects: [] }) }; } catch (e) { return { ok: false, error: e.message, code: '' }; }
  };
  /** نافذة: نفس الملفات، ونفس التخزين والسيرفرات. */
  W.win = function (onLine) {
    var D = class extends Date { constructor() { if (arguments.length) super(...arguments); else super(W.now + W.clockSkew); } static now() { return W.now + W.clockSkew; } };
    var C = { console: console, Date: D, URLSearchParams: URLSearchParams, Uint8Array: Uint8Array, AbortController: AbortController, history: { replaceState: function () { } }, location: { search: '', hash: '', origin: 'https://x', pathname: '/' },
      setTimeout: function (f, ms) { return W.at(ms, f); }, clearTimeout: W.off, performance: { now: function () { return W.now - T0; } },
      crypto: { getRandomValues: function (a) { return a.fill(1); } }, navigator: { onLine: onLine !== false, userAgent: 'test' },
      localStorage: { getItem: function (k) { return k in W.store ? W.store[k] : null; }, setItem: function (k, v) { W.store[k] = String(v); }, removeItem: function (k) { delete W.store[k]; } },
      document: { addEventListener: function () { }, hidden: false, createElement: function () { return { style: {}, setAttribute: function () { }, remove: function () { } }; } },
      HERITAGE_CONFIG: { supabaseUrl: 'https://sb.invalid', supabaseKey: 'k', attendanceUrl: 'https://att.invalid/exec' },
      MOCK: false, PROF: { status: 'active' }, S: { view: 'home' }, ATT_LITE: 1, Auth: { token: function () { return null; } },
      $: function (k) { return k === 'app' ? { appendChild: function () { } } : null; }, alerts: [], toasts: [], busyT: '', shut: 0,
      compressImage: function () { return Promise.resolve({ data: 'x'.repeat(50) }); }, isSuper: function () { return false; }, adminDepts: function () { return []; }, esc: String };
    C.window = C; C.addEventListener = function () { };
    C.alert = function (m) { C.alerts.push(m); }; C.toast = function (m) { C.toasts.push(m); }; C.busy = function (t) { C.busyT = t; }; C.done = function () { C.busyT = ''; };
    C.fail = function (e) { C.done(); if (/^AUTH:/.test(e.message)) { C.shut++; C.SB.signOut(); } else C.alert('حصلت مشكلة:\n' + e.message); };
    C.fetch = function (url, o) {
      var isAuth = /grant_type=refresh/.test(url), isAtt = /att\.invalid/.test(url), b = o.body ? JSON.parse(o.body) : {}, kind = isAuth ? 'refresh' : isAtt ? b.action : url.split('/').pop();
      W.log.push(kind); var nth = W.log.filter(function (x) { return x === kind; }).length;
      // net: {in: وقت الوصول، out: وقت الرد، lost: 'req' ما وصلش | 'res' الرد ضاع، cut: النت بيرفض على طول، raw: [status, body]}
      var n = Object.assign({ in: 50, out: 50 }, W.net(kind, nth, C) || {});
      return new Promise(function (ok, no) {
        if (o.signal) o.signal.addEventListener('abort', function () { n.gone = true; no(new Error('aborted')); });
        if (n.cut) return W.at(20, function () { no(new TypeError('Failed to fetch')); });
        if (n.lost === 'req') return;
        W.at(n.in, function () {
          if (n.gone) return;
          var r = n.raw || (isAuth ? W.refresh(b.refresh_token) : isAtt ? [200, W.serve(C, b)] : [200, { ok: 1 }]);
          if (n.lost === 'res') return;
          W.at(n.out, function () { if (n.drop) return no(new TypeError('Failed to fetch')); ok({ ok: r[0] < 400, status: r[0], text: function () { return n.body ? new Promise(function () { }) : Promise.resolve(typeof r[1] === 'string' ? r[1] : JSON.stringify(r[1])); } }); });
        });
      });
    };
    vm.createContext(C); FILES.forEach(function (f) { f.runInContext(C); });
    C.attGetPos = function () { return Promise.resolve({ lat: 30.0001, lng: 31.0001, acc: 12, at: C.Date.now(), t: C.attTick(), age: 0 }); };
    C.attRR = C.renderAtt = function () { };
    return C;
  };
  W.sign = function (left) { W.store.hc_sb = JSON.stringify({ access: 'a0', refresh: 'r0', exp: W.now + (left === undefined ? 1000 : left), email: MAIL }); };
  W.ses = function () { return JSON.parse(W.store.hc_sb || 'null'); };
  return W;
}
function watch(p) { var o = { st: '' }; p.then(function (v) { o.st = 'ok'; o.v = v; }, function (e) { o.st = 'err'; o.e = e.message; }); return o; }
function punch(C, type) { C.A.me = { settings: {}, sites: [{ id: 's1', name: 'موقع التجربة', lat: 30, lng: 31, radius: 200 }], today: [] }; C.S.view = 'att'; C.attPunch(type, { files: [{}], value: '' }); }
var LIMIT = 45000, L = [], R = {}; function t(n, f) { L.push([n, f]); }
var count = function (W, k) { return W.log.filter(function (x) { return x === k; }).length; };
var saidNo = function (C) { return C.alerts.some(function (m) { return /ما اتسجّلش/.test(m); }); };

// ================= تجديد الدخول =================
t('الطريق السليم: طلب تجديد واحد مهما كان عدد المستنيين، ومن غيره لو الدخول لسه صالح', async function () {
  var W = world(), C = W.win(); W.sign(); var a = [1, 2, 3].map(function () { return watch(C.SB.rpc('my_profile')); }).concat(watch(C.ATT.call('me')));
  await W.run(1000); a.forEach(function (x) { assert.strictEqual(x.st, 'ok', x.e); });
  assert.deepStrictEqual(W.log.slice().sort(), ['me', 'my_profile', 'my_profile', 'my_profile', 'refresh']);
  await C.SB.fresh(); assert.strictEqual(count(W, 'refresh'), 1); assert.strictEqual(W.ses().refresh, 'r1');
  await W.run(200000); assert.strictEqual(W.log.length, 5, 'مفيش طلبات بعد كده');
});
['req', 'res'].forEach(function (how) {
  t('تعليق من غير رد (' + (how === 'req' ? 'الطلب ما وصلش' : 'التجديد نجح والرد ضاع') + '): المحاولة التانية بتكمّل، والموظف داخل', async function () {
    var W = world(), C = W.win(); W.sign(); W.net = function (k, n) { return k === 'refresh' && n === 1 ? { lost: how } : {}; };
    var a = watch(C.SB.rpc('my_profile')), b = watch(C.ATT.call('me')); await W.run(LIMIT);
    assert.strictEqual(a.st, 'ok', 'طلب عادي: ' + (a.e || 'لسه مستني')); assert.strictEqual(b.st, 'ok', 'طلب حضور: ' + b.e);
    assert.strictEqual(count(W, 'refresh'), 2); assert.strictEqual(W.rot, 1); assert.strictEqual(W.ses().refresh, 'r1'); assert.ok(!W.dead);
  });
});
t('تعليق جسم الرد بعد الهيدر: نفس المهلة', async function () {
  var W = world(), C = W.win(); W.sign(); W.net = function (k, n) { return k === 'refresh' && n === 1 ? { body: 1 } : {}; };
  var a = watch(C.SB.rpc('x')); await W.run(LIMIT); assert.strictEqual(a.st, 'ok', a.e || 'لسه مستني');
});
t('تعليق على طول: رسالة واضحة، الموظف داخل، والطلب اللي بعده بيشتغل لما النت يرجع', async function () {
  var W = world(), C = W.win(), dead = true; W.sign(); W.net = function (k) { return k === 'refresh' && dead ? { lost: 'req' } : {}; };
  var a = watch(C.SB.rpc('x')); await W.run(LIMIT);
  assert.strictEqual(a.st, 'err', 'لسه مستني'); assert.ok(!/^AUTH/.test(a.e) && /لسه داخل/.test(a.e), a.e); assert.ok(W.ses(), 'لسه داخل');
  assert.ok(/مش بيرد/.test(a.e), 'رفع الصور لازم يعتبرها مشكلة نت (UP_NET) ويفضل يعيد'); assert.strictEqual(count(W, 'refresh'), 2, 'محاولتين بس');
  dead = false; var b = watch(C.SB.rpc('x')); await W.run(2000); assert.strictEqual(b.st, 'ok', b.e);
});
t('رد متأخر بعد المهلة: بيتحفظ، ومن غير طلب تجديد جديد', async function () {
  var W = world(), C = W.win(); W.sign(); W.net = function (k, n) { return k !== 'refresh' ? {} : n === 1 ? { out: 40000 } : { lost: 'req' }; };
  var a = watch(C.SB.rpc('x')); await W.run(36000); assert.strictEqual(a.st, 'err', 'لسه مستني'); await W.run(10000);
  assert.strictEqual(W.ses().refresh, 'r1'); var b = watch(C.SB.rpc('x')); await W.run(1000); assert.strictEqual(b.st, 'ok'); assert.strictEqual(count(W, 'refresh'), 2);
});
t('رد قديم بعد دخول جديد أو بعد الخروج: ما بيغيّرش حاجة', async function () {
  for (var out of [false, true]) {
    var W = world(), C = W.win(); W.sign(); W.net = function (k) { return k === 'refresh' ? { out: 40000 } : {}; };
    var a = watch(C.SB.rpc('x')); await W.run(35000); assert.notStrictEqual(a.st, '', 'لسه مستني');
    if (out) C.SB.signOut(); else W.store.hc_sb = JSON.stringify({ access: 'zz', refresh: 'other', exp: W.now + 3600000, email: 'b@example.invalid' });
    await W.run(30000); assert.strictEqual(out ? W.ses() : W.ses().refresh, out ? null : 'other');
  }
});
t('رفض حقيقي: خروج، ومن غير إعادة', async function () {
  for (var code of ['refresh_token_not_found', 'refresh_token_already_used', 'session_expired', 'user_banned']) {
    var W = world(), C = W.win(); W.sign(); W.net = function (k) { return k === 'refresh' ? { raw: [400, { code: 400, error_code: code, msg: 'x' }] } : {}; };
    var a = watch(C.SB.rpc('x')); await W.run(LIMIT); assert.ok(/^AUTH:/.test(a.e), code + a.e); assert.strictEqual(W.ses(), null); assert.strictEqual(count(W, 'refresh'), 1);
  }
  W = world(); C = W.win(); W.sign(); W.net = function (k) { return k === 'refresh' ? { raw: [400, { error: 'invalid_grant', error_description: 'x' }] } : {}; };
  a = watch(C.SB.rpc('x')); await W.run(LIMIT); assert.ok(/^AUTH:/.test(a.e)); assert.strictEqual(W.ses(), null);
});
t('مش رفض (401 من البوابة، 409، 429، 500، 503، صفحة 400 غريبة): الموظف بيفضل داخل', async function () {
  for (var r of [[401, { message: 'Invalid API key' }], [403, '<html>'], [409, { msg: 'conflict' }], [429, { error_code: 'over_request_rate_limit' }], [500, ''], [503, '<html>'], [400, '<html>']]) {
    var W = world(), C = W.win(); W.sign(); W.net = function (k) { return k === 'refresh' ? { raw: r } : {}; };
    var a = watch(C.SB.rpc('x')); await W.run(LIMIT); assert.strictEqual(a.st, 'err'); assert.ok(!/^AUTH/.test(a.e), r[0] + ': ' + a.e); assert.ok(W.ses(), 'خرج مع ' + r[0]);
    assert.ok(count(W, 'refresh') <= 2);
  }
});
t('نت مقطوع: رسالة بسرعة، والموظف داخل. وقطع لحظي: بيكمّل لوحده', async function () {
  var W = world(), C = W.win(false); W.sign(); W.net = function () { return { cut: 1 }; };
  var a = watch(C.SB.rpc('x')); await W.run(1500); assert.strictEqual(a.st, 'err'); assert.ok(/مفيش اتصال/.test(a.e)); assert.ok(W.ses()); assert.strictEqual(count(W, 'refresh'), 1);
  W = world(); C = W.win(); W.sign(); W.net = function (k, n) { return k === 'refresh' && n === 1 ? { drop: 1 } : {}; };
  a = watch(C.SB.rpc('x')); await W.run(5000); assert.strictEqual(a.st, 'ok', a.e); assert.strictEqual(W.rot, 1);
});
t('نافذتين: واحدة معلّقة والتانية جددت، والمعلّقة بتاخد الجديد. ومع بعض في نفس اللحظة: مفيش خروج', async function () {
  var W = world(), A = W.win(), B = W.win(); W.sign(); W.net = function (k, n, C) { return k === 'refresh' && C === A ? { lost: 'req' } : {}; };
  var a = watch(A.SB.rpc('x')); await W.run(3000); var b = watch(B.SB.rpc('x')); await W.run(LIMIT);
  assert.strictEqual(b.st, 'ok'); assert.strictEqual(a.st, 'ok', a.e || 'لسه مستني'); assert.strictEqual(W.ses().refresh, 'r1'); assert.strictEqual(count(W, 'refresh'), 2, 'المعلّقة ما بعتتش تاني');
  W = world(); A = W.win(); B = W.win(); W.sign(); W.net = function (k, n) { return k === 'refresh' && n === 1 ? { out: 5000 } : {}; };
  a = watch(A.SB.rpc('x')); b = watch(B.SB.rpc('x')); await W.run(LIMIT); assert.strictEqual(a.st + b.st, 'okok'); assert.ok(!W.dead); assert.strictEqual(W.ses().refresh, W.chain[W.chain.length - 1]);
});

// ================= البصمة =================
t('بصمة سليمة: طلب بصمة واحد، وطلب me واحد بعدها، من غير أي سؤال زيادة', async function () {
  for (var type of ['in', 'out']) {
    var W = world(), C = W.win(); W.sign(4e6); if (type === 'out') W.recs.push({ date: '2026-12-28', time: '07:00', mins: 420, email: MAIL, type: 'in', siteId: 's1', siteName: 'x' });
    punch(C, type); await W.run(100000); assert.deepStrictEqual(W.log, ['punch', 'me']); assert.ok(/✔ اتسجّل/.test(C.toasts[0])); assert.deepStrictEqual(C.alerts, []); assert.strictEqual(W.recs.pop().time, '08:00');
  }
});
t('بصمة والتجديد معلّق: ما اتبعتتش، فبيقول ما اتسجّلش، والموظف داخل ومش واقف', async function () {
  var W = world(), C = W.win(); W.sign(); W.net = function (k) { return k === 'refresh' ? { lost: 'req' } : {}; };
  punch(C, 'in'); await W.run(LIMIT); assert.ok(saidNo(C), 'لسه مستني'); assert.strictEqual(W.recs.length, 0); assert.strictEqual(C.busyT, ''); assert.ok(W.ses() && !C.ATT_SENDING);
});
[['in', { lost: 'res' }, 'علّق'], ['out', { lost: 'res' }, 'علّق'], ['in', { drop: 1 }, 'النت قطع'], ['out', { drop: 1 }, 'النت قطع']].forEach(function (c) {
  t('بصمة ' + (c[0] === 'in' ? 'حضور' : 'انصراف') + ' اتسجّلت والرد ضاع (' + c[2] + '): بيتأكد من السيرفر ويقول اتسجّلت بوقتها', async function () {
    var W = world(), C = W.win(); W.sign(4e6); if (c[0] === 'out') W.recs.push({ date: '2026-12-28', time: '07:00', mins: 420, email: MAIL, type: 'in', siteId: 's1', siteName: 'x' });
    W.clockSkew = 3 * 3600000; // ساعة الموبايل غلط: ما بتأثرش
    var had = W.recs.length; W.net = function (k) { return k === 'punch' ? c[1] : {}; };
    punch(C, c[0]); await W.run(100000);
    assert.ok(!saidNo(C), C.alerts.join()); assert.ok(/✔ اتسجّل/.test(C.toasts[0] || ''), 'لسه مستني'); assert.ok(C.toasts[0].indexOf('08:00') > 0, C.toasts[0]);
    assert.strictEqual(W.recs.length, had + 1); assert.strictEqual(count(W, 'punch'), 1, 'ما اتبعتتش تاني لوحدها');
  });
});
t('الرد صفحة غريبة بعد التسجيل: نفس التأكد', async function () {
  var W = world(), C = W.win(); W.sign(4e6); W.net = function (k) { if (k !== 'punch') return {}; W.serve(C, { action: 'punch', type: 'in', selfie: 'x', pos: { lat: 30, lng: 31, acc: 10 } }); return { raw: [200, '<html>error'] }; };
  punch(C, 'in'); await W.run(100000); assert.ok(!saidNo(C), C.alerts.join()); assert.ok(/✔ اتسجّل/.test(C.toasts[0] || ''));
});
t('السيرفر بطيء (55 ثانية): الرد الأصلي بيتاخد، ومفيش رسالة غلط', async function () {
  var W = world(), C = W.win(); W.sign(4e6); W.net = function (k) { return k === 'punch' ? { in: 55000 } : {}; };
  punch(C, 'in'); await W.run(120000); assert.deepStrictEqual(C.alerts, []); assert.ok(/✔ اتسجّل/.test(C.toasts[0])); assert.strictEqual(W.recs.length, 1);
});
t('البصمة ما وصلتش: «لسه ما اتأكدتش» مش «ما اتسجّلش»، والإعادة بتسجّل مرة واحدة بوقت وصولها', async function () {
  var W = world(), C = W.win(); W.sign(4e6); W.net = function (k, n) { return k === 'punch' && n === 1 ? { lost: 'req' } : {}; };
  punch(C, 'in'); await W.run(130000); assert.strictEqual(C.alerts.length, 1, 'لسه مستني'); assert.ok(/ما اتأكدتش/.test(C.alerts[0]) && !saidNo(C), C.alerts[0]); assert.strictEqual(C.busyT, '');
  punch(C, 'in'); await W.run(5000); assert.strictEqual(W.recs.length, 1); assert.strictEqual(W.recs[0].time, '08:02'); assert.ok(/08:02/.test(C.toasts[0]));
});
['in', 'out'].forEach(function (type) {
  t('النت مات بعد ما البصمة وصلت، وبصم تاني (' + type + '): بصمة واحدة، وبيقول اتسجّلت بالوقت الأول', async function () {
    var W = world(), C = W.win(), dead = true; W.sign(4e6); if (type === 'out') W.recs.push({ date: '2026-12-28', time: '07:00', mins: 420, email: MAIL, type: 'in', siteId: 's1', siteName: 'x' });
    var had = W.recs.length; W.net = function (k) { return dead ? { lost: k === 'punch' ? 'res' : 'req' } : {}; };
    punch(C, type); await W.run(130000); assert.strictEqual(C.alerts.length, 1, 'لسه مستني'); assert.ok(/ممكن تكون اتسجّلت/.test(C.alerts[0]) && !saidNo(C), C.alerts[0]); assert.ok(W.ses());
    dead = false; C.alerts.length = 0; punch(C, type); await W.run(20000);
    assert.strictEqual(W.recs.length, had + 1); assert.deepStrictEqual(C.alerts, []); assert.ok(/08:00/.test(C.toasts[0] || ''), C.toasts[0]);
  });
});
t('البصمة الأولى وصلت بعد التانية: السيرفر بيسجّل واحدة بس', async function () {
  var W = world(), C = W.win(); var b = { action: 'punch', type: 'in', selfie: 'x', pos: { lat: 30, lng: 31, acc: 10 } };
  assert.ok(W.serve(C, b).ok); assert.ok(!W.serve(C, b).ok); assert.strictEqual(W.recs.length, 1);
});
t('رفض صريح من السيرفر، أو مفيش نت خالص وقت الإرسال: «ما اتسجّلش» زي ما هي، ومن غير سؤال', async function () {
  var W = world(), C = W.win(); W.sign(4e6); punch(C, 'out'); await W.run(60000); assert.ok(saidNo(C) && /مفيش تسجيل حضور مفتوح/.test(C.alerts[0])); assert.strictEqual(count(W, 'me'), 0);
  W = world(); C = W.win(false); W.sign(4e6); W.net = function () { return { cut: 1 }; }; punch(C, 'in'); await W.run(60000); assert.ok(saidNo(C)); assert.strictEqual(count(W, 'me'), 0);
});
t('بصمة قديمة من نفس النوع: ما بتتحسبش إنها دي', async function () {
  var W = world(), C = W.win(); W.sign(4e6); W.recs.push({ date: '2026-12-28', time: '07:00', mins: 420, email: MAIL, type: 'in', siteId: 's1', siteName: 'x' });
  W.net = function (k) { return k === 'punch' ? { lost: 'req' } : {}; }; punch(C, 'in'); await W.run(130000); assert.deepStrictEqual(C.toasts, []); assert.ok(/ما اتأكدتش/.test(C.alerts[0] || ''), 'لسه مستني');
});

(async function () {
  var bad = 0;
  for (var x of L) { try { await x[1](); console.log('✔ ' + x[0]); } catch (e) { bad++; console.log('✘ ' + x[0] + '\n    ' + String(e.message).split('\n')[0]); } }
  console.log((REV ? REV + ': ' : '') + (L.length - bad) + ' نجح، ' + bad + ' فشل');
  process.exit(bad ? 1 : 0);
})();
