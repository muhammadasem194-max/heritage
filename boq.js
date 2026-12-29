/**
 * هيكل المقايسة: مجموعة رئيسية ← مجموعة فرعية ← بنود ← بنود متفرعة (1-3 جواها 1-3-1).
 * المقايسة متخزنة زي ما هي (قايمة فيها عناوين أقسام وبنود)، والهيكل بيتحسب منها:
 * العنوان اللي بيبدأ بـ «أولاً / ثانياً / …» فرعي، و«ملاحظات» ملاحظة جوه المجموعة، وغير كده رئيسي. lvl (1 أو 2) على العنوان بيغلب الحساب.
 */
function boqNorm(s) { return String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim(); }
var BOQ_ORD = /^(اولا|ثانيا|ثالثا|رابعا|خامسا|سادسا|سابعا|ثامنا|تاسعا|عاشرا|(حادي|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع) ?عشرا?|عشرون)(?=[\s:\-–—.\/]|$)/;
var BOQ_NOTE = /^ملاحظ(ات|ه|ة)/;
/** مستوى كل سطر: 0 بند، 1 مجموعة رئيسية، 2 مجموعة فرعية، -1 ملاحظة. */
function boqLevels(list) {
  var sec = list.map(function (b) { return b.section ? boqNorm(b.title) : null; });
  var ord = sec.some(function (t) { return t && BOQ_ORD.test(t); }), main = false;
  return list.map(function (b, i) {
    if (!b.section) return 0;
    var l = +b.lvl || 0;
    if (!l) {
      if (BOQ_NOTE.test(sec[i])) return -1;
      var next = i + 1; while (next < list.length && sec[next] && BOQ_NOTE.test(sec[next]) && !list[next].lvl) next++;
      l = ord ? (BOQ_ORD.test(sec[i]) ? 2 : 1) : (next < list.length && list[next].section ? 1 : main ? 2 : 1);
      // من غير ترقيم: مفيش مجموعة جوه التانية إلا لو عنوان جه وراه عنوان على طول
    }
    if (l === 2 && !main) l = 1; else if (l === 1 && (ord || next < list.length && list[next].section || +b.lvl === 1)) main = true;
    return l;
  });
}
/** الشجرة: {kids, items, n (عدد البنود)}. كل مجموعة ليها i (مكانها في القايمة) و key. */
function boqTree(list) {
  var lv = boqLevels(list), root = { key: 'root', title: '', level: 0, kids: [], notes: [], n: 0, path: '' }, main = null, cur = root, all = [root];
  list.forEach(function (b, i) {
    if (lv[i] === 0) { (cur._raw = cur._raw || []).push(b); return; }
    if (lv[i] === -1) { cur.notes.push(b.title); return; }
    var g = { key: 'g' + i, i: i, title: b.title, level: lv[i], kids: [], notes: [], n: 0 };
    g.parent = lv[i] === 2 && main ? main : root;
    g.path = (g.parent.path ? g.parent.path + ' ← ' : '') + boqShort(b.title);
    g.parent.kids.push(g); all.push(g); cur = g; if (lv[i] === 1) main = g;
  });
  all.forEach(function (g) {
    var by = {}, top = [], raw = g._raw || []; delete g._raw;
    var nodes = raw.map(function (b) { var n = { key: 'i' + b.no, it: b, kids: [], group: g, n: 1, path: g.path }; by[b.no] = n; return n; });
    nodes.forEach(function (n) {
      var p = n.it.no, up = null, q;
      while (!up && (q = p.replace(/[-.\/_][^-.\/_]*$/, '')) && q !== p) { p = q; if (by[p] && by[p] !== n) up = by[p]; }
      if (up) { n.up = up; up.kids.push(n); } else top.push(n);
    });
    g.items = top;
    for (var x = g; x; x = x.parent) x.n += raw.length;
  });
  root.all = all;
  return root;
}
/** العنوان للعرض من غير ":-" اللي في آخره. */
function boqName(t) { return String(t || '').replace(/[\s:\-–—.]+$/, '').trim() || String(t || ''); }
function boqShort(t) { t = String(t || '').replace(/[\s:\-–—.]+$/, '').trim(); return t.length > 70 ? t.slice(0, 70) + '…' : t; }
/** اسم مختصر للتقارير: من غير الوحدة اللي في أوله، وبيقف قبل الشرح («يشمل البند…»)، و55 حرف بالكتير من غير ما يقطع كلمة. */
function boqBrief(t) {
  var full = String(t || '').replace(/\u0640/g, '').replace(/\s+/g, ' ').replace(/^[\s:\-–—.،]+/, '').trim(), M = 55;
  var s = full.replace(/^ب(المتر|العدد|المقطوعية|الطن|الكيلو ?جرام|اليوم|الشهر)( (ال)?(مسطح|مكعب|طول[ىي]))?(?=[\s:\-–—])[\s:\-–—]*/, '') || full;
  if (s.length <= M) return s.replace(/[\s:\-–—.،]+$/, '');
  var m = / (و ?)?(يشمل|تشمل|شامل[ةه]?|البند|الفئة|السعر|الثمن|[كط]ما|طبقا|وفقا|حسب|[إا]ستخدام|ب[إا]ستخدام|وذلك|بما|على أن|على [اأ][ىي]|علي [اأ][ىي])(?=[\sً])|[.:](?=\s|$)/.exec(s.slice(12));
  if (m) s = s.slice(0, 12 + m.index);
  if (s.length > M) s = s.slice(0, M + 1).replace(/\s+\S*$/, '').slice(0, M).replace(/( (و|من|في|فى|على|علي|إلى|أو|او|عن|مع|يحتو[ىي]|الذ[ىي]|التي|التى|\d+))+$/, '') + '…';
  return s.replace(/[\s:\-–—.،]+$/, '');
}
function boqFind(root, key) {
  var out = null;
  root.all.forEach(function (g) {
    if (g.key === key) out = g;
    (function walk(l) { l.forEach(function (n) { if (n.key === key) out = n; walk(n.kids); }); })(g.items);
  });
  return out;
}
/** مكان البند: «مجموعة ← مجموعة فرعية». */
function boqPathOf(no) { if (!S.project || !S.project.during) return ''; var n = boqFind(boqTree(S.project.during.boq), 'i' + no); return n ? n.path : ''; }
function boqLeaves(n) { return 1 + n.kids.reduce(function (a, k) { return a + boqLeaves(k); }, 0); }

