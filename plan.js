/**
 * «المسقط المتكوّد»: زرار في التوثيق (قبل وأثناء) يفتح المسقط وعليه أكواد الفراغات،
 * علشان اللي مش عارف كود الفراغ اللي هو فيه يعرفه ويختاره على طول.
 * بيعرض: المسقط المرسوم (poly) لو موجود، وإلا صورة المسقط المرفوعة للدور، وتحتهم قايمة الأكواد بالأسماء.
 */
var PV = { level: null, z: 1, q: '', view: '', pinch: 0 };

function planBtn() {
  return '<button class="btn secondary block" style="margin:8px 0" onclick="openPlan()">🗺 مش عارف كود الفراغ؟ افتح المسقط المتكوّد</button>';
}
function pvForm() { return S.mode === 'during' && W; }
function openPlan() {
  var lv = pvForm() ? W.level : S.level, ls = S.project.levels;
  PV.level = ls.some(function (l) { return l.code === lv; }) ? lv : ls[0] && ls[0].code;
  PV.z = 1; PV.q = ''; PV.view = '';
  $('planBox').classList.remove('hide');
  document.body.style.overflow = 'hidden';
  planDraw();
}
function closePlan() { $('planBox').classList.add('hide'); $('planBox').innerHTML = ''; document.body.style.overflow = ''; }
function planLevel() { return S.project.levels.filter(function (l) { return l.code === PV.level; })[0]; }
function planIsPdf(pl) { return /pdf/i.test(pl.mimeType || '') || /\.pdf$/i.test(pl.name || ''); }
/** DWG و DXF ما بيتفتحوش على الموبايل. */
function planShows(pl) { return planIsPdf(pl) || /^image\//.test(pl.mimeType || '') || /\.(jpe?g|png|webp|gif)$/i.test(pl.name || ''); }

function planDraw() {
  var lv = planLevel(), sel = pvForm() ? W.space : S.space;
  var svg = lv ? planSvg(lv.code, sel, 'planPick') : '';
  var views = (svg ? [['svg', 'المسقط المرسوم']] : []).concat(((lv && lv.plans) || []).filter(planShows).map(function (pl, i) { return [pl.fileId, 'المسقط المرفوع' + (i ? ' ' + (i + 1) : ''), pl]; }));
  if (!views.some(function (v) { return v[0] === PV.view; })) PV.view = views[0] ? views[0][0] : '';
  var cur = views.filter(function (v) { return v[0] === PV.view; })[0];
  var h = '<div class="pv-head"><b class="grow">المسقط المتكوّد</b><button class="login-x" style="position:static" onclick="closePlan()" aria-label="إغلاق">✕</button></div><div class="pv-body">';
  if (S.project.levels.length) h += '<select aria-label="الدور" onchange="PV.level=this.value;PV.z=1;PV.view=\'\';planDraw()">' + S.project.levels.map(function (l) {
    return '<option value="' + l.code + '"' + (l.code === PV.level ? ' selected' : '') + '>' + l.code + (l.name ? ' — ' + esc(l.name) : '') + '</option>';
  }).join('') + '</select>';
  if (views.length > 1) h += '<div class="row" style="margin-top:8px">' + views.map(function (v) {
    return '<button class="btn small ' + (v[0] === PV.view ? '' : 'ghost') + '" onclick="PV.view=\'' + v[0] + '\';PV.z=1;planDraw()">' + v[1] + '</button>';
  }).join('') + '</div>';
  if (!cur) h += '<div class="alert warn" style="margin-top:8px">لسه مفيش مسقط مرفوع للدور ده. اعرف الكود من القايمة اللي تحت، أو كلّم مدير المشروع يرفع المسقط المتكوّد.</div>';
  else if (cur[2] && planIsPdf(cur[2])) h += '<div id="pvPdf" class="alert ok" style="margin-top:8px">بحمّل المسقط…</div>';
  else {
    h += '<div class="pv-scroll" id="pvScroll"><div id="pvZoom">' + (cur[2] ? '<img id="pvImg" alt="بحمّل المسقط…">' : svg) + '</div></div>' +
      '<div class="row" style="margin-top:6px"><button class="btn ghost small" onclick="planZoom(1.5)" aria-label="تكبير">➕ تكبير</button><button class="btn ghost small" onclick="planZoom(1/1.5)" aria-label="تصغير">➖ تصغير</button>' +
      (cur[2] ? '' : '<span class="muted">دوس على الفراغ علشان تختاره</span>') + '</div>';
  }
  h += '<h2 style="margin-top:14px">أكواد الفراغات</h2><input data-q type="search" placeholder="🔍 ابحث بالكود أو اسم الفراغ" value="' + esc(PV.q) + '" oninput="PV.q=this.value;planList()"><div id="pvList" class="grid" style="margin-top:8px"></div></div>';
  $('planBox').innerHTML = h;
  planList(); planZoom(1);
  if (cur && cur[2]) planLoad(cur[2]);
}
function planLoad(pl) {
  function here() { return PV.view === pl.fileId && !$('planBox').classList.contains('hide'); }
  api('imageUrl', pl.fileId).then(function (u) {
    if (!here()) return;
    if ($('pvImg')) $('pvImg').src = u;
    else if ($('pvPdf')) $('pvPdf').innerHTML = '<a class="btn block" target="_blank" href="' + u + '">📄 افتح المسقط (PDF)</a>';
  }).catch(function (e) {
    if (!here()) return;
    var el = $('pvScroll') || $('pvPdf');
    el.innerHTML = '<div class="alert err">المسقط ما اتفتحش: ' + esc(e.message || e) + '</div>';
  });
}
function planList() {
  var q = PV.q.trim().toLowerCase(), all = spacesOf(PV.level), sel = pvForm() ? W.space : S.space;
  var m = all.filter(function (s) { return !q || (s.code + ' ' + (s.usage || '')).toLowerCase().indexOf(q) >= 0; });
  $('pvList').innerHTML = m.map(function (s) {
    return '<button class="space-btn' + (s.code === sel ? ' on' : '') + '" onclick="planPick(\'' + s.code + '\')"><span class="code">' + s.code + '</span>' + propBadge(s) + '<small style="white-space:normal">' + esc(s.usage || '—') + '</small></button>';
  }).join('') + (q ? '' : levelSpBtn(PV.level, sel === LEVEL_SP, 'planPick')) || '<div class="muted" style="grid-column:1/-1">' + (all.length ? 'مفيش فراغ بالبحث ده.' : 'الدور ده لسه ما اتكوّدش.') + '</div>';
}
function planPick(code) {
  closePlan();
  if (pvForm()) { W.level = PV.level; pickWorkSpace(code); }
  else { S.level = PV.level; S.tab = 'site'; pickSpace(code); }
}
/** التكبير بيفضل مثبّت نص الشاشة في مكانه. */
function planZoom(k) {
  var box = $('pvScroll'), el = $('pvZoom'); if (!el) return;
  var old = PV.z; PV.z = Math.min(8, Math.max(1, old * k));
  var r = PV.z / old, cx = box.scrollLeft + box.clientWidth / 2, cy = box.scrollTop + box.clientHeight / 2;
  el.style.width = PV.z * 100 + '%';
  box.scrollLeft = cx * r - box.clientWidth / 2; box.scrollTop = cy * r - box.clientHeight / 2;
}
(function () {
  function dist(e) { return Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }
  var box = document.getElementById('planBox'); // الدالة $ لسه ما اتعرّفتش وقت تحميل الملف ده
  box.addEventListener('touchstart', function (e) { PV.pinch = e.touches.length === 2 && e.target.closest('#pvScroll') ? dist(e) : 0; }, { passive: true });
  box.addEventListener('touchmove', function (e) {
    if (!PV.pinch || e.touches.length !== 2) return;
    e.preventDefault();
    var d = dist(e); planZoom(d / PV.pinch); PV.pinch = d;
  }, { passive: false });
})();
