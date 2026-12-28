/**
 * node tools/test-quarter-day.js [مسار Code.js بتاع السيرفر] [قاعدة المقارنة]
 * 1) عذر تأخير ربع يوم: الطلب والموافقة والحساب (التأخير والسماح والمخالفات والساعات والرصيد).
 * 2) كل أنواع الإجازات التانية: نفس نتيجة attend-core.js القديم بالظبط (98a35e8) على شهور عشوائية.
 * 3) لو مسار Code.js موجود: نفس القواعد في السيرفر، والطلب بيتكتب ويتقري من شيت وهمي صح. مفيش اتصال بأي حاجة حقيقية.
 */
var vm = require('vm'), fs = require('fs'), path = require('path'), cp = require('child_process'), assert = require('assert');
var root = path.join(__dirname, '..'), server = process.argv[2], base = process.argv[3] || '98a35e8';
function load(src) { var c = { console: console }; vm.createContext(c); vm.runInContext(src, c); return c; }
function copy(o) { return JSON.parse(JSON.stringify(o)); }
function same(a, b, m) { assert.deepStrictEqual(copy(a), copy(b), m); }
var coreSrc = fs.readFileSync(path.join(root, 'attend-core.js'), 'utf8');
var C = load(coreSrc), O = load(cp.execFileSync('git', ['show', base + ':attend-core.js'], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }));
var ME = 'a@x.com', BOSS = 'boss@x.com', TODAY = '2026-12-28', n = 0;
function ok(name, f) { f(); n++; console.log('✔ ' + name); }

function punch(d, i, o, site) {
  return [['in', i], ['out', o]].filter(function (x) { return x[1]; }).map(function (x) { return { date: d, time: x[1], mins: C.attMins(x[1]), email: ME, name: 'أحمد', type: x[0], siteId: site || 's1', siteName: 'موقع' }; });
}
/** مخزن في الذاكرة زي ?mock=1. */
function mem(o) {
  var d = { log: [], leaves: [], mails: [], emp: Object.assign({ email: ME, name: 'أحمد', role: 'employee', sites: 'all', active: true, since: '2026-01-01', annual: 21, hours: '', shift: '' }, o && o.emp) };
  return { d: d, owner: 'owner@x.com', sites: function () { return o && o.sites || [{ id: 's1', name: 'موقع', lat: 30, lng: 31, active: true }]; }, settings: function () { return {}; },
    employees: function () { return [copy(d.emp), { email: BOSS, name: 'المدير', role: 'employee', sites: 'all', active: true, since: '2026-01-01', annual: '' }]; },
    recs: function (a, b) { return d.log.filter(function (r) { return r.date >= a && r.date <= b; }); }, today: function () { return []; },
    leaves: function () { return copy(d.leaves); }, saveLeave: function (l) { l = copy(l); var i = d.leaves.map(function (x) { return x.id; }).indexOf(l.id); if (i >= 0) d.leaves[i] = l; else d.leaves.push(l); },
    approvers: function () { return { dept: [{ email: BOSS, name: 'المدير', dept: 'finance' }], pm: [], hr: [], super: [] }; }, notify: function (to, s, t) { d.mails.push(s + '\n' + t); } };
}
var NOW = { date: TODAY, time: '12:00', mins: 720, iso: '' }, EX = { depts: ['finance'], deptAdmin: [], projects: [] }, BX = { depts: ['finance'], deptAdmin: ['finance'], projects: [] };
function ask(E, st, l) { return E.attHandle(st, ME, 'leaveRequest', { leave: Object.assign({ type: 'excuse', half: 'q1', note: 'ظرف' }, l, { to: l.to || l.from }) }, NOW, EX); }
function decide(E, st, id, how) { return E.attHandle(st, BOSS, 'leaveDecide', { id: id, decision: how }, NOW, BX); }
function month(E, st, bal) {
  var set = E.attSettings(st.settings()); set.siteHours = E.attSiteHours(st.sites());
  var rep = E.attMonthReport(st.recs('2026-12-01', '2026-12-31'), st.employees(), set, '2026-12', TODAY, st.leaves()), e = rep.employees[0];
  return { e: e, day: function (d) { return e.days.filter(function (x) { return x.date === d; })[0]; }, sheet: E.attSheet(e, '2026-12', TODAY, rep.settings, { balance: bal == null ? 21 : bal }) };
}
function row(m, d) { return m.sheet.rows.filter(function (r) { return r.date === d; })[0]; }
/** يوم واحد بعذر ربع يوم متوافق عليه، وقبله أيام تأخير عادية. */
function late(E, at, before, o) {
  var st = mem(o); (before || []).forEach(function (x) { st.d.log = st.d.log.concat(punch(x[0], x[1], '17:00')); });
  st.d.log = st.d.log.concat(punch('2026-12-21', at, o && o.out || '17:00'));
  var r = ask(E, st, { from: '2026-12-21' }); decide(E, st, r.id, 'approved');
  return month(E, st);
}
var GRACE4 = [['2026-12-01', '08:05'], ['2026-12-02', '08:10'], ['2026-12-03', '08:15'], ['2026-12-05', '08:01']];
var VIOL3 = [['2026-12-01', '08:30'], ['2026-12-02', '08:30'], ['2026-12-03', '08:30']];