// ---------- التعديل على القايمة (بيتنده من drive.js جوه الحفظ) ----------
/** يثبّت المستوى المحسوب على العناوين، علشان أي إضافة بعد كده ما تغيّرش مكان حاجة. */
function boqFix(list) { var lv = boqLevels(list); list.forEach(function (b, i) { if (b.section && lv[i] > 0) b.lvl = lv[i]; }); return list; }
/** آخر مكان لبنود المجموعة نفسها (قبل المجموعة الفرعية اللي بعدها). gi = -1 يبقى البنود اللي من غير مجموعة. */
function boqEndOf(list, gi) { var lv = boqLevels(list), i = gi + 1; while (i < list.length && lv[i] <= 0) i++; return i; }
function boqEndOfMain(list, gi) { var lv = boqLevels(list), i = gi + 1; while (i < list.length && lv[i] !== 1) i++; return i; }
/** المجموعة اللي البند الجديد تابعها من رقمه: أقرب بند بنفس بداية الرقم. */
function boqGuess(list, no) {
  var p = String(no);
  while (/[-.\/_]/.test(p)) {
    p = p.replace(/[-.\/_][^-.\/_]*$/, '');
    for (var i = list.length - 1; i >= 0; i--) if (!list[i].section && (list[i].no === p || /^[-.\/_]/.test(list[i].no.slice(p.length)) && list[i].no.indexOf(p) === 0)) return i + 1;
  }
  return list.length;
}
/** «تحديث وإضافة»: الموجود يتحدّث، والجديد يدخل في مجموعته. */
function boqMerge(list, items) {
  boqFix(list);
  var lv = boqLevels(items), cur = null, main = null, at = function (s) { return list.indexOf(s); };
  function same(t, parent) { // العنوان موجود؟ الفرعي لازم يكون تحت نفس الرئيسي لو الرئيسي معروف
    var l = boqLevels(list), m = null, hit = null;
    list.forEach(function (b, i) {
      if (l[i] === 1) m = b;
      if (b.section && l[i] !== 0 && !hit && boqNorm(b.title) === boqNorm(t) && (!parent || l[i] === 1 || m === parent)) hit = b;
    });
    return hit;
  }
  items.forEach(function (it, i) {
    if (it.section) {
      var old = same(it.title, lv[i] === 2 ? main : null);
      if (lv[i] === -1) { if (!old) list.splice(cur ? boqEndOf(list, at(cur)) : list.length, 0, { section: true, title: it.title }); return; }
      if (!old) {
        old = { section: true, title: it.title, lvl: lv[i] };
        list.splice(lv[i] === 2 && main ? boqEndOfMain(list, at(main)) : list.length, 0, old);
      }
      cur = old; if (lv[i] === 1) main = old;
      return;
    }
    var b = list.filter(function (x) { return !x.section && x.no === it.no; })[0];
    if (b) { b.title = it.title; b.unit = it.unit; b.qty = it.qty; return; }
    list.splice(cur ? boqEndOf(list, at(cur)) : boqGuess(list, it.no), 0, { no: it.no, title: it.title, unit: it.unit, qty: it.qty });
  });
}
/** تعديل الهيكل: add (مجموعة جديدة تحت parent)، rename، level، del (المجموعة الفاضية بس). at + title علشان لو حد غيّر المقايسة في نفس الوقت. */
function boqStruct(list, op) {
  function sec(i, t) { if (!list[i] || !list[i].section || list[i].title !== t) throw new Error('المقايسة اتغيّرت من جهاز تاني. حدّث الصفحة وجرّب تاني.'); return i; }
  boqFix(list);
  var title = String(op.name || '').replace(/\s+/g, ' ').trim();
  if ((op.op === 'add' || op.op === 'rename') && !title) throw new Error('اكتب اسم المجموعة');
  if (op.op === 'add') {
    if (op.at == null) list.push({ section: true, title: title, lvl: 1 });
    else list.splice(boqEndOfMain(list, sec(op.at, op.title)), 0, { section: true, title: title, lvl: 2 });
  } else if (op.op === 'rename') list[sec(op.at, op.title)].title = title;
  else if (op.op === 'level') {
    sec(op.at, op.title);
    if (op.lvl === 2 && !boqLevels(list).slice(0, op.at).some(function (l) { return l === 1; })) throw new Error('مفيش مجموعة رئيسية قبلها تدخل جواها');
    list[op.at].lvl = op.lvl;
  } else if (op.op === 'del') {
    sec(op.at, op.title);
    var e = list[op.at].lvl === 1 ? boqEndOfMain(list, op.at) : boqEndOf(list, op.at);
    if (e > op.at + 1) throw new Error('المجموعة فيها بنود. انقلها أو احذفها الأول.');
    list.splice(op.at, 1);
  } else if (op.op === 'item') {
    if (list.some(function (b) { return !b.section && b.no === op.item.no; })) throw new Error('رقم البند موجود قبل كده: ' + op.item.no);
    list.splice(op.at == null ? boqEndOf(list, -1) : boqEndOf(list, sec(op.at, op.title)), 0, op.item);
  } else if (op.op === 'move') { // نقل بند (بالبنود المتفرعة منه) لمجموعة تانية
    var i = -1; list.forEach(function (b, k) { if (!b.section && b.no === op.no) i = k; });
    if (i < 0) throw new Error('البند مش موجود');
    sec(op.at, op.title);
    var g = list[op.at], mv = list.filter(function (b) { return !b.section && (b.no === op.no || b.no.indexOf(op.no) === 0 && /^[-.\/_]/.test(b.no.slice(op.no.length))); });
    mv.forEach(function (b) { list.splice(list.indexOf(b), 1); });
    var to = boqEndOf(list, list.indexOf(g));
    list.splice.apply(list, [to, 0].concat(mv));
  }
}

