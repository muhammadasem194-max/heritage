/**
 * قراية مقايسة العطاء من Excel أو CSV. قراية بس: من غير شاشة ولا شبكة ولا تخزين.
 * القاعدة: مفيش سعر بيدخل، ومفيش تخمين بترتيب الأعمدة، وكل صف فيه بيانات يا إما بند يا عنوان يا مكتوب برقمه وسببه.
 * محتاجة boqNorm وboqLevels وboqFix (boq.js)، وxlsxRead (xlsx.js)، وparseDelim (index.html).
 * مقايسة المشروعات ليها قراية تانية (parseBoq)، ومالهاش علاقة بالملف ده.
 */
function tnXlClean(x) { return String(x == null ? '' : x).replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, '').replace(/\s+/g, ' ').trim(); }
/** للمقارنة: من غير تشكيل ولا فرق همزات ولا تاء مربوطة ولا علامات في الآخر. «فئة» بتبقى «فءه»، فأي قاعدة تحت لازم تتكتب كده. */
function tnXlKey(x) { return boqNorm(tnXlClean(x)).replace(/ة/g, 'ه').replace(/[ؤئ]/g, 'ء').replace(/[\s:\-–—.،,]+$/, '').toLowerCase(); }
/** «١-٢» و«1 - 2.» نفس الرقم. */
function tnXlNo(x) { return tnXlClean(x).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 0x660; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 0x6F0; }).replace(/[–—−]/g, '-').replace(/\s+/g, '').replace(/[أإآ]/g, 'ا').replace(/\.+$/, '').toLowerCase(); }
var TN_XB = { 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 14: 'd', 15: 'd', 16: 'd', 17: 'd', 18: 'h', 19: 'h', 20: 'h', 21: 'h', 22: 'd', 45: 'h', 46: 'h', 47: 'h' };
/** الشكل اللي Excel بيعرضه للرقم: 1.10 المتخزن 1.1 بشكل 0.00. التاريخ بيرجع '#DATE'. */
function tnXlShow(v, f) {
  var n = +(+v).toPrecision(15); f = String(f || '').split(';')[0].replace(/"[^"]*"|\\.|\[[^\]]*\]|_.|\*./g, '');
  if (!f || /general|@/i.test(f) || /[%e]/i.test(f)) return String(n); if (/[dmyhs]/i.test(f)) return '#DATE';
  var m = /\.(0+)/.exec(f), s = m ? n.toFixed(m[1].length) : /0/.test(f) && !/\./.test(f) ? n.toFixed(0) : String(n), z = /^0+/.exec(f); if (z) while (s.split('.')[0].length < z[0].length) s = '0' + s; return s;
}
/** معلومات زيادة على كل ورقة: at = رقم الصف في Excel، off = صف مخفي، mg = الخلايا المدموجة، show = شكل الأرقام، hide = الورقة مخفية. */
function tnXlMore(g, d, sheet, styles) {
  var all = function (x, t) { return Array.prototype.slice.call(x.getElementsByTagNameNS('*', t)); }, st = styles ? new DOMParser().parseFromString(styles, 'text/xml') : null, fm = {}, xf = [];
  var col = function (s) { return s.split('').reduce(function (a, c) { return a * 26 + c.charCodeAt(0) - 64; }, 0) - 1; }, cell = function (s) { var m = /^\$?([A-Z]+)\$?(\d+)$/.exec(s); return m ? [+m[2], col(m[1])] : null; };
  if (st) { all(st, 'numFmt').forEach(function (x) { fm[x.getAttribute('numFmtId')] = x.getAttribute('formatCode'); }); xf = all(st, 'cellXfs').slice(0, 1).reduce(function (a, x) { return all(x, 'xf').map(function (y) { var i = y.getAttribute('numFmtId'); return fm[i] || TN_XB[i] || ''; }); }, []); }
  g.at = []; g.off = []; g.show = []; g.hide = /hidden/i.test(sheet.getAttribute('state') || '');
  all(d, 'row').forEach(function (row, i) {
    var sh = {}, k = -1; g.at[i] = +row.getAttribute('r') || (i ? g.at[i - 1] + 1 : 1); g.off[i] = /^(1|true)$/.test(row.getAttribute('hidden') || '') || row.getAttribute('ht') === '0'; g.show[i] = sh;
    all(row, 'c').forEach(function (c) {
      var ref = (c.getAttribute('r') || '').replace(/\d/g, ''), ty = c.getAttribute('t') || 'n', v = all(c, 'v')[0]; k = ref ? col(ref) : k + 1;
      if (ty === 'e') sh[k] = '#ERR'; else if (ty === 'n' && v && v.textContent !== '' && !isNaN(+v.textContent)) sh[k] = tnXlShow(v.textContent, xf[+c.getAttribute('s') || 0]);
    });
  });
  g.mg = all(d, 'mergeCell').map(function (x) { var p = (x.getAttribute('ref') || '').split(':'), a = cell(p[0]), b = cell(p[1] || p[0]); return a && b ? { r1: a[0], c1: a[1], r2: b[0], c2: b[1] } : null; }).filter(Boolean);
}
/** ملف ← أوراق. buf لـ xlsx، ونص لـ CSV. */
function tnXlOpen(x) {
  if (typeof x !== 'string') return xlsxRead(x, tnXlMore).then(function (l) { if (!l.length) throw new Error('الملف فاضي.'); return l; });
  if (x.indexOf('\ufffd') >= 0) return Promise.reject(new Error('الملف فيه رموز مش مفهومة. افتحه في Excel واحفظه بصيغة xlsx.'));
  x = x.replace(/^\ufeff/, ''); if (!x.trim()) return Promise.reject(new Error('الملف فاضي.'));
  var f = x.split('\n')[0], g = parseDelim(x, x.indexOf('\t') >= 0 ? '\t' : f.split(';').length > f.split(',').length ? ';' : ','); g.name = ''; g.at = g.map(function (r, i) { return i + 1; }); g.off = []; g.show = []; g.mg = []; return Promise.resolve([g]);
}

