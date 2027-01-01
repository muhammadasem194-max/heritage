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
function month(E, st, m, so) {
  m = m || MONTH; var set = E.attSettings(st.settings()); set.siteHours = E.attSiteHours(st.sites());
  var rep = E.attMonthReport(st.recs(m + '-01', m + '-31'), st.employees(), set, m, TODAY, st.leaves()), e = rep.employees[0];
  return { e: e, sheet: E.attSheet(e, m, TODAY, rep.settings, Object.assign({ balance: 21 }, so)) };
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
    same(noAny(month(E, st)), JSON.stringify(month(O, st)));
  });
  ok(tag + 'مأمورية قديمة متوافق عليها (اتطلبت قبل يوم النشر) فيها جمعة بعد يوم النشر: من غير يوم زيادة، زي الأول بالظبط', function () {
    var st = mem({ skip: ['2027-01-07', '2027-01-09'] });
    st.saveLeave({ id: 'LOLD1', email: ME, name: 'موظف', type: 'mission', from: '2027-01-07', to: '2027-01-09', days: 2, salaryDays: 0, half: '', note: 'x', status: 'approved', requested: '2026-12-30 09:00', by: '', decided: '2026-12-30 10:00', reply: '' });
    var m = month(E, st), x = nums(m); assert.strictEqual(x.extra, base.extra); assert.strictEqual(x.mission, 2); assert.strictEqual(x.salary, base.salary);
    assert.strictEqual(JSON.stringify(m), JSON.stringify(month(O, st)));
  });
  var SAT = '2027-01-09', plan = { sat: [SAT, '2027-01-23'] };
  ok(tag + 'سبت إجازته من خطة السبت المعتمدة، مأمورية من غير حضور: يوم زيادة واحد زي الجمعة', function () {
    var b = nums(month(E, mem({ skip: [SAT] }), null, plan)), st = mem({ skip: [SAT] }), r = ask(E, st, SAT); decide(E, st, r.id, 'approved', SAT);
    var m = month(E, st, null, plan), x = nums(m); same(x, plus(b, { extra: 1, free: -1, absent: -1, mission: 1 })); // من غير المأمورية: سبت الخطة يوم عمل في التقرير (غياب) وإجازة في الشيت (free)
    assert.ok(row(m, SAT).note.join(' ').indexOf('مأمورية في سبت إجازته (خطة السبت): يوم زيادة') >= 0); assert.strictEqual(row(m, SAT).absent, false);
  });
  ok(tag + 'سبت خطة السبت، مأمورية وحضر: برضه يوم زيادة واحد بس', function () {
    var b = nums(month(E, mem(), null, plan)), st = mem(), r = ask(E, st, SAT); decide(E, st, r.id, 'approved', SAT);
    var m = month(E, st, null, plan); same(nums(m), plus(b, { mission: 1 })); assert.strictEqual(nums(m).extra, nums(month(E, mem({ skip: [SAT] }), null, plan)).extra + 1);
    assert.ok(row(m, SAT).note.join(' ').indexOf('مأمورية في سبت إجازته (خطة السبت) وحضر: يوم زيادة') >= 0);
  });
  ok(tag + 'سبت خطة السبت ومأمورية قديمة (اتطلبت قبل يوم النشر): زي الأول، من غير يوم زيادة', function () {
    var st = mem({ skip: [SAT] }); st.saveLeave({ id: 'LOLD2', email: ME, name: 'موظف', type: 'mission', from: SAT, to: SAT, days: 1, salaryDays: 0, half: '', note: 'x', status: 'approved', requested: '2026-12-31 09:00', by: '', decided: '', reply: '' });
    assert.strictEqual(JSON.stringify(month(E, st, null, plan)), JSON.stringify(month(O, st, null, plan)));
  });
  ok(tag + 'الإدارة الهندسية من غير خطة معتمدة (السبتين): مأمورية السبت يوم مأمورية عادي زي الأول، ومش بتاخد سبت من السبتين', function () {
    var skip = [SAT, '2027-01-16', '2027-01-23'], st = mem({ skip: skip }), r = ask(E, st, SAT); decide(E, st, r.id, 'approved', SAT);
    var m = month(E, st, null, { eng: true }), o = month(O, st, null, { eng: true });
    same(nums(m), nums(o)); assert.strictEqual(noAny(m.sheet), JSON.stringify(o.sheet)); assert.strictEqual(row(m, SAT).off, 'free');
    ['2027-01-16', '2027-01-23'].forEach(function (d) { assert.strictEqual(row(m, d).off, 'free'); });
  });
  var JAN1 = '2027-01-01';
  ok(tag + 'جمعة 1/1 (قرار الإدارة): مأمورية اتطلبت النهارده أو لحد 7 أيام بعدها = يوم زيادة واحد مدفوع', function () {
    [[JAN1, '20:00'], ['2027-01-02', '00:30'], ['2027-01-08', '09:00']].forEach(function (w) {
      var st = mem(), r = E.attHandle(st, ME, 'leaveRequest', { leave: { type: 'mission', from: JAN1, to: JAN1, note: 'مأمورية وهمية' } }, { date: w[0], time: w[1], mins: 0, iso: '' }, EX);
      assert.strictEqual(r.days, 1, w[0]); assert.strictEqual(st.leaves()[0].requested, w[0] + ' ' + w[1]);
      same(nums(month(E, st)), base, 'قبل الموافقة ما يتغيّرش حاجة');
      decide(E, st, r.id, 'approved', w[0]); var m = month(E, st);
      same(nums(m), plus(base, { extra: 1, extraDays: 1, mission: 1 }), w[0]);
      assert.ok(row(m, JAN1).note.join(' ').indexOf('مأمورية في يوم إجازة: يوم زيادة') >= 0); assert.strictEqual(row(m, JAN1).absent, false);
    });
    assert.throws(function () { E.attHandle(mem(), ME, 'leaveRequest', { leave: { type: 'mission', from: JAN1, to: JAN1, note: 'x' } }, at('2027-01-09'), EX); }, /7 أيام/, 'بعد 7 أيام: القاعدة العادية');
  });
  ok(tag + 'جمعة 1/1: مأمورية من الخميس 31/12 للسبت 2/1 اتطلبت 1/1 = 3 أيام، والجمعة يوم زيادة', function () {
    var st = mem({ skip: ['2027-01-02'] }), r = E.attHandle(st, ME, 'leaveRequest', { leave: { type: 'mission', from: '2026-12-31', to: '2027-01-02', note: 'x' } }, at(JAN1), EX);
    assert.strictEqual(r.days, 3); decide(E, st, r.id, 'approved', JAN1);
    var x = nums(month(E, st)); assert.strictEqual(x.extra, base.extra + 1); assert.strictEqual(x.mission, 2); assert.strictEqual(x.absent, base.absent); assert.strictEqual(x.salary, base.salary);
  });
  ok(tag + 'مأموريات متوافق عليها اتطلبت في ديسمبر (لحد 31/12 23:59) وبتغطي 1/1: زي الأول بالظبط، من غير يوم زيادة', function () {
    [['2026-12-20 10:00', JAN1, JAN1], ['2026-12-31 23:59', '2026-12-31', '2027-01-02'], ['2026-12-28 09:00', '2026-12-30', '2027-01-03']].forEach(function (c, i) {
      var st = mem({ skip: ['2027-01-02', '2027-01-03'] });
      st.saveLeave({ id: 'LDEC' + i, email: ME, name: 'موظف', type: 'mission', from: c[1], to: c[2], days: E.attWorkDays(c[1], c[2], {}).length, salaryDays: 0, half: '', note: 'x', status: 'approved', requested: c[0], by: '', decided: c[0], reply: '' });
      var m = month(E, st); assert.strictEqual(JSON.stringify(m), JSON.stringify(month(O, st)), c[0]);
      assert.strictEqual(nums(m).extra, nums(month(E, mem({ skip: ['2027-01-02', '2027-01-03'] }))).extra, 'مفيش يوم زيادة ' + c[0]);
      assert.strictEqual(E.attMissionAny(st.leaves()[0]), false);
    });
  });
}

