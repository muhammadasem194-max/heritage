/**
 * الدراسات والعطاءات: التصوير من جوه خطوة السيناريو. كل مكان تصوير = خطوة (step) لوحدها، والخطوة الأم بتجمعهم (grp).
 * الصورة بتفضل محفوظة جوه المكان، ومعاها رقم الخطوة (step)، فالكود واسم الملف والتلفيات زي ما هم. تعديل كلام الخطوة أو ترتيبها ما بيغيّرش رقمها.
 * الشاشات دي بتفتح لما القاعدة تبقى phase35 بس (link في رد tn_pull). من غيرها الخطوات القديمة زي ما هي (tnSteps).
 * الحفظ كله من tenders-out.js: على الموبايل الأول.
 */
var TNL_EL = ['D', 'O', 'W', 'C', 'F', 'P', 'S', 'X'];
/** الوش أو الجزء. الباب والشباك ما بيكملوش غير بالوش الخارجي والداخلي (أول اتنين)، أو سبب مكتوب للوش اللي ماينفعش. */
var TNL_F = { D: ['الوش الخارجي', 'الوش الداخلي', 'الحلق', 'المفصلات والكالون', 'تفصيلة'], O: ['من بره', 'من جوه', 'الحلق', 'تفصيلة'], W: ['الحائط كله', 'الجزء العلوي', 'الجزء السفلي', 'تفصيلة'], C: ['السقف كله', 'الكرنيش', 'تفصيلة'], F: ['الأرضية كلها', 'الوزرة', 'تفصيلة'], P: ['العمود كله', 'التاج', 'البدن', 'القاعدة', 'تفصيلة'], S: ['السلم كله', 'الدرج', 'الدرابزين', 'تفصيلة'], X: ['العنصر كله', 'تفصيلة'] };
var TNL_NO = ['no_out', 'no_in'];
function tnlTwo(el) { return el === 'D' || el === 'O'; }
/** السلم فراغ بدور ST زي التكويد (ST01)، مش سطح. */
function tnlSt(p) { return !!p && p.data.type === 'space' && p.data.lv === 'ST'; }
function tnlPlEl(p) { return !p ? '' : p.data.type === 'surface' ? p.data.s : tnlSt(p) ? 'S' : ''; }
function tnlEl(m, s) { return s.data.el || tnlPlEl(m[s.data.place]); }
function tnlOn(c) { return !!(c && c.d && c.d.link); }
function tnlHead(m, s) { var h = s.data.grp && m[s.data.grp]; return h && h.kind === 'step' && h.id !== s.id ? h : null; }
/** الخطوات الأم بترتيبها، وأماكن التصوير تحت كل واحدة، والصور على كل خطوة، والصور اللي على المكان من غير خطوة. m = tniAll */
function tnlIdx(m) {
  var x = { m: m, heads: [], pts: {}, ph: {}, loose: {} }, l = tniKids(m, 'step').sort(function (a, b) { return tnSort(a) - tnSort(b) || a.seq - b.seq; });
  l.forEach(function (s) { var h = tnlHead(m, s); if (h) (x.pts[h.id] = x.pts[h.id] || []).push(s); else x.heads.push(s); });
  tniKids(m, 'photo').sort(function (a, b) { return a.seq - b.seq; }).forEach(function (p) { var s = p.data.step; if (s && m[s]) (x.ph[s] = x.ph[s] || []).push(p); else (x.loose[p.parent] = x.loose[p.parent] || []).push(p); });
  return x;
}
/** أماكن التصوير بتاعة الخطوة: اللي تحتها، أو هي نفسها. */
function tnlPts(x, h) { return x.pts[h.id] || [h]; }
function tnlN(x, s) { return (x.ph[s.id] || []).length; }
/** محتاجة صورة؟ خطوة كلام بس (اسأل الحارس) ما بتتحسبش ناقصة. */
function tnlWant(x, s) { var d = s.data; return !!(d.grp || d.el || d.shot || d.place || tnlN(x, s)); }
/** st: ok اتصوّر، no ليها سبب متسجل، miss ناقص، '' مش محتاجة صورة. left: وشوش الباب أو الشباك الناقصة (0 بره، 1 جوه). السبب بيحل محل صورة الوش بتاعه. */
function tnlState(x, s) {
  var d = s.data, el = tnlEl(x.m, s), l = x.ph[s.id] || [], n = l.length, need = +d.need || 1, no = 0, left = [];
  if (tnlTwo(el)) TNL_NO.forEach(function (k, i) { if (l.some(function (p) { return p.data.face === TNL_F[el][i]; })) return; if (d.no || d[k]) no++; else left.push(i); });
  var st = tnlTwo(el) ? !left.length && n + no >= need ? n ? 'ok' : 'no' : 'miss' : n >= need ? 'ok' : d.no ? 'no' : tnlWant(x, s) ? 'miss' : ''; return { st: st, n: n, need: need, left: left, two: tnlTwo(el) };
}
function tnlIs(x, s) { return tnlState(x, s).st; }
function tnlName(s) { return s.data.lab || s.data.title; }
function tnlDone(id, rid, on) { var m = tniAll(id), s = m[rid]; if (!s) return; tnoSave(id, 'step', tniSt(s), null, Object.assign({}, s.data, { done: on })).then(function (r) { toast(r, 3000); tnDraw(id); }); }

