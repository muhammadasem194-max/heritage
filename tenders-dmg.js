/**
 * الدراسات والعطاءات: أنواع التلف بأكواد. قايمة واحدة لكل العطاءات (tn_dtypes في phase35)، بتتخزّن مع نسخة العطاء على الموبايل وبتشتغل من غير نت.
 * على الصورة: dmg أكواد بفاصلة، أو '-' يعني مفيش تلف، وdmgx اسم مكتوب بالإيد لسه مالوش كود. اختيار التلف مش إجباري.
 * القايمة نفسها بتتعدّل من tenders/types. السيرفر هو اللي بيحدد مين يعدّل (may): المالك ورئيس الإدارة الهندسية المعتمد. اللي اتستخدم بيتوقف بس، ومفيش مسح.
 */
var TND_MS = 600000;
/** القايمة: من الموبايل الأول، وبعدها من السيرفر لو فات عليها وقت. force: دلوقتي. use: ومعاها العدّ والأسامي المستنية كود، لصفحة القايمة بس. */
function tndGet(force, use) {
  var s = tnS(), o = s.dt = s.dt || { list: [], wait: [], may: false, at: 0, uat: 0 }, me = vMe(); if (use && Date.now() - o.uat >= TND_MS) force = true; if (o.run || o.no || !force && Date.now() - o.at < TND_MS) return o.run || Promise.resolve(o);
  var snap = o.list.length ? Promise.resolve() : tnzRead().then(function (z) { if (z && z.dt && !o.list.length) { o.list = z.dt.list; tndDraw(s); } });
  return o.run = snap.then(function () { return tnTime(tnRpc('tn_dtypes_get', { p_use: !!use }), 30000); }).then(function (r) {
    if (!r || !Array.isArray(r.list)) throw tnE(TN_ODD); if (!r.use) { var was = {}; o.list.forEach(function (x) { was[x.c] = x.used; }); r.list.forEach(function (x) { x.used = was[x.c]; }); } if (use) o.uat = Date.now(); o.list = r.list.sort(function (a, b) { return (b.g === 'عام') - (a.g === 'عام') || (a.c < b.c ? -1 : 1); }); if (r.use || r.may !== true) o.wait = r.wait || []; o.may = r.may === true; o.at = Date.now(); o.err = ''; o.run = null;
    if (vMe() === me) tnzPut({ dt: { list: o.list.map(function (x) { return { c: x.c, n: x.n, g: x.g, e: x.e, on: x.on, also: x.also }; }) } }); tndDraw(s); return o;
  }).catch(function (e) { o.run = null; o.err = e.message; if (e.status === 404) o.no = true; else o.at = Date.now() - TND_MS + 30000; if (use) o.uat = Date.now() - TND_MS + 30000; if (force) throw e; return o; }); // القاعدة لسه من غير phase35، أو مفيش نت: بيجرّب بعد نص دقيقة
}
function tndList() { return (tnS().dt || {}).list || []; }
function tndDraw(s) { if (s !== TN) return; if ($('sl_sheet')) tnlSheet(); else if ($('dm_sheet')) tndShow(); else tnDraw(); }
function tndOf(code) { return tndList().filter(function (x) { return x.c === code; })[0]; }
function tndFind(name) { var n = tnlNorm(name); return n && tndList().filter(function (x) { return tnlNorm(x.n) === n || (x.also || []).some(function (y) { return tnlNorm(y) === n; }); })[0]; }
function tndFits(x, el) { return !el || !x.e || x.e.indexOf(el) >= 0; }
/** اسم نوع اتزوّد بالإيد ومالوش ترجمة كاملة بيفضل زي ما اتكتب، بدل ما نصه يتترجم. */
function tndNm(x, tag) { return '<' + tag + (/[\u0600-\u06FF]/.test(I18N.tr(x.n)) ? ' class="nt"' : '') + '>' + esc(x.n) + '</' + tag + '>'; }
function tndOther(x) { return tnlNorm(x.n) === tnlNorm('أخرى'); }

