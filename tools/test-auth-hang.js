/**
 * node tools/test-auth-hang.js [commit]
 * تجديد الدخول اللي بيعلّق، والبصمة اللي ردها ضاع. من غير متصفح ولا نت: sb.js و attend-me.js الحقيقيين، وسيرفر دخول وهمي بقواعد Supabase،
 * وسيرفر حضور من attend-core.js نفسه. الوقت وهمي (ثانية ورا ثانية)، فالمهلات الحقيقية بتتجرب بأرقامها.
 * mut: بيكسر كل حماية لوحدها، ولازم حالة واحدة على الأقل تفشل مع كل كسر.
 * مع commit (زي 3ab55bc): نفس الاختبارات على الملفات القديمة، وبيقول مين نجح ومين فشل.
 */
var vm = require('vm'), fs = require('fs'), path = require('path'), cp = require('child_process'), assert = require('assert');
process.env.TZ = 'Africa/Cairo';
var root = path.join(__dirname, '..'), MUT = process.argv[2] === 'mut', REV = MUT ? '' : process.argv[2] || '';
function src(f) { return REV ? cp.execFileSync('git', ['show', REV + ':' + f], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }) : fs.readFileSync(path.join(root, f), 'utf8'); }
var SRC = {}, FILES; ['attend-core.js', 'sb.js', 'attend-me.js'].forEach(function (f) { SRC[f] = src(f).replace(/\r\n/g, '\n'); });
function build(file, a, b) {
  FILES = Object.keys(SRC).map(function (f) {
    var s = SRC[f]; if (f === file) { assert.strictEqual(s.split(a).length, 2, 'الكسر ده مالوش مكان واحد: ' + a); s = s.split(a).join(b); }
    return new vm.Script(s, { filename: f });
  });
}
build();
var MAIL = 'test@example.invalid', OTHER = 'b@example.invalid', SITES = [{ id: 's1', name: 'موقع التجربة', lat: 30, lng: 31, radius: 200 }, { id: 's2', name: 'موقع تاني', lat: 30.1, lng: 31, radius: 200 }], T0 = Date.parse('2026-12-28T06:00:00Z'); // 8 الصبح في القاهرة

