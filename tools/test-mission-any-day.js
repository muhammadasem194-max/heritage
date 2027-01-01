/**
 * node tools/test-mission-any-day.js [مسار Code.js بتاع السيرفر] [قاعدة المقارنة]
 * المأمورية في أي يوم: مأمورية متوافق عليها في جمعة أو إجازة أسبوعية أو رسمية = يوم زيادة مدفوع (زي اللي اشتغل يوم إجازته).
 * 1) جمعة بس، وإجازة رسمية بس، وجمعة وحضر: يوم زيادة واحد. المرفوضة والملغية: ولا حاجة.
 * 2) من الخميس للسبت: 3 أيام، الخميس والسبت مأمورية عادية (من غير خصم)، والجمعة يوم زيادة.
 * 3) الشهور اللي فاتت (قبل ATT_MISSION_ANY_FROM) ومن غير مأمورية في يوم إجازة: نفس نتيجة attend-core.js القديم حرف بحرف.
 * 4) لو مسار Code.js موجود: السيرفر نفس الأرقام. بيانات وهمية بس، مفيش اتصال بأي حاجة حقيقية.
 */
var vm = require('vm'), fs = require('fs'), path = require('path'), cp = require('child_process'), assert = require('assert');
var root = path.join(__dirname, '..'), server = process.argv[2], base = process.argv[3] || '85e2858';
function load(src) { var c = { console: console }; vm.createContext(c); vm.runInContext(src, c); return c; }
function copy(o) { return JSON.parse(JSON.stringify(o)); }
function same(a, b, m) { assert.deepStrictEqual(copy(a), copy(b), m || 'فرق: ' + JSON.stringify([a, b]).slice(0, 900)); }
var coreSrc = fs.readFileSync(path.join(root, 'attend-core.js'), 'utf8');
var C = load(coreSrc), O = load(cp.execFileSync('git', ['show', base + ':attend-core.js'], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }));
var ME = 'a@x.com', BOSS = 'boss@x.com', MONTH = '2027-01', TODAY = '2027-02-01', n = 0;
function ok(name, f) { f(); n++; console.log('✔ ' + name); }
var HOL = '2027-01-19'; // إجازة رسمية وهمية يوم ثلاث

function punch(d, i, o) {
  return [['in', i], ['out', o]].map(function (x) { return { date: d, time: x[1], mins: C.attMins(x[1]), email: ME, name: 'موظف', type: x[0], siteId: 's1', siteName: 'موقع' }; });
}
/** مخزن في الذاكرة زي ?mock=1، وحضور كامل في كل أيام العمل ما عدا skip. */
function mem(o) {
  o = o || {};
  var d = { log: [], leaves: [], mails: [], emp: { email: ME, name: 'موظف', role: 'employee', sites: 'all', active: true, since: '2026-01-01', annual: 21, hours: '', shift: '' } };
  var set = { holidays: o.hol ? [{ from: HOL, to: HOL, title: 'عيد' }] : [] };
  C.attMonthDays(MONTH).forEach(function (x) { if (C.attWorkDays(x, x, set).length && (o.skip || []).indexOf(x) < 0) d.log = d.log.concat(punch(x, '08:00', '17:00')); });
  (o.extra || []).forEach(function (x) { d.log = d.log.concat(punch(x, '09:00', '14:00')); });
  return { d: d, owner: 'owner@x.com', sites: function () { return [{ id: 's1', name: 'موقع', lat: 30, lng: 31, active: true }]; }, settings: function () { return copy(set); },
    employees: function () { return [copy(d.emp), { email: BOSS, name: 'المدير', role: 'employee', sites: 'all', active: true, since: '2026-01-01', annual: '' }]; },
    recs: function (a, b) { return d.log.filter(function (r) { return r.date >= a && r.date <= b; }); }, today: function () { return []; },
    leaves: function () { return copy(d.leaves); }, saveLeave: function (l) { l = copy(l); var i = d.leaves.map(function (x) { return x.id; }).indexOf(l.id); if (i >= 0) d.leaves[i] = l; else d.leaves.push(l); },
    approvers: function () { return { dept: [{ email: BOSS, name: 'المدير', dept: 'finance' }], pm: [], hr: [], super: [] }; }, notify: function (to, s, t) { d.mails.push(s + '\n' + t); } };
}
var EX = { depts: ['finance'], deptAdmin: [], projects: [] }, BX = { depts: ['finance'], deptAdmin: ['finance'], projects: [] };
function at(date) { return { date: date, time: '12:00', mins: 720, iso: '' }; }
function ask(E, st, from, to) { return E.attHandle(st, ME, 'leaveRequest', { leave: { type: 'mission', from: from, to: to || from, note: 'مأمورية وهمية' } }, at(from), EX); }
function decide(E, st, id, how, date) { return E.attHandle(st, BOSS, 'leaveDecide', { id: id, decision: how }, at(date), BX); }
function month(E, st, m) {
  m = m || MONTH; var set = E.attSettings(st.settings()); set.siteHours = E.attSiteHours(st.sites());
  var rep = E.attMonthReport(st.recs(m + '-01', m + '-31'), st.employees(), set, m, TODAY, st.leaves()), e = rep.employees[0];
  return { e: e, sheet: E.attSheet(e, m, TODAY, rep.settings, { balance: 21 }) };
}
function row(m, d) { return m.sheet.rows.filter(function (r) { return r.date === d; })[0]; }
/** الأرقام اللي بتروح للمرتب والتقرير. */
function nums(m) { var s = m.sheet, e = m.e; return { extra: s.extra, salary: s.salary, balance: s.balance, free: s.free, official: s.official, over: s.over, short: s.short, target: s.target, present: e.present, absent: e.absent, extraDays: e.extraDays, mission: e.leaves.mission || 0 }; }
function plus(a, d) { var o = copy(a); Object.keys(d).forEach(function (k) { o[k] += d[k]; }); return o; }