// ================= التلف على الصورة =================
function tndSel(d) { d = d || {}; var l = String(d.dmg || ''); return { c: l && l !== '-' ? l.split(',') : [], none: l === '-', x: d.dmgx || '' }; }
function tndData(z) { return { dmg: z.none ? '-' : z.c.join(','), dmgx: z.none ? '' : z.x }; }
function tndAny(z) { return z.none || z.c.length > 0 || !!z.x; }
/** المتسجل على صورة، كلام بس. */
function tndChips(z, off) {
  if (!tndAny(z)) return '<span class="muted">التلف لسه ما اتحددش</span>'; if (z.none) return '<span class="vb ok">مفيش تلف</span>';
  return z.c.map(function (k, i) { var x = tndOf(k); return '<span class="vb"><b class="code nt" dir="ltr">' + esc(k) + '</b> ' + (x ? tndNm(x, 'span') : '') + (off ? ' <button type="button" class="dm-x" aria-label="شيل" onclick="' + off + '(' + i + ')">' + ic('x') + '</button>' : '') + '</span>'; }).join('') + (z.x ? '<span class="vb wait"><span class="nt">' + esc(z.x) + '</span> · <span>مستني كود</span></span>' : '');
}
/** خانة التلف في شاشة التصوير: للصورة الجاية بس. */
function tnlDmg(z) {
  tndGet(); z.dm = z.dm || tndSel();
  return '<label>التلف في الصورة دي</label><div class="dm-s">' + tndChips(z.dm, 'tndOff') + '</div><div class="vacts">' + vBtn('اختار التلف', 'tndShoot()', 'layers', 'ghost') + (tndAny(z.dm) ? '' : vBtn('مفيش تلف', 'TN.sh.dm={c:[],none:true,x:\'\'};tnlSheet()', 'check', 'ghost')) + '</div>';
}
function tndOff(i) { var z = TN.sh.dm; if (z.none) z.none = false; else z.c.splice(i, 1); tnlSheet(); }
function tndShoot() { var z = TN.sh, m = tniAll(z.id), el = tnlNow(z, m), p = m[z.pl]; TN.dm = { sel: JSON.parse(JSON.stringify(z.dm)), el: el, lab: p && p.data.name || z.nm || '', face: tnlFace(z, m, tnlIdx(m)), g: '', back: function (v) { if (v) z.dm = v; TN.sh = z; tnlSheet(); } }; tndShow(); }
/** من شاشة صورة متصورة. */
function tndPic(id, pid) {
  var m = tniAll(id), p = m[pid], q = m[p.parent]; tndGet();
  TN.dm = { sel: tndSel(p.data), el: tnlPlEl(q), lab: q && (q.data.name || q.code) || '', face: p.data.face || '', g: '', back: function (v) { var n = tniAll(id)[pid]; if (!v || !n) return tniShow(id, pid); tnlLink(id, [n], tndData(v)).then(function () { tniShow(id, pid); }); } }; tndShow();
}
function tndInfo(id, p, w) { return '<div class="dm-s">' + tndChips(tndSel(p.data)) + '</div>' + (w ? vBtn('اختار التلف', 'tndPic(\'' + id + '\',\'' + p.id + '\')', 'layers', 'ghost') : ''); }
function tndShow() {
  var z = TN.dm, v = z.sel, y = document.querySelector('#vm .vm-c'), top = y && $('dm_sheet') ? y.scrollTop : 0, on = {}; v.c.forEach(function (k) { on[k] = 1; });
  var all = tndList().filter(function (x) { return (x.on || on[x.c]) && !tndOther(x); }), fit = all.filter(function (x) { return z.all || on[x.c] || tndFits(x, z.el); }), gs = []; fit.forEach(function (x) { if (gs.indexOf(x.g) < 0) gs.push(x.g); }); if (z.g && gs.indexOf(z.g) < 0) z.g = '';
  vModal('<span>التلف</span>' + (z.lab ? ' · ' + (z.el ? '<span>' + tniSurf(z.el) + '</span> ' : '') + '<span class="nt" dir="auto">' + esc(z.lab) + '</span>' : ''), '<div id="dm_sheet">' + (z.face ? '<div class="muted">' + esc(z.face) + '</div>' : '') + '<button type="button" id="dm_none" class="btn small ' + (v.none ? 'pri' : 'secondary') + '" aria-pressed="' + v.none + '" onclick="tndNone()">' + ic('check') + '<span>مفيش تلف</span></button>' +
    '<div class="dm-g">' + [''].concat(gs).map(function (g) { return '<button type="button" class="chip tog' + (g === z.g ? ' on' : '') + '" aria-pressed="' + (g === z.g) + '" data-g="' + esc(g) + '" onclick="TN.dm.g=this.getAttribute(\'data-g\');tndShow()">' + esc(g || 'الكل') + '</button>'; }).join('') + '</div>' +
    fit.filter(function (x) { return !z.g || x.g === z.g; }).map(function (x) { return '<label class="dm-r"><input type="checkbox" value="' + esc(x.c) + '"' + (on[x.c] ? ' checked' : '') + ' onchange="tndTog(this.value)"><span class="grow">' + tndNm(x, 'span') + '</span><span class="code nt" dir="ltr">' + esc(x.c) + '</span></label>'; }).join('') +
    (all.length ? '' : '<div class="muted">القايمة لسه ما اتحمّلتش على الموبايل. اكتب اسم التلف تحت.</div>') + (z.el && all.some(function (x) { return !tndFits(x, z.el); }) ? '<label class="sl-o"><input type="checkbox" id="dm_all"' + (z.all ? ' checked' : '') + ' onchange="TN.dm.all=this.checked;tndShow()"><span>اعرض الأنواع اللي مش للعنصر ده</span></label>' : '') +
    '<label for="dm_x">أخرى: تلف مش في القايمة</label><input id="dm_x" class="nt" dir="auto" maxlength="60" value="' + esc(v.x) + '" oninput="TN.dm.sel.x=this.value;if(this.value.trim())tndNo1()"><div class="muted">اكتب اسمه، وهيتربط بكود لما يتضاف للقايمة.</div></div>', '<button class="btn" id="dm_ok" onclick="tndDone(true)">' + ic('check') + '<span>تمام</span></button>');
  var b = document.querySelectorAll('#vm .vm-f .btn')[1]; if (b) b.setAttribute('onclick', 'tndDone(false)'); y = document.querySelector('#vm .vm-c'); if (y) y.scrollTop = top;
}
function tndNo1() { var v = TN.dm.sel, b = $('dm_none'); v.none = false; if (b) { b.className = 'btn small secondary'; b.setAttribute('aria-pressed', 'false'); } }
function tndNone() { var v = TN.dm.sel; v.none = !v.none; if (v.none) { v.c = []; v.x = ''; } tndShow(); }
function tndTog(c) { var v = TN.dm.sel, i = v.c.indexOf(c); if (i < 0) v.c.push(c); else v.c.splice(i, 1); tndNo1(); }
/** اسم مكتوب وهو أصلًا في القايمة: بيتحط بكوده. */
function tndDone(y) {
  var z = TN.dm, v = z.sel; TN.dm = null; if (!y) return z.back(null); v.x = String(v.x || '').replace(/\s+/g, ' ').trim(); var f = tndFind(v.x); if (f && !tndOther(f)) { if (v.c.indexOf(f.c) < 0) v.c.push(f.c); v.x = ''; } z.back(v);
}
/** أسامي الاختيار في فورم التلف بالعلامة: المناسب للسطح الأول. القايمة لسه ما وصلتش: الأسامي القديمة. */
function tndNames(el) { var l = tndList().filter(function (x) { return x.on; }), a = l.filter(function (x) { return tndFits(x, el); }), n = function (x) { return x.n; }; tndGet(); return l.length ? a.concat(l.filter(function (x) { return a.indexOf(x) < 0; })).map(n) : TNI_DMG.slice(); }

