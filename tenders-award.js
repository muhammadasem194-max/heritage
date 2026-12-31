/**
 * الدراسات والعطاءات: الترسية والرجوع عنها، ومعاينة العطاء من صفحة المشروع.
 * التبويب للمالك ورئيس الإدارة الهندسية المعتمد بس (can.award من السيرفر). النقل والقفل والتكملة كلها على السيرفر، والشاشة بتقول اللي السيرفر أكده بس.
 * بعد أي رد ضاع أو غلطة بنسحب العطاء ونقول حالته الحقيقية: ما اتغيّرش، أو وقف في النص وليه «كمّل»، أو خلص.
 */
var TNA_MS = 420000, TNA_GO = 'استكمال رجوع وقف في النص'; // السيرفر بيقف لوحده بعد 6 دقايق
/** اختيارات اللي بيرسّي لحد ما يخلص: المشروع، وسأل الفريق، والسؤال اللي السيرفر سأله. */
function tnaS(id) { var s = tnS(); s.aw = s.aw || {}; return s.aw[id] = s.aw[id] || { pid: '', ask: false, stop: null, msg: '', why: '', bad: [] }; }
function tnaName(pid) { var p = vProj(pid) || (V.prj || []).filter(function (x) { return x.id === pid; })[0]; return p ? p.name || p.short : ''; }
/** اسم المشروع للاختيار والتأكيد. لو فيه مشروع تاني بنفس الاسم (من غير الحروف المخفية اللي بتيجي مع النسخ): معاه الكود والعميل والمدير، ولو لسه زي بعض آخر رقم الفولدر. */
function tnaFull(pid) {
  var k = function (s) { return String(s || '').replace(/[\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim().toLowerCase(); }, n = tnaName(pid);
  var info = function (id) { var p = vProj(id) || {}, m = vMgr(id); return [p.code, vR.full(id) || vR.cost(id) ? p.client : '', m && m.n].filter(Boolean).join(' · '); };
  var by = vC('tnanames', function () { var o = {}; (V.prj || []).forEach(function (x) { var q = 'n' + k(x.name); (o[q] = o[q] || []).push(x); }); return o; }), same = (n && by['n' + k(n)] || []).filter(function (x) { return x.id !== pid; }); if (!same.length) return n;
  var i = info(pid), tie = !i || same.some(function (x) { return k(info(x.id)) === k(i); }); return n + ' — ' + (i ? i + (tie ? ' · ' : '') : '') + (tie ? '#' + pid.slice(-6) : '');
}
/** عطاءات تانية مربوطة بنفس المشروع. */
function tnaOther(id, pid) { return !pid ? '' : (tnS().l ? TN.l.list : []).filter(function (x) { return x.project === pid && x.id !== id; }).map(function (x) { return x.no + ' · ' + x.name; }).join('، '); }
function tnaProj(pid) { var n = tnaFull(pid); return n ? '<b class="nt">' + esc(n) + '</b>' : '<b>مشروع مش ظاهر لحسابك</b>'; }
function tnaOpenP(pid) { return tnaName(pid) && vR.seesP(pid) ? vBtn('افتح المشروع', 'vgo(\'p/' + pid + '\')', 'site', 'secondary') : ''; }

/** اللي بيمنع الترسية. القاعدة بتتأكد منه تاني وقت القفل. */
function tnaStop(id, c) {
  var P = 'tender/' + id + '/', no = [], add = function (t, n, l) { if (n) no.push([t, n, l]); }, nofile = function (k) { return tnAll(c, k).filter(function (x) { return !x.file; }).length; };
  add('سجلات عليها نسختين، ومحتاجة تختاروا', c.d.conflicts.length, P + 'fix'); add('شغل محجوز محتاج قرار', c.d.held.length, P + 'fix');
  add('مستندات من غير ملف', nofile('doc'), P + 'docs'); add('صور ما وصلتش السيرفر', nofile('photo'), P + 'ins'); add('حاجات لسه على الموبايل ده وما وصلتش السيرفر', tnoMine(id).length, P + 'ins');
  return no;
}
function tnaRows(l) { return '<div class="vdocs">' + l.map(function (x) { return '<div>' + ic('warn') + '<span class="grow"><b>' + x[0] + '</b>' + (x[1] ? ' <b class="vn">' + x[1] + '</b>' : '') + '</span>' + vBtn('فتح', 'vgo(\'' + x[2] + '\')', '', 'ghost') + '</div>'; }).join('') + '</div>'; }
function tnaList(l) { return '<ul class="tnul">' + l.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; }
function tnaFiles(l) { return '<ul class="tnul">' + l.slice(0, 30).map(function (x) { return '<li class="nt">' + esc(x) + '</li>'; }).join('') + '</ul>' + (l.length > 30 ? '<div class="muted"><span>وكمان</span> <b class="vn">' + (l.length - 30) + '</b></div>' : ''); }

function tnaTab(id, c, t) {
  var s = tnaS(id), a = '\'' + id + '\'', on = tnS().on['aw' + id], h = '';
  if (on) h += '<div class="alert warn">' + ic('refresh') + ' <span>شغالين على العطاء والفولدر. ممكن ياخد كام دقيقة. لو قفلت الصفحة، ارجع هنا وشوف وصل لحد فين.</span>' + (s.left ? ' <span>أسماء ملفات فاضلة:</span> <b class="vn">' + s.left + '</b>' : '') + '</div>';
  if (s.msg && !on) h += '<div class="alert err" role="alert">' + esc(s.msg) + '</div>';
  if (s.stop && !on) h += tnaAsk(id, s);
  if (s.bad.length && !s.stop && !on) h += vSec('ملفات متسجلة ومش على الدرايف', '<div class="muted">سجلاتها موجودة، بس الملف نفسه مش موجود. اللي عنده الملف يرفعه تاني.</div>' + tnaFiles(s.bad), '<em class="vcnt">' + s.bad.length + '</em>');
  if (t.status !== 'awarded') return h + tnaNew(id, c, t, s, a);
  if (t.move_state === 'done') return h + vSec('اترسى', '<div><span>مشروع التنفيذ:</span> ' + tnaProj(t.project_id) + '</div><div class="muted" style="margin:8px 0">العطاء للقراية بس. المعاينة وصورها في فولدر المشروع للقراية، والمشروع ما بيتمسحش ولا بيتنقل.</div><div class="vacts">' + tnaOpenP(t.project_id) + vBtn('قايمة التلفيات', 'vgo(\'tnproj/' + t.project_id + '\')', 'file', 'secondary') + '</div>') + tnaHeld(id, c) + (s.stop ? '' : tnaBack(id));
  if (t.move_state === 'undoing') return h + (s.stop ? '' : vSec('الرجوع عن الترسية ما كملش', '<div class="alert warn">وقف في النص. دوس «كمّل الرجوع»، وهيكمّل من مكانه من غير تكرار.</div><div><span>المشروع:</span> ' + tnaProj(t.project_id) + '</div>', tnBtn('aw' + id, 'كمّل الرجوع', 'tnaUndo(' + a + ')', 'refresh', 'pri')));
  return h + (s.stop ? '' : vSec('الترسية ما كملتش', '<div class="alert warn">العطاء مقفول، بس المعاينة لسه ما اتربطتش بالمشروع. دوس «كمّل»، وهيكمّل من مكانه من غير تكرار.</div><div><span>مشروع التنفيذ:</span> ' + tnaProj(t.project_id) + '</div>', tnBtn('aw' + id, 'كمّل', 'tnaRun(' + a + ',\'award\')', 'refresh', 'pri')) + tnaHeld(id, c) + tnaBack(id));
}
/** شغل وصل بعد القفل: محفوظ ومستني، وما بيدخلش غير بعد الرجوع عن الترسية. */
function tnaHeld(id, c) { return c.d.held.length ? vSec('شغل وصل بعد القفل', '<div class="muted" style="margin-bottom:8px">محفوظ وما ضاعش. علشان يدخل العطاء: ارجع عن الترسية، واقبله، ورسّي تاني.</div>' + tnaRows([['شغل محجوز محتاج قرار', c.d.held.length, 'tender/' + id + '/fix']])) : ''; }
function tnaBack(id) { return vSec('الرجوع عن الترسية', '<div class="muted" style="margin-bottom:8px">لو اترسى بالغلط، أو على مشروع غلط، أو محتاج تكمّل تسجيل. المعاينة بترجع للعطاء، والمشروع بيتفك.</div>' + tnBtn('aw' + id, 'ارجع عن الترسية', 'tnaWhy(\'' + id + '\')', 'x', 'ghost')); }

function tnaNew(id, c, t, s, a) {
  var no = tnaStop(id, c), m = tniAll(id), n = function (k) { return tniKids(m, k).length; }, pics = n('photo'), soft = tniMiss(id, c, m).filter(function (x) { return !x[3]; }), me = vMe();
  var h = no.length ? vSec('لازم يخلص قبل الترسية', tnaRows(no)) : '';
  h += vSec('اللي هيروح مع المشروع', n('place') + n('damage') + pics ? vKV([['أماكن', n('place')], ['تلفيات', n('damage')], ['صور', pics]]) : '<div class="alert warn">مفيش معاينة متسجلة، ومش هتقدر تضيفها بعد الترسية غير بالرجوع عنها.</div>') +
    (soft.length ? vSec('ناقص في المعاينة', '<div class="muted" style="margin-bottom:8px">مش بيمنع الترسية، بس مش هينفع يتكمّل بعدها.</div>' + tnaRows(soft)) : '');
  if (no.length) return h;
  var team = c.d.team.filter(function (x) { return x.on && x.id !== me; }), l = (V.prj || []).slice().sort(function (x, y) { return String(x.name).localeCompare(String(y.name), 'ar'); }), other = tnaOther(id, s.pid);
  h += vSec('اسأل الفريق الأول', '<div class="muted">شغل لسه على موبايل حد من الفريق السيرفر مش شايفه. لو وصل بعد الترسية هيتحجز وما يدخلش.</div>' + (team.length ? '<div style="margin:8px 0"><span>الفريق:</span> <b class="nt">' + esc(team.map(function (x) { return x.name; }).join('، ')) + '</b></div>' : '') +
    '<label class="row" style="gap:10px;cursor:pointer;margin:8px 0 0"><input type="checkbox" style="width:22px;height:22px;flex:none;margin:0" id="tna_ask"' + (s.ask ? ' checked' : '') + ' onchange="tnaS(' + a + ').ask=this.checked;tnDraw(' + a + ')"> <span>سألتهم، ومفيش حاجة لسه على موبايلاتهم</span></label>');
  h += vSec('مشروع التنفيذ', '<label for="tna_pid">اختار المشروع</label><select id="tna_pid" onchange="tnaS(' + a + ').pid=this.value;tnDraw(' + a + ')"><option value="">— اختار —</option>' + l.map(function (p) { return '<option class="nt" value="' + esc(p.id) + '"' + (p.id === s.pid ? ' selected' : '') + '>' + esc(tnaFull(p.id)) + '</option>'; }).join('') + '</select><small class="muted">لو المشروع مش هنا، ضيفه في المواقع وعيّن عليه حد الأول.</small>' +
    (other ? '<div class="alert warn" style="margin-top:8px"><span>المشروع ده مربوط بعطاء تاني:</span> <b class="nt">' + esc(other) + '</b>. <span>اتأكد إنه المشروع الصح.</span></div>' : ''));
  h += vSec('إيه اللي هيحصل', tnaList(['العطاء هيتقفل للقراية بس.', 'المعاينة وصورها هتتنقل لفولدر المشروع، للقراية بس. المستندات والمقايسة هتفضل هنا.', 'مدير المشروع هيشوف قايمة التلفيات مكتوبة، من غير صور ولا أسعار ولا مستندات.', 'الصور هتبقى في فولدر المشروع على الدرايف، للي ليه دخول عليه. فريق العطاء ومجلس الإدارة هيفضلوا يشوفوا العطاء.', 'فولدر المشروع مش هيتمسح ولا هيتنقل طول ما العطاء مترسي عليه. باقي شغل المشروع زي ما هو.', 'الفريق والمديرين هيوصلهم إشعار.']) +
    '<div class="vacts">' + (s.pid && s.ask ? tnBtn(tnS().on['ak' + id] ? 'ak' + id : 'aw' + id, 'اترسى', 'tnaAsk1(' + a + ')', 'check', 'pri') : '<button class="btn small" disabled>' + ic('check') + '<span>اترسى</span></button><span class="muted">' + (s.ask ? 'اختار مشروع التنفيذ الأول.' : 'علّم إنك سألت الفريق الأول.') + '</span>') + '</div>');
  return h;
}
/** القايمة بتتحدّث قبل السؤال: ممكن حد رسّى عطاء تاني على نفس المشروع والشاشة مفتوحة. لو ما اتحدّثتش ما بنسألش. */
function tnaAsk1(id) {
  var S0 = tnS(), s = tnaS(id), k = 'ak' + id, pid = s.pid; if (S0.on[k] || S0.on['aw' + id]) return;
  S0.on[k] = 'ask'; s.msg = ''; tnDraw(id);
  tnTime((S0.run || Promise.resolve()).then(tnQuiet, tnQuiet).then(tnListGet), 30000).then(function (l) { return l.odd ? tnE(TN_ODD) : ''; }, function (e) { return e; }).then(function (e) {
    delete S0.on[k]; if (S0 !== TN) return; if (e && tnAuth(e)) { tnDraw(id); return fail(e); }
    if (e) s.msg = navigator.onLine === false ? 'مفيش نت، وما اتغيّرش حاجة. لما النت يرجع جرّب تاني.' : 'ما قدرناش نتأكد إن المشروع مش مربوط بعطاء تاني. ما اتغيّرش حاجة، جرّب تاني.';
    tnDraw(id); if (e || S.view !== 'x' || V.p !== 'tender/' + id + '/award' || s.pid !== pid || !s.ask) return;
    var t = tnCur(id).d.tender, other = tnaOther(id, pid);
    askBox({ icon: 'check', title: 'ترسية العطاء؟', text: t.no + ' · ' + t.name + '\nعلى مشروع: ' + tnaFull(pid) + (other ? '\n\nالمشروع ده مربوط بعطاء تاني: ' + other + '\nاتأكد إنه المشروع الصح.' : '') + '\n\nالعطاء هيتقفل للقراية بس، والمعاينة وصورها هتتنقل للمشروع.\nفولدر المشروع مش هيتمسح ولا هيتنقل طول ما العطاء مترسي عليه.', ok: 'اترسى', cancel: 'رجوع', warn: true }).then(function (y) { if (y) { s.skip = false; tnaRun(id, 'award'); } });
  });
}
/** سؤال من السيرفر قبل ما يكمّل. مفيش حاجة بترجع من السلة أو بتتساب من غير ما اللي بيرسّي يختار. */
function tnaAsk(id, s) {
  var x = s.stop, go = function (l, k, i, cls) { return tnBtn('aw' + id, l, 'tnaOk(\'' + id + '\',\'' + k + '\')', i, cls); }, no = vBtn('سيبها دلوقتي', 'tnaS(\'' + id + '\').stop=null;tnDraw(\'' + id + '\')', 'x', 'ghost');
  if (x.k === 'trash') return vSec('فولدر المعاينة في سلة المهملات', '<div class="alert warn">حد مسحه من الدرايف بالإيد، ولسه ينفع يرجع بصوره.</div><div class="vacts">' + go('رجّعه وكمّل', 'restore', 'refresh', 'pri') + no + '</div>');
  if (x.k === 'gone') return vSec('فولدر المعاينة اتمسح نهائي من الدرايف', '<div class="alert warn">مش موجود في سلة المهملات، فالصور اللي كانت فيه مش هترجع. الأماكن والتلفيات والكلام المكتوب كله موجود.</div><div class="vacts">' + go('اعمل فولدر جديد وكمّل', 'rebuild', 'folder', 'pri') + no + '</div>');
  return vSec('ملفات متسجلة ومش على الدرايف', '<div class="muted">ما اتغيّرش أي حاجة لسه.</div>' + tnaFiles(x.bad) + (x.trash ? '<div class="alert warn"><span>في سلة المهملات وينفع ترجع:</span> <b class="vn">' + x.trash + '</b></div>' : '') +
    '<div class="vacts">' + (x.trash ? go('رجّعها وكمّل', 'restore', 'refresh', 'pri') : '') + go('كمّل من غيرها', 'skip', 'check', x.trash ? 'ghost' : 'secondary') + no + '</div>', '<em class="vcnt">' + x.bad.length + '</em>');
}
function tnaOk(id, k) { var s = tnaS(id), op = s.stop && s.stop.op; if (op) tnaRun(id, op, k); }
function tnaWhy(id) {
  tnForm('الرجوع عن الترسية', [{ k: 'why', l: 'السبب', t: 'area', req: 1, max: 500, hint: 'بيتكتب في سجل العطاء.' }], { why: tnaS(id).why }, function (o) {
    if (o.why.trim().length < 5) throw new Error('اكتب السبب بوضوح، 5 حروف على الأقل.');
    tnaS(id).why = o.why.trim(); setTimeout(function () { tnaRun(id, 'unaward'); }, 0); return Promise.resolve(false);
  }, 'المعاينة وصورها هترجع لفولدر العطاء، والعطاء هيرجع «اتقدّم» وينفع التسجيل فيه. المشروع هيتفك، وقايمة التلفيات هتختفي منه. الفريق هيوصله إشعار.');
}
function tnaUndo(id) { var s = tnaS(id); s.why = s.why || TNA_GO; tnaRun(id, 'unaward'); }

/** بينادي السيرفر لحد ما يخلص. yes = الموافقة على السؤال اللي وقف عنده (restore أو rebuild أو skip). */
function tnaRun(id, op, yes) {
  var S0 = tnS(), s = tnaS(id), c = tnCur(id), aw = op === 'award', key = 'aw' + id, last = Infinity, a = {}; if (S0.on[key] || !c || !c.d) return Promise.resolve();
  if (navigator.onLine === false) { s.msg = 'مفيش نت، وما اتغيّرش حاجة. لما النت يرجع جرّب تاني.'; return Promise.resolve(tnDraw(id)); }
  if (yes) s[yes] = true; S0.on[key] = 1; s.msg = ''; s.stop = null; s.left = 0; s.bad = []; tnDraw(id);
  var t = c.d.tender, pid = t.status === 'awarded' ? t.project_id : s.pid;
  if (aw) { a.project = pid; if (s.skip) a.skipMissing = true; } else a.reason = s.why; if (s.restore) a.restore = true; if (s.rebuild) a.rebuild = true;
  var end = function (m, ok) { delete S0.on[key]; if (S0 !== TN) return; s.left = 0; s.msg = ok ? '' : m; if (ok || !s.stop) s.restore = s.rebuild = s.skip = false; if (ok) { S0.aw[id] = { pid: '', ask: false, stop: null, msg: '', why: '', bad: s.bad }; TNI_P = {}; toast(m, 6000); } tnStale(); tnListGet().catch(tnQuiet); tnDraw(id); };
  var step = function () {
    return tnTime(tnDrive(op, id, a), TNA_MS).then(function (r) {
      if (!r || typeof r !== 'object') throw tnE(TN_ODD, 'lost');
      if (r.done === true) { s.bad = Array.isArray(r.bad) ? r.bad : []; s.setup = r.setup === false; return true; }
      if (r.left > 0 && r.left < last) { last = s.left = r.left; tnDraw(id); return step(); } // أسماء ملفات كتير: السيرفر بيقف كل 4 دقايق
      if (r.folder === 'trash' || r.folder === 'gone') { s.stop = { op: op, k: r.folder }; return false; }
      if (Array.isArray(r.bad) && r.bad.length) { s.stop = { op: op, k: 'files', bad: r.bad, trash: +r.trash || 0 }; return false; }
      throw tnE(TN_ODD, 'lost');
    });
  };
  // قبل أي حاجة: الحالة دلوقتي. ممكن غيرك رسّى، أو محاولة قبل كده كملت وردّها ضاع
  return tnPull(id).then(function () {
    var n = c.d.tender; if (!c.d.can.award) throw new Error('الترسية والرجوع عنها للمالك ورئيس الإدارة الهندسية بس.');
    if (tnaIs(n, aw, pid)) return true; if (aw && n.status === 'awarded' && (n.project_id !== pid || n.move_state !== 'moving')) throw new Error(tnaElse(n)); return step();
  }).then(function (ok) {
    return tnPull(id).then(function () { return ok; }, function () { return ok; });
  }).then(function (ok) {
    if (ok) return end(aw ? '✔ العطاء اترسى، والمعاينة اتربطت بالمشروع' : s.setup ? '✔ رجعت عن الترسية. دوس «تجهيز الفولدر» من البيانات قبل أي رفع' : '✔ رجعت عن الترسية، والعطاء بقى «اتقدّم»', true); end('');
  }, function (e) {
    if (tnAuth(e)) { delete S0.on[key]; tnDraw(id); return fail(e); }
    return tnPull(id).then(function () { return true; }, function () { return false; }).then(function (seen) {
      var n = c.d && c.d.tender; if (!seen || !n) return end('ما عرفناش وصل لحد فين، لأن النت وقف. افتح الصفحة تاني لما النت يرجع، وهتقولك الحالة.');
      if (tnaIs(n, aw, pid)) return end(aw ? '✔ العطاء اترسى، والمعاينة اتربطت بالمشروع' : '✔ رجعت عن الترسية، والعطاء بقى «اتقدّم»', true);
      if (aw && n.status === 'awarded' && n.project_id !== pid) return end(tnaElse(n)); end(/^الدرايف \(/.test(e.message) ? 'الدرايف ما ردّش صح. استنى شوية وجرّب تاني.' : e.message);
    });
  });
}
function tnaIs(n, aw, pid) { return aw ? n.status === 'awarded' && n.move_state === 'done' && n.project_id === pid : n.status === 'submitted' && !n.move_state; }
function tnaElse(n) { return n.move_state === 'undoing' ? 'فيه رجوع عن الترسية شغال على العطاء ده.' : 'العطاء ده اترسى خلاص على مشروع: ' + (tnaFull(n.project_id) || 'مش ظاهر لحسابك'); }

TNX.award = { tab: function (c, t) { return c.d.can.award && /^(submitted|awarded)$/.test(t.status) ? ['award', 'الترسية', 'check'] : null; }, draw: tnaTab,
  /** سطر فوق صفحة العطاء لكل اللي بيشوفوه. */
  line: function (t) { return t.status !== 'awarded' ? '' : ' <span>' + (t.move_state === 'done' ? 'اترسى على:' : t.move_state === 'undoing' ? 'بيترجع عن الترسية على:' : 'الترسية لسه بتكمل على:') + '</span> ' + tnaProj(t.project_id); },
  note: function (x) { var m = /^ترسية$/.test(x.what) ? [x.note, x.note] : /\(المشروع: ([^)]+)\)$/.exec(x.note || ''); return m && m[1] ? x.note.replace(m[1], tnaName(m[1]) || 'مشروع مش ظاهر لحسابك') : x.note; } };

// ================= من صفحة المشروع =================
/** فيه عطاء مترسي على المشروع؟ سؤال واحد في الخلفية كل 10 دقايق، والصفحة ما بتستناهوش. لو وقع مفيش حاجة بتظهر. */
function tnaBox(pid) {
  var x = TNI_P[pid], h; if (!vR.full(pid)) return '';
  if (!x || x.me !== vMe() || Date.now() - x.at > 6e5) { h = x && x.me === vMe() ? x : null; setTimeout(function () { tniProj(pid, function () { if (S.view === 'x' && V.p.split('/')[0] === 'p' && V.p.split('/')[1] === pid && TNI_P[pid].l && (TNI_P[pid].l.length || h && h.l && h.l.length)) vLater(); }); }, 0); x = h; }
  if (!x || !x.l || !x.l.length) return '';
  return vSec('معاينة العطاء', x.l.map(function (t) { return '<div class="vpr"><span class="dept-ic">' + ic('file') + '</span><span class="grow"><b class="nt">' + esc(t.no + ' · ' + t.name) + '</b><small><span>تلفيات:</span> <b class="vn">' + t.items.filter(function (i) { return i.kind === 'damage'; }).length + '</b></small></span></div>'; }).join(''), vBtn('قايمة التلفيات', 'vgo(\'tnproj/' + pid + '\')', 'file', 'secondary'));
}
