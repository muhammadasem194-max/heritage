/**
 * الدراسات والعطاءات: المقايسة (باليد ومن Excel) والسيناريو. بتتركّب على tenders.js من TNX، والقراية نفسها في tenders-xl.js.
 * القاعدة: مفيش سعر بيتسجل أو بيتبعت أو بيتحفظ في المتصفح، ومفيش بند بيتبدّل أو بيقع من غير ما المستخدم يشوفه. الرفع ما بيمسحش أي بند.
 */
TNX.sub = 'دراسة المشروعات قبل الترسية: مستندات الطرح، والمقايسة، وخطوات المعاينة';
TNX.card = 'مستندات الطرح والمقايسة وخطوات المعاينة.';
TNX.tabs.push(['boq', 'المقايسة', 'layers', function (c) { return tnItems(c).length; }, tnBoq], ['steps', 'السيناريو', 'projects', function (c) { return tnAll(c, 'step').length; }, tnSteps]);
TNX.chk.push([function (c) { return tnItems(c).length > 0; }, 'بنود المقايسة متسجلة', 'بنود المقايسة لسه ما اتسجلتش', 'boq'], [function (c) { return tnAll(c, 'step').length > 0; }, 'خطوات المعاينة متسجلة', 'خطوات المعاينة لسه ما اتسجلتش', 'steps']);

// ================= المقايسة =================
function tnBoqs(c) { return tnAll(c, 'boq'); }
function tnItems(c) { return tnBoqs(c).filter(function (b) { return !b.data.section; }); }
function tnSort(i) { return +i.data.sort || 0; }
function tnPaths(l) { return tnXlPaths(l.map(function (b) { return b.data; })); }
/** رقم زي «1أ» بيتقري من اليمين، و«2-1» من الشمال. */
function tnNo(n) { return n ? '<span class="code nt" style="direction:' + (/[\u0600-\u06ff]/.test(n) ? 'rtl' : 'ltr') + '">' + esc(n) + '</span>' : ''; }
function tnQty(q) { return q === '' || q == null ? '' : typeof q === 'number' ? vN(q) : '<span class="nt">' + esc(q) + '</span>'; }
/** نفس الرقم مرتين في نفس الباب: ممكن يحصل لو اتنين حفظوا في نفس اللحظة. */
function tnTwice(l) {
  var p = tnPaths(l), seen = {}, o = []; l.forEach(function (b, i) { if (b.data.section || !b.data.no) return; var k = p[i].path + '|' + tnXlNo(b.data.no); if (seen[k] === 1) o.push(b.data.no + (p[i].name ? ' (' + boqShort(p[i].name) + ')' : '')); seen[k] = (seen[k] || 0) + 1; }); return o;
}
function tnBoq(id, c, t, w) {
  var s = tnS(), l = tnBoqs(c), imp = s.imp[id], a = '\'' + id + '\''; if (imp && w) return '<div id="tn_imp">' + tnImpHtml(id, imp) + '</div>';
  var acts = w ? '<span class="vacts"><label class="btn small' + (l.length ? ' secondary' : '') + '" style="margin:0">' + ic('upload') + '<span>رفع من Excel</span><input type="file" accept=".xlsx,.csv" class="hide" onchange="tnImpFile(' + a + ',this)"></label>' + vBtn('إضافة بند', 'tnBoqForm(' + a + ')', 'plus') + '</span>' : '';
  if (!l.length) return vSec('بنود المقايسة', vEmpty(w ? 'ارفع ملف Excel بتاع المقايسة، أو ضيف البنود واحد واحد.' : 'لسه مفيش بنود.') + '<div class="muted">الكميات بس. الأسعار ما بتتقريش من الملف وما بتتسجلش هنا.</div>', acts);
  var two = tnTwice(l); V.after = function () { tnBoqDraw(id); };
  return vSec('بنود المقايسة', (two.length ? '<div class="alert warn"><span>فيه أرقام متكررة في نفس الباب. راجعها وامسح الزيادة:</span> <b class="nt">' + esc(two.slice(0, 30).join('، ')) + (two.length > 30 ? '…' : '') + '</b></div>' : '') +
    '<div class="vbar"><input type="search" id="tn_bq" placeholder="ابحث برقم البند أو الوصف" aria-label="ابحث برقم البند أو الوصف" value="' + esc(s.bq) + '" oninput="TN.bq=this.value;tnBoqDraw(' + a + ')"></div><div id="tnb"></div>', acts);
}
var TN_CUT = 200;
function tnBoqDraw(id) {
  var e = $('tnb'), c = tnCur(id); if (!e || !c) return;
  var all = tnBoqs(c), w = c.d.can.write, q = vNorm(TN.bq).split(' ').filter(Boolean), qn = tnXlNo(TN.bq), lv = boqLevels(all.map(function (b) { return b.data; })), g = [{ it: null, l: [] }], n = 0, max = TN.all === id ? 1e9 : TN_CUT;
  all.forEach(function (b, i) {
    if (b.data.section) return g.push({ it: b, lv: lv[i], l: [] });
    var h = vNorm([b.data.no, b.data.title].join(' ')); if (q.length && !(tnXlNo(b.data.no) === qn || q.every(function (x) { return h.indexOf(x) >= 0; }))) return; if (++n <= max) g[g.length - 1].l.push(b); else g[g.length - 1].cut = true;
  });
  var btn = function (b) { var a = '\'' + id + '\',\'' + b.id + '\''; return w ? '<span class="vacts">' + tnIcon('edit', 'تعديل', 'tnBoqForm(' + a + ')', b.id) + tnIcon('trash', 'مسح', 'tnDel(' + a + ')', b.id) + '</span>' : ''; }, heads = ['رقم البند', 'الوصف', 'الوحدة', 'الكمية'].concat(w ? [''] : []);
  e.innerHTML = (q.length ? '<div class="muted vcount"><b class="vn">' + n + '</b> <span>بند</span></div>' : '') + g.map(function (x) {
    if (!x.l.length && (!x.it || q.length || x.cut)) return '';
    return (x.it ? '<div class="tng' + (x.lv === 2 ? ' sub' : x.lv < 0 ? ' note' : '') + '"><b class="nt grow">' + esc(boqName(x.it.data.title)) + '</b>' + btn(x.it) + '</div>' : '') + (x.l.length ? '<div class="tnbq">' + vTable(heads, x.l.map(function (b) {
      return { c: [tnNo(b.data.no), '<span class="nt tnt">' + esc(b.data.title) + '</span>', b.data.unit ? '<span class="nt">' + esc(b.data.unit) + '</span>' : '', tnQty(b.data.qty)].concat(w ? [btn(b)] : []) };
    })) + '</div>' : '');
  }).join('') + (n > max ? '<div class="vacts" style="margin-top:12px"><span class="muted"><span>المعروض دلوقتي:</span> <b class="vn">' + max + '</b> / <b class="vn">' + n + '</b></span>' + vBtn('اعرض الباقي', 'TN.all=\'' + id + '\';tnBoqDraw(\'' + id + '\')', 'down') + '</div>' : '') || vEmpty('مفيش بنود بالبحث ده.');
}
function tnBoqForm(id, rid, back) {
  var c = tnCur(id), old = rid && c.items[rid], l = tnBoqs(c), st = tnSt(old, back && back.st), sec = old && old.data.section;
  var f = old ? [] : [{ k: 'kind', l: 'هتضيف إيه', t: 'sel', opt: [['', 'بند'], ['1', 'عنوان مجموعة رئيسية'], ['2', 'عنوان مجموعة فرعية']] }];
  if (!sec) f.push({ k: 'no', l: 'رقم البند', max: 40 });
  f.push({ k: 'title', l: 'الوصف', t: 'area', req: 1, max: 6000 }); if (!sec) f.push({ k: 'unit', l: 'الوحدة', max: 40 }, { k: 'qty', l: 'الكمية', max: 30, hint: 'رقم، أو كلمة زي «مقطوعية».' });
  if (!old && l.length) { var p0 = tnPaths(l); f.push({ k: 'after', l: 'مكانه بعد', t: 'sel', full: 1, hint: 'العنوان الجديد بينزل بعد آخر بند في الباب اللي تختاره.', opt: [['', 'آخر المقايسة']].concat(l.map(function (b, i) { return [b.id, (b.data.section ? '▪ ' : (b.data.no || '') + ' — ') + boqShort(b.data.title) + (b.data.section || !p0[i].name ? '' : ' (' + boqShort(p0[i].name) + ')'), 1]; })) }); }
  tnForm(old ? (sec ? 'تعديل العنوان' : 'تعديل البند') : 'إضافة للمقايسة', f, back ? back.v : old ? old.data : {}, function (o) {
    var now = tnBoqs(c).filter(function (b) { return b.id !== st.rid; }), ds = now.map(function (b) { return b.data; }), isS = sec || !!o.kind, d = old ? Object.assign({}, old.data, { title: o.title }) : { title: o.title }, at = now.length;
    if (!isS && !o.no) throw new Error('اكتب «رقم البند»');
    if (isS) { d.section = true; if (!old) d.lvl = +o.kind; } else { if (tnXlQbad(o.qty)) throw new Error(TN_XQ); d.no = o.no; d.unit = o.unit; d.qty = tnXlQty(o.qty); }
    var pay = tnXlPay(d, old ? tnXlKnown([old.data]) : null); if (pay.lv === 2) throw new Error('الكلام فيه مبلغ. الأسعار ما بتتسجلش هنا، شيله واحفظ.');
    if (old) at = now.filter(function (b) { return tnSort(b) < tnSort(old) || tnSort(b) === tnSort(old) && b.seq < old.seq; }).length;
    else if (o.after) {
      at = now.map(function (b) { return b.id; }).indexOf(o.after); if (at < 0) throw new Error('السطر اللي اخترته في «مكانه بعد» اتمسح. اختار غيره.');
      if (!isS) at++; else { var lv = boqLevels(ds), k = at; at++; while (at < now.length && !(lv[at] === 1 || lv[at] === 2 && d.lvl === 2 && at !== k)) at++; }
    }
    var L = now.map(function (b) { return { s: tnSort(b) }; }); L.splice(at, 0, { nw: 1 }); var all = ds.slice(); all.splice(at, 0, d); var P = tnXlPaths(all), me = P[at];
    if (P.some(function (x, i) { return i !== at && x.path === me.path && (isS ? all[i].section && x.lv === me.lv && (me.lv > 0 || tnXlKey(all[i].title) === tnXlKey(d.title)) : !all[i].section && tnXlNo(all[i].no) === tnXlNo(d.no)); })) throw new Error(isS ? 'العنوان ده متسجّل قبل كده.' : 'رقم البند ده متسجّل قبل كده في نفس الباب.');
    d.sort = old ? tnSort(old) : tnXlSorts(L)[at]; if (!old && L.some(function (x) { return x.mv; })) d.sort = (at ? L[at - 1].s0 : L[1].s0 - 1);
    var go = function () { return tnSave1(id, 'boq', st, d).then(function (x) { return x.said; }); }, sure = JSON.stringify([d.title, d.unit, d.qty]);
    if (!pay.lv || st.pay === sure) return go();
    return askBox({ icon: 'warn', title: 'الرقم ده سعر؟', text: pay.t + '\nلو قياس أو مواصفة، احفظ. لو سعر، ارجع وشيله.', ok: 'مش سعر، احفظ', cancel: 'رجوع' }).then(function (y) { if (!y) throw new Error('ما اتحفظش. شيل السعر من الكلام واحفظ.'); st.pay = sure; return go(); });
  }, 'الكميات بس، من غير أسعار.', { k: 'boq', id: id, a: [id, rid || ''], st: st });
}
TNX.open.boq = tnBoqForm;

