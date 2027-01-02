/**
 * الدراسات والعطاءات: رفع تكويد اللوحات (register.json من «اديني وانا اكود») على أماكن المعاينة.
 * القاعدة (tn_codes في phase32g) بتسجّل الرفعة كلها يا إما لأ. الشاشة بتعرض كل تغيير قبل الحفظ، وما بتربطش مكان قديم ولا بتغيّر كود متسجل من نفسها، وما بتمسحش حاجة.
 * من الملف بناخد النوع والكود والمكان بس. المصادر ومسارات الملفات والحدود ما بتتسجلش.
 */
var TNK_DIR = { 'شمال': 'N', 'شمالية': 'N', N: 'N', 'شمال شرق': 'NE', 'شمال شرقي': 'NE', NE: 'NE', 'شرق': 'E', 'شرقية': 'E', E: 'E', 'جنوب شرق': 'SE', 'جنوب شرقي': 'SE', SE: 'SE', 'جنوب': 'S', 'جنوبية': 'S', S: 'S', 'جنوب غرب': 'SW', 'جنوب غربي': 'SW', SW: 'SW', 'غرب': 'W', 'غربية': 'W', W: 'W', 'شمال غرب': 'NW', 'شمال غربي': 'NW', NW: 'NW' };
var TNK_S = { WL: 'W', CL: 'C', FL: 'F', W: 'O', D: 'D', CO: 'P' }; // CO عمود: القاعدة بتقبله من phase35
function tnkCoded(c) { return tnAll(c, 'place').filter(function (p) { return p.data.ref; }); }
/** الدور زي ما القاعدة بتعرفه. اسم مش معروف بنسأل عنه، ما بنخمنش. */
function tnkLv(v) { v = String(v == null ? '' : v).trim().toUpperCase(); return v === 'GF' || v === 'G' || v === '0' ? '0' : /^(B[1-9]|M[1-9]|RF|ST)$/.test(v) ? v : /^0*[1-9][0-9]?$/.test(v) ? String(+v) : ''; }
/** بيقرا الملف. rows = اللي ينفع يتسجل، pend = اللي واقف وسببه، lv = أدوار محتاجة اختيار. */
function tnkRead(txt, link) {
  var f = null, o = { bld: '', rows: [], pend: [], lv: [] }, seen = {}, by = {}; try { f = JSON.parse(String(txt).replace(/^\ufeff/, '')); } catch (e) { }
  if (!f || !Array.isArray(f.rows) || !f.rows.length) throw new Error('ده مش ملف تكويد. اختار register.json اللي بعتته الإدارة.');
  o.bld = String(f.building || '').trim(); if (!/^[A-Za-z0-9][A-Za-z0-9_]{0,19}$/.test(o.bld)) throw new Error('كود المبنى في الملف ناقص أو فيه حروف مش مقبولة.');
  if (!f.rows.some(function (r) { return r && r.code; })) throw new Error('الملف مفيهوش أكواد. ده غالبًا ملف الدفعة، ومحتاجين register.json.');
  if (f.rows.length > 3000) throw new Error('الملف فيه أكتر من 3000 صف.');
  f.rows.forEach(function (r) { if (r && r.code && (r.kind === 'space' || r.kind === 'zone')) by[r.code] = r; });
  f.rows.forEach(function (r, i) {
    if (!r || typeof r !== 'object') throw new Error('الصف رقم ' + (i + 1) + ' مكتوب بشكل غلط.');
    var code = String(r.code || '').trim(), k = r.kind, d = null, up = '', no = function (w) { o.pend.push([code || String(r.id || ''), w]); };
    if (r.pending) return no(String(r.pending).slice(0, 200)); if (!code) return no('من غير كود'); if (r.id == null || r.id === '' || String(r.id).length > 80) return no('رقم الصف ناقص أو طويل');
    if (!/^[A-Za-z0-9]([A-Za-z0-9._-]{0,58}[A-Za-z0-9])?$/.test(code) || /^[FR]-/.test(code)) return no('الكود فيه حروف مش مقبولة');
    if (seen[code]) throw new Error('كود متكرر في الملف: ' + code); if (seen['#' + r.id]) throw new Error('صف متكرر في الملف: ' + r.id); seen[code] = seen['#' + r.id] = 1;
    if (k === 'ELV') { d = { type: 'facade', dir: TNK_DIR[String(r.orientation || '').trim().replace(/^ال/, '')] }; if (!d.dir) return no('اتجاه الواجهة مش مكتوب'); }
    else if (k === 'space' || k === 'zone') {
      var sp = k === 'zone' ? by[r.space] : r; if (!sp || sp.pending) return no('الفراغ بتاعه مش موجود في الملف'); var raw = String(sp.level == null ? '' : sp.level), lv = tnkLv(raw); d = { type: 'space', lv: lv }; if (!lv) { d.raw = raw; if (o.lv.indexOf(raw) < 0) o.lv.push(raw); } if (k === 'zone') up = r.space;
    } else if (TNK_S[k] && (k !== 'CO' || link)) {
      up = r.zone && by[r.space + r.zone] ? r.space + r.zone : r.space; if (r.zone && up === r.space && Object.keys(by).some(function (x) { return by[x].kind === 'zone' && by[x].space === r.space && by[x].zone === r.zone; })) up = Object.keys(by).filter(function (x) { return by[x].kind === 'zone' && by[x].space === r.space && by[x].zone === r.zone; })[0];
      if (!by[up]) return no('الفراغ بتاعه مش موجود في الملف'); d = { type: 'surface', s: TNK_S[k] };
    } else return no('نوع مش مدعوم في المعاينة: ' + k);
    d.ref = code; d.src = String(r.id); d.bld = o.bld; var tx = function (l) { return l.filter(function (x) { return typeof x === 'string' && x.trim(); }).map(function (x) { return x.trim(); }); }, nm = tx([r.name, r.usage, r.use]).slice(0, 1).concat(tx([r.composition])).join(' — '); if (nm) d.name = nm.slice(0, 120); // الأداة بتكتب استخدام الفراغ في usage، ووصف الأرضية في composition
    o.rows.push({ d: d, up: up, zone: k === 'zone' });
  });
  // اللي فراغه واقف بيقف معاه
  for (var more = true; more;) { more = false; var ok = {}; o.rows.forEach(function (x) { ok[x.d.ref] = 1; }); o.rows = o.rows.filter(function (x) { if (!x.up || ok[x.up]) return true; o.pend.push([x.d.ref, 'الفراغ بتاعه واقف']); more = true; return false; }); }
  if (!o.rows.length) throw new Error('مفيش ولا صف ينفع يتسجل من الملف.'); return o;
}
/** بيقارن بالمتسجل: صف بنفس المبنى ورقم الصف = نفس المكان. لو نوعه أو فراغه اختلف ما بيتطابقش لوحده. */
function tnkPlan(id, c, o) {
  var all = tnAll(c, 'place'), src = {}, code = {}, m = tniAll(id), n = function (p) { var kids = Object.keys(m).map(function (k) { return m[k]; }).filter(function (x) { return x.parent === p.id && !x.data.ref; }); return kids.reduce(function (a, x) { var y = n(x); return [a[0] + y[0] + (x.kind === 'photo'), a[1] + y[1] + (x.kind === 'damage')]; }, [0, 0]); };
  all.forEach(function (p) { if (p.data.ref && p.data.bld === o.bld) { src[p.data.src] = p; code[p.data.ref] = p; } });
  o.stop = []; o.ch = []; o.id = {}; o.rows.forEach(function (x) { var p = src[x.d.src]; x.old = p || null; x.id = p ? p.id : tnId(); o.id[x.d.ref] = x.id; });
  o.rows.forEach(function (x) {
    var p = x.old, q = code[x.d.ref];
    if (p && (p.data.type !== x.d.type || p.data.s !== x.d.s || (p.parent || '') !== (x.d.type === 'surface' ? o.id[x.up] : ''))) o.stop.push([p.data.ref, x.d.ref, 'نفس رقم الصف، بس النوع أو الفراغ اختلف']);
    else if (q && (!p || q.id !== p.id) && !o.rows.some(function (y) { return y.old && y.old.id === q.id; })) o.stop.push([q.data.ref, x.d.ref, 'الكود متسجل لمكان تاني مش موجود في الملف ده']);
    else if (p) { var lv = !('raw' in x.d) && (p.data.lv !== x.d.lv || p.data.dir !== x.d.dir); if (p.data.ref !== x.d.ref || lv) { var k = n(p); o.ch.push({ x: x, ph: k[0], dm: k[1], lv: lv }); } }
  });
  var have = {}; o.rows.forEach(function (x) { if (x.old) have[x.old.id] = 1; });
  o.miss = all.filter(function (p) { return p.data.ref && p.data.bld === o.bld && !have[p.id]; }); o.free = all.filter(function (p) { return !p.data.ref; }).map(function (p) { var k = n(p); return { p: p, ph: k[0], dm: k[1] }; });
  // كان متسجل واتمسح بالإيد، ولسه في الملف: بيتعمل من جديد، ولازم يتقال
  var gone = {}; Object.keys(c.items).forEach(function (k) { var p = c.items[k]; if (p.del && p.kind === 'place' && p.data && p.data.ref && p.data.bld === o.bld) gone[p.data.src] = 1; }); o.back = o.rows.filter(function (x) { return !x.old && gone[x.d.src]; });
  // كود المبنى بيبان لما يبقى فيه أكتر من مبنى، وبيتشال لما يرجع واحد. في الاتجاهين كل كود هيتغيّر بيتعرض
  var bs = {}; tnkCoded(c).forEach(function (p) { bs[p.data.bld] = 1; }); bs[o.bld] = 1; o.multi = Object.keys(bs).length > 1;
  o.turn = tnkCoded(c).filter(function (p) { return !!p.data.bp !== o.multi && p.code; }); o.kids = {}; // اللي كوده ماشي ورا كود المكان: التلفيات، والسطح المتسجل بالإيد
  Object.keys(m).forEach(function (k) { var y = m[k]; if (y.parent && y.code && (y.kind === 'damage' || y.kind === 'place' && !y.data.ref)) (o.kids[y.parent] = o.kids[y.parent] || []).push(y); });
  return o;
}
/** الكود زي ما هيبقى بعد الحفظ. */
function tnkFull(o, d) { return (o.multi ? d.bld + '-' : '') + d.ref; }
/** كل كود هيتغيّر لو كود المكان بقى to: هو، وكل اللي جواه بالتبعية. skip: اللي المستخدم اختار له كود لوحده. */
function tnkMoves(o, p, to, skip) {
  var l = p.code === to ? [] : [[p.code, to]]; (o.kids[p.id] || []).forEach(function (y) { if (!skip[y.id] && y.code.indexOf(p.code) === 0) l = l.concat(tnkMoves(o, y, to + y.code.slice(p.code.length), skip)); }); return l;
}
/** اختيارات المستخدم: pick (رقم المكان القديم ← كود اللوحة)، وch (رقم الصف اللي وافق على تغييره). */
function tnkSel(o) {
  var z = { pick: {}, ch: {} }; document.querySelectorAll('[data-fr]').forEach(function (e) { if (e.value) z.pick[o.free[+e.getAttribute('data-fr')].p.id] = e.value; });
  document.querySelectorAll('[data-ch]').forEach(function (e) { if (e.checked) z.ch[o.ch[+e.getAttribute('data-ch')].x.d.src] = 1; }); return z;
}
/** كل كود هيتغيّر مع الاختيارات دي، قديم وجديد: c تحت كل كود متغيّر، وf تحت كل ربط، وt تغيير كود المبنى. */
function tnkLists(o, z) {
  var l = { c: {}, f: {}, t: [], stop: o.stop.length }, to = {};
  o.ch.forEach(function (k) { var t = tnkFull(o, k.x.d); l.c[k.x.d.src] = tnkMoves(o, k.x.old, t, z.pick); if (z.ch[k.x.d.src]) to[k.x.old.id] = t; });
  o.free.forEach(function (k) { if (z.pick[k.p.id]) l.f[k.p.id] = tnkMoves(o, k.p, tnkFull(o, { bld: o.bld, ref: z.pick[k.p.id] }), z.pick); });
  o.turn.forEach(function (p) { l.t = l.t.concat(tnkMoves(o, p, to[p.id] || tnkFull(o, p.data), z.pick)); }); return l;
}
/** بيعرض القوايم. الموافقة على القايمة اللي كانت معروضة وقتها بس: لو اتغيّرت بعدها العلامة بتتشال وتتطلب تاني. el: العلامة اللي المستخدم داس عليها. */
function tnkSay(el) {
  var o = TN.cod, l, again = true, all = [].slice.call(document.querySelectorAll('[data-ch]')), mb = $('tnk_multi'), src = function (e) { return o.ch[+e.getAttribute('data-ch')].x.d.src; };
  var boxes = all.map(function (e) { return { e: e, k: 'c' + src(e), l: function () { return l.c[src(e)]; } }; }).concat(mb ? [{ e: mb, k: 'm', l: function () { return l.t; } }] : []); o.ok = o.ok || {}; o.re = o.re || {};
  while (again) {
    again = false; l = tnkLists(o, tnkSel(o));
    boxes.forEach(function (b) {
      var now = JSON.stringify(b.l()); if (el && (b.e === el || el.id === 'tnk_all' && b.e !== mb)) { o.ok[b.k] = now; o.re[b.k] = 0; }
      if (b.e.checked && o.ok[b.k] !== now) { b.e.checked = false; o.re[b.k] = 1; again = true; } // شيل علامة ممكن يغيّر قايمة تانية
    }); el = null;
  }
  o.sig = JSON.stringify(l); if ($('tnk_all')) $('tnk_all').checked = all.every(function (e) { return e.checked; });
  var list = function (x, w, k) { return (o.re[k] ? '<div class="alert warn">القايمة اتغيّرت بعد ما وافقت. راجعها ووافق تاني.</div>' : '') + (x.length ? '<details' + (x.length < 9 ? ' open' : '') + '><summary><span>' + w + '</span> <b class="vn">' + x.length + '</b></summary><div class="tnscr">' + x.map(function (y) { return '<div>' + tnkTo(y) + '</div>'; }).join('') + '</div></details>' : ''); };
  o.free.forEach(function (k, i) { $('tnk_f' + i).innerHTML = list(l.f[k.p.id] || [], 'الأكواد اللي هتتغيّر:'); });
  o.ch.forEach(function (k, i) { $('tnk_c' + i).innerHTML = list(l.c[k.x.d.src].filter(function (y) { return y[0] !== k.x.old.code; }), 'أكواد جواه هتتغيّر معاه:', 'c' + k.x.d.src); });
  if (mb) { $('tnk_tn').textContent = l.t.length; $('tnk_tl').innerHTML = list(l.t, 'الأكواد اللي هتتغيّر:', 'm'); }
}
/** العطاء اتغيّر وقت المراجعة: نفس الملف على آخر نسخة، والربط والأدوار زي ما اختارها، والموافقات من الأول. */
function tnkAgain(o, n, z) {
  var lv = {}; o.lv.forEach(function (l, i) { lv[l] = $('tnk_lv' + i).value; }); TN.cod = Object.assign(n, { t: o.t, txt: o.txt, op: tnId(), send: null, note: 1 }); tnkShow();
  n.lv.forEach(function (l, i) { if (lv[l]) $('tnk_lv' + i).value = lv[l]; }); document.querySelectorAll('[data-fr]').forEach(function (e) { var v = z.pick[n.free[+e.getAttribute('data-fr')].p.id]; if (v && [].some.call(e.options, function (x) { return x.value === v; })) e.value = v; }); tnkLvSay(); tnkSay();
}
function tnkOpen(id) {
  vModal('رفع تكويد اللوحات', '<p class="muted">ملف التكويد اللي بتبعته الإدارة اسمه register.json. هتراجع الأكواد قبل ما تتسجل.</p><input type="file" id="tnk_f" accept=".json,application/json" onchange="tnkPick(\'' + id + '\',this)"><div id="tn_err" role="alert"></div>', '');
}
function tnkPick(id, i) {
  var f = i.files[0]; if (!f) return; $('tn_err').innerHTML = ''; if (f.size > 20 * 1024 * 1024) return tnErr('الملف أكبر من 20 ميجا.');
  if (tnoMine(id).some(function (r) { return r.kind === 'place'; })) return tnErr('فيه أماكن لسه على الموبايل ده. استنى لما تترفع، وبعدها ارفع التكويد.');
  var r = new FileReader(); r.onerror = function () { tnErr('مش قادر أقرا الملف. اختاره تاني.'); };
  r.onload = function () { tnPull(id).then(function () { if (!$('tnk_f')) return; var o = tnkPlan(id, tnCur(id), tnkRead(r.result, tnlOn(tnCur(id)))); TN.cod = Object.assign(o, { t: id, txt: r.result, op: tnId(), send: null }); tnkShow(); }).catch(function (e) { if (tnAuth(e)) return tnFail(e); if ($('tnk_f')) tnErr(e.message); }); }; r.readAsText(f);
}
function tnkCt(k) { return (k.ph ? ' · <span>صور:</span> <b class="vn">' + k.ph + '</b>' : '') + (k.dm ? ' · <span>تلفيات:</span> <b class="vn">' + k.dm + '</b>' : ''); }
/** قديم وبعده الجديد، بترتيب القراية في لغة الصفحة. الترجمة بتقلب السهم مع الاتجاه. */
function tnkTo(x) { return '<span><bdi>' + tnkC(x[0]) + '</bdi> ← <bdi>' + tnkC(x[1]) + '</bdi></span>'; }
function tnkC(x) { return '<span class="code nt" dir="ltr">' + esc(x) + '</span>'; }
function tnkShow() {
  var o = TN.cod, nw = o.rows.filter(function (x) { return !x.old; }), kinds = {}, h = ''; o.rows.forEach(function (x) { var k = x.d.type === 'facade' ? 'واجهات' : x.d.type === 'space' ? x.d.lv === 'ST' ? 'سلالم' : 'فراغات' : { W: 'حوائط', C: 'أسقف', F: 'أرضيات', O: 'شبابيك', D: 'أبواب', P: 'أعمدة' }[x.d.s]; kinds[k] = (kinds[k] || 0) + 1; });
  if (o.note) h += '<div class="alert warn">حد غيّر أماكن العطاء بعد ما راجعت. راجع القايمة ووافق تاني.</div>';
  h += '<div><span>المبنى:</span> ' + tnkC(o.bld) + '</div><div class="vacts" style="margin:8px 0">' + Object.keys(kinds).map(function (k) { return '<span class="chip"><span>' + k + '</span> <b class="vn">' + kinds[k] + '</b></span>'; }).join('') + '</div><div class="muted"><span>أماكن جديدة:</span> <b class="vn">' + nw.length + '</b> · <span>متسجلة قبل كده:</span> <b class="vn">' + (o.rows.length - nw.length) + '</b></div>';
  if (o.stop.length) h += '<div class="alert err">الرفع واقف. الأكواد دي ملخبطة بين الملف والمتسجل. راجعها مع الإدارة.</div>' + o.stop.slice(0, 30).map(function (s) { return '<div class="vpr"><span class="grow"><b>' + tnkTo(s) + '</b><small>' + s[2] + '</small></span></div>'; }).join('');
  if (o.turn.length) h += '<label class="alert warn row"><input type="checkbox" style="width:20px;height:20px;flex:none" id="tnk_multi" onchange="tnkSay(this)"><span class="grow"><span>' + (o.multi ? 'فيه أكتر من مبنى، فكود المبنى هيظهر قدام كل كود، زي' : 'بقى فيه مبنى واحد بس، فكود المبنى هيتشال من كل كود، زي') + '</span> ' + tnkTo([o.turn[0].code, tnkFull(o, o.turn[0].data)]) + '. <span>أكواد متسجلة هتتغيّر هي وأسماء صورها:</span> <b class="vn" id="tnk_tn"></b></span></label><div id="tnk_tl"></div>';
  if (o.lv.length) h += '<h3>الأدوار دي مش معروفة. اختار كل واحد.</h3>' + o.lv.map(function (l, i) {
    var was = o.rows.filter(function (x) { return x.old && x.d.raw === l; }).map(function (x) { return x.old.data.lv; }), v = was.length && was.every(function (y) { return y === was[0]; }) ? was[0] : ''; // متسجل قبل كده: بنبدأ بدوره
    return '<label for="tnk_lv' + i + '">' + tnkC(l || '؟') + '</label><select id="tnk_lv' + i + '" onchange="tnkLvSay()">' + tniOpts('space').map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === v ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
  }).join('') + '<div id="tnk_lvx"></div>';
  if (o.ch.length) h += '<h3>أكواد أو أدوار اتغيّرت في الملف</h3><div class="muted">علّم على اللي توافق يتغيّر. الكود القديم بيفضل في السجل، وأسماء الصور بتتبع الجديد.</div><label class="row" style="gap:8px;margin:8px 0 0"><input type="checkbox" style="width:20px;height:20px;flex:none" id="tnk_all" onchange="var y=this.checked;document.querySelectorAll(\'[data-ch]\').forEach(function(e){e.checked=y});tnkSay(this)"><span>كلهم</span></label>' + o.ch.map(function (k, i) { return '<label class="vpr" style="display:flex;margin:0;font-weight:400"><input type="checkbox" style="width:20px;height:20px;flex:none" onchange="tnkSay(this)" data-ch="' + i + '"><span class="grow"><b>' + (k.x.old.data.ref === k.x.d.ref ? tnkC(k.x.old.code || k.x.d.ref) : tnkTo([k.x.old.code || k.x.old.data.ref, tnkFull(o, k.x.d)])) + '</b>' + (k.lv ? '<small><span>' + tniKind(k.x.old) + '</span> ← <span>' + tniKind({ data: k.x.d }) + '</span></small>' : '') + '<small>' + (k.x.d.name ? '<span class="nt">' + esc(k.x.d.name) + '</span>' : '') + tnkCt(k) + '</small></span></label><div id="tnk_c' + i + '"></div>'; }).join('');
  if (o.free.length) h += '<h3>أماكن متسجلة من غير كود لوحة</h3><div class="muted">لو المكان موجود في اللوحات اختار كوده. لو سبته مش هيتربط، وكوده بيتبع كود الفراغ اللي هو جواه.</div>' + o.free.map(function (k, i) {
    var p = k.p, l = nw.filter(function (x) { return x.d.type === p.data.type && x.d.s === p.data.s && !x.zone; }); return '<div class="vpr"><span class="grow"><b>' + tniCode(p) + ' <span>' + tniKind(p) + '</span>' + (p.data.name ? ' · <span class="nt">' + esc(p.data.name) + '</span>' : '') + '</b><small>' + tnkCt(k) + '</small></span><select onchange="tnkSay()" data-fr="' + i + '" aria-label="كود اللوحة" style="max-width:46%"><option value="">من غير كود لوحة</option>' + l.map(function (x) { return '<option class="nt" value="' + esc(x.d.ref) + '">' + esc(x.d.ref) + '</option>'; }).join('') + '</select></div><div id="tnk_f' + i + '"></div>';
  }).join('');
  if (o.miss.length) h += '<div class="alert">' + '<span>أماكن متسجلة ومش موجودة في الملف ده، وهتفضل زي ما هي:</span> <b class="vn">' + o.miss.length + '</b> ' + o.miss.slice(0, 20).map(function (p) { return tnkC(p.data.ref); }).join(' ') + '</div>';
  if (o.back.length) h += '<div class="alert warn"><span>كانت ممسوحة، وهتتعمل من جديد فاضية:</span> <b class="vn">' + o.back.length + '</b> ' + o.back.slice(0, 20).map(function (x) { return tnkC(x.d.ref); }).join(' ') + '</div>';
  if (o.pend.length) h += '<details class="alert warn"><summary><span>صفوف واقفة ومش هتتسجل:</span> <b class="vn">' + o.pend.length + '</b></summary>' + o.pend.slice(0, 200).map(function (p) { return '<div class="nt">' + esc(p[0] + ': ' + p[1]) + '</div>'; }).join('') + '</details>';
  h += '<details><summary>كل الأكواد</summary><div class="tnscr">' + o.rows.map(function (x) { return '<div>' + tnkC(tnkFull(o, x.d)) + (x.d.name ? ' <span class="nt">' + esc(x.d.name) + '</span>' : '') + '</div>'; }).join('') + '</div></details><div id="tn_err" role="alert"></div>';
  vModal('راجع التكويد', h, o.stop.length ? '' : '<button class="btn" id="tnk_go" onclick="tnkSave()">' + ic('check') + '<span>سجّل التكويد</span></button>'); V.fm = { dirty: true }; tnkLvSay(); tnkSay();
}
/** اختيار دور مختلف عن المتسجل بيتعرض ويتوافق عليه. */
function tnkLvCh(o) { return o.rows.filter(function (x) { if (!x.old || !('raw' in x.d)) return false; var v = $('tnk_lv' + o.lv.indexOf(x.d.raw)).value; return v && v !== x.old.data.lv; }); }
function tnkLvSay() {
  var o = TN.cod, b = $('tnk_lvx'); if (!b) return; var l = tnkLvCh(o);
  b.innerHTML = l.length ? '<label class="alert warn row"><input type="checkbox" style="width:20px;height:20px;flex:none" id="tnk_lvok"><span class="grow"><span>أماكن متسجلة دورها هيتغيّر:</span> <b class="vn">' + l.length + '</b> ' + l.slice(0, 20).map(function (x) { return tnkC(x.old.code || x.d.ref); }).join(' ') + '</span></label>' : '';
}
/** بيجهّز الصفوف من اختيارات المستخدم. */
function tnkRows(o) {
  var pick = {}, used = {}, lv = {}, no = {}; if (o.turn.length && !$('tnk_multi').checked) throw new Error('وافق على تغيير الأكواد الأول.');
  o.lv.forEach(function (l, i) { lv[l] = $('tnk_lv' + i).value; if (!lv[l]) throw new Error('اختار كل الأدوار الأول.'); }); if (tnkLvCh(o).length && !$('tnk_lvok').checked) throw new Error('وافق على تغيير الأدوار الأول، أو رجّع الدور زي ما كان.');
  document.querySelectorAll('[data-fr]').forEach(function (e) { if (!e.value) return; if (used[e.value]) throw new Error('كود واحد اتختار لمكانين: ' + e.value); used[e.value] = 1; pick[e.value] = o.free[+e.getAttribute('data-fr')].p; });
  document.querySelectorAll('[data-ch]').forEach(function (e) { if (!e.checked) no[o.ch[+e.getAttribute('data-ch')].x.d.src] = 1; });
  var ids = {}; o.rows.forEach(function (x) { ids[x.d.ref] = pick[x.d.ref] ? pick[x.d.ref].id : x.id; });
  Object.keys(pick).forEach(function (k) { var x = o.rows.filter(function (y) { return y.d.ref === k; })[0], p = pick[k]; if (x.d.type === 'surface' && p.parent !== ids[x.up]) throw new Error('السطح ده جوه فراغ تاني. اختار كود الفراغ بتاعه الأول: ' + k); });
  return o.rows.filter(function (x) { return !no[x.d.src]; }).map(function (x) {
    var old = pick[x.d.ref] || x.old, d = Object.assign({}, x.d); if ('raw' in d) { d.lv = lv[d.raw]; delete d.raw; } if (x.zone) d.zof = ids[x.up]; if (old && old.data.name) delete d.name;
    return { id: ids[x.d.ref], ver: old ? old.ver : 0, parent: d.type === 'surface' ? ids[x.up] : null, data: d };
  });
}
/** نفس رقم العملية ونفس الصفوف في كل محاولة، فرد ضايع ما بيكررش حاجة. left: تغييرات من غير موافقة. ممكن العلامة تكون اتشالت لوحدها، فالرسالة بتقولها. */
function tnkSave() {
  var o = TN.cod, id = o.t, b = $('tnk_go'), me = function () { return TN.cod === o && $('tnk_go') === b; }, got = null; if (b.disabled) return; $('tn_err').innerHTML = '';
  var rows = o.send, z = null; if (!rows) try { tnkSay(); z = tnkSel(o); rows = tnkRows(o); if (!rows.length) throw new Error('مفيش حاجة متعلّم عليها تتسجل.'); o.left = document.querySelectorAll('[data-ch]:not(:checked)').length; } catch (e) { return tnErr(e.message); }
  var lock = function (y) { document.querySelectorAll('#vm .vm-c input, #vm .vm-c select').forEach(function (x) { x.disabled = y; }); }; b.disabled = true; b.setAttribute('data-busy', ''); lock(true);
  // زميل ممكن يكون سجّل حاجة وقت المراجعة: لو قايمة التغييرات اختلفت بتتعرض تاني. بعد رد ضايع بنكمّل بنفس الطلب
  (o.send ? Promise.resolve() : tnPull(id).then(function () {
    if (!me()) throw tnE('المراجعة اتقفلت.'); var n = tnkPlan(id, tnCur(id), tnkRead(o.txt, tnlOn(tnCur(id)))); if (JSON.stringify(tnkLists(n, z)) !== o.sig) { tnkAgain(o, n, z); throw tnE('', 'again'); } o.send = rows;
  })).then(function () { return tnTime(tnRpc('tn_codes', { p_tender: id, p_op: o.op, p_rows: o.send, p_multi: o.multi }), 90000); }).then(function (r) {
    if (!r || r.status !== 'ok' || r.total !== o.send.length || r.added + r.changed + r.same !== r.total) throw tnE(TN_ODD, 'lost'); got = r; return tnPull(id).catch(tnQuiet);
  }).then(function () {
    if (me()) vClose(); TN.cod = null; tnStale(); tnDraw(id); toast('✔ التكويد اتسجل: ' + got.total + ' من أصل ' + o.send.length + (o.left ? '. تغييرات أكواد أو أدوار ما اتسجلتش ومحتاجة موافقتك: ' + o.left + '. ارفع الملف تاني ووافق عليها.' : ''), o.left ? 12000 : 6000); if (got.moved) tnkFix(id);
  }).catch(function (e) {
    if (e.again) return; if (tnAuth(e)) return tnFail(e); if (!me()) return toast(o.send ? e.message : 'ولا حاجة اتسجلت. ' + e.message, 6000); b.disabled = false; b.removeAttribute('data-busy');
    if (!o.send) { lock(false); return tnErr('ولا حاجة اتسجلت. ' + e.message); } // وقف قبل الإرسال
    if (e.lost) return tnErr('ما اتأكدش إن التكويد اتسجل. دوس «سجّل التكويد» تاني، ومفيش حاجة هتتكرر.'); o.send = null; o.op = tnId(); lock(false); if (!e.status) return tnErr('ولا حاجة اتسجلت. ' + e.message); // الطلب ما اتبعتش أصلًا
    // السيرفر رفض: المراجعة دي بقت قديمة، ونفس الزرار هيترفض تاني
    tnErr('ولا حاجة اتسجلت. ' + (/متكرر في/.test(e.message) ? 'حد سجّل أماكن في العطاء بعد ما راجعت.' : e.message) + ' اختار الملف تاني.'); V.fm.dirty = false; b.remove(); $('tn_err').insertAdjacentHTML('beforeend', vBtn('اختار الملف تاني', 'tnkOpen(\'' + id + '\')', 'upload', 'pri'));
  });
}

