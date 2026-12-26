/**
 * node tools/test-coding.js [قاعدة المقارنة]
 * 1) المشروعات العادية: نفس نتيجة coding.js القديم بالظبط (نسخة feecc51 من git) على آلاف العمليات العشوائية.
 * 2) مشروع بأكواد البلان (verbatim): الكود زي ما هو، والعلاقات من الحقول.
 */
var vm = require('vm'), fs = require('fs'), path = require('path'), cp = require('child_process'), assert = require('assert');
var root = path.join(__dirname, '..'), base = process.argv[2] || 'feecc51';
function load(src) {
  var c = { console: console }; vm.createContext(c);
  vm.runInContext('var __n=0; Date.now=function(){return 1e12+(__n++)}; Math.random=function(){return 0.5};\n' + src, c);
  return c;
}
var oldC = load(cp.execFileSync('git', ['show', base + ':coding.js'], { cwd: root, encoding: 'utf8' }));
var newC = load(fs.readFileSync(path.join(root, 'coding.js'), 'utf8'));
var seed = 7; function rnd(n) { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; }
function pick(a) { return a[rnd(a.length)]; }
function copy(o) { return JSON.parse(JSON.stringify(o)); }

// ---------- 1) قديم ضد جديد ----------
var LV = ['GF', 'FF', 'B1', 'ST', 'gf', 'GF-R', ''], compared = 0, okCount = 0, errCount = 0, codes = 0;
function item(p) {
  var sp = p.rows.filter(function (r) { return r.kind === 'space'; }).map(function (r) { return r.code; }).concat('GF01', 'FF02', 'GF-R01', '');
  var locs = sp.concat(p.rows.filter(function (r) { return r.kind === 'zone'; }).map(function (r) { return r.code; }));
  var it = { kind: pick(['space', 'space', 'zone', 'W', 'D', 'D', 'WL', 'WL', 'CL', 'FL', 'SKYLIGHT', 'XX']) };
  if (rnd(3)) it.id = p.rows.length && !rnd(3) ? pick(p.rows).id : 'r' + rnd(400);
  if (it.kind === 'space') { it.level = pick(LV); it.number = pick([1, 2, 3, 12, 0, undefined]); it.usage = 'صالة'; }
  else { it.space = pick(sp); it.zone = pick(['', '', '', 'A', 'B', 'a', 'AB']); }
  if ('WL FL CL'.indexOf(it.kind) >= 0) it.number = pick([1, 2, 3, 4, undefined, undefined]);
  if (it.kind === 'W' || it.kind === 'D') { it.type = pick([1, 2, 3, undefined]); it.approved_serial = pick([undefined, undefined, 5, '007']); }
  if (it.kind === 'D') { it.opens_into = pick(locs); it.adjacent = pick(locs); }
  if (!rnd(8)) it.pending = 'مش محسوم';
  if (!rnd(5)) it.code = pick(['GF01', 'GF-R01', 'gf01', 'D01-GF01-001']);
  if (!rnd(6)) it.status = pick(['مقترح', 'proposed', 'ok']);
  if (!rnd(9)) it.poly = [[0, 0], [1, 0], [1, 1.234]];
  return copy(it);
}
function call(name, ps, args) {
  var r = [oldC, newC].map(function (c, i) {
    try { var v = c[name].apply(null, [ps[i]].concat(copy(args))); return { v: v === undefined ? null : copy(v) }; } catch (e) { return { e: e.message }; }
  });
  assert.deepStrictEqual(r[1], r[0]); compared++; if (r[0].e) errCount++; else okCount++;
}
for (var run = 0; run < 400; run++) {
  var ps = [0, 1].map(function () { return { building: 'B01', levels: [{ code: 'GF' }, { code: 'FF' }], rows: [], types: { W: [{ type: 1 }], D: [] } }; });
  for (var s = 0; s < 40; s++) {
    var op = rnd(10);
    if (op < 5) call('upsertRow_', ps, [item(ps[0])]);
    else if (op < 7) call('computeCode_', ps, [item(ps[0])]);
    else if (op === 7) { call('nextWallNumber_', ps, [pick(['GF01', 'FF02']), pick(['', 'A'])]); call('nextTypeNumber_', ps, ['D']); call('nextSerial_', ps, ['W', 1]); }
    else if (op === 8) call('applySpacesToProject_', ps, [pick(['GF', 'FF']), [{ number: 1 + rnd(5), usage: 'غرفة', zones: pick([[], ['A', 'B']]), walls: [{ number: 1, zone: '', orientation: 'شمال' }, { number: 2, zone: 'A' }] }]]);
    else {
      var rows = []; for (var k = 0; k < 6; k++) rows.push(item(ps[0]));
      var res = [oldC, newC].map(function (c, i) { try { return copy(c.importBatchRows_(ps[i], { building: 'B01', rows: copy(rows) })); } catch (e) { return { e: e.message }; } });
      delete res[1].dups; (res[1].results || []).forEach(function (x) { delete x.proposed; }); // إضافات المعاينة بس
      assert.deepStrictEqual(res[1], res[0]); compared++;
    }
    assert.deepStrictEqual(copy(ps[1].rows), copy(ps[0].rows));
  }
  codes += ps[0].rows.filter(function (r) { return r.code; }).length;
}
console.log('OK old = new: ' + compared + ' comparisons (' + okCount + ' accepted, ' + errCount + ' refused, the rest are batch imports), ' + codes + ' coded rows identical');

