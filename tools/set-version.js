/**
 * node tools/set-version.js 49        بيكتب رقم النسخة: كل ?v= في index.html و light.html، و VER في sw.js، وبصمة كل ملف (HASH) في sw.js.
 * node tools/set-version.js check     بيتأكد بس إن البصمات مطابقة للملفات، من غير ما يغيّر حاجة.
 * لازم يبقى آخر خطوة قبل النشر: ملف اتعدّل بعده بصمته مش هتطابق، والموبايلات مش هتاخد النسخة.
 */
var crypto = require('crypto'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
/** سطر HASH لنص sw.js. get(اسم) بيرجّع محتوى الملف (Buffer). نفس حساب sum في sw.js. */
function stamp(sw, get) {
  var l = new Function('self', sw + ';return LIGHT_FILES.concat(APP_FILES)')({ addEventListener: function () { } }), h = {};
  l.concat('i18n.js').forEach(function (f) {
    f = f.split('?')[0]; var b = get(f); if (/\.(html|js|svg|webmanifest)$/.test(f)) b = Buffer.from(b.filter(function (x) { return x !== 13; }));
    h[f] = crypto.createHash('sha256').update(b).digest('hex').slice(0, 16);
  });
  if (!/^var HASH = .*;$/m.test(sw)) throw new Error('مفيش سطر HASH في sw.js');
  return sw.replace(/^var HASH = .*;$/m, function () { return 'var HASH = ' + JSON.stringify(h) + ';'; });
}
module.exports = { stamp: stamp };
if (require.main === module) {
  var v = process.argv[2], file = function (f) { return path.join(root, f); }, get = function (f) { return fs.readFileSync(file(f)); };
  if (v !== 'check' && !/^\d+$/.test(v || '')) { console.error('اكتب رقم النسخة: node tools/set-version.js 49'); process.exit(1); }
  if (v !== 'check') [['index.html', /\?v=\d+/g, '?v=' + v], ['light.html', /\?v=\d+/g, '?v=' + v], ['sw.js', /var VER = '\d+'/, "var VER = '" + v + "'"]].forEach(function (x) {
    var t = fs.readFileSync(file(x[0]), 'utf8');
    if (!t.match(x[1])) throw new Error('مفيش رقم نسخة في ' + x[0]);
    fs.writeFileSync(file(x[0]), t.replace(x[1], x[2]));
  });
  var sw = fs.readFileSync(file('sw.js'), 'utf8').replace(/\r\n/g, '\n'), now = stamp(sw, get);
  if (v === 'check') { if (now !== sw) { console.error('✘ فيه ملفات اتعدّلت بعد آخر set-version'); process.exit(1); } console.log('OK'); }
  else { fs.writeFileSync(file('sw.js'), now); console.log('v' + v); }
}