// ================= صفحة القايمة =================
function tndPage() {
  V.title = 'أنواع التلف'; V.crumb = [['الرئيسية', 'home'], ['الدراسات والعطاءات', 'tenders'], ['أنواع التلف']];
  var o = tnS().dt, hero = vHero('أنواع التلف', 'قايمة واحدة لكل العطاءات، بأكواد ثابتة'); if (!o || !o.at && !o.err) { tndGet(false, true).catch(tnQuiet); return hero + '<div class="card"><div class="empty">بحمّل…</div></div>'; }
  if (o.no) return hero + vEmpty('القايمة لسه مش مفتوحة على السيرفر.'); if (o.err && !o.list.length) return hero + tnFailed(o.err, 'TN.dt=null;vRR()'); tndGet(false, true).catch(tnQuiet);
  var gs = []; o.list.forEach(function (x) { if (gs.indexOf(x.g) < 0) gs.push(x.g); }); var g = TN.dg = gs.indexOf(TN.dg) >= 0 ? TN.dg : gs[0], on = tnS().on;
  return hero + (o.may && o.wait.length ? vSec('أسامي كتبها الفريق ومستنية كود', o.wait.map(function (w, i) { return '<div class="dm-r"><span class="grow"><b class="nt">' + esc(w.n) + '</b><small><span>اتكتب:</span> <b class="vn">' + w.k + '</b></small></span><span class="vacts">' + vBtn('زوّده', 'tndForm(\'\',' + i + ')', 'plus', 'pri') + vBtn('نفس نوع موجود', 'tndSame(' + i + ')', '', 'ghost') + '</span></div>'; }).join(''), '<em class="vcnt">' + o.wait.length + '</em>') : '') +
    vSec('الأنواع', '<div class="muted">النوع اللي اتستخدم بيتوقف بس، وما بيتمسحش. والكود ما بيتغيّرش.</div><div class="dm-g">' + gs.map(function (x) { return '<button type="button" class="chip tog' + (x === g ? ' on' : '') + '" data-g="' + esc(x) + '" onclick="TN.dg=this.getAttribute(\'data-g\');tnDraw()"><span>' + esc(x || 'من غير خامة') + '</span> <b class="vn">' + o.list.filter(function (y) { return y.g === x; }).length + '</b></button>'; }).join('') + '</div>' +
      o.list.filter(function (x) { return x.g === g; }).map(function (x) {
        return '<div class="dm-r' + (x.on ? '' : ' off') + '" data-c="' + esc(x.c) + '"><span class="code nt" dir="ltr">' + esc(x.c) + '</span><span class="grow">' + tndNm(x, 'b') + '<small>' + (x.on ? '' : '<span>موقوف</span> · ') + (o.may && x.used != null ? x.used ? '<span>اتستخدم:</span> <b class="vn">' + x.used + '</b> · ' : '<span>ما اتستخدمش</span> · ' : '') + (x.e ? '<span>' + x.e.split('').map(tniSurf).join('، ') + '</span>' : '<span>كل العناصر</span>') + '</small></span>' + (o.may ? '<span class="vacts">' + tnIcon('edit', 'تعديل', 'tndForm(\'' + esc(x.c) + '\')', 'dt' + x.c) + tnBtn('dt' + x.c, x.on ? 'وقّفه' : 'رجّعه', 'tndOn(\'' + esc(x.c) + '\',' + !x.on + ')', '', 'ghost') + '</span>' : '') + '</div>';
      }).join(''), o.may ? vBtn('نوع جديد', 'tndForm(\'\')', 'plus', 'pri') : '');
}
/** أول كود فاضي بنفس حروف الخامة. اقتراح بس. */
function tndNext(g) { var l = tndList().filter(function (x) { return x.g === g; }).map(function (x) { return /^([A-Z]+)(\d+)$/.exec(x.c); }).filter(Boolean); if (!l.length) return ''; var p = l[0][1], n = Math.max.apply(null, tndList().map(function (x) { var q = /^([A-Z]+)(\d+)$/.exec(x.c); return q && q[1] === p ? +q[2] : 0; })); return p + pad(n + 1, 2); }
function tndEls(v) { return '<div class="sl-c" id="dm_els">' + TNL_EL.map(function (k) { return '<button type="button" class="chip tog' + (v.indexOf(k) >= 0 ? ' on' : '') + '" aria-pressed="' + (v.indexOf(k) >= 0) + '" onclick="tndEl(\'' + k + '\',this)">' + tniSurf(k) + '</button>'; }).join('') + '</div>'; }
function tndEl(k, b) { var e = $('tn_e'), v = e.value, y = v.indexOf(k) >= 0; e.value = y ? v.replace(k, '') : v + k; b.classList.toggle('on', !y); b.setAttribute('aria-pressed', String(!y)); V.fm.dirty = true; }
function tndForm(code, wi) {
  var o = tnS().dt, old = code && tndOf(code), w = wi != null && o.wait[wi], gs = []; tndList().forEach(function (x) { if (x.g && gs.indexOf(x.g) < 0) gs.push(x.g); }); var g = old ? old.g : TN.dg || gs[0] || '', v = old ? { c: old.c, n: old.n, g: old.g, e: old.e } : { c: tndNext(g), n: w ? w.n : '', g: g, e: '' };
  tnForm(old ? 'تعديل نوع تلف' : 'نوع تلف جديد', [{ k: 'n', l: 'الاسم', req: 1, full: 1, max: 60 }, { k: 'g', l: 'الخامة', t: 'sel', on: old ? '' : 'tndNew()', opt: gs.map(function (x) { return [x, x]; }).concat([['+', 'خامة جديدة']]) }, { k: 'gx', l: 'اسم الخامة الجديدة', max: 30, hint: 'لو اخترت «خامة جديدة» بس.' }].concat(old ? [] : [{ k: 'c', l: 'الكود', req: 1, max: 12, hint: 'حروف إنجليزي وأرقام. ما بيتغيّرش بعد الحفظ.' }], [{ k: 'e', l: 'بيظهر مع', t: 'raw', full: 1, html: tndEls(v.e) + '<small class="muted">من غير اختيار: بيظهر مع كل العناصر.</small>' }]), v, function (f) {
    var c = old ? old.c : f.c.toUpperCase(), g = f.g === '+' ? f.gx : f.g, same = tndFind(f.n), has = !old && tndOf(c); if (!/^[A-Z0-9]([A-Z0-9-]{0,10}[A-Z0-9])?$/.test(c)) throw new Error('الكود حروف إنجليزي وأرقام بس، و12 حرف بالكتير'); if (has) throw new Error('الكود ' + c + ' مستخدم: ' + has.n); if (same && same.c !== c) throw new Error('الاسم ده موجود بالكود ' + same.c); if (!g) throw new Error('اكتب اسم الخامة الجديدة.');
    return tndSave(c, f.n, g, f.e, old ? old.v : 0, w ? w.n : '').then(function (k) { TN.dg = g; return k ? '✔ اتحفظ، واتربط بيه صور: ' + k : '✔ اتحفظ'; });
  });
  if (!old) $('tn_c').dir = 'ltr';
}
function tndNew() { var c = $('tn_c'), g = $('tn_g').value; if (c && (!c.value || tndList().some(function (x) { return tndNext(x.g) === c.value; }))) c.value = g === '+' ? '' : tndNext(g); }
function tndSave(c, n, g, e, ver, from) { return tnTime(tnRpc('tn_dtype_save', { p_code: c, p_name: n, p_grp: g, p_els: e, p_ver: ver, p_from: from }), 45000).then(function (r) { if (!r || r.status !== 'ok') throw tnE(TN_ODD, 'lost'); return tndGet(true, true).catch(tnQuiet).then(function () { return r.linked; }); }, function (e) { if (!tnAuth(e)) tndGet(true, true).catch(tnQuiet); throw e; }); }
/** اسم مكتوب بالإيد، وهو نفس نوع متسجل: الصور بتتربط بكوده، والاسم بيتعرف بعدها لوحده. */
function tndSame(i) {
  var w = tnS().dt.wait[i]; tnForm('نفس نوع موجود', [{ k: 'c', l: 'النوع', t: 'sel', req: 1, full: 1, opt: [['', '— اختار —']].concat(tndList().filter(function (x) { return !tndOther(x); }).map(function (x) { return [x.c, x.c + ' — ' + x.n, /[\u0600-\u06FF]/.test(I18N.tr(x.n)) ? 1 : 0]; })) }], {}, function (f) { var x = tndOf(f.c); return tndSave(x.c, x.n, x.g, x.e, x.v, w.n).then(function (k) { return '✔ اتحفظ، واتربط بيه صور: ' + k; }); }, '<b class="nt">' + esc(w.n) + '</b>');
}
function tndOn(c, on) {
  var s = tnS(), k = 'dt' + c, end = function (m, ms) { delete s.on[k]; toast(m, ms); if (s === TN) tnDraw(); }; if (s.on[k]) return; s.on[k] = 1; tnDraw();
  tnTime(tnRpc('tn_dtype_on', { p_code: c, p_on: on }).then(tnTrue), 30000).then(function () { return tndGet(true, true).catch(tnQuiet); }).then(function () { end(on ? '✔ رجع للقايمة' : '✔ اتوقف. اللي اتسجل بيه قبل كده زي ما هو.', 4000); }, function (e) { if (tnAuth(e)) { delete s.on[k]; return fail(e); } tndGet(true, true).catch(tnQuiet); end(e.message, 6000); });
}
TNX.pages = { types: tndPage };
/** زرار القايمة في صفحة العطاءات: لمدير أو المالك بس، وبعد ما السيرفر يقول إنه يقدر يعدّل. */
TNX.hero = function () { if (!tnOwner() && !tnMgr()) return ''; tndGet().catch(tnQuiet); return tnS().dt.may ? '<button class="btn small light" onclick="vgo(\'tenders/types\')">' + ic('layers') + '<span>أنواع التلف</span></button>' : ''; };
Object.assign(TN_F, { dmg: 'أنواع التلف', dmgx: 'تلف مكتوب بالإيد', dt: 'كود التلف' });
(function () { var v = TNX.val; TNX.val = function (c, k, x) { return k === 'dmg' ? x === '-' ? 'مفيش تلف' : String(x).split(',').map(function (y) { var t = tndOf(y); return y + (t ? ' ' + t.n : ''); }).join('، ') : v(c, k, x); }; })();