function suite(E, tag) {
  var base = nums(month(E, mem()));
  ok(tag + 'جمعة بس من غير حضور: يوم زيادة واحد مدفوع، ومفيش غياب', function () {
    var st = mem(), r = ask(E, st, '2027-01-08'); assert.strictEqual(r.days, 1);
    var p = month(E, st); same(nums(p), base, 'قبل الموافقة ما يتغيّرش حاجة');
    decide(E, st, r.id, 'approved', '2027-01-08'); assert.strictEqual(st.leaves()[0].status, 'approved');
    var m = month(E, st); same(nums(m), plus(base, { extra: 1, extraDays: 1, mission: 1 }));
    assert.ok(row(m, '2027-01-08').note.join(' ').indexOf('مأمورية في يوم إجازة: يوم زيادة') >= 0); assert.strictEqual(row(m, '2027-01-08').absent, false);
  });
  ok(tag + 'إجازة رسمية بس من غير حضور: يوم زيادة واحد', function () {
    var b = nums(month(E, mem({ hol: 1 }))), st = mem({ hol: 1 }), r = ask(E, st, HOL); assert.strictEqual(r.days, 1);
    decide(E, st, r.id, 'approved', HOL); same(nums(month(E, st)), plus(b, { extra: 1, extraDays: 1, mission: 1 }));
  });
  ok(tag + 'جمعة مأمورية وحضر نفس اليوم: يوم زيادة واحد مش اتنين', function () {
    var b = month(E, mem({ extra: ['2027-01-08'] })), st = mem({ extra: ['2027-01-08'] }), r = ask(E, st, '2027-01-08'); decide(E, st, r.id, 'approved', '2027-01-08');
    var m = month(E, st); same(nums(m), plus(nums(b), { mission: 1 })); assert.strictEqual(nums(m).extra, base.extra + 1); assert.strictEqual(nums(m).extraDays, base.extraDays + 1);
    assert.ok(row(m, '2027-01-08').note.join(' ').indexOf('مأمورية في يوم إجازة وحضر: يوم زيادة') >= 0);
  });
  ok(tag + 'مأمورية جمعة مرفوضة أو ملغية: ولا حاجة بتتضاف', function () {
    var st = mem(), r = ask(E, st, '2027-01-08'); decide(E, st, r.id, 'rejected', '2027-01-08'); same(nums(month(E, st)), base);
    var s2 = mem(), r2 = ask(E, s2, '2027-01-15'); E.attHandle(s2, ME, 'leaveCancel', { id: r2.id }, at('2027-01-15'), EX); assert.strictEqual(s2.leaves()[0].status, 'cancelled'); same(nums(month(E, s2)), base);
  });
  ok(tag + 'من الخميس للسبت: 3 أيام، الخميس والسبت مأمورية عادية من غير خصم، والجمعة يوم زيادة', function () {
    var skip = ['2027-01-07', '2027-01-09'], st = mem({ skip: skip }), r = ask(E, st, '2027-01-07', '2027-01-09'); assert.strictEqual(r.days, 3);
    decide(E, st, r.id, 'approved', '2027-01-07'); var m = month(E, st), x = nums(m);
    same({ extra: x.extra, salary: x.salary, balance: x.balance, free: x.free, absent: x.absent, mission: x.mission, extraDays: x.extraDays }, { extra: base.extra + 1, salary: base.salary, balance: base.balance, free: base.free + 2, absent: base.absent, mission: 3, extraDays: base.extraDays + 1 });
    skip.forEach(function (d) { assert.strictEqual(row(m, d).off, 'free'); assert.strictEqual(row(m, d).absent, false); });
    assert.strictEqual(E.attLeaveBalance(st.employees()[0], st.leaves(), st.settings(), '2027', {}).mission, 3);
  });
  ok(tag + 'من غير مأمورية في يوم إجازة: الطلب والحساب زي القديم', function () {
    var st = mem({ skip: ['2027-01-11', '2027-01-12'] }), r = ask(E, st, '2027-01-11', '2027-01-12'); assert.strictEqual(r.days, 2); decide(E, st, r.id, 'approved', '2027-01-11');
    same(month(E, st), month(O, st));
  });
}