// ---------- 2) أكواد البلان ----------
var N = 0, C = newC;
function eq(a, b, m) { assert.deepStrictEqual(copy(a === undefined ? null : a), b, m); N++; }
function bad(fn, re) { assert.throws(fn, function (e) { return re.test(e.message); }); N++; }
function proj() {
  var p = { building: 'B01', verbatim: true, levels: [], rows: [], types: { W: [], D: [] } };
  var r = C.importBatchRows_(p, { codes: 'verbatim', rows: [
    { id: 's1', kind: 'space', code: 'GF-R01', level: 'GF' }, { id: 's2', kind: 'space', code: 'GF-R11a', level: 'GF' }, { id: 's3', kind: 'space', code: 'T01-GF-R09', level: 'GF' },
    { id: 's4', kind: 'space', code: 'FF-R12-A', level: 'FF' }, { id: 's5', kind: 'space', code: 'ST01', level: 'ST' },
    { id: 'w1', kind: 'WL', code: 'WL01-GF-R01', space: 'GF-R01', number: 1 }, { id: 'w2', kind: 'WL', code: 'WL02-GF-R01', space: 'GF-R01', number: 2 },
    { id: 'd1', kind: 'D', code: 'D1-GF-R01', opens_into: 'GF-R01', adjacent: 'GF-R11a' }, { id: 'd2', kind: 'D', code: 'D1-T01-GF-R09', opens_into: 'T01-GF-R09' },
    { id: 'd3', kind: 'D', code: 'D1-FF-R12', level: 'FF', status: 'مقترح' },
    { id: 'k1', kind: 'SKYLIGHT', code: 'SKYLIGHT01', level: 'RF', status: 'مقترح' }, { id: 'k2', kind: 'SKYLIGHT', code: 'SKYLIGHT14', level: 'RF', space: 'FF-R12-A' }] });
  eq(r.errors, []); return p;
}
function row(p, c) { return C.findRowByCode_(p, c); }
var p = proj();
eq(p.rows.map(function (r) { return r.code; }).sort(), ['D1-FF-R12', 'D1-GF-R01', 'D1-T01-GF-R09', 'FF-R12-A', 'GF-R01', 'GF-R11a', 'SKYLIGHT01', 'SKYLIGHT14', 'ST01', 'T01-GF-R09', 'WL01-GF-R01', 'WL02-GF-R01']);
eq([row(p, 'D1-T01-GF-R09').space, row(p, 'D1-T01-GF-R09').level], ['T01-GF-R09', 'GF']);
eq([row(p, 'D1-FF-R12').space || '', row(p, 'D1-FF-R12').level, C.isProposed_(row(p, 'D1-FF-R12'))], ['', 'FF', true]);
eq(row(p, 'SKYLIGHT14').level, 'RF');
// حوائط وأرضيات وأسقف جديدة لفراغين مختلفين (كانت بتترفض)
eq(C.nextWallNumber_(p, 'GF-R01', ''), 3); eq(C.nextWallNumber_(p, 'GF-R11a', ''), 1);
function add(it) { return C.upsertRow_(p, it).code; }
eq(add({ kind: 'WL', space: 'GF-R01', number: 3 }), 'WL03-GF-R01'); eq(add({ kind: 'WL', space: 'GF-R11a', number: 1 }), 'WL01-GF-R11a');
eq(add({ kind: 'FL', space: 'GF-R01' }), 'FL-GF-R01'); eq(add({ kind: 'FL', space: 'GF-R11a' }), 'FL-GF-R11a'); eq(add({ kind: 'CL', space: 'GF-R01' }), 'CL-GF-R01'); eq(add({ kind: 'CL', space: 'T01-GF-R09' }), 'CL-T01-GF-R09');
eq(add({ kind: 'D', opens_into: 'GF-R01' }), 'D2-GF-R01'); eq(add({ kind: 'W', space: 'GF-R01' }), 'W1-GF-R01'); eq(add({ kind: 'SKYLIGHT', level: 'RF' }), 'SKYLIGHT15');
eq(add({ kind: 'SKYLIGHT', level: 'RF', space: 'FF-R12-A', code: 'SKYLIGHT20' }), 'SKYLIGHT20');
bad(function () { add({ kind: 'CL', space: 'GF-R01' }); }, /مستخدم قبل كده: CL-GF-R01/);
bad(function () { add({ kind: 'WL', space: 'GF-R01', number: 1 }); }, /مستخدم قبل كده: WL01-GF-R01/);
// التعديل بيحافظ على الكود
eq(C.importBatchRows_(p, [{ code: 'GF-R01', usage: 'المدخل' }]).errors, []); eq([row(p, 'GF-R01').usage, row(p, 'GF-R01').id], ['المدخل', 's1']);
eq(C.upsertRow_(p, { id: 'd3', status: 'معتمد', opens_into: 'FF-R12-A' }).space, 'FF-R12-A'); eq(C.isProposed_(row(p, 'D1-FF-R12')), false);
bad(function () { add({ id: 's1', code: 'GF-R99' }); }, /هيغيّر الكود/);
// الرفض
bad(function () { add({ kind: 'space', level: 'GF' }); }, /اكتب الكود/);
['GF R01', "GF-R01'", 'GF/R01', '<b>', 'غرفة', '-GF', 'GF.', 'constructor'].forEach(function (c) { bad(function () { add({ kind: 'space', level: 'GF', code: c }); }, /حروف مش مسموحة/); });
bad(function () { add({ kind: 'space', level: 'GF', code: 'GF-R11A' }); }, /مستخدم قبل كده: GF-R11a/);
bad(function () { add({ kind: 'D', code: 'D9', opens_into: 'GF-R77' }); }, /مش موجود/); bad(function () { add({ kind: 'WL', code: 'WLx', level: 'GF' }); }, /حدد الفراغ/);
bad(function () { add({ kind: 'WL', code: 'WL09-GF-R01', space: 'GF-R01', level: 'FF' }); }, /غير دور الفراغ/);
var r = C.importBatchRows_(proj(), [{ kind: 'space', level: 'GF', code: 'GF-R50' }, { kind: 'space', level: 'GF', code: 'GF-R50' }]);
eq([r.errors.length, r.dups, r.results.length], [1, [{ code: 'GF-R50', n: 2 }], 0]);
eq(C.importBatchRows_(proj(), [{ id: 'zz', kind: 'space', level: 'GF', code: 'GF-R01' }]).errors.length, 1);
eq(C.importBatchRows_(proj(), [{ id: 'zz', kind: 'space', level: 'GF' }]).errors.length, 1);
bad(function () { C.importBatchRows_({ rows: [] }, { codes: 'verbatim', rows: [] }); }, /أكواد البلان/);
// زون بكود بنص البلان
eq(add({ kind: 'zone', space: 'GF-R11a', zone: 'z1', code: 'GF-R11a/z1'.replace('/', '-') }), 'GF-R11a-z1'); eq(add({ kind: 'D', opens_into: 'GF-R11a-z1' }), 'D1-GF-R11a-z1');
// الرجوع للترقيم العادي
eq(C.canLeaveVerbatim_(p), false); eq(C.canLeaveVerbatim_({ verbatim: true, rows: [], types: {} }), true);
var g = { building: 'B01', levels: [], rows: [], types: {} }; C.applySpacesToProject_(g, 'GF', [{ number: 1, walls: [{ number: 1 }] }]); g.verbatim = true; eq(C.canLeaveVerbatim_(g), true);
// المشروع العادي: تنبيه الدمج
r = C.importBatchRows_({ rows: [], types: {} }, [{ id: 'a', kind: 'space', level: 'GF', number: 1 }, { id: 'b', kind: 'space', level: 'GF', number: 1 }]); eq(r.dups, [{ code: 'GF01', n: 2 }]);
console.log('OK verbatim: ' + N + ' checks');
