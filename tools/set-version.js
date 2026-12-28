/**
 * node tools/set-version.js 48
 * رقم النسخة في مكان واحد: كل ?v= في index.html و light.html، و VER في sw.js. أي ملف بيتعدّل لازم معاه رقم جديد.
 */
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), v = process.argv[2];
if (!/^\d+$/.test(v || '')) { console.error('اكتب رقم النسخة: node tools/set-version.js 48'); process.exit(1); }
[['index.html', /\?v=\d+/g, '?v=' + v], ['light.html', /\?v=\d+/g, '?v=' + v], ['sw.js', /var VER = '\d+'/, "var VER = '" + v + "'"]].forEach(function (x) {
  var p = path.join(root, x[0]), t = fs.readFileSync(p, 'utf8');
  if (!t.match(x[1])) throw new Error('مفيش رقم نسخة في ' + x[0]);
  fs.writeFileSync(p, t.replace(x[1], x[2]));
});
console.log('v' + v);