function quarterSuite(E, tag, mk) {
  mk = mk || mem;
  ok(tag + 'الطلب بيتحفظ ربع يوم، ومش بيأثر قبل الموافقة، والموافقة بتشغّله، وإلغاؤها بيرجّعه', function () {
    var st = mk(); st.d.log = punch('2026-12-21', '10:15', '17:00');
    var r = ask(E, st, { from: '2026-12-21' }), l = st.leaves()[0];
    assert.strictEqual(r.days, 0.25); assert.strictEqual(l.half, 'q1'); assert.strictEqual(l.type, 'excuse'); assert.strictEqual(l.status, 'pending'); assert.strictEqual(l.salaryDays || 0, 0);
    assert.ok(st.d.mails.some(function (m) { return /ربع يوم \(أول ربع من اليوم\)/.test(m); }));
    var m = month(E, st); assert.strictEqual(m.day('2026-12-21').viol, 1); assert.strictEqual(m.e.lateMins, 135);
    var a = decide(E, st, l.id, 'approved'); assert.strictEqual(a.status, 'approved'); assert.strictEqual(st.leaves()[0].half, 'q1'); assert.strictEqual(st.leaves()[0].days, 0.25);
    m = month(E, st); assert.strictEqual(m.e.lateDays, 0); assert.strictEqual(m.e.viol, undefined); assert.strictEqual(m.day('2026-12-21').quarter, 135);
    var b = E.attHandle(st, ME, 'me', {}, NOW, EX); assert.strictEqual(b.balance.used, 0); assert.strictEqual(b.balance.pending, 0); assert.strictEqual(b.balance.remaining, 21);
    E.attHandle(st, BOSS, 'leaveDecide', { id: l.id, decision: 'rejected' }, NOW, Object.assign({ admin: true }, BX));
    m = month(E, st); assert.strictEqual(m.day('2026-12-21').viol, 1); assert.strictEqual(m.e.lateMins, 135);
  });
}
quarterSuite(C, '');
ok('جوه الربع (135 دقيقة بالظبط من 9 ساعات): مفيش تأخير ولا سماح، والساعات الناقصة عجز زي عذر اليوم كله', function () {
  var m = late(C, '10:15'), d = m.day('2026-12-21'), r = row(m, '2026-12-21');
  same([d.late, d.lateRaw, d.quarter, d.grace, d.viol, d.dayMins], [0, 0, 135, undefined, undefined, 540]);
  assert.strictEqual(r.target, 540); assert.strictEqual(r.mins, 405); assert.ok(r.note.indexOf('عذر تأخير ربع يوم متوافق عليه: 135 دقيقة') >= 0);
  assert.strictEqual(m.e.workDays > 0 && m.e.present, 1);
});
ok('بعد الربع بـ 1 و15 دقيقة: مرة من السماح. بعده بـ 16: مخالفة بالباقي بس', function () {
  [['10:16', 1], ['10:30', 15]].forEach(function (x) { var d = late(C, x[0]).day('2026-12-21'); assert.strictEqual(d.grace, 1); assert.strictEqual(d.lateRaw, x[1]); assert.strictEqual(d.late, 0); assert.strictEqual(d.viol, undefined); });
  var m = late(C, '10:31'), d = m.day('2026-12-21'); assert.strictEqual(d.viol, 1); assert.strictEqual(d.late, 16); assert.strictEqual(m.e.lateMins, 16); assert.strictEqual(m.e.graceUsed, undefined);
});
ok('السماح خلص (4 مرات): جوه الربع مفيش حاجة، وبعده بدقيقة مخالفة', function () {
  var a = late(C, '10:15', GRACE4); assert.strictEqual(a.e.graceUsed, 4); assert.strictEqual(a.e.viol, undefined);
  var b = late(C, '10:16', GRACE4); assert.strictEqual(b.day('2026-12-21').viol, 1); assert.strictEqual(b.day('2026-12-21').late, 1);
});
ok('المخالفة الرابعة: جوه الربع مفيش خصم، وبعده يوم من الراتب', function () {
  var a = late(C, '10:15', VIOL3), b = late(C, '10:45', VIOL3);
  assert.strictEqual(a.sheet.penalty || 0, 0); assert.strictEqual(b.sheet.penalty, 1); assert.strictEqual(b.sheet.salary - a.sheet.salary, 1); assert.strictEqual(b.sheet.balance, a.sheet.balance);
});
ok('الربع من ساعات الموظف نفسه: 6 ساعات = 90، شيفت 12 ساعة = 180، موقع 9 لـ 3 = 90', function () {
  assert.strictEqual(late(C, '12:00', [], { emp: { hours: 6 } }).day('2026-12-21').quarter, 90);
  assert.strictEqual(late(C, '12:00', [], { emp: { shift: 'day' }, out: '19:00' }).day('2026-12-21').quarter, 180);
  var d = late(C, '11:00', [], { sites: [{ id: 's1', name: 'موقع', lat: 30, lng: 31, active: true, start: '09:00', end: '15:00' }], out: '15:00' }).day('2026-12-21');
  assert.strictEqual(d.quarter, 90); assert.strictEqual(d.late, 30);
});
ok('الانصراف البدري ما بيتعفيش، والغياب بيفضل غياب', function () {
  var d = late(C, '08:00', [], { out: '15:00' }).day('2026-12-21'); assert.strictEqual(d.early, 120); assert.strictEqual(d.quarter, 0);
  var st = mem(), z = month(C, st), r = ask(C, st, { from: '2026-12-21' }); decide(C, st, r.id, 'approved'); var y = month(C, st);
  assert.strictEqual(y.e.absent, z.e.absent); assert.strictEqual(y.sheet.salary, z.sheet.salary); assert.strictEqual(y.sheet.balance, z.sheet.balance);
});
ok('لوحة اليوم: الباقي بعد الربع بس هو التأخير', function () {
  [['10:15', 0], ['10:45', 30]].forEach(function (x) {
    var st = mem(); st.d.log = punch('2026-12-21', x[0], '17:00'); decide(C, st, ask(C, st, { from: '2026-12-21' }).id, 'approved');
    assert.strictEqual(C.attDayBoard(st.d.log, st.employees(), {}, '2026-12-21', st.leaves()).employees[0].late, x[1]);
  });
});
ok('اللي ما ينفعش: ربع لنوع تاني، نص لعذر التأخير، أكتر من يوم، يوم جاي، من غير سبب، مرتين في اليوم', function () {
  ['annual', 'casual', 'sick', 'unpaid', 'other', 'mission'].forEach(function (t) { assert.throws(function () { ask(C, mem(), { type: t, from: '2026-12-21' }); }, /ربع اليوم لعذر التأخير بس|3 أيام/); });
  assert.throws(function () { ask(C, mem(), { from: '2026-12-21', half: 'am' }); }, /نص اليوم للإجازات بس/);
  assert.throws(function () { ask(C, mem(), { from: '2026-12-21', to: '2026-12-22' }); }, /ليوم واحد/);
  assert.throws(function () { ask(C, mem(), { from: '2026-12-29' }); }, /في اليوم اللي اتأخرت/);
  assert.throws(function () { ask(C, mem(), { from: '2026-12-21', note: ' ' }); }, /سبب التأخير/);
  var st = mem(); ask(C, st, { from: '2026-12-21' }); assert.throws(function () { ask(C, st, { from: '2026-12-21', half: '' }); }, /فيه طلب إجازة تاني/);
});