// ================= رفع من Excel =================
/**
 * o = {sheets: الورق (في الذاكرة بس)، k: الورقة المفتوحة، cfg[k]: {map, first, hidden, fix}، man[k]: المستخدم حدد الأعمدة، ack: التأكيدات، ren: ردود «نفس الباب؟»، conf: بنود وصفها اتبدّل ووافق عليها،
 *      seq: آخر رقم شافه المستخدم، sent: سجلات اتبعتت، done[k]، R، ops، qs، block}. بعد الرجوع من جلسة منتهية: kept = من غير الملف.
 */
function tnImpFile(id, input) {
  var f = input.files[0], xl = f && /\.xlsx$/i.test(f.name); input.value = ''; if (!f) return;
  if (!xl && !/\.csv$/i.test(f.name)) return toast(/\.xls$/i.test(f.name) ? 'الملف ده Excel قديم. افتحه في Excel واحفظه بصيغة xlsx.' : 'اختار ملف Excel (.xlsx).', 5000);
  if (tnBig(f)) return toast(tnBig(f), 5000);
  busy('بقرا الملف…'); (xl ? f.arrayBuffer() : f.text()).then(tnXlOpen).then(function (l) {
    done(); var i = l.map(function (g) { return !g.hide; }).indexOf(true); if (i < 0) i = 0;
    tnS().imp[id] = { file: f.name, sheets: l, k: i, cfg: {}, man: {}, raw: [], ack: {}, ren: {}, conf: {}, done: {}, sent: [], seq: tnCur(id).seq }; tnImpCalc(id); tnDraw(id);
  }).catch(function (e) { done(); toast(e.message || 'مش قادر أقرا الملف.', 6000); });
}
/** بيقرا الورق، ويقارن بالمتسجل، ويحسب اللي بيمنع الحفظ. */
function tnImpCalc(id) {
  var o = TN.imp[id], F = { path: {}, key: {}, main: {} }, R, kn = tnXlKnown(tnBoqs(TN.t[id]).map(function (b) { return b.data; })), cf = function (i) { return Object.assign({}, o.cfg[i], { known: kn }); };
  var add = function (r) { r.list.forEach(function (x) { F.path[x.path] = F.main[x.main] = 1; if (!x.section) F.key[x.path + '|' + x.nk] = 1; }); };
  if (o.sheets) {
    var raw = o.sheets.map(function (g, i) { return o.raw[i] = o.raw[i] || tnXlSheet(g, cf(i)); }), has = raw.map(function (r, i) { return !r.need && r.cnt.items > 0 && (i === o.k || !o.sheets[i].hide); });
    o.multi = o.multi || has.filter(Boolean).length > 1; raw = raw.map(function (r, i) { return has[i] ? tnXlTree(r, o.multi ? o.sheets[i].name || '' : '', cf(i)) : r; }); o.tr = raw; raw.forEach(function (r, i) { if (has[i]) add(r); });
    o.items = has; R = raw[o.k];
  } else {
    var fx = o.fix || {}; R = tnXlTree(Object.assign({}, o.base, { list: o.base.list.map(function (x) { return fx[x.row] && !x.section ? Object.assign({}, x, { no: fx[x.row] }) : x; }), err: o.base.err.filter(function (e) { return e.no == null || !fx[e.n]; }) }), o.base.sheet, { known: kn, mon: { '-1': 1 } });
    ['path', 'key', 'main'].forEach(function (k) { o.F[k].forEach(function (x) { F[k][x] = 1; }); }); add(R);
  }
  o.R = R; o.flat = F; o.block = []; o.ops = []; o.rows = []; o.qs = []; o.ask = []; if (R.need) { o.block.push('حدد الأعمدة.'); return; }
  var p = tnXlPlan(tnBoqs(TN.t[id]), R, F, o); Object.assign(o, p);
  if (R.err.length) o.block.push('صلّح الأخطاء اللي فوق.');
  if ((R.mon || []).length) o.block.push('قرّر الأرقام اللي ممكن تكون أسعار.');
  if (o.man && o.man[o.k] && !o.ack.cols) o.block.push('أكّد إن الأعمدة صح.');
  if (o.qs.some(function (q) { return q.ans == null; })) o.block.push('رد على سؤال كل باب.');
  if (R.restart && !o.ack.restart) o.block.push('أكّد إن الترقيم بيبدأ من الأول في كل باب.');
  if (R.out.length && !o.ack.out) o.block.push('أكّد الصفوف اللي مش هتدخل.');
  if (p.bad) o.block.push('ترتيب الأبواب في الملف مش راكب على المتسجل. ما ينفعش يتحفظ كده.');
}
/**
 * المقارنة. have = المتسجل بترتيبه، F = كل مفاتيح ورق الملف. مفيش كتابة هنا.
 * بند موجود = نفس الباب ونفس الرقم. بند جديد رقمه ووصفه موجودين في باب تاني، والقديم مش موجود في الملف = سؤال.
 */