// ================= تبويب المقايسة =================
var BQ = { open: {}, q: '', form: null };
function boqToggle(k) { BQ.open[k] = !BQ.open[k]; BQ.form = null; rr(); }
function boqGroupHtml(g, st, d, edit) {
  var o = BQ.open[g.key], done = boqDone(g, st);
  var h = '<div class="bq l' + g.level + '"><button class="bq-h" aria-expanded="' + !!o + '" onclick="boqToggle(\'' + g.key + '\')"><span>' + ic(o ? 'down' : I18N.lang === 'en' ? 'right' : 'left') + '</span><span class="t nt">' + esc(boqName(g.title)) + '</span>' +
    (done.ph ? '<span class="chip">' + ic('camera') + done.ph + '</span>' : '') + '<span class="chip">' + g.n + ' بند</span></button>';
  if (!o) return h + '</div>';
  if (edit) h += '<div class="bq-tools"><button class="btn ghost small" onclick="boqForm(\'item\',' + g.i + ')">+ بند</button>' +
    (g.level === 1 ? '<button class="btn ghost small" onclick="boqForm(\'add\',' + g.i + ')">+ مجموعة فرعية</button>' : '') +
    '<button class="btn ghost small" onclick="boqForm(\'rename\',' + g.i + ')">✏ <span>تعديل الاسم</span></button>' +
    (g.level === 2 ? '<button class="btn ghost small" onclick="boqDo({op:\'level\',at:' + g.i + ',lvl:1})">خليها مجموعة رئيسية</button>' : g.parent.kids[0] !== g && !g.kids.length ? '<button class="btn ghost small" onclick="boqDo({op:\'level\',at:' + g.i + ',lvl:2})">دخّلها جوه المجموعة اللي قبلها</button>' : '') +
    (!g.n && !g.kids.length && !g.notes.length ? '<button class="btn ghost small danger" onclick="boqDo({op:\'del\',at:' + g.i + '})">🗑 <span>حذف</span></button>' : '') + '</div>' + boqFormHtml(g.i);
  h += g.notes.map(function (t) { return '<div class="alert warn" style="margin:8px 12px"><div class="clip" onclick="this.classList.toggle(\'open\')">' + esc(t) + '</div></div>'; }).join('');
  h += g.items.map(function (n) { return boqItemHtml(n, st, d, 0, edit); }).join('') + g.kids.map(function (k) { return boqGroupHtml(k, st, d, edit); }).join('');
  if (!g.items.length && !g.kids.length) h += '<div class="muted" style="padding:10px 13px">المجموعة دي لسه فاضية.</div>';
  return h + '</div>';
}
function boqDone(g, st) {
  var ph = 0; (function w(l) { l.forEach(function (n) { if (st[n.it.no]) ph += st[n.it.no].ph; w(n.kids); }); })(g.items);
  g.kids.forEach(function (k) { ph += boqDone(k, st).ph; });
  return { ph: ph };
}
function boqItemHtml(n, st, d, dep, edit, path) {
  var it = n.it, s = st[it.no], url = d && d.boqFolderUrl && d.boqFolderUrl[it.no], o = !n.kids.length || BQ.open[n.key] || path, phOk = vR.tab(S.project.id, 'photos') > 0;
  var h = '<div class="bq-i" style="padding-inline-start:' + (13 + dep * 16) + 'px">' +
    (n.kids.length && !path ? '<button class="round" style="width:34px;height:34px" aria-label="البنود المتفرعة" aria-expanded="' + !!o + '" onclick="boqToggle(\'' + jsArg(n.key) + '\')">' + ic(o ? 'down' : I18N.lang === 'en' ? 'right' : 'left') + '</button>' : '') +
    '<span class="code">' + esc(it.no) + '</span><div class="t"><div class="clip" onclick="this.classList.toggle(\'open\')">' + esc(it.title) + '</div>' +
    (path && n.path ? '<div class="muted nt">' + esc(n.path) + '</div>' : '') +
    '<div class="muted">' + [it.unit ? '<bdi>' + esc(it.unit) + '</bdi>' : '', it.qty && vBoqSee(S.project.id) ? '<span>الكمية</span> <bdi>' + esc(it.qty) + '</bdi>' : '', n.kids.length ? (boqLeaves(n) - 1) + ' بند متفرع' : ''].filter(Boolean).join(' · ') + '</div>' +
    (s ? '<div style="margin-top:2px">' + (!phOk ? '' : '<button class="chip tog" data-no="' + esc(it.no) + '" onclick="logFilter(this.getAttribute(\'data-no\'))">📷 ' + s.ph + ' صورة</button>') + (s.pct != null ? '<span class="chip stage-after">' + s.pct + '%</span>' : '') + (url && phOk ? ' <a class="muted" target="_blank" href="' + url + '">فولدر الدرايف</a>' : '') + '</div>' : '') + '</div>' +
    (edit && !n.up ? '<button class="btn ghost small" data-no="' + esc(it.no) + '" title="نقل لمجموعة تانية" aria-label="نقل لمجموعة تانية" onclick="boqMoveOpen(this.getAttribute(\'data-no\'))">' + ic('folder') + '</button>' : '') + '</div>';
  if (n.kids.length && o && !path) h += n.kids.map(function (k) { return boqItemHtml(k, st, d, dep + 1, edit); }).join('');
  return h;
}
/** المقايسة كلها كمجموعات بتتفتح وتتقفل. */
function boqTreeHtml(list, edit) {
  var t = boqTree(list), st = edit === null ? {} : boqStats(), d = S.project.during, q = BQ.q.trim().toLowerCase(), h = '';
  if (q && edit !== null) {
    var hits = []; t.all.forEach(function (g) { (function w(l) { l.forEach(function (n) { if ((n.it.no + ' ' + n.it.title).toLowerCase().indexOf(q) >= 0) hits.push(n); w(n.kids); }); })(g.items); });
    return hits.length ? '<div class="bq">' + hits.slice(0, 100).map(function (n) { return boqItemHtml(n, st, d, 0, false, true); }).join('') + '</div>' : '<div class="empty">مفيش بند بالبحث ده</div>';
  }
  if (t.items.length) h += '<div class="bq">' + t.items.map(function (n) { return boqItemHtml(n, st, d, 0, edit && t.kids.length); }).join('') + '</div>';
  h += t.notes.map(function (x) { return '<div class="alert warn">' + esc(x) + '</div>'; }).join('');
  return h + t.kids.map(function (g) { return boqGroupHtml(g, st, d, edit); }).join('');
}
function boqAll(on) { BQ.open = {}; if (on) boqTree(S.project.during.boq).all.forEach(function (g) { BQ.open[g.key] = true; }); rr(); }
function boqTabHtml(edit) {
  return '<div class="card"><h2>المقايسة المعتمدة (' + boqItems().length + ' بند)</h2><input data-q type="search" id="bqQ" placeholder="🔍 ابحث برقم البند أو جزء من الوصف" value="' + esc(BQ.q) + '" oninput="BQ.q=this.value;$(\'bqTree\').innerHTML=boqTreeHtml(S.project.during.boq,' + !!edit + ')">' +
    '<div class="row" style="margin:8px 0"><button class="btn ghost small" onclick="boqAll(true)">فتح كل المجموعات</button><button class="btn ghost small" onclick="boqAll(false)">قفل الكل</button></div>' +
    '<div id="bqTree">' + boqTreeHtml(S.project.during.boq, edit) + '</div>' +
    (edit ? '<div class="row" style="margin-top:10px"><button class="btn secondary small" onclick="boqForm(\'add\',null)">+ مجموعة رئيسية</button>' + (boqTree(S.project.during.boq).kids.length ? '' : '<button class="btn secondary small" onclick="boqForm(\'item\',null)">+ بند</button>') + '</div>' + boqFormHtml(null) : '') + '</div>';
}
function boqForm(op, at) { BQ.form = BQ.form && BQ.form.op === op && BQ.form.at === at ? null : { op: op, at: at }; rr(); var i = $('bf_no') || $('bf_name'); if (i) i.focus(); }
function boqFormHtml(at) {
  var f = BQ.form; if (!f || f.at !== at) return '';
  var b = at == null ? null : S.project.during.boq[at];
  if (f.op === 'item') return '<div class="acc-box" style="margin:8px 12px"><b>بند جديد</b><div class="row" style="margin-top:6px"><input id="bf_no" style="width:90px" dir="ltr" placeholder="رقم"><input id="bf_title" class="grow" placeholder="البيان"><input id="bf_unit" style="width:80px" placeholder="الوحدة"><input id="bf_qty" style="width:90px" placeholder="الكمية"><button class="btn small" onclick="boqItemSave()">إضافة</button><button class="btn ghost small" onclick="BQ.form=null;rr()">إلغاء</button></div></div>';
  return '<div class="acc-box" style="margin:8px 12px"><b>' + (f.op === 'rename' ? 'تعديل اسم المجموعة' : at == null ? 'مجموعة رئيسية جديدة' : 'مجموعة فرعية جديدة') + '</b><div class="row" style="margin-top:6px"><input id="bf_name" class="grow" placeholder="' + (at == null ? 'مثال: مجموعة بنود الأعمال الاعتيادية' : 'مثال: بنود الفك والإزالة') + '" value="' + esc(f.op === 'rename' ? b.title : '') + '">' +
    '<button class="btn small" onclick="boqDo({op:\'' + f.op + '\',at:' + at + ',name:$(\'bf_name\').value})">حفظ</button><button class="btn ghost small" onclick="BQ.form=null;rr()">إلغاء</button></div></div>';
}
function boqItemSave() {
  var it = { no: $('bf_no').value.trim(), title: $('bf_title').value.trim(), unit: $('bf_unit').value.trim(), qty: $('bf_qty').value.trim() };
  if (!it.no || !it.title) return alert('اكتب رقم البند والبيان');
  boqDo({ op: 'item', at: BQ.form.at, item: it });
}
function boqDo(op) {
  var l = S.project.during.boq, open = {}; if (op.at != null) op.title = l[op.at].title;
  // المفاتيح بمكان السطر، فبعد الحفظ نفتح نفس المجموعات باسمها
  l.forEach(function (b, i) { if (b.section && BQ.open['g' + i]) open[b.title] = 1; });
  if (op.at != null && l[op.at]) open[op.name && op.op === 'rename' ? op.name : l[op.at].title] = 1;
  busy('بحفظ المقايسة…');
  api('editBoq', S.project.id, op).then(function (p) {
    S.project = p; BQ.form = null; Object.keys(BQ.open).forEach(function (k) { if (k[0] === 'g') delete BQ.open[k]; });
    p.during.boq.forEach(function (b, i) { if (b.section && open[b.title]) BQ.open['g' + i] = true; });
    done(); closeMenu(); toast('✔ اتحفظ', 2500); rr();
  }).catch(fail);
}
function boqMoveOpen(no) {
  var t = boqTree(S.project.during.boq);
  $('menu').innerHTML = '<div class="login-box wide"><button class="login-x" onclick="closeMenu()" aria-label="إغلاق">✕</button><h2>نقل البند لمجموعة تانية</h2><div class="muted"><span class="code">' + esc(no) + '</span></div><div class="pick" style="margin-top:8px">' +
    t.all.slice(1).map(function (g) { return '<button data-no="' + esc(no) + '" style="padding-inline-start:' + (g.level === 2 ? 30 : 12) + 'px" onclick="boqDo({op:\'move\',at:' + g.i + ',no:this.getAttribute(\'data-no\')})">' + esc(boqName(g.title)) + '</button>'; }).join('') + '</div></div>';
  $('menu').classList.remove('hide');
}