// ================= شاشة الخطوات =================
function tnlTab(id, c, t, w) {
  var m = tniAll(id), x = tnlIdx(m), on = tnS().on, full = w && !c.kept, one = full ? vBtn('إضافة خطوة', 'tnStepForm(\'' + id + '\')', 'plus', 'ghost') : '', h = tnoBar(id);
  if (!x.heads.length) return h + (full ? vSec('سيناريو المعاينة', tnScnBox(id, c), one) : vSec('خطوات المعاينة', vEmpty('لسه مفيش خطوات.'))) + tnlFree(id, w);
  h += vSec('خطوات المعاينة', tnlTop(id, c, m, x), full ? '<span class="vacts">' + vBtn('سيناريو جديد', 'tnScnOpen(\'' + id + '\')', 'projects', 'secondary') + one + '</span>' : '');
  var only = tnlOnly(id), l = x.heads.map(function (s, i) { return only && !tnlPts(x, s).some(function (p) { return tnlOpenYet(x, p); }) ? '' : tnlCard(id, c, m, x, s, i, w, full, on, only); }).join('');
  return h + (l || vEmpty('مفيش حاجة ناقصة.')) + tnlFree(id, w, true);
}
/** العدد على أماكن التصوير، مش على الخطوات الأم: خطوة تحتها 17 باب = 17. */
function tnlCount(x) { var o = { ok: 0, miss: 0, no: 0, l: [] }; x.heads.forEach(function (h) { tnlPts(x, h).forEach(function (s) { var k = tnlIs(x, s); if (k) o[k]++; if (k === 'miss') o.l.push(s); }); }); o.all = o.ok + o.miss + o.no; return o; }
function tnlTop(id, c, m, x) {
  var l = x.heads, ok = l.filter(function (s) { return s.data.done; }).length, n = tnlCount(x), last = tniKids(m, 'photo').filter(function (p) { return p.file; }).map(function (p) { return p.data.at || ''; }).sort().pop(), box = function (k, v, t) { return '<div class="' + k + '"><b class="vn">' + v + '</b><span>' + t + '</span></div>'; };
  return (n.all ? '<div class="sl-k">' + box('ok', n.ok, 'اتصوّر') + box(n.miss ? 'bad' : '', n.miss, 'ناقص') + box('', n.no, 'ماينفعش يتصور') + '</div><div class="vpw" style="margin:10px 0 2px">' + vPct((n.ok + n.no) / n.all * 100) + '<span><b class="vn">' + (n.ok + n.no) + '</b> / <b class="vn">' + n.all + '</b></span></div>' : '') +
    '<div class="muted"><span>خطوات اتعلّم عليها خلصت:</span> <b class="vn">' + ok + '</b> / <b class="vn">' + l.length + '</b>' + (last ? '<br><span>آخر صورة وصلت السيرفر اتصوّرت:</span> ' + tnzAt(last) : '') + (n.all ? '<br><span>العدد من اللي وصل السيرفر ومن الموبايل ده. الصور اللي على موبايلات تانية مش محسوبة لحد ما تترفع.</span>' : '') + '</div>' + tnlLeftBar(id, c) +
    '<label class="sl-o"><input type="checkbox" id="sl_only"' + (tnlOnly(id) ? ' checked' : '') + ' onchange="TN.slo=TN.slo||{};TN.slo[\'' + id + '\']=this.checked;tnDraw()"><span>الناقص بس</span></label>';
}
function tnlOnly(id) { return !!(TN.slo && TN.slo[id]); }

