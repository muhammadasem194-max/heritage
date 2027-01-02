/**
 * الدراسات والعطاءات: التصوير من جوه خطوة السيناريو. كل مكان تصوير = خطوة (step) لوحدها، والخطوة الأم بتجمعهم (grp).
 * الصورة بتفضل محفوظة جوه المكان، ومعاها رقم الخطوة (step)، فالكود واسم الملف والتلفيات زي ما هم. تعديل كلام الخطوة أو ترتيبها ما بيغيّرش رقمها.
 * الشاشات دي بتفتح لما القاعدة تبقى phase35 بس (link في رد tn_pull). من غيرها الخطوات القديمة زي ما هي (tnSteps).
 * الحفظ كله من tenders-out.js: على الموبايل الأول.
 */
var TNL_EL = ['D', 'O', 'W', 'C', 'F'];
function tnlOn(c) { return !!(c && c.d && c.d.link); }
function tnlHead(m, s) { var h = s.data.grp && m[s.data.grp]; return h && h.kind === 'step' && h.id !== s.id ? h : null; }
/** الخطوات الأم بترتيبها، وأماكن التصوير تحت كل واحدة، والصور على كل خطوة، والصور اللي على المكان من غير خطوة. m = tniAll */
function tnlIdx(m) {
  var x = { heads: [], pts: {}, ph: {}, loose: {} }, l = tniKids(m, 'step').sort(function (a, b) { return tnSort(a) - tnSort(b) || a.seq - b.seq; });
  l.forEach(function (s) { var h = tnlHead(m, s); if (h) (x.pts[h.id] = x.pts[h.id] || []).push(s); else x.heads.push(s); });
  tniKids(m, 'photo').sort(function (a, b) { return a.seq - b.seq; }).forEach(function (p) { var s = p.data.step; if (s && m[s]) (x.ph[s] = x.ph[s] || []).push(p); else (x.loose[p.parent] = x.loose[p.parent] || []).push(p); });
  return x;
}
/** أماكن التصوير بتاعة الخطوة: اللي تحتها، أو هي نفسها. */
function tnlPts(x, h) { return x.pts[h.id] || [h]; }
function tnlN(x, s) { return (x.ph[s.id] || []).length; }
/** محتاجة صورة؟ خطوة كلام بس (اسأل الحارس) ما بتتحسبش ناقصة. */
function tnlWant(x, s) { var d = s.data; return !!(d.grp || d.el || d.shot || d.place || tnlN(x, s)); }
/** ok اتصوّر، no ليها سبب متسجل، miss ناقص، '' مش محتاجة صورة. */
function tnlIs(x, s) { return s.data.no ? 'no' : tnlN(x, s) >= (+s.data.need || 1) ? 'ok' : tnlWant(x, s) ? 'miss' : ''; }
function tnlName(s) { return s.data.lab || s.data.title; }
function tnlDone(id, rid, on) { var m = tniAll(id), s = m[rid]; if (!s) return; tnoSave(id, 'step', tniSt(s), null, Object.assign({}, s.data, { done: on })).then(function (r) { toast(r, 3000); tnDraw(id); }); }

