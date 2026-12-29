/**
 * node tools/test-lite-me.js
 * «me» الخفيف (شاشة الحضور): نفس الزرار وبصمات النهارده وإمبارح زي «me» الكامل بالظبط، من غير الشهر والإجازات والرصيد،
 * وبيقرا السجل من إمبارح بس. مفيش اتصال بأي حاجة حقيقية.
 */
var vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
var root = path.join(__dirname, '..');
var C = { console: console }; vm.createContext(C); vm.runInContext(fs.readFileSync(path.join(root, 'attend-core.js'), 'utf8'), C);
var ME = 'a@x.com', n = 0;
function ok(name, f) { f(); n++; console.log('✔ ' + name); }
function copy(o) { return JSON.parse(JSON.stringify(o)); }
function rec(d, t, type) { return { date: d, time: t, mins: C.attMins(t), email: ME, name: 'أحمد', type: type, siteId: 's1', siteName: 'موقع' }; }
function mem(log, shift) {
  var asked = [];
  return {
    asked: asked, owner: 'owner@x.com',
    sites: function () { return [{ id: 's1', name: 'موقع', lat: 30, lng: 31, radius: 200, active: true }]; }, settings: function () { return {}; },
    employees: function () { return [{ email: ME, name: 'أحمد', role: 'employee', sites: 'all', active: true, since: '2026-01-01', annual: 21, hours: '', shift: shift || '' }]; },
    recs: function (a, b) { asked.push([a, b]); return copy(log.filter(function (r) { return r.date >= a && r.date <= b; })); }, today: function () { return []; },
    leaves: function () { return []; }, saveLeave: function () { }, approvers: function () { return { dept: [], pm: [], hr: [], super: [] }; }, notify: function () { }
  };
}
var EX = { depts: [], deptAdmin: [], projects: [] };
var KEEP = ['email', 'name', 'role', 'employee', 'settings', 'now', 'sites', 'today', 'shift', 'last', 'lateOpen', 'noFace', 'devState'];
function pick(o) { var x = {}; KEEP.forEach(function (k) { x[k] = o[k]; }); return copy(x); }

[['12:00', ''], ['09:00', ''], ['02:00', 'night']].forEach(function (c) {
  var NOW = { date: '2026-12-28', time: c[0], mins: C.attMins(c[0]), iso: '' };
  var log = [rec('2026-12-01', '08:00', 'in'), rec('2026-12-01', '16:00', 'out'), rec('2026-12-27', '20:00', 'in'), rec('2026-12-28', '08:05', 'in')];
  ok('الساعة ' + c[0] + (c[1] ? ' (شيفت ليل)' : '') + ': نفس الزرار وبصمات النهارده واليوم المفتوح زي الكامل', function () {
    var full = C.attHandle(mem(log, c[1]), ME, 'me', {}, NOW, EX), st = mem(log, c[1]), lite = C.attHandle(st, ME, 'me', { lite: 1 }, NOW, EX);
    assert.deepStrictEqual(pick(lite), pick(full));
    assert.ok(full.month && full.balance && !full.lite, 'الكامل فيه الشهر والرصيد');
    assert.strictEqual(lite.lite, true); assert.strictEqual(lite.month, null); assert.strictEqual(lite.balance, null); assert.deepStrictEqual(copy(lite.leaves), []);
    assert.deepStrictEqual(st.asked, [['2026-12-27', '2026-12-28']], 'بيقرا من إمبارح بس');
  });
});
ok('حساب مش موظف: lite ما بيغيّرش حاجة', function () {
  var NOW = { date: '2026-12-28', time: '12:00', mins: 720, iso: '' }, st = mem([]);
  st.employees = function () { return []; };
  var a = C.attHandle(st, 'z@x.com', 'me', {}, NOW, EX), b = C.attHandle(st, 'z@x.com', 'me', { lite: 1 }, NOW, EX);
  assert.deepStrictEqual(copy(a), copy(b));
});
console.log('كله تمام: ' + n);