// ================= أسماء الصور على الدرايف =================
/** الباقي بيتسأل عنه السيرفر نفسه، فلو الظبط وقف في النص بيبان لأي حد من الفريق يفتح المعاينة، ومن أي موبايل. */
var TNK_FX = {}, TNK_MS = 3000;
function tnkFx(id) { var k = vMe() + id; return TNK_FX[k] = TNK_FX[k] || { n: 0, bad: 0, run: false, at: 0 }; }
function tnkLeft(id) { return tnRpc('tn_fix_list', { p_tender: id }).then(function (l) { if (!Array.isArray(l)) throw tnE(TN_ODD); return l.filter(function (x) { return !x.held; }).length; }); }
/** بيكمّل لحد الصفر. بيقف لو 3 محاولات ورا بعض ما ظبطوش ولا اسم، أو الباقي ملفات مش موجودة على الدرايف. */
function tnkFix(id) {
  var f = tnkFx(id), miss = 0; if (f.run) { f.more = true; return; } f.run = true; f.more = false; f.bad = 0;
  var see = function () { return tnkLeft(id).then(function (n) { var d = n < f.n; f.n = n; return d; }); }, draw = function () { if (TN.me) tnDraw(id); };
  var step = function () {
    var r = null; return tnTime(tnDrive('fix', id), 330000).then(function (x) { r = x; }, function (e) { if (tnAuth(e)) throw e; }).then(see).then(function (less) {
      draw(); if (!f.n) return; if (r && !r.left) { f.bad = (r.bad || []).length; if (f.n <= f.bad) return; }
      miss = less ? 0 : miss + 1; if (miss >= 3) return; return new Promise(function (ok) { setTimeout(ok, r ? 300 : TNK_MS); }).then(step);
    });
  };
  see().then(draw).then(step).catch(function (e) { if (!f.n) f.n = -1; if (tnAuth(e)) tnFail(e); }).then(function () { f.run = false; f.at = Date.now(); draw(); if (f.more) tnkFix(id); }); // -1: مش عارفين الباقي كام
}
function tnkFixBar(id) {
  var f = tnkFx(id); if (!f.run && Date.now() - f.at > 60000) { f.at = Date.now(); tnkLeft(id).then(function (n) { if (f.run || n === f.n) return; f.n = n; if (TN.me) tnDraw(id); }).catch(tnQuiet); }
  if (!f.n) return ''; var n = f.n > 0 ? ' <b class="vn">' + f.n + '</b>' : '';
  if (f.run) return '<div class="alert" role="status"><span>أسماء الملفات بتتظبط على الدرايف. الباقي:</span>' + n + '</div>';
  return '<div class="alert warn row" role="status"><span class="grow"><span>أسماء ملفات على الدرايف لسه ما اتظبطتش:</span>' + n + (f.bad ? '<br><span>منها ملفات مش موجودة على الدرايف:</span> <b class="vn">' + f.bad + '</b>' : '<br><span>الصور نفسها سليمة وبتفتح من التطبيق.</span>') + '</span>' + vBtn('ظبّط الأسماء', 'tnkFix(\'' + id + '\')', 'refresh', 'secondary') + '</div>';
}