// ---------- الأعمدة ----------
/** نوع العمود من عنوانه: no title full unit qty، أو price (ما بيتقريش)، أو '' مش معروف. */
function tnXlKind(x) {
  var t = tnXlKey(x).replace(/[()\[\]«»"']/g, ' ').replace(/\s+/g, ' ').trim(); if (!t || t.length > 60) return '';
  if (/سعر|اسعار|فءه|فءات|قيمه|تكلفه|تكاليف|ثمن|صافي|مبلغ|جنيه|قرش|(^| )ج ?\.? ?م|\b(prices?|rates?|costs?|amounts?|values?|egp|usd)\b/.test(t)) return 'price';
  if (/اجمالي|جمله|مجموع|\btotal\b/.test(t)) return /كمي|\bqty\b|quantit/.test(t) ? 'qty' : 'price';
  if (/فعلي|منفذ|نسبه|انجاز|%|\b(actual|executed|done)\b/.test(t)) return '';
  if (/كمي|\bqty\b|quantit/.test(t)) return 'qty';
  if (/^(رقم|مسلسل|م|ت|#|الرقم|no\.?|item no\.?|s\.? ?\/? ?n\.?|serial.*|كود|كود البند|code)$|^رقم |^item ?(no|number|code)/.test(t)) return 'no';
  if (/^(ال)?(بند|بنود)$|^item$/.test(t)) return 'item';
  if (/وحده|\bunit\b/.test(t)) return 'unit';
  if (/بيان|وصف|توصيف|منطوق|(^| )اعمال|الاعمال|descri/.test(t)) return /كامل|\bfull\b/.test(t) ? 'full' : 'title';
  return '';
}
/** {no, title, unit, qty} من صف العناوين. dup = عمودين لنفس الحاجة. «البند» لوحدها: رقم لو مفيش رقم، ووصف لو مفيش وصف. */
function tnXlHead(r) {
  var by = {}, m = {}, dup = ''; r.forEach(function (x, i) { var k = tnXlKind(x); if (k) (by[k] = by[k] || []).push(i); });
  if (by.item) { if (!by.no) by.no = by.item; else if (!by.title && !by.full) by.title = by.item; }
  if (by.full) by.title = by.full;
  ['no', 'title', 'unit', 'qty'].forEach(function (k) { if (by[k]) { m[k] = by[k][0]; if (by[k].length > 1) dup = dup || k; } });
  return { m: m, dup: dup, full: m.no != null && m.title != null && m.qty != null, n: ['no', 'title', 'unit', 'qty'].filter(function (k) { return m[k] != null; }).length };
}
var TN_XN = { no: 'رقم البند', title: 'الوصف', unit: 'الوحدة', qty: 'الكمية' };
var TN_XTOT = /^(ال)?(اجمالي|جمله|مجموع)( |$)|^(ما قبله|ما بعده|المنقول|منقول|total|sub ?-?total|grand total)( |$)/;
var TN_XMON = /\d[\d.,٬٫]*\s*(جنيه|جنيها|ج\s?\.\s?م|egp|l\.?e\b)|(جنيه|ج\s?\.\s?م|egp)\s*\d|(سعر|فءه|بقيمه|بمبلغ|بتكلفه|ثمن)[^\d]{0,20}\d/;

/**
 * ورقة ← بنود. o = {map, first (رقم أول صف بنود في Excel) لو المستخدم حدد الأعمدة، hidden: دخّل الصفوف المخفية، fix: {رقم الصف: رقم البند الصح}}.
 * بيرجّع need لو الأعمدة محتاجة تحديد. غير كده: list (بنود وعناوين)، out [{n, why}]، err [{n, why, no}]، cnt، cols، skip.
 */
function tnXlSheet(g, o) {
  o = o || {}; var R = { need: '', list: [], out: [], err: [], cnt: { data: 0, items: 0, secs: 0, head: 0, out: 0 }, cols: [], skip: [], odd: 0, share: 0 }, hd = -1, m = o.map, idx = {}, rows = [];
  g.forEach(function (r, i) { idx[g.at[i]] = i; if (r.some(tnXlClean)) rows.push(i); });
  var fx = o.fix || {}, w = Math.max.apply(null, [0].concat(rows.slice(0, 200).map(function (i) { return g[i].length; }))), txt = function (i, c) { return i == null || !g[i] ? '' : g.show[i] && g.show[i][c] === '#ERR' ? '#ERR' : tnXlClean(g[i][c]); };
  R.width = w; R.top = rows.slice(0, 10); if (!rows.length) { R.need = 'الورقة فاضية.'; R.empty = true; return R; }
  if (!m) {
    var best = null; rows.slice(0, 60).some(function (i) { var h = tnXlHead(g[i]); if (h.full) { best = h; hd = i; return true; } });
    if (!best) { var part = rows.slice(0, 60).map(function (i) { return [i, tnXlHead(g[i])]; }).filter(function (x) { return x[1].n > 1; })[0]; R.guess = part ? part[1].m : {}; R.from = part ? g.at[part[0]] + 1 : g.at[rows[0]]; R.need = 'مفيش سطر عناوين فيه رقم البند والوصف والكمية.'; return R; }
    if (best.dup) { R.guess = best.m; R.from = g.at[hd] + 1; R.need = 'فيه أكتر من عمود عنوانه «' + TN_XN[best.dup] + '».'; return R; }
    m = best.m;
  }
  R.map = m; var first = hd >= 0 ? g.at[hd] + 1 : +o.first || 1, heads = rows.filter(function (i) { return g.at[i] < first; });
  if (hd < 0) { var hp = {}; heads.forEach(function (i) { g[i].forEach(function (x, c) { if (tnXlKind(x) === 'price') hp[c] = 1; }); }); ['no', 'title', 'unit', 'qty'].forEach(function (k) { if (m[k] != null && hp[m[k]]) R.err.push({ why: 'العمود اللي اخترته لـ«' + TN_XN[k] + '» عنوانه سعر. اختار عمود تاني.' }); }); heads.some(function (i) { if (tnXlHead(g[i]).n > 1) { hd = i; return true; } }); }
  var used = {}; ['no', 'title', 'unit', 'qty'].forEach(function (k) { if (m[k] != null) { used[m[k]] = 1; R.cols.push([k, hd >= 0 ? txt(hd, m[k]) : '', m[k]]); } });
  for (var c = 0; c < w; c++) if (!used[c]) { var ht = hd >= 0 ? txt(hd, c) : ''; if (ht) R.skip.push(ht); }
  // الخلايا المدموجة اللي بتلمس أعمدتنا
  var mg = {}, last = g.at[g.length - 1]; g.mg.forEach(function (x) { if (x.r1 === x.r2 && x.c1 === x.c2) return; Object.keys(used).forEach(function (c) { c = +c; if (c < x.c1 || c > x.c2) return; for (var r = x.r1; r <= Math.min(x.r2, last); r++) mg[r + ',' + c] = x; }); });
  var top = function (x) { return txt(idx[x.r1], x.c1); }, out = function (n, why) { R.out.push({ n: n, why: why }); R.cnt.out++; }, sec = function (n, t) { if (t.length > 6000) return out(n, 'العنوان أطول من 6000 حرف.'); R.list.push({ section: true, title: t, row: n }); R.cnt.secs++; };
  rows.forEach(function (i) {
    var n = g.at[i], v = {}, x, wide = null, cont = 0, share = false; R.cnt.data++;
    if (i === hd) { R.cnt.head++; return; } if (n < first) return out(n, 'فوق جدول البنود.');
    if (g.off[i] && !o.hidden) return out(n, 'صف مخفي في الملف.');
    var hh = tnXlHead(g[i]); if (hh.full) { if (['no', 'title', 'unit', 'qty'].every(function (k) { return hh.m[k] === m[k]; })) { R.cnt.head++; return; } R.err.push({ n: n, why: 'عناوين جدول تاني بأعمدة مختلفة. خلّي الجدولين بنفس الأعمدة، أو كل جدول في ورقة.' }); return out(n, 'عناوين جدول تاني.'); }
    ['no', 'title', 'unit', 'qty'].forEach(function (k) {
      var c = m[k]; v[k] = c == null ? '' : txt(i, c); x = c == null ? null : mg[n + ',' + c]; if (!x) return;
      if (x.c1 <= Math.min(m.no, m.title) && x.c2 >= Math.max(m.no, m.title)) { wide = x; v[k] = ''; return; }
      if (k === 'no') { if (x.r1 < n) cont = x.r1; else v.no = top(x); } else if (k === 'qty') { if (x.r2 > x.r1) { share = true; if (x.r1 < n) v.qty = ''; } } else if (!v[k]) v[k] = top(x);
    });
    if (wide) { var wt = top(wide); if (wide.r1 < n) return out(n, 'تكملة عنوان مدموج.'); if (!wt) return out(n, 'مفيش كلام في أعمدة البند.'); if (TN_XTOT.test(tnXlKey(wt))) return out(n, 'سطر إجمالي.'); if (TN_XMON.test(tnXlKey(wt))) return out(n, 'الكلام فيه مبلغ. شيله من الملف، أو ضيف السطر باليد.'); return v.unit || v.qty ? out(n, 'بند من غير رقم.') : sec(n, wt); }
    var sh = g.show[i] && m.no != null && g.show[i][m.no], letters = /[\u0621-\u064aa-z]{3}/i;
    if (sh && v.no && !cont) v.no = sh; if (fx[n]) v.no = tnXlClean(fx[n]);
    if ([v.no, v.title, v.unit, v.qty].some(function (y) { return TN_XTOT.test(tnXlKey(y)); }) && (!v.no || TN_XTOT.test(tnXlKey(v.no)))) return out(n, 'سطر إجمالي.');
    if (cont) return out(n, 'رقم البند مدموج مع صف قبله.');
    if (!v.title) { if (v.no && !v.unit && !v.qty && v.no.length > 5 && letters.test(v.no)) { if (TN_XMON.test(tnXlKey(v.no))) return out(n, 'الكلام فيه مبلغ. شيله من الملف، أو ضيف السطر باليد.'); return sec(n, v.no); } return out(n, v.no ? 'رقم من غير وصف.' : v.unit || v.qty ? 'من غير رقم ولا وصف.' : 'مفيش كلام في أعمدة البند.'); }
    if ([v.no, v.title, v.unit, v.qty].some(function (y) { return TN_XMON.test(tnXlKey(y)); })) return out(n, 'الكلام فيه مبلغ. شيله من الملف، أو ضيف السطر باليد.');
    if (!v.no) return v.unit || v.qty ? out(n, 'بند من غير رقم.') : sec(n, v.title);
    if (v.title.length > 6000 || v.no.length > 40 || v.unit.length > 40 || v.qty.length > 40) return out(n, 'كلام أطول من المسموح (الرقم والوحدة والكمية 40 حرف، والوصف 6000).');
    if (v.no === '#DATE') R.err.push({ n: n, no: '', why: 'رقم البند متسجّل في Excel كتاريخ. اكتب الرقم الصح.' }); else if (v.no === '#ERR') R.err.push({ n: n, no: '', why: 'رقم البند فيه خطأ Excel. اكتب الرقم الصح.' });
    if (/^[\d.,٠-٩\s%-]+$/.test(v.unit)) R.err.push({ n: n, why: 'الوحدة كلها أرقام. راجع الأعمدة.' }); if (v.title === '#ERR' || /^[\d.,٠-٩\s%-]+$/.test(v.title)) R.err.push({ n: n, why: 'الوصف كله أرقام. راجع الأعمدة.' });
    var q = v.qty === '#ERR' ? '' : tnXlQty(v.qty); if (share) R.share++; else if (typeof q !== 'number') R.odd++;
    R.list.push({ no: v.no, title: v.title, unit: v.unit === '#ERR' ? '' : v.unit, qty: q, row: n, share: share }); R.cnt.items++;
  });
  R.closed = R.cnt.data === R.cnt.items + R.cnt.secs + R.cnt.head + R.cnt.out; if (!R.closed) R.err.push({ why: 'عدد الصفوف ما قفلش. الملف ما ينفعش يتحفظ.' });
  if (!R.cnt.items) R.err.push({ why: 'مفيش بنود في الورقة دي.' }); if (m.unit == null) R.nounit = true;
  return tnXlTree(R, '');
}
/** الكمية رقم لو هي رقم، وإلا النص زي ما هو (مقطوعية). */
function tnXlQty(q) { var x = tnXlNo(q).replace(/[٬,]/g, '').replace('٫', '.'); return /^\d+(\.\d+)?(e[+-]?\d+)?$/.test(x) ? Math.round(+x * 1e4) / 1e4 : tnXlClean(q).slice(0, 40); }
/** باب كل سطر: path = الرئيسي والفرعي للمقارنة، name للعرض. */
function tnXlPaths(l) {
  var lv = boqLevels(l), a = '', b = '', an = '', bn = ''; return l.map(function (x, i) {
    if (lv[i] === 1) { a = tnXlKey(x.title); an = tnXlClean(x.title); b = bn = ''; } else if (lv[i] === 2) { b = tnXlKey(x.title); bn = tnXlClean(x.title); }
    return { lv: lv[i], main: a, path: a + '›' + b, name: an + (bn ? ' ← ' + bn : '') };
  });
}
/** بيحط اسم الورقة في العنوان الرئيسي (لو الملف فيه أكتر من ورقة بنود)، ويحسب الأبواب، ويمسك الرقم المتكرر جوه نفس الباب. */
function tnXlTree(R, sheet) {
  var l = R.list.filter(function (x) { return !x.auto; }).map(function (x) { return Object.assign({}, x, { title: x.raw || x.title }); }), S = tnXlClean(sheet).slice(0, 100); boqFix(l);
  if (S) { var lv = boqLevels(l); l.forEach(function (x, i) { if (lv[i] === 1) { x.raw = x.title; x.title = S + ' — ' + x.title; } }); if (l.length && lv[0] !== 1) l.unshift({ section: true, auto: true, title: S, lvl: 1, row: 0 }); }
  var p = tnXlPaths(l), seen = {}, any = {}; R = Object.assign({}, R, { sheet: S, restart: false, err: R.err.filter(function (e) { return !e.dup; }) });
  l.forEach(function (x, i) {
    x.lv = p[i].lv; x.path = p[i].path; x.name = p[i].name; x.main = p[i].main; if (x.section) return;
    var k = x.nk = tnXlNo(x.no), f = seen[x.path + '|' + k]; if (k[0] === '#') return;
    if (f) R.err.push({ n: x.row, no: x.no, dup: true, why: 'الرقم ده متكرر في نفس الباب، في الصفوف ' + f + '، ' + x.row + (/\.\d$/.test(k) ? '. لو الرقم المقصود ' + x.no + '0 اكتبه كده.' : '.') }); else seen[x.path + '|' + k] = x.row;
    if (any[k] != null && any[k] !== x.path) R.restart = true; any[k] = x.path;
  });
  R.list = l; return R;
}
/** نسبة الكلمات المشتركة بين وصفين. */
function tnXlNear(a, b) { var w = function (x) { return tnXlKey(x).split(/[\s،,.()\/-]+/).filter(Boolean); }, x = w(a), y = w(b), n = x.filter(function (k) { return y.indexOf(k) >= 0; }).length; return n / Math.max(x.length, y.length, 1); }
