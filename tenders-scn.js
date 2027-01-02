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
/** مكان الخطوة: المتسجل عليها، ولو ده الفراغ بس يبقى مكان آخر صورة ليها من نفس النوع (اتصورت من غير نت ولسه المكان ما اتكتبش على الخطوة). */
function tnlPl(m, s) {
  var p = m[s.data.place], el = s.data.el; if (!el || p && tnlPlEl(p) === el) return p; var l = tniKids(m, 'photo').filter(function (q) { return q.data.step === s.id && m[q.parent] && tnlPlEl(m[q.parent]) === el; }); return l.length ? m[l[l.length - 1].parent] : p;
}
function tnlOn(c) { return !!(c && c.d && c.d.link); }
function tnlHead(m, s) { var h = s.data.grp && m[s.data.grp]; return h && h.kind === 'step' && h.id !== s.id ? h : null; }
/** الخطوات الأم بترتيبها، وأماكن التصوير تحت كل واحدة، والصور على كل خطوة، والصور اللي على المكان من غير خطوة. m = tniAll */
function tnlIdx(m) {
  var x = { m: m, heads: [], pts: {}, ph: {}, loose: {} }, l = tniKids(m, 'step').sort(function (a, b) { return tnSort(a) - tnSort(b) || a.seq - b.seq; });
  l.forEach(function (s) { var h = tnlHead(m, s); if (h) (x.pts[h.id] = x.pts[h.id] || []).push(s); else x.heads.push(s); });
  tniKids(m, 'photo').sort(function (a, b) { return a.seq - b.seq; }).forEach(function (p) { var s = p.data.step; if (s && m[s] && m[s].kind === 'step') (x.ph[s] = x.ph[s] || []).push(p); else (x.loose[p.parent] = x.loose[p.parent] || []).push(p); });
  return x;
}
/** أماكن التصوير بتاعة الخطوة: اللي تحتها، أو هي نفسها. */
function tnlPts(x, h) { return x.pts[h.id] || [h]; }
function tnlN(x, s) { return (x.ph[s.id] || []).length; }
/** محتاجة صورة؟ خطوة كلام بس (اسأل الحارس) ما بتتحسبش ناقصة. */
function tnlWant(x, s) { var d = s.data; return !!(d.grp || d.el || d.shot || d.place || tnlN(x, s)); }
/** st: ok اتصوّر، no ليها سبب متسجل، miss ناقص، '' مش محتاجة صورة. left: وشوش الباب أو الشباك الناقصة (0 بره، 1 جوه). السبب بيحل محل صورة الوش بتاعه. */
function tnlState(x, s) {
  var d = s.data, el = tnlEl(x.m, s), l = x.ph[s.id] || [], n = l.length, need = +d.need || 1, no = 0, left = [], all = d.no || d.no_out && d.no_in;
  if (tnlTwo(el)) TNL_NO.forEach(function (k, i) { if (l.some(function (p) { return p.data.face === TNL_F[el][i]; })) return; if (d.no || d[k]) no++; else left.push(i); });
  var st = tnlTwo(el) ? !left.length && (n + no >= need || all) ? n && n + no >= need ? 'ok' : 'no' : 'miss' : n >= need ? 'ok' : d.no ? 'no' : tnlWant(x, s) ? 'miss' : ''; return { st: st, n: n, need: need, late: l.filter(function (p) { return !p.file; }).length, left: left, two: tnlTwo(el) };
}
function tnlIs(x, s) { return tnlState(x, s).st; }
function tnlName(s) { return s.data.lab || s.data.title; }
function tnlDone(id, rid, on) { var m = tniAll(id), s = m[rid]; if (!s) return; tnoSave(id, 'step', tniSt(s), null, Object.assign({}, s.data, { done: on })).then(function (r) { toast(r, 3000); tnDraw(id); }); }

// ================= شاشة الخطوات =================
function tnlTab(id, c, t, w) {
  tndGet(); var m = tniAll(id), x = tnlIdx(m), on = tnS().on, full = w && !c.kept, one = full ? vBtn('إضافة خطوة', 'tnStepForm(\'' + id + '\')', 'plus', 'ghost') : '', h = tnoBar(id);
  if (!x.heads.length) return h + (full ? vSec('سيناريو المعاينة', tnScnBox(id, c), one) : vSec('خطوات المعاينة', vEmpty('لسه مفيش خطوات.'))) + tnlFree(id, w);
  h += vSec('خطوات المعاينة', tnlTop(id, c, m, x), full ? '<span class="vacts">' + vBtn('سيناريو جديد', 'tnScnOpen(\'' + id + '\')', 'projects', 'secondary') + one + '</span>' : '');
  var only = tnlOnly(id), l = x.heads.map(function (s, i) { return only && !tnlPts(x, s).some(function (p) { return tnlOpenYet(x, p); }) ? '' : tnlCard(id, c, m, x, s, i, w, full, on, only); }).join('');
  return h + (l || vEmpty('مفيش حاجة ناقصة.')) + tnlFree(id, w, true);
}
/** العدد على أماكن التصوير، مش على الخطوات الأم: خطوة تحتها 17 باب = 17. */
function tnlCount(x) { var o = { ok: 0, miss: 0, no: 0, late: 0, l: [], f: [] }; x.heads.forEach(function (h) { tnlPts(x, h).forEach(function (s) { var z = tnlState(x, s), k = z.st; o.late += z.late; (x.ph[s.id] || []).forEach(function (p) { if (!p.file) o.f.push(p.id); }); if (k) o[k]++; if (k === 'miss') o.l.push(s); }); }); o.all = o.ok + o.miss + o.no; return o; }
function tnlTop(id, c, m, x) {
  var l = x.heads, ok = l.filter(function (s) { return s.data.done; }).length, n = tnlCount(x), last = tniKids(m, 'photo').filter(function (p) { return p.file; }).map(function (p) { return p.data.at || ''; }).sort().pop(), box = function (k, v, t) { return '<div class="' + k + '"><b class="vn">' + v + '</b><span>' + t + '</span></div>'; };
  return (n.all ? '<div class="sl-k">' + box('ok', n.ok, 'اتصوّر') + box(n.miss ? 'bad' : '', n.miss, 'ناقص') + box('', n.no, 'ماينفعش يتصور') + '</div><div class="vpw" style="margin:10px 0 2px">' + vPct((n.ok + n.no) / n.all * 100) + '<span><b class="vn">' + (n.ok + n.no) + '</b> / <b class="vn">' + n.all + '</b></span></div>' : '') +
    '<div class="muted"><span>خطوات اتعلّم عليها خلصت:</span> <b class="vn">' + ok + '</b> / <b class="vn">' + l.length + '</b>' + (last ? '<br><span>آخر صورة وصلت السيرفر اتصوّرت:</span> ' + tnzAt(last) : '') + (n.late ? '<br><b><span>منها صور لسه ما وصلتش السيرفر:</span> <span class="vn" id="sl_late">' + n.late + '</span></b>' : '') + (n.all ? '<br><span>العدد من اللي وصل السيرفر ومن الموبايل ده. الصور اللي على موبايلات تانية مش محسوبة لحد ما تترفع.</span>' : '') + '</div>' + tnlLeftBar(id, c) +
    '<label class="sl-o"><input type="checkbox" id="sl_only"' + (tnlOnly(id) ? ' checked' : '') + ' onchange="TN.slo=TN.slo||{};TN.slo[\'' + id + '\']=this.checked;tnDraw()"><span>الناقص بس</span></label>';
}
function tnlOnly(id) { return !!(TN.slo && TN.slo[id]); }