// ================= شاشة الخطوات =================
function tnlTab(id, c, t, w) {
  var m = tniAll(id), x = tnlIdx(m), on = tnS().on, full = w && !c.kept, one = full ? vBtn('إضافة خطوة', 'tnStepForm(\'' + id + '\')', 'plus', 'ghost') : '', h = tnoBar(id);
  if (!x.heads.length) return h + (full ? vSec('سيناريو المعاينة', tnScnBox(id, c), one) : vSec('خطوات المعاينة', vEmpty('لسه مفيش خطوات.'))) + tnlFree(id, w);
  h += vSec('خطوات المعاينة', tnlTop(id, c, m, x), full ? '<span class="vacts">' + vBtn('سيناريو جديد', 'tnScnOpen(\'' + id + '\')', 'projects', 'secondary') + one + '</span>' : '');
  return h + x.heads.map(function (s, i) { return tnlCard(id, c, m, x, s, i, w, full, on); }).join('') + tnlFree(id, w);
}
function tnlTop(id, c, m, x) { var l = x.heads, ok = l.filter(function (s) { return s.data.done; }).length; return '<div class="vpw">' + vPct(ok / l.length * 100) + '<span><b class="vn">' + ok + '</b> / <b class="vn">' + l.length + '</b></span></div>'; }
function tnlFree(id, w) { return w ? '<div class="sl-f">' + vBtn('صورة بره الخطوات', 'tnlOpen(\'' + id + '\',\'\')', 'camera', 'secondary') + '</div>' : ''; }
function tnlCard(id, c, m, x, s, i, w, full, on) {
  var d = s.data, a = '\'' + id + '\',\'' + s.id + '\'', pts = tnlPts(x, s), solo = !x.pts[s.id], mm = pts.filter(function (p) { return tnlIs(x, p) === 'miss'; }).length, want = pts.some(function (p) { return tnlIs(x, p); }), p = d.place && m[d.place], k = on.order ? 'order' : s.id, b = d.boq || !d.noboq, n = tnlN(x, s);
  return '<section class="card sl-s' + (d.done ? ' done' : '') + '" data-step="' + s.id + '"' + (on[s.id] ? ' data-busy' : '') + '><div class="sl-h"><b class="tnn vn">' + (i + 1) + '</b><span class="grow"><b class="nt">' + esc(d.title) + '</b><small>' + (p ? tniCode(p) + ' <span class="nt">' + esc(p.data.name || '') + '</span>' : d.el || d.shot ? '<span class="vb wait">لسه من غير مكان</span>' : '') + tniState(s) + '</small></span>' + (want ? '<span class="vb ' + (mm ? 'bad' : 'ok') + '">' + (mm ? '<span>ناقص</span> <b class="vn">' + mm + '</b>' : 'كامل') + '</span>' : '') + '</div>' +
    (d.shot ? '<div class="sl-w"><b>صوّر:</b> <span class="nt tnt">' + esc(d.shot) + '</span></div>' : '') + (d.note ? '<div class="sl-w"><b>ملاحظة:</b> <span class="nt tnt">' + esc(d.note) + '</span></div>' : '') + (b ? '<div class="sl-w muted">' + tniBoq(c, d) + '</div>' : '') +
    (solo ? '' : '<div class="sl-g">' + pts.map(function (q) { return tnlTile(id, x, q); }).join('') + '</div>') +
    '<div class="sl-a"><label class="sl-o"><input type="checkbox" aria-label="خلصت"' + (d.done ? ' checked' : '') + (w && !on[k] ? '' : ' disabled') + ' onchange="tnlDone(' + a + ',this.checked)"><span>خلصت</span></label><span class="vacts">' + (n ? '<button class="btn small ghost" onclick="tnlOpen(' + a + ')">' + ic('image') + '<span>الصور:</span> <b class="vn">' + n + '</b></button>' : '') + (solo && w ? vBtn('صوّر', 'tnlOpen(' + a + ')', 'camera', mm ? 'pri' : 'ghost') : '') + '</span></div>' +
    (full ? '<div class="vacts sl-e">' + (i ? tnIcon('up', 'لفوق', 'tnStepMove(' + a + ',-1)', k) : '') + (i < x.heads.length - 1 ? tnIcon('down', 'لتحت', 'tnStepMove(' + a + ',1)', k) : '') + tnIcon('edit', 'تعديل', 'tnStepForm(' + a + ')', k) + tnIcon('trash', 'مسح', 'tnlDel(' + a + ')', k) + '</div>' : '') + '</section>';
}
function tnlTile(id, x, p) { var st = tnlIs(x, p), n = tnlN(x, p), need = +p.data.need || 1; return '<button class="sl-t ' + st + '" onclick="tnlOpen(\'' + id + '\',\'' + p.id + '\')"><b class="nt" dir="auto">' + esc(tnlName(p)) + '</b><small>' + (st === 'no' ? 'ماينفعش' : n ? ic('camera') + '<span class="vn">' + n + (need > 1 ? '/' + need : '') + '</span>' : 'ناقص') + '</small></button>'; }
/** مسح خطوة: اللي تحتها بيتمسح معاها، إلا اللي عليه صور. الصور نفسها ما بتتمسحش. */
function tnlDel(id, rid) {
  var m = tniAll(id), c = tnCur(id), x = tnlIdx(m), s = c.items[rid], pts = x.pts[rid] || [], keep = pts.filter(function (p) { return tnlN(x, p) || p.data.no; }), n = s ? tnlN(x, s) : 0; if (!s) return;
  var l = [s].concat(pts.filter(function (p) { return keep.indexOf(p) < 0 && c.items[p.id]; }).map(function (p) { return c.items[p.id]; }));
  askBox({ icon: 'trash', title: 'مسح الخطوة؟', text: String(s.data.title).slice(0, 160) + (l.length > 1 ? '\nوأماكن التصوير اللي تحتها: ' + (l.length - 1) : '') + (keep.length ? '\nأماكن عليها صور وهتفضل: ' + keep.length : '') + (n ? '\nالصور هتفضل في مكانها: ' + n : ''), ok: 'امسح', cancel: 'رجوع', warn: true }).then(function (y) {
    if (y) tnDo(id, l.map(function (i) { return i.id; }), function () { return tnPush(id, l.map(function (i) { return { id: i.id, kind: 'step', base: i.ver, del: true }; })); }, 'اتمسحت', function (c) { return l.every(function (i) { return !c.items[i.id] || c.items[i.id].del; }); }).catch(tnQuiet);
  });
}