function tnXlPlan(have, R, F, o) {
  var hp = tnPaths(have), L = have.map(function (b, i) { return { b: b, d: b.data, sec: !!b.data.section, lv: hp[i].lv, p: hp[i].path, m: hp[i].main, name: hp[i].name, t: tnXlKey(b.data.title), nk: b.data.section ? '' : tnXlNo(b.data.no), s: tnSort(b) }; });
  var sub = function (p) { return p.slice(p.indexOf('›') + 1); }, mm = {}, taken = {}, hm = {}, hpS = {}, asked = {}, qs = [], idx, by = {}, items = R.list.filter(function (x) { return !x.section; }), adopt = {};
  L.forEach(function (e) { if (e.sec && e.lv === 1) hm[e.m] = 1; if (!e.sec || e.lv > 0) hpS[e.p] = 1; if (!e.sec) (by[e.nk + '|' + e.t] = by[e.nk + '|' + e.t] || []).push(e); });
  var build = function () { idx = {}; L.forEach(function (e) { if (!e.sec) (idx[e.p + '|' + e.nk] = idx[e.p + '|' + e.nk] || []).push(e); }); }; build();
  var cand = function (x) { return idx[x.path + '|' + x.nk] ? [] : (by[x.nk + '|' + tnXlKey(x.title)] || []).filter(function (e) { return e.p !== x.path && !F.key[(e.p0 || e.p) + '|' + e.nk] && !taken[e.b.id]; }); };
  /** مرحلة أسئلة: grp(x, e) بيرجّع {q: رقم السؤال، v: الاختيار، name، old} أو null. */
  var round = function (grp, apply) {
    var g = {}, order = []; items.forEach(function (x) { var hit = {}; cand(x).forEach(function (e) { var r = grp(x, e); if (!r) return; var q = g[r.q]; if (!q) { q = g[r.q] = { id: r.q, name: r.name, opts: [], n: 0 }; order.push(q); } if (!hit[r.q]) { hit[r.q] = 1; q.n++; } var op = q.opts.filter(function (z) { return z.v === r.v; })[0]; if (!op) q.opts.push(op = { v: r.v, name: r.old, n: 0, l: [] }); op.n++; op.l.push([x, e]); }); });
    order.forEach(function (q) { var ans = o.ren[q.id]; q.ans = ans === '-' || q.opts.some(function (z) { return z.v === ans; }) ? ans : null; qs.push(q); if (q.ans && q.ans !== '-') apply(q, q.opts.filter(function (z) { return z.v === q.ans; })[0]); });
  };
  var move = function (op) { op.l.forEach(function (z) { if (!adopt[z[0].row] && !taken[z[1].b.id]) { adopt[z[0].row] = z[1]; taken[z[1].b.id] = 1; } }); };
  var cut = function (n, i) { return n.split(' ← ')[i] || ''; }, gone = {};
  round(function (x, e) { if (e.m === x.main || sub(e.p) !== sub(x.path)) return null; asked[x.main + '|' + e.m] = 1; return { q: 'm|' + x.main, v: 'm|' + e.m, name: cut(x.name, 0), old: cut(e.name, 0) }; }, function (q, op) {
    var a = op.v.slice(2), b = q.id.slice(2); if (F.main[a] || hm[b] || gone[a] || !b) return move(op); gone[a] = 1; mm[a] = b;
    L.forEach(function (e) { if (e.m === a) { e.p0 = e.p; e.p = b + e.p.slice(a.length); e.m = b; hpS[e.p] = 1; } }); build();
  });
  round(function (x, e) { return asked[x.main + '|' + (e.p0 ? e.p0.split('›')[0] : e.m)] && sub(e.p0 || e.p) === sub(x.path) ? null : { q: 'p|' + x.path, v: 'p|' + (e.p0 || e.p), name: x.name, old: e.name }; }, function (q, op) {
    var a = op.v.slice(2), b = q.id.slice(2), l = L.filter(function (e) { return (e.p0 || e.p) === a; }); if (F.path[a] || hpS[b] || gone[a] || !sub(a) || !sub(b) || !l.length || l[0].m !== b.split('›')[0]) return move(op); gone[a] = 1;
    l.forEach(function (e) { e.p0 = a; e.p = b; }); hpS[b] = 1; build();
  });
  // ---------- ترتيب السطور: القديم ما بيتحركش غير لو المستخدم قال إنه اتنقل ----------
  var last = {}, prev = null, rows = [], ask = [], used = {}, n = { add: 0, upd: 0, same: 0 };
  Object.keys(adopt).forEach(function (k) { L.splice(L.indexOf(adopt[k]), 1); });
  var endP = function (i) { i++; while (i < L.length && L[i].lv <= 0) i++; return i; }, endM = function (i) { i++; while (i < L.length && L[i].lv !== 1) i++; return i; }, head = function (path) { for (var i = 0; i < L.length; i++) if (L[i].sec && L[i].lv > 0 && L[i].p === path) return i; return -1; };
  var put = function (at, e) { L.splice(at, 0, e); return e; }, after = function (path) { return last[path] ? L.indexOf(last[path]) + 1 : head(path) + 1; };
  R.list.forEach(function (x) {
    var e = null, i;
    if (x.section && x.lv > 0) {
      i = head(x.path); if (i >= 0) { e = L[i]; if (e.t !== tnXlKey(x.title) && !e.nw) { e.ch = { title: x.title }; e.t = tnXlKey(x.title); } } else {
        for (i = 0; i < L.length && L[i].p !== x.path;) i++;
        if (i === L.length) { if (x.lv === 2) i = prev == null ? L.length : endP(head(prev)); else if (prev != null) i = endM(head(prev.split('›')[0] + '›')); }
        e = put(i, { nw: 1, d: { section: true, title: x.title, lvl: x.lv }, sec: true, lv: x.lv, p: x.path, m: x.main, t: tnXlKey(x.title) });
      }
      last[x.path] = last[x.path] || e; prev = x.path;
    } else if (x.section) {
      e = L.filter(function (y) { return y.sec && y.lv < 0 && y.p === x.path && y.t === tnXlKey(x.title); })[0] || put(after(x.path), { nw: 1, d: { section: true, title: x.title }, sec: true, lv: -1, p: x.path, m: x.main, t: tnXlKey(x.title) }); last[x.path] = e;
    } else {
      e = adopt[x.row]; if (e) { e.mv = 1; e.p = x.path; e.m = x.main; put(after(x.path), e); } else e = (idx[x.path + '|' + x.nk] || []).filter(function (y) { return !used[y.b.id] && !taken[y.b.id]; })[0];
      if (!e) e = put(after(x.path), { nw: 1, d: { no: x.no, title: x.title, unit: x.unit, qty: x.qty }, lv: 0, p: x.path, m: x.main, t: tnXlKey(x.title), nk: x.nk }); else { used[e.b.id] = 1; tnXlDiff(e, x, R, o, ask); }
      last[x.path] = e; if (prev == null) prev = x.path;
    }
    rows.push({ x: x, e: e });
  });
  // المتسجل من الملف ده يمشي بترتيب الملف جوه كل باب (حفظ وقف في النص بيسيبه ملخبط). كل باب بياخد نفس أماكنه، فمفيش بند بيغيّر بابه
  var ln = {}; rows.forEach(function (r) { if (!r.x.section) (ln[r.x.path] = ln[r.x.path] || []).push(r.e); }); L.forEach(function (e, i) { e.i = i; });
  Object.keys(ln).forEach(function (k) { var at = ln[k].map(function (e) { return e.i; }).sort(function (a, b) { return a - b; }); ln[k].forEach(function (e, i) { L[at[i]] = e; }); });
  n.mv = tnXlStay(L); tnXlSorts(L);
  var P = tnXlPaths(L.map(function (e) { return Object.assign({}, e.d, e.ch); })), ops = [], bad = L.some(function (e, i) { return P[i].path !== e.p; });
  L.forEach(function (e) {
    if (e.nw) { ops.push({ id: tnId(), kind: 'boq', base: 0, data: Object.assign({}, e.d, { sort: e.s }) }); return; }
    if (e.ch || e.mv) ops.push({ id: e.b.id, kind: 'boq', base: e.b.ver, data: Object.assign({}, e.d, e.ch, { sort: e.s }) });
  });
  rows.forEach(function (r) { r.st = r.e.nw ? 'new' : r.e.keep ? 'keep' : r.e.ch ? 'upd' : 'same'; if (!r.x.section) n[r.st === 'new' ? 'add' : r.st === 'upd' ? 'upd' : 'same']++; });
  var left = L.filter(function (e) { return !e.nw && !e.sec && !used[e.b.id] && !F.key[e.p + '|' + e.nk]; });
  return { ops: ops, qs: qs, ask: ask, rows: rows, n: n, left: left.length, bad: bad };
}
/** اللي اتغيّر في بند موجود. وصف مختلف تمامًا: القديم كله بيفضل لحد تأكيد البند ده بالذات. */
function tnXlDiff(e, x, R, o, ask) {
  var ch = {}, d = e.d, q = d.qty == null ? '' : d.qty;
  if (tnXlKey(d.title) !== tnXlKey(x.title)) { if (tnXlNear(d.title, x.title) < .5) { ask.push({ e: e, x: x }); if (!o.conf[e.b.id]) { e.keep = 1; return; } } ch.title = x.title; }
  if (!R.nounit && tnXlKey(d.unit) !== tnXlKey(x.unit)) ch.unit = x.unit;
  if (!(x.share && x.qty === '') && tnXlQty(q) !== x.qty) ch.qty = x.qty;
  if (Object.keys(ch).length) e.ch = ch;
}
/** أكبر مجموعة أرقام ترتيبها طالع بتفضل زي ما هي، والباقي mv. بيرجّع عدد اللي اتحرّك. */
function tnXlStay(L) {
  var l = L.filter(function (e) { return !e.nw && !e.mv; }), end = [], pre = [], keep = {}, n = 0;
  l.forEach(function (e, i) { var a = 0, b = end.length; while (a < b) { var m = a + b >> 1; var y = l[end[m]]; if (y.s < e.s || y.s === e.s && y.b.seq < e.b.seq) a = m + 1; else b = m; } pre[i] = a ? end[a - 1] : -1; end[a] = i; });
  for (var i = end.length ? end[end.length - 1] : -1; i >= 0; i = pre[i]) keep[i] = 1; l.forEach(function (e, i) { if (!keep[i]) { e.mv = 1; if (!e.sec) n++; } }); return n;
}
/** رقم ترتيب للسطور الجديدة (nw) والمنقولة (mv) بين اللي حواليها. لو مفيش مكان، بيترقّم الكل من جديد. */
function tnXlSorts(L) {
  var free = function (e) { return e.nw || e.mv; }, ok = true, i, j, k; L.forEach(function (e) { e.s0 = e.s; });
  for (i = 0; i < L.length; i = j + 1) {
    for (j = i; j < L.length && free(L[j]);) j++; if (j === i) continue;
    var a = i ? L[i - 1].s : j < L.length ? L[j].s - (j - i + 1) : 0, b = j < L.length ? L[j].s : a + j - i + 1, g = (b - a) / (j - i + 1); if (g < 1e-6) ok = false; for (k = i; k < j; k++) L[k].s = a + g * (k - i + 1);
  }
  if (!ok) L.forEach(function (e, i) { if (!free(e) && e.s !== i + 1) e.mv = 1; e.s = i + 1; });
  return L.map(function (e) { return e.s; });
}

