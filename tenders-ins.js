/**
 * الدراسات والعطاءات: المعاينة في الموقع. الموقع، والواجهات، والفراغات وأسطحها، والتلف بعلامة على الصورة العامة، والأسئلة، و«قبل ما تمشي»، وقايمة التلفيات.
 * الحفظ كله من tenders-out.js: على الموبايل الأول، والسيرفر هو اللي بيحدد الكود والصلاحية. المسارات: tender/<رقم>/ins، وبعدها رقم المكان أو list.
 */
var TNI_DIR = { N: 'شمالية', NE: 'شمالية شرقية', E: 'شرقية', SE: 'جنوبية شرقية', S: 'جنوبية', SW: 'جنوبية غربية', W: 'غربية', NW: 'شمالية غربية' };
var TNI_S = { W: 'حائط', C: 'سقف', F: 'أرضية', O: 'شباك', D: 'باب' };
var TNI_DMG = ['شروخ', 'رطوبة', 'أملاح', 'فقد أجزاء', 'انفصال طبقات', 'تآكل', 'اتساخ', 'صدأ', 'تلف أخشاب', 'نمو نباتات', 'ترميم سابق غلط', 'أخرى'];
var TNI_SEV = ['بسيط', 'متوسط', 'شديد'];
var TNI_WARN = 'مدير المشروع هيشوف الملاحظة دي بعد الترسية، فما تكتبش سعر ولا رابط.';
Object.assign(TN_F, { lat: 'خط العرض', lng: 'خط الطول', acc: 'الدقة بالمتر', address: 'العنوان', dtype: 'نوع التلف', sev: 'الدرجة', gen: 'الصورة العامة', x: 'العلامة (من الشمال)', y: 'العلامة (من فوق)', text: 'السؤال', answer: 'الإجابة', closed: 'اتقفل', dir: 'الاتجاه', lv: 'الدور', s: 'السطح', role: 'نوع الصورة', at: 'وقت التصوير', ref: 'كود اللوحة', src: 'رقم الصف في التكويد', bld: 'المبنى', zof: 'الفراغ الأصلي', place: 'المكان', shot: 'المطلوب تصويره' });
TNX.val = function (c, k, v) { return k === 'place' || k === 'zof' ? c.items[v] && c.items[v].code || null : k === 'gen' ? 'صورة عامة' : k === 'x' || k === 'y' ? Math.round(v * 100) + '%' : k === 'dir' ? TNI_DIR[v] : k === 's' ? tniSurf(v) : k === 'lv' ? tniLv(v) : null; };

/** السطح بالاسم. أي كود مش معروف بيتعرض زي ما هو. */
function tniSurf(v) { return TNI_S[v] || { P: 'عمود', S: 'سلم', X: 'عنصر تاني' }[v] || String(v == null ? '' : v); }
function tniLv(v) { v = String(v == null ? '' : v); return !v ? '' : v === 'ST' ? 'سلم' : !/^(\d+|RF|B\d*|M\d*)$/.test(v) ? v : v === '0' ? 'الأرضي' : v === 'RF' ? 'السطح' : v[0] === 'B' ? 'بدروم ' + v.slice(1) : v[0] === 'M' ? 'ميزانين ' + v.slice(1) : 'الدور ' + v; }
/** سجلات العطاء ومعاها اللي لسه على الموبايل. wait = الشغلانة اللي مستنية. */
function tniAll(id) {
  var c = tnCur(id), m = {}; Object.keys(c ? c.items : {}).forEach(function (k) { if (!c.items[k].del) m[k] = c.items[k]; });
  tnoMine(id).forEach(function (r) {
    var i = m[r.id] || (c && c.items[r.id]); if (r.st === 'held' || r.st === 'conflict') return;
    m[r.id] = i ? Object.assign({}, i, { data: r.done || r.fin ? i.data : Object.assign({}, r.data, i.data.n ? { n: i.data.n } : {}), wait: r }) : { id: r.id, kind: r.kind, parent: r.parent, code: null, data: r.data, ver: 0, by: r.me, seq: 1e15 + r.at, at: new Date(r.at).toISOString(), wait: r };
  });
  return m;
}
function tniKids(m, kind, parent, f) {
  return Object.keys(m).map(function (k) { return m[k]; }).filter(function (i) { return i.kind === kind && (parent === undefined || (i.parent || null) === parent) && (!f || f(i)); })
    .sort(function (a, b) { return !a.code - !b.code || String(a.code || '').localeCompare(String(b.code || ''), 'en', { numeric: true }) || a.seq - b.seq; });
}
function tniIs(k) { return function (i) { return i.data.type === k; }; }
function tniKind(i) { var d = i.data; return esc(d.type === 'facade' ? 'واجهة ' + (TNI_DIR[d.dir] || d.dir || '') : d.type === 'space' ? tniLv(d.lv) : d.s != null ? tniSurf(d.s) : d.type || ''); }
function tniCode(i) { return i.code ? '<span class="code nt" dir="ltr">' + esc(i.code) + '</span>' : '<span class="vb wait">الكود بعد الرفع</span>'; }
function tniState(i) { var r = i.wait; return !r ? '' : r.stop ? ' <span class="vb bad">ما دخلش</span>' : ' <span class="vb wait">على الموبايل</span>'; }
function tniBoq(c, d) { var b = d.boq && c.items[d.boq]; return d.boq && !b && c.kept ? '<span>البند متسجل، واسمه بيظهر مع النت</span>' : b ? '<span>بند</span> <span class="nt">' + esc((b.data.no || '') + ' — ' + boqShort(b.data.title)) + '</span>' + (b.del ? ' <span class="vb bad">البند اتمسح</span>' : '') : '<span>مالوش بند</span>'; }