// ---------- «خلصنا الموقع» ----------
/** إشعار للمديرين بالناقص، وما بيمنعش حد يمشي. بيتكتب على الموبايل باسم صاحبه، وبيتبعت لما النت يبقى موجود، ورقمه ثابت فما بيتكررش. */
function tnlLefts() { try { return JSON.parse(localStorage.getItem('tn_left_' + vMe()) || '[]'); } catch (e) { return []; } }
function tnlLeftPut(l) { var k = 'tn_left_' + vMe(); if (l.length) localStorage.setItem(k, JSON.stringify(l)); else localStorage.removeItem(k); }
function tnlLeftBar(id, c) {
  var q = tnlLefts().filter(function (x) { return x.t === id; })[0], d = c.d.left, n = function (t, v) { return v ? ' · <span>' + t + '</span> <b class="vn">' + v + '</b>' : ''; };
  return (q ? '<div class="alert warn" style="margin:8px 0 0">«خلصنا الموقع» لسه على الموبايل، وهتتبعت للمديرين لما النت يرجع.</div>' : '') + (d ? '<div class="alert" style="margin:8px 0 0"><span>آخر «خلصنا الموقع»:</span> <span class="nt">' + esc(d.by) + '</span> · ' + tnzAt(d.at) + n('ناقص', d.miss) + n('كان لسه على الموبايل:', d.pend) + '</div>' : '');
}
function tnlLeftAsk(id) {
  var m = tniAll(id), x = tnlIdx(m), n = tnlCount(x), pend = tnoMine(id).length, l = n.l.map(tnlName).join('، ').slice(0, 300), q = function (t, v) { return v ? '\n' + t + ' ' + v : ''; };
  askBox({ icon: 'pin', title: 'خلصنا الموقع؟', text: (n.miss ? 'أماكن ناقصة: ' + n.miss + '\n' + l : 'مفيش أماكن ناقصة في السيناريو.') + q('حاجات لسه على الموبايل:', pend) + '\nالمديرين هيوصلهم إشعار بالناقص. تقدر تمشي وتكمّل بعدين عادي.', ok: 'خلصنا الموقع', cancel: 'رجوع' }).then(function (y) {
    if (!y) return; tnlLeftPut(tnlLefts().filter(function (r) { return r.t !== id; }).concat([{ op: tnId(), t: id, at: new Date().toISOString(), miss: n.miss, pend: pend, list: l }])); toast(navigator.onLine === false ? 'محفوظ على الموبايل، وهيتبعت للمديرين لما النت يرجع.' : 'بيتبعت للمديرين…', 4000); tnDraw(id); tnlLeftGo();
  });
}
function tnlLeftGo() {
  var me = vMe(), r = tnlLefts()[0]; if (!r || TN.lrun || navigator.onLine === false || !signedIn() || !PROF || PROF.off || PROF.status !== 'active') return; TN.lrun = true; var s = TN;
  var drop = function () { if (vMe() === me) tnlLeftPut(tnlLefts().filter(function (x) { return x.op !== r.op; })); };
  return tnTime(tnRpc('tn_left', { p_tender: r.t, p_op: r.op, p_at: r.at, p_miss: r.miss, p_pend: r.pend, p_list: r.list }).then(tnTrue), 30000).then(function () { drop(); s.lrun = false; toast('✔ المديرين وصلهم إنكم خلصتوا الموقع', 4000); tnPull(r.t).catch(tnQuiet).then(function () { tnDraw(r.t); }); return tnlLeftGo(); }, function (e) {
    s.lrun = false; if (tnAuth(e) || e.lost || tnoNet(e)) return; drop(); toast('«خلصنا الموقع» ما وصلتش. ' + e.message, 6000); tnDraw(r.t); return tnlLeftGo();
  });
}
function tnlFree(id, w, left) { return w ? '<div class="sl-f">' + vBtn('صورة بره الخطوات', 'tnlOpen(\'' + id + '\',\'\')', 'camera', 'secondary') + (left ? vBtn('خلصنا الموقع', 'tnlLeftAsk(\'' + id + '\')', 'pin', 'pri') : '') + '</div>' : ''; }
function tnlCard(id, c, m, x, s, i, w, full, on, only) {
  var d = s.data, a = '\'' + id + '\',\'' + s.id + '\'', pts = tnlPts(x, s), solo = !x.pts[s.id], mm = pts.filter(function (p) { return tnlIs(x, p) === 'miss'; }).length, want = pts.some(function (p) { return tnlIs(x, p); }), p = d.place && m[d.place], k = on.order ? 'order' : s.id, b = d.boq || !d.noboq, n = tnlN(x, s);
  return '<section class="card sl-s' + (d.done ? ' done' : '') + '" data-step="' + s.id + '"' + (on[s.id] ? ' data-busy' : '') + '><div class="sl-h"><b class="tnn vn">' + (i + 1) + '</b><span class="grow"><b class="nt">' + esc(d.title) + '</b><small>' + (p ? tniCode(p) + ' <span class="nt">' + esc(p.data.name || '') + '</span>' : d.el || d.shot ? '<span class="vb wait">لسه من غير مكان</span>' : '') + tniState(s) + '</small></span>' + (want ? '<span class="vb ' + (mm ? 'bad' : 'ok') + '">' + (mm ? '<span>ناقص</span> <b class="vn">' + mm + '</b>' : 'كامل') + '</span>' : '') + '</div>' +
    (d.shot ? '<div class="sl-w"><b>صوّر:</b> <span class="nt tnt">' + esc(d.shot) + '</span></div>' : '') + (d.note ? '<div class="sl-w"><b>ملاحظة:</b> <span class="nt tnt">' + esc(d.note) + '</span></div>' : '') + (b ? '<div class="sl-w muted">' + tniBoq(c, d) + '</div>' : '') +
    (solo ? tnlWhy(c, m, s) : pts.filter(tnlWhyAny).map(function (q) { return tnlWhy(c, m, q, tnlName(q)); }).join('')) + (solo ? '' : '<div class="sl-g">' + pts.filter(function (q) { return !only || tnlOpenYet(x, q); }).map(function (q) { return tnlTile(id, x, q); }).join('') + '</div>') +
    '<div class="sl-a"><label class="sl-o"><input type="checkbox" aria-label="خلصت"' + (d.done ? ' checked' : '') + (w && !on[k] ? '' : ' disabled') + ' onchange="tnlDone(' + a + ',this.checked)"><span>خلصت</span></label><span class="vacts">' + (n ? '<button class="btn small ghost" onclick="tnlOpen(' + a + ')">' + ic('image') + '<span>الصور:</span> <b class="vn">' + n + '</b></button>' : '') + (solo && w ? vBtn('صوّر', 'tnlOpen(' + a + ')', 'camera', mm ? 'pri' : 'ghost') : '') + '</span></div>' +
    (full ? '<div class="vacts sl-e">' + (i ? tnIcon('up', 'لفوق', 'tnStepMove(' + a + ',-1)', k) : '') + (i < x.heads.length - 1 ? tnIcon('down', 'لتحت', 'tnStepMove(' + a + ',1)', k) : '') + tnIcon('edit', 'تعديل', 'tnStepForm(' + a + ')', k) + tnIcon('trash', 'مسح', 'tnlDel(' + a + ')', k) + '</div>' : '') + '</section>';
}
function tnlTile(id, x, p) { var z = tnlState(x, p), st = z.st, n = z.n, need = z.need; return '<button class="sl-t ' + st + '" onclick="tnlOpen(\'' + id + '\',\'' + p.id + '\')"><b class="nt" dir="auto">' + esc(tnlName(p)) + '</b><small>' + (st === 'no' ? 'ماينفعش' : z.two && n && z.left.length === 1 ? ['ناقص بره', 'ناقص جوه'][z.left[0]] : z.two && z.left.length ? 'ناقص' : n ? ic('camera') + '<span class="vn">' + n + (need > 1 ? '/' + need : '') + '</span>' : 'ناقص') + '</small></button>'; }
/** مسح خطوة: اللي تحتها بيتمسح معاها، إلا اللي عليه صور. الصور نفسها ما بتتمسحش. */
function tnlDel(id, rid) {
  var m = tniAll(id), c = tnCur(id), x = tnlIdx(m), s = c.items[rid], pts = x.pts[rid] || [], keep = pts.filter(function (p) { return tnlN(x, p) || tnlWhyAny(p); }), n = s ? tnlN(x, s) : 0; if (!s) return;
  var l = [s].concat(pts.filter(function (p) { return keep.indexOf(p) < 0 && c.items[p.id]; }).map(function (p) { return c.items[p.id]; }));
  askBox({ icon: 'trash', title: 'مسح الخطوة؟', text: String(s.data.title).slice(0, 160) + (l.length > 1 ? '\nوأماكن التصوير اللي تحتها: ' + (l.length - 1) : '') + (keep.length ? '\nأماكن عليها صور وهتفضل: ' + keep.length : '') + (n ? '\nالصور هتفضل في مكانها: ' + n : ''), ok: 'امسح', cancel: 'رجوع', warn: true }).then(function (y) {
    if (y) tnDo(id, l.map(function (i) { return i.id; }), function () { return tnPush(id, l.map(function (i) { return { id: i.id, kind: 'step', base: i.ver, del: true }; })); }, 'اتمسحت', function (c) { return l.every(function (i) { return !c.items[i.id] || c.items[i.id].del; }); }).catch(tnQuiet);
  });
}