// ================= المطلوب هنا =================
/** خطوات السيناريو المربوطة بالمكان، وباللي جواه لو فراغ. */
function tnkNeed(c, m, p) { return tnAll(c, 'step').filter(function (s) { var q = tnlOn(c) && tnlPl(m, s), x = q ? q.id : s.data.place; return x === p.id || x && m[x] && (m[x].parent === p.id || m[x].data.zof === p.id); }); }
function tnkNeeds(id, c, m, p, w) {
  if (tnlOn(c)) return tnlNeeds(id, c, m, p, w); var l = tnkNeed(c, m, p), on = tnS().on; if (!l.length) return '';
  return vSec('المطلوب هنا', l.map(function (s) {
    var x = m[s.data.place]; return '<div class="vpr tns' + (s.data.done ? ' done' : '') + '"' + (on[s.id] ? ' data-busy' : '') + '><input type="checkbox" aria-label="خلصت"' + (s.data.done ? ' checked' : '') + (w && !on[s.id] ? '' : ' disabled') + ' onchange="tnStepDone(\'' + id + '\',\'' + s.id + '\',this.checked)"><span class="grow"><b class="nt">' + esc(s.data.title) + '</b>' + (s.data.shot ? '<small><span>صوّر:</span> <span class="nt">' + esc(s.data.shot) + '</span></small>' : '') + '<small>' + tniBoq(c, s.data) + '</small>' + (s.data.note ? '<small class="nt">' + esc(s.data.note) + '</small>' : '') + '</span>' + (x && x.id !== p.id ? '<span class="vacts">' + vBtn(tniCode(x), 'vgo(\'tender/' + id + '/ins/' + x.id + '\')', '', 'ghost') + '</span>' : '') + '</div>';
  }).join(''), '<em class="vcnt">' + l.filter(function (s) { return !s.data.done; }).length + '</em>');
}