// ================= الصور =================
/** الصورة: من الذاكرة، أو من الموبايل لو لسه ما اترفعتش، أو من الدرايف. */
function tniSrc(id, p) {
  if (TNO.src[p.id]) return Promise.resolve(TNO.src[p.id]);
  return (p.wait && p.wait.ph ? tnoPhoto(p.id).then(function (x) { return x && x.d; }) : Promise.resolve(null)).then(function (d) {
    if (d) return d; if (!p.file) throw tnE(p.wait ? 'الصورة ما اتفتحتش. جرّب تاني.' : 'الصورة لسه ما اترفعتش من الموبايل اللي صوّرها.');
    return tnDrive('read', id, { id: p.file }).then(function (r) { if (!r || typeof r.b64 !== 'string' || !r.b64) throw tnE('الصورة ما اتفتحتش. جرّب تاني.'); return r.b64; });
  }).then(function (d) {
    var k = Object.keys(TNO.src); if (k.length > 30) delete TNO.src[k[0]]; // صور كتير بتملا ذاكرة الموبايل
    return TNO.src[p.id] = 'data:image/jpeg;base64,' + d;
  });
}
var TNI_L = { on: 0, bad: {} };
/** الصور العامة اللي على الشاشة بس، اتنين في المرة. الباقي بيتفتح بالدوس. */
function tniLoad(id) {
  var m = tniAll(id); Array.prototype.forEach.call(document.querySelectorAll('img[data-ph]:not([src]):not([data-on])'), function (e) {
    if (TNI_L.on >= 2) return; var p = m[e.getAttribute('data-ph')]; if (!p || TNI_L.bad[p.id]) return; TNI_L.on++; e.setAttribute('data-on', 1);
    tniSrc(id, p).then(function (s) { Array.prototype.forEach.call(document.querySelectorAll('img[data-ph="' + p.id + '"]'), function (x) { x.src = s; }); }, function (er) {
      TNI_L.bad[p.id] = 1; Array.prototype.forEach.call(document.querySelectorAll('[data-pherr="' + p.id + '"]'), function (x) { x.textContent = er.message; }); if (tnAuth(er)) fail(er);
    }).then(function () { TNI_L.on--; tniLoad(id); });
  });
}
function tniImg(p) { var s = TNO.src[p.id]; return '<img data-ph="' + p.id + '" class="nt" alt="صورة"' + (s ? ' src="' + s + '"' : '') + '>'; }
/** كل اختيار صورة ليه خانة لوحده، مربوطة بالعطاء والمكان من لحظة الدوس. إعادة رسم الشاشة والكاميرا مفتوحة ما بتغيّرش مكان الصورة. */
/** parent ممكن يبقى دالة بترجّع رقم المكان (مكان بيتعمل مع أول صورة بس). x = {data: خانات زيادة على الصورة، then(رقم المكان)} */
function tniShoot(id, parent, role, x) {
  var me = vMe(), i = $('tn_cam'); if (i) i.remove();
  i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.id = 'tn_cam'; i.className = 'hide'; i.multiple = role === 'detail'; document.body.appendChild(i);
  i.onchange = function () {
    var l = Array.prototype.slice.call(i.files); i.onchange = null; i.remove(); if (!l.length) return; if (vMe() !== me) return toast('الحساب اتغيّر. صوّر تاني.', 5000);
    toast('بجهّز الصورة…', 3000); var msg = '', bad = 0, at = '', put = function () { return at ? Promise.resolve(at) : Promise.resolve(typeof parent === 'function' ? parent() : parent).then(function (p) { return at = p; }); };
    l.reduce(function (p, f) {
      return p.then(function () { return compressImage(f, 1600, 0.85); }).then(function (a) {
        if (vMe() !== me) throw new Error('الحساب اتغيّر'); var rid = tnId(); if (!a.data) throw new Error('صورة فاضية'); TNO.src[rid] = 'data:image/jpeg;base64,' + a.data;
        return put().then(function (to) { return tnoSave(id, 'photo', { rid: rid, base: 0 }, to, Object.assign({ role: role, at: new Date().toISOString() }, x && x.data), { d: a.data }); }).then(function (r) { msg = r; tnDraw(id); });
      }).catch(function () { bad++; });
    }, Promise.resolve()).then(function () { tnDraw(id); if (x && x.then && at && bad < l.length) x.then(at); toast(bad ? 'فيه صور ما اتحفظتش: ' + bad + '. صوّرها تاني.' : msg, bad ? 7000 : 3500); });
  };
  i.click();
}
function tniShow(id, pid) {
  var m = tniAll(id), p = m[pid]; if (!p) return; var w = tnCur(id).d && tnCur(id).d.can.write; delete TNI_L.bad[pid];
  vModal('الصورة', '<div class="tnpic">' + tniImg(p) + '</div><div class="muted" data-pherr="' + pid + '">' + (TNO.src[pid] ? '' : 'بفتح الصورة…') + '</div><div class="muted"><span class="nt">' + esc(tnWho(tnCur(id), p.by)) + '</span> · ' + vDate(p.data.at || p.at) + tniState(p) + '</div>' + tnlInfo(id, p, w), w ? '<button class="btn danger ghost" onclick="vClose();tniDel(\'' + id + '\',\'' + pid + '\')">' + ic('trash') + '<span>امسح الصورة</span></button>' : '');
  var e = document.querySelector('#vm img[data-ph]'); e.onload = function () { var x = document.querySelector('#vm [data-pherr]'); if (x) x.textContent = ''; }; tniLoad(id);
}
/** صور تفاصيل: زرار لكل صورة، والمتحمّلة بتبان. */
function tniPics(id, m, parent, w, role) {
  var l = tniKids(m, 'photo', parent, role && function (p) { return p.data.role === role; });
  return '<div class="thumbs tnth">' + l.map(function (p, n) { return '<button class="tnph' + (p.wait || !p.file ? ' wait' : '') + '" onclick="tniShow(\'' + id + '\',\'' + p.id + '\')" aria-label="صورة ' + (n + 1) + '">' + (TNO.src[p.id] ? '<img class="nt" alt="" src="' + TNO.src[p.id] + '">' : ic('image') + '<b class="vn">' + (n + 1) + '</b>') + (p.wait ? '<small>على الموبايل</small>' : !p.file ? '<small>ما اترفعتش</small>' : '') + '</button>'; }).join('') + (w ? vBtn('صوّر', 'tniShoot(\'' + id + '\',\'' + parent + '\',\'' + (role || 'detail') + '\')', 'camera', l.length ? 'ghost' : 'secondary') : '') + '</div>';
}