// ---------- «خلصنا الموقع» ----------
/** إشعار للمديرين بالناقص، وما بيمنعش حد يمشي. بيتكتب على الموبايل باسم صاحبه، وبيتبعت لما النت يبقى موجود، ورقمه ثابت فما بيتكررش. */
function tnlLefts() { try { return JSON.parse(localStorage.getItem('tn_left_' + vMe()) || '[]'); } catch (e) { return []; } }
/** false = الموبايل مش قادر يخزّن، واللي كان متخزّن زي ما هو. */
function tnlLeftPut(l) { var k = 'tn_left_' + vMe(); try { if (l.length) localStorage.setItem(k, JSON.stringify(l)); else localStorage.removeItem(k); return true; } catch (e) { return false; } }
function tnlLeftBar(id, c) {
  var q = tnlLefts().filter(function (x) { return x.t === id; })[0], d = c.d.left, n = function (t, v) { return v ? ' · <span>' + t + '</span> <b class="vn">' + v + '</b>' : ''; };
  return (q ? '<div class="alert warn" style="margin:8px 0 0">«خلصنا الموقع» لسه على الموبايل، وهتتبعت للمديرين لما النت يرجع.</div>' : '') + (d ? '<div class="alert" style="margin:8px 0 0"><span>آخر «خلصنا الموقع»:</span> <span class="nt">' + esc(d.by) + '</span> · ' + tnzAt(d.at) + n('ناقص', d.miss) + n('كان لسه على الموبايل:', d.pend) + n('صور ما كانتش وصلت:', d.late) + '</div>' : '');
}
function tnlLeftAsk(id) {
  var m = tniAll(id), x = tnlIdx(m), n = tnlCount(x), pend = tnoMine(id).length, l = n.l.map(tnlName).join('، ').slice(0, 300), q = function (t, v) { return v ? '\n' + t + ' ' + v : ''; };
  askBox({ icon: 'pin', title: 'خلصنا الموقع؟', text: (n.miss ? 'أماكن ناقصة: ' + n.miss + '\n' + l : 'مفيش أماكن ناقصة في السيناريو.') + q('حاجات لسه على الموبايل:', pend) + q('صور محسوبة ولسه ما وصلتش السيرفر:', n.late) + '\nالمديرين هيوصلهم إشعار بالناقص. تقدر تمشي وتكمّل بعدين عادي.', ok: 'خلصنا الموقع', cancel: 'رجوع' }).then(function (y) {
    if (!y) return; var r = { op: tnId(), t: id, at: new Date().toISOString(), miss: n.miss, pend: pend, late: n.late, list: l, ids: n.l.map(function (s) { return s.id; }).concat(n.f) }, kept = tnlLeftPut(tnlLefts().filter(function (q) { return q.t !== id; }).concat([r]));
    if (!kept && navigator.onLine === false) return toast('ما اتحفظتش: مساحة الموبايل خلصانة ومفيش نت. فضّي مساحة أو استنى النت، وجرّب تاني.', 8000);
    toast(navigator.onLine === false ? 'محفوظ على الموبايل، وهيتبعت للمديرين لما النت يرجع.' : 'بيتبعت للمديرين…', 4000); tnDraw(id); tnlLeftGo(kept ? null : r);
  });
}
/** one: طلب الموبايل ما قدرش يخزّنه، فبيتبعت على طول، ولو ما وصلش المستخدم بيعرف ويدوس تاني. */
function tnlLeftGo(one) {
  var me = vMe(), r = one || tnlLefts()[0], lost = function (m) { toast('«خلصنا الموقع» ما اتبعتتش وما اتحفظتش على الموبايل. جرّب تاني.' + (m ? ' ' + m : ''), 8000); };
  if (!r) return; if (TN.lrun) { if (one) setTimeout(function () { if (vMe() === me) tnlLeftGo(one); }, 1000); return; } if (navigator.onLine === false || !signedIn() || !PROF || PROF.off || PROF.status !== 'active') { if (one) lost(); return; } TN.lrun = true; var s = TN;
  var drop = function () { if (!one && vMe() === me) tnlLeftPut(tnlLefts().filter(function (x) { return x.op !== r.op; })); };
  return tnTime(tnRpc('tn_left', { p_tender: r.t, p_op: r.op, p_at: r.at, p_miss: r.miss, p_pend: r.pend, p_list: r.list, p_late: r.late || 0, p_ids: r.ids || [] }).then(function (x) { if (!x || x.status !== 'ok' && x.status !== 'dup') throw tnE(TN_ODD, 'lost'); return x; }), 30000).then(function (x) {
    drop(); s.lrun = false; toast(x.status === 'dup' ? 'اتبعتت للمديرين قبل كده من أقل من ساعة، والناقص زي ما هو.' : '✔ المديرين وصلهم إنكم خلصتوا الموقع', 5000); tnPull(r.t).catch(tnQuiet).then(function () { tnDraw(r.t); }); return tnlLeftGo();
  }, function (e) {
    s.lrun = false; if (tnAuth(e) || e.lost || tnoNet(e)) { if (one) lost(); return; } drop(); toast('«خلصنا الموقع» ما وصلتش. ' + e.message, 6000); tnDraw(r.t); return tnlLeftGo();
  });
}
function tnlFree(id, w, left) { return w ? '<div class="sl-f">' + vBtn('صورة بره الخطوات', 'tnlOpen(\'' + id + '\',\'\')', 'camera', 'secondary') + (left ? vBtn('خلصنا الموقع', 'tnlLeftAsk(\'' + id + '\')', 'pin', 'pri') : '') + '</div>' : ''; }
function tnlCard(id, c, m, x, s, i, w, full, on, only) {
  var d = s.data, a = '\'' + id + '\',\'' + s.id + '\'', pts = tnlPts(x, s), solo = !x.pts[s.id], mm = pts.filter(function (p) { return tnlIs(x, p) === 'miss'; }).length, want = pts.some(function (p) { return tnlIs(x, p); }), p = d.place && m[d.place], k = on.order ? 'order' : s.id, b = d.boq || !d.noboq, n = tnlN(x, s);
  return '<section class="card sl-s' + (d.done ? ' done' : '') + '" data-step="' + s.id + '"' + (on[s.id] ? ' data-busy' : '') + '><div class="sl-h"><b class="tnn vn">' + (i + 1) + '</b><span class="grow"><b class="nt">' + esc(d.title) + '</b><small>' + (p ? tniCode(p) + ' <span class="nt">' + esc(p.data.name || '') + '</span>' : d.el || d.shot ? '<span class="vb wait">لسه من غير مكان</span>' : '') + tniState(s) + '</small></span>' + (want ? '<span class="vb ' + (mm ? 'bad' : 'ok') + '">' + (mm ? '<span>ناقص</span> <b class="vn">' + mm + '</b>' : 'كامل') + '</span>' : '') + '</div>' +
    (d.shot ? '<div class="sl-w"><b>صوّر:</b> <span class="nt tnt">' + esc(d.shot) + '</span></div>' : '') + (d.note ? '<div class="sl-w"><b>ملاحظة:</b> <span class="nt tnt">' + esc(d.note) + '</span></div>' : '') + (b ? '<div class="sl-w muted">' + tniBoq(c, d) + '</div>' : '') +
    (solo ? tnlWhy(c, m, s) : pts.filter(tnlWhyAny).map(function (q) { return tnlWhy(c, m, q, tnlName(q)); }).join('')) + (solo ? '' : '<div class="sl-g">' + pts.filter(function (q) { return !only || tnlOpenYet(x, q); }).map(function (q) { return tnlTile(id, x, q); }).join('') + '</div>') +
    '<div class="sl-a"><label class="sl-o"><input type="checkbox" aria-label="خلصت"' + (d.done ? ' checked' : '') + (w && !on[k] ? '' : ' disabled') + ' onchange="tnlDone(' + a + ',this.checked)"><span>خلصت</span></label><span class="vacts">' + (n ? '<button class="btn small ghost" onclick="tnlOpen(' + a + ')">' + ic('image') + '<span>الصور:</span> <b class="vn">' + n + '</b></button>' : '') + (solo && w ? vBtn('صوّر', 'tnlOpen(' + a + ')', 'camera', mm ? 'pri' : 'ghost') : '') + '</span></div>' +
    (full ? '<div class="vacts sl-e">' + vBtn('قسّم الخطوة', 'tnlSplit(' + a + ')', 'layers', 'ghost') + (i ? tnIcon('up', 'لفوق', 'tnStepMove(' + a + ',-1)', k) : '') + (i < x.heads.length - 1 ? tnIcon('down', 'لتحت', 'tnStepMove(' + a + ',1)', k) : '') + tnIcon('edit', 'تعديل', 'tnStepForm(' + a + ')', k) + tnIcon('trash', 'مسح', 'tnlDel(' + a + ')', k) + '</div>' : '') + '</section>';
}
function tnlTile(id, x, p) { var z = tnlState(x, p), st = z.st, n = z.n, need = z.need; return '<button class="sl-t ' + st + '" onclick="tnlOpen(\'' + id + '\',\'' + p.id + '\')"><b class="nt" dir="auto">' + esc(tnlName(p)) + '</b><small>' + (st === 'no' ? 'ماينفعش' : z.two && n && z.left.length === 1 ? ['ناقص بره', 'ناقص جوه'][z.left[0]] : z.two && z.left.length ? 'ناقص' : n ? ic('camera') + '<span class="vn">' + n + (need > 1 ? '/' + need : '') + '</span>' : 'ناقص') + '</small>' + (z.late ? '<small class="sl-w"><span>ما وصلتش:</span> <span class="vn">' + z.late + '</span></small>' : '') + '</button>'; }
/** مسح خطوة: اللي تحتها بيتمسح معاها، إلا اللي عليه صور. الصور نفسها ما بتتمسحش. */
function tnlDel(id, rid) {
  var m = tniAll(id), c = tnCur(id), x = tnlIdx(m), s = c.items[rid], pts = x.pts[rid] || [], keep = pts.filter(function (p) { return tnlN(x, p) || tnlWhyAny(p); }), n = s ? tnlN(x, s) : 0; if (!s) return;
  var l = [s].concat(pts.filter(function (p) { return keep.indexOf(p) < 0 && c.items[p.id]; }).map(function (p) { return c.items[p.id]; }));
  askBox({ icon: 'trash', title: 'مسح الخطوة؟', text: String(s.data.title).slice(0, 160) + (l.length > 1 ? '\nوأماكن التصوير اللي تحتها: ' + (l.length - 1) : '') + (keep.length ? '\nأماكن عليها صور وهتفضل: ' + keep.length : '') + (n ? '\nالصور هتفضل في مكانها: ' + n : ''), ok: 'امسح', cancel: 'رجوع', warn: true }).then(function (y) {
    if (y) tnDo(id, l.map(function (i) { return i.id; }), function () { return tnlFlush(id).then(function () { return tnPush(id, l.filter(function (i) { return c.items[i.id] && !c.items[i.id].del; }).map(function (i) { return { id: i.id, kind: 'step', base: c.items[i.id].ver, del: true }; })); }); }, 'اتمسحت', function (c) { return l.every(function (i) { return !c.items[i.id] || c.items[i.id].del; }); }).catch(tnQuiet);
  });
}