// ================= الصورة تخص إيه =================
/** الفراغ أو الواجهة اللي المكان جواها، أو هو نفسه. */
function tnlTopOf(m, p) { while (p && p.data.type === 'surface') p = m[p.parent]; return p; }
function tnlLabel(p) { return (p.code || tniKind(p)) + (p.data.name ? ' — ' + p.data.name : ''); }
/** نفس مقارنة القاعدة (tn_norm): من غير فرق تشكيل أو همزات أو ة/ه أو ى/ي أو مسافات. */
function tnlNorm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[ـ\u064B-\u0652\u200B-\u200F]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim(); }
/** أسطح الفراغ (وأجزاؤه) من النوع ده. */
function tnlSurf(m, sp, el) { return tniKids(m, 'place', undefined, function (p) { return p.data.type === 'surface' && p.data.s === el && (p.parent === sp || m[p.parent] && m[p.parent].data.zof === sp); }); }
function tnlOpen(id, step) {
  var m = tniAll(id), s = step && m[step], h = s && tnlHead(m, s), p = s && (m[s.data.place] || h && m[h.data.place]), top = tnlTopOf(m, p), last = TN.slp && TN.slp[id];
  TN.sh = { id: id, step: s ? step : '', sp: top ? top.id : last && m[last] ? last : '', el: p && p.data.type === 'surface' ? p.data.s : s && s.data.el || h && h.data.el || '', pl: p && p.data.type === 'surface' ? p.id : '' }; tnlFix(m, 'el'); tnlSheet();
}
/** السلم ومكانه لازم يمشوا مع بعض: k = الخانة اللي المستخدم غيّرها. */
function tnlFix(m, k) {
  var z = TN.sh, sp = m[z.sp], l; if (k === 'sp') { if (tnlSt(sp) && !z.el) z.el = 'S'; else if (z.el === 'S' && sp && !tnlSt(sp)) z.el = ''; }
  else if (z.el === 'S' && !tnlSt(sp) && z.sp !== '+') { var s = z.step && m[z.step], lab = s && tnlNorm(s.data.lab); l = tniKids(m, 'place', undefined, tnlSt); var n = l.filter(function (p) { return lab && tnlNorm(p.data.name) === lab; }); z.sp = n.length === 1 ? n[0].id : l.length === 1 && !lab ? l[0].id : !l.length || lab ? '+' : ''; if (z.sp === '+') z.spn = s && s.data.lab || ''; }
  else if (!z.el && tnlSt(sp)) z.sp = ''; if (z.sp === '+' && z.el === 'S') z.lv = 'ST'; else if (z.lv === 'ST') z.lv = ''; tnlGuess(m);
}
/** سطح واحد من النوع ده، أو اسمه هو اسم العنصر في السيناريو: بيتختار لوحده. اسم في السيناريو لسه مالوش مكان: جاهز يتسجل بنفس الاسم مع أول صورة. */
function tnlGuess(m) {
  var z = TN.sh, s = z.step && m[z.step], in1 = z.el && z.el !== 'S', lab = s && s.data.lab && s.data.el === z.el ? s.data.lab : '', l = m[z.sp] && in1 ? tnlSurf(m, z.sp, z.el) : []; if (z.pl && l.some(function (p) { return p.id === z.pl; })) return; z.pl = ''; if (!in1 || !z.sp) return;
  var n = l.filter(function (p) { return lab && tnlNorm(p.data.name) === tnlNorm(lab); }); if (n.length === 1) z.pl = n[0].id; else if (l.length === 1 && !lab) z.pl = l[0].id; else if (!l.length || lab) { z.pl = '+'; z.nm = lab; }
}
function tnlSet(k, v) { var z = TN.sh; z[k] = v; if (k !== 'face') z.face = ''; if (k === 'sp' || k === 'el') { z.pl = ''; tnlFix(tniAll(z.id), k); } tnlSheet(); }
var TNL_NM = { D: 1, O: 1, P: 1, X: 1 }; // لازم يتكتب اسمه علشان يتعرف بعدين ويتربط بكوده
/** المكان اللي الصورة هتتسجل عليه: id موجود، أو make بتعمله مع أول صورة، أو رسالة بالناقص. */
function tnlWhere(m) {
  var z = TN.sh, sp = m[z.sp], nw = z.sp === '+', nm = String(z.nm || '').trim(); if (!sp && !nw) return { no: 'اختار المكان الأول.' }; if (nw && !String(z.spn || '').trim()) return { no: 'اكتب اسم المكان الأول.' }; if (nw && !z.lv) return { no: 'اختار الدور الأول.' };
  if (sp && sp.data.type === 'facade' || !z.el || z.el === 'S') return nw ? { make: tnlMake(z) } : { id: sp.id }; if (z.pl && m[z.pl]) return { id: z.pl }; if (z.pl !== '+') return { no: 'اختار الكود الأول.' };
  return !nm && TNL_NM[z.el] ? { no: 'اكتب اسم العنصر الأول.' } : { make: tnlMake(z) };
}
/** مكان أو عنصر بالاسم، بيتعمل مع أول صورة بس. نفس الاسم موجود: بيستخدمه وما بيكررش. بيتربط بكود اللوحة بعدين من «رفع التكويد». */
function tnlMake(z) {
  var id = z.id, sp = z.sp, spn = String(z.spn || '').replace(/\s+/g, ' ').trim(), lv = z.lv, el = z.el, nm = String(z.nm || '').replace(/\s+/g, ' ').trim(), one = function (l, n) { l = l.filter(function (p) { return tnlNorm(p.data.name) === tnlNorm(n); }); return l.length ? l[0].id : ''; };
  var add = function (up, d) { var rid = tnId(); return tnoSave(id, 'place', { rid: rid, base: 0 }, up, d).then(function () { return rid; }); };
  return function () {
    var m = tniAll(id), p = sp === '+' ? one(tniKids(m, 'place', null, function (q) { return q.data.type === 'space' && String(q.data.lv) === lv; }), spn) : sp;
    return (p ? Promise.resolve(p) : add(null, { type: 'space', lv: lv, name: spn })).then(function (p) { if (!el || el === 'S') return p; var d = { type: 'surface', s: el }; if (nm) d.name = nm; return one(tnlSurf(tniAll(id), p, el), nm) || add(p, d); });
  };
}
// ---------- الوش، وماينفعش يتصور ----------
/** نوع العنصر اللي الصورة الجاية عليه. */
function tnlNow(z, m) { var sp = m[z.sp]; return sp && sp.data.type === 'facade' ? '' : z.el; }
/** الوش المختار: اللي المستخدم داس عليه، وإلا أول وش ناقص، وإلا تفصيلة. */
function tnlFace(z, m, x) {
  var el = tnlNow(z, m), f = TNL_F[el]; if (!f) return ''; if (f.indexOf(z.face) >= 0) return z.face; var s = z.step && m[z.step], l = s ? x.ph[z.step] || [] : tniKids(m, 'photo', z.pl || z.sp), d = s ? s.data : {};
  return f.slice(0, tnlTwo(el) ? 2 : 1).filter(function (v, i) { return !(tnlTwo(el) && d[TNL_NO[i]]) && !l.some(function (p) { return p.data.face === v; }); })[0] || f[f.length - 1];
}
function tnlWhyAny(s) { return !!(s.data.no || s.data.no_out || s.data.no_in); }
/** الأسباب المكتوبة على خطوة، ومين كتب آخر سبب وإمتى. go: أزرار الشيل. */
function tnlWhy(c, m, s, lab, go) {
  if (!tnlWhyAny(s)) return ''; var d = s.data, el = tnlEl(m, s), f = tnlTwo(el) ? TNL_F[el] : ['', ''];
  return '<div class="sl-n">' + (lab ? '<b class="nt" dir="auto">' + esc(lab) + '</b> ' : '') + ['no', 'no_out', 'no_in'].map(function (k, i) { return d[k] ? '<div class="row"><span class="grow">' + (i ? '<b>' + f[i - 1] + '</b> · ' : '') + '<span>ماينفعش يتصور:</span> <span class="nt">' + esc(d[k]) + '</span></span>' + (go ? vBtn('شيل السبب', 'tnlNoDel(\'' + k + '\')', 'x', 'ghost') : '') + '</div>' : ''; }).join('') +
    '<small class="muted">' + (d.no_by ? '<span class="nt">' + esc(tnWho(c, d.no_by)) + '</span> · ' : '') + (d.no_at ? vDate(d.no_at) : '') + '</small></div>';
}
/** حالة الباب أو الشباك وش وش. */
function tnlFaces(m, x, s) {
  var q = tnlState(x, s), el = tnlEl(m, s); if (!q.two) return ''; return '<div class="sl-v">' + [0, 1].map(function (i) { var has = (x.ph[s.id] || []).some(function (p) { return p.data.face === TNL_F[el][i]; }), no = !has && q.left.indexOf(i) < 0; return '<span class="vb ' + (has ? 'ok' : no ? '' : 'bad') + '"><span>' + TNL_F[el][i] + '</span>: <b>' + (has ? 'اتصوّر' : no ? 'ماينفعش' : 'ناقص') + '</b></span>'; }).join('') + (q.need > 2 ? '<span class="vb"><span>المطلوب:</span> <b class="vn">' + q.need + '</b></span>' : '') + '</div>';
}
function tnlNoForm(z, m, x, s) {
  var el = tnlEl(m, s), q = tnlState(x, s), a = '<button type="button" class="chip tog'; if (!z.no) return ''; if (q.two && !z.nof) z.nof = q.left.length === 2 ? 'both' : q.left[0] === 1 ? 'no_in' : 'no_out';
  return '<div class="sl-x"><h3 class="sl-q">ماينفعش يتصور ليه؟</h3>' + (q.two ? '<div class="sl-c">' + [['no_out', TNL_F[el][0]], ['no_in', TNL_F[el][1]], ['both', 'الاتنين']].map(function (k) { return a + (z.nof === k[0] ? ' on' : '') + '" aria-pressed="' + (z.nof === k[0]) + '" onclick="tnlSet(\'nof\',\'' + k[0] + '\')">' + k[1] + '</button>'; }).join('') + '</div>' : '') +
    '<textarea id="sl_why" class="nt" dir="auto" maxlength="300" aria-label="السبب" placeholder="السبب" oninput="TN.sh.why=this.value;V.fm={dirty:!!this.value}">' + esc(z.why || '') + '</textarea><div class="vacts">' + vBtn('سجّل السبب', 'tnlNoSave()', 'check', 'pri') + vBtn('رجوع', 'V.fm=null;tnlSet(\'no\',0)', '', 'ghost') + '</div></div>';
}
function tnlStep(id, rid, x) { var s = tniAll(id)[rid]; return tnoSave(id, 'step', tniSt(s), null, Object.assign({}, s.data, x)); }
function tnlNoSave() {
  var z = TN.sh, w = String(z.why || '').trim(), o = { no_by: vMe(), no_at: new Date().toISOString() }; if (!w) return toast('اكتب السبب الأول.', 4000); if (z.on) return; z.on = 1;
  if (!z.nof) o.no = w; else { if (z.nof !== 'no_in') o.no_out = w; if (z.nof !== 'no_out') o.no_in = w; }
  tnlStep(z.id, z.step, o).then(function (r) { toast(r, 3000); z.no = 0; z.nof = z.why = z.face = ''; z.on = 0; V.fm = null; tnDraw(z.id); if (TN.sh === z && $('sl_sheet')) tnlSheet(); });
}
function tnlNoDel(k) { var z = TN.sh, o = {}; o[k] = ''; tnlStep(z.id, z.step, o).then(function (r) { toast(r, 3000); z.face = ''; tnDraw(z.id); if (TN.sh === z && $('sl_sheet')) tnlSheet(); }); }
function tnlPics(id, m, x, z) {
  var l = z.step ? x.ph[z.step] || [] : []; if (!l.length) return '';
  return '<div class="sl-p">' + l.map(function (p) { var q = m[p.parent]; return '<figure onclick="tniShow(\'' + id + '\',\'' + p.id + '\')">' + tniImg(p) + '<figcaption>' + (p.data.face ? esc(p.data.face) : q ? tniCode(q) : '') + '</figcaption>' + (p.wait ? '<small>على الموبايل</small>' : p.file ? '<small class="ok">اترفعت</small>' : '<small>ما اترفعتش</small>') + '</figure>'; }).join('') + '</div>';
}
function tnlSheet() {
  var z = TN.sh, id = z.id, c = tnCur(id), m = tniAll(id), x = tnlIdx(m), s = z.step && m[z.step], h = s && (tnlHead(m, s) || s), w = c.d && c.d.can.write, sp = m[z.sp], full = w && !c.kept, y = document.querySelector('#vm .vm-c'), top = y && $('sl_sheet') ? y.scrollTop : 0;
  var body = '<div id="sl_sheet">' + (s ? '<div class="sl-l"><span class="vb ok"><span>خطوة</span> <b class="vn">' + (x.heads.indexOf(h) + 1) + '</b></span><span class="nt grow">' + esc(h.data.title) + '</span>' + (full && s !== h ? '<span class="vacts">' + tnIcon('edit', 'تعديل', 'vClose();tnStepForm(\'' + id + '\',\'' + s.id + '\')') + tnIcon('trash', 'مسح', 'vClose();tnlDel(\'' + id + '\',\'' + s.id + '\')') + '</span>' : '') + '</div>' + tnlWords(s, h) : '<div class="muted">الصورة هتتسجل على المكان اللي تختاره، من غير خطوة.</div>') + '<div id="sl_pics">' + tnlPics(id, m, x, z) + '</div>', own = s && !x.pts[s.id], face = tnlFace(z, m, x); if (own) body += tnlFaces(m, x, s) + tnlWhy(c, m, s, '', w);
  if (w && z.no && own) body += tnlNoForm(z, m, x, s); else if (w) {
    var tops = tniKids(m, 'place', undefined, function (p) { return p.data.type !== 'surface' && (z.el !== 'S' || tnlSt(p)); }), sf = sp && z.el && z.el !== 'S' ? tnlSurf(m, z.sp, z.el) : [], opt = function (p) { return '<option class="nt" value="' + p.id + '"' + (p.id === z.sp || p.id === z.pl ? ' selected' : '') + '>' + esc(tnlLabel(p)) + '</option>'; }, at = tnlWhere(m).id, loose = own && at ? x.loose[at] || [] : [];
    if (loose.length) body += '<div class="alert row"><span class="grow"><span>صور على المكان ده من غير خطوة:</span> <b class="vn">' + loose.length + '</b></span>' + vBtn('اربطها بالخطوة دي', 'tnlTake()', 'check', 'secondary') + '</div>';
    body += '<h3 class="sl-q">الصورة الجاية تخص إيه؟</h3><label for="sl_sp">المكان</label><select id="sl_sp" onchange="tnlSet(\'sp\',this.value)"><option value="">— اختار —</option>' + tops.map(opt).join('') + tnlNewOpt(z, 'sp') + '</select>' + tnlNewSp(z) +
      (sp && sp.data.type === 'space' || z.sp === '+' ? '<label>نوع العنصر</label><div class="sl-c">' + [['', 'المكان كله']].concat(TNL_EL.map(function (k) { return [k, tniSurf(k)]; })).map(function (k) { return '<button type="button" class="chip tog' + (k[0] === z.el ? ' on' : '') + '" aria-pressed="' + (k[0] === z.el) + '" onclick="tnlSet(\'el\',\'' + k[0] + '\')">' + k[1] + '</button>'; }).join('') + '</div>' + (z.el && z.el !== 'S' ? '<label for="sl_pl">الكود</label><select id="sl_pl" onchange="tnlSet(\'pl\',this.value)"><option value="">— اختار —</option>' + sf.map(opt).join('') + tnlNewOpt(z, 'pl') + '</select>' + tnlNewPl(z) : '') : '') + (face ? '<label>الوش أو الجزء</label><div class="sl-c" id="sl_faces">' + TNL_F[tnlNow(z, m)].map(function (f) { return '<button type="button" class="chip tog' + (f === face ? ' on' : '') + '" aria-pressed="' + (f === face) + '" onclick="tnlSet(\'face\',\'' + f + '\')">' + f + '</button>'; }).join('') + '</div>' : '') + tnlDmg(z, m);
  }
  var pts = s ? tnlPts(x, h) : [], i = pts.indexOf(s), nx = s && pts.slice(i + 1).concat(pts.slice(0, Math.max(0, i))).filter(function (p) { return tnlIs(x, p) === 'miss'; })[0];
  var can = w && own && !z.no && tnlIs(x, s) !== 'ok'; if (nx || can) body += '<div class="sl-b">' + (can ? vBtn('ماينفعش يتصور', 'tnlSet(\'no\',1)', 'ban', 'ghost') : '<span></span>') + (nx ? vBtn('<span>اللي بعده:</span> <b class="nt" dir="auto">' + esc(tnlName(nx)) + '</b>', 'tnlOpen(\'' + id + '\',\'' + nx.id + '\')', '', 'ghost') : '') + '</div>';
  vModal(s ? (s.data.el && s.data.lab ? '<span>' + tniSurf(s.data.el) + '</span> ' : '') + '<span class="nt" dir="auto">' + esc(s.data.lab || (s === h ? 'تصوير الخطوة' : s.data.title)) + '</span>' : 'صورة بره الخطوات', body + '</div>', w && !z.no ? '<button class="btn" id="sl_shoot" onclick="tnlShoot()">' + ic('camera') + '<span>صوّر</span></button>' : '');
  y = document.querySelector('#vm .vm-c'); if (y) y.scrollTop = top; tniLoad(id);
}
function tnlWords(s, h) { var f = function (t, v) { return v ? '<div class="sl-w"><b>' + t + '</b> <span class="nt tnt">' + esc(v) + '</span></div>' : ''; }; return f('صوّر:', s.data.shot || h.data.shot) + f('ملاحظة:', s.data.note || h.data.note); }
/** مكان أو عنصر مش في القايمة: بيتكتب اسمه هنا، وبيتعمل مع أول صورة. */
function tnlNewOpt(z, k) { return '<option value="+"' + (z[k] === '+' ? ' selected' : '') + '>' + (k === 'pl' ? 'عنصر جديد بالاسم' : z.el === 'S' ? 'سلم جديد بالاسم' : 'مكان جديد بالاسم') + '</option>'; }
function tnlInp(k, l, v, ph) { return '<label for="sl_' + k + '">' + l + '</label><input id="sl_' + k + '" class="nt" dir="auto" maxlength="120" value="' + esc(v || '') + '" placeholder="' + (ph || '') + '" oninput="TN.sh.' + k + '=this.value">'; }
function tnlNewSp(z) { return z.sp !== '+' ? '' : tnlInp('spn', 'اسم المكان', z.spn) + (z.el === 'S' ? '' : '<label for="sl_lv">الدور</label><select id="sl_lv" onchange="tnlSet(\'lv\',this.value)">' + tniOpts('space').map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === z.lv ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>'); }
function tnlNewPl(z) { return z.pl !== '+' ? '' : tnlInp('nm', 'اسم العنصر', z.nm) + '<div class="muted">هيتسجل مع أول صورة، ويتربط بكود اللوحة بعدين.</div>'; }
function tnlDmg() { return ''; }
/** المربوط بالصورة بيتحدد من لحظة الدوس. تغيير الشاشة والكاميرا مفتوحة ما بيغيّرش حاجة. */
function tnlShoot() {
  var z = TN.sh, id = z.id, m = tniAll(id), to = tnlWhere(m), step = z.step; if (to.no) return toast(to.no, 4000);
  TN.slp = TN.slp || {}; if (m[z.sp]) TN.slp[id] = z.sp;
  tniShoot(id, to.make || to.id, 'general', { data: Object.assign(step ? { step: step } : {}, tnlMore(z)), then: function (at) { tnlBind(id, step, at); if (TN.sh === z && $('sl_sheet')) { tnlAfter(z, at); tnlSheet(); } } });
}
/** اللي بيتسجل مع الصورة غير مكانها وخطوتها. */
function tnlMore(z) { var m = tniAll(z.id), f = tnlFace(z, m, tnlIdx(m)); return f ? { face: f } : {}; }
/** بعد الصورة: المكان اللي اتعمل بيبقى هو المختار، والوش بيتنقل للي بعده. */
function tnlAfter(z, at) { var m = tniAll(z.id), p = m[at], t = tnlTopOf(m, p); if (!p || !t) return; z.sp = t.id; z.pl = p === t ? '' : p.id; z.spn = z.nm = z.lv = z.face = ''; TN.slp[z.id] = t.id; }
/** أول صورة لعنصر لسه من غير مكان: مكانه بيتحفظ على الخطوة، فاللي بعده يلاقيه جاهز. */
function tnlBind(id, step, at) {
  var m = tniAll(id), s = step && m[step], p = s && m[s.data.place], n = m[at]; if (!s || !s.data.el || !n || tnlPlEl(n) !== s.data.el || p && tnlPlEl(p) === s.data.el) return;
  return tnoSave(id, 'step', tniSt(s), null, Object.assign({}, s.data, { place: at }));
}
/** بيربط صور متصورة بخطوة (أو بيفك الربط لو step فاضي). الصورة اللي بتترفع في اللحظة دي بتستنى. */
function tnlLink(id, l, x) {
  var go = l.filter(function (p) { return !(p.wait && tnoSent(p.wait)); }), no = l.length - go.length, msg = '';
  return go.reduce(function (q, p) { return q.then(function () { return tnoSave(id, 'photo', tniSt(p), p.parent, Object.assign({}, p.data, x)); }).then(function (r) { msg = r; }); }, Promise.resolve()).then(function () { toast(no ? 'صور بتترفع دلوقتي وما اتغيّرتش: ' + no + '. جرّب بعد شوية.' : msg, no ? 6000 : 3000); tnDraw(id); });
}
function tnlTake() { var z = TN.sh, m = tniAll(z.id), l = tnlIdx(m).loose[tnlWhere(m).id] || []; tnlLink(z.id, l, { step: z.step }).then(function () { if (TN.sh === z && $('sl_sheet')) tnlSheet(); }); }
/** في شاشة الصورة: خطوتها، وتغييرها بدوسة. */
function tnlInfo(id, p, w) {
  var c = tnCur(id); if (!tnlOn(c)) return ''; var m = tniAll(id), x = tnlIdx(m), s = m[p.data.step], fs = TNL_F[tnlPlEl(m[p.parent])], fc = p.data.face || '', n = function (h, q) { return (x.heads.indexOf(h) + 1) + '. ' + (q === h ? h.data.title : tnlName(q)); };
  if (!w) return '<div class="muted">' + (fc ? '<span>' + esc(fc) + '</span> · ' : '') + (s ? '<span>الخطوة:</span> <span class="nt">' + esc(n(tnlHead(m, s) || s, s)) + '</span>' : p.data.step ? 'خطوتها اتشالت' : '') + '</div>';
  return (p.data.step && !s ? '<div class="alert warn">خطوتها اتشالت. الصورة في مكانها، واختار لها خطوة لو عايز.</div>' : '') + '<label for="sl_ps">الخطوة</label><select id="sl_ps" onchange="tnlPicSet(\'' + id + '\',\'' + p.id + '\',\'step\',this.value)"><option value="">من غير خطوة</option>' + x.heads.map(function (h) { return [h].concat(x.pts[h.id] || []).map(function (q) { return '<option class="nt" value="' + q.id + '"' + (s === q ? ' selected' : '') + '>' + esc((q === h ? '' : '— ') + n(h, q)) + '</option>'; }).join(''); }).join('') + '</select>' + (fs ? '<label for="sl_pf">الوش أو الجزء</label><select id="sl_pf" onchange="tnlPicSet(\'' + id + '\',\'' + p.id + '\',\'face\',this.value)"><option value="">— اختار —</option>' + fs.concat(fc && fs.indexOf(fc) < 0 ? [fc] : []).map(function (f) { return '<option value="' + esc(f) + '"' + (f === fc ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select>' : '');
}
function tnlPicSet(id, pid, k, v) { var p = tniAll(id)[pid], o = {}; o[k] = v; if (p) tnlLink(id, [p], o).then(function () { if ($('sl_ps')) tniShow(id, pid); }); }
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
  var k = tnoKick; tnoKick = function () { tnlLeftGo(); return k.apply(this, arguments); };
  var d = tnoDraw; tnoDraw = function (t) { d(t); var z = TN.sh, e = $('sl_pics'); if (e && z && z.id && tnCur(z.id)) { var m = tniAll(z.id); e.innerHTML = tnlPics(z.id, m, tnlIdx(m), z); tniLoad(z.id); } };
})();
Object.assign(TN_F, { grp: 'الخطوة الأم', el: 'نوع العنصر', lab: 'اسم العنصر', need: 'أقل عدد صور', no_out: 'ماينفعش: الوش الخارجي', no_in: 'ماينفعش: الوش الداخلي', no_by: 'كاتب السبب', no_at: 'وقت السبب', step: 'الخطوة', face: 'الوش أو الجزء' });
TNX.lab = function (kind, k) { return kind === 'step' && k === 'no' ? 'ماينفعش يتصور' : ''; };
// الصفحة ورا الشاشة المفتوحة ما بتترسمش، فبتترسم أول ما تتقفل
(function () { var f = vClose; vClose = function () { var y = $('sl_sheet') || $('sl_ps') || $('dm_sheet'); f.apply(this, arguments); if (y) setTimeout(tnDraw, 0); }; })();
(function () { var v = TNX.val; TNX.val = function (c, k, x) { var s = (k === 'grp' || k === 'step') && c.items[x]; return k === 'grp' || k === 'step' ? s ? s.data.title : 'خطوتها اتشالت' : k === 'el' ? tniSurf(x) : k === 'no_by' ? tnWho(c, x) : v(c, k, x); }; })();