// ================= الصفحات =================
function tniTab(id, c, t, w) {
  var sub = V.p.split('/')[3] || '', m = tniAll(id), dr = tniDraft(), h = tnoBar(id); setTimeout(function () { tniLoad(id); }, 0); if (tnlOn(c)) tndGet();
  if (dr && dr.id === id && !tnOpenF(TN.f)) h += '<div class="alert warn row"><span class="grow">فيه كلام كتبته وما اتحفظش.</span>' + vBtn('كمّله', 'tniResume()', 'edit', 'pri') + vBtn('سيبه', 'tniUndraft();tnDraw()', 'x', 'ghost') + '</div>';
  if (sub !== 'list' && w) h += '<div class="muted" style="margin-bottom:10px">الصورة بتتحفظ بعد ما ترجع من الكاميرا للتطبيق.</div>';
  if (sub === 'list') return tniBack(id, '') + h + tniList(tniKids(m, 'place').concat(tniKids(m, 'damage')));
  if (sub) { var p = m[sub]; return p && p.kind === 'place' ? h + tniPlace(id, c, m, p, w) : tniBack(id, '') + h + vEmpty('المكان ده اتمسح أو مش موجود.'); }
  var a = '\'' + id + '\'', site = tniKids(m, 'site'), qs = tniKids(m, 'question'), st = tnAll(c, 'step'), dm = tniKids(m, 'damage');
  if (w) h += '<div class="alert row"><span class="grow">' + (tnkCoded(c).length ? '<span>أماكن متكوّدة من اللوحات:</span> <b class="vn">' + tnkCoded(c).length + '</b>' : 'لو اللوحات اتكوّدت، ارفع ملف التكويد والأماكن هتتعمل لوحدها بأكوادها.') + '</span>' + vBtn(tnkCoded(c).length ? 'رفع نسخة تكويد جديدة' : 'رفع التكويد', 'tnkOpen(\'' + id + '\')', 'upload', tnkCoded(c).length ? 'ghost' : 'secondary') + '</div>' + (tnkCoded(c).length ? tnkFixBar(id) : '');
  h += '<div class="vtwo"><div>' + vSec('١. الموقع', site.length ? site.map(function (s) {
    var d = s.data, g = typeof d.lat === 'number' && typeof d.lng === 'number'; return '<div class="vpr tnd"><span class="grow">' + (d.address ? '<b class="nt">' + esc(d.address) + '</b>' : '') + tniGeo(d) + (d.note ? '<small class="nt">' + esc(d.note) + '</small>' : '') + tniState(s) + tniPics(id, m, s.id, w, 'general') + '</span><span class="vacts">' + (g ? '<a class="btn small ghost" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + d.lat + ',' + d.lng + '">' + ic('pin') + '<span>الخريطة</span></a>' : '') + (w ? tnIcon('edit', 'تعديل', 'tniSite(' + a + ',\'' + s.id + '\')') : '') + '</span></div>';
  }).join('') : vEmpty('لسه ما اتسجلش مكان الموقع.'), w && !site.length ? vBtn('سجّل الموقع', 'tniSite(' + a + ')', 'pin', 'pri') : '') +
    tniPlaces(id, m, 'facade', '٢. الواجهات', 'ابدأ بواجهة: صورة عامة، وبعدها علّم التلف عليها.', w) + tniPlaces(id, m, 'space', '٣. الفراغات الداخلية', 'سجّل كل فراغ بدوره، وجواه الحوائط والسقف والأرضية.', w) + '</div><div>' +
    vSec('٤. الأسئلة الناقصة', qs.length ? qs.map(function (q) { return tniQ(id, m, q, w); }).join('') : vEmpty('مفيش أسئلة متسجلة.'), w ? vBtn('سؤال جديد', 'tniQForm(' + a + ')', 'plus') : '') +
    tniLeave(id, c, m) + vSec('قايمة التلفيات', '<div class="muted" style="margin-bottom:8px">كتابة بس من غير صور، زي اللي مدير المشروع هيشوفها بعد الترسية.</div>' + vBtn('افتح القايمة', 'vgo(\'tender/' + id + '/ins/list\')', 'file', 'secondary'), '<em class="vcnt">' + dm.length + '</em>') + '</div></div>';
  return h;
}
function tniBack(id, to) { return '<div style="margin-bottom:10px">' + vBtn('رجوع للمعاينة', 'vgo(\'tender/' + id + '/ins' + (to ? '/' + to : '') + '\',1)', 'right', 'ghost') + '</div>'; }
function tniRow(id, m, p) {
  var g = tniKids(m, 'photo', p.id, function (x) { return x.data.role === 'general'; }).length, sf = tniKids(m, 'place', p.id), d = tniKids(m, 'damage', p.id).length + sf.reduce(function (n, x) { return n + tniKids(m, 'damage', x.id).length; }, 0);
  return '<button class="vnav" onclick="vgo(\'tender/' + id + '/ins/' + p.id + '\')"><span class="dept-ic">' + ic(p.data.type === 'surface' ? 'layers' : p.data.type === 'space' ? 'door' : 'heritage') + '</span><span class="grow"><b>' + tniCode(p) + ' <span>' + tniKind(p) + '</span>' + (p.data.name ? ' · <span class="nt">' + esc(p.data.name) + '</span>' : '') + tniState(p) + '</b><small>' + (g ? '<span>صور عامة:</span> <b class="vn">' + g + '</b>' : '<span>من غير صورة عامة</span>') + (p.data.zof && m[p.data.zof] ? ' · <span>جزء من</span> ' + tniCode(m[p.data.zof]) : '') + tniTodo(id, m, p) + ' · <span>تلفيات:</span> <b class="vn">' + d + '</b>' + (p.data.type === 'space' ? ' · <span>أسطح:</span> <b class="vn">' + sf.length + '</b>' : '') + '</small></span>' + ic('left') + '</button>';
}
function tniTodo(id, m, p) { var c = tnCur(id), x = tnlOn(c) && tnlIdx(m), n = tnkNeed(c, m, p).filter(function (s) { return x ? tnlOpenYet(x, m[s.id] || s) : !s.data.done; }).length; return n ? ' · <span class="vb wait"><span>مطلوب:</span> <b>' + n + '</b></span>' : ''; }
function tniPlaces(id, m, type, title, empty, w) {
  var l = tniKids(m, 'place', null, tniIs(type));
  return vSec(title, l.length ? '<div class="vnavs">' + l.map(function (p) { return tniRow(id, m, p); }).join('') + '</div>' : vEmpty(w ? empty : 'لسه مفيش حاجة متسجلة.'), w ? vBtn(type === 'facade' ? 'واجهة جديدة' : 'فراغ جديد', 'tniForm(\'' + id + '\',\'' + type + '\')', 'plus', 'pri') : '');
}
function tniPlace(id, c, m, p, w) {
  var a = '\'' + id + '\',\'' + p.id + '\'', d = p.data, up = p.parent && m[p.parent], gen = tniKids(m, 'photo', p.id, function (x) { return x.data.role === 'general'; }), dm = tniKids(m, 'damage', p.id), has = d.type !== 'space';
  var h = tniBack(id, p.parent) + vSec('<span>' + tniKind(p) + '</span>' + (d.name ? ' · <span class="nt">' + esc(d.name) + '</span>' : ''), '<div>' + tniCode(p) + tniState(p) + (up ? ' <span class="muted"><span>جوه</span> ' + tniCode(up) + ' <span class="nt">' + esc(up.data.name || '') + '</span></span>' : '') + '</div>' + (d.note ? '<div class="nt tnt" style="margin-top:8px">' + esc(d.note) + '</div>' : ''),
    w ? '<span class="vacts">' + tnIcon('edit', 'تعديل', 'tniForm(\'' + id + '\',\'' + d.type + '\',\'' + (p.parent || '') + '\',\'' + p.id + '\')') + (p.code && !p.wait && !d.ref ? tnIcon('refresh', 'تصحيح الكود', 'tniMove(' + a + ')', p.id) : '') + tnIcon('trash', 'مسح', 'tniDel(' + a + ')', p.id) + '</span>' : '');
  h += tnkNeeds(id, c, m, p, w);
  h += vSec('الصورة العامة', gen.length ? gen.map(function (g) {
    var on = dm.filter(function (x) { return x.data.gen === g.id; });
    return '<div class="tngen"><div class="tnpic">' + tniImg(g) + on.map(function (x) { return '<i class="tnmk" style="left:' + x.data.x * 100 + '%;top:' + x.data.y * 100 + '%">' + (dm.indexOf(x) + 1) + '</i>'; }).join('') + '</div><div class="muted" data-pherr="' + g.id + '"></div><div class="vacts">' + tniState(g) + (!g.file && !g.wait ? '<span class="vb bad">الصورة ما اترفعتش من الموبايل اللي صوّرها</span>' : '') + (w && has ? vBtn('علّم تلف على الصورة', 'tniDmg(\'' + id + '\',\'' + p.id + '\',\'\',\'' + g.id + '\')', 'plus', 'pri') : '') + vBtn('كبّرها', 'tniShow(\'' + id + '\',\'' + g.id + '\')', 'image', 'ghost') + '</div></div>';
  }).join('') : vEmpty(w ? has ? 'صوّر المكان كله الأول، وبعدها علّم التلف على الصورة.' : 'صوّر الفراغ كله.' : 'لسه مفيش صورة عامة.'), w ? vBtn(gen.length ? 'صورة عامة تانية' : 'صوّر', 'tniShoot(' + a + ',\'general\')', 'camera', gen.length ? 'secondary' : 'pri') : '');
  if (has) h += vSec('التلفيات', dm.length ? dm.map(function (x, i) {
    var e = x.data, b = '\'' + id + '\',\'' + x.id + '\''; return '<div class="vpr tnd"><b class="tnmk in">' + (i + 1) + '</b><span class="grow"><b><span>' + esc(e.dtype) + '</span>' + (e.sev ? ' · <span>' + esc(e.sev) + '</span>' : '') + '</b> ' + tniCode(x) + tniState(x) + '<small>' + tniBoq(c, e) + '</small>' + (e.note ? '<small class="nt">' + esc(e.note) + '</small>' : '') + tniPics(id, m, x.id, w) + '</span>' + (w ? '<span class="vacts">' + tnIcon('edit', 'تعديل', 'tniDmg(\'' + id + '\',\'' + p.id + '\',\'' + x.id + '\')') + tnIcon('trash', 'مسح', 'tniDel(' + b + ')', x.id) + '</span>' : '') + '</div>';
  }).join('') : vEmpty(w && gen.length ? 'دوس «علّم تلف على الصورة»، وحدد مكانه.' : 'لسه مفيش تلفيات.'), '<em class="vcnt">' + dm.length + '</em>');
  else {
    var sf = tniKids(m, 'place', p.id); h += vSec('الحوائط والسقف والأرضية', sf.length ? '<div class="vnavs">' + sf.map(function (x) { return tniRow(id, m, x); }).join('') + '</div>' : vEmpty(w ? 'التلف بيتسجل على حائط أو سقف أو أرضية. ضيف السطح الأول.' : 'لسه مفيش حاجة متسجلة.'), w ? vBtn('سطح جديد', 'tniForm(\'' + id + '\',\'surface\',\'' + p.id + '\')', 'plus', 'pri') : '');
  }
  var qs = tniKids(m, 'question', p.id); return h + vSec('أسئلة على المكان ده', qs.length ? qs.map(function (q) { return tniQ(id, m, q, w); }).join('') : vEmpty('مفيش أسئلة متسجلة.'), w ? vBtn('سؤال جديد', 'tniQForm(\'' + id + '\',\'' + p.id + '\')', 'plus') : '');
}
function tniQ(id, m, q, w) {
  var d = q.data, p = q.parent && m[q.parent], b = '\'' + id + '\',\'' + (q.parent || '') + '\',\'' + q.id + '\'';
  return '<div class="vpr tnd"><span class="grow"><b class="nt">' + esc(d.text) + '</b> <span class="vb ' + (d.closed ? 'ok' : 'wait') + '">' + (d.closed ? 'اتقفل' : 'مفتوح') + '</span>' + tniState(q) + (p && p.kind === 'place' ? '<small>' + tniCode(p) + '</small>' : '') + (d.answer ? '<small><span>الإجابة:</span> <span class="nt">' + esc(d.answer) + '</span></small>' : '') + tniPics(id, m, q.id, w) + '</span>' + (w ? '<span class="vacts">' + tnIcon('edit', 'تعديل', 'tniQForm(' + b + ')') + tnIcon('trash', 'مسح', 'tniDel(\'' + id + '\',\'' + q.id + '\')', q.id) + '</span>' : '') + '</div>';
}
/** الدقة أضعف من 100 متر: بيتحفظ، بس بنقول إنه تقريبي. */
function tniFar(d) { return typeof d.lat === 'number' && d.acc > 100; }
var TNI_FAR = ' <span class="vb wait">الموقع تقريبي</span>';
function tniGeo(d) { return typeof d.lat === 'number' && typeof d.lng === 'number' ? '<small><span class="nt" dir="ltr">' + d.lat.toFixed(6) + ', ' + d.lng.toFixed(6) + '</span>' + (d.acc ? ' · <span>الدقة</span> <b class="vn">' + Math.round(d.acc) + '</b> <span>متر</span>' + (tniFar(d) ? TNI_FAR : '') : '') + '</small>' : '<span class="vb wait">من غير إحداثيات</span>'; }
/** في «محتاج قرار»: نفس الكلام اللي في المعاينة. full = المكان والدقة كمان. */
TNX.geo = function (kind, d, full) { return kind !== 'site' ? '' : full ? tniGeo(d) : tniFar(d) ? '<div>' + TNI_FAR + '</div>' : ''; };
/** الناقص: [كلام، عدد، مسار، 1 لو بيتعد كمان في موانع الترسية]. */
function tniMiss(id, c, m) {
  var site = tniKids(m, 'site'), qs = tniKids(m, 'question'), st = tnAll(c, 'step').filter(function (s) { return !tnlOn(c) || !tnlHead(m, s); });
  var P = 'tender/' + id + '/', ph = function (i, r) { return tniKids(m, 'photo', i.id, r && function (x) { return x.data.role === r; }).length; }, no = [], add = function (t, l, x) { if (l.length) no.push([t, l.length, l[0], x]); }, all = tniKids(m, 'place'), go = function (p) { return P + 'ins/' + p.id; };
  var mine = tnoMine(id), dr = tniDraft(), cf = c.d ? c.d.conflicts.length : 0, geo = site.filter(function (s) { return typeof s.data.lat === 'number'; });
  if (mine.length) no.push(['حاجات لسه على الموبايل وما وصلتش السيرفر', mine.length, P + 'ins', 1]);
  if (dr && dr.id === id) no.push(['كلام كتبته وما اتحفظش', 0, P + 'ins']);
  if (cf) no.push(['سجلات عليها نسختين، ومحتاجة تختاروا', cf, P + 'fix', 1]);
  if (geo.length && geo.every(function (s) { return tniFar(s.data); })) no.push(['الموقع تقريبي. حدده تاني لو تقدر. الدقة بالمتر:', Math.round(Math.min.apply(null, geo.map(function (s) { return s.data.acc; }))), P + 'ins']);
  if (!geo.length) no.push(['إحداثيات الموقع لسه ما اتسجلتش', 0, P + 'ins']);
  if (!all.some(tniIs('facade'))) no.push(['مفيش ولا واجهة متسجلة', 0, P + 'ins']);
  if (!all.some(tniIs('space'))) no.push(['مفيش ولا فراغ داخلي متسجل', 0, P + 'ins']);
  add('أماكن من غير صورة عامة', all.filter(function (p) { return !ph(p, 'general'); }).map(go));
  add('فراغات من غير حوائط ولا سقف ولا أرضية', all.filter(function (p) { return p.data.type === 'space' && !tniKids(m, 'place', p.id).length; }).map(go));
  add('تلفيات من غير صورة قريبة', tniKids(m, 'damage').filter(function (d) { return !ph(d); }).map(function (d) { return P + 'ins/' + d.parent; }));
  add('صور ما وصلتش السيرفر', tniKids(m, 'photo').filter(function (p) { return !p.file; }).map(function () { return P + 'ins'; }), 1);
  add('أسئلة لسه مفتوحة', qs.filter(function (q) { return !q.data.closed; }).map(function (q) { return P + 'ins' + (q.parent && m[q.parent] && m[q.parent].kind === 'place' ? '/' + q.parent : ''); }));
  if (tnlOn(c)) add('أماكن متسجلة مرتين بنفس الاسم', tnlTwins(m).map(go));
  if (tnlOn(c)) add('أماكن ناقصة صور في السيناريو', tnlCount(tnlIdx(m)).l.map(function () { return P + 'steps'; }));
  add('خطوات سيناريو لسه ما خلصتش', st.filter(function (s) { return !s.data.done; }).map(function () { return P + 'steps'; }));
  return no;
}
/** قبل ما تمشي: الناقص من المعاينة، من السجلات نفسها. */
function tniLeave(id, c, m) {
  var no = tniMiss(id, c, m), on = tnlOn(c);
  return vSec('قبل ما تمشي', (on ? tnlLeftBar(id, c) : '') + (no.length ? '<div class="vdocs">' + no.map(function (x) { return '<div>' + ic('warn') + '<span class="grow"><b>' + x[0] + '</b>' + (x[1] ? ' <b class="vn">' + x[1] + '</b>' : '') + '</span>' + (x[2] === V.p ? '' : vBtn('فتح', 'vgo(\'' + x[2] + '\')', '', 'ghost')) + '</div>'; }).join('') + '</div>' : '<div class="vdocs"><div class="ok">' + ic('check') + '<span class="grow"><b>مفيش حاجة ناقصة من اللي بنراجعه هنا.</b></span></div></div>'), on && c.d.can.write ? vBtn('خلصنا الموقع', 'tnlLeftAsk(\'' + id + '\')', 'pin', 'pri') : '');
}

// ================= قايمة التلفيات (كتابة بس) =================
/** items = أماكن وتلفيات. ما بتقراش أي صورة ولا بند ولا رقم ملف، فنفس العرض لمدير المشروع. */
function tniList(items) {
  var by = {}; items.forEach(function (i) { by[i.id] = i; }); var pl = items.filter(function (i) { return i.kind === 'place'; }), dm = items.filter(function (i) { return i.kind === 'damage'; });
  if (!dm.length) return vSec('قايمة التلفيات', vEmpty('لسه مفيش تلفيات.'));
  return pl.map(function (p) {
    var l = dm.filter(function (d) { return d.parent === p.id; }); if (!l.length) return ''; var u = p.parent && by[p.parent];
    return vSec(tniCode(p) + ' <span>' + tniKind(p) + '</span>' + (p.data.name ? ' · <span class="nt">' + esc(p.data.name) + '</span>' : '') + (u && u.data.name ? ' <small class="muted nt">' + esc(u.data.name) + '</small>' : ''), (p.data.note ? '<div class="muted nt tnt">' + esc(p.data.note) + '</div>' : '') + l.map(function (d) { return '<div class="vpr tnd"><span class="grow"><b><span>' + esc(d.data.dtype) + '</span>' + (d.data.sev ? ' · <span>' + esc(d.data.sev) + '</span>' : '') + '</b> ' + tniCode(d) + (d.data.note ? '<small class="nt">' + esc(d.data.note) + '</small>' : '') + '</span></div>'; }).join(''), '<em class="vcnt">' + l.length + '</em>');
  }).join('');
}
/** قايمة تلفيات مشروع اترسى عليه عطاء. السيرفر هو اللي بيحدد مين يشوفها. tenders-award.js بيحط الرابط في صفحة المشروع. */
var TNI_P = {};
function tniProj(pid, then) {
  var x = TNI_P[pid]; if (x && x.run && x.me === vMe()) return; var me = vMe(), o = x && x.me === me ? x : { me: me }; o.at = Date.now(); o.run = true; TNI_P[pid] = o;
  vRpc('tn_project_view', { p_project: pid }).then(function (l) { o.l = Array.isArray(l) ? l : []; o.err = ''; }, function (e) { o.err = e.message; }).then(function () { o.run = false; if (TNI_P[pid] === o && vMe() === me) then(); });
}
V.P.tnproj = function (pid) {
  var p = vProj(pid), x = TNI_P[pid]; V.title = 'معاينة العطاء'; V.crumb = [['المشروعات', 'projects']].concat(p && vR.seesP(pid) ? [['<span class="nt">' + esc(p.short || p.name) + '</span>', 'p/' + pid]] : [], [['معاينة العطاء']]);
  if (!x || x.me !== vMe() || !x.run && Date.now() - x.at > 60000) { tniProj(pid, vLater); x = TNI_P[pid]; }
  if (!x.l) return x.err ? tnFailed(x.err, 'TNI_P={};vRR()') : '<div class="card"><div class="empty">بحمّل المعاينة…</div></div>';
  return (x.err ? '<div class="alert warn">البيانات دي من آخر تحميل، والتحديث وقف: ' + esc(x.err) + '</div>' : '') + (x.l.length ? x.l.map(function (t) { return '<div class="vch big"><h3><span class="nt">' + esc(t.no + ' · ' + t.name) + '</span></h3></div>' + (t.photos ? '<div class="muted" style="margin-bottom:8px">الصور في فولدر «معاينة العطاء» جوه فولدر المشروع على الدرايف، للي ليه دخول عليه.</div>' : '<div class="alert warn">الصور مش متاحة لحسابك.</div>') + tniList(t.items); }).join('') : vEmpty('مفيش معاينة عطاء على المشروع ده.'));
};

// ================= الفورمات =================
function tniDK() { return 'tn_draft_' + vMe(); } // لكل حساب مسودته
/** الكلام اللي بيتكتب بيتحفظ مع كل حرف: لو الموبايل قفل التطبيق في النص، بيرجع. باسم الحساب، ومن غير صور. */
function tniDraft() { var d = null; try { d = JSON.parse(localStorage.getItem(tniDK()) || 'null'); } catch (e) { } return d && d.me === vMe() ? d : null; }
/** rid: بيمسح مسودة السجل ده بس. ممكن تكون نافذة تانية بتكتب في غيره. */
function tniUndraft(rid) { var d = tniDraft(); if (rid && d && d.st.rid !== rid) return; try { localStorage.removeItem(tniDK()); } catch (e) { } }
function tniResume() { var d = tniDraft(); if (d) { TNX.open[d.k].apply(null, d.a.concat([d])); V.fm.dirty = true; } }
/** أي فورم معاينة: بيحفظ على الموبايل، والمسودة بتتمسح بعد الحفظ أو لو المستخدم قفل من غير حفظ. */
function tniOpen(title, fields, v, k, id, a, st, save) {
  tnForm(title, fields, v, function (o) { return Promise.resolve(save(o)).then(function (m) { tniUndraft(st.rid); return m; }); }, '', { k: k, id: id, a: a, st: st });
  var F = TN.f, keep = function () { if (tnOpenF(F)) try { localStorage.setItem(tniDK(), JSON.stringify({ me: vMe(), id: id, k: k, a: a, st: st, v: tnVals(F) })); } catch (e) { } }, f = document.querySelector('#vm .tnf');
  f.addEventListener('input', keep, true); f.addEventListener('change', keep, true); F.keepNow = keep; return F;
}
function tniOld(id, rid) { return rid ? tniAll(id)[rid] : null; }
/** النسخة اللي المستخدم شايفها: لو ليه تعديل لسه على الموبايل، الأساس بتاعه هو. */
function tniSt(old, back) { return back ? back.st : { rid: old ? old.id : tnId(), base: old ? old.wait ? old.wait.base : old.ver : 0, op: old && old.wait ? old.wait.op : '' }; }

function tniSite(id, rid, back) {
  var old = tniOld(id, rid), d = old ? old.data : {}, v = back ? back.v : { pos: typeof d.lat === 'number' ? [d.lat, d.lng, d.acc || 0].join() : '', address: d.address, note: d.note }, st = tniSt(old, back);
  tniOpen('الموقع', [{ k: 'pos', l: 'الإحداثيات', t: 'raw', full: 1, html: '<div class="vacts"><button type="button" class="btn small secondary" id="tn_gps" onclick="tniGps(this)">' + ic('pin') + '<span>هات مكاني دلوقتي</span></button><span class="nt" dir="ltr" id="tn_posv"></span></div><div class="alert warn hide" id="tn_far">الموقع تقريبي. اطلع مكان مكشوف وحدد تاني لو تقدر.</div>' }, { k: 'address', l: 'العنوان', full: 1, max: 300 }, { k: 'note', l: 'ملاحظة', t: 'area', max: 1000 }], v, 'site', id, [id, rid || ''], st, function (o) {
    if (!o.pos && !o.address) throw new Error('سجّل الإحداثيات أو العنوان.'); var p = o.pos ? o.pos.split(',').map(Number) : null, x = { address: o.address, note: o.note }; if (p) { x.lat = p[0]; x.lng = p[1]; if (p[2]) x.acc = p[2]; }
    return tnoSave(id, 'site', st, null, x);
  }); tniPosSay();
}
TNX.open.site = tniSite;
function tniPosSay() { var p = $('tn_pos').value.split(','); $('tn_posv').textContent = p[1] ? (+p[0]).toFixed(6) + ', ' + (+p[1]).toFixed(6) + (+p[2] ? ' ±' + Math.round(p[2]) + 'm' : '') : ''; $('tn_far').classList.toggle('hide', !(+p[2] > 100)); }
function tniGps(b) {
  var F = TN.f; b.disabled = true; b.querySelector('span').textContent = 'بحدد المكان…';
  attGetPos().then(function (p) { if (!tnOpenF(F)) return; $('tn_pos').value = [p.lat, p.lng, p.acc].join(); V.fm.dirty = true; tniPosSay(); F.keepNow(); }, function (e) { if (tnOpenF(F)) tnErr(e.message); }).then(function () { if (tnOpenF(F)) { b.disabled = false; b.querySelector('span').textContent = 'هات مكاني دلوقتي'; } });
}
/** link: القاعدة phase35، فالعمود والعنصر التاني (أسطح) والسلم (فراغ بدور ST) بيتقبلوا. */
function tniOpts(type, v, link) {
  var o = type === 'facade' ? Object.keys(TNI_DIR).map(function (k) { return [k, TNI_DIR[k]]; }) : type === 'surface' ? Object.keys(TNI_S).concat(link ? ['P', 'X'] : []).map(function (k) { return [k, tniSurf(k)]; }) : ['B2', 'B1', '0', 'M1', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'RF'].concat(link ? ['ST'] : []).map(function (k) { return [k, tniLv(k)]; });
  if (v && !o.some(function (x) { return x[0] === String(v); })) o.push([v, type === 'surface' ? tniSurf(v) : tniLv(v)]); return [['', '— اختار —']].concat(o);
}
var TNI_K = { facade: ['dir', 'الاتجاه', 'واجهة'], space: ['lv', 'الدور', 'فراغ'], surface: ['s', 'السطح', 'سطح'] };
/** مكان جديد أو تعديل اسمه وملاحظته. تغيير الاتجاه أو الدور من «تصحيح الكود»، علشان السيرفر يعدّل كل الأكواد اللي جواه. */
function tniForm(id, type, parent, rid, back) {
  var old = tniOld(id, rid), k = TNI_K[type], st = tniSt(old, back), v = back ? back.v : old ? old.data : {}, fresh = !old || !old.ver && !(old.wait && old.wait.tried);
  tniOpen(old ? 'تعديل المكان' : k[2] === 'واجهة' ? 'واجهة جديدة' : k[2] === 'فراغ' ? 'فراغ جديد' : 'سطح جديد', (fresh ? [{ k: k[0], l: k[1], t: 'sel', req: 1, opt: tniOpts(type, v[k[0]], tnlOn(tnCur(id))) }] : []).concat([{ k: 'name', l: 'الاسم', max: 120, hint: type === 'space' ? 'زي: صالة الاستقبال.' : '' }, { k: 'note', l: 'ملاحظة', t: 'area', max: 1000, hint: TNI_WARN }]), v, 'place', id, [id, type, parent || '', rid || ''], st, function (o) {
    var d = Object.assign({}, old ? old.data : { type: type }, { name: o.name, note: o.note }); if (fresh) d[k[0]] = o[k[0]]; if (d.s === 'X' && !d.name) throw new Error('اكتب اسم العنصر الأول.');
    return tnoSave(id, 'place', st, parent || null, d).then(function (m) { if (!old && V.p.indexOf('tender/' + id + '/ins') === 0) setTimeout(function () { vgo('tender/' + id + '/ins/' + st.rid); }, 0); return m; });
  });
}
TNX.open.place = tniForm;
function tniMove(id, rid) {
  var i = tnCur(id).items[rid], k = TNI_K[i.data.type], v = {}; v[k[0]] = i.data[k[0]];
  if (tnoMine(id).some(function (r) { return r.id === rid || r.parent === rid; })) return toast('استنى لما شغل المكان ده يترفع الأول.', 5000);
  tnForm('تصحيح الكود', [{ k: k[0], l: k[1], t: 'sel', req: 1, full: 1, opt: tniOpts(i.data.type, i.data[k[0]], tnlOn(tnCur(id))) }], v, function (o) {
    if (String(o[k[0]]) === String(i.data[k[0]])) return 'مفيش تغيير.'; var d = {}; d[k[0]] = o[k[0]];
    return tnRpc('tn_recode', { p_item: rid, p_parent: i.parent, p_data: d, p_ver: i.ver }).then(function (r) { if (!r || r.id !== rid) throw tnE(TN_ODD, 'lost'); }).catch(function (e) { if (!e.lost) throw e; return tnPull(id).then(function () { var n = tnCur(id).items[rid]; if (n.data[k[0]] !== o[k[0]] || n.upd !== vMe()) throw e; }); })
      .then(function () { tnDrive('fix', id).catch(tnQuiet); return tnPull(id).catch(tnQuiet); }).then(function () { return '✔ الكود اتصحّح'; });
  }, 'كود المكان وكل اللي جواه وأسماء الصور هيتغيّروا معاه.');
}
/** تلف: العلامة على صورة عامة لنفس المكان، والبند، والدرجة. */
function tniDmg(id, parent, rid, gen, back) {
  var m = tniAll(id), c = tnCur(id), old = tniOld(id, rid), d = old ? old.data : {}, g = m[gen || d.gen], st = tniSt(old, back), l = tnBoqs(c), p = tnPaths(l), opt = [['', '— اختار —'], ['-', 'مالوش بند']];
  if (!g) return toast('صوّر صورة عامة للمكان الأول.', 5000);
  l.forEach(function (b, i) { if (!b.data.section) opt.push([b.id, (b.data.no || '') + ' — ' + boqShort(b.data.title) + (p[i].name ? ' (' + boqShort(p[i].name) + ')' : ''), 1]); });
  if (c.kept && d.boq && !c.items[d.boq]) opt.push([d.boq, 'البند المتسجل (اسمه بيظهر مع النت)']);
  var ty = tnlOn(c) ? tndNames(tnlPlEl(m[parent])) : TNI_DMG.slice(); if (d.dtype && ty.indexOf(d.dtype) < 0) ty.push(d.dtype);
  tniOpen(old ? 'تعديل التلف' : 'تلف جديد', [{ k: 'xy', l: 'دوس على مكان التلف في الصورة', t: 'raw', full: 1, req: 1, html: '<div class="tnpic pick" onclick="tniMark(event,this)">' + tniImg(g) + '<i class="tnmk hide" id="tn_mk"></i></div><div class="muted" data-pherr="' + g.id + '"></div>' },
    { k: 'dtype', l: 'نوع التلف', t: 'sel', req: 1, opt: [['', '— اختار —']].concat(ty.map(function (x) { return [x, x]; })) }, { k: 'sev', l: 'الدرجة', t: 'sel', opt: [['', '— اختار —']].concat(TNI_SEV.map(function (x) { return [x, x]; })) }, { k: 'boq', l: 'بند المقايسة', t: 'sel', req: 1, full: 1, opt: opt }, { k: 'note', l: 'ملاحظة', t: 'area', max: 1000, hint: TNI_WARN }],
    back ? back.v : old ? { xy: d.gen === g.id ? d.x + ',' + d.y : '', dtype: d.dtype, sev: d.sev, boq: d.noboq ? '-' : d.boq, note: d.note } : {}, 'dmg', id, [id, parent, rid || '', g.id], st, function (o) {
      var q = o.xy.split(',').map(Number), x = { gen: g.id, x: q[0], y: q[1], dtype: o.dtype, sev: o.sev, note: o.note }; if (o.boq === '-') x.noboq = true; else x.boq = o.boq;
      return tnoSave(id, 'damage', st, parent, x);
    });
  tniMarkSay(); tniLoad(id);
}
TNX.open.dmg = tniDmg;
function tniMark(e, box) {
  var i = box.querySelector('img'); if (!i.getAttribute('src') || TN.f && TN.f.on) return; var r = i.getBoundingClientRect(), n = function (v) { return Math.round(Math.max(0, Math.min(1, v)) * 1e4) / 1e4; };
  $('tn_xy').value = n((e.clientX - r.left) / r.width) + ',' + n((e.clientY - r.top) / r.height); V.fm.dirty = true; tniMarkSay(); TN.f.keepNow();
}
function tniMarkSay() { var v = $('tn_xy').value.split(','), k = $('tn_mk'); k.classList.toggle('hide', v.length < 2); if (v.length > 1) { k.style.left = v[0] * 100 + '%'; k.style.top = v[1] * 100 + '%'; } }
function tniQForm(id, parent, rid, back) {
  var old = tniOld(id, rid), d = old ? old.data : {}, st = tniSt(old, back);
  tniOpen(old ? 'تعديل السؤال' : 'سؤال جديد', [{ k: 'text', l: 'السؤال', t: 'area', req: 1, max: 1000 }, { k: 'answer', l: 'الإجابة', t: 'area', max: 1500 }, { k: 'closed', l: 'الحالة', t: 'sel', opt: [['', 'مفتوح'], ['1', 'اتقفل']] }], back ? back.v : { text: d.text, answer: d.answer, closed: d.closed ? '1' : '' }, 'ques', id, [id, parent || '', rid || ''], st, function (o) {
    return tnoSave(id, 'question', st, parent || null, Object.assign({}, d, { text: o.text, answer: o.answer, closed: !!o.closed }));
  });
}
TNX.open.ques = tniQForm;

// ================= المسح =================
function tniDel(id, rid) {
  var m = tniAll(id), i = m[rid], seen = tnoSeen(), was = tnCur(id) && tnCur(id).items[rid], busy = 'السجل ده بيتبعت دلوقتي. استنى لما يوصل وبعدها امسحه.'; if (!i) return;
  var kids = Object.keys(m).map(function (k) { return m[k]; }).filter(function (x) { return x.parent === rid || x.data.gen === rid; }), hard = kids.filter(function (x) { return x.kind !== 'photo'; }), ids = [rid].concat(kids.map(function (k) { return k.id; }));
  // السجل وصل السيرفر، حتى لو صورته لسه بتترفع أو لسه ما سحبناهوش
  var there = function () { return !!(tnCur(id) && tnCur(id).items[rid]) || tnoMine(id).some(function (r) { return r.id === rid && (r.done || r.fin); }); }, sending = function () { return tnoMine(id).some(function (r) { return ids.indexOf(r.id) >= 0 && r.tried && !r.done && !r.fin && !r.stop; }); };
  if (hard.length) return toast(i.kind === 'photo' ? 'الصورة العامة دي عليها علامات تلف. امسح التلف الأول.' : 'فيه حاجات متسجلة جوه المكان ده. امسحها الأول.', 6000);
  if (sending()) return toast(busy, 5000);
  askBox({ icon: 'trash', title: 'مسح ' + TN_KIND[i.kind] + '؟', text: String(i.code || i.data.text || i.data.name || '').slice(0, 160) + (kids.length ? '\nوصوره هتتمسح معاه: ' + kids.length : '') + (there() ? '' : '\nده لسه على الموبايل بس، ومش هيرجع.'), ok: 'امسح', cancel: 'رجوع', warn: true }).then(function (y) {
    if (!y) return; var out = function () { if (V.p === 'tender/' + id + '/ins/' + rid) vgo('tender/' + id + '/ins' + (i.parent ? '/' + i.parent : ''), 1); };
    if (sending()) return toast(busy, 5000);
    var news = function () { toast(TNO_NEW, 7000); return tnoLoad().then(function () { tnoDraw(id); }); };
    // اتعدّل على السيرفر أو اتضاف جواه حاجة بعد ما السؤال اتفتح؟ (نافذة تانية أو زميل)
    var eq = function (a, b) { return tnSameData(a, b) && tnSameData(Object.assign({}, b, { n: a.n }), a); }; // n بيحطه السيرفر
    var moved = function () { var n = tnCur(id).items[rid], a = tniAll(id); return !!n && !n.del && !(was && eq(was.data, n.data)) && !eq(i.data, n.data) || Object.keys(a).some(function (k) { return (a[k].parent === rid || a[k].data.gen === rid) && ids.indexOf(k) < 0; }); };
    if (!there()) return tnoCut(id, ids, seen).then(function (ok) { if (ok === true) out(); else if (ok) news(); else toast(busy, 5000); });
    return (tnCur(id) && tnCur(id).items[rid] ? Promise.resolve() : tnPull(id)).then(function () { return tnoFresh(ids, seen); }).then(function (n) { if (n || moved()) return news(); return tnDelNow(id, rid); }).then(function () { var n = tnCur(id).items[rid]; if (n && n.del) return tnoCut(id, ids, seen, true).then(out); }).catch(function (e) { toast('ما اتمسحش. ' + e.message, 6000); });
  });
}

/** القاعدة ما بتقبلش صورة على خطوة سيناريو، فالشاشة بتوجّهه من الأول لمكان أو تلف أو سؤال. */
TNX.tabs.forEach(function (x) {
  if (x[0] !== 'steps') return; var draw = x[4];
  x[4] = function (id, c, t, w) { return draw(id, c, t, w) + (w && !tnlOn(c) ? '<div class="alert row"><span class="grow">عايز تصوّر حاجة في الخطوة؟ الصورة بتتسجل على مكان أو تلف أو سؤال من «المعاينة».</span>' + vBtn('افتح المعاينة', 'vgo(\'tender/' + id + '/ins\')', 'camera', 'secondary') + '</div>' : ''); };
});
TNX.tabs.push(['ins', 'المعاينة', 'camera', function (c) { return tnAll(c, 'damage').length; }, tniTab]);
TNX.chk.push([function (c) { return tnAll(c, 'site').length > 0 && tnAll(c, 'place').length > 0; }, 'المعاينة متسجلة', 'المعاينة لسه ما بدأتش', 'ins']);