ok('attLeaveDays: المأمورية بكل أيامها من ATT_MISSION_ANY_FROM، والباقي أيام عمل بس', function () {
  var st = { holidays: [{ from: HOL, to: HOL, title: 'عيد' }] };
  assert.strictEqual(C.attLeaveDays({ type: 'mission', from: '2027-01-07', to: '2027-01-09' }, st).length, 3);
  assert.strictEqual(C.attLeaveDays({ type: 'annual', from: '2027-01-07', to: '2027-01-09' }, st).length, 2);
  assert.strictEqual(C.attLeaveDays({ type: 'mission', from: HOL, to: HOL }, st).length, 1);
  assert.strictEqual(C.attLeaveDays({ type: 'mission', from: '2026-12-24', to: '2026-12-26' }, st).length, 2, 'قبل التاريخ: زي القديم');
  assert.throws(function () { C.attCheckLeave({ emp: { email: ME, name: 'x', active: true }, leave: { type: 'mission', from: '2026-12-25', to: '2026-12-25', note: 'x' }, settings: {}, leaves: [], now: at('2026-12-25'), byAdmin: true }); }, /إجازات أسبوعية/);
  assert.throws(function () { C.attCheckLeave({ emp: { email: ME, name: 'x', active: true }, leave: { type: 'mission', from: '2027-01-01', to: '2027-04-05', note: 'x' }, settings: {}, leaves: [], now: at('2027-01-01'), byAdmin: true }); }, /طويلة/);
});
ok('التطبيق: عدد الأيام في الفورم وسطر الموافقة', function () {
  var L = load(coreSrc + '\n' + fs.readFileSync(path.join(root, 'attend-leaves.js'), 'utf8') + '\nvar A = { me: { settings: {} } };');
  assert.strictEqual(L.lvDays('2027-01-07', '2027-01-09', 'mission'), 3); assert.strictEqual(L.lvDays('2027-01-07', '2027-01-09', 'annual'), 2);
  assert.strictEqual(L.lvDays('2027-01-08', '2027-01-08', 'mission'), 1); assert.strictEqual(L.lvDays('2027-01-08', '2027-01-08', 'casual'), 0);
  assert.strictEqual(L.lvMisOff({ type: 'mission', from: '2027-01-07', to: '2027-01-16', email: ME }, {}), 2);
  assert.ok(/فيها 2 يوم إجازة/.test(L.lvMisOffHtml({ type: 'mission', from: '2027-01-07', to: '2027-01-16', email: ME })));
  assert.strictEqual(L.lvMisOffHtml({ type: 'mission', from: '2027-01-11', to: '2027-01-12', email: ME }), '');
  assert.strictEqual(L.lvMisOffHtml({ type: 'annual', from: '2027-01-07', to: '2027-01-16', email: ME }), '');
});