ok('attLeaveDays: المأمورية بكل أيامها من ATT_MISSION_ANY_FROM، والباقي أيام عمل بس', function () {
  var st = { holidays: [{ from: HOL, to: HOL, title: 'عيد' }] }, NEW = '2027-01-05 10:00';
  assert.strictEqual(C.ATT_MISSION_ANY_FROM, '2027-01-01');
  assert.strictEqual(C.attLeaveDays({ type: 'mission', from: '2027-01-07', to: '2027-01-09', requested: NEW }, st).length, 3);
  assert.strictEqual(C.attLeaveDays({ type: 'mission', from: '2027-01-07', to: '2027-01-09', requested: '2026-12-31 23:59' }, st).length, 2, 'اتطلبت قبل 1/1: أيام العمل بس');
  assert.strictEqual(C.attLeaveDays({ type: 'mission', from: '2027-01-07', to: '2027-01-09' }, st).length, 2, 'من غير تاريخ طلب: القديم');
  assert.strictEqual(C.attLeaveDays({ type: 'mission', from: '2026-12-25', to: '2026-12-25', requested: NEW }, st).length, 0, 'جمعة قبل 1/1: القديم');
  assert.strictEqual(C.attLeaveDays({ type: 'mission', from: '2027-01-01', to: '2027-01-01', requested: NEW }, st).length, 1, 'جمعة 1/1 بتتحسب');
  assert.strictEqual(C.attLeaveDays({ type: 'annual', from: '2027-01-07', to: '2027-01-09' }, st).length, 2);
  assert.strictEqual(C.attLeaveDays({ type: 'mission', from: HOL, to: HOL, requested: NEW }, st).length, 1);
  assert.strictEqual(C.attLeaveDays({ type: 'mission', from: '2026-12-24', to: '2026-12-26', requested: NEW }, st).length, 2, 'قبل التاريخ: زي القديم');
  assert.throws(function () { C.attCheckLeave({ emp: { email: ME, name: 'x', active: true }, leave: { type: 'mission', from: '2026-12-25', to: '2026-12-25', note: 'x' }, settings: {}, leaves: [], now: at('2026-12-25'), byAdmin: true }); }, /إجازات أسبوعية/);
  var chk = function (from, to, now) { return C.attCheckLeave({ emp: { email: ME, name: 'x', active: true }, leave: { type: 'mission', from: from, to: to, note: 'x' }, settings: {}, leaves: [], now: at(now), byAdmin: true }); };
  assert.throws(function () { chk('2026-12-25', '2026-12-25', '2027-01-01'); }, /إجازات أسبوعية/, 'جمعة قبل 1/1: زي القديم');
  assert.strictEqual(chk('2027-01-01', '2027-01-01', '2027-01-02').days, 1, 'جمعة 1/1 اتطلبت 2/1: يوم');
  // 95 يوم بالتقويم و82 يوم عمل: الحد (90) بأيام العمل زي الأول، والأيام بكل الأيام من يوم النشر
  var long = chk('2027-01-02', '2027-04-06', '2027-01-02'); assert.strictEqual(C.attWorkDays('2027-01-02', '2027-04-06', {}).length, 82); assert.strictEqual(long.days, 95);
  assert.throws(function () { chk('2027-01-02', '2027-04-25', '2027-01-02'); }, /طويلة/, 'أكتر من 90 يوم عمل (وأقل من 120 يوم بالتقويم)');
  assert.ok(C.attWorkDays('2027-01-02', '2027-04-25', {}).length > 90);
});
ok('التطبيق: عدد الأيام في الفورم وسطر الموافقة', function () {
  var L = load(coreSrc + '\n' + fs.readFileSync(path.join(root, 'attend-leaves.js'), 'utf8') + '\nvar A = { me: { settings: {}, now: { date: "2027-01-05" } } };');
  assert.strictEqual(L.lvDays('2027-01-07', '2027-01-09', 'mission'), 3); assert.strictEqual(L.lvDays('2027-01-07', '2027-01-09', 'annual'), 2);
  assert.strictEqual(L.lvDays('2027-01-08', '2027-01-08', 'mission'), 1); assert.strictEqual(L.lvDays('2027-01-08', '2027-01-08', 'casual'), 0);
  var R = '2027-01-05 10:00';
  assert.strictEqual(L.lvMisOff({ type: 'mission', from: '2027-01-07', to: '2027-01-16', email: ME, requested: R }, {}), 2);
  assert.ok(/فيها<\/span> <b>2<\/b> <span>يوم إجازة/.test(L.lvMisOffHtml({ type: 'mission', from: '2027-01-07', to: '2027-01-16', email: ME, requested: R })));
  assert.strictEqual(L.lvMisOffHtml({ type: 'mission', from: '2027-01-07', to: '2027-01-16', email: ME, requested: '2026-12-30 10:00' }), '', 'طلب قديم: مفيش تحذير');
  assert.strictEqual(L.lvMisOffHtml({ type: 'mission', from: '2027-01-11', to: '2027-01-12', email: ME, requested: R }), '');
  assert.strictEqual(L.lvMisOffHtml({ type: 'annual', from: '2027-01-07', to: '2027-01-16', email: ME, requested: R }), '');
});

