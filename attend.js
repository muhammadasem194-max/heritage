/**
 * شاشات الحضور للإدارة، والإجازات، والنسخة التجريبية (AttMock).
 * الاتصال بالسيرفر وتسجيل البصمة والكاميرا في attend-me.js (بيتحمّل قبله).
 */

// ---------- النهارده (الإدارة) ----------
function attToday() {
  var d = A.day;
  if (!d || d.date !== (A.dayDate || A.me.now.date)) {
    busy('بحمّل حضور اليوم…');
    ATT.call('day', { date: A.dayDate || A.me.now.date }).then(function (x) { A.day = x; done(); attRR(); }).catch(fail);
    return;
  }
  var es = d.employees, cnt = { in: 0, out: 0, absent: 0, leave: 0, late: 0 };
  es.forEach(function (e) { cnt[e.status]++; if (e.late) cnt.late++; });
  var h = hrTabs() + '<div class="card no-print"><div class="row"><input type="date" class="grow" value="' + d.date + '" onchange="A.dayDate=this.value;attToday()">' +
    '<button class="btn ghost small" onclick="A.day=null;attToday()">تحديث</button></div>' +
    (d.holiday ? '<div class="alert warn">🌴 <span>إجازة رسمية</span>: <b class="nt">' + esc(d.holiday) + '</b></div>' : d.weekend ? '<div class="alert warn">' + d.dow + ' — يوم إجازة.</div>' : '') +
    '<div class="rep-stats"><div><b>' + cnt.in + '</b>في الموقع دلوقتي</div><div><b>' + cnt.out + '</b>انصرفوا</div><div><b>' + cnt.absent + '</b>ما حضروش</div><div><b>' + cnt.late + '</b>متأخرين</div></div>' +
    (cnt.leave ? '<div class="muted">في إجازة النهارده: ' + cnt.leave + '</div>' : '') + '</div>';
  if (!es.length) h += '<div class="empty">مفيش موظفين لسه — ضيفهم من «إدارة ملفات الموظفين والعمالة».</div>';
  // بصمات الوش فيها ما اتفحصش على الموبايل (نسخة قديمة أو موبايل مش بيدعم الفحص): اتقبلت، بس محتاجة مراجعة الصورة
  var fr = es.filter(function (e) { return e.faceReview; });
  if (fr.length) h += '<div class="card"><div class="alert warn" style="margin-top:0"><b>بصمات محتاجة مراجعة الموارد البشرية</b> (مقارنة الوش مش متأكدة إنه صاحب الحساب): <span class="nt">' + fr.map(function (e) { return esc(e.name) + ' (' + e.faceReview + ')'; }).join('، ') + '</span>. افتح اسم الموظف وراجع صورة السيلفي.</div></div>';
  // كل موقع ومين فيه، وبعدهم اللي ما حضرش واللي في إجازة
  var names = A.admin.sites.filter(function (s) { return s.active !== false; }).map(function (s) { return s.name; });
  es.forEach(function (e) { if ((e.status === 'in' || e.status === 'out') && names.indexOf(e.site) < 0) names.push(e.site); });
  var byName = function (a, b) { return a.name.localeCompare(b.name, 'ar'); };
  var sites = names.map(function (n) {
    var at = es.filter(function (e) { return e.site === n; });
    return { name: n, in: at.filter(function (e) { return e.status === 'in'; }).sort(byName), out: at.filter(function (e) { return e.status === 'out'; }).sort(byName) };
  }).sort(function (a, b) { return b.in.length - a.in.length || b.out.length - a.out.length; });
  sites.forEach(function (s) {
    h += '<div class="card"><div class="row"><h3 class="grow" style="margin:0">📍 <span class="nt">' + esc(s.name || '—') + '</span></h3><span class="chip ' + (s.in.length ? 'stage-after' : '') + '">' + s.in.length + ' موجود</span></div>' +
      (s.in.length || s.out.length ? s.in.concat(s.out).map(attDayRow).join('') : '<div class="muted" style="margin-top:6px">محدش سجّل حضور هنا.</div>') + '</div>';
  });
  [['absent', 'ما حضروش'], ['leave', 'في إجازة']].forEach(function (g) {
    var l = es.filter(function (e) { return e.status === g[0]; }).sort(byName);
    if (l.length) h += '<div class="card"><div class="row"><h3 class="grow" style="margin:0">' + g[1] + '</h3><span class="chip">' + l.length + '</span></div>' + l.map(attDayRow).join('') + '</div>';
  });
  $('attBody').innerHTML = h;
  attLoadPhotos();
}
function attDayRow(e) {
  var h = '<div class="entry" onclick="A.open[\'' + jsArg(e.email) + '\']=!A.open[\'' + jsArg(e.email) + '\'];attRR()" style="cursor:pointer;margin:8px 0 0"><div class="row">' +
    '<span class="chip ' + (e.status === 'in' ? 'stage-after' : e.status === 'out' || e.status === 'leave' ? 'stage-before' : 'stage-during') + '">' + (e.status === 'in' ? 'في الموقع' : e.status === 'out' ? 'انصرف' : e.status === 'leave' ? (e.leave === 'holiday' ? 'إجازة رسمية' : attDayLeave(e)) : 'لسه') + '</span>' +
    '<b class="grow">' + esc(e.name) + '</b>' + (e.faceReview ? '<span class="chip warn" style="font-size:11px">مراجعة الوش</span>' : '') + (e.firstIn ? '<span>' + e.firstIn + (e.lastOut ? ' ← ' + e.lastOut : '') + '</span>' : '') + '</div>' +
    (e.late || e.mins ? '<div class="muted">' + [e.late ? '<span style="color:var(--err)">تأخير ' + minsAr(e.late) + '</span>' : '', e.mins ? minsAr(e.mins) : ''].filter(Boolean).join(' · ') + '</div>' : '');
  var sup = attVoidOk(e.email), q = "'" + jsArg(e.email) + "'";
  if (e.voided) h += '<div class="alert warn" style="margin:6px 0 0">الحضور اتلغى' + (e.voided !== 'اتلغى' ? ': ' + esc(e.voided) : '') + ' — بيتحسب غياب بخصم يوم.' +
    (sup ? '<div><button class="btn ghost small" style="margin-top:6px" onclick="event.stopPropagation();attVoid(' + q + ',true)">رجّع الحضور</button></div>' : '') + '</div>';
  else if (sup && A.open[e.email] && (e.status === 'in' || e.status === 'out')) h += '<button class="btn ghost small" style="margin-top:6px" onclick="event.stopPropagation();attVoid(' + q + ')">إلغاء حضور اليوم</button>';
  if (A.open[e.email] && e.pairs.length) {
    h += e.pairs.map(function (p) {
      if (!hrAdmin()) return '<div class="muted">حضور ' + p.in + ' · ' + esc(p.inSite) + (p.out ? ' ← انصراف ' + p.out + ' · ' + esc(p.outSite) : '') + '</div>'; // السيلفي لمدير الموارد البشرية بس
      return '<div class="row" style="margin-top:8px;align-items:flex-start">' + attPhotoBox(p.inSelfie, 'حضور ' + p.in + '<br>' + esc(p.inSite)) +
        (p.out ? attPhotoBox(p.outSelfie, 'انصراف ' + p.out + '<br>' + esc(p.outSite)) : '') + '</div>';
    }).join('');
  }
  return h + '</div>';
}
/** زرار الإلغاء في «حضور اليوم»: للي يقدر يلغي لأي موظف (voidRole من السيرفر)، ومش لنفسه. السيرفر القديم: المالك بس. */
function attVoidOk(email) { var r = A.me && A.me.voidRole; return (r ? r.all : !!(A.admin && A.admin.isSuper)) && email !== String(A.me && A.me.email || '').toLowerCase(); }
/** إلغاء حضور موظف في اليوم المعروض (بخصم يوم)، أو ترجيعه. السبب مطلوب في الاتنين. */
function attVoid(email, undo) {
  var e = (A.day.employees || []).filter(function (x) { return x.email === email; })[0] || { name: email }, date = A.day.date;
  var reason = prompt((undo ? 'سبب ترجيع حضور ' : 'سبب إلغاء حضور ') + e.name + ' يوم ' + date + ':', voidWhy(email, date, undo)); if (reason === null) return;
  reason = reason.trim(); if (!reason) return alert(undo ? 'اكتب سبب ترجيع الحضور' : 'اكتب سبب الإلغاء');
  attVoidSend(e, date, reason, undo, attRR);
}
/** السبب اللي اتكتب وما اتبعتش: بيفضل لنفس الموظف واليوم والحركة لحد ما الإرسال ينجح. */
var VWHY = {};
function voidWhy(email, date, undo) { return VWHY.k === [email, date, !!undo].join('|') ? VWHY.t : ''; }
/** التأكيد والإرسال، للزرار ولشاشة «إلغاء حضور يوم». after بعد ما السيرفر يرد، حتى لو رفض (الحالة ممكن تكون اتغيّرت). */
function attVoidSend(e, date, reason, undo, after) {
  VWHY = { k: [e.email, date, !!undo].join('|'), t: reason };
  askBox({ icon: 'warn', title: undo ? 'ترجّع حضور ' + e.name + '؟' : 'تلغي حضور ' + e.name + ' يوم ' + date + '؟', text: undo ? 'اليوم هيرجع يتحسب بالبصمات اللي اتسجّلت.' : 'البصمات هتفضل محفوظة، بس اليوم هيتحسب غياب بخصم يوم من الراتب. الموظف والموارد البشرية هيوصلهم إشعار.', ok: undo ? 'رجّع الحضور' : 'إلغاء الحضور', cancel: 'رجوع', warn: !undo }).then(function (y) {
    if (!y) return; busy();
    ATT.call('voidDay', { email: e.email, date: date, reason: reason, undo: !!undo }).then(function (r) { done(); VWHY = {}; if (r && r.warn) alert(r.warn); else toast(undo ? '✔ الحضور رجع' : '✔ الحضور اتلغى'); return !(r && r.warn); }, fail).then(function (ok) {
      // الرد ضاع أو السجل ما اكتملش: voidLook بيكمّل السجل والإشعار لو العملية اتنفّذت. شاشة «إلغاء حضور يوم» بتطلبه أصلًا
      if (!ok && after !== vdLook) return ATT.call('voidLook', { email: e.email, date: date }).catch(function () { });
    }).then(function () { A.day = null; SH.data = null; A.rep = null; after(); });
  });
}
// ---------- إلغاء حضور يوم (المجلس، ورئيس الإدارة الهندسية، ورئيس قطاع المشروعات) ----------
// المالك ومدير الموارد البشرية بيعملوها من «حضور اليوم». الشاشة دي بتعرض حالة موظف واحد في يوم واحد بس
var VD = {};
/** تظهر في القايمة؟ من رد السيرفر، ولحد ما ييجي من صلاحيات الحساب (نفس قاعدة السيرفر attVoidRole). */
function canVoidDay() {
  if (!SB.signedIn() || !PROF || PROF.status !== 'active') return false;
  var r = A.me ? A.me.voidRole : attVoidRole({ super: isSuper(), admin: adminDepts().indexOf('hr') >= 0, techAll: techAll(), deptAdmin: adminDepts() });
  return !!r && !(r.all && hrP('att'));
}
function openVoidDay() { S.view = 'voidday'; VD = {}; render(); }
function vdRR() { if (S.view === 'voidday') { var y = window.scrollY; renderVoidDay(); window.scrollTo(0, y); } }
function renderVoidDay() {
  if (!A.me) { $('app').innerHTML = ''; busy('بحمّل بياناتك…'); attOnce('me').then(function (me) { A.me = me; done(); vdRR(); }).catch(fail); return; }
  if (!A.me.voidRole) { $('app').innerHTML = '<div class="empty">إلغاء حضور يوم مش متاح لحسابك.</div>'; return; }
  if (!VD.people) {
    $('app').innerHTML = ''; busy('بحمّل الموظفين…'); var v = VD;
    ATT.call('voidLook').then(function (r) { done(); v.people = r.people.sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); }); if (VD === v) vdRR(); }).catch(fail); return;
  }
  VD.date = VD.date || A.me.now.date;
  var h = '<div class="card"><label for="vd_who">الموظف</label><select id="vd_who" class="nt" onchange="VD.email=this.value;vdLook()"><option value="">' + (I18N.lang === 'en' ? I18N.tr('اختار الموظف') : 'اختار الموظف') + '</option>' +
    VD.people.map(function (p) { return '<option value="' + esc(p.email) + '"' + (p.email === VD.email ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>' +
    '<label for="vd_date">اليوم</label><input type="date" id="vd_date" max="' + A.me.now.date + '" value="' + esc(VD.date) + '" onchange="VD.date=this.value;vdLook()"></div>', l = VD.look;
  if (!VD.people.length) h += '<div class="empty">مفيش موظفين تقدر تلغي حضورهم.</div>';
  if (l) {
    var off = l.state === 'void';
    h += '<div class="card"><div class="row"><b class="grow nt">' + esc(l.name) + '</b><span class="chip ' + (off || l.state === 'none' || l.state === 'gone' ? 'stage-during' : 'stage-after') + '">' + { in: 'حضر', out: 'انصرف', void: 'ملغي', none: 'مفيش حضور', gone: 'بعد آخر يوم عمل' }[l.state] + '</span></div><div class="muted">' + fmtDayAr(l.date) + '</div>';
    if (off) h += '<div class="alert warn"><div><span>لغاه:</span> <b class="nt">' + esc(l.by) + '</b></div><div><span>السبب:</span> <span class="nt">' + esc(l.reason) + '</span></div></div>';
    if (l.state === 'gone') h += '<div class="muted" style="margin-top:8px">اليوم ده بعد آخر يوم عمل للموظف، فمفيش حاجة تتلغي.</div>';
    else if (l.state === 'none') h += '<div class="muted" style="margin-top:8px">الموظف ده مالوش حضور متسجّل في اليوم ده، فمفيش حاجة تتلغي.</div>';
    else h += '<label for="vd_why">السبب (مطلوب)</label><input id="vd_why" maxlength="200" value="' + esc(voidWhy(l.email, l.date, off)) + '"><button class="btn block" style="margin-top:10px" onclick="vdSave()">' + (off ? 'رجّع الحضور' : 'إلغاء حضور اليوم') + '</button>';
    h += '</div>';
  }
  $('app').innerHTML = h;
}
function vdLook() {
  var v = VD, k = v.email + '|' + v.date; v.look = null; vdRR();
  if (!v.email || !v.date) return;
  busy(); ATT.call('voidLook', { email: v.email, date: v.date }).then(function (r) { done(); if (VD === v && k === v.email + '|' + v.date) { v.look = r; vdRR(); } }).catch(fail);
}
/** السحب لتحت: الصلاحية والأسماء واليوم المختار من السيرفر من جديد. بيخلص بعد ما كلهم يوصلوا. لو وقع: الحالة القديمة بتتشال، علشان ما تبانش كإنها جديدة. */
function vdRefresh() {
  var v = VD = { email: VD.email, date: VD.date, people: VD.people }; busy('بحدّث…');
  return attOnce('me', true).then(function (me) { A.me = me; return me.voidRole ? ATT.call('voidLook') : { people: [] }; }).then(function (r) {
    v.people = r.people.sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); });
    if (!v.people.some(function (p) { return p.email === v.email; })) v.email = '';
    return v.email && v.date ? ATT.call('voidLook', { email: v.email, date: v.date }) : null;
  }).then(function (l) { done(); v.look = l; if (VD === v) vdRR(); }, function (e) { if (VD === v) vdRR(); fail(e); });
}
function vdSave() {
  var l = VD.look, undo = l.state === 'void', why = $('vd_why').value.trim();
  if (!why) return alert(undo ? 'اكتب سبب ترجيع الحضور' : 'اكتب سبب الإلغاء');
  attVoidSend(l, l.date, why, undo, vdLook);
}
// ---------- تصحيح الانصراف (الموارد البشرية) ----------
var FX = { month: '', data: null };
function attFixPick(m) { var now = A.me.now.date.slice(0, 7); FX.month = /^\d{4}-\d{2}$/.test(m || '') && m <= now ? m : now; FX.data = null; attRR(); }
function attFixes() {
  if (!hrP('fix')) { $('attBody').innerHTML = hrTabs() + '<div class="empty">تصحيح الانصراف للموارد البشرية بس.</div>'; return; }
  var now = A.me.now.date.slice(0, 7), last = attDateAdd(now + '-01', -1).slice(0, 7); if (!FX.month) FX.month = now;
  var h = hrTabs() + '<div class="card no-print"><h3 style="margin-top:0">تصحيح الانصراف</h3><input type="month" aria-label="الشهر" max="' + now + '" value="' + FX.month + '" onchange="attFixPick(this.value)">' +
    '<div style="margin-top:6px">' + [[now, 'الشهر ده'], [last, 'الشهر اللي فات']].map(function (x) { return '<button class="chip tog' + (FX.month === x[0] ? ' sel' : '') + '" onclick="attFixPick(\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('') + '</div>' +
    '<div class="muted" style="margin-top:8px">اللي نسي يسجّل انصراف ساعات يومه بتتحسب صفر لحد ما تصحّحها هنا. البصمة الأصلية بتفضل زي ما هي، وكل تصحيح بيتسجّل باسمك ووقته والسبب. أول ' + ATT_OUT_FREE + ' مرات في الشهر من غير خصم، وبعدها كل مرة بيوم من الراتب حتى لو اتصحّحت.</div></div>';
  if (!FX.data || FX.data.month !== FX.month) {
    $('attBody').innerHTML = h; busy('بحمّل…'); var m = FX.month;
    ATT.call('fixList', { month: m }).then(function (r) { done(); if (FX.month !== m) return; FX.data = r; if (S.view === 'hrfix') attRR(); }).catch(fail); return;
  }
  var by = {}, d = FX.data;
  d.items.forEach(function (x) { (by[x.email] = by[x.email] || []).push(x); });
  if (d.items.length && d.from > d.month + '-31') h += '<div class="alert warn no-print"><span>الخصم بيبدأ من</span> ' + fmtD(d.from) + '. <span>الشهر ده العدد بيظهر من غير خصم.</span></div>';
  if (!d.items.length) h += '<div class="empty">محدش نسي الانصراف في الشهر ده.</div>';
  Object.keys(by).sort(function (a, b) { return by[a][0].name.localeCompare(by[b][0].name, 'ar'); }).forEach(function (em) {
    var l = by[em], cut = l.filter(function (x) { return x.cut; }).length;
    h += '<div class="card"><div class="row"><h3 class="grow nt" style="margin:0">' + esc(l[0].name) + '</h3><span class="chip' + (l.length > d.free ? ' stage-during' : '') + '">' + l.length + ' <span>مرة</span></span>' + (cut ? '<span class="chip stage-during"><span>خصم</span> ' + attDaysAr(cut) + '</span>' : '') + '</div>' +
      l.map(function (x) {
        var i = d.items.indexOf(x), self = x.email === A.me.email && !isSuper();
        return '<div class="entry"><div class="row"><b class="grow">' + x.n + '. ' + fmtDayAr(x.date) + '</b><span>حضور ' + x.in + '</span>' + (x.fix ? '<span class="chip stage-after">انصراف ' + x.fix.time + '</span>' : '<span class="chip stage-during">من غير انصراف</span>') + '</div><div class="muted nt">📍 ' + esc(x.site) + '</div>' +
          x.log.map(function (g) { return '<div class="muted">' + (g.active === false ? 'اتلغى التصحيح' : 'اتصحّح لـ ' + esc(g.time)) + ' · <span dir="ltr">' + esc(g.by) + '</span> · ' + esc(g.at) + ' · السبب: ' + esc(g.reason) + '</div>'; }).join('') +
          (!hrP('fix', 2) ? '' : self ? '<div class="muted">انصرافك إنت بيصحّحه حد تاني.</div>' : '<div class="row" style="margin-top:8px"><div><label>وقت الانصراف</label><input type="time" id="fx_t' + i + '" value="' + esc(x.fix ? x.fix.time : '') + '"></div><div class="grow"><label>السبب (مطلوب)</label><input id="fx_r' + i + '" maxlength="200"></div></div>' +
          '<div class="row" style="margin-top:8px"><button class="btn small" onclick="attFixSave(' + i + ')">' + (x.fix ? 'تعديل التصحيح' : 'سجّل الانصراف') + '</button>' + (x.fix ? '<button class="btn ghost small" onclick="attFixSave(' + i + ',true)">إلغاء التصحيح</button>' : '') + '</div>') + '</div>';
      }).join('') + '</div>';
  });
  $('attBody').innerHTML = h;
}
function attFixSave(i, undo) {
  var x = FX.data.items[i], t = $('fx_t' + i).value, r = $('fx_r' + i).value.trim();
  if (!undo && !t) return alert('اكتب وقت الانصراف');
  if (!r) return alert('اكتب سبب التصحيح');
  busy('بحفظ…');
  ATT.call('fixOut', { email: x.email, date: x.date, time: t, reason: r, undo: !!undo }).then(function () { FX.data = null; A.day = null; SH.data = null; A.rep = null; done(); toast(undo ? '✔ التصحيح اتلغى' : '✔ الانصراف اتسجّل'); attRR(); }).catch(fail);
}
var ATT_PHOTOS = {};
/** نتيجة فحص الوش لكل صورة (من سجلات اليوم). */
function attFaceTag(id) {
  var r = (A.day && A.day.records || []).filter(function (x) { return x.selfieId === id; })[0], f = r && r.face, sim = r && r.faceSim ? ' ' + r.faceSim + '%' : '';
  return f === 'yes' && sim ? '<div class="chip" style="font-size:11px">✓ الوش مطابق' + sim + '</div>' : f === 'review' ? '<div class="chip warn" style="font-size:11px">راجع الوش' + (sim || ' (المقارنة ما اشتغلتش)') + '</div>' :
    f === 'none' ? '<div class="chip warn" style="font-size:11px">الوش ما اتقارنش</div>' : f === 'free' ? '<div class="chip" style="font-size:11px">معفي من فحص الوش</div>' : '';
}
function attPhotoBox(id, cap) {
  return '<div style="text-align:center;font-size:12px"><img class="att-selfie" data-sid="' + esc(id) + '" alt="">' + '<div>' + cap + '</div>' + attFaceTag(id) + '</div>';
}
function attLoadPhotos() {
  Array.prototype.forEach.call(document.querySelectorAll('img[data-sid]'), function (img) {
    var id = img.getAttribute('data-sid');
    if (!id) return;
    if (ATT_PHOTOS[id]) { img.src = ATT_PHOTOS[id]; return; }
    ATT.call('photo', { id: id }).then(function (r) {
      ATT_PHOTOS[id] = 'data:image/jpeg;base64,' + r.b64;
      Array.prototype.forEach.call(document.querySelectorAll('img[data-sid="' + id + '"]'), function (i) { i.src = ATT_PHOTOS[id]; });
    }).catch(function () { });
  });
}

// ---------- التقارير ----------
function fmtD(d) { var p = d.split('-'); return +p[2] + '/' + +p[1] + '/' + p[0]; }
/** اختيار الفترة، مشترك بين كل التقارير. */
function attRangeHtml() {
  var t = A.me.now.date;
  if (!A.repFrom) { A.repFrom = t.slice(0, 8) + '01'; A.repTo = t; }
  return '<div class="row"><div class="grow"><label>من يوم</label><input id="rp_from" type="date" max="' + t + '" value="' + A.repFrom + '" onchange="A.repFrom=this.value;A.rep=null;attRR()"></div>' +
    '<div class="grow"><label>إلى يوم</label><input id="rp_to" type="date" value="' + A.repTo + '" onchange="A.repTo=this.value;A.rep=null;attRR()"></div></div>' +
    '<div style="margin-top:6px">' + [['month', 'الشهر ده'], ['last', 'الشهر اللي فات'], ['week', 'آخر 7 أيام']].map(function (x) { return '<button class="chip tog" onclick="attRepPick(\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('') + '</div>';
}
function attReport() {
  var h = attHistAlert(A.admin) + '<div class="card no-print"><h3>تقرير الحضور والانصراف</h3>' + attRangeHtml() +
    '<button class="btn block big" style="margin:12px 0 8px" onclick="attDownload()">⬇ تحميل التقرير (Excel)</button>' +
    '<div class="row"><button class="btn secondary grow" onclick="attBuildReport()">عرض التقرير</button>' + (A.rep ? '<button class="btn ghost grow" onclick="printPage(\'تقرير الحضور من \' + A.rep.from + \' إلى \' + A.rep.to)">🖨 طباعة / PDF</button>' : '') + '</div>' +
    '<label class="row" style="margin-top:8px"><input type="checkbox" style="width:auto" ' + (A.repDetail ? 'checked' : '') + ' onchange="A.repDetail=this.checked;attRR()"> اعرض تفاصيل كل يوم على الشاشة (ملف Excel فيه التفاصيل دايمًا)</label>' +
    (A.admin.sheetUrl ? '<div style="margin-top:8px"><a target="_blank" href="' + A.admin.sheetUrl + '">فتح شيت الحضور على جوجل ↗</a></div>' : '') + '</div>';
  if (A.rep) h += attReportHtml(A.rep);
  $('attBody').innerHTML = h;
}
function attRepPick(k) {
  var t = A.me.now.date, first = t.slice(0, 8) + '01', end = attDateAdd(first, -1);
  if (k === 'month') { A.repFrom = first; A.repTo = t; }
  else if (k === 'last') { A.repFrom = end.slice(0, 8) + '01'; A.repTo = end; }
  else { A.repFrom = attDateAdd(t, -6); A.repTo = t; }
  A.rep = null; attRR();
}
function attGetReport() {
  if (!A.repFrom || !A.repTo) return Promise.reject(new Error('اختار تاريخ البداية والنهاية'));
  if (A.repTo < A.repFrom) return Promise.reject(new Error('تاريخ النهاية قبل البداية'));
  if (A.rep) return Promise.resolve(A.rep);
  busy('بحسب التقرير…');
  return Promise.all([ATT.call('report', { from: A.repFrom, to: A.repTo }), staffLoad()]).then(function (r) { A.rep = r[0]; done(); attRR(); return A.rep; });
}
function attBuildReport() { attGetReport().catch(fail); }
function attDownload() { attGetReport().then(function (r) { saveFile(attXlsx(r), 'تقرير الحضور من ' + r.from + ' إلى ' + r.to + '.xlsx'); toast('✔ التقرير اتحمّل', 3500); }).catch(fail); }
function attReportHtml(r) {
  var st = r.settings, es = r.employees;
  var wk = attWeekend(st).map(function (x) { return ATT_DOW[x]; }).join(' و ');
  var tot = { present: 0, absent: 0, lateDays: 0, mins: 0 };
  es.forEach(function (e) { tot.present += e.present; tot.absent += e.absent; tot.lateDays += e.lateDays; tot.mins += e.mins; });
  var h = '<div class="rep"><div class="rep-head"><img src="logo-dark.svg" alt=""><div class="grow"><div class="muted">المرمم المصري — Egyrestorer</div>' +
    '<h1>تقرير الحضور والانصراف</h1><div><b>من ' + fmtD(r.from) + ' إلى ' + fmtD(r.to) + '</b></div><div class="muted">المواعيد ' + st.start + ' ← ' + st.end + ' · السماح ' + st.grace + ' دقيقة · الإجازة: ' + (wk || 'مفيش') +
    ' · عدد الأيام: ' + r.days + attHistHours(st).filter(function (x) { return x.to > r.from && x.to <= r.to; }).map(function (x) { return '<br>قبل ' + fmtD(x.to) + ': المواعيد ' + x.start + ' ← ' + x.end + ' · السماح ' + x.grace + ' دقيقة · الإجازة: ' + attWeekend(x).map(function (d) { return ATT_DOW[d]; }).join(' و '); }).join('') + '</div></div></div>';
  h += '<div class="rep-stats"><div><b>' + es.length + '</b>موظف</div><div><b>' + tot.present + '</b>يوم حضور</div><div><b>' + tot.absent + '</b>يوم غياب</div><div><b>' + tot.lateDays + '</b>يوم تأخير</div></div>';
  h += '<h2>الملخص</h2><div class="table-wrap" style="max-height:none"><table><tr><th>الموظف</th><th>أيام العمل</th><th>حضر</th><th>غاب</th><th>أيام تأخير</th><th>إجمالي التأخير</th><th>انصراف بدري</th><th>الساعات</th><th>ما سجّلش انصراف</th><th>اشتغل في إجازة</th><th>إجازات</th></tr>' +
    es.map(function (e) {
      return '<tr><td><b>' + esc(e.name) + '</b></td><td>' + e.workDays + '</td><td>' + e.present + '</td><td' + (e.absent ? ' style="color:var(--err)"' : '') + '>' + e.absent + '</td><td>' + e.lateDays + (e.viol ? ' <span class="chip stage-during">' + e.viol + ' مخالفة</span>' : '') + '</td><td>' + minsAr(e.lateMins) +
        '</td><td>' + minsAr(e.earlyMins) + '</td><td>' + minsAr(e.mins) + '</td><td>' + (e.missingOut || '—') + '</td><td>' + (e.extraDays || '—') + '</td><td>' + attLeaveSum(e) + '</td></tr>';
    }).join('') + '</table></div>';
  if (A.repDetail) {
    h += '<h2>التفاصيل اليومية</h2>' + es.map(function (e) {
      return '<h3>' + esc(e.name) + ' — حضر ' + e.present + ' من ' + e.workDays + '</h3><table><tr><th>اليوم</th><th>حضور</th><th>انصراف</th><th>الساعات</th><th>الموقع</th><th>ملاحظة</th></tr>' +
        e.days.map(function (d) {
          var note = [];
          if (d.leave) note.push(attDayLeave(d));
          else if (d.holiday) note.push(d.present ? 'اشتغل في إجازة رسمية' : 'إجازة رسمية');
          else if (d.weekend) note.push(d.present ? 'اشتغل في إجازة' : 'إجازة');
          if (d.absent) note.push('غياب');
          if (d.late) note.push('تأخير ' + minsAr(d.late));
          if (d.early) note.push('انصراف بدري ' + minsAr(d.early));
          if (d.leaveBack) note.push(attBackLabel(d));
          if (d.missingOut) note.push('ما سجّلش انصراف'); else if (d.fixed) note.push('الانصراف صحّحته الموارد البشرية');
          return '<tr' + (d.weekend && !d.present ? ' style="color:var(--muted)"' : '') + '><td>' + fmtDayAr(d.date) + '</td><td>' + (d.firstIn || '—') + '</td><td>' + (d.lastOut || '—') + '</td><td>' + minsAr(d.mins) + '</td><td>' + esc(d.sites.join('، ')) + '</td><td>' + note.join(' · ') + '</td></tr>';
        }).join('') + '</table>';
    }).join('');
  }
  h += '<div class="muted" style="margin-top:16px;border-top:1px solid var(--line);padding-top:8px">التسجيل بيتم من الآب بصورة سيلفي وتحديد الموقع، والوقت من سيرفر جوجل مش من الموبايل.</div></div>';
  return h;
}
function attLeaveSum(e) {
  var t = Object.keys(e.leaves || {}).map(function (k) { return LEAVE_TYPES[k] + ' ' + e.leaves[k]; });
  return t.length ? t.join('، ') : '—';
}
/** ملف Excel: ورقة ملخص، وورقة تفاصيل كل يوم. */
function attXlsx(r) {
  var hrs = function (m) { return +(m / 60).toFixed(2); };
  var sum = [['تقرير الحضور والانصراف — المرمم المصري'], ['من ' + fmtD(r.from) + ' إلى ' + fmtD(r.to)], [],
    ['الموظف', 'الإيميل', 'الإدارة', 'المشروع', 'أيام العمل', 'حضر', 'غاب', 'أيام تأخير', 'التأخير (دقيقة)', 'انصراف بدري (دقيقة)', 'الساعات', 'ما سجّلش انصراف', 'اشتغل في إجازة', 'أيام إجازة', 'تفاصيل الإجازات']];
  var det = [['الموظف', 'التاريخ', 'اليوم', 'حضور', 'انصراف', 'الساعات', 'تأخير (دقيقة)', 'انصراف بدري (دقيقة)', 'الموقع', 'ملاحظة']];
  r.employees.forEach(function (e) {
    var u = staffOf(e.email) || { departments: [], projects: [] };
    sum.push([e.name, e.email, u.departments.map(deptName).join('، '), u.projects.map(function (p) { return p.name; }).join('، '), e.workDays, e.present, e.absent, e.lateDays, e.lateMins, e.earlyMins, hrs(e.mins), e.missingOut || 0, e.extraDays || 0, e.leaveDays || 0, attLeaveSum(e).replace('—', '')]);
    e.days.forEach(function (d) {
      det.push([e.name, d.date, d.dow, d.firstIn || '', d.lastOut || '', hrs(d.mins || 0), d.late || 0, d.early || 0, d.sites.join(' / '),
        [d.leave ? attDayLeave(d) : d.leaveBack ? attBackLabel(d) : d.holiday ? (d.present ? 'اشتغل في إجازة رسمية' : 'إجازة رسمية') : d.weekend ? (d.present ? 'اشتغل في إجازة' : 'إجازة') : '', d.absent ? 'غياب' : '', d.missingOut ? 'ما سجّلش انصراف' : d.fixed ? 'الانصراف صحّحته الموارد البشرية' : ''].filter(Boolean).join(' · ')]);
    });
  });
  return xlsxBlob([{ name: 'الملخص', rows: sum, heads: [0, 3], widths: [26, 30, 24, 28, 11, 9, 9, 11, 15, 18, 10, 16, 15, 11, 26] }, { name: 'التفاصيل', rows: det, heads: [0], widths: [26, 12, 11, 9, 9, 10, 14, 18, 30, 24] }]);
}

// ---------- المواقع ----------
function attSites() {
  var ad = A.admin, h = '';
  if (A.edit && A.edit.kind === 'site') {
    var s = A.edit.v;
    h += '<div class="card"><h3>' + (s.id ? 'تعديل موقع' : 'موقع جديد') + '</h3>' +
      '<label>اسم الموقع</label><input id="as_name" value="' + esc(s.name || '') + '" placeholder="مثلًا: المركز الثقافي الروسي — الإسكندرية">' +
      '<label style="margin-top:8px;display:block">الإحداثيات</label><input id="as_ll" dir="ltr" value="' + (s.lat != null && s.lat !== '' ? s.lat + ', ' + s.lng : '') + '" placeholder="31.2001, 29.9187  أو  رابط Google Maps">' +
      '<div class="muted">انسخ الإحداثيات من Google Maps (اضغط مطوّل على المكان)، أو الصق الرابط، أو قف في الموقع ودوس «مكاني الحالي».</div>' +
      '<button class="btn ghost small" style="margin-top:6px" onclick="attSiteHere()">📍 مكاني الحالي</button>' +
      '<label style="margin-top:8px;display:block">نصف قطر النطاق (متر)</label><input id="as_r" type="number" inputmode="numeric" value="' + (s.radius || 150) + '">' +
      '<div class="muted">المسافة المسموح للموظف يسجّل منها حوالين النقطة. 100 – 200 متر مناسب لأغلب المواقع.</div>' +
      '<label style="margin-top:8px;display:block">مواعيد الدوام في الموقع ده</label><div class="row" style="gap:8px"><label class="grow">من<input id="as_t1" type="time" value="' + esc(s.start || '') + '"></label><label class="grow">لـ<input id="as_t2" type="time" value="' + esc(s.end || '') + '"></label></div>' +
      '<div class="muted">سيبهم فاضيين علشان الموقع ياخد مواعيد الشركة (' + esc(ad.settings.start) + ' لـ ' + esc(ad.settings.end) + '). الموظف بيتحاسب على مواعيد الموقع اللي سجّل فيه أول حضور في اليوم. أفراد الأمن بيفضلوا على شيفتاتهم.</div>' +
      (s.id ? '<label style="margin-top:8px;display:block">لو غيّرت المواعيد: تبدأ من يوم</label><input id="as_hf" type="date" value="' + esc(s.from || '') + '"><div class="muted">الأيام اللي قبل التاريخ ده بتفضل على المواعيد القديمة. فاضي = من النهارده.' + (s.from ? ' آخر تغيير من ' + esc(s.from) + '، وقبله ' + (s.prevStart ? esc(s.prevStart) + ' لـ ' + esc(s.prevEnd) : 'مواعيد الشركة') + '.' : '') + '</div>' : '') +
      '<label class="row" style="margin-top:8px"><input id="as_act" type="checkbox" style="width:auto" ' + (s.active !== false ? 'checked' : '') + '> الموقع شغال</label>' +
      '<label class="row" style="margin-top:8px"><input id="as_hq" type="checkbox" style="width:auto" ' + (s.hq ? 'checked' : '') + ' onchange="$(\'as_projBox\').classList.toggle(\'hide\',this.checked)"> ده مقر الشركة (مكان بصمة بس، مش موقع مشروع)</label>' +
      '<div id="as_projBox"' + (s.hq ? ' class="hide"' : '') + '><label style="margin-top:8px;display:block">مشروع التوثيق المربوط بالموقع</label><select id="as_proj" disabled><option value="">بيتحمّل…</option></select>' +
      '<div class="muted">كل موقع هنا بيبقى مشروع لوحده في التطبيق. غيّر الربط بس لو الموقع ليه توثيق قديم متسجل باسم مختلف.</div></div>' +
      '<div class="row" style="margin-top:12px">' + (hrP('site', 2) ? '<button class="btn grow" onclick="attSaveSite()">حفظ</button>' : '') + '<button class="btn ghost" onclick="A.edit=null;attRR()">إلغاء</button></div></div>';
  } else if (hrP('site', 2)) h += '<button class="btn block big" onclick="A.edit={kind:\'site\',v:{}};attRR()">+ موقع جديد</button>';
  if (!ad.sites.length) h += '<div class="empty">لسه مفيش مواقع.</div>';
  ad.sites.forEach(function (s, i) {
    h += '<div class="list-item" onclick="A.edit={kind:\'site\',v:Object.assign({},A.admin.sites[' + i + '])};attRR();window.scrollTo(0,0)"><div class="grow"><b>' + esc(s.name) + '</b><div class="muted" dir="ltr" style="text-align:right">' +
      (attOkLL(s.lat, s.lng) ? (+s.lat).toFixed(5) + ', ' + (+s.lng).toFixed(5) : '⚠ الإحداثيات ناقصة') + '</div></div>' + (s.hq ? '<span class="chip code">مقر الشركة</span>' : '') + (s.start ? '<span class="chip">' + esc(s.start) + ' – ' + esc(s.end) + '</span>' : '') + '<span class="chip">' + s.radius + ' م</span>' + (s.active === false ? '<span class="chip stage-during">موقوف</span>' : '') +
      '<a class="btn ghost small" target="_blank" onclick="event.stopPropagation()" href="https://www.google.com/maps?q=' + s.lat + ',' + s.lng + '">خريطة</a></div>';
  });
  $('attBody').innerHTML = h;
  if ($('as_proj')) attSiteProj(A.edit.v);
}
/** مشروعات الدرايف اللي ينفع تتربط بالموقع ده: بتاعه، أو اللي مالهاش موقع. */
function attSiteProj(s) {
  ATT.call('siteProjects').then(function (l) {
    var el = $('as_proj'); if (!el || !A.edit || A.edit.v !== s) return;
    var mine = l.some(function (p) { return p.id === s.project; });
    el.innerHTML = (mine ? '' : '<option value="">تلقائي: باسم الموقع</option>') + l.filter(function (p) { return p.id === s.project || !p.siteId; }).map(function (p) {
      return '<option class="nt" value="' + esc(p.id) + '"' + (p.id === s.project ? ' selected' : '') + '>' + esc(p.name) + (p.building ? ' — ' + esc(p.building) : '') + '</option>';
    }).join('');
    el.disabled = false;
  }).catch(function () { var el = $('as_proj'); if (el) el.innerHTML = '<option value="">مش متاح دلوقتي</option>'; });
}
/** بيقرا الإحداثيات من أرقام أو لينك خرايط. {bad: رسالة} لو اللينك مش محدد مكان واحد، وnull لو مش مقري. */
function attParseLL(t) {
  t = String(t || ''); try { t = decodeURIComponent(t); } catch (e) { }
  var N = '(-?\\d+\\.\\d+)', m, pins = {};
  // الدبوس !3d…!4d هو المكان نفسه. الرقم اللي بعد @ وسط الشاشة بس، وممكن يبعد مئات الأمتار
  (t.match(/!3d-?\d+\.\d+!4d-?\d+\.\d+/g) || []).forEach(function (x) { pins[x] = 1; });
  pins = Object.keys(pins);
  if (pins.length > 1) return { bad: 'اللينك ده فيه أكتر من مكان. افتح مكان الموقع لوحده في Google Maps وانسخ الأرقام بتاعته.' };
  m = pins.length ? new RegExp('!3d' + N + '!4d' + N).exec(pins[0])
    : new RegExp('[?&](?:q|query)=(?:loc:)?' + N + ',[\\s+]*' + N).exec(t) || new RegExp('/(?:place|search)/' + N + ',[\\s+]*' + N).exec(t);
  if (!m && (/@-?\d+\.\d+,/.test(t) || /[?&]ll=/.test(t))) return { bad: 'اللينك ده فيه وسط الخريطة بس، مش مكان الدبوس، فالنقطة ممكن تطلع غلط. اضغط مطوّل على المكان نفسه في Google Maps لحد ما الدبوس يظهر، وانسخ الأرقام اللي بتظهر والصقها هنا.' };
  m = m || /(-?\d{1,2}\.\d+)\s*[,،\s]\s*(-?\d{1,3}\.\d+)/.exec(t);
  return m ? { lat: +m[1], lng: +m[2] } : null;
}
var ATT_SITE_ACC = 30, ATT_SITE_MOVE = 100; // متر: أسوأ دقة لـ«مكاني الحالي»، والمسافة اللي بنسأل بعدها قبل ما النقطة تتحرك
function attSiteHere() {
  busy('بحدد مكانك…');
  attGetPos().then(function (p) {
    done();
    if (p.acc > ATT_SITE_ACC) return alert('الدقة ±' + p.acc + ' متر، ونقطة الموقع محتاجة ' + ATT_SITE_ACC + ' متر أو أقل. النقطة ما اتغيرتش.\n\nاطلع في مكان مفتوح واستنى دقيقة وجرّب تاني، أو انسخ الإحداثيات من Google Maps.');
    if (!$('as_ll')) return;
    $('as_ll').value = p.lat.toFixed(6) + ', ' + p.lng.toFixed(6);
    toast('اتحدد مكانك بدقة ±' + p.acc + ' متر', 4000);
  }).catch(function (e) { done(); alert(e.message); });
}
function attSaveSite() {
  var v = A.edit.v, was = v.id && attOkLL(v.lat, v.lng) ? { lat: +v.lat, lng: +v.lng } : null, txt = $('as_ll').value.trim();
  var keep = !!was && txt === v.lat + ', ' + v.lng; // النقطة ما اتلمستش: السيرفر يسيب المتسجّل عنده زي ما هو
  var ll = keep ? was : attParseLL(txt);
  if (ll && ll.bad) return alert(ll.bad);
  if (!ll) return alert('مش قادر أقرا الإحداثيات. اكتبها كده: 31.2001, 29.9187');
  var mv = was && !keep ? attDistance(was.lat, was.lng, ll.lat, ll.lng) : 0;
  if (mv > ATT_SITE_MOVE && !confirm('نقطة الموقع هتتحرك ' + mv + ' متر عن المكان المتسجّل، والبصمة هتبقى من المكان الجديد بس.\n\nمتأكد إن النقطة الجديدة صح؟')) return;
  var s = Object.assign({}, v, { keepPoint: keep, name: $('as_name').value, lat: ll.lat, lng: ll.lng, radius: +$('as_r').value, active: $('as_act').checked, start: $('as_t1').value, end: $('as_t2').value, hoursFrom: $('as_hf') ? $('as_hf').value : '', hq: $('as_hq').checked });
  if (!s.hq && !$('as_proj').disabled) s.project = $('as_proj').value;
  busy('بحفظ الموقع…');
  ATT.call('saveSite', { site: s }).then(function (sites) { A.admin.sites = sites; S.projectsLoaded = false; A.edit = null; done(); toast('✔ اتحفظ'); attLoadMeQuiet(); attRR(); }).catch(fail);
}
function attLoadMeQuiet() { ATT.call('me').then(function (me) { A.me = me; }).catch(function () { }); }

// ---------- الموظفين ----------
function attEmps() {
  var ad = A.admin, h = hrTabs();
  if (A.edit && A.edit.kind === 'acc') { // حساب مش في قايمة الحضور (معفي من البصمة مثلًا)
    h += '<div class="card"><div class="row"><h3 class="grow nt" style="margin:0">' + esc(A.edit.v.name) + '</h3><button class="btn ghost small" onclick="A.edit=null;attRR()">قفل</button></div><div id="empPnl"></div></div>' + attLastCard(A.edit.v.email, A.edit.v.name);
  } else if (A.edit && A.edit.kind === 'emp') {
    var e = A.edit.v;
    if (A.edit.existing) h += '<div class="card"><div class="row"><div class="grow"><h2 class="nt" style="margin:0">' + esc(e.name) + '</h2><div class="muted" dir="ltr" style="text-align:right">' + esc(e.email) + '</div></div><button class="btn ghost small" onclick="A.edit=null;attRR()">قفل</button></div><div id="empPnl"></div></div>' + attLastCard(e.email, e.name) + attDevCard(e.email);
    if (hrP('set')) h += '<div class="card"><h3>' + (A.edit.existing ? 'بيانات الحضور والإجازات' : 'موظف جديد') + '</h3>' +
      '<label>الاسم</label><input id="ae_name" value="' + esc(e.name || '') + '">' +
      '<label style="margin-top:8px;display:block">الإيميل</label><input id="ae_email" type="email" dir="ltr" value="' + esc(e.email || '') + '" ' + (A.edit.existing ? 'disabled' : '') + ' placeholder="name@egyrestorer.com">' +
      '<label style="margin-top:8px;display:block">رصيد الإجازة السنوي (أيام)</label><input id="ae_annual" type="number" inputmode="numeric" value="' + (e.annual === '' || e.annual == null ? '' : e.annual) + '" placeholder="الافتراضي: ' + attYearSt(ad.settings, A.me.now.date.slice(0, 4)).annualDays + '">' +
      '<div class="muted">سيبه فاضي علشان ياخد الرصيد الافتراضي من الإعدادات.</div>' +
      '<label style="margin-top:8px;display:block">عدد ساعات العمل في اليوم</label><input id="ae_hours" inputmode="decimal" value="' + esc(e.hours || '') + '" placeholder="مواعيد الشركة: ' + attDayMins(null, ad.settings) / 60 + '">' +
      '<div class="muted">سيبه فاضي لو الموظف على مواعيد الشركة. اكتب رقم بس للحالات الاستثنائية، زي 8.</div>' + (A.edit.existing ? attHoursNote(e) : '') +
      (!attIsGuard(e.email) && !(A.edit.existing && e.shift) ? '<div class="muted" style="margin-top:8px">الشيفتات لأفراد الأمن بس (المسمى فيه «أمن» زي «فرد أمن»). أي وقت زيادة بيتحسب إضافي.</div>' :
      '<label style="margin-top:8px;display:block">الشيفت</label><select id="ae_shift"><option value="">عادي — مواعيد الشركة</option>' +
      Object.keys(SHIFTS).map(function (k) { return '<option value="' + k + '"' + (e.shift === k ? ' selected' : '') + '>' + SHIFTS[k].label + '</option>'; }).join('') + '</select>' +
      '<div class="muted">لأفراد الأمن: الشيفت 12 ساعة، والتأخير بيتحسب من بدايته. المسائي: بصمة الصبح بتقفل شيفت الليلة اللي فاتت.</div>' +
      (!attIsGuard(e.email) ? '<div class="alert warn" style="margin-top:8px">مسماه مش «فرد أمن»، بس عليه شيفت. الشيفت بيفضل زي ما هو لحد ما تختار «عادي» وتأكد.</div>' : '') +
      (A.edit.existing ? '<label style="margin-top:8px;display:block">لو غيّرت الشيفت: يبدأ من يوم</label><input id="ae_sfrom" type="date" min="' + esc(A.me.now.date) + '" value="' + esc(e.shiftFrom && e.shiftFrom > A.me.now.date ? e.shiftFrom : '') + '">' +
        '<div class="muted">التغيير بيبدأ من النهارده أو بعده بس، والأيام اللي فاتت بتفضل محسوبة على الشيفت اللي كان وقتها. لو سبته فاضي، التغيير بيبدأ من النهارده.' + (e.shiftFrom ? ' آخر تغيير: من ' + esc(e.shiftFrom) + '، وقبله كان ' + attShiftName(attShiftOn(e, attDateAdd(e.shiftFrom, -1))) + '.' : '') + '</div>' : '')) +
      (A.edit.existing && hrAdmin() ? '<div class="acc-box" style="margin-top:8px"><b>الصورة المرجعية لمقارنة الوش</b>' +
        (e.faceRef ? '<div style="text-align:center;margin-top:6px"><img class="att-selfie" data-sid="' + esc(e.faceRef) + '" alt=""></div>' : '<div class="muted">لسه ما اتسجّلتش. من غيرها بصماته بتتسجّل «الوش ما اتقارنش».</div>') + attFacePendHtml(e) +
        '<label class="row" style="margin-top:8px"><input id="ae_facecons" type="checkbox" style="width:auto"> الموظف وافق على حفظ صورته</label>' +
        '<label class="btn ghost block" style="margin:6px 0 0">📷 <span>' + (e.faceRef ? 'غيّر الصورة' : 'صوّر الموظف أو اختار صورته') + '</span><input type="file" accept="image/*" class="hide" onclick="return attFaceConsent()" onchange="attFaceRefPick(this)"></label>' +
        '<div class="muted">وش الموظف من قدام وواضح، في إضاءة كويسة، من غير نضارة شمس. كل سيلفي بعد كده بيتقارن بالصورة دي عن طريق خدمة Amazon، فلازم موافقة الموظف.</div></div>' : '') +
      (!hrAdmin() ? '' : '<label class="row" style="margin-top:8px"><input id="ae_noface" type="checkbox" style="width:auto" ' + (e.noFace ? 'checked' : '') + '> من غير فحص الوش (البصمة تتقبل من غير مقارنة)</label>') +
      '<label class="row" style="margin-top:8px"><input id="ae_act" type="checkbox" style="width:auto" ' + (e.active !== false ? 'checked' : '') + '> شغال (لو اتشال، ما يقدرش يسجّل)</label>' +
      '<div class="row" style="margin-top:12px">' + (hrP('set', 2) ? '<button class="btn grow" onclick="attSaveEmp()">حفظ</button>' : '') + '<button class="btn ghost" onclick="A.edit=null;attRR()">إلغاء</button></div></div>';
  } else if (A.bulk) {
    h += '<div class="card"><h3>إضافة موظفين كتير مرة واحدة</h3><div class="muted">كل موظف في سطر: الاسم، وبعدين فاصلة، وبعدين الإيميل. كلهم هيتسجلوا «موظف»، وتقدر تعدّل أي حد بعدين.</div>' +
      '<textarea id="ae_bulk" rows="8" dir="auto" placeholder="أحمد محمد، ahmed@egyrestorer.com&#10;محمود علي، mahmoud@egyrestorer.com"></textarea>' +
      '<div class="row" style="margin-top:10px"><button class="btn grow" onclick="attBulkSave()">إضافة</button><button class="btn ghost" onclick="A.bulk=false;attRR()">إلغاء</button></div></div>';
  } else if (hrP('set', 2)) {
    h += '<div class="row" style="margin-bottom:12px"><button class="btn grow" onclick="A.edit={kind:\'emp\',v:{}};attRR()">+ موظف</button><button class="btn secondary" onclick="A.bulk=true;attRR()">+ كذا موظف</button></div>';
  }
  h += '<div class="card" id="empFlt">' + fltHtml(A.empF, 'A.empF', 'attEmpList()') + '</div><div id="empList"></div>';
  $('attBody').innerHTML = h;
  attEmpList();
  attPnl();
  if (A.edit && A.edit.v && (A.edit.v.faceRef || A.edit.v.facePend)) attLoadPhotos();
  if (!STAFF.list) staffLoad().then(function () { if ($('empList')) { var typing = $('empFlt').contains(document.activeElement); $('empFlt').innerHTML = fltHtml(A.empF, 'A.empF', 'attEmpList()'); if (typing) { var q = $('empFlt').querySelector('input'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); } attEmpList(); if (!canPanel()) attPnl(); } });
}
/** آخر يوم عمل للموظف، أو ''. */
function attLastOf(email) { return A.admin && A.admin.lasts && A.admin.lasts[email] || ''; }
/** آخر يوم عمل لمدير الموارد البشرية والمالك بس، حتى لو «إعدادات الحضور» مفتوحة لموظف الموارد البشرية. */
function attLastMay() { return isSuper() || hrAdmin() && hrP('set', 2); }
/** كارت آخر يوم عمل في ملف الموظف. السيرفر القديم ما بيرجّعش lasts، فالكارت ما يظهرش معاه. */
function attLastCard(email, name) {
  var u = staffOf(email);
  if (!attLastMay() || !A.admin.lasts || u && u.is_super_admin) return '';
  var v = attLastOf(email), q = "'" + jsArg(email) + "','" + jsArg(name || email) + "'";
  setTimeout(attExitLoad, 0);
  return '<div class="card"><h3>آخر يوم عمل</h3>' + (v ? '<div class="alert warn" style="margin-top:0"><span>آخر يوم عمل متسجّل</span>: <b>' + fmtD(v) + '</b></div>' : '') +
    '<div id="ae_exit" data-em="' + esc(email) + '" data-nm="' + esc(name || email) + '">' + attExitHtml(email, name) + '</div>' +
    '<div class="muted">لو الموظف ساب الشغل: الحضور والغياب والمرتب بيقفوا بعد اليوم ده، والمرتب بيتحسب لحده. تاني يوم الساعة 12 الضهر حسابه بيتقفل وبيتشال من المشروعات. سيبه فاضي لو لسه شغال.</div><input id="ae_last" type="date" aria-label="آخر يوم عمل" value="' + esc(v) + '">' +
    '<div class="row" style="margin-top:10px"><button class="btn grow" onclick="attSaveLast(' + q + ')">حفظ آخر يوم عمل</button>' + (v || attExitOf(email) ? '<button class="btn ghost" onclick="$(\'ae_last\').value=\'\';attSaveLast(' + q + ')">لسه شغال</button>' : '') + '</div></div>';
}
/** حالة قفل الحسابات من قاعدة البيانات (staff_exit_list في phase32). بتتجاب مرة مع كل تحميل للشاشة. */
var EXIT = { of: null, by: null, on: false, err: false };
function attExitOf(email) { return EXIT.by && EXIT.by[String(email).toLowerCase()] || null; }
function attExitLoad() {
  if (EXIT.of === A.admin) return;
  var ad = EXIT.of = A.admin; EXIT.by = null; EXIT.err = false;
  staffLoad().then(function () { return SB.rpc('staff_exit_list'); }).then(function (r) { if (EXIT.of !== ad) return; EXIT.on = r.on; EXIT.by = {}; r.rows.forEach(function (x) { EXIT.by[x.email] = x; }); }, function () { if (EXIT.of === ad) EXIT.err = true; })
    .then(function () { var el = $('ae_exit'); if (el && EXIT.of === ad) el.innerHTML = attExitHtml(el.getAttribute('data-em'), el.getAttribute('data-nm')); });
}
/** الحساب بيتقفل 12 الضهر بعد آخر يوم. */
function attExitDue(d) { return attDateAdd(d, 1) + ' 12:00' <= A.me.now.date + ' ' + A.me.now.time; }
function attExitHtml(email, name) {
  var v = attLastOf(email), x = attExitOf(email), al = function (t, w) { return '<div class="alert' + (w ? ' warn' : '') + '">' + t + '</div>'; };
  if (EXIT.of !== A.admin || !EXIT.by && !EXIT.err) return v ? '<div class="muted">بحمّل حالة الحساب…</div>' : '';
  if (EXIT.err) return al('حالة قفل الحساب مش متاحة دلوقتي.', true);
  var again = '<div class="row" style="margin-top:8px"><button class="btn small" onclick="$(\'ae_last\').value=\'' + esc(v) + '\';attSaveLast(\'' + jsArg(email) + '\',\'' + jsArg(name || email) + '\')">تأكيد التاريخ ده</button></div>';
  if (v && !x) {
    if (!staffOf(email)) return '';
    return al(attExitDue(v) ? '<span>التاريخ ده متسجّل من قبل القفل التلقائي، والحساب مش هيتقفل لوحده.</span> <span>لو التاريخ صح أكّده، وبعدها المالك يوافق على القفل.</span>' + again : '<span>الحساب مش هيتقفل لوحده: التاريخ ده مش متسجّل في قاعدة البيانات.</span>' + again, true);
  }
  if (!x) return '';
  if (v !== x.last) return al('<span>التاريخ في الحضور غير التاريخ اللي بيقفل الحساب</span> (<b>' + fmtD(x.last) + '</b>). <span>سجّل التاريخ الصح تاني.</span>' + (v ? again : ''), true);
  if (x.state === 'done') return al('<span>الحساب مقفول من يوم</span> <b>' + fmtD(x.ran || x.closes) + '</b> <span>واتشال من المشروعات.</span>');
  if (x.state === 'hold') return al('<span>مستني موافقة المالك على القفل.</span> ' + (x.active ? '<span>الحساب لسه مفتوح.</span>' : '<span>الحساب موقوف أصلًا.</span>') + (isSuper() ? '<div class="row" style="margin-top:8px"><button class="btn small" onclick="attExitOk(\'' + jsArg(email) + '\',\'' + jsArg(name || email) + '\')">موافق، اقفل الحساب</button></div>' : ''), true);
  if (!x.active) return al('<span>الحساب موقوف أصلًا.</span> <span>هيتشال من المشروعات يوم</span> <b>' + fmtD(x.closes) + '</b> <span>الساعة 12 الضهر.</span>' + (EXIT.on ? '' : ' <span>القفل التلقائي لسه مش شغّال.</span>'), !EXIT.on);
  return al('<span>الحساب هيتقفل يوم</span> <b>' + fmtD(x.closes) + '</b> <span>الساعة 12 الضهر، ويتشال من المشروعات.</span>' + (EXIT.on ? '' : ' <span>القفل التلقائي لسه مش شغّال.</span>') + (x.failed ? ' <b>آخر محاولة قفل وقعت. هيجرّب تاني كل ساعة.</b>' : ''), !EXIT.on || x.failed);
}
/** سطور رسالة التأكيد: إيه اللي هيحصل، ومين هيتأثر. i = رد lastInfo. */
function attExitLines(i, d, name) {
  var L = [name], ls = function (t, a) { if (a && a.length) L.push(t + ': ' + a.join('، ')); };
  L.push(d ? 'مفيش حضور ولا غياب ولا مرتب بعد اليوم ده، والبصمة هتقف بعده.' : 'الموظف هيرجع يتحسب عادي، والأيام اللي ما حضرهاش بعد التاريخ القديم هتتحسب غياب.');
  if (i.none) return L;
  if (i.back) { L.push(i.stays ? 'الحساب هيفضل موقوف زي ما كان.' : 'الحساب هيتفتح تاني.'); ls('هيرجع للمشروعات اللي مكانه فيها فاضي', i.back_projects); }
  if (!d) return L;
  if (i.state === 'done' && !i.back) { L.push('الحساب مقفول وهيفضل مقفول.'); return L; }
  if (i.active === false && !i.back) L.push('الحساب موقوف أصلًا.');
  if (i.hold) L.push('التاريخ فات من قبل القفل التلقائي: الحساب هيستنى موافقة المالك.');
  else if (i.due) L.push(i.on ? i.active === false && (!i.back || i.stays) ? '⚠ الميعاد فات: هيتشال من المشروعات دلوقتي على طول.' : '⚠ الميعاد فات: الحساب هيتقفل دلوقتي على طول.' : 'الميعاد فات: الحساب هيتقفل أول ما القفل التلقائي يشتغل.');
  else L.push((i.active === false && (!i.back || i.stays) ? 'هيتشال من المشروعات يوم ' : 'الحساب هيتقفل يوم ') + fmtD(i.closes) + ' الساعة 12 الضهر.');
  ls('هيتشال من المشروعات', i.projects);
  if (i.manager && i.manager.length) L.push('⚠ مدير مشروع: ' + i.manager.join('، ') + '. لازم مدير جديد، وإلا تنبيه العمالة الناقصة هيقف.');
  ls('⚠ رئيس إدارة', i.heads); ls('⚠ مسؤول العمالة', i.labor); ls('⚠ مسؤول السيفتي', i.safety); ls('⚠ المدير المباشر لـ', i.leads);
  if (i.waits) L.push('⚠ طلبات إجازة مستنية رده: ' + i.waits);
  if (i.assets) L.push('⚠ عهد لسه معاه: ' + i.assets);
  if (i.advances) L.push('⚠ سلف مفتوحة: ' + i.advances);
  return L;
}
function attExitDone() { A.day = null; SH.data = null; A.rep = null; LV.data = null; EXIT.of = null; ACC.users = null; SEC.people = null; STAFF.list = null; return staffLoad(); }
function attSaveLast(email, name) {
  var d = $('ae_last').value, x = attExitOf(email);
  if (d === attLastOf(email) && (!EXIT.by || (x ? x.last : '') === d || !d && !x)) return toast('مفيش تغيير.', 2500);
  busy('بحمّل…');
  ATT.call('lastInfo', { email: email, date: d }).then(function (i) {
    done();
    return askBox({ icon: 'warn', title: d ? 'آخر يوم عمل ' + fmtD(d) + '؟' : 'تشيل آخر يوم عمل؟', text: attExitLines(i, d, name).join('\n'), ok: 'حفظ', cancel: 'رجوع', warn: true });
  }).then(function (y) {
    if (!y) return; busy('بحفظ…');
    return ATT.call('saveLast', { email: email, date: d }).then(function (r) {
      A.admin.employees = r.employees; A.admin.lasts = r.lasts; if (A.edit && A.edit.kind === 'emp') { var e = r.employees.filter(function (z) { return z.email === email; })[0]; if (e) A.edit.v = Object.assign({}, e); }
      var z = r.exit || {}, miss = z.missed && z.missed.length;
      return attExitDone().then(function () { done(); toast(z.closed ? '✔ اتحفظ، والحساب اتقفل' : z.state === 'hold' ? '✔ اتحفظ. مستني موافقة المالك' : miss ? '✔ اتحفظ. فيه أدوار ما رجعتش، والتفاصيل في الإشعارات' : '✔ اتحفظ', miss ? 5000 : 3000); attRR(); });
    });
  }).catch(function (e) { EXIT.of = null; fail(e); attExitLoad(); });
}
/** المالك بيوافق على قفل حساب تاريخه كان فايت من قبل القفل التلقائي. */
function attExitOk(email, name) {
  var x = attExitOf(email); if (!x) return;
  askBox({ icon: 'warn', title: 'تقفل الحساب؟', text: name + '\nآخر يوم عمل ' + fmtD(x.last) + '\nالحساب هيتقفل دلوقتي ويتشال من المشروعات. لو التاريخ اتشال بعدين، كله بيرجع.', ok: 'اقفل الحساب', cancel: 'رجوع', warn: true }).then(function (y) {
    if (!y) return; busy('بحفظ…');
    SB.rpc('staff_exit_approve', { p_email: email, p_date: x.last }).then(attExitDone).then(function () { done(); toast('✔ الحساب اتقفل', 3000); attRR(); }).catch(fail);
  });
}
function attPnl() {
  var el = $('empPnl'), e = A.edit; if (!el) return;
  if (!canPanel()) { el.innerHTML = '<div class="acc-box"><b>الوظيفة والمشاريع</b>' + (staffLine(e.v.email) || '<div class="muted">—</div>') + '<div class="muted">يحددهم الـ Super Admin ورئيس القطاع.</div>' + pnlInfoHtml(staffOf(e.v.email)) + '</div>'; return; }
  if ((!canProj() || SEC.people) && (!isSuper() || ACC.users) && (!canPos() || STAFF.list)) { el.innerHTML = pnlHtml(e.v.email); return; }
  el.innerHTML = '<div class="muted">بيتحمّل…</div>';
  Promise.all([isSuper() ? SB.rpc('admin_users') : null, pnlLoad()]).then(function (r) { if (r[0]) ACC.users = r[0]; if ($('empPnl') && A.edit === e) $('empPnl').innerHTML = pnlHtml(e.v.email); }).catch(fail);
}
function attDevOf(email) { return (A.admin && A.admin.devices || []).filter(function (d) { return d.email === email; })[0] || null; }
function attDevChip(email) { var d = attDevOf(email); return (!d ? '' : d.pend ? '<span class="chip warn">طلب جهاز جديد</span>' : d.has ? '<span class="chip">📱 ' + esc(d.devName || 'جهاز') + '</span>' : '') +
  (!d ? '' : d.pcPend ? '<span class="chip warn">طلب ربط كمبيوتر</span>' : d.hasPc ? '<span class="chip">🖥 ' + esc(d.pcName || 'كمبيوتر') + '</span>' : ''); }
/** مسؤول ربط الكمبيوتر (السيرفر بيحدده). */
function pcBoss() { return !!(A.admin && A.admin.pcBoss || A.me && A.me.pcBoss); }
/** كارت الكمبيوتر المربوط (من غير تسجيل حضور): الموافقة والفك لمسؤول ربط الكمبيوتر بس. */
function attPcCard(d, q) {
  if (!d || !d.hasPc && !d.pcPend) return '';
  var sup = pcBoss();
  return '<div class="card"><h3>🖥 الكمبيوتر (من غير تسجيل حضور)</h3>' + (d.hasPc ? '<div>🖥 <b>' + esc(d.pcName || 'كمبيوتر') + '</b> <span class="muted">مربوط من ' + esc(d.pcSince) + '</span></div>' : '') +
    (d.pcPend ? '<div class="alert warn" style="margin-top:8px">بيطلب يربط كمبيوتر: <b>' + esc(d.pcPendName || 'كمبيوتر') + '</b> (' + esc(d.pcPendAt) + ')</div>' +
      (sup ? '<div class="row"><button class="btn grow" onclick="attDevAct(\'devPcApprove\',' + q + ')">موافقة على الكمبيوتر</button><button class="btn ghost" onclick="attDevAct(\'devPcReject\',' + q + ')">رفض</button></div>' : '<div class="muted">بيوافق عليه مسؤول ربط الكمبيوتر.</div>') : '') +
    (d.hasPc && sup ? '<button class="btn secondary block" style="margin-top:8px" onclick="attDevAct(\'devPcReset\',' + q + ')">فك ربط الكمبيوتر</button>' : '') + '</div>';
}
/** كارت الجهاز جوه ملف الموظف. */
function attDevCard(email) {
  if (!hrP('dev')) return '';
  var d = attDevOf(email), q = "'" + jsArg(email) + "'", can = hrP('dev', 2);
  if (!d || !d.has && !d.pend) return '<div class="card"><h3>الجهاز</h3><div class="muted">لسه مالوش جهاز مسجّل. أول جهاز يدخل منه هيتسجّل جهازه.</div></div>' + attPcCard(d, q);
  return '<div class="card"><h3>الجهاز</h3>' + (d.has ? '<div>📱 <b>' + esc(d.devName || 'جهاز') + '</b> <span class="muted">مسجّل من ' + esc(d.since) + '</span></div>' : '<div class="muted">الربط اتفك. أول جهاز يدخل منه هيتسجّل.</div>') +
    (d.pend ? '<div class="alert warn" style="margin-top:8px">بيطلب ينقل حسابه لجهاز جديد: <b>' + esc(d.pendName || 'جهاز') + '</b> (' + esc(d.pendAt) + ')</div>' + (can ? '<div class="row"><button class="btn grow" onclick="attDevAct(\'devApprove\',' + q + ')">موافقة على الجهاز الجديد</button><button class="btn ghost" onclick="attDevAct(\'devReject\',' + q + ')">رفض</button></div>' : '') : '') +
    (d.has && can ? '<button class="btn secondary block" style="margin-top:8px" onclick="attDevAct(\'devReset\',' + q + ')">فك ربط الجهاز</button><div class="muted">بعد فك الربط، أول جهاز يدخل منه الموظف هيتسجّل جهازه.</div>' : '') + '</div>' + attPcCard(d, q);
}
var DEV_ASK = {
  devApprove: ['توافق على الجهاز الجديد؟', 'الجهاز الجديد هيشتغل، والقديم هيتقفل. وافق بس لو متأكد إنه موبايل الموظف نفسه.', 'موافقة'],
  devReject: ['ترفض طلب تغيير الموبايل؟', 'الموبايل القديم هيفضل هو المسجّل، والموظف هيوصله إن الطلب اترفض.', 'رفض'],
  devReset: ['تفك ربط الجهاز؟', 'الموظف هيقدر يدخل من أول جهاز يفتح منه بعد كده.', 'فك الربط'],
  devPcApprove: ['توافق على ربط الكمبيوتر؟', 'الموظف هيقدر يستخدم التطبيق من الكمبيوتر ده، من غير تسجيل حضور أو انصراف. الموبايل هيفضل زي ما هو.', 'موافقة'],
  devPcReject: ['ترفض ربط الكمبيوتر؟', 'التطبيق هيفضل مقفول على الكمبيوتر ده، والموظف هيوصله إن الطلب اترفض.', 'رفض'],
  devPcReset: ['تفك ربط الكمبيوتر؟', 'التطبيق هيتقفل على الكمبيوتر ده، ومحتاج طلب جديد علشان يتربط تاني.', 'فك الربط']
};
function attDevPendOf(d) { return d.pend || pcBoss() && d.pcPend; }
function attDevAct(act, email) {
  var t = DEV_ASK[act];
  askBox({ icon: 'lock', title: t[0], text: t[1], ok: t[2], cancel: 'رجوع', warn: act !== 'devApprove' && act !== 'devPcApprove' }).then(function (yes) {
    if (!yes) return; busy();
    ATT.call(act, { email: email }).then(function (l) { A.admin.devices = l; if (A.me) A.me.devPending = l.filter(attDevPendOf).length; done(); toast('✔ اتحفظ'); attRR(); }).catch(fail);
  });
}
/** عدد طلبات تغيير الموبايل المستنية. */
function attDevPend() { return A.admin && A.admin.devices ? A.admin.devices.filter(attDevPendOf).length : A.me && A.me.devPending || 0; }
/** تبويب «طلبات تغيير الموبايل»: كل الطلبات المستنية في مكان واحد. */
function attDevReqs() {
  var l = (A.admin.devices || []).filter(function (d) { return d.pend; }).sort(function (a, b) { return a.pendAt < b.pendAt ? -1 : 1; });
  var h = hrTabs() + '<div class="card"><h2>طلبات تغيير الموبايل</h2><div class="muted">الموظف اللي غيّر موبايله بيبعت طلب من الموبايل الجديد. وافق بس لو متأكد إنه موبايله هو. الرفض بيسيب الموبايل القديم شغال.</div></div>';
  var pcs = (A.admin.devices || []).filter(function (d) { return d.pcPend; }).sort(function (a, b) { return a.pcPendAt < b.pcPendAt ? -1 : 1; });
  pcs.forEach(function (d) {
    var q = "'" + jsArg(d.email) + "'";
    h += '<div class="card"><div class="row"><b class="grow">' + esc(d.name || d.email) + '</b><span class="chip warn">🖥 ربط كمبيوتر</span><span class="chip">' + esc(d.pcPendAt) + '</span></div>' + staffLine(d.email) +
      '<div style="margin-top:6px">الكمبيوتر: <b>' + esc(d.pcPendName || 'كمبيوتر') + '</b> <span class="muted">— من غير تسجيل حضور</span></div>' +
      (d.hasPc ? '<div class="muted">هيحل محل الكمبيوتر المربوط دلوقتي: ' + esc(d.pcName || 'كمبيوتر') + '</div>' : '') +
      (pcBoss() ? '<div class="row" style="margin-top:10px"><button class="btn grow" onclick="attDevAct(\'devPcApprove\',' + q + ')">✔ موافقة</button><button class="btn ghost grow" onclick="attDevAct(\'devPcReject\',' + q + ')">✕ رفض</button></div>' : '<div class="muted" style="margin-top:6px">بيوافق عليه مسؤول ربط الكمبيوتر.</div>') + '</div>';
  });
  if (!l.length && !pcs.length) h += '<div class="empty">مفيش طلبات تغيير موبايل مستنية.</div>';
  l.forEach(function (d) {
    var q = "'" + jsArg(d.email) + "'";
    h += '<div class="card"><div class="row"><b class="grow">' + esc(d.name || d.email) + '</b><span class="chip warn">' + esc(d.pendAt) + '</span></div>' + staffLine(d.email) +
      '<div style="margin-top:6px">الموبايل القديم: <b>' + (d.has ? esc(d.devName || 'جهاز') : '—') + '</b>' + (d.has && d.since ? ' <span class="muted">من ' + esc(d.since) + '</span>' : '') + '</div>' +
      '<div>الموبايل الجديد: <b>' + esc(d.pendName || 'جهاز') + '</b></div>' +
      (hrP('dev', 2) ? '<div class="row" style="margin-top:10px"><button class="btn grow" onclick="attDevAct(\'devApprove\',' + q + ')">✔ موافقة</button><button class="btn ghost grow" onclick="attDevAct(\'devReject\',' + q + ')">✕ رفض</button></div>' : '') + '</div>';
  });
  $('attBody').innerHTML = h;
  if (!STAFF.list) staffLoad().then(function () { if (S.view === 'hrdev' && $('attBody')) attDevReqs(); });
}
function attEmpList() {
  var all = A.admin.employees, have = {}, h = '';
  all.forEach(function (e) { have[e.email] = 1; });
  var l = all.filter(function (e) { return fltHit(A.empF, e.email, e.name); }).sort(function (a, b) { return (b.active !== false) - (a.active !== false) || a.name.localeCompare(b.name, 'ar'); });
  var bad = hrP('set', 2) ? attShiftBad() : [];
  if (bad.length) h += '<div class="alert warn">' + bad.length + ' موظف عليهم شيفت ومسمّاهم مش «فرد أمن»: ' + bad.map(function (e) { return '<b class="nt">' + esc(e.name || e.email) + '</b>'; }).join('، ') +
    '. الشيفتات لأفراد الأمن بس.<div class="row" style="margin-top:8px"><button class="btn small" onclick="attClearShifts()">شيل الشيفت ورجّعهم لمواعيد الشركة</button></div></div>';
  h += '<h3 class="section-head">الموظفين (' + l.length + ')</h3>';
  if (!l.length) h += '<div class="empty">' + (all.length ? 'مفيش موظف بالبحث ده.' : 'لسه مفيش موظفين.') + '</div>';
  l.forEach(function (e) {
    h += '<div class="list-item" onclick="attEditEmp(\'' + jsArg(e.email) + '\')"' + (e.active === false ? ' style="opacity:.55"' : '') + '><div class="grow"><b>' + esc(e.name) + '</b>' +
      '<div class="muted" dir="ltr" style="text-align:right">' + esc(e.email) + '</div>' + staffLine(e.email) + '</div>' +
      (e.hours ? '<span class="chip">' + e.hours + ' ساعات</span>' : '') + (SHIFTS[e.shift] ? '<span class="chip">شيفت ' + SHIFTS[e.shift].name + (e.shiftFrom && e.shiftFrom > A.me.now.date ? ' من ' + esc(e.shiftFrom) : '') + '</span>' : '') + (e.facePend ? '<span class="chip warn">صورة قيد التحقق</span>' : '') + (e.active === false ? '<span class="chip">موقوف</span>' : '') + (attLastOf(e.email) ? '<span class="chip stage-during">آخر يوم ' + fmtD(attLastOf(e.email)) + '</span>' : '') + attDevChip(e.email) + '</div>';
  });
  // حسابات موجودة بس مش في قايمة الحضور، وليه
  var out = (STAFF.list || []).filter(function (u) { return !have[String(u.email).toLowerCase()] && fltHit(A.empF, u.email, u.full_name); });
  if (out.length) {
    h += '<h3 class="section-head">حسابات مش في قايمة الحضور (' + out.length + ')</h3><div class="muted" style="margin:0 4px 8px">الحساب بيدخل القايمة لوحده أول ما يتفعّل.' +
      (canAccounts() ? ' <a href="#" onclick="go(\'accounts\');return false">فتح الحسابات والصلاحيات</a>' : '') + '</div>';
    out.forEach(function (u) {
      h += '<div class="list-item" ' + (canPanel() || canTitles() || hrP('file') ? 'onclick="attEditAcc(\'' + jsArg(u.email) + '\')"' : 'style="cursor:default"') + '><div class="grow"><b class="nt">' + esc(u.full_name || u.email) + '</b><div class="muted" dir="ltr" style="text-align:right">' + esc(u.email) + '</div>' + staffLine(u.email) + '</div>' +
        '<span class="chip ' + (u.status === 'active' ? '' : 'stage-during') + '">' + (u.status === 'active' ? (u.attendance_required === false ? 'معفي من البصمة' : 'هيظهر بعد التحديث') : STATUS_AR[u.status] || u.status) + '</span></div>';
    });
  }
  $('empList').innerHTML = h;
}
/** فرد أمن (من المسمى في ملفه). لو السيرفر ما جابش المسميات، بنسيب الشيفت يظهر للي عليه شيفت بس. */
function attIsGuard(email) { var g = A.admin && A.admin.guards, em = String(email || '').toLowerCase(); if (!g) { var x = (A.admin && A.admin.employees || []).filter(function (y) { return y.email === em; })[0]; return !!(x && x.shift); } return g.indexOf(em) >= 0; }
function attShiftBad() { var g = A.admin && A.admin.guards; return !g ? [] : (A.admin.employees || []).filter(function (e) { return g.indexOf(e.email) < 0 && !!e.shift; }); }
function attShiftName(k) { return SHIFTS[k] ? 'شيفت ' + SHIFTS[k].name : 'على مواعيد الشركة'; }
function attClearShifts() {
  var bad = attShiftBad();
  askBox({ icon: 'warn', title: 'تشيل الشيفت من ' + bad.length + ' موظف؟', text: 'مسماهم مش «فرد أمن». هيرجعوا لمواعيد الشركة (أو مواعيد موقعهم) من النهارده، والأيام اللي فاتت بتفضل محسوبة على الشيفت اللي كانوا عليه: ' + bad.map(function (e) { return e.name || e.email; }).join('، '), ok: 'شيل الشيفت من النهارده', cancel: 'رجوع', warn: true }).then(function (y) {
    if (!y) return; busy();
    ATT.call('clearShifts').then(function (r) { A.admin.employees = r.employees; A.day = null; SH.data = null; A.rep = null; done(); toast('✔ اتشال الشيفت من ' + r.cleared.length + ' موظف', 3500); attRR(); }).catch(fail);
  });
}
/** الإدارة بتسجّل الصورة المرجعية للموظف. السيرفر بيتأكد إن فيها وش واضح قبل ما يحفظها. */
function attFaceConsent() {
  var ok = !!($('ae_facecons') && $('ae_facecons').checked);
  if (!ok) toast('علّم الأول إن الموظف وافق على حفظ صورته', 4000);
  return ok;
}
function attFaceRefPick(input) {
  var file = input.files && input.files[0], em = A.edit && A.edit.v && A.edit.v.email;
  input.value = '';
  if (!file || !em || !attFaceConsent()) return;
  busy('بتأكد من الصورة وبحفظها…');
  compressImage(file, 640, 0.8).then(function (img) { return ATT.call('faceRef', { email: em, photo: img.data, consent: true }); }).then(function (r) {
    done();
    (A.admin && A.admin.employees || []).forEach(function (x) { if (x.email === r.email) { x.faceRef = r.faceRef; x.facePend = r.facePend; } });
    if (A.edit && A.edit.v && A.edit.v.email === r.email) { A.edit.v.faceRef = r.faceRef; A.edit.v.facePend = r.facePend; }
    if (r.pending) toast('✔ الصورة اتحفظت، وهي قيد التحقق', 6000); else toast('✔ اتسجّلت الصورة المرجعية', 4000);
    attRR();
  }).catch(function (e) { done(); toast(e && e.message || String(e), 6000); });
}
/** صورة اتحفظت وخدمة Amazon واقعة: مش بتتستخدم في البصمة لحد ما تتراجع. السيرفر القديم ما بيبعتش facePend، فمفيش حاجة بتظهر. */
function attFacePendHtml(e) {
  return !e.facePend ? '' : '<div class="muted" style="margin-top:8px"><span class="chip warn">قيد التحقق</span> ' + (e.faceRef ? 'الصورة الجديدة اتحفظت، والمعتمدة اللي فوق لسه هي الشغالة.' : 'الصورة اتحفظت، ولسه مش بتتقارن بيها البصمة.') + '</div>' +
    '<div style="text-align:center;margin-top:6px"><img class="att-selfie" data-sid="' + esc(e.facePend) + '" alt=""></div>' +
    '<button class="btn ghost block" style="margin:6px 0 0" onclick="attFaceRecheck()">راجع الصور اللي قيد التحقق</button>';
}
function attFaceRecheckMsg(r) {
  var m = [];
  if (r.ok.length) m.push('✔ اتعتمدت: ' + r.ok.join('، '));
  if (r.bad.length) m.push('مفيهاش وش واتشالت، صوّرهم تاني: ' + r.bad.join('، '));
  if (r.failed.length) m.push('ما اتأكدتش ولسه قيد التحقق، والأحسن يتصوّروا تاني: ' + r.failed.join('، '));
  if (r.stale && r.stale.length) m.push('ليهم صورة معتمدة أحدث، فالمستنية ما اتعتمدتش: ' + r.stale.join('، '));
  if (r.down) m.push('خدمة مقارنة الوش لسه مش شغالة. الصور محفوظة قيد التحقق.');
  else if (r.left) m.push('لسه فاضل ' + r.left + '. دوس تاني علشان تكمّل.');
  return m.join(' — ') || 'مفيش صور قيد التحقق.';
}
function attFaceRecheck() {
  busy('براجع الصور…');
  ATT.call('faceRecheck').then(function (r) {
    done(); A.admin.employees = r.employees;
    var v = A.edit && A.edit.v, x = v && r.employees.filter(function (y) { return y.email === v.email; })[0];
    if (x) { v.faceRef = x.faceRef; v.facePend = x.facePend; }
    toast(attFaceRecheckMsg(r), 8000); attRR();
  }).catch(fail);
}
function attEditEmp(email) {
  var e = A.admin.employees.filter(function (x) { return x.email === email; })[0];
  A.edit = { kind: 'emp', v: Object.assign({}, e), existing: true }; attRR(); window.scrollTo(0, 0);
}
function attEditAcc(email) { var u = staffOf(email); A.edit = { kind: 'acc', v: { email: u.email, name: u.full_name || u.email } }; attRR(); window.scrollTo(0, 0); }
function attSaveEmp() {
  // الشيفت: لو الخانة مش ظاهرة ما بنبعتوش خالص (السيرفر بيسيب المتسجل)، وأي تغيير أو شيل محتاج تأكيد
  var e = { name: $('ae_name').value, email: $('ae_email').value, sites: 'all', active: $('ae_act').checked, annual: normDigits($('ae_annual').value).trim(), hours: normDigits($('ae_hours').value).replace(/[,٫]/, '.').trim(), shift: $('ae_shift') ? $('ae_shift').value : undefined, shiftFrom: $('ae_sfrom') ? $('ae_sfrom').value : '', lead: $('ae_lead') ? $('ae_lead').value : undefined, noFace: $('ae_noface') ? $('ae_noface').checked : undefined };
  var was = A.edit.existing ? A.edit.v.shift || '' : null;
  if (e.shift === undefined || was === null || e.shift === was) { if (was === null) e.shiftOk = true; return attSaveEmpGo(e); }
  if (e.shiftFrom && e.shiftFrom < A.me.now.date) return toast('تغيير الشيفت بيبدأ من النهارده أو بعده.', 3500);
  var from = e.shiftFrom || A.me.now.date;
  askBox({ icon: 'warn', title: e.shift ? 'تغيّر الشيفت لـ ' + attShiftName(e.shift) + '؟' : 'تشيل الشيفت؟', text: (e.name || e.email) + ': من ' + attShiftName(was) + ' لـ ' + attShiftName(e.shift) + ' ابتداءً من ' + from + '. الأيام اللي قبل كده بتفضل محسوبة على ' + attShiftName(was) + ' زي ما هي.', ok: 'أيوه، غيّر الشيفت', cancel: 'رجوع', warn: true }).then(function (y) {
    if (!y) return; e.shiftOk = true; attSaveEmpGo(e);
  });
}
function attSaveEmpGo(e) {
  busy('بحفظ الموظف…');
  ATT.call('saveEmployee', { employee: e }).then(function (list) { A.admin.employees = list; A.edit = null; A.day = null; SH.data = null; A.rep = null; done(); toast('✔ اتحفظ'); attLoadMeQuiet(); attRR(); }).catch(fail);
}
function attBulkSave() {
  var lines = $('ae_bulk').value.split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean), items = [], bad = [];
  lines.forEach(function (l) {
    var m = /^(.*?)[,،;\t]\s*([^\s,،;]+@[^\s,،;]+)\s*$/.exec(l) || /^([^\s,،;]+@[^\s,،;]+)\s*[,،;\t]\s*(.*)$/.exec(l);
    if (!m) return bad.push(l);
    var email = /@/.test(m[1]) ? m[1] : m[2], name = /@/.test(m[1]) ? m[2] : m[1];
    items.push({ name: name.trim(), email: email.trim(), role: 'employee', sites: 'all', active: true });
  });
  if (bad.length) return alert('السطور دي مش مفهومة:\n' + bad.join('\n') + '\n\nاكتب كل سطر كده: الاسم، الإيميل');
  if (!items.length) return;
  var i = 0, errs = [];
  (function next() {
    if (i >= items.length) {
      done(); A.bulk = false; A.day = null; SH.data = null; A.rep = null;
      toast('✔ اتضاف ' + (items.length - errs.length) + ' موظف', 4000);
      if (errs.length) alert('ما اتضافوش:\n' + errs.join('\n'));
      return attRR();
    }
    busy('بضيف ' + (i + 1) + ' من ' + items.length + '…');
    ATT.call('saveEmployee', { employee: items[i] }).then(function (list) { A.admin.employees = list; }, function (e) { errs.push(items[i].email + ': ' + e.message); })
      .then(function () { i++; next(); });
  })();
}


// ---------- الإعدادات ----------
function attSettingsTab() {
  var st = A.admin.settings, wk = attWeekend(st);
  var h = attHistAlert(A.admin) + '<div class="card"><h3>مواعيد العمل</h3><div class="row"><div class="grow"><label>الحضور</label><input id="at_start" type="time" value="' + esc(st.start) + '"></div>' +
    '<div class="grow"><label>الانصراف</label><input id="at_end" type="time" value="' + esc(st.end) + '"></div></div>' +
    '<label style="margin-top:8px;display:block">دقايق السماح قبل ما يتحسب تأخير</label><input id="at_grace" type="number" inputmode="numeric" value="' + st.grace + '">' +
    '<div class="muted">مثلًا 15: اللي يسجّل 08:14 مش متأخر، واللي يسجّل 08:20 متأخر 20 دقيقة.</div>' +
    '<label style="margin-top:8px;display:block">أيام الإجازة</label><div>' + ATT_DOW.map(function (d, i) {
      return '<label class="chip tog' + (wk.indexOf(i) >= 0 ? ' sel' : '') + '"><input type="checkbox" class="at_wk hide" value="' + i + '" ' + (wk.indexOf(i) >= 0 ? 'checked' : '') + ' onchange="this.parentNode.classList.toggle(\'sel\',this.checked)">' + d + '</label>';
    }).join('') + '</div>' + attHistNote(st) +
    '<label style="margin-top:8px;display:block">أقصى خطأ مقبول في الـ GPS (متر)</label><input id="at_acc" type="number" inputmode="numeric" value="' + st.maxAcc + '">' +
    '<div class="muted">لو دقة الموبايل أسوأ من كده التسجيل يترفض. 100 مناسب؛ ارفعه لو المواقع مقفولة والإشارة ضعيفة.</div>' +
    '<h3 style="margin-top:16px">الإجازات</h3>' +
    '<div class="row"><div class="grow"><label>الرصيد السنوي الافتراضي (أيام)</label><input id="at_annual" type="number" inputmode="numeric" value="' + st.annualDays + '"></div>' +
    '<div class="grow"><label>أقصى عارضة في السنة</label><input id="at_casual" type="number" inputmode="numeric" value="' + st.casualMax + '"></div></div>' +
    '<div class="muted">الاعتيادي والعارضة بيتخصموا من نفس الرصيد. المرضي وبدون أجر ما بيتخصموش. تقدر تدّي موظف رصيد مختلف من «إدارة ملفات الموظفين والعمالة».</div>' + attYearNote(st, +A.me.now.date.slice(0, 4)) +
    (hrP('set', 2) ? '<button class="btn block" style="margin-top:12px" onclick="attSaveSettings()">حفظ الإعدادات</button>' : '') + '</div>';
  $('attBody').innerHTML = h + '<div id="rmBox"></div>'; rmLoad();
}
// ---------- تذكير البصمة (phase32e_punch_remind.sql) ----------
// الإعداد في قاعدة البيانات، والشاشة دي بتغيّره بس. المواعيد بتتكتب بالساعة على مواعيد الشركة، وبتتحفظ فرق بالدقايق، فاللي شيفته أو موقعه مختلف بيمشي على نفس الفرق.
var RM = null;
function rmRpc(fn, p) {
  if (!MOCK) return SB.rpc(fn, p && { p: p });
  var d = Object.assign({ can: true, in_on: false, out_on: false, in_after: 15, out_before: 5, who: 'pick', picked: [], sent: 0, last: null, people: ['أحمد تجربة', 'سارة تجربة', 'محمود تجربة'].map(function (n, i) { return { id: 'm' + i, name: n, push: i !== 2 }; }) }, JSON.parse(localStorage.getItem('hc_rm_mock') || '{}'), p || {});
  localStorage.setItem('hc_rm_mock', JSON.stringify({ in_on: d.in_on, out_on: d.out_on, in_after: d.in_after, out_before: d.out_before, who: d.who, picked: d.picked }));
  return Promise.resolve(d);
}
function rmLoad() {
  RM = null;
  rmRpc('punch_remind_get').then(function (r) { RM = r; rmDraw(); }).catch(function (e) { // القاعدة لسه من غير phase32e، أو النت: باقي الإعدادات شغالة عادي
    if ($('rmBox')) $('rmBox').innerHTML = '<div class="card"><h3>تذكير البصمة</h3><div class="muted">إعدادات التذكير مش متاحة دلوقتي. حدّث الصفحة وجرّب تاني.</div></div>';
  });
}
function rmDraw() {
  var b = $('rmBox'), st = A.admin.settings; if (!b || !RM) return;
  var dis = RM.can ? '' : ' disabled', on = RM.people.filter(function (p) { return p.push; }).length;
  var line = function (id, t, v, time) { return '<div class="row" style="margin-top:8px"><label class="grow" style="font-size:15px;color:inherit;margin:0"><input type="checkbox" id="' + id + '_on" style="width:auto"' + (v ? ' checked' : '') + dis + '> <span>' + t + '</span></label><input type="time" id="' + id + '" aria-label="' + t + '" style="width:130px" value="' + time + '"' + dis + '></div>'; };
  var who = function (v, t) { return '<label style="font-size:15px;color:inherit"><input type="radio" name="rm_who" value="' + v + '" style="width:auto"' + (RM.who === v ? ' checked' : '') + dis + ' onchange="$(\'rmPick\').classList.toggle(\'hide\',this.value!==\'pick\')"> <span>' + t + '</span></label>'; };
  b.innerHTML = '<div class="card"><h3>تذكير البصمة</h3><div class="muted">إشعار على موبايل الموظف نفسه بس. الحضور: للي عليه شغل وما سجّلش حضور. الانصراف: للي سجّل حضور ولسه ما سجّلش انصراف.</div>' +
    line('rm_in', 'تذكير الحضور', RM.in_on, attHHMM(attMins(st.start) + RM.in_after)) + line('rm_out', 'تذكير الانصراف', RM.out_on, attHHMM(attMins(st.end) - RM.out_before)) +
    '<div class="muted" style="margin-top:6px">الساعة هنا على مواعيد الشركة. اللي شيفته أو موقعه له مواعيد تانية بيوصله بنفس الفرق عن مواعيده.</div>' +
    '<h3>يوصل لمين؟</h3>' + who('pick', 'ناس محددة (للتجربة)') + who('all', 'كل الموظفين') +
    '<div id="rmPick" class="' + (RM.who === 'pick' ? '' : 'hide') + '">' + RM.people.map(function (p) {
      var s = RM.picked.indexOf(p.id) >= 0;
      return '<label class="chip tog' + (s ? ' sel' : '') + '"><input type="checkbox" class="rm_p hide" value="' + esc(p.id) + '"' + (s ? ' checked' : '') + dis + ' onchange="this.parentNode.classList.toggle(\'sel\',this.checked)"><span class="nt">' + esc(p.name) + '</span>' + (p.push ? '' : ' <span>(من غير إشعارات)</span>') + '</label>';
    }).join('') + '</div>' +
    '<div class="muted" style="margin-top:8px"><span>مشغّلين الإشعارات على موبايلهم:</span> <b>' + on + ' / ' + RM.people.length + '</b>. <span>الباقي مش هيوصله تذكير لحد ما يشغّلها من شاشة الحضور.</span></div>' +
    (RM.last ? '<div class="muted"><span>آخر تشغيل:</span> <span dir="ltr">' + esc(RM.last.at) + '</span> · <span>اتبعت النهارده:</span> ' + RM.sent + '</div>' : '') +
    (RM.last && (RM.last.error || RM.last.note) ? '<div class="alert warn"><span>آخر تشغيل ما بعتش:</span> <span class="nt">' + esc(RM.last.error || RM.last.note) + '</span></div>' : '') +
    (RM.can ? '<button class="btn block" style="margin-top:12px" onclick="rmSave()">حفظ التذكير</button>' : '') + '</div>';
}
function rmSave() {
  var st = A.admin.settings, a = attMins($('rm_in').value) - attMins(st.start), z = attMins(st.end) - attMins($('rm_out').value), who = document.querySelector('[name=rm_who]:checked').value;
  var o = { in_on: $('rm_in_on').checked, out_on: $('rm_out_on').checked, in_after: a, out_before: z, who: who, picked: [].map.call(document.querySelectorAll('.rm_p:checked'), function (c) { return c.value; }) };
  if (!$('rm_in').value || !(a >= 0 && a <= 180)) return alert('ميعاد تذكير الحضور لازم يكون من بداية الشغل لحد 3 ساعات بعدها.');
  if (!$('rm_out').value || !(z >= 0 && z <= 120)) return alert('ميعاد تذكير الانصراف لازم يكون في آخر ساعتين قبل نهاية الشغل.');
  if ((o.in_on || o.out_on) && who === 'pick' && !o.picked.length) return alert('اختار موظف واحد على الأقل، أو اختار «كل الموظفين».');
  busy('بحفظ…');
  rmRpc('punch_remind_set', o).then(function (r) { RM = r; done(); rmDraw(); toast('✔ اتحفظ التذكير'); }).catch(fail);
}
/** التغييرات اللي فيها مواعيد أو سماح أو أيام إجازة، من غير اللي في الرصيد بس. */
function attHistHours(st) {
  var k = function (x) { return [x.start, x.end, x.grace, attWeekend(x).sort()].join('|'); };
  return (st.hist || []).filter(function (x, i, l) { return k(x) !== k(l[i - 1] || st); });
}
/** تغيير المواعيد بيبدأ من النهارده. السيرفر القديم ما بيرجّعش hist، فالكلام ده ما يظهرش معاه. */
function attHistNote(st) {
  if (!Array.isArray(st.hist)) return '';
  var l = attHistHours(st)[0];
  return '<div class="muted" style="margin-top:8px"><span>تغيير المواعيد أو السماح أو أيام الإجازة بيبدأ من النهارده، والأيام اللي فاتت بتفضل محسوبة على القديم. يوم التغيير نفسه بيتحسب لكل موظف بالأسهل من القديم والجديد.</span>' +
    (l ? ' <span>آخر تغيير من</span> ' + fmtD(l.to) + '، <span>وقبله</span> ' + esc(l.start) + ' ← ' + esc(l.end) + '، <span>السماح</span> ' + l.grace + '.' : '') + '</div>';
}
/** الرصيد الافتراضي والعارضة: التغيير من أول السنة الجاية، ولو فيه تغيير مستني بيظهر. */
function attYearNote(st, y) {
  if (!Array.isArray(st.hist)) return '';
  var a = attYearSt(st, y), v = function (x) { return x.annualDays + ' <span>يوم، وأقصى عارضة</span> ' + x.casualMax; };
  return '<div class="muted" style="margin-top:8px"><span>تغيير الرصيد السنوي أو أقصى عارضة بيبدأ من أول السنة الجاية، والسنة دي بتفضل زي ما هي.</span>' +
    (a.annualDays !== st.annualDays || a.casualMax !== st.casualMax ? ' <b><span>السنة دي</span> ' + y + ': ' + v(a) + '. <span>مستني من</span> 1/1/' + (y + 1) + ': ' + v(st) + '.</b>' : '') + '</div>';
}
/** تنبيه للإدارة: خانة تاريخ في الشيت مش مقرية، فالأيام القديمة ممكن تتحسب على المواعيد الحالية. ad = {settings, employees}. */
function attHistAlert(ad) {
  if (!ad) return '';
  var bad = (ad.employees || []).filter(attHoursBad), h = '';
  if (ad.settings && ad.settings.histBad) h += '<div class="alert err no-print"><b>تاريخ المواعيد القديمة في شيت الحضور بايظ</b><br><span>خانة hist في شيت الإعدادات مش مقرية كلها، فالشهور القديمة ممكن تتحسب على المواعيد الحالية. حفظ الإعدادات واقف لحد ما ترجع من سجل نسخ الشيت. البصمة شغالة عادي، وما تطبعش مرتبات قبلها.</span></div>';
  if (bad.length) h += '<div class="alert err no-print"><b>تاريخ ساعات العمل بايظ عند:</b> <span class="nt">' + bad.map(function (e) { return esc(e.name || e.email); }).join('، ') + '</span><br><span>خانة «ساعات العمل قبل كل تغيير» في شيت الموظفين مش مقرية. ساعاتهم ما بتتغيّرش لحد ما الخانة ترجع من سجل نسخ الشيت، وما تطبعش مرتباتهم قبلها.</span></div>';
  return h;
}
/** ساعات الموظف الخاصة: من النهارده. السيرفر القديم ما بيرجّعش hoursHist. */
function attHoursNote(e) {
  if (e.hoursHist === undefined) return '';
  var l = attHoursHist(e)[0];
  return attHistAlert({ employees: [e] }) + '<div class="muted"><span>تغيير الساعات بيبدأ من النهارده، والأيام اللي فاتت بتفضل محسوبة على القديم. يوم التغيير نفسه بيتحسب بالأسهل من القديم والجديد.</span>' +
    (l ? ' <span>آخر تغيير من</span> ' + fmtD(l.to) + '، <span>وقبله</span> ' + (l.hours ? l.hours + ' <span>ساعات</span>' : '<span>مواعيد الشركة</span>') + '.' : '') + '</div>';
}
function attSaveSettings() {
  var o = { start: $('at_start').value, end: $('at_end').value, grace: normDigits($('at_grace').value), maxAcc: normDigits($('at_acc').value),
    annualDays: normDigits($('at_annual').value), casualMax: normDigits($('at_casual').value),
    weekend: Array.prototype.map.call(document.querySelectorAll('.at_wk:checked'), function (c) { return c.value; }).join(',') };
  busy('بحفظ…');
  ATT.call('saveSettings', { settings: o }).then(function (st) { A.admin.settings = st; A.day = null; A.rep = null; SH.data = null; done(); toast('✔ اتحفظت الإعدادات'); attLoadMeQuiet(); attRR(); }).catch(fail);
}

// ================= نسخة تجريبية (?mock=1) =================
var AttMock = {
  KEY: 'hc_att_mock',
  db: function () {
    var d; try { d = JSON.parse(localStorage.getItem(this.KEY) || 'null'); } catch (e) { }
    d = d || { sites: [], employees: [], settings: {}, log: [], photos: {} };
    d.leaves = d.leaves || [];
    return d;
  },
  save: function (d) { localStorage.setItem(this.KEY, JSON.stringify(d)); },
  now: function () {
    var q = new URLSearchParams(location.search), d = new Date();
    var f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
    var g = {}; f.forEach(function (p) { g[p.type] = p.value; });
    var date = q.get('date') || g.year + '-' + g.month + '-' + g.day, time = q.get('at') || g.hour + ':' + g.minute;
    return { date: date, time: time, mins: attMins(time), iso: d.toISOString() };
  },
  handle: function (action, p) {
    var self = this, d = this.db();
    var store = {
      owner: 'owner@example.com',
      pcBoss: localStorage.hc_mock_pcboss || '',
      sites: function () { return d.sites.slice(); },
      employees: function () { return d.employees.slice(); },
      settings: function () { return Object.assign({}, d.settings, { holidays: (SBMock.db().posts || []).filter(function (x) { return !x.deleted && x.holiday_from; }).map(function (x) { var dep = x.holiday_dept; return { from: x.holiday_from, to: x.holiday_to, title: x.title, dept: dep || '', emails: dep ? SBMock.db().users.filter(function (u) { return u.status === 'active' && u.departments.some(function (y) { return y.id === dep || dep === 'engineering' && isEng(y.id); }); }).map(function (u) { return u.email.toLowerCase(); }) : null }; }) }); },
      recs: function (from, to) { return d.log.filter(function (r) { return r.date >= from && r.date <= to; }); },
      today: function (email, date) { return d.log.filter(function (r) { return r.date === date && r.email === email; }); },
      append: function (r) { d.log.push(r); },
      saveSite: function (s) { var i = d.sites.map(function (x) { return x.id; }).indexOf(s.id); if (i >= 0) d.sites[i] = s; else d.sites.push(s); },
      saveEmployee: function (e) { var i = d.employees.map(function (x) { return x.email; }).indexOf(e.email); if (i >= 0) d.employees[i] = e; else d.employees.push(e); },
      saveSettings: function (o) { Object.assign(d.settings, o); },
      voids: function () { return JSON.parse(JSON.stringify(d.voids || [])); },
      saveVoid: function (v) { d.voids = d.voids || []; var i = d.voids.map(function (x) { return x.email + '|' + x.date; }).indexOf(v.email + '|' + v.date); if (i >= 0) d.voids[i] = v; else d.voids.push(v); },
      saveVoidLog: function (l) { (d.voidLog = d.voidLog || []).push(l); },
      voidLogLast: function (em, dt) { return (d.voidLog || []).filter(function (x) { return x.email === em && x.date === dt; }).slice(-1)[0] || null; },
      fixes: function () { return JSON.parse(JSON.stringify(d.fixes || [])); },
      saveFix: function (v) { (d.fixes = d.fixes || []).push(v); },
      leaves: function () { return JSON.parse(JSON.stringify(d.leaves)); },
      saveLeave: function (l) { var i = d.leaves.map(function (x) { return x.id; }).indexOf(l.id); if (i >= 0) d.leaves[i] = l; else d.leaves.push(l); },
      saveSelfie: function (b64) { var id = 'mock' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); d.photos[id] = b64.length < 120000 ? b64 : ''; return id; },
      photo: function (id) { return d.photos[id] || ''; },
      saveReport: function (b64) { var id = 'rep' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); d.photos[id] = b64.length < 900000 ? b64 : ''; return id; },
      report: function (id) { var b = d.photos[id]; if (!b) throw new Error('الملف ده كبير على نسخة التجربة، فما اتحفظش.'); return { b64: b, mime: /^JVBER/.test(b) ? 'application/pdf' : 'image/jpeg' }; },
      sheetUrl: function () { return 'https://docs.google.com/spreadsheets/'; }
    };
    var as = new URLSearchParams(location.search).get('as') || 'owner@example.com', extra = null;
    var sbs = SB.session();
    if (sbs) { // داخل بإيميل الشركة في التجريبي
      var u = SBMock.db().users.filter(function (x) { return 'mock:' + x.id === sbs.access; })[0];
      if (u && u.status === 'suspended') throw new Error('حسابك مقفول. كلّم الموارد البشرية.');
      if (!u || u.status !== 'active') throw new Error('حسابك مش مفعّل لسه.');
      as = u.email;
      extra = { name: u.full_name, exempt: !u.attendance_required, super: !!u.is_super_admin, techAll: !!u.is_super_admin,
        projects: (SBMock.db().members || []).filter(function (m) { return m.user === u.id; }).map(function (m) { return { id: m.project, role: m.role }; }),
        admin: u.is_super_admin || u.departments.some(function (x) { return x.id === 'hr' && x.role === 'admin'; }), hr: SBMock.hr(u),
        depts: u.departments.map(function (x) { return x.id; }), deptAdmin: u.departments.filter(function (x) { return x.role === 'admin'; }).map(function (x) { return x.id; }) };
      attEnsureEmployee(store, as, extra, self.now());
      store.exitInfo = function (em, dt, was) { return SBMock.exit(SBMock.db(), u.id, 'staff_exit_info', { p_email: em, p_date: dt || null, p_was: was || null }, self.now()); };
      store.exitSet = function (em, dt, was) { var sd = SBMock.db(), o = SBMock.exit(sd, u.id, 'staff_exit_set', { p_email: em, p_date: dt || null, p_was: was || null }, self.now()); SBMock.put(sd); return o; };
      store.staff = function () { return SBMock.db().users; };
      store.newHire = function (em) { // نفس new_hire_get
        var sd = SBMock.db(), mu = sd.users.filter(function (x) { return x.email === as; })[0], hrh = mu && mu.status === 'active' && (mu.is_super_admin || mu.departments.some(function (x) { return x.id === 'hr' && x.role === 'admin'; }));
        if (!hrh) throw new Error('تعيين الموظفين لمدير الموارد البشرية ومجلس الإدارة بس');
        var h = (sd.hires || []).filter(function (x) { return x.email === em; })[0]; if (!h) throw new Error('التعيين ده مش موجود');
        return { email: h.email, n: h.full_name, job: h.job, dept: (SBMock.DEPTS.filter(function (x) { return x.id === h.dept; })[0] || {}).name || '', hire: h.hire_date || '', used: !!h.used_at };
      };
      d.devices = d.devices || [];
      store.devices = function () { return JSON.parse(JSON.stringify(d.devices)); };
      store.saveDevice = function (x) { var i = d.devices.map(function (y) { return y.email; }).indexOf(x.email); if (i >= 0) d.devices[i] = JSON.parse(JSON.stringify(x)); else d.devices.push(JSON.parse(JSON.stringify(x))); };
      store.projects = function () {
        var fs = Object.keys(DriveMock.db.files).map(function (k) { return DriveMock.db.files[k]; }).filter(function (f) { return !f.trashed; });
        var root = fs.filter(function (f) { return f.appProperties && f.appProperties.hcRoot; })[0];
        return root ? attProjectList(d.sites, fs.filter(function (f) { return f.mimeType === FOLDER_MIME && f.parents.indexOf(root.id) >= 0; })) : [];
      };
      store.approvers = function (depts, projects) { // نفس leave_approvers في phase3_sector.sql
        var us = SBMock.db().users.filter(function (x) { return x.status === 'active'; }), o = { dept: [], pm: [], hr: [], super: [] };
        us.forEach(function (x) {
          (SBMock.db().members || []).forEach(function (m) { if (m.user === x.id && m.role === 'manager' && projects.indexOf(m.project) >= 0) o.pm.push({ email: x.email, name: x.full_name, project: m.project }); });
          x.departments.forEach(function (dd) {
            if (dd.role === 'admin' && depts.indexOf(dd.id) >= 0) o.dept.push({ email: x.email, name: x.full_name, dept: dd.id });
            if (dd.role === 'admin' && dd.id === 'hr') o.hr.push({ email: x.email, name: x.full_name });
          });
          if (x.is_super_admin) o.super.push({ email: x.email, name: x.full_name });
        });
        return o;
      };
      store.notify = function (to, subject, text, how) { d.mails = (d.mails || []).concat([{ to: to, subject: subject, text: text, how: how || 'both' }]).slice(-30);
        var sd = SBMock.db(); sd.notes = sd.notes || [];
        sd.users.forEach(function (x) { if (to.indexOf(x.email) >= 0) sd.notes.unshift({ id: 'n' + Math.random().toString(36).slice(2), user: x.id, title: subject, body: text, view: 'leaves', created_at: new Date().toISOString(), read_at: null }); });
        SBMock.put(sd); console.log('📧 ' + to.join(',') + ' — ' + subject); };
    }
    var out = attHandle(store, as, action, JSON.parse(JSON.stringify(p)), self.now(), extra);
    self.save(d);
    return JSON.parse(JSON.stringify(out));
  }
};