// ================= الصورة تخص إيه =================
/** الفراغ أو الواجهة اللي المكان جواها، أو هو نفسه. */
function tnlTopOf(m, p) { while (p && p.data.type === 'surface') p = m[p.parent]; return p; }
function tnlLabel(p) { return (p.code || tniKind(p)) + (p.data.name ? ' — ' + p.data.name : ''); }
function tnlNorm(s) { return vNorm(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
/** أسطح الفراغ (وأجزاؤه) من النوع ده. */
function tnlSurf(m, sp, el) { return tniKids(m, 'place', undefined, function (p) { return p.data.type === 'surface' && p.data.s === el && (p.parent === sp || m[p.parent] && m[p.parent].data.zof === sp); }); }
function tnlOpen(id, step) {
  var m = tniAll(id), s = step && m[step], h = s && tnlHead(m, s), p = s && (m[s.data.place] || h && m[h.data.place]), top = tnlTopOf(m, p), last = TN.slp && TN.slp[id];
  TN.sh = { id: id, step: s ? step : '', sp: top ? top.id : last && m[last] ? last : '', el: p && p.data.type === 'surface' ? p.data.s : s && s.data.el || h && h.data.el || '', pl: p && p.data.type === 'surface' ? p.id : '' }; tnlGuess(m); tnlSheet();
}
/** سطح واحد من النوع ده، أو اسمه هو اسم العنصر في السيناريو: بيتختار لوحده. */
function tnlGuess(m) {
  var z = TN.sh, s = z.step && m[z.step], l = z.sp && z.el ? tnlSurf(m, z.sp, z.el) : []; if (z.pl && l.some(function (p) { return p.id === z.pl; })) return; z.pl = '';
  var n = s && s.data.lab ? l.filter(function (p) { return tnlNorm(p.data.name) === tnlNorm(s.data.lab); }) : []; if (n.length === 1) z.pl = n[0].id; else if (l.length === 1 && !(s && s.data.lab)) z.pl = l[0].id;
}
function tnlSet(k, v) { var z = TN.sh; z[k] = v; if (k !== 'pl') { z.pl = ''; tnlGuess(tniAll(z.id)); } tnlSheet(); }
/** المكان اللي الصورة هتتسجل عليه، أو رسالة بالناقص. */
function tnlWhere(m) { var z = TN.sh, sp = m[z.sp]; if (!sp) return { no: 'اختار المكان الأول.' }; if (sp.data.type === 'facade' || !z.el) return { id: sp.id }; return z.pl && m[z.pl] ? { id: z.pl } : { no: 'اختار الكود الأول.' }; }
function tnlPics(id, m, x, z) {
  var l = z.step ? x.ph[z.step] || [] : []; if (!l.length) return '';
  return '<div class="sl-p">' + l.map(function (p) { var q = m[p.parent]; return '<figure onclick="tniShow(\'' + id + '\',\'' + p.id + '\')">' + tniImg(p) + '<figcaption>' + (q ? tniCode(q) : '') + '</figcaption>' + (p.wait ? '<small>على الموبايل</small>' : p.file ? '<small class="ok">اترفعت</small>' : '<small>ما اترفعتش</small>') + '</figure>'; }).join('') + '</div>';
}
function tnlSheet() {
  var z = TN.sh, id = z.id, c = tnCur(id), m = tniAll(id), x = tnlIdx(m), s = z.step && m[z.step], h = s && (tnlHead(m, s) || s), w = c.d && c.d.can.write, sp = m[z.sp], full = w && !c.kept, y = document.querySelector('#vm .vm-c'), top = y && $('sl_sheet') ? y.scrollTop : 0;
  var body = '<div id="sl_sheet">' + (s ? '<div class="sl-l"><span class="vb ok"><span>خطوة</span> <b class="vn">' + (x.heads.indexOf(h) + 1) + '</b></span><span class="nt grow">' + esc(h.data.title) + '</span>' + (full && s !== h ? '<span class="vacts">' + tnIcon('edit', 'تعديل', 'vClose();tnStepForm(\'' + id + '\',\'' + s.id + '\')') + tnIcon('trash', 'مسح', 'vClose();tnlDel(\'' + id + '\',\'' + s.id + '\')') + '</span>' : '') + '</div>' + tnlWords(s, h) : '<div class="muted">الصورة هتتسجل على المكان اللي تختاره، من غير خطوة.</div>') + '<div id="sl_pics">' + tnlPics(id, m, x, z) + '</div>';
  if (w) {
    var tops = tniKids(m, 'place', undefined, function (p) { return p.data.type !== 'surface'; }), sf = sp && z.el ? tnlSurf(m, z.sp, z.el) : [], opt = function (p) { return '<option class="nt" value="' + p.id + '"' + (p.id === z.sp || p.id === z.pl ? ' selected' : '') + '>' + esc(tnlLabel(p)) + '</option>'; }, loose = s && sp && !tnlWhere(m).no ? x.loose[tnlWhere(m).id] || [] : [];
    if (loose.length) body += '<div class="alert row"><span class="grow"><span>صور على المكان ده من غير خطوة:</span> <b class="vn">' + loose.length + '</b></span>' + vBtn('اربطها بالخطوة دي', 'tnlTake()', 'check', 'secondary') + '</div>';
    body += '<h3 class="sl-q">الصورة الجاية تخص إيه؟</h3><label for="sl_sp">المكان</label><select id="sl_sp" onchange="tnlSet(\'sp\',this.value)"><option value="">— اختار —</option>' + tops.map(opt).join('') + tnlNewOpt(z, 'sp') + '</select>' + tnlNewSp(z) +
      (sp && sp.data.type === 'space' || z.sp === '+' ? '<label>نوع العنصر</label><div class="sl-c">' + [['', 'المكان كله']].concat(TNL_EL.map(function (k) { return [k, TNI_S[k]]; })).map(function (k) { return '<button type="button" class="chip tog' + (k[0] === z.el ? ' on' : '') + '" aria-pressed="' + (k[0] === z.el) + '" onclick="tnlSet(\'el\',\'' + k[0] + '\')">' + k[1] + '</button>'; }).join('') + '</div>' + (z.el ? '<label for="sl_pl">الكود</label><select id="sl_pl" onchange="tnlSet(\'pl\',this.value)"><option value="">— اختار —</option>' + sf.map(opt).join('') + tnlNewOpt(z, 'pl') + '</select>' + tnlNewPl(z, s, sf) : '') : '') + tnlDmg(z, m);
  }
  var pts = s ? tnlPts(x, h) : [], i = pts.indexOf(s), nx = s && pts.slice(i + 1).concat(pts.slice(0, Math.max(0, i))).filter(function (p) { return tnlIs(x, p) === 'miss'; })[0];
  if (nx) body += '<div class="sl-b">' + vBtn('<span>اللي بعده:</span> <b class="nt" dir="auto">' + esc(tnlName(nx)) + '</b>', 'tnlOpen(\'' + id + '\',\'' + nx.id + '\')', '', 'ghost') + '</div>';
  vModal(s ? (s.data.el ? '<span>' + TNI_S[s.data.el] + '</span> ' : '') + '<span class="nt" dir="auto">' + esc(s.data.lab || (s === h ? 'تصوير الخطوة' : s.data.title)) + '</span>' : 'صورة بره الخطوات', body + '</div>', w ? '<button class="btn" id="sl_shoot" onclick="tnlShoot()">' + ic('camera') + '<span>صوّر</span></button>' : '');
  y = document.querySelector('#vm .vm-c'); if (y) y.scrollTop = top; tniLoad(id);
}
function tnlWords(s, h) { var f = function (t, v) { return v ? '<div class="sl-w"><b>' + t + '</b> <span class="nt tnt">' + esc(v) + '</span></div>' : ''; }; return f('صوّر:', s.data.shot || h.data.shot) + f('ملاحظة:', s.data.note || h.data.note); }
function tnlNewOpt() { return ''; }
function tnlNewSp() { return ''; }
function tnlNewPl(z, s, sf) { return sf.length ? '' : '<div class="muted">مفيش عناصر متسجلة من النوع ده هنا. سجّلها من «المعاينة» الأول.</div>'; }
function tnlDmg() { return ''; }
/** المربوط بالصورة بيتحدد من لحظة الدوس. تغيير الشاشة والكاميرا مفتوحة ما بيغيّرش حاجة. */
function tnlShoot() {
  var z = TN.sh, id = z.id, m = tniAll(id), to = tnlWhere(m), step = z.step; if (to.no) return toast(to.no, 4000);
  TN.slp = TN.slp || {}; if (m[z.sp]) TN.slp[id] = z.sp;
  tniShoot(id, to.make || to.id, 'general', { data: Object.assign(step ? { step: step } : {}, tnlMore(z)), then: function (at) { tnlBind(id, step, at); if (TN.sh === z && $('sl_sheet')) { tnlAfter(z, at); tnlSheet(); } } });
}
function tnlMore() { return {}; }
function tnlAfter() { }
/** أول صورة لعنصر لسه من غير مكان: مكانه بيتحفظ على الخطوة، فاللي بعده يلاقيه جاهز. */
function tnlBind(id, step, at) {
  var m = tniAll(id), s = step && m[step], p = s && m[s.data.place], n = m[at]; if (!s || !s.data.el || !n || n.data.type !== 'surface' || n.data.s !== s.data.el || p && p.data.type === 'surface') return;
  return tnoSave(id, 'step', tniSt(s), null, Object.assign({}, s.data, { place: at }));
}
/** بيربط صور متصورة بخطوة (أو بيفك الربط لو step فاضي). الصورة اللي بتترفع في اللحظة دي بتستنى. */
function tnlLink(id, l, step) {
  var go = l.filter(function (p) { return !(p.wait && tnoSent(p.wait)); }), no = l.length - go.length, msg = '';
  return go.reduce(function (q, p) { return q.then(function () { return tnoSave(id, 'photo', tniSt(p), p.parent, Object.assign({}, p.data, { step: step })); }).then(function (r) { msg = r; }); }, Promise.resolve()).then(function () { toast(no ? 'صور بتترفع دلوقتي وما اتربطتش: ' + no + '. جرّب بعد شوية.' : msg, no ? 6000 : 3000); tnDraw(id); });
}
function tnlTake() { var z = TN.sh, m = tniAll(z.id), l = tnlIdx(m).loose[tnlWhere(m).id] || []; tnlLink(z.id, l, z.step).then(function () { if (TN.sh === z && $('sl_sheet')) tnlSheet(); }); }
/** في شاشة الصورة: خطوتها، وتغييرها بدوسة. */
function tnlInfo(id, p, w) {
  var c = tnCur(id); if (!tnlOn(c)) return ''; var m = tniAll(id), x = tnlIdx(m), s = m[p.data.step], n = function (h, q) { return (x.heads.indexOf(h) + 1) + '. ' + (q === h ? h.data.title : tnlName(q)); };
  if (!w) return '<div class="muted">' + (s ? '<span>الخطوة:</span> <span class="nt">' + esc(n(tnlHead(m, s) || s, s)) + '</span>' : p.data.step ? 'خطوتها اتشالت' : '') + '</div>';
  return (p.data.step && !s ? '<div class="alert warn">خطوتها اتشالت. الصورة في مكانها، واختار لها خطوة لو عايز.</div>' : '') + '<label for="sl_ps">الخطوة</label><select id="sl_ps" onchange="tnlMoveTo(\'' + id + '\',\'' + p.id + '\',this.value)"><option value="">من غير خطوة</option>' + x.heads.map(function (h) { return [h].concat(x.pts[h.id] || []).map(function (q) { return '<option class="nt" value="' + q.id + '"' + (s === q ? ' selected' : '') + '>' + esc((q === h ? '' : '— ') + n(h, q)) + '</option>'; }).join(''); }).join('') + '</select>';
}
function tnlMoveTo(id, pid, step) { var p = tniAll(id)[pid]; if (p) tnlLink(id, [p], step).then(function () { if ($('sl_ps')) tniShow(id, pid); }); }
/** المطلوب في صفحة المكان، بزرار تصوير لكل خطوة. */
function tnlNeeds(id, c, m, p, w) {
  var l = tnkNeed(c, m, p), x = tnlIdx(m); if (!l.length) return '';
  return vSec('المطلوب هنا', l.map(function (s0) {
    var s = m[s0.id] || s0, q = m[s.data.place], n = tnlN(x, s), st = tnlIs(x, s), a = '\'' + id + '\',\'' + s.id + '\''; return '<div class="vpr tns' + (s.data.done ? ' done' : '') + '"><input type="checkbox" aria-label="خلصت"' + (s.data.done ? ' checked' : '') + (w ? '' : ' disabled') + ' onchange="tnlDone(' + a + ',this.checked)"><span class="grow"><b class="nt">' + esc(s.data.title) + '</b> ' + (st === 'miss' ? '<span class="vb bad">ناقص</span>' : n ? '<span class="vb ok">' + ic('camera') + ' <b class="vn">' + n + '</b></span>' : '') + (s.data.shot ? '<small><span>صوّر:</span> <span class="nt">' + esc(s.data.shot) + '</span></small>' : '') + '<small>' + tniBoq(c, s.data) + '</small>' + (s.data.note ? '<small class="nt">' + esc(s.data.note) + '</small>' : '') + '</span><span class="vacts">' + (q && q.id !== p.id ? vBtn(tniCode(q), 'vgo(\'tender/' + id + '/ins/' + q.id + '\')', '', 'ghost') : '') + (w ? vBtn('صوّر للخطوة', 'tnlOpen(' + a + ')', 'camera', st === 'miss' ? 'pri' : 'ghost') : '') + '</span></div>';
  }).join(''), '<em class="vcnt">' + l.filter(function (s) { return tnlOpenYet(x, m[s.id] || s); }).length + '</em>');
}
/** لسه مطلوبة: ناقصة صور، أو خطوة كلام ما اتعلّمتش. */
function tnlOpenYet(x, s) { var st = tnlIs(x, s); return st === 'miss' || !st && !s.data.done; }
(function () {
  // تبويب الخطوات بالشكل الجديد لما القاعدة تبقى جاهزة بس
  TNX.tabs.forEach(function (x) {
    if (x[0] !== 'steps') return; var old = x[4], n = x[3]; x[4] = function (id, c, t, w) { if (!tnlOn(c)) return old(id, c, t, w); setTimeout(function () { tniLoad(id); }, 0); return tnlTab(id, c, t, w); };
    x[3] = function (c) { return tnlOn(c) ? tnAll(c, 'step').filter(function (s) { return !tnlHead(c.items, s) || tnlHead(c.items, s).del; }).length : n(c); };
  });
  // صورة اترفعت والشاشة مفتوحة: حالتها بتتغيّر من غير ما الاختيارات تتمسح
  var d = tnoDraw; tnoDraw = function (t) { d(t); var z = TN.sh, e = $('sl_pics'); if (e && z && z.id && tnCur(z.id)) { var m = tniAll(z.id); e.innerHTML = tnlPics(z.id, m, tnlIdx(m), z); tniLoad(z.id); } };
})();