// ---------- قديم ضد جديد ----------
ok('باقي الأنواع ونص اليوم وعذر اليوم كله: نفس نتيجة القديم بالظبط', function () {
  var seed = 11, saved = 0, refused = 0; function rnd(k) { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % k; } function pick(a) { return a[rnd(a.length)]; }
  function strip(l) { l = copy(l); delete l.id; return l; }
  for (var i = 0; i < 1500; i++) {
    var opt = { emp: { hours: pick(['', '', 6]), shift: pick(['', '', 'day', 'night']), annual: pick([21, 2, 0.5]) } }, a = mem(opt), b = mem(opt), log = [];
    C.attMonthDays('2026-12', '2026-12-27').forEach(function (d) { if (rnd(6)) log = log.concat(punch(d, pick(['07:55', '08:05', '08:15', '08:40', '10:20', '12:30', '19:05']), pick(['12:30', '15:00', '17:00', '17:00', '20:00', '']))); });
    a.d.log = log; b.d.log = copy(log);
    for (var j = 0; j < 6; j++) {
      var f = '2026-12-' + ('0' + (1 + rnd(27))).slice(-2), t = pick(Object.keys(C.LEAVE_TYPES)), h = pick(['', '', 'am', 'pm']), to = h || rnd(3) ? f : C.attDateAdd(f, rnd(4));
      var lv = { type: t, from: f, to: to, half: h, note: 'سبب' }, res = [[C, a], [O, b]].map(function (x) {
        try { var l = x[0].attCheckLeave({ emp: x[1].employees()[0], leave: lv, settings: {}, leaves: x[1].leaves(), now: NOW, byAdmin: true, byEmail: BOSS }); l.id = 'L' + j; x[1].saveLeave(l); return strip(l); } catch (e) { return e.message; }
      });
      same(res[0], res[1]); typeof res[0] === 'string' ? refused++ : saved++;
    }
    var x = month(C, a, 3), y = month(O, b, 3); same(x.e, y.e, 'report ' + i); same(x.sheet, y.sheet, 'sheet ' + i);
    same(C.attLeaveBalance(a.employees()[0], a.leaves(), {}, 2026, C.attWorkedMap(log, a.employees(), {}, a.leaves())[ME]), O.attLeaveBalance(b.employees()[0], b.leaves(), {}, 2026, O.attWorkedMap(log, b.employees(), {}, b.leaves())[ME]));
    same(C.attDayBoard(log, a.employees(), {}, f, a.leaves()), O.attDayBoard(log, b.employees(), {}, f, b.leaves()));
  }
  assert.ok(saved > 3000 && refused > 100); console.log('  1500 شهر، ' + saved + ' إجازة اتسجّلت و' + refused + ' اترفضت، من غير أي فرق');
});