// ---------- شاشة المراجعة ----------
function tnCol(i) { var s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }
/** 4، 7، 9-12 */
function tnRange(l) { var o = [], a, b; l = l.slice().sort(function (x, y) { return x - y; }); l.forEach(function (n) { if (b === n - 1) b = n; else { if (a != null) o.push(a === b ? a : a + '-' + b); a = b = n; } }); if (a != null) o.push(a === b ? a : a + '-' + b); return o.join('، '); }
function tnTick2(id, k, on, label) { return '<label class="row" style="gap:8px;margin:8px 0 0"><input type="checkbox" style="width:20px;height:20px;flex:none"' + (on ? ' checked' : '') + ' onchange="tnImpSet(\'' + id + '\',\'' + k + '\',this.checked)"><span class="grow">' + label + '</span></label>'; }
function tnImpHtml(id, o) {
  var a = '\'' + id + '\'', R = o.R, h = '<div class="row"><b class="nt grow">' + esc(o.file || '') + '</b>' + (o.sheets && o.sheets.length > 1 ? '<label style="margin:0"><span>الورقة</span> <select id="tn_sh" onchange="tnImpSheet(' + a + ',+this.value)">' + o.sheets.map(function (g, i) { return '<option class="nt" value="' + i + '"' + (i === o.k ? ' selected' : '') + '>' + esc(g.name) + (g.hide ? ' (ورقة مخفية)' : '') + (o.done[i] ? ' ✔' : '') + '</option>'; }).join('') + '</select></label>' : '') + '</div>';
  var foot = function (save) { return '<div class="muted" style="margin-top:10px">الأسعار مش بتتقري من الملف. واللي متسجّل ومش في الملف بيفضل زي ما هو.</div><div class="vacts" style="margin-top:12px">' + save + (o.pk && !R.need ? vBtn('رجوع للمعاينة', 'delete TN.imp[' + a + '].pk;tnDraw(' + a + ')', '', 'ghost') : '') + vBtn('إلغاء', 'tnImpOff(' + a + ')', 'x', 'secondary') + '</div>'; };
  if (o.sheets && R.empty) return vSec('مراجعة ملف المقايسة', h + '<div class="alert warn">الورقة دي فاضية.</div>' + foot(''));
  if (o.sheets && (R.need || o.pk)) return vSec('مراجعة ملف المقايسة', h + tnPkHtml(id, o) + foot(vBtn('طبّق الأعمدة', 'tnPkGo(' + a + ')', 'check', 'pri')));
  h += '<div class="alert ok"><b>' + R.cnt.items + '</b> <span>بند في الورقة</span> · <b>' + o.n.add + '</b> <span>هيتضاف</span> · <b>' + o.n.upd + '</b> <span>هيتحدّث</span> · <b>' + o.n.same + '</b> <span>زي ما هو</span></div>';
  h += '<div class="tncols"><b>الأعمدة اللي اتقرت</b> ' + R.cols.map(function (x) { return '<span class="chip"><span>' + TN_XN[x[0]] + '</span>: <span class="nt">' + esc(x[1] || tnCol(x[2])) + '</span></span>'; }).join(' ') + (R.skip.length ? '<div class="muted"><span>أعمدة ما اتقرتش:</span> <span class="nt">' + esc(R.skip.join('، ')) + '</span></div>' : '') + (o.sheets ? ' ' + vBtn('غيّر الأعمدة', 'tnPk(' + a + ')', 'edit', 'ghost') : '') + (o.man && o.man[o.k] ? tnTick2(id, 'cols', o.ack.cols, 'راجعت الأعمدة، وكل عمود في مكانه، ومفيش عمود سعر.') : '') + '</div>';
  if (R.err.length) h += '<div class="alert err">' + R.err.slice(0, 40).map(function (e) { return '<div class="row" style="gap:8px;margin:4px 0"><span class="grow">' + (e.n ? '<b>صف رقم <span class="vn">' + e.n + '</span></b>: ' : '') + '<span>' + esc(e.why) + '</span></span>' + (e.qty != null ? '<input style="width:110px" dir="ltr" inputmode="decimal" maxlength="30" aria-label="الكمية الصح" placeholder="الكمية الصح" onchange="tnImpQty(' + a + ',' + e.n + ',this.value)">' : e.no != null ? '<input style="width:110px" dir="ltr" maxlength="40" aria-label="رقم البند الصح" placeholder="الرقم الصح" value="' + esc(e.no) + '" onchange="tnImpFix(' + a + ',' + e.n + ',this.value)">' : '') + '</div>'; }).join('') + (R.err.length > 40 ? '<div><span>أخطاء تانية:</span> <b>' + (R.err.length - 40) + '</b></div>' : '') + '</div>';
  var ask = function (l, n, v, c) { var b = vBtn(l, 'tnImpMon(' + a + ',' + (o.k || 0) + ',[' + n + '],' + v + ')', '', c); return TN.hold ? b.replace('<button', '<button disabled') : b; }, shown = (R.mon || []).slice(0, TN_MON);
  if (shown.length) h += '<div class="alert warn" id="tn_mon"><b class="vn">' + R.mon.length + '</b> <span>صف فيه رقم ممكن يكون سعر. راجعه في الملف: لو قياس دخّله، ولو سعر سيبه بره.</span>' + shown.map(function (x) { var b = function (l, v, c) { return ask(l, [x.n], v, c); }; return '<div class="row" style="gap:8px;margin:8px 0 0;flex-wrap:wrap"><span class="grow">' + (x.n < 0 ? '<b>اسم الورقة</b>' : '<b>صف رقم <span class="vn">' + x.n + '</span></b>') + ': <span class="nt">' + esc(x.t) + '</span></span>' + b('مش سعر، دخّله', 1, 'secondary') + b('سعر، سيبه', 0, 'ghost') + '</div>'; }).join('') + (R.mon.length > 1 ? '<div class="vacts" style="margin-top:10px">' + (R.mon.length > TN_MON ? '<span class="muted"><span>صفوف هتظهر بعد دول:</span> <b>' + (R.mon.length - TN_MON) + '</b></span>' : '') + ask(R.mon.length > TN_MON ? 'المعروضين مش أسعار' : 'كلهم مش أسعار', shown.map(function (x) { return x.n; }), 1, 'secondary') + ask(R.mon.length > TN_MON ? 'المعروضين أسعار، سيبهم' : 'كلهم أسعار، سيبهم', shown.map(function (x) { return x.n; }), 0, 'ghost') + '</div>' : '') + '</div>';
  o.qs.forEach(function (q, i) {
    var rad = function (v, on, t) { return '<label class="row" style="gap:8px;margin:6px 0 0"><input type="radio" name="tnq' + i + '" style="width:20px;height:20px;flex:none"' + (on ? ' checked' : '') + ' onchange="tnImpAns(' + a + ',' + i + ',' + v + ')"><span class="grow">' + t + '</span></label>'; };
    h += '<div class="alert warn tnq"><b><span>باب المقايسة</span> «<span class="nt">' + esc(q.name || 'من غير عنوان') + '</span>»</b>: <b class="vn">' + q.n + '</b> <span>بند بنفس الرقم والوصف متسجلين تحت باب تاني. ده نفس الباب واسمه اتغيّر؟</span>' +
      q.opts.map(function (z, j) { return rad(j, q.ans === z.v, '<span>أيوه، نفس الباب المتسجل</span> «<span class="nt">' + esc(z.name || 'من غير عنوان') + '</span>» (<b class="vn">' + z.n + '</b> <span>بند متطابق</span>)'); }).join('') + rad(-1, q.ans === '-', '<span>لأ، باب تاني.</span> <b class="vn">' + q.n + '</b> <span>بند هيتكرروا بنفس الرقم والوصف</span>') + '</div>';
  });
  if (o.ask.length) h += '<div class="alert warn"><b class="vn">' + o.ask.length + '</b> <span>بند وصفه في الملف مختلف تمامًا عن المتسجل. القديم هيفضل، إلا اللي تعلّم عليه.</span>' + o.ask.map(function (z, i) { return '<div class="tnv" style="margin-top:8px">' + tnNo(z.x.no) + (z.x.name ? ' <small class="nt">' + esc(boqShort(z.x.name)) + '</small>' : '') + '<div><span>الوصف المتسجل:</span> <span class="nt">' + esc(z.e.d.title) + '</span></div><div><span>الوصف في الملف:</span> <span class="nt">' + esc(z.x.mon ? tnXlMask(z.x.title) : z.x.title) + '</span></div><label class="row" style="gap:8px;margin:6px 0 0"><input type="checkbox" style="width:20px;height:20px;flex:none"' + (o.conf[z.e.b.id] ? ' checked' : '') + ' onchange="tnImpConf(' + a + ',' + i + ',this.checked)"><span>بدّل القديم باللي في الملف</span></label></div>'; }).join('') + '</div>';
  if (R.out.length) {
    var why = {}; R.out.forEach(function (x) { (why[x.why] = why[x.why] || []).push(x.n); });
    h += '<div class="alert warn"><b class="vn">' + R.out.length + '</b> <span>صف مش هيدخل. الأرقام دي أرقام الصفوف في Excel:</span>' + Object.keys(why).map(function (w) { return '<div style="margin-top:4px"><span>' + esc(w) + '</span> <b class="vn" dir="ltr">' + tnRange(why[w]) + '</b></div>'; }).join('') + tnTick2(id, 'out', o.ack.out, 'راجعت الصفوف دي، ومش محتاجها.') + '</div>';
  }
  var hid = o.sheets && (o.sheets[o.k].off || []).some(Boolean); if (hid) h += '<div class="alert warn">' + tnTick2(id, 'hidden', (o.cfg[o.k] || {}).hidden, 'دخّل الصفوف المخفية في الملف كمان.') + '</div>';
  if (R.restart) h += '<div class="alert warn"><span>الترقيم بيبدأ من الأول في كل باب، فنفس الرقم موجود في أكتر من باب.</span>' + tnTick2(id, 'restart', o.ack.restart, 'أيوه، كل باب بترقيم لوحده.') + '</div>';
  if (o.left) h += '<div class="alert warn"><b>' + o.left + '</b> <span>بند متسجّل ومش موجود في الملف، وهيفضل زي ما هو.</span></div>';
  if (R.odd) h += '<div class="alert warn"><b>' + R.odd + '</b> <span>بند كميته فاضية أو مش رقم. راجعهم في المعاينة.</span></div>';
  if (R.share) h += '<div class="alert warn"><b>' + R.share + '</b> <span>بند كميتهم مدموجة مع بعض. الكمية اتسجلت على أول واحد بس، راجعها.</span></div>';
  if (R.tiny) h += '<div class="alert warn"><b>' + R.tiny + '</b> <span>بند كميته أصغر من 0.0001 وهتتسجل صفر. راجعهم.</span></div>';
  if ((R.hid || []).length) h += '<div class="alert warn"><span>عمود مخفي في الملف بيتقري منه:</span> ' + R.hid.map(function (k) { return '<b>' + TN_XN[k] + '</b>'; }).join('، ') + '. <span>اتأكد إنه العمود الصح.</span></div>';
  if ((R.twin || []).length) h += '<div class="alert warn"><span>أبواب بنفس الاسم في الملف، وبنودها هتبقى تحت عنوان واحد:</span> <b class="nt">' + esc(R.twin.map(boqShort).join('، ')) + '</b></div>';
  if (o.n.mv) h += '<div class="alert warn"><b>' + o.n.mv + '</b> <span>بند متسجّل ترتيبه هيتظبط زي الملف.</span></div>';
  if (R.nounit) h += '<div class="alert warn">الملف مفيهوش عمود للوحدة.</div>';
  var l = o.all ? o.rows : o.rows.slice(0, TN_CUT);
  h += '<div class="tnscr tnbq">' + vTable(['رقم البند', 'الوصف', 'الوحدة', 'الكمية', 'الحالة'], l.map(function (r) {
    var x = r.x, c = r.e.ch || {}, d = r.e.d, was = function (k, f) { return r.st === 'upd' && c[k] !== undefined ? '<small class="muted"><span>كان قبل كده:</span> ' + (f ? f(d[k]) || '—' : '<span class="nt">' + esc(d[k] || '—') + '</span>') + '</small>' : ''; };
    return { c: [tnNo(x.no), '<span class="nt tnt"' + (x.section ? ' style="font-weight:700"' : '') + '>' + esc(x.mon ? tnXlMask(x.title) : x.section || c.title === undefined ? boqShort(x.title) : x.title) + '</span>' + (c.title !== undefined && !x.section ? '<div><span class="vb">وصفه اتغيّر</span></div>' : '') + was('title'), '<span class="nt">' + esc(x.mon ? tnXlMask(x.unit) : x.unit || '') + '</span>' + was('unit'), (x.mon && typeof x.qty !== 'number' ? '<span class="nt">' + esc(tnXlMask(x.qty)) + '</span>' : tnQty(x.qty)) + (x.share ? ' <span class="vb wait">كمية مشتركة، راجعها</span>' : '') + was('qty', tnQty), r.st === 'new' ? vB('جديد') : r.st === 'upd' ? vB('تحديث') : r.st === 'keep' ? '<span class="vb wait">سايبين القديم</span>' : '<span class="muted">زي ما هو</span>'] };
  })) + '</div>' + (l.length < o.rows.length ? '<div class="vacts" style="margin-top:8px"><span class="muted"><span>المعروض دلوقتي:</span> <b class="vn">' + l.length + '</b> / <b class="vn">' + o.rows.length + '</b></span>' + vBtn('اعرض الباقي', 'TN.imp[' + a + '].all=1;tnDraw(' + a + ')', 'down') + '</div>' : '');
  // وقت الحفظ المراجعة كلها مقفولة: اختيار اتغيّر بعد الإرسال مش هيتحفظ
  return vSec('مراجعة ملف المقايسة', '<fieldset' + (tnS().on.imp ? ' disabled' : '') + ' style="border:0;padding:0;margin:0;min-width:0">' + h + (o.block.length ? '<div class="alert err" id="tn_blk"><b>قبل الحفظ:</b> ' + o.block.map(function (x) { return '<span>' + x + '</span>'; }).join(' ') + '</div>' : !o.ops.length ? '<div class="alert ok">كل اللي في الورقة دي متسجّل، ومفيش حاجة تتحفظ.</div>' : '') + foot(!o.block.length && o.ops.length ? tnBtn('imp', 'حفظ البنود', 'tnImpSave(' + a + ')', 'check', 'pri') : '') + '</fieldset>');
}
/** تحديد الأعمدة باليد من أول 10 صفوف وصف العناوين. العمود اللي عنوانه سعر ما بيتختارش، وأرقامه مش بتتعرض. */
function tnPkHtml(id, o) {
  var R = o.R, g = o.sheets[o.k], bad = tnPkBad(R, g), pk = o.pk = o.pk || Object.assign({ first: R.need ? R.from : (o.cfg[o.k] || {}).first || R.top.map(function (i) { return g.at[i]; }).filter(function (n) { return R.list.some(function (x) { return x.row === n; }); })[0] || R.from || g.at[R.top[0]] }, R.guess || R.map), cs = []; for (var c = 0; c < Math.min(R.width, 40); c++) cs.push(c);
  var name = function (c) { for (var i = 0; i < R.top.length; i++) { var t = tnXlClean(g[R.top[i]][c]); if (t && g.at[R.top[i]] < +pk.first) return ' — ' + t.slice(0, 30); } return ''; };
  return '<div class="alert warn">' + (R.need ? '<span>' + esc(R.need) + '</span> ' : '') + 'اختار كل عمود من الجدول ده، واكتب رقم أول صف فيه بنود.</div><div class="tnf">' + ['no', 'title', 'unit', 'qty'].map(function (k) {
    return '<div><label for="tnpk_' + k + '">' + TN_XN[k] + (k === 'unit' ? '' : ' <span class="vq">*</span>') + '</label><select id="tnpk_' + k + '" data-srch="1" onchange="TN.imp[\'' + id + '\'].pk.' + k + '=this.value===\'\'?null:+this.value"><option value="">' + (k === 'unit' ? 'مفيش عمود' : '— اختار —') + '</option>' + cs.map(function (c) { return '<option class="nt" value="' + c + '"' + (pk[k] === c && !bad[c] ? ' selected' : '') + (bad[c] ? ' disabled' : '') + '>' + tnCol(c) + esc(name(c)) + (bad[c] ? ' (عمود سعر)' : '') + '</option>'; }).join('') + '</select></div>';
  }).join('') + '<div><label for="tnpk_first">أول صف فيه بنود</label><input id="tnpk_first" inputmode="numeric" dir="ltr" value="' + esc(pk.first) + '" onchange="TN.imp[\'' + id + '\'].pk.first=+vNum(this.value)||0;tnDraw(\'' + id + '\')"></div></div><div class="tnscr"><div class="vtw"><table class="vt tnraw"><thead><tr><th>#</th>' + cs.map(function (c) { return '<th>' + tnCol(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + R.top.map(function (i) { return '<tr><td class="vn">' + g.at[i] + '</td>' + cs.map(function (c) { var t = tnXlClean(g[i][c]); return '<td class="nt">' + (bad[c] ? (tnXlKind(t) === 'price' ? esc(t.slice(0, 60)) : t ? '•••' : '') : esc(t.slice(0, 60))) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></div>';
}
function tnPkBad(R, g) { return tnXlBad(g, R.top, R.guess || R.map); }
function tnPk(id) { TN.imp[id].pk = null; tnPkHtml(id, TN.imp[id]); tnDraw(id); }
function tnPkGo(id) {
  var o = TN.imp[id], pk = o.pk, m = {}, u = {}, bad = '', b = tnPkBad(o.R, o.sheets[o.k]);
  ['no', 'title', 'unit', 'qty'].forEach(function (k) { if (pk[k] == null) { if (k !== 'unit') bad = bad || 'اختار عمود «' + TN_XN[k] + '».'; return; } if (u[pk[k]]) bad = bad || 'نفس العمود متختار مرتين.'; if (b[pk[k]]) bad = bad || 'العمود ده عنوانه سعر. اختار عمود تاني.'; u[pk[k]] = 1; m[k] = pk[k]; });
  if (!(pk.first > 0)) bad = bad || 'اكتب رقم أول صف فيه بنود.'; if (bad) return toast(bad, 5000);
  o.cfg[o.k] = Object.assign({}, o.cfg[o.k], { map: m, first: pk.first, fix: {}, fixq: {}, mon: {} }); o.conf = {}; o.ren = {}; /* أي قرار قديم كان على كلام عمود تاني */ o.man[o.k] = true; o.ack = {}; delete o.pk; tnImpRe(id);
}
function tnImpRe(id) { var o = TN.imp[id]; o.ch = 1; if (o.raw) o.raw[o.k] = null; tnImpCalc(id); tnDraw(id); }
function tnImpSheet(id, k) { var o = TN.imp[id]; o.k = k; o.ack = {}; o.sent = []; o.all = 0; delete o.pk; tnImpRe(id); }
function tnImpSet(id, k, v) { var o = TN.imp[id]; if (k === 'hidden') { o.cfg[o.k] = Object.assign({}, o.cfg[o.k], { hidden: v }); o.ack.out = o.ack.restart = false; return tnImpRe(id); } o.ack[k] = v; tnImpCalc(id); tnDraw(id); }
function tnImpFix(id, n, v) { var o = TN.imp[id]; v = tnXlClean(v); if (!v) return; if (o.sheets) { var c = o.cfg[o.k] = Object.assign({}, o.cfg[o.k]); c.fix = Object.assign({}, c.fix); c.fix[n] = v; } else { o.fix = o.fix || {}; o.fix[n] = v; } tnImpRe(id); }
function tnImpQty(id, n, v) { var o = TN.imp[id]; v = tnXlClean(v); if (!v) return; if (typeof tnXlQty(v) !== 'number') return toast(TN_XQ, 5000); var c = o.cfg[o.k] = Object.assign({}, o.cfg[o.k]); c.fixq = Object.assign({}, c.fixq); c.fixq[n] = v; tnImpRe(id); }
/** رقم ممكن يكون سعر: v = 1 الصف يدخل، 0 ما يدخلش. k = الورقة، وl = أرقام الصفوف اللي كانت معروضة على الزرار نفسه (TN_MON بالكتير)، والباقي بيظهر بعدهم. */
var TN_MON = 40;
function tnImpMon(id, k, l, v) {
  var s = TN, o = s.imp[id]; if (!o || s.hold || (o.k || 0) !== k) return; var was = o.R.mon.map(function (x) { return x.n; }), all = l.length > 1, at = was.indexOf(l[0]);
  l = l.filter(function (n) { return was.indexOf(n) >= 0; }); if (!l.length) return;
  var c = o.cfg[k] = Object.assign({}, o.cfg[k]); c.mon = Object.assign({}, c.mon); l.forEach(function (n) { c.mon[n] = v; }); if (!v) o.ack.out = false;
  // الأزرار الجديدة بتنزل مكان القديمة، فالدوسة التانية كانت بتوافق على صفوف ما اتشافتش
  s.hold = 1; try { tnImpRe(id); } finally { setTimeout(function () { s.hold = 0; [].forEach.call(document.querySelectorAll('#tn_mon button'), function (b) { b.disabled = false; }); }, 1000); }
  var r = document.querySelectorAll('#tn_mon .row'), e = r[all ? 0 : at] || r[0]; if (e) e.scrollIntoView({ block: all ? 'center' : 'nearest' });
}
/** لحد ما الثانية تعدّي، أي دوسة جوه المراجعة بتتساب: آخر سؤال بيختفي، و«حفظ» أو «إلغاء» بيطلعوا مكانه. */
document.addEventListener('click', function (e) { if (typeof TN !== 'undefined' && TN && TN.hold && e.target.closest && e.target.closest('#tn_imp')) { e.preventDefault(); e.stopPropagation(); } }, true);
function tnImpAns(id, i, j) { var o = TN.imp[id], q = o.qs[i]; o.ch = 1; o.ren[q.id] = j < 0 ? '-' : q.opts[j].v; tnImpCalc(id); tnDraw(id); }
function tnImpConf(id, i, on) { var o = TN.imp[id]; o.ch = 1; o.conf[o.ask[i].e.b.id] = on; tnImpCalc(id); tnDraw(id); }
/** اللي اتبعت ورده ما جاش ما يتبعتش تاني بعد الإلغاء. */
function tnImpOff(id) { var o = TN.imp[id], c = tnCur(id); Object.keys(c.pend).forEach(function (k) { if (o.sent.indexOf(c.pend[k].id) >= 0) delete c.pend[k]; }); delete TN.imp[id]; tnDraw(id); }
function tnImpSave(id) {
  var o = TN.imp[id], c = tnCur(id), n = 0, fin = false, was = {}; o.sent.forEach(function (x) { was[x] = c.last[x]; }); if (o.block.length || !o.ops.length) return;
  tnDo(id, 'imp', function () {
    // اللي ردّه ضاع الأول، وبعدين آخر بيانات، والمقارنة من جديد
    return (o.ch ? tnLook : tnSettle)(id, o.sent).then(function () { o.ch = 0; return tnPull(id); }).then(function () {
      if (TN.imp[id] !== o) throw tnE('المراجعة اتقفلت، وما اتحفظش حاجة.');
      var other = Object.keys(c.items).some(function (k) { var x = c.items[k]; return x.kind === 'boq' && x.seq > o.seq && !(c.last[k] && c.last[k].ver === x.ver); }); o.seq = c.seq; tnImpCalc(id);
      if (other) throw tnE('حد حفظ بنود وإنت بتراجع. دي المعاينة الجديدة، راجعها واحفظ.'); if (o.block.length) throw tnE('راجع الملاحظات قبل الحفظ.');
      // اللي اتحجز لقرار المدير (رده جه دلوقتي، أو العطاء لسه مقفول) ما يتبعتش مرتين، والباقي بيتبعت. البند الجديد رقمه بيتغيّر مع كل مقارنة، فبنعرفه بكلامه وبيفضل برقمه الأول: قبول المحجوز بعدها ما يكرّرهوش
      var lock = /^(awarded|lost)$/.test(c.d.tender.status), held = o.sent.filter(function (x) { var p = c.last[x]; return p && p.st === 'held' && (lock || p !== was[x]); });
      var ops = o.ops.filter(function (p) { var x = o.sent.filter(function (x) { var q = c.last[x]; return q && q.st === 'held' && (x === p.id || q.data === JSON.stringify(p.data)); })[0]; if (x) p.id = x; return held.indexOf(x) < 0; }); o.sent = o.sent.concat(ops.map(function (x) { return x.id; }).filter(function (x) { return o.sent.indexOf(x) < 0; })); return Promise.resolve(ops.length ? tnPush(id, ops) : []).then(function (r) { return held.map(function (x) { return { id: x, status: 'held' }; }).concat(r); });
    }).then(function (r) { return tnPull(id).catch(tnQuiet).then(function () { n = o.sent.filter(function (x) { return c.last[x] && /^(ok|same)$/.test(c.last[x].st); }).length; fin = true; tnImpNext(id); return r; }); });
  }, '').then(function (r) { if (!fin || tnSaid(id, r)) return; if (!n) toast('كل اللي في الورقة دي متسجّل، ومفيش حاجة تتحفظ.'); else toast('✔ اتحفظ ' + n + ' سطر' + (TN.imp[id] ? '. كمّل بالورقة اللي بعدها.' : ''), TN.imp[id] ? 6000 : 3000); }, function () { if (TN.imp && TN.imp[id] === o) { tnImpCalc(id); tnDraw(id); } });
}
/** بعد الحفظ: الورقة اللي بعدها، أو المراجعة بتتقفل. */
function tnImpNext(id) {
  var o = TN.imp[id], k = -1; o.done[o.k] = 1; (o.sheets || []).forEach(function (g, i) { if (k < 0 && !o.done[i] && !g.hide && (o.items[i] || o.raw[i].need && !o.raw[i].empty && Object.keys(o.raw[i].guess || {}).length > 1)) k = i; });
  if (k < 0) { delete TN.imp[id]; return; } o.k = k; o.ack = {}; o.sent = []; o.all = 0; o.seq = tnCur(id).seq; tnImpCalc(id);
}
/** الجلسة انتهت والمراجعة مفتوحة: الأعمدة المقبولة وأرقام الصفوف بس. الملف وأسعاره وأسامي أعمدة السعر ما بيتحفظوش. */
TNX.keep = function () {
  var id = V.p.indexOf('tender/') === 0 && V.p.split('/')[1], o = id && TN.imp && TN.imp[id], R = o && o.R; if (!o) return null;
  var k = { me: TN.me, path: 'tender/' + id + '/boq', k: 'imp', id: id, a: [id] }, c = TN.t[id]; if (R.need || o.pk || o.man && o.man[o.k] && !o.ack.cols) return k;
  // طول ما فيه غلطة أو قرار سعر مفتوح في أي ورقة، الصفوف نفسها ممكن يكون فيها سعر: ما بنخزنش حاجة
  if ([R].concat(o.tr || []).some(function (x) { return x && ((x.err || []).length || (x.mon || []).length); })) return k;
  k.R = { list: R.list, out: R.out, err: R.err, cnt: R.cnt, cols: R.cols, skip: [], odd: R.odd, share: R.share, tiny: R.tiny, hid: R.hid, nounit: R.nounit, sheet: R.sheet }; k.F = { path: Object.keys(o.flat.path), key: Object.keys(o.flat.key), main: Object.keys(o.flat.main) };
  k.o = { ack: o.ack, ren: o.ren, conf: o.conf, ch: o.ch, sent: o.sent, seq: o.seq, more: o.sheets ? o.items.filter(function (y, i) { return y && i !== o.k && !o.done[i]; }).length : o.more }; k.pend = Object.keys(c.pend).map(function (x) { return c.pend[x]; }).filter(function (x) { return o.sent.indexOf(x.id) >= 0; }); return k;
};
TNX.open.imp = function (id, k) {
  if (!k.R) throw new Error('اختار ملف Excel تاني علشان تكمّل. ما حفظناش منه حاجة.');
  TN.imp[id] = Object.assign({ base: k.R, F: k.F, k: 0, done: {} }, k.o); tnImpCalc(id); tnDraw(id);
};

// ================= السيناريو =================
// شرط المالك (30/12): المقايسات الحقيقية ما يقراهاش أي نموذج. لحد ما يقرر غير كده، الطلب فيه رقم العطاء واسمه والجهة وميعاد التقديم، وأكواد الأماكن ونوعها، وشكل الرد بس.
// ولا مستند ولا لينك ولا ملاحظة ولا اسم خطوة: ملف مقايسة ممكن يتسجل بنوع تاني، والكلام الحر ممكن يبقى فيه سعر، فالمنع بالنوع ما بيكفيش.
var TN_SCN_BOQ = false;
// الدحيح بوت بره التطبيق: بياخد الطلب، وبيرجّع نص JSON. مفيش خطوة بتتسجل غير بعد ما المالك أو مدير القسم المعتمد يراجعها ويعتمدها (قرار المالك 1/1/2027).
// المنع ده في التطبيق بس: القاعدة بتشوف خطوة الدحيح زي أي خطوة بالإيد، وبتقبلها من أي حد بيكتب في العطاء.
var TN_SCN_NO = 'رد الإدارة يعتمده المالك أو مدير قسم الدراسات والعطاءات بس. ابعت الرد لواحد منهم.';
/** المالك أو مدير قسم العطاءات المعتمد. can.manage لوحدها ما تنفعش: فيها رئيس الإدارة الهندسية كمان، وcan.award هي المالك ورئيس الهندسية.
 *  اللي ماسك الإدارتين مع بعض بيترفض: السيرفر ما بيقولش للتطبيق هو معتمد في قسم العطاءات ولا في الهندسية بس. */
function tnScnMay(c) { var k = c && c.d && c.d.can || {}; return !!k.manage && (!k.award || isSuper() && !!V.perm && V.perm.owner === true); }
function tnScnDocs(c) { return tnAll(c, 'doc').filter(function (d) { return d.file; }); }
/** رقم البند في الطلب: أول 8 حروف من رقم سجله، لأن رقم المقايسة ممكن يتكرر في بابين. */
function tnScnKey(i) { return i.id.slice(0, 8); }
function tnScnAsk(id, c) {
  var t = c.d.tender, l = tnBoqs(c), p = tnPaths(l), one = function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }, old = tnAll(c, 'step').filter(function (x) { return x.data.done; });
  return ['للإدارة: محتاجين سيناريو معاينة الموقع للعطاء ده.', '', 'العطاء: ' + one(t.no) + ' — ' + one(t.name), t.client ? 'الجهة: ' + one(t.client) : '', t.due ? 'ميعاد التقديم: ' + t.due : '', '',
    TN_SCN_BOQ ? 'المستندات على الدرايف (اقراها كلها الأول، قراية بس):' : 'المستندات والمقايسة مش في الطلب ده. ما تدوّرش على ملفات العطاء وما تفتحهاش، وأي معلومة ناقصة اكتبها سؤال في note.', TN_SCN_BOQ && t.docs_id ? 'الفولدر: https://drive.google.com/drive/folders/' + t.docs_id : ''].concat((TN_SCN_BOQ ? tnScnDocs(c) : []).map(function (d) { return '- ' + d.data.type + ': ' + one(tnName(d.data)) + ' — https://drive.google.com/file/d/' + d.file + '/view' + (d.data.note ? ' — ' + one(d.data.note) : ''); }),
    '', TN_SCN_BOQ ? 'بنود المقايسة (الكود، وبعده البند):' : '', !TN_SCN_BOQ ? 'خلي boq في كل خطوة "-".' : tnItems(c).length ? l.map(function (b, i) { return b.data.section ? '' : '[' + tnScnKey(b) + '] ' + one(b.data.no) + ' — ' + one(b.data.title) + (b.data.unit ? ' (' + one(b.data.unit) + ')' : '') + (p[i].name ? ' — باب: ' + one(p[i].name) : ''); }) : 'المقايسة لسه ما اتسجلتش، فخلي boq في كل خطوة "-".',
    tnScnPl(c).length ? ['', 'أكواد الأماكن من اللوحات:'].concat(tnScnPl(c).map(function (p) { return '[' + p.code + '] ' + tniKind(p) + (TN_SCN_BOQ && p.data.name ? ' — ' + one(p.data.name) : ''); })) : ['', 'الأماكن لسه ما اتكوّدتش، فخلي place في كل خطوة "".'],
    TN_SCN_BOQ && old.length ? ['', 'خطوات خلصت في الموقع، ما تكررهاش:'].concat(old.map(function (x) { return '- ' + one(x.data.title); })) : [],
    '', 'المطلوب: خطوات بترتيب المشي في الموقع، يتتبعها مهندس المعاينة واحدة واحدة.', '- title: يعمل إيه وفين، في سطر واحد (200 حرف بالكتير).', '- note: يقيس ويصوّر ويسأل عن إيه' + (TN_SCN_BOQ ? '، والمستند ورقم الصفحة اللي الخطوة جاية منه' : '') + ' (1500 حرف بالكتير).', '- place: كود المكان من القايمة فوق، أو "" لو الخطوة مش في مكان بعينه.', '- shot: المطلوب تصويره في المكان ده بالظبط (1500 حرف بالكتير).', tnlOn(c) ? TNL_ASK : '', TN_SCN_BOQ ? '- boq: كود البند من القايمة فوق، أو "-" لو الخطوة مالهاش بند.' : '', '- 100 خطوة بالكتير، ومن غير أي أسعار ولا لينكات ولا علامات < >.' + (TN_SCN_BOQ ? ' لو ملف ما اتفتحش قول لي اسمه وما تخمنش اللي فيه.' : ''),
    '', 'ردّ بالنص ده بس علشان يتحط في التطبيق:', '{"tender":"' + id + '","steps":[{"title":"...","place":"...","boq":"...","shot":"...","note":"..."' + (tnlOn(c) ? ',"items":[{"type":"باب","from":"C1","to":"C17"},{"type":"شباك","name":"W2","place":"..."}]' : '') + '}]}').reduce(function (a, x) { return a.concat(x); }, []).filter(function (x, i, a) { return x || a[i - 1]; }).join('\n');
}
/** الأماكن اللي ليها كود لوحة ووصلت السيرفر. */
function tnScnPl(c) { return tnAll(c, 'place').filter(function (p) { return p.data.ref && p.code; }).sort(function (a, b) { return a.code.localeCompare(b.code, 'en', { numeric: true }); }); }
function tnScnBox(id, c) {
  var docs = tnScnDocs(c), wait = tnAll(c, 'doc').length - docs.length, li = function (n, h) { return '<div class="vpr"><b class="tnn vn">' + n + '</b><span class="grow">' + h + '</span>'; };
  if (!docs.length) return '<div class="empty">' + (TN_SCN_BOQ ? 'ارفع مستندات الطرح الأول. الإدارة بتقراها من الدرايف وتكتب منها خطوات المعاينة.' : 'ارفع مستندات الطرح الأول، وبعدها اطلب السيناريو من الإدارة.') + '</div><div class="vacts" style="justify-content:center">' + vBtn('افتح المستندات', 'vClose();vgo(\'tender/' + id + '/docs\')', 'file', 'pri') + '</div>';
  return '<div class="muted" style="margin-bottom:8px">' + (TN_SCN_BOQ ? 'الإدارة بتقرا مستندات الطرح من الدرايف وتحدد خطوات المعاينة، والمهندس يتتبعها في الموقع.' : 'الإدارة بتحدد خطوات المعاينة على أكواد الأماكن، والمهندس يتتبعها في الموقع.') + '</div>' +
    (TN_SCN_BOQ && wait ? '<div class="alert warn">فيه مستندات من غير ملف، والإدارة مش هتشوفها.</div>' : '') + (!TN_SCN_BOQ ? '<div class="alert">الطلب مفيهوش مستندات ولا مقايسة. اربط الخطوات بالبنود من «تعديل» بعد ما تتسجل.</div>' + (tnScnPl(c).length ? '' : '<div class="alert warn">الأماكن لسه ما اتكوّدتش، فالخطوات هتبقى عامة. الأحسن ترفع التكويد من «المعاينة» الأول.</div>') : tnItems(c).length ? '' : '<div class="alert warn">المقايسة لسه فاضية، فالخطوات مش هتتربط ببنود. الأحسن تسجّلها الأول.</div>') +
    li(1, '<b>اطلب السيناريو من الإدارة</b><small>' + (TN_SCN_BOQ ? 'فيه لينكات المستندات وأكواد الأماكن.' : 'فيه رقم العطاء واسمه والجهة وميعاد التقديم، وأكواد الأماكن ونوعها. من غير مستندات ولا مقايسة.') + '</small>') + vBtn('انسخ الطلب', 'tnScnCopy(\'' + id + '\')', 'file', 'pri') + '</div>' +
    (!tnScnMay(c) ? li(2, '<b>ابعت رد الإدارة للمالك أو مدير القسم</b><small>الرد ما بيدخلش العطاء غير لما المالك أو مدير قسم الدراسات والعطاءات يراجعه ويعتمده.</small>') + '</div>' :
    li(2, '<b>حط رد الإدارة هنا</b><small>هتراجع الخطوات قبل ما تتسجل.</small>') + vBtn('حط الرد', 'tnScnPaste(\'' + id + '\')', 'download', 'secondary') + '</div>');
}
function tnScnOpen(id) { vModal('سيناريو معاينة جديد', tnScnBox(id, tnCur(id)), ''); }
function tnScnCopy(id) {
  var x = tnScnAsk(id, tnCur(id)), hand = function () { vModal('انسخ الطلب', '<p class="muted">النسخ التلقائي ما اشتغلش. انسخ النص ده وابعته للإدارة.</p><textarea id="tn_ask" class="nt" readonly style="min-height:240px">' + esc(x) + '</textarea>', ''); $('tn_ask').select(); };
  if (!navigator.clipboard || !navigator.clipboard.writeText) return hand();
  navigator.clipboard.writeText(x).then(function () { toast('✔ الطلب اتنسخ. ابعته للإدارة.', 4000); }, hand);
}
/** txt: رد كان ملصوق واتمنع تسجيله، بيرجع مكانه علشان ما يضيعش. */
function tnScnPaste(id, txt) {
  if (!txt && !tnScnMay(tnCur(id))) return toast(TN_SCN_NO, 6000);
  vModal('رد الإدارة', '<label for="tn_scn">الصق الرد كله هنا</label><textarea id="tn_scn" class="nt" dir="auto" style="min-height:200px" oninput="V.fm.dirty=true"></textarea><div id="tn_err" role="alert"></div>', '<button class="btn" onclick="tnScnCheck(\'' + id + '\')">' + ic('check') + '<span>راجع الخطوات</span></button>');
  V.fm = { dirty: !!txt }; if (txt) { $('tn_scn').value = txt; tnErr(TN_SCN_NO); }
}
/** لينك أو علامة HTML. قبل الـ / لازم آخر جزء بعد النقطة يبقى حرفين أو أكتر، علشان 3.5m/2 وDIN.4102/2 وD01.A/2 كتابة عادية.
 *  أربع أرقام وبعد الـ / حرف لاتيني = عنوان جهاز. 1.2.3.4/5 بيعدّي لأنه رقم بند عادي. */
function tnScnLink(s) { return /[<>]|:\/\/|mailto:|\bwww\.|\b[a-z0-9-]+\.(com|net|org|io|app|me|co|eg|gl|ly|sa|ae|xyz|info)\b|[a-z0-9-]\.[a-z]{2,}\/\S|\b\d{1,3}(\.\d{1,3}){3}\/[a-z]/i.test(s); }
/** بيقرا الرد. أي حاجة ناقصة أو غلط بتوقّف الرد كله، فمفيش خطوة بتقع أو تتقص من غير ما حد يعرف. */
function tnScnRead(id, c, txt) {
  var a = txt.indexOf('{'), z = txt.lastIndexOf('}'), r = null, its = tnItems(c), pls = tnScnPl(c); try { r = JSON.parse(txt.slice(a, z + 1)); } catch (e) { }
  if (a < 0 || !r || !Array.isArray(r.steps)) throw new Error('الرد مش مفهوم. انسخ رد الإدارة كله من أول القوس لآخره.');
  if (r.tender !== id) throw new Error('الرد ده مش للعطاء ده. اتأكد إنك نسخت الرد الصح.');
  if (!r.steps.length) throw new Error('الرد مفيهوش خطوات.'); if (r.steps.length > 100) throw new Error('الرد فيه أكتر من 100 خطوة. اطلب من الإدارة تختصرها.');
  return r.steps.map(function (s, i) {
    var no = function (m) { throw new Error('خطوة رقم ' + (i + 1) + ': ' + m); }, str = function (v) { return v == null ? '' : typeof v === 'string' ? v.trim() : no('مكتوبة بشكل غلط.'); }; if (!s || typeof s !== 'object') no('مكتوبة بشكل غلط.');
    var t = str(s.title), n = str(s.note), sh = str(s.shot), pc = str(s.place).replace(/^\[|\]$/g, ''), b = str(s.boq).replace(/^\[|\]$/g, ''), d = { title: t, note: n, done: false };
    if (!t) no('عنوانها فاضي.'); if (t.length > 200 || n.length > 1500 || sh.length > 1500) no('كلامها أطول من المسموح.');
    if (tnScnLink([t, n, sh].join(' '))) no('فيها لينك أو علامة < أو >. اطلب من الإدارة تشيلها.');
    if (b === '-') d.noboq = true; else { var m = its.filter(function (x) { return tnScnKey(x) === b; }); if (m.length !== 1) no('بندها مش موجود في المقايسة.'); d.boq = m[0].id; }
    if (pc) { var q = pls.filter(function (x) { return x.code === pc; }); if (q.length !== 1) no('كود مكانها مش موجود في التكويد:' + ' ' + pc); d.place = q[0].id; } if (sh) d.shot = sh;
    if (s.items != null) { var it = tnlItems(c, s.items, no); if (it.length) d.items = it; }
    return d;
  });
}
function tnScnCheck(id) {
  var c = tnCur(id), l; if (!tnScnMay(c)) return tnErr(TN_SCN_NO); try { l = tnScnRead(id, c, $('tn_scn').value); } catch (e) { return tnErr(e.message); } if (tnlOn(c)) return tnlReview(id, l, $('tn_scn').value);
  var old = tnAll(c, 'step'), go = old.filter(function (x) { return !x.data.done; });
  TN.scn = { id: id, txt: $('tn_scn').value, l: l.map(function (d) { return { id: tnId(), data: d }; }), drop: go.map(function (x) { return [x.id, x.ver]; }), ops: null };
  vModal('راجع خطوات السيناريو', (go.length ? '<div class="alert warn"><span>خطوات لسه ما خلصتش هتتشال ويحل محلها السيناريو ده:</span> <b class="vn">' + go.length + '</b></div>' : '') + (old.length > go.length ? '<div class="alert">الخطوات اللي خلصت هتفضل زي ما هي.</div>' : '') + '<div class="alert warn">اقرا كل خطوة قبل ما تعتمد. التطبيق ما بيعرفش لو فيها سعر أو طلب غريب.</div>' +
    l.map(function (d, i) { var b = d.boq && c.items[d.boq]; return '<div class="vpr"><b class="tnn vn">' + (i + 1) + '</b><span class="grow"><b class="nt">' + esc(d.title) + '</b><small>' + (b ? '<span>بند</span> <span class="nt">' + esc((b.data.no || '') + ' — ' + boqShort(b.data.title)) + '</span>' : 'مالوش بند') + '</small>' + (d.place ? '<small>' + tniCode(c.items[d.place]) + '</small>' : '') + (d.shot ? '<small><span>صوّر:</span> <span class="nt">' + esc(d.shot) + '</span></small>' : '') + (d.note ? '<small class="nt" style="white-space:pre-wrap">' + esc(d.note) + '</small>' : '') + '</span></div>'; }).join(''),
    '<button class="btn" id="tn_scn_go" onclick="tnScnSave()">' + ic('check') + '<span>اعتمد السيناريو</span></button>');
  V.fm = { dirty: true };
}
/** الجديد بيتسجل الأول، وبعده القديم اللي ما خلصش بيتشال. العمليات بتتثبّت من أول مرة، فالمحاولة التانية بعد رد ضايع ما بتكررش خطوة. */
function tnScnSave() {
  var s = TN.scn, id = s.id, c = tnCur(id), b = $('tn_scn_go'), me = function () { return TN.scn === s && $('tn_scn_go') === b; }; if (tnS().on.scn || b.disabled) return; b.disabled = true; b.setAttribute('data-busy', '');
  tnDo(id, 'scn', function () {
    // الصلاحية من السيرفر دلوقتي، مش من وقت ما الشاشة اتفتحت: ممكن اعتماده يتلغي وهو بيراجع
    return (tnlOn(c) ? tnlFlush(id) : Promise.resolve()).then(function () { return tnPull(id); }).then(function () {
      if (!tnScnMay(c)) throw tnE(TN_SCN_NO, 'scn'); if (s.ops) return; if (s.rd) { s.ops = tnlOps(s, c); return; }
      var top = Math.max.apply(null, [0].concat(tnAll(c, 'step').map(tnSort)));
      s.ops = [s.l.map(function (x, i) { return { id: x.id, kind: 'step', base: 0, data: Object.assign({ sort: top + i + 1 }, x.data) }; }),
        s.drop.filter(function (x) { var i = c.items[x[0]]; return i && !i.del && i.ver === x[1]; }).map(function (x) { return { id: x[0], kind: 'step', base: x[1], del: true }; })]; // خطوة حد علّم عليها أو عدّلها بعد المراجعة ما بتتشالش
    }).then(function () { return tnPush(id, s.ops[0]); }).then(function (r) { return s.ops[1].length ? tnPush(id, s.ops[1]).then(function (r2) { return r.concat(r2); }) : r; });
  }, '✔ السيناريو اتسجل', function (c) { return !!s.ops && s.ops[0].every(function (o) { return c.items[o.id] && (!o.base || c.items[o.id].ver > o.base); }) && s.ops[1].every(function (o) { return !c.items[o.id] || c.items[o.id].del; }); })
    .then(function () { if (me()) vClose(); TN.scn = null; }, function (e) { if (!me()) return; if (tnAuth(e)) return vClose(); if (e.scn) return tnScnPaste(id, s.txt); b.disabled = false; b.removeAttribute('data-busy'); });
}
function tnSteps(id, c, t, w) {
  var l = tnAll(c, 'step'), ok = l.filter(function (x) { return x.data.done; }).length, one = w ? vBtn('إضافة خطوة', 'tnStepForm(\'' + id + '\')', 'plus', 'ghost') : '', add = w ? '<span class="vacts">' + vBtn('سيناريو جديد', 'tnScnOpen(\'' + id + '\')', 'projects', 'secondary') + one + '</span>' : '';
  if (!l.length) return w ? vSec('سيناريو المعاينة', tnScnBox(id, c), one) : vSec('خطوات المعاينة', vEmpty('لسه مفيش خطوات.'));
  var on = tnS().on;
  return vSec('خطوات المعاينة', '<div class="vpw" style="margin-bottom:10px">' + vPct(ok / l.length * 100) + '<span><b class="vn">' + ok + '</b> / <b class="vn">' + l.length + '</b></span></div>' + l.map(function (x, i) {
    var a = '\'' + id + '\',\'' + x.id + '\'', b = x.data.boq && c.items[x.data.boq], k = on.order ? 'order' : x.id;
    return '<div class="vpr tns' + (x.data.done ? ' done' : '') + '"' + (on[x.id] ? ' data-busy' : '') + '><input type="checkbox" aria-label="خلصت"' + (x.data.done ? ' checked' : '') + (w && !on[k] ? '' : ' disabled') + ' onchange="tnStepDone(' + a + ',this.checked)"><b class="tnn vn">' + (i + 1) + '</b><span class="grow"><b class="nt">' + esc(x.data.title) + '</b><small>' + (b ? '<span>بند</span> <span class="nt">' + esc((b.data.no || '') + ' — ' + boqShort(b.data.title)) + '</span>' + (b.del ? ' <span class="vb bad">البند اتمسح</span>' : '') : 'مالوش بند') + '</small>' + (x.data.place && c.items[x.data.place] ? vBtn(tniCode(c.items[x.data.place]), 'vgo(\'tender/' + id + '/ins/' + x.data.place + '\')', '', 'ghost') : '') + (x.data.shot ? '<small><span>صوّر:</span> <span class="nt">' + esc(x.data.shot) + '</span></small>' : '') + (x.data.note ? '<small class="nt">' + esc(x.data.note) + '</small>' : '') + '</span>' +
      (w ? '<span class="vacts">' + (i ? tnIcon('up', 'لفوق', 'tnStepMove(' + a + ',-1)', k) : '') + (i < l.length - 1 ? tnIcon('down', 'لتحت', 'tnStepMove(' + a + ',1)', k) : '') + tnIcon('edit', 'تعديل', 'tnStepForm(' + a + ')', k) + tnIcon('trash', 'مسح', 'tnDel(' + a + ')', k) + '</span>' : '') + '</div>';
  }).join(''), add);
}
function tnStepForm(id, rid, back) {
  var c = tnCur(id), on = tnlOn(c), old = rid && (on ? tniAll(id) : c.items)[rid], v = back ? back.v : old ? Object.assign({}, old.data, { boq: old.data.noboq ? '-' : old.data.boq }) : {}, st = on ? tniSt(old, back) : tnSt(old, back && back.st), l = tnBoqs(c), p = tnPaths(l), opt = [['', '— اختار —'], ['-', 'مالوش بند']];
  l.forEach(function (b, i) { if (!b.data.section) opt.push([b.id, (b.data.no || '') + ' — ' + boqShort(b.data.title) + (p[i].name ? ' (' + boqShort(p[i].name) + ')' : ''), 1]); });
  var pl = tnAll(c, 'place').filter(function (p) { return p.code; }).sort(function (a, b) { return a.code.localeCompare(b.code, 'en', { numeric: true }); });
  tnForm(old ? 'تعديل الخطوة' : 'إضافة خطوة', [{ k: 'title', l: 'الخطوة', req: 1, full: 1 }].concat(pl.length ? [{ k: 'place', l: 'المكان', t: 'sel', full: 1, opt: [['', 'مش في مكان بعينه']].concat(pl.map(function (p) { return [p.id, p.code + (p.data.name ? ' — ' + p.data.name : ''), 1]; })) }, { k: 'shot', l: 'المطلوب تصويره', t: 'area' }] : [], [ { k: 'boq', l: 'بند المقايسة', t: 'sel', req: 1, full: 1, opt: opt, hint: opt.length < 3 ? 'المقايسة لسه فاضية. سجّل بنودها الأول، أو اختار «مالوش بند».' : '' }, { k: 'note', l: 'ملاحظة', t: 'area' }]), v, function (o) {
    var x = c.items[st.rid], d = { title: o.title, note: o.note, done: !!(x && x.data.done), sort: x ? tnSort(x) : Math.max.apply(null, [0].concat(tnAll(c, 'step').map(tnSort))) + 1 }; if (o.boq === '-') d.noboq = true; else d.boq = o.boq; if (pl.length) { d.place = o.place; d.shot = o.shot; }
    if (on) { var cur = tniAll(id)[st.rid]; d = Object.assign({}, cur ? cur.data : {}, { sort: cur ? tnSort(cur) : d.sort }, d, { done: !!(cur && cur.data.done) }); if (d.noboq && o.boq !== '-') delete d.noboq; if (o.boq === '-') delete d.boq; return tnoSave(id, 'step', st, null, d); } // نفس طابور «خلصت» والصور، فتعديلين ورا بعض ما يبقوش نسختين
    return tnSave1(id, 'step', st, d).then(function (r) { return r.said; });
  }, '', { k: 'step', id: id, a: [id, rid || ''], st: st });
}
TNX.open.step = tnStepForm;
function tnStepDone(id, rid, on) {
  var x = tnCur(id).items[rid]; tnDo(id, rid, function () { return tnPush(id, [{ id: rid, kind: 'step', base: x.ver, data: Object.assign({}, x.data, { done: on }) }]); }, '', function (c) { var y = c.items[rid]; return y && !y.del && !!y.data.done === on; }).catch(tnQuiet);
}
/** بتبدّل مكانها مع اللي جنبها، والترتيب اللي بيتحفظ هو اللي على الشاشة. أي ترتيب قديم ردّه ضاع بيتحسم الأول، وإلا خطوتين ياخدوا نفس الرقم. */
function tnStepMove(id, rid, by) {
  var c = tnCur(id), all = function (c) { return tnAll(c, 'step').filter(function (x) { return !tnlOn(c) || !tnlHead(tniAll(id), x); }); }, l = all(c), i = l.map(function (x) { return x.id; }).indexOf(rid), o = l.slice(); if (!l[i + by]) return; o[i] = l[i + by]; o[i + by] = l[i]; var ids = o.map(function (x) { return x.id; });
  tnDo(id, 'order', function () {
    return (tnlOn(c) ? tnlFlush(id) : Promise.resolve()).then(function () { return tnLook(id, ids); }).then(function () { return tnPull(id); }).then(function () {
      var now = o.map(function (x) { return c.items[x.id]; }), so = now.map(tnSort).sort(function (a, b) { return a - b; }); if (so.some(function (x, k) { return k && x === so[k - 1]; })) so = so.map(function (x, k) { return k + 1; });
      return tnPush(id, o.map(function (x, k) { var y = now[k], p = c.last[x.id]; if (p && p.ver === y.ver || tnlOn(c) && y.upd === vMe()) x = y; /* تعديلنا إحنا وصل ورده ضاع: الترتيب ما يرجّعش الكلام القديم */ return now[k].del || tnSort(now[k]) === so[k] ? null : { id: x.id, kind: 'step', base: x.ver, data: Object.assign({}, x.data, { sort: so[k] }) }; }).filter(Boolean));
    });
  }, '', function (c) { return all(c).map(function (x) { return x.id; }).join() === ids.join(); }).catch(tnQuiet);
}