/** عالم: ساعة، وتخزين مشترك بين النوافذ، وسيرفرين. */
function world() {
  var W = { now: T0, q: [], id: 0, store: {}, net: function () { return {}; }, auth: [], att: [], rot: 0, log: [], hits: [], clockSkew: 0, slept: 0 };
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
    if (i === last) { W.chain.push('r' + (last + 1)); W.rot++; last++; W.turnAt = W.now; }
    else if (i !== last - 1 || W.strict && W.now - W.turnAt > 10000) { W.dead = true; return [400, { code: 400, error_code: 'refresh_token_already_used', msg: 'Invalid Refresh Token: Already Used' }]; }
    return [200, { access_token: 'a' + last, refresh_token: 'r' + last, expires_in: 3600, user: { email: MAIL } }];
  };
  // ---------- سيرفر الحضور: attend-core.js ----------
  W.recs = [];
  W.serve = function (C, b) {
    var WHO = b.token === 'zz' ? OTHER : MAIL;
    var d = new Date(W.now + 2 * 3600000).toISOString(), now = { date: d.slice(0, 10), time: d.slice(11, 16), mins: C.attMins(d.slice(11, 16)), iso: new Date(W.now).toISOString() };
    var pick = function (a, z) { return JSON.parse(JSON.stringify(W.recs.filter(function (r) { return r.date >= a && r.date <= z; }))); };
    var st = { owner: 'o@example.invalid', settings: function () { return {}; }, sites: function () { return SITES.map(function (s) { return Object.assign({ active: true }, s); }); },
      employees: function () { return [MAIL, OTHER].map(function (m) { return { email: m, name: 'موظف تجربة', role: 'employee', sites: 'all', active: true, since: '2026-01-01', annual: 21, noFace: 1, shift: W.shift || '', shiftFrom: W.shiftFrom || '', shiftPrev: W.shiftPrev || '' }; }); },
      recs: pick, today: function (e, x) { return pick(x, x).filter(function (r) { return r.email === e; }); }, append: function (r) { W.recs.push(r); }, saveSelfie: function () { return 'pic'; }, dropSelfie: function () { },
      leaves: function () { return []; }, approvers: function () { return { dept: [], pm: [], hr: [], super: [] }; }, notify: function () { } };
    try { return { ok: true, data: C.attHandle(st, WHO, b.action, b, now, { depts: [], deptAdmin: [], projects: [] }) }; } catch (e) { return { ok: false, error: e.message, code: '' }; }
  };
  /** نافذة: نفس الملفات، ونفس التخزين والسيرفرات. */
  W.win = function (onLine) {
    var D = class extends Date { constructor() { if (arguments.length) super(...arguments); else super(W.now + W.clockSkew); } static now() { return W.now + W.clockSkew; } };
    var C = { console: console, Date: D, URLSearchParams: URLSearchParams, Uint8Array: Uint8Array, AbortController: AbortController, history: { replaceState: function () { } }, location: { search: '', hash: '', origin: 'https://x', pathname: '/' },
      setTimeout: function (f, ms) { return W.at(ms, function () { if (!C.closed) f(); }); }, clearTimeout: W.off, performance: { now: function () { return W.now - T0 - W.slept; } },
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
          W.hits.push(kind);
          var r = n.raw || (isAuth ? W.refresh(b.refresh_token) : isAtt ? [200, W.serve(C, b)] : [200, { ok: 1 }]);
          if (n.lost === 'res') return;
          W.at(n.out, function () { if (C.closed || n.gone) return; if (n.drop) return no(new TypeError('Failed to fetch')); ok({ ok: r[0] < 400, status: r[0], text: function () { return n.body ? new Promise(function () { }) : Promise.resolve(typeof r[1] === 'string' ? r[1] : JSON.stringify(r[1])); } }); });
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
function punch(C, type) { C.A.me = { settings: {}, sites: SITES, today: [], shift: '' }; C.S.view = 'att'; C.attPunch(type, { files: [{}], value: '' }); }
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


// ================= المراجعة: رقم 1 و2 و3 و5 و6 =================
var DAY = '2026-12-28', T = function (hm, d) { return Date.parse((d || DAY) + 'T' + hm + 'Z') - 2 * 3600000; }; // وقت القاهرة
function rec(time, type, o) { var m = time.split(':'); return Object.assign({ date: DAY, time: time, mins: +m[0] * 60 + +m[1], email: MAIL, type: type, siteId: 's1', siteName: 'موقع التجربة' }, o); }
function at(time, day) { var W = world(); W.now = T(time, day); W.sign(9e7); return W; }
var last = function (l) { return l[l.length - 1]; }, SURE = /سجّل تاني دلوقتي/, HR = /راجع الموارد البشرية/;

t('بصمة بتوصل ببطء (45 لـ 103 ثواني) والسؤال بيقول «مش موجودة»: ما بتتقطعش، والنتيجة «اتسجّل»', async function () {
  for (var ms of [45000, 60000, 64000, 70000, 90000, 103000]) for (var lost of [0, 'res']) {
    var W = at('08:00:00'), C = W.win(); W.net = function (k) { return k === 'punch' ? { in: ms, lost: lost } : {}; };
    punch(C, 'in'); await W.run(ms - 500); if (ms > 45000) assert.ok(count(W, 'me') >= 1, 'بيسأل جنبها'); await W.run(60000);
    assert.strictEqual(W.recs.length, 1, ms + ' اتقطعت'); assert.deepStrictEqual(C.alerts, [], ms + ''); assert.ok(/✔ اتسجّل/.test(C.toasts[0] || ''), ms + ''); assert.strictEqual(count(W, 'punch'), 1);
  }
});
t('عدّت 105 ثواني ولسه ما وصلتش: بتتقفل، فما بتوصلش بعد ما نقول للموظف. والانتظار ليه آخر', async function () {
  var W = at('08:00:00'), C = W.win(); W.net = function (k) { return k === 'punch' ? { in: 115000 } : {}; };
  punch(C, 'in'); await W.run(108000); assert.strictEqual(C.alerts.length, 1); await W.run(60000); assert.strictEqual(W.recs.length, 0, 'وصلت بعد الرسالة');
  W = at('08:00:00'); C = W.win(); W.net = function () { return { lost: 'req' }; }; punch(C, 'in'); await W.run(122500); assert.strictEqual(C.alerts.length, 1, 'لسه مستني');
});
t('الرسالتين: السيرفر ردّ = «سجّل تاني دلوقتي»، وما ردّش = «ممكن تكون اتسجّلت»', async function () {
  for (var dead of [false, true]) {
    var W = at('08:00:00'), C = W.win(); W.net = function (k) { return k === 'punch' || dead ? { lost: 'req' } : {}; };
    punch(C, 'in'); await W.run(130000); assert.strictEqual(SURE.test(C.alerts[0]), !dead); assert.strictEqual(/ممكن تكون اتسجّلت/.test(C.alerts[0]), dead); assert.ok(!HR.test(C.alerts[0]));
  }
});
t('اليوم اتبدّل بعد الإرسال (نص الليل، و6 الصبح لانصراف إمبارح، و12 الضهر للمسائي): الموارد البشرية، من غير «سجّل تاني»', async function () {
  for (var x of [['23:59:30', DAY, '09:00', ''], ['05:59:30', '2026-12-29', '20:00', ''], ['11:59:30', '2026-12-29', '19:00', 'night']]) {
    var W = at(x[0], x[1]), C = W.win(); W.shift = x[3]; W.recs.push(rec(x[2], 'in')); W.net = function (k) { return k === 'punch' ? { lost: 'res' } : {}; };
    punch(C, 'out'); C.A.me.shift = x[3]; await W.run(130000);
    assert.strictEqual(W.recs.length, 2); assert.strictEqual(C.alerts.length, 1, x[0] + ' ' + C.toasts.join()); assert.ok(HR.test(C.alerts[0]) && !SURE.test(C.alerts[0]) && !saidNo(C), x[0] + C.alerts[0]);
    W.net = function () { return {}; }; C.alerts.length = 0; punch(C, 'out'); await W.run(20000); // بصم تاني برضه
    assert.ok(HR.test(C.alerts[0]) && !saidNo(C), 'التانية: ' + C.alerts[0]); assert.strictEqual(W.recs.length, 2);
  }
});
t('اليوم اتبدّل والسيرفر ما ردّش خالص: نفس رسالة الموارد البشرية. ومن غير تبديل يوم: مفيش', async function () {
  var W = at('23:59:30'), C = W.win(); W.net = function () { return { lost: 'req' }; }; punch(C, 'out'); await W.run(130000); assert.ok(HR.test(C.alerts[0]), C.alerts[0]);
  for (var x of [['05:59:30', 'in'], ['11:59:30', 'out'], ['00:00:10', 'in']]) { W = at(x[0]); C = W.win(); W.net = function (k) { return k === 'punch' ? { lost: 'req' } : {}; }; punch(C, x[1]); await W.run(130000); assert.ok(SURE.test(C.alerts[0]), x + C.alerts[0]); }
});
var STOP = /ما تسجّلهاش تاني/;
t('ما وصلتش قبل نص الليل ولسه ينفع تتسجّل (صباحي ومسائي، حضور وانصراف): «سجّل تاني»، والتانية بتتسجّل', async function () {
  for (var x of [['out', '', '09:00'], ['in', '', ''], ['out', 'night', '19:00'], ['in', 'night', '']]) {
    var W = at('23:59:30'), C = W.win(), n = x.join(' ') + ': '; W.shift = x[1]; if (x[2]) W.recs.push(rec(x[2], 'in')); var had = W.recs.length; W.net = function (k, i) { return k === 'punch' && i === 1 ? { lost: 'req' } : {}; };
    punch(C, x[0]); C.A.me.shift = x[1]; await W.run(130000); assert.strictEqual(C.alerts.length, 1); assert.ok(SURE.test(C.alerts[0]) && !STOP.test(C.alerts[0]) && !HR.test(C.alerts[0]), n + C.alerts[0]);
    punch(C, x[0]); await W.run(5000); assert.strictEqual(W.recs.length, had + 1, n + C.alerts.join()); assert.strictEqual(last(W.recs).type, x[0]); assert.ok(/✔ اتسجّل/.test(last(C.toasts)), n);
  }
});
t('نفس الحالات وهي وصلت والرد ضاع بعد نص الليل: بتتلاقى بوقتها (وانصراف الصباحي بس للموارد البشرية)', async function () {
  for (var x of [['in', '', ''], ['out', 'night', '19:00'], ['in', 'night', '']]) {
    var W = at('23:59:30'), C = W.win(); W.shift = x[1]; if (x[2]) W.recs.push(rec(x[2], 'in')); W.net = function (k) { return k === 'punch' ? { lost: 'res' } : {}; };
    punch(C, x[0]); C.A.me.shift = x[1]; await W.run(130000); assert.deepStrictEqual(C.alerts, [], x.join(' ')); assert.ok(/23:59/.test(C.toasts[0]), x.join(' '));
  }
});
t('انصراف 23:45 وقفل وفتح 00:05: ما وصلش = من غير رسالة وينفع يبصم، ووصل = الموارد البشرية. ونفس الكلام وصل 05:50 وفتح 06:05', async function () {
  for (var x of [['23:45:00', DAY, 'req'], ['23:45:00', DAY, 'res'], ['05:50:00', '2026-12-29', 'res']]) {
    var W = at(x[0], x[1]), A = W.win(); W.recs.push(rec('09:00', 'in')); W.net = function (k, n) { return k === 'punch' && n === 1 ? { lost: x[2] } : {}; };
    punch(A, 'out'); await W.run(5000); A.closed = true; await W.run(1200000 - (x[0] > '2' ? 0 : 300000)); var B = W.win(); B.ATT.call('me'); await W.run(5000);
    if (x[2] === 'res') { assert.strictEqual(B.alerts.length, 1, x.join(' ')); assert.ok(HR.test(B.alerts[0])); continue; }
    assert.deepStrictEqual(B.alerts, []); punch(B, 'out'); await W.run(5000); assert.strictEqual(W.recs.length, 2, B.alerts.join()); assert.ok(/✔ اتسجّل/.test(B.toasts[0]));
  }
});
t('انصراف 23:59 والسيرفر ما ردّش خالص: ما نقولش «ما تسجّلهاش تاني»، ولما النت يرجع الحقيقة بتتقال', async function () {
  for (var lost of ['req', 'res']) {
    var W = at('23:59:30'), C = W.win(), dead = true; W.recs.push(rec('09:00', 'in')); W.net = function (k) { return dead ? { lost: k === 'punch' ? lost : 'req' } : {}; };
    punch(C, 'out'); await W.run(125000); assert.ok(!STOP.test(C.alerts[0]) && /لو لسه مكتوب إنك حاضر/.test(C.alerts[0]), C.alerts[0]);
    dead = false; C.closed = true; var B = W.win(); B.ATT.call('me'); await W.run(5000); assert.strictEqual(B.alerts.length, lost === 'res' ? 1 : 0);
  }
});
// ================= المراجعة التالتة: 11 و12 و13 و14 =================
t('11: بصمة معلّقة والسيرفر بيرد على السؤال: 6 أسئلة بالكتير، بين كل اتنين 20 ثانية', async function () {
  var W = at('08:00:00'), C = W.win(); W.net = function (k) { return k === 'punch' ? { lost: 'req' } : {}; };
  punch(C, 'in'); await W.run(104000); assert.strictEqual(count(W, 'me'), 4); await W.run(30000); assert.ok(count(W, 'me') <= 6, count(W, 'me') + ' أسئلة'); assert.strictEqual(C.alerts.length, 1);
});
t('12: ردود زحمة متأخرة: حد واحد للانتظار كله. والزحمة السريعة بتتعاد زي الأول', async function () {
  for (var ms of [30000, 50000, 63000, 90000, 100000]) {
    var W = at('08:00:00'), C = W.win(); W.net = function (k) { return k === 'punch' ? { out: ms, raw: [200, { ok: false, code: 'BUSY', error: 'زحمة' }] } : {}; };
    punch(C, 'in'); await W.run(123000); assert.strictEqual(C.alerts.length, 1, ms + ': لسه مستني'); assert.strictEqual(C.busyT, ''); if (ms > 66000) assert.ok(/زحمة/.test(C.alerts[0]) && saidNo(C));
  }
  W = at('08:00:00'); C = W.win(); W.net = function (k, n) { return k === 'punch' && n < 3 ? { raw: [200, { ok: false, code: 'BUSY', error: 'زحمة' }] } : {}; };
  punch(C, 'in'); await W.run(20000); assert.strictEqual(count(W, 'punch'), 3); assert.strictEqual(W.recs.length, 1); assert.deepStrictEqual(C.alerts, []);
  // زحمة بعد 60 ثانية، والإعادة ردها ضاع: نفس الحد، وبتتلاقى
  W = at('08:00:00'); C = W.win(); W.net = function (k, n) { return k !== 'punch' ? {} : n === 1 ? { out: 60000, raw: [200, { ok: false, code: 'BUSY', error: 'زحمة' }] } : { lost: 'res' }; };
  punch(C, 'in'); await W.run(110000); assert.ok(/✔ اتسجّل/.test(C.toasts[0] || ''), C.alerts.join() || 'لسه مستني'); assert.strictEqual(W.recs.length, 1);
});
t('13: السيرفر ساكت: يشوف حالته الأول قبل ما يسجّل تاني، ومن غير وعد إنها مش هتتسجّل مرتين. وبعد الفتح بتتلاقى', async function () {
  for (var hm of ['08:00:00', '23:59:30']) {
    var W = at(hm), C = W.win(), dead = true; W.net = function (k) { return dead ? { lost: k === 'punch' ? 'res' : 'req' } : {}; };
    punch(C, 'in'); await W.run(125000); assert.ok(/ما تسجّلش تاني قبل ما تشوف حالتك/.test(C.alerts[0]) && !/مرتين/.test(C.alerts[0]) && !STOP.test(C.alerts[0]), C.alerts[0]);
    dead = false; C.closed = true; var B = W.win(); B.ATT.call('me'); await W.run(5000); assert.ok(B.toasts[0].indexOf(hm.slice(0, 5)) > 0); assert.strictEqual(W.recs.length, 1);
  }
});
t('14: يوم تغيير الشيفت، اتسجّلت والرد ضاع: الموارد البشرية مش «سجّل تاني»، ومفيش بصمة زيادة', async function () {
  var NEXT = '2026-12-29', W, C;
  // (أ) آخر ليلة مسائي: انصراف 11:59 تاني يوم. الشاشة عارضة ليلة إمبارح
  W = at('11:59:30', NEXT); C = W.win(); W.shift = ''; W.shiftFrom = NEXT; W.shiftPrev = 'night'; W.recs.push(rec('19:00', 'in')); W.net = function (k) { return k === 'punch' ? { lost: 'res' } : {}; };
  var me = W.serve(C, { action: 'me', lite: 1 }).data; assert.strictEqual(me.shift, ''); punch(C, 'out'); C.A.me = me; await W.run(130000);
  assert.strictEqual(W.recs.length, 2); assert.ok(HR.test(C.alerts[0]) && !SURE.test(C.alerts[0]), 'أ: ' + C.alerts[0]);
  // (ب) مسائي من بكرة: حضور 23:59
  W = at('23:59:30'); C = W.win(); W.shift = 'night'; W.shiftFrom = NEXT; W.net = function (k) { return k === 'punch' ? { lost: 'res' } : {}; };
  me = W.serve(C, { action: 'me', lite: 1 }).data; assert.strictEqual(me.shift, ''); punch(C, 'in'); C.A.me = me; await W.run(130000);
  assert.strictEqual(W.recs.length, 1); assert.ok(HR.test(C.alerts[0]) && !SURE.test(C.alerts[0]), 'ب: ' + C.alerts[0]);
});
t('نت بطيء عادي (رد التجديد من 3 لـ 30 ثانية): تجديد واحد على السيرفر، وطلبين بالكتير، والموظف داخل', async function () {
  for (var ms of [3000, 7000, 7900, 8100, 9000, 11000, 15000, 25000, 30000]) for (var way of ['in', 'out']) {
    var W = world(), C = W.win(); W.sign(); W.net = function (k) { var o = {}; o[way] = ms; return k === 'refresh' ? o : {}; };
    var a = watch(C.SB.rpc('x')); await W.run(70000); assert.strictEqual(a.st, 'ok', ms + way + a.e); assert.strictEqual(W.rot, 1, ms + way + ' اتجدد كذا مرة'); assert.ok(!W.dead); assert.strictEqual(count(W, 'refresh'), ms < 7900 ? 1 : ms > 8000 ? 2 : count(W, 'refresh'));
    assert.strictEqual(W.ses().refresh, 'r1');
  }
});
t('الرد ضاع، والسيرفر ما بيقبلش الإعادة غير في 10 ثواني (رقم 3 في المراجعة): الإعادة بتلحق', async function () {
  var W = world(), C = W.win(); W.strict = true; W.sign(); W.net = function (k, n) { return k === 'refresh' && n === 1 ? { lost: 'res' } : {}; };
  var a = watch(C.SB.rpc('x')); await W.run(LIMIT); assert.strictEqual(a.st, 'ok', a.e); assert.ok(W.ses());
});
t('قفل التطبيق بعد إرسال الانصراف وفتحه وبصم تاني: «اتسجّل» بالوقت الأول، مش «سجّل حضور الأول»', async function () {
  var W = at('17:00:00'), A = W.win(); W.recs.push(rec('09:00', 'in')); W.net = function (k, n) { return k === 'punch' && n === 1 ? { lost: 'res' } : {}; };
  punch(A, 'out'); await W.run(10000); A.closed = true; await W.run(180000); assert.deepStrictEqual(W.log, ['punch'], 'ما بتتبعتش لوحدها');
  var B = W.win(); punch(B, 'out'); await W.run(20000); assert.deepStrictEqual(B.alerts, []); assert.ok(/17:00/.test(B.toasts[0] || ''), B.toasts[0]); assert.strictEqual(W.recs.length, 2); assert.ok(!W.store.hc_punch);
});
t('قفل وفتح: رد me العادي بيأكد البصمة من غير طلب زيادة، واليوم اللي اتبدّل بيتقال مرة واحدة', async function () {
  var W = at('17:00:00'), A = W.win(); W.recs.push(rec('09:00', 'in')); W.net = function (k) { return k === 'punch' ? { lost: 'res' } : {}; };
  punch(A, 'out'); await W.run(10000); A.closed = true; var B = W.win(); B.ATT.call('me'); await W.run(5000);
  assert.deepStrictEqual(W.log, ['punch', 'me']); assert.ok(/الانصراف 17:00/.test(B.toasts[0] || '')); assert.ok(!W.store.hc_punch);
  W = at('23:59:30'); A = W.win(); W.recs.push(rec('09:00', 'in')); W.net = function (k) { return k === 'punch' ? { lost: 'res' } : {}; };
  punch(A, 'out'); await W.run(10000); A.closed = true; await W.run(60000); B = W.win(); B.ATT.call('me'); await W.run(5000); B.ATT.call('me'); await W.run(5000);
  assert.strictEqual(B.alerts.length, 1); assert.ok(HR.test(B.alerts[0]));
});
t('المحفوظ: نص ساعة بس، وباسم الحساب بس، وبيتمسح مع الرد والرفض', async function () {
  var W = at('17:00:00'), C = W.win(); W.recs.push(rec('09:00', 'in')); punch(C, 'out'); await W.run(20); assert.ok(W.store.hc_punch); await W.run(5000); assert.ok(!W.store.hc_punch, 'بعد النجاح');
  punch(C, 'out'); await W.run(5000); assert.ok(saidNo(C)); assert.ok(!W.store.hc_punch, 'بعد الرفض');
  for (var old of [true, false]) {
    W = at('17:00:00'); var A = W.win(); W.recs.push(rec('09:00', 'in')); W.net = function (k, n) { return k === 'punch' && n === 1 ? { lost: 'res' } : {}; };
    punch(A, 'out'); await W.run(10000); A.closed = true; if (old) await W.run(1800000); else W.store.hc_sb = JSON.stringify({ access: 'zz', refresh: 'zr', exp: W.now + 9e7, email: OTHER });
    var B = W.win(); punch(B, 'out'); await W.run(20000); assert.ok(saidNo(B), B.toasts.join()); assert.strictEqual(count(W, 'me'), 0, 'ما سألش');
  }
});
t('بصمة قديمة من نفس النوع: يوم تاني، أو موقع تاني، أو ساعة الموبايل اتقدّمت في النص: مش «اتسجّل»', async function () {
  var W = at('00:00:02', '2026-12-29'), C = W.win(); W.recs.push(rec('23:59', 'in')); W.net = function (k) { return k === 'punch' ? { lost: 'req' } : {}; }; punch(C, 'in'); await W.run(130000); assert.deepStrictEqual(C.toasts, [], 'يوم تاني'); assert.strictEqual(C.alerts.length, 1);
  W = at('08:00:20'); C = W.win(); W.recs.push(rec('08:00', 'in', { siteId: 's2', siteName: 'موقع تاني' })); W.net = function (k) { return k === 'punch' ? { lost: 'req' } : {}; }; punch(C, 'in'); await W.run(130000); assert.deepStrictEqual(C.toasts, [], 'موقع تاني');
  W = at('12:00:00'); C = W.win(); W.recs.push(rec('08:00', 'in')); C.ATT.call('me'); await W.run(1000); W.net = function (k) { return k === 'punch' ? { lost: 'req' } : {}; }; punch(C, 'in'); await W.run(20000); W.clockSkew = 5 * 3600000; await W.run(130000); assert.deepStrictEqual(C.toasts, [], 'الساعة اتقدّمت');
});

// ================= المراجعة: رقم 9، الحمايات اللي كانت بتعدّي =================
t('رفض متأخر بعد ما نافذة تانية جددت: ما بيخرّجش', async function () {
  var W = world(), A = W.win(); W.sign(); W.net = function (k) { return k === 'refresh' ? { out: 5000, raw: [400, { error_code: 'refresh_token_already_used', msg: 'x' }] } : {}; };
  var a = watch(A.SB.rpc('x')); await W.run(2000); W.store.hc_sb = JSON.stringify({ access: 'a1', refresh: 'r1', exp: W.now + 3600000, email: MAIL }); await W.run(LIMIT); assert.strictEqual(a.st, 'ok', a.e); assert.strictEqual(W.ses().refresh, 'r1');
});
t('رفض وصل بعد ما المحاولات خلصت: ما بيخرّجش في الخلفية', async function () {
  var W = world(), C = W.win(); W.sign(); W.net = function (k, n) { return k !== 'refresh' ? {} : n === 1 ? { out: 40000, raw: [400, { error_code: 'session_expired', msg: 'x' }] } : { lost: 'req' }; };
  var a = watch(C.SB.rpc('x')); await W.run(36000); assert.strictEqual(a.st, 'err'); await W.run(20000); assert.ok(W.ses());
});
t('401: رسالة تانية ما بتخرّجش، ورفض الجلسة بيخرّج', async function () {
  for (var x of [[{ error_code: 'no_authorization', msg: 'Invalid API key' }, true], [{ error_code: 'session_not_found', msg: 'x' }, false]]) {
    var W = world(), C = W.win(); W.sign(); W.net = function (k) { return k === 'refresh' ? { raw: [401, x[0]] } : {}; }; watch(C.SB.rpc('x')); await W.run(LIMIT); assert.strictEqual(!!W.ses(), x[1]);
  }
});
t('رد 200 ناقص: ما بيتحفظش، والإعادة بتكمّل', async function () {
  for (var b of [{}, { access_token: 'q' }, { refresh_token: 'q' }]) { var W = world(), C = W.win(); W.sign(); W.net = function (k, n) { return k === 'refresh' && n === 1 ? { raw: [200, b] } : {}; }; var a = watch(C.SB.rpc('x')); await W.run(LIMIT); assert.strictEqual(a.st, 'ok', a.e); assert.strictEqual(W.ses().refresh, 'r1'); assert.strictEqual(count(W, 'refresh'), 2); }
});
t('429: من غير إعادة', async function () {
  var W = world(), C = W.win(); W.sign(); W.net = function (k) { return k === 'refresh' ? { raw: [429, { error_code: 'over_request_rate_limit' }] } : {}; }; watch(C.SB.rpc('x')); await W.run(LIMIT); assert.strictEqual(count(W, 'refresh'), 1);
});
t('محاولة تجديد قديمة لسه في السكة: بتتقفل أول ما التانية تنجح', async function () {
  var W = world(), C = W.win(); W.sign(); W.net = function (k, n) { return k === 'refresh' && n === 1 ? { in: 20000 } : {}; }; var a = watch(C.SB.rpc('x')); await W.run(LIMIT);
  assert.strictEqual(a.st, 'ok'); assert.strictEqual(W.hits.filter(function (x) { return x === 'refresh'; }).length, 1, 'القديمة وصلت للسيرفر');
});
t('آخر بصمة من نوع تاني في نفس الدقيقة: مش هي', async function () {
  var W = at('08:00:20'), C = W.win(); W.recs.push(rec('07:00', 'in'), rec('08:00', 'out')); W.net = function (k) { return k === 'punch' ? { lost: 'req' } : {}; };
  punch(C, 'in'); await W.run(130000); assert.deepStrictEqual(C.toasts, []); assert.ok(SURE.test(C.alerts[0]));
});
t('الموبايل نام 10 دقايق والعدّاد وقف: البصمة بتتلاقى برضه', async function () {
  var W = at('08:00:00'), C = W.win(); W.net = function (k) { return k === 'punch' ? { lost: 'res' } : {}; }; punch(C, 'in'); await W.run(10000); W.now += 600000; W.slept += 600000; await W.run(130000);
  assert.deepStrictEqual(C.alerts, []); assert.ok(/08:00/.test(C.toasts[0] || ''));
});
t('حساب تاني دخل من نافذة تانية في النص: بصمته ما بتتحسبش للأول', async function () {
  var W = at('08:00:00'), C = W.win(); W.net = function (k) { return k === 'punch' ? { lost: 'req' } : {}; }; punch(C, 'in'); await W.run(10000);
  W.store.hc_sb = JSON.stringify({ access: 'zz', refresh: 'zr', exp: W.now + 9e7, email: OTHER }); W.recs.push(rec('08:00', 'in', { email: OTHER })); await W.run(130000); assert.deepStrictEqual(C.toasts, []); assert.ok(!SURE.test(C.alerts[0]));
});
t('الشك بيتمسح بعد النجاح: رفض عادي بعدها بيتقال زي ما هو', async function () {
  var W = at('08:00:00'), C = W.win(); W.net = function (k, n) { return k === 'punch' && n === 1 ? { lost: 'req' } : {}; }; punch(C, 'in'); await W.run(130000); punch(C, 'in'); await W.run(5000); assert.strictEqual(W.recs.length, 1);
  C.alerts.length = C.toasts.length = 0; punch(C, 'in'); await W.run(20000); assert.ok(saidNo(C) && /مسجّل حضور بالفعل/.test(C.alerts[0]), C.toasts.join());
});

/** كل حماية: [الاسم، الملف، الكود، الكسر]. أول 12 هم اللي عدّوا في المراجعة. */
var S = 'sb.js', M = 'attend-me.js', MUTS = [
  ['رفض متأخر بعد تجديد نافذة تانية', S, "          if (over || moved()) return;\n          if (refused", "          if (over) return;\n          if (refused"],
  ['رفض بعد ما المحاولات خلصت', S, "          if (over || moved()) return;\n          if (refused", "          if (moved()) return;\n          if (refused"],
  ['401 برسالة تانية', S, "/refresh|session|grant|banned|user_not_found/i.test(t)", "true"],
  ['رد ناقص', S, "if (!j || !j.access_token || !j.refresh_token) throw { status: 502 };", ""],
  ['الإعادة مع 429', S, "e.status !== 429 && ", ""],
  ['قفل محاولات التجديد القديمة', S, "live.splice(0).forEach(function (a) { a.abort(); });", ""],
  ['قفل البصمة الأولى', M, "left = 1; stop.abort(); ask();", "left = 1; ask();"],
  ['نوع البصمة', M, "r.type === at.type && here", "here"],
  ['الموبايل نام', M, "sent = now - (l.length ? Math.min.apply(null, l) : low) / 60000", "sent = now - low / 60000"],
  ['حساب تاني', M, "if (String(me.email).toLowerCase() !== at.who) throw new Error('who');", ""],
  ['مسح الشك بعد النجاح', M, "attDoubtSet(j.ok ? null : was);", ""],
  ['الفرق بين الرسالتين', M, "غير كده راجع الموارد البشرية.' : r ? ", "غير كده راجع الموارد البشرية.' : true ? "],
  ['1: البصمة الأصلية تفضل ماشية', M, "PUNCH_KEEP = 105000", "PUNCH_KEEP = 60000"],
  ['1: السؤال الأخير', M, "dead = true; left = 1; stop.abort(); ask(); }", "dead = true; stop.abort(); end(no, attUnsure(at, {})); }"],
  ['2: نص الليل', M, "past(0) || past(ATT_OUT_LATE) :", "past(ATT_OUT_LATE) :"],
  ['2: الساعة 6', M, "past(0) || past(ATT_OUT_LATE) :", "past(0) :"],
  ['2: ضهر المسائي', M, "return past(720);", "return false;"],
  ['10: المسائي ما بيتبدّلش نص الليل', M, "return past(720);", "return past(720) || past(0);"],
  ['10: لسه حاضر عند السيرفر', M, "if (at.type === 'out' && r && r.type === 'in' && abs(r) <= sent) return {};", ""],
  ['10: حضور الصباحي بيفضل ظاهر', M, "past(0) && (!!at.shift || (to % 1440 + 1440) % 1440 >= ATT_OUT_LATE)", "past(0)"],
  ['10: رسالة السيرفر اللي ما ردّش', M, "turn ? r || at.type === 'in' ? ATT_TURN", "turn ? true ? ATT_TURN"],
  ['10: الشك ما يتقفلش من غير رد', M, "o = r && turn && attDoubt()", "o = turn && attDoubt()"],
  ['11: كل 20 ثانية', M, "PUNCH_EVERY = 20000", "PUNCH_EVERY = 10000"],
  ['12: الإعادة بعد زحمة متأخرة', M, " || t0 != null && attTick() - t0 > PUNCH_KEEP - PUNCH_WAIT", ""],
  ['12: الوقت الباقي بس', M, "return attPunchSend(url, body, p, rest)", "return attPunchSend(url, body, p, PUNCH_KEEP)"],
  ['13: يشوف حالته الأول', M, "ما تسجّلش تاني قبل ما تشوف حالتك: ", ""],
  ['14: آخر ليلة مسائي', M, "if (at.y && past(720)) return true;", ""],
  ['14: الشيفت اتغيّر', M, "if (shift != null && shift !== at.shift) return past(0) || past(ATT_OUT_LATE) || past(720);", ""],
  ['2: السيرفر ما ردّش', M, "r ? r.turn : attTurned(at, m, m + (Date.now() - at.d) / 60000)", "r && r.turn"],
  ['3: 8 ثواني', S, "waits: [8000, 24000]", "waits: [12000, 20000]"],
  ['5: الحفظ على الموبايل', M, "try { if (o) localStorage.setItem(DOUBT_KEY", "try { if (o) (function () { })(DOUBT_KEY"],
  ['5: نص ساعة بس', M, "age >= 0 && age <= DOUBT_KEEP", "true"],
  ['5: باسم الحساب', M, "return o.who === attWho() ? o : null;", "return o;"],
  ['5: من رد me العادي', M, "attDoubtSee(j.data); }", "}"],
  ['6: الموقع', M, "at.type && here && abs", "at.type && abs"],
  ['6: اليوم', M, "Math.max(Math.floor(sent - 5 / 60), Math.floor(sent / 1440) * 1440)", "Math.floor(sent - 5 / 60)"],
  ['6: ساعة الموبايل اتقدّمت', M, "Math.min.apply(null, l)", "Math.max.apply(null, l)"]
];
async function all(quiet) {
  var bad = [];
  for (var x of L) { try { await x[1](); if (!quiet) console.log('✔ ' + x[0]); } catch (e) { bad.push(x[0]); if (!quiet) console.log('✘ ' + x[0] + '\n    ' + String(e.message).split('\n')[0]); } }
  return bad;
}
(async function () {
  if (!MUT) {
    var bad = (await all()).length;
    console.log((REV ? REV + ': ' : '') + (L.length - bad) + ' نجح، ' + bad + ' فشل'); process.exit(bad ? 1 : 0);
  }
  var free = 0;
  for (var m of MUTS) { build(m[1], m[2], m[3]); var b = await all(true); if (!b.length) free++; console.log((b.length ? '✔ اتمسك: ' : '✘ عدّى: ') + m[0] + (b.length ? ' (' + b.length + ')' : '')); }
  console.log((MUTS.length - free) + ' من ' + MUTS.length + ' اتمسكوا'); process.exit(free ? 1 : 0);
})();