// ---------- السيرفر ----------
if (server) {
  var code = fs.readFileSync(server, 'utf8').replace(/\r\n/g, '\n');
  ok('السيرفر: قواعد الحضور نفس attend-core.js حرف بحرف', function () { assert.ok(code.slice(-coreSrc.replace(/\r\n/g, '\n').length - 5).trim().endsWith(coreSrc.replace(/\r\n/g, '\n').trim())); });
  var S = load(code);
  /** store_ الحقيقي بتاع السيرفر للإجازات، على صفوف في الذاكرة بدل الشيت. */
  var sheetStore = function () {
    var st = mem(), rows = [];
    S.PropertiesService = { getScriptProperties: function () { return { getProperty: function () { return ''; } }; } }; S.Session = { getEffectiveUser: function () { return { getEmail: function () { return ''; } }; } };
    S.rows_ = function (k) { assert.strictEqual(k, 'leaves'); return rows; }; S.upsert_ = function (k, key, v) { assert.strictEqual(k, 'leaves'); var i = rows.map(function (r) { return r[0]; }).indexOf(key); if (i >= 0) rows[i] = v; else rows.push(v); };
    vm.runInContext('str_ = function (v) { return String(v == null ? "" : v); }; stamp_ = str_;', S);
    var real = S.store_(); st.leaves = real.leaves; st.saveLeave = real.saveLeave; st.rows = rows; return st;
  };
  quarterSuite(S, 'السيرفر والشيت: ', sheetStore);
  ok('السيرفر والشيت: عمود «نص اليوم» فيه ربع يوم، والنصين زي ما هما', function () {
    var st = sheetStore(); ask(S, st, { from: '2026-12-21' }); ask(S, st, { type: 'casual', from: '2026-12-22', half: 'am' }); ask(S, st, { type: 'casual', from: '2026-12-23', half: 'pm' }); ask(S, st, { from: '2026-12-24', half: '' });
    same(st.rows.map(function (r) { return [r[3], r[6], r[28]]; }), [['عذر تأخير', 0.25, 'ربع يوم'], ['عارضة', 0.5, 'الصبح'], ['عارضة', 0.5, 'آخر اليوم'], ['عذر تأخير', 1, '']]);
    same(st.leaves().map(function (l) { return l.half; }), ['q1', 'am', 'pm', '']);
  });
}
console.log('كله تمام: ' + n);