// ================= اختيار البند وقت التوثيق =================
/** st: {p: مفتاح المجموعة المفتوحة، q: البحث}. name: اسم المتغير العام بتاع st. pick: الدالة اللي بتاخد رقم البند. */
function boqPickHtml(list, st, name, pick) {
  var t = boqTree(list), q = (st.q || '').trim().toLowerCase();
  var row = function (n, path) { return '<button data-no="' + esc(n.it.no) + '" onclick="' + pick + '(this.getAttribute(\'data-no\'))"><span class="code">' + esc(n.it.no) + '</span><span style="flex:1;min-width:0">' + esc(n.it.title.slice(0, 160)) + (path && n.path ? '<br><small class="muted nt">' + esc(n.path) + '</small>' : '') + '</span></button>'; };
  var nav = function (key, label, n, code) { return '<button data-k="' + esc(key) + '" onclick="' + name + '.p=this.getAttribute(\'data-k\');' + name + '.draw()">' + (code ? '<span class="code">' + esc(code) + '</span>' : ic('folder')) + '<span style="flex:1;min-width:0"><b>' + esc(label) + '</b></span><span class="chip">' + n + ' بند</span><span class="muted">←</span></button>'; };
  if (q) {
    var hits = []; t.all.forEach(function (g) { (function w(l) { l.forEach(function (n) { if ((n.it.no + ' ' + n.it.title).toLowerCase().indexOf(q) >= 0) hits.push(n); w(n.kids); }); })(g.items); });
    return '<div class="pick">' + (hits.slice(0, 60).map(function (n) { return row(n, true); }).join('') || '<div class="muted">مفيش بند بالبحث ده</div>') + '</div>';
  }
  var cur = st.p && boqFind(t, st.p) || t, chain = [], x = cur;
  while (x && x !== t) { chain.unshift(x); x = x.it ? (x.up || x.group) : x.parent; }
  var h = t.kids.length ? '<div class="crumbs"><button data-k="" onclick="' + name + '.p=\'\';' + name + '.draw()">كل المجموعات</button>' + chain.map(function (c) { return '<span class="muted">←</span><button data-k="' + esc(c.key) + '" onclick="' + name + '.p=this.getAttribute(\'data-k\');' + name + '.draw()">' + esc(c.it ? c.it.no : boqShort(c.title).slice(0, 34)) + '</button>'; }).join('') + '</div>' : '';
  h += '<div class="pick" style="margin-top:6px">';
  if (cur.it) h += row(cur) + cur.kids.map(function (n) { return n.kids.length ? nav(n.key, n.it.title.slice(0, 120), boqLeaves(n), n.it.no) : row(n); }).join('');
  else h += cur.items.map(function (n) { return n.kids.length ? nav(n.key, n.it.title.slice(0, 120), boqLeaves(n), n.it.no) : row(n); }).join('') + cur.kids.map(function (g) { return nav(g.key, boqName(g.title), g.n); }).join('');
  return h + '</div>';
}
var WP = { p: '', q: '', draw: function () { var el = $('boqPick'); if (el) { WP.q = W.q; el.innerHTML = boqPickHtml(S.project.during.boq, WP, 'WP', 'pickBoq'); } } };
function drawBoqPick() { WP.draw(); }
function pickBoq(no) { W.boq = no; W.q = ''; rr(); }