/** شغل الخطوات اللي لسه على الموبايل بيوصل الأول، وإلا الترتيب أو المسح يبقى على نسخة قديمة. */
function tnlFlush(id) {
  var left = function () { return tnoMine(id).some(function (r) { return r.kind === 'step' && !r.stop; }); }, end = Date.now() + 15000; if (!left()) return Promise.resolve(); tnoKick(true);
  return new Promise(function (ok, no) { (function see() { if (!left()) return ok(); if (Date.now() > end) return no(tnE('فيه تعديل على الخطوات لسه على الموبايل. استنى لما يترفع وجرّب تاني.')); setTimeout(see, 150); })(); });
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
  var m = tniAll(id), s = step && m[step], h = s && tnlHead(m, s), p = s && (tnlPl(m, s) || h && m[h.data.place]), top = tnlTopOf(m, p), last = TN.slp && TN.slp[id];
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
  var q = tnlState(x, s), el = tnlEl(m, s); if (!q.two) return ''; return '<div class="sl-v">' + [0, 1].map(function (i) { var has = (x.ph[s.id] || []).some(function (p) { return p.data.face === TNL_F[el][i]; }), no = !has && q.left.indexOf(i) < 0; return '<span class="vb ' + (has ? 'ok' : no ? '' : 'bad') + '"><span>' + TNL_F[el][i] + '</span> · <b>' + (has ? 'اتصوّر' : no ? 'ماينفعش' : 'ناقص') + '</b></span>'; }).join('') + (q.need > 2 ? '<span class="vb"><span>المطلوب:</span> <b class="vn">' + q.need + '</b></span>' : '') + '</div>';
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
  return '<div class="sl-p">' + l.map(function (p) { var q = m[p.parent]; return '<figure onclick="tniShow(\'' + id + '\',\'' + p.id + '\')">' + tniImg(p) + '<figcaption>' + (p.data.face ? esc(p.data.face) : q ? tniCode(q) : '') + '</figcaption>' + (p.data.dmg || p.data.dmgx ? '<small class="dm-n">' + (p.data.dmg === '-' ? 'مفيش تلف' : '<span>تلف:</span> <b class="vn">' + (tndSel(p.data).c.length + (p.data.dmgx ? 1 : 0)) + '</b>') + '</small>' : '') + (p.wait ? '<small>على الموبايل</small>' : p.file ? '<small class="ok">اترفعت</small>' : '<small>ما اترفعتش</small>') + '</figure>'; }).join('') + '</div>';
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
/** المربوط بالصورة بيتحدد من لحظة الدوس. تغيير الشاشة والكاميرا مفتوحة ما بيغيّرش حاجة. */
function tnlShoot() {
  var z = TN.sh, id = z.id, m = tniAll(id), to = tnlWhere(m), step = z.step; if (to.no) return toast(to.no, 4000);
  TN.slp = TN.slp || {}; if (m[z.sp]) TN.slp[id] = z.sp;
  tniShoot(id, to.make || to.id, 'general', { data: Object.assign(step ? { step: step } : {}, tnlMore(z)), then: function (at) { tnlBind(id, step, at); if (TN.sh === z && $('sl_sheet')) { tnlAfter(z, at); tnlSheet(); } } });
}
/** اللي بيتسجل مع الصورة غير مكانها وخطوتها. */
function tnlMore(z) { var m = tniAll(z.id), f = tnlFace(z, m, tnlIdx(m)); var o = z.dm && tndAny(z.dm) ? tndData(z.dm) : {}; if (f) o.face = f; return o; }
/** بعد الصورة: المكان اللي اتعمل بيبقى هو المختار، والوش بيتنقل للي بعده. */
function tnlAfter(z, at) { var m = tniAll(z.id), p = m[at], t = tnlTopOf(m, p); if (!p || !t) return; z.sp = t.id; z.pl = p === t ? '' : p.id; z.spn = z.nm = z.lv = z.face = ''; z.dm = null; TN.slp[z.id] = t.id; }
/** أول صورة لعنصر لسه من غير مكان: مكانه بيتحفظ على الخطوة لو فيه نت. من غير نت بنعرفه من الصورة نفسها (tnlPl)، علشان موبايلين ما يعملوش نسختين من نفس الخطوة. */
function tnlBind(id, step, at) {
  if (navigator.onLine === false || PROF.off) return; var m = tniAll(id), s = step && m[step], p = s && m[s.data.place], n = m[at]; if (!s || !s.data.el || !n || tnlPlEl(n) !== s.data.el || p && tnlPlEl(p) === s.data.el) return;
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
  var c = tnCur(id); if (!tnlOn(c)) return ''; var m = tniAll(id), x = tnlIdx(m), s = m[p.data.step], gone = (c.items[p.data.step] || {}).del, fs = TNL_F[tnlPlEl(m[p.parent])], fc = p.data.face || '', n = function (h, q) { return (x.heads.indexOf(h) + 1) + '. ' + (q === h ? h.data.title : tnlName(q)); };
  if (!w) return '<div class="muted">' + (fc ? '<span>' + esc(fc) + '</span> · ' : '') + (p.data.dmg || p.data.dmgx ? tndChips(tndSel(p.data)) + ' · ' : '') + (s ? '<span>الخطوة:</span> <span class="nt">' + esc(n(tnlHead(m, s) || s, s)) + '</span>' : p.data.step ? gone ? 'خطوتها اتشالت' : 'خطوتها مش موجودة على السيرفر' : '') + '</div>';
  return (p.data.step && !s ? '<div class="alert warn">' + (gone ? 'خطوتها اتشالت. الصورة في مكانها، واختار لها خطوة لو عايز.' : 'خطوتها مش موجودة على السيرفر. ممكن تكون اتمسحت، أو لسه على موبايل تاني أو مستنية المدير، وساعتها هتتربط لوحدها. اختار لها خطوة لو عايز.') + '</div>' : '') + '<label for="sl_ps">الخطوة</label><select id="sl_ps" onchange="tnlPicSet(\'' + id + '\',\'' + p.id + '\',\'step\',this.value)"><option value="">من غير خطوة</option>' + x.heads.map(function (h) { return [h].concat(x.pts[h.id] || []).map(function (q) { return '<option class="nt" value="' + q.id + '"' + (s === q ? ' selected' : '') + '>' + esc((q === h ? '' : '— ') + n(h, q)) + '</option>'; }).join(''); }).join('') + '</select>' + (fs ? '<label for="sl_pf">الوش أو الجزء</label><select id="sl_pf" onchange="tnlPicSet(\'' + id + '\',\'' + p.id + '\',\'face\',this.value)"><option value="">— اختار —</option>' + fs.concat(fc && fs.indexOf(fc) < 0 ? [fc] : []).map(function (f) { return '<option value="' + esc(f) + '"' + (f === fc ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select>' : '') + '<label>التلف في الصورة دي</label>' + tndInfo(id, p, w) + (!c.kept && !p.wait && m[p.parent] && m[p.parent].kind === 'place' ? '<div style="margin-top:8px">' + vBtn('انقلها لمكان تاني', 'tnlMoveForm(\'' + id + '\',\'' + p.id + '\')', 'refresh', 'ghost') + '</div>' : '');
}
function tnlPicSet(id, pid, k, v) { var p = tniAll(id)[pid], o = {}; o[k] = v; if (p) tnlLink(id, [p], o).then(function () { if ($('sl_ps')) tniShow(id, pid); }); }
/** صورة اتسجلت على مكان غلط، أو نفس العنصر اتسجل مرتين من موبايلين. السيرفر هو اللي بينقل ويغيّر الكود واسم الملف، وبيرفض لو عليها علامة تلف. */
/** خطوة الصورة بعد النقل: خطوتها لو على المكان الجديد أو على نفس العنصر المتسجل مرتين، وإلا الخطوة الوحيدة اللي على المكان ده. '' = المستخدم يختار، '-' = من غير خطوة. */
function tnlMoveStep(m, i, to) {
  var x = tnlIdx(m), cur = m[i.data.step], p = m[to], was = m[i.parent]; if (to === i.parent) return cur ? cur.id : '-';
  var l = []; x.heads.forEach(function (h) { tnlPts(x, h).forEach(function (s) { if (s.data.place === to || tnlPlEl(p) && (tnlPl(m, s) || {}).id === to) l.push(s.id); }); });
  if (cur && (l.indexOf(cur.id) >= 0 || p && was && p.parent === was.parent && tnlPlEl(p) === tnlPlEl(was) && p.data.name && tnlNorm(p.data.name) === tnlNorm(was.data.name))) return cur.id;
  return l.length === 1 ? l[0] : l.length || cur ? '' : '-';
}
function tnlMoveSay(id, pid) { var i = tnCur(id).items[pid], to = $('tn_to').value, v = to ? tnlMoveStep(tniAll(id), i, to) : ''; $('tn_st').value = v; $('tn_st_h').textContent = to && !v ? 'اختار الخطوة بتاعة المكان الجديد، علشان الصورة ما تفضلش محسوبة على القديم.' : 'الصورة هتتحسب على الخطوة دي.'; }
function tnlMoveForm(id, pid) {
  var i = tnCur(id).items[pid], m = tniAll(id), x = tnlIdx(m), sl = [['', '— اختار —'], ['-', 'من غير خطوة']], pl = tniKids(m, 'place').filter(function (p) { return p.code && !p.wait; });
  x.heads.forEach(function (h, n) { [h].concat(x.pts[h.id] || []).forEach(function (s) { sl.push([s.id, s === h ? (n + 1) + '. ' + h.data.title : '— ' + (n + 1) + '. ' + tnlName(s), 1]); }); });
  tnForm('انقل الصورة', [{ k: 'to', l: 'المكان', t: 'sel', req: 1, full: 1, opt: [['', '— اختار —']].concat(pl.map(function (p) { return [p.id, tnlLabel(p), 1]; })), on: 'tnlMoveSay(\'' + id + '\',\'' + pid + '\')' }, { k: 'st', l: 'الخطوة', t: 'sel', req: 1, full: 1, opt: sl, hint: 'الصورة هتتحسب على الخطوة دي.' }], { to: i.parent, st: tnlMoveStep(m, i, i.parent) }, function (o) {
    if (o.to === i.parent) return 'مفيش تغيير.'; return tnRpc('tn_recode', { p_item: pid, p_parent: o.to, p_data: Object.assign({ step: o.st === '-' ? '' : o.st }, tnlPlEl(m[o.to]) === tnlPlEl(m[i.parent]) ? {} : { face: '' }), p_ver: i.ver }).then(function (r) { if (!r || r.id !== pid) throw tnE(TN_ODD, 'lost'); }).catch(function (e) { if (!e.lost) throw e; return tnPull(id).then(function () { if (tnCur(id).items[pid].parent !== o.to) throw e; }); }).then(function () { tnDrive('fix', id).catch(tnQuiet); return tnPull(id).catch(tnQuiet); }).then(function () { return '✔ الصورة اتنقلت'; });
  }, 'الكود واسم الملف هيتغيّروا مع المكان.');
}
/** نفس العنصر بنفس الاسم مرتين في نفس المكان (موبايلين من غير نت). */
function tnlTwins(m) { var by = {}; tniKids(m, 'place').forEach(function (p) { if (!p.data.name || p.data.ref) return; var k = [p.parent, p.data.type, p.data.s, p.data.lv, tnlNorm(p.data.name)].join('|'); (by[k] = by[k] || []).push(p); }); return Object.keys(by).filter(function (k) { return by[k].length > 1; }).map(function (k) { return by[k][1]; }); }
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
// ================= قسمة الخطوة على العناصر =================
var TNL_TY = { 'باب': 'D', 'شباك': 'O', 'حائط': 'W', 'سقف': 'C', 'أرضية': 'F', 'عمود': 'P', 'سلم': 'S', 'عنصر تاني': 'X' }, TNL_MAX = 300;
var TNL_ASK = '- items (اختياري): لو الخطوة فيها كذا عنصر، قسّمها. type: باب أو شباك أو حائط أو سقف أو أرضية أو عمود أو سلم أو عنصر تاني. وfrom وto لمدى أرقام (زي C1 لحد C17)، أو name لعنصر واحد باسمه في الطرح. place: كود العنصر أو فراغه من القايمة فوق، أو سيبها. need: أقل عدد صور، لو مطلوب أكتر من المعتاد بس. الباب والشباك محسوب لهم وش خارجي ووش داخلي لوحدهم. ' + TNL_MAX + ' عنصر بالكتير في الرد كله.';
/** عناصر خطوة واحدة من الرد أو من الفورم. no: بتوقف برسالة. كل عنصر: {el، lab، need، place: مكانه هو، loc: الفراغ}. ما بنخمنش: أي حاجة مش مفهومة بتوقف الرد. */
function tnlItems(c, list, no) {
  var str = function (v) { return v == null ? '' : typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim() : no('عناصرها مكتوبة بشكل غلط.'); }, out = [], seen = {}; if (!Array.isArray(list)) no('عناصرها مكتوبة بشكل غلط.'); if (list.length && !tnlOn(c)) no('فيها عناصر (items)، والسيرفر لسه ما بيقبلهاش.');
  list.forEach(function (x) {
    if (!x || typeof x !== 'object') no('عناصرها مكتوبة بشكل غلط.'); var ty = str(x.type), el = TNL_TY[ty] || TNL_TY[Object.keys(TNL_TY).filter(function (k) { return tnlNorm(k) === tnlNorm(ty); })[0]], a = str(x.from), b = str(x.to), nm = str(x.name), pc = str(x.place).replace(/^\[|\]$/g, ''), need = str(x.need), l = [], o = { el: el };
    if (!el) no('نوع عنصر مش معروف: ' + ty); if (need && !/^([1-9]|1[0-9]|20)$/.test(need)) no('عدد الصور لازم من 1 لحد 20.'); if (need) o.need = +need; if (tnScnLink([a, b, nm].join(' '))) no('فيها لينك أو علامة < أو >. اطلب من الإدارة تشيلها.');
    if (a || b) {
      var p = /^(.*?)(\d{1,4})$/.exec(a), q = /^(.*?)(\d{1,4})$/.exec(b); if (nm) no('العنصر ليه مدى واسم مع بعض.'); if (!p || !q || p[1] !== q[1] || +p[2] > +q[2]) no('مدى مش مفهوم: من ' + (a || '؟') + ' لحد ' + (b || '؟')); if (+q[2] - +p[2] >= TNL_MAX) no('المدى أكبر من ' + TNL_MAX + ' عنصر.');
      for (var i = +p[2]; i <= +q[2]; i++) l.push(p[1] + String(i).padStart(p[2].length, '0'));
    } else l = [nm];
    if (pc) { var z = tnScnPl(c).filter(function (y) { return y.code === pc; }); if (z.length !== 1) no('كود مكانها مش موجود في التكويد:' + ' ' + pc); z = z[0]; if (tnlPlEl(z) === el) { if (l.length > 1) no('كود عنصر واحد على مدى أرقام: ' + pc); o.place = z.id; if (!l[0]) l = [z.data.name || z.code]; } else if (z.data.type === 'space') o.loc = z.id; else no('الكود نوعه مختلف عن العنصر: ' + pc); }
    l.forEach(function (n) { if (!n) no('عنصر من غير اسم ولا أرقام.'); if (n.length > 60) no('اسم العنصر أطول من المسموح'); var k = el + tnlNorm(n); if (seen[k]) no('عنصر متكرر: ' + n); seen[k] = 1; out.push(Object.assign({ lab: n, id: tnId(), pid: tnId() }, o)); });
  });
  if (out.length > TNL_MAX) no('عناصرها أكتر من ' + TNL_MAX + '.'); return out;
}
/** مكان العنصر لو اسمه أو كوده هو اسم العنصر بالظبط، وواحد بس. */
function tnlMatch(m, it, loc) {
  if (it.place && m[it.place]) return it.place; var n = tnlNorm(it.lab), l = it.el === 'S' ? tniKids(m, 'place', undefined, tnlSt) : loc ? tnlSurf(m, loc, it.el) : tniKids(m, 'place', undefined, function (p) { return p.data.type === 'surface' && p.data.s === it.el; });
  l = l.filter(function (p) { return tnlNorm(p.data.name) === n || p.code === it.lab; }); return l.length === 1 ? l[0].id : '';
}
function tnlKid(h, it, j, place) { var d = { title: tniSurf(it.el) + ' ' + it.lab, el: it.el, lab: it.lab, grp: h.id, place: place || '', sort: tnSort(h) + (j + 1) / 1000, done: false }; if (it.need) d.need = it.need; if (h.data.boq) d.boq = h.data.boq; else d.noboq = true; return d; }
/** كل اللي هيحصل لو السيناريو اتعتمد: أماكن جديدة، وخطوات جديدة أو بتتحدّث بنفس رقمها، واللي هيتشال، واللي هيفضل.
 *  نفس المكان ونفس العنصر بيفضل بنفس الرقم (واحد لواحد، ونفس العنوان الأول)، فصوره ما بتتوهش. خطوة عليها صور أو سبب أو خلصت ما بتتشالش. */
function tnlPlan(s, c) {
  var m = tniAll(s.id), x = tnlIdx(m), top = Math.max.apply(null, [0].concat(tnAll(c, 'step').map(tnSort))), R = { pl: [], rows: [], drop: [], keep: [], upd: 0, n: [] }, used = {}, mk = {};
  s.rd.forEach(function (d, i) {
    var at = s.at[i] || '', q = m[d.place], loc = at || (q && q.data.type === 'space' ? q.id : ''), h = { id: s.ids[i], data: Object.assign({ sort: top + i + 1, grp: '' }, d) }, k = { ok: 0, add: 0, pick: 0, none: 0 }; delete h.data.items; if (at && !d.place) h.data.place = at; R.rows.push({ n: h, head: true, kids: !!d.items }); R.n.push(k);
    (d.items || []).forEach(function (it, j) {
      var l = it.loc || loc, p = tnlMatch(m, it, l), w = l + it.el + tnlNorm(it.lab); if (p) k.ok++; else if (!l) k.none++; else if (it.el === 'S' || tnlSurf(m, l, it.el).some(function (y) { return y.data.ref; })) { p = it.el === 'S' ? '' : l; k.pick++; } else { k.add++; p = mk[w]; if (!p) { p = mk[w] = it.pid; R.pl.push({ id: p, kind: 'place', base: 0, parent: l, data: { type: 'surface', s: it.el, name: it.lab } }); } }
      R.rows.push({ n: { id: it.id, data: tnlKid(h, it, j, p) }, of: h });
    });
  });
  var olds = tniKids(m, 'step').filter(function (o) { return c.items[o.id] && !c.items[o.id].del; }), el = function (o) { return tnlEl(m, o); }, lab = function (o) { return tnlNorm(o.data.lab); }, ti = function (o) { return tnlNorm(o.data.title); }, pl = function (o) { return o.data.place || ''; }, own = function (o) { var p = m[pl(o)]; return !!p && !!el(o) && tnlPlEl(p) === el(o); };
  var fit = function (r, o) { return !used[o.id] && (r.kids ? !tnlHead(m, o) : !x.pts[o.id]); }, near = function (a, b) { return pl(a) === pl(b) || !pl(a) || !pl(b) || (m[pl(b)] || {}).parent === pl(a) || (m[pl(a)] || {}).parent === pl(b); };
  // الأدق الأول: نفس العنوان ونفس المكان، وبعده نفس العنصر بالاسم، وبعده نفس المكان ونفس النوع
  [function (a, b) { return ti(a) === ti(b) && pl(a) === pl(b) && el(a) === el(b); }, function (a, b) { return !!lab(a) && lab(a) === lab(b) && el(a) === el(b) && near(a, b); }, function (a, b) { return ti(a) === ti(b) && near(a, b); }, function (a, b) { return own(a) && pl(a) === pl(b) && el(a) === el(b) && (!lab(a) || !lab(b)); }, function (a, b, r) { return r.kids && !!pl(a) && pl(a) === pl(b) && !!x.pts[b.id]; }].forEach(function (t) {
    R.rows.forEach(function (r) { if (r.old) return; var o = olds.filter(function (o) { return fit(r, o) && t(r.n, o, r); })[0]; if (o) { r.old = o; used[o.id] = 1; } });
  });
  R.rows.forEach(function (r) { if (r.old) { r.n.id = r.old.id; R.upd++; } }); R.rows.forEach(function (r) { if (r.of) r.n.data.grp = r.of.id; });
  // رابط البند اللي اتعمل بالإيد، والمكان الأدق، وعلامة خلصت والسبب: بيفضلوا
  R.rows.forEach(function (r) { if (!r.old) return; var o = r.old.data, d = r.n.data; if (d.noboq && o.boq) { delete d.noboq; d.boq = o.boq; } var b = d.noboq ? { boq: null } : { noboq: null }; if (own(r.old) && tnlPlEl(m[d.place]) !== el(r.old) && el(r.n) === el(r.old)) d.place = o.place; if (!d.place && o.place) d.place = o.place; r.n.data = Object.assign({}, o, b, { shot: '', need: 0 }, d, { done: !!o.done }); if (!r.of) { if (r.kids) r.n.data.el = r.n.data.lab = ''; } Object.keys(r.n.data).forEach(function (k) { if (r.n.data[k] === null) delete r.n.data[k]; }); });
  olds.forEach(function (o) { if (used[o.id]) return; var kids = x.pts[o.id] || []; (o.data.done || tnlN(x, o) || tnlWhyAny(o) || tnlHead(m, o) && tnlHead(m, o).data.done || kids.some(function (q) { return !used[q.id] && q.data.done; }) ? R.keep : R.drop).push(o); }); return R;
}
function tnlOps(s, c) {
  var R = tnlPlan(s, c), ok = {}; s.drop.forEach(function (x) { ok[x[0]] = x[1]; }); return [R.pl.concat(R.rows.map(function (r) { return { id: r.n.id, kind: 'step', base: r.old ? c.items[r.old.id].ver : 0, data: r.n.data }; })),
    R.drop.filter(function (o) { return ok[o.id] === c.items[o.id].ver; }).map(function (o) { return { id: o.id, kind: 'step', base: c.items[o.id].ver, del: true }; })]; // خطوة حد علّم عليها أو عدّلها بعد المراجعة ما بتتشالش
}
function tnlReview(id, l, txt) { TN.scn = { id: id, txt: txt, rd: l, ids: l.map(function () { return tnId(); }), at: {}, l: [], drop: [], ops: null }; tnlReviewShow(); }
function tnlReviewAt(i, v) { TN.scn.at[i] = v; tnlReviewShow(); }
function tnlReviewShow() {
  var s = TN.scn, id = s.id, c = tnCur(id), m = tniAll(id), R = tnlPlan(s, c), y = document.querySelector('#vm .vm-c'), top = y && $('sl_rev') ? y.scrollTop : 0, n = function (k, t, v) { return v ? '<div class="alert ' + k + '"><span>' + t + '</span> <b class="vn">' + v + '</b></div>' : ''; }; s.drop = R.drop.map(function (o) { return [o.id, c.items[o.id].ver]; });
  var sp = tniKids(m, 'place', null, tniIs('space')).filter(function (p) { return c.items[p.id]; }), all = s.rd.reduce(function (a, d) { return a + (d.items ? d.items.length : 0); }, 0);
  vModal('راجع خطوات السيناريو', '<div id="sl_rev">' + n('warn', 'خطوات هتتشال، ومفيش عليها صور:', R.drop.length) + n('', 'خطوات متسجلة هتتحدّث بنفس صورها:', R.upd) + n('', 'خطوات هتفضل علشان خلصت أو عليها صور أو سبب:', R.keep.length) + n('', 'عناصر للتصوير في السيناريو ده:', all) + '<div class="alert warn">اقرا كل خطوة قبل ما تعتمد. التطبيق ما بيعرفش لو فيها سعر أو طلب غريب.</div>' +
    s.rd.map(function (d, i) {
      var b = d.boq && c.items[d.boq], it = d.items || [], k = R.n[i], g = {}; it.forEach(function (x) { (g[x.el] = g[x.el] || []).push(x.lab + (x.need ? ' ×' + x.need : '')); }); var cnt = function (t, v, w) { return v ? '<span class="vb ' + w + '"><span>' + t + '</span> <b class="vn">' + v + '</b></span> ' : ''; }, ask = it.some(function (x) { return !x.loc && !x.place && x.el !== 'S'; }) && !(m[d.place] && m[d.place].data.type === 'space') && sp.length;
      return '<div class="vpr"><b class="tnn vn">' + (i + 1) + '</b><span class="grow"><b class="nt">' + esc(d.title) + '</b><small>' + (b ? '<span>بند</span> <span class="nt">' + esc((b.data.no || '') + ' — ' + boqShort(b.data.title)) + '</span>' : 'مالوش بند') + '</small>' + (d.place ? '<small>' + tniCode(c.items[d.place]) + '</small>' : '') + (d.shot ? '<small><span>صوّر:</span> <span class="nt">' + esc(d.shot) + '</span></small>' : '') + (d.note ? '<small class="nt" style="white-space:pre-wrap">' + esc(d.note) + '</small>' : '') +
        Object.keys(g).map(function (e) { return '<div class="sl-w"><b>' + tniSurf(e) + '</b> <b class="vn">' + g[e].length + '</b>: <span class="nt" dir="auto">' + esc(g[e].join('، ')) + '</span></div>'; }).join('') + (it.length ? '<div class="sl-v">' + cnt('مكانها متسجل:', k.ok, 'ok') + cnt('هتتسجل في المكان:', k.add, 'ok') + cnt('المهندس يختار كودها:', k.pick, 'wait') + cnt('من غير مكان:', k.none, 'wait') + '</div>' : '') +
        (ask ? '<label for="sl_at' + i + '">مكان العناصر دي</label><select id="sl_at' + i + '" onchange="tnlReviewAt(' + i + ',this.value)"><option value="">المهندس يحدده قبل أول صورة</option>' + sp.map(function (p) { return '<option class="nt" value="' + p.id + '"' + (s.at[i] === p.id ? ' selected' : '') + '>' + esc(tnlLabel(p)) + '</option>'; }).join('') + '</select>' : '') + '</span></div>';
    }).join('') + '</div>', '<button class="btn" id="tn_scn_go" onclick="tnScnSave()">' + ic('check') + '<span>اعتمد السيناريو</span></button>');
  V.fm = { dirty: true }; y = document.querySelector('#vm .vm-c'); if (y) y.scrollTop = top;
}
/** اقتراح من كلام الخطوة: «أبواب المدخل C1 إلى C17». المستخدم بيراجعه في الفورم. */
function tnlSay(d) {
  var x = [d.title, d.shot].join(' '), q = /([A-Za-z]{0,6})(\d{1,4})\s*(?:إلى|الى|لحد|حتى|لغاية|-|–)\s*([A-Za-z]{0,6})(\d{1,4})/.exec(x), w = { D: /باب|أبواب|ابواب/, O: /شباك|شبابيك/, P: /عمود|أعمدة|اعمدة/, W: /حائط|حوائط|حيط/, C: /سقف|أسقف/, F: /أرضي/, S: /سلم|سلالم/ }, v = { el: d.el || Object.keys(w).filter(function (k) { return w[k].test(x); })[0] || 'D' };
  if (q && q[1] && (!q[3] || q[3] === q[1]) && +q[4] > +q[2]) { v.from = q[1] + q[2]; v.to = q[1] + q[4]; } return v;
}
/** «قسّم الخطوة»: خطوة متسجلة بتتقسم على عناصرها من غير سيناريو جديد. */
function tnlSplit(id, rid, back) {
  var c = tnCur(id), h = c.items[rid], v = back ? back.v : tnlSay(h.data);
  tnForm('قسّم الخطوة', [{ k: 'el', l: 'نوع العنصر', t: 'sel', req: 1, opt: TNL_EL.map(function (k) { return [k, tniSurf(k)]; }) }, { k: 'from', l: 'من', max: 60, hint: 'زي: C1' }, { k: 'to', l: 'لحد', max: 60, hint: 'زي: C17' }, { k: 'one', l: 'أو عنصر واحد باسمه', max: 60 }, { k: 'need', l: 'أقل عدد صور لكل واحد', t: 'num', max: 2, hint: 'سيبها فاضية للمعتاد: الباب والشباك من بره ومن جوه، وغيرهم صورة.' }], v, function (o) {
    var m = tniAll(id), x = tnlIdx(m), q = m[h.data.place], loc = q && q.data.type === 'space' ? q.id : '', had = {}, l = tnlItems(c, [{ type: tniSurf(o.el), from: o.from, to: o.to, name: o.one, need: o.need }], function (t) { throw new Error(t); }); (x.pts[rid] || []).forEach(function (p) { had[p.data.el + tnlNorm(p.data.lab)] = 1; });
    l = l.filter(function (i) { return !had[i.el + tnlNorm(i.lab)]; }); if (!l.length) throw new Error('العناصر دي متسجلة تحت الخطوة قبل كده.'); var n = (x.pts[rid] || []).length;
    return tnPush(id, l.map(function (i, j) { return { id: i.id, kind: 'step', base: 0, data: tnlKid(h, i, n + j, tnlMatch(m, i, loc) || (i.el === 'S' ? '' : loc)) }; })).then(function (r) { return tnPull(id).catch(tnQuiet).then(function () { return tnSaid(id, r) || '✔ الخطوة اتقسمت على ' + l.length; }); });
  }, '', { k: 'split', id: id, a: [id, rid], st: {} });
}
TNX.open.split = tnlSplit;
Object.assign(TN_F, { grp: 'الخطوة الأم', el: 'نوع العنصر', lab: 'اسم العنصر', need: 'أقل عدد صور', no_out: 'ماينفعش: الوش الخارجي', no_in: 'ماينفعش: الوش الداخلي', no_by: 'كاتب السبب', no_at: 'وقت السبب', step: 'الخطوة', face: 'الوش أو الجزء' });
TNX.lab = function (kind, k) { return kind === 'step' && k === 'no' ? 'ماينفعش يتصور' : ''; };
// الصفحة ورا الشاشة المفتوحة ما بتترسمش، فبتترسم أول ما تتقفل
(function () { var f = vClose; vClose = function () { var y = $('sl_sheet') || $('sl_ps') || $('dm_sheet'); f.apply(this, arguments); if (y) setTimeout(tnDraw, 0); }; })();
(function () { var v = TNX.val; TNX.val = function (c, k, x) { var s = (k === 'grp' || k === 'step') && c.items[x]; return k === 'grp' || k === 'step' ? s ? s.data.title : 'خطوتها اتشالت' : k === 'el' ? tniSurf(x) : k === 'no_by' ? tnWho(c, x) : v(c, k, x); }; })();