/** شهر عشوائي: إجازات متوافق عليها من كل الأنواع، والمأمورية في أيام العمل بس، إلا لو off = true (قبل التاريخ الجديد). */
function rnd(seed) { return function () { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; }
function randomMonth(m, seed, off, req) {
  var R = rnd(seed), days = C.attMonthDays(m), set = { holidays: [{ from: m + '-14', to: m + '-14', title: 'عيد' }] }, log = [], leaves = [], k = 0;
  var work = days.filter(function (d) { return C.attWorkDays(d, d, set).length; });
  days.forEach(function (d) { var x = R(); if (x < 0.75) log = log.concat(punch(d, ['07:55', '08:10', '08:40', '09:30'][Math.floor(R() * 4)], ['16:30', '17:00', '18:30'][Math.floor(R() * 3)])); });
  ['annual', 'casual', 'sick', 'unpaid', 'mission', 'mission', 'excuse', 'casual'].forEach(function (t) {
    var i = Math.floor(R() * (work.length - 3)), from = work[i], to = t === 'excuse' ? from : work[i + Math.floor(R() * 3)];
    if (t === 'mission' && !off && C.attLeaveDays({ type: t, from: from, to: to, requested: req }, set).length !== C.attWorkDays(from, to, set).length) to = from;
    var half = (t === 'casual' || t === 'annual') && R() < 0.4 ? ['am', 'pm'][Math.floor(R() * 2)] : t === 'excuse' ? 'h' + (1 + Math.floor(R() * 3)) : '';
    if (half && t !== 'excuse') to = from;
    leaves.push({ id: 'R' + (k++), email: ME, name: 'موظف', type: t, from: from, to: to, days: C.attWorkDays(from, to, set).length, half: half, status: R() < 0.85 ? 'approved' : 'rejected', salaryDays: 0, requested: req || '' });
  });
  var emps = [{ email: ME, name: 'موظف', role: 'employee', sites: 'all', active: true, since: '2026-01-01', annual: 21 }];
  return function (E) {
    var s = E.attSettings(set), rep = E.attMonthReport(log, emps, s, m, TODAY, leaves), e = rep.employees[0];
    return { rep: rep, sheet: E.attSheet(e, m, TODAY, rep.settings, { balance: 21 }), bal: E.attLeaveBalance(emps[0], leaves, s, m.slice(0, 4), {}), board: E.attDayBoard(log, emps, s, m + '-08', leaves) };
  };
}
/** من غير علامة المأمورية الجديدة (missionAny): الحاجة الوحيدة اللي بتتضاف على يوم المأمورية الجديدة. */
function noAny(o) { return JSON.stringify(o, function (k, v) { return k === 'missionAny' ? undefined : v; }); }
ok('شهور عشوائية: نفس نتيجة الكود القديم حرف بحرف (ديسمبر اللي فات، ويناير بمأموريات قديمة فيها جمعة، ويناير بمأموريات جديدة في أيام العمل بس)', function () {
  var anyFlag = 0;
  for (var i = 1; i <= 60; i++) {
    var d = randomMonth('2026-12', i * 104729, true, '2026-12-01 10:00'), jo = randomMonth('2027-01', i * 7919, true, '2026-12-31 10:00'), jn = randomMonth('2027-01', i * 7919, false, '2027-01-03 10:00');
    assert.strictEqual(JSON.stringify(d(C)), JSON.stringify(d(O)), 'ديسمبر ' + i);
    assert.strictEqual(JSON.stringify(jo(C)), JSON.stringify(jo(O)), 'يناير بمأموريات قديمة ' + i);
    var a = jn(C); if (/missionAny/.test(JSON.stringify(a))) anyFlag++;
    assert.strictEqual(noAny(a), JSON.stringify(jn(O)), 'يناير بمأموريات جديدة ' + i);
  }
  assert.ok(anyFlag > 30, 'المأموريات الجديدة موجودة فعلًا');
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
    for (var i = 1; i <= 20; i++) { var j = randomMonth('2027-01', i * 31, true, '2027-01-03 10:00'); assert.strictEqual(JSON.stringify(j(C)), JSON.stringify(j(S)), 'عشوائي ' + i); }
  });
}
console.log('كله تمام: ' + n);