/** شهر عشوائي: إجازات متوافق عليها من كل الأنواع، والمأمورية في أيام العمل بس، إلا لو off = true (قبل التاريخ الجديد). */
function rnd(seed) { return function () { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; }
function randomMonth(m, seed, off) {
  var R = rnd(seed), days = C.attMonthDays(m), set = { holidays: [{ from: m + '-14', to: m + '-14', title: 'عيد' }] }, log = [], leaves = [], k = 0;
  var work = days.filter(function (d) { return C.attWorkDays(d, d, set).length; });
  days.forEach(function (d) { var x = R(); if (x < 0.75) log = log.concat(punch(d, ['07:55', '08:10', '08:40', '09:30'][Math.floor(R() * 4)], ['16:30', '17:00', '18:30'][Math.floor(R() * 3)])); });
  ['annual', 'casual', 'sick', 'unpaid', 'mission', 'mission', 'excuse', 'casual'].forEach(function (t) {
    var i = Math.floor(R() * (work.length - 3)), from = work[i], to = t === 'excuse' ? from : work[i + Math.floor(R() * 3)];
    if (t === 'mission' && !off && C.attLeaveDays({ type: t, from: from, to: to }, set).length !== C.attWorkDays(from, to, set).length) to = from;
    var half = (t === 'casual' || t === 'annual') && R() < 0.4 ? ['am', 'pm'][Math.floor(R() * 2)] : t === 'excuse' ? 'h' + (1 + Math.floor(R() * 3)) : '';
    if (half && t !== 'excuse') to = from;
    leaves.push({ id: 'R' + (k++), email: ME, name: 'موظف', type: t, from: from, to: to, days: C.attWorkDays(from, to, set).length, half: half, status: R() < 0.85 ? 'approved' : 'rejected', salaryDays: 0 });
  });
  var emps = [{ email: ME, name: 'موظف', role: 'employee', sites: 'all', active: true, since: '2026-01-01', annual: 21 }];
  return function (E) {
    var s = E.attSettings(set), rep = E.attMonthReport(log, emps, s, m, TODAY, leaves), e = rep.employees[0];
    return { rep: rep, sheet: E.attSheet(e, m, TODAY, rep.settings, { balance: 21 }), bal: E.attLeaveBalance(emps[0], leaves, s, m.slice(0, 4), {}), board: E.attDayBoard(log, emps, s, m + '-08', leaves) };
  };
}
ok('شهور عشوائية: نفس نتيجة الكود القديم حرف بحرف (يناير من غير مأمورية في يوم إجازة، وديسمبر اللي فات حتى بمأموريات فيها جمعة)', function () {
  for (var i = 1; i <= 60; i++) {
    var j = randomMonth('2027-01', i * 7919, false), d = randomMonth('2026-12', i * 104729, true);
    assert.strictEqual(JSON.stringify(j(C)), JSON.stringify(j(O)), 'يناير ' + i);
    assert.strictEqual(JSON.stringify(d(C)), JSON.stringify(d(O)), 'ديسمبر ' + i);
  }
});

suite(C, 'التطبيق: ');
if (server) {
  var code = fs.readFileSync(server, 'utf8').replace(/\r\n/g, '\n');
  ok('السيرفر: قواعد الحضور نفس attend-core.js حرف بحرف', function () { assert.ok(code.trim().endsWith(coreSrc.replace(/\r\n/g, '\n').trim())); });
  var S = load(code);
  suite(S, 'السيرفر: ');
  ok('السيرفر والتطبيق: نفس الأرقام لنفس البيانات', function () {
    [['2027-01-08'], ['2027-01-07', '2027-01-09'], ['2027-01-14', '2027-01-23']].forEach(function (x) {
      var out = [C, S].map(function (E) { var st = mem({ hol: 1, extra: ['2027-01-15'] }), r = ask(E, st, x[0], x[1]); decide(E, st, r.id, 'approved', x[0]); return [r.days, month(E, st)]; });
      same(out[0], out[1]);
    });
    for (var i = 1; i <= 20; i++) { var j = randomMonth('2027-01', i * 31, true); assert.strictEqual(JSON.stringify(j(C)), JSON.stringify(j(S)), 'عشوائي ' + i); }
  });
}
console.log('كله تمام: ' + n);
