/**
 * قسم الحضور والانصراف — الشاشات والاتصال بسيرفر Apps Script.
 * القواعد نفسها في attend-core.js (السيرفر هو اللي بيحكم، الآب بيعرض بس).
 */

// ================= الاتصال =================
var ATT = {
  call: function (action, p, again) {
    p = p || {};
    if (MOCK) return new Promise(function (res) { setTimeout(res, 150); }).then(function () { return AttMock.handle(action, p); });
    var url = (window.HERITAGE_CONFIG || {}).attendanceUrl;
    if (!url) return Promise.reject(new Error('نظام الحضور لسه ما اتربطش بالسيرفر.'));
    // الدخول بإيميل الشركة (Supabase) له الأولوية، وإلا حساب جوجل
    var getTok = SB.signedIn() ? SB.fresh().then(function (t) { return { token: t, via: 'sb' }; })
      : Auth.token() ? Promise.resolve({ token: Auth.token(), via: 'google' }) : Promise.reject(new Error('AUTH: انتهت جلسة الدخول — سجّل دخول تاني'));
    return getTok.then(function (t) {
      var body = JSON.stringify(Object.assign({}, p, { action: action, token: t.token, via: t.via }));
      return fetch(url, { method: 'POST', body: body, redirect: 'follow' })
        .then(function (r) { return r.text(); }, function () { throw new Error('مفيش اتصال بالنت، أو سيرفر الحضور مش بيرد. جرّب تاني.'); });
    }).then(function (t) {
        var j; try { j = JSON.parse(t); } catch (e) { throw new Error('سيرفر الحضور رد برد غريب — جرّب تاني بعد شوية.'); }
        // السيرفر ما عرفش حساب الشركة: نجدد الجلسة لوحدنا ونجرب تاني، من غير ما نطلّع الموظف بره
        if (!j.ok && j.code === 'AUTH' && SB.signedIn()) {
          if (again) throw new Error('السيرفر مش قادر يتأكد من حسابك دلوقتي. إنت لسه داخل — جرّب تاني بعد شوية.');
          return SB.renew().then(function () { return ATT.call(action, p, true); });
        }
        if (!j.ok) throw new Error((j.code === 'AUTH' ? 'AUTH: ' : '') + j.error);
        return j.data;
      });
  }
};

/** مكان الموبايل بأحسن دقة في خلال ~12 ثانية. */
function attGetPos() {
  if (MOCK) {
    var q = new URLSearchParams(location.search), m = AttMock.db(), s = m.sites[0] || { lat: 31.2, lng: 29.9 };
    return Promise.resolve({ lat: +(q.get('lat') || +s.lat + 0.0003), lng: +(q.get('lng') || +s.lng + 0.0003), acc: +(q.get('acc') || 12) });
  }
  if (!navigator.geolocation) return Promise.reject(new Error('الموبايل ده مش بيدعم تحديد الموقع.'));
  return new Promise(function (resolve, reject) {
    var best = null, id, t;
    function finish() {
      navigator.geolocation.clearWatch(id); clearTimeout(t);
      if (best) resolve(best); else reject(new Error('ما قدرتش أحدد مكانك. شغّل الـ GPS (Location) واطلع في مكان مفتوح وجرّب تاني.'));
    }
    id = navigator.geolocation.watchPosition(function (p) {
      var c = p.coords;
      if (!best || c.accuracy < best.acc) best = { lat: c.latitude, lng: c.longitude, acc: Math.round(c.accuracy) };
      if (c.accuracy <= 25) finish();
    }, function (err) {
      navigator.geolocation.clearWatch(id); clearTimeout(t);
      if (err.code === 1) reject(new Error('الآب مش مسموح له يعرف مكانك.\n\nآيفون: الإعدادات ← الخصوصية والأمان ← خدمات الموقع ← شغّلها، وبعدين «مواقع Safari» ← «أثناء الاستخدام».\nأندرويد: اسمح للموقع لما Chrome يسأل، أو من إعدادات Chrome ← إعدادات المواقع ← الموقع.'));
      else if (best) resolve(best);
      else reject(new Error('ما قدرتش أحدد مكانك. شغّل الـ GPS واطلع في مكان مفتوح وجرّب تاني.'));
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    t = setTimeout(finish, 12000);
  });
}

// ================= الحالة =================
var A = { me: null, admin: null, day: null, dayDate: '', rep: null, repMonth: '', repDetail: false, edit: null, bulk: false, pos: null, open: {} };
function openAtt() { S.view = 'att'; A.me = null; render(); }
function attLoadMe() {
  busy('بحمّل بياناتك…');
  return ATT.call('me').then(function (me) { A.me = me; done(); renderAtt(); }).catch(fail);
}
function attRR() { var y = window.scrollY; renderAtt(); window.scrollTo(0, y); }
function fmtDayAr(d) { var p = d.split('-'); return ATT_DOW[attDow(d)] + ' ' + (+p[2]) + '/' + (+p[1]); }
function minsAr(m) { m = Math.round(m || 0); if (!m) return '—'; var h = Math.floor(m / 60), r = m % 60; return (h ? h + ' س' : '') + (h && r ? ' و ' : '') + (r ? r + ' د' : ''); }

// ================= الشاشة =================
/** شاشات الحضور جوه الموارد البشرية (للمديرين). «الحضور والانصراف» في الرئيسية بيسجّل حضور الموظف نفسه بس. */
var HR_VIEWS = {
  hrday: { ic: '📍', title: 'حضور النهارده', fn: function () { attToday(); } },
  hremps: { ic: '🗂', title: 'إدارة ملفات الموظفين', fn: function () { attEmps(); } },
  hrrep: { ic: '📊', title: 'التقارير', fn: function () { attReport(); } },
  hrsites: { ic: '🏗', title: 'مواقع الشركة', fn: function () { attSites(); } },
  hrset: { ic: '⚙️', title: 'الإعدادات', fn: function () { attSettingsTab(); } }
};
function openHrView(v) { S.view = v; A.edit = null; A.bulk = false; A.day = null; A.dayDate = ''; render(); }
function renderAtt() {
  if (!A.me) { $('app').innerHTML = ''; return attLoadMe(); }
  var admin = A.me.role === 'admin';
  // مدير مش بيسجّل بصمة: يفتح له حضور النهارده على طول
  if (S.view === 'att' && admin && (!A.me.employee || A.me.exempt)) { S.from = 'home'; return openHrView('hrday'); }
  if (S.view !== 'att' && !admin) { $('app').innerHTML = '<div class="empty">الصفحة دي لمديرين الموارد البشرية بس.</div>'; return; }
  if (S.view !== 'att' && !A.admin) { $('app').innerHTML = ''; return attLoadAdmin(); }
  $('app').innerHTML = '<div id="attBody"></div>';
  if (S.view === 'att') attMe(); else if (HR_VIEWS[S.view]) HR_VIEWS[S.view].fn();
}
function attLoadAdmin() {
  busy('بحمّل بيانات الإدارة…');
  ATT.call('admin').then(function (d) { A.admin = d; done(); renderAtt(); }).catch(fail);
}

// ---------- تسجيلي (الموظف) ----------
function attMe() {
  var me = A.me, today = me.today || [], last = today[today.length - 1], isIn = last && last.type === 'in';
  var h = '<div class="card"><div class="row"><div class="grow"><h2>' + esc(me.name || me.email) + '</h2><div class="muted" dir="ltr" style="text-align:right">' + esc(me.email) + '</div></div>' +
    '<span class="chip">' + fmtDayAr(me.now.date) + '</span></div>';
  if (me.exempt) {
    h += '<div class="alert ok">إنت معفي من البصمة، فمش مطلوب منك تسجّل حضور أو انصراف.</div></div>';
    $('attBody').innerHTML = h; return;
  }
  if (!me.employee) {
    h += '<div class="alert warn">إيميلك مش متسجل كموظف في نظام الحضور. ابعت الإيميل ده للإدارة علشان تضيفك.' + (me.role === 'admin' ? '<br>(إنت مدير: لو عايز تسجّل حضورك إنت كمان، ضيف نفسك من «إدارة ملفات الموظفين».)' : '') + '</div></div>';
    $('attBody').innerHTML = h; return;
  }
  h += '<div class="att-status ' + (isIn ? 'in' : '') + '">' + (isIn
    ? '✅ حاضر من <b>' + last.time + '</b> في «' + esc(last.siteName) + '»'
    : last ? '👋 انصرفت <b>' + last.time + '</b> من «' + esc(last.siteName) + '»' : '⏰ لسه ما سجّلتش حضور النهارده') + '</div>';
  var type = isIn ? 'out' : 'in';
  h += '<label class="btn block big att-btn ' + type + '">📸 ' + (isIn ? 'تسجيل انصراف' : 'تسجيل حضور') +
    '<input type="file" accept="image/*" capture="user" class="hide" onchange="attPunch(\'' + type + '\', this)"></label>' +
    '<div class="muted">هيتفتح الكاميرا الأمامية علشان صورة سيلفي، وبعدين الآب هيحدد مكانك. لازم تكون جوه الموقع وتكون شغّلت الـ GPS.</div>' +
    '<div class="muted" style="margin-top:4px">المواعيد: ' + esc(me.settings.start) + ' ← ' + esc(me.settings.end) + ' · السماح ' + me.settings.grace + ' دقيقة</div></div>';

  h += '<div class="card"><div class="row"><h3 class="grow">📍 مواقعك</h3><button class="btn ghost small" onclick="attWhere()">أنا فين؟</button></div>' +
    (me.sites.length ? me.sites.map(function (s) {
      var d = A.pos ? attDistance(A.pos.lat, A.pos.lng, s.lat, s.lng) : null;
      return '<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><b class="grow">' + esc(s.name) + '</b>' +
        (d == null ? '<span class="muted">النطاق ' + s.radius + ' م</span>' : '<span class="chip ' + (d <= s.radius ? 'stage-after' : 'stage-during') + '">' + (d <= s.radius ? 'جوه النطاق' : 'بعيد') + ' · ' + d + ' م</span>') + '</div>';
    }).join('') : '<div class="muted">مفيش مواقع متحددة ليك — كلّم الإدارة.</div>') +
    (A.pos ? '<div class="muted" style="margin-top:6px">دقة الـ GPS دلوقتي: ±' + A.pos.acc + ' م</div>' : '') + '</div>';

  if (today.length) {
    h += '<div class="card"><h3>النهارده</h3>' + today.map(function (r) {
      return '<div class="row" style="padding:5px 0"><span class="chip ' + (r.type === 'in' ? 'stage-after' : 'stage-before') + '">' + (r.type === 'in' ? 'حضور' : 'انصراف') + '</span>' +
        '<b>' + r.time + '</b><span class="grow muted">' + esc(r.siteName) + '</span>' + (r.late ? '<span class="chip stage-during">تأخير ' + minsAr(r.late) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  var m = me.month;
  if (m) {
    h += '<div class="card"><h3>الشهر ده</h3><div class="rep-stats"><div><b>' + m.present + '</b>يوم حضور</div><div><b>' + m.absent + '</b>غياب</div><div><b>' + m.lateDays + '</b>أيام تأخير</div><div><b>' + minsAr(m.mins).replace(' و ', '<br>') + '</b>ساعات</div></div>' +
      '<div class="table-wrap"><table><tr><th>اليوم</th><th>حضور</th><th>انصراف</th><th>ساعات</th><th></th></tr>' +
      m.days.slice().reverse().map(function (d) {
        return '<tr><td>' + fmtDayAr(d.date) + '</td><td>' + (d.firstIn || '—') + '</td><td>' + (d.lastOut || (d.open ? '…' : '—')) + '</td><td>' + minsAr(d.mins) + '</td><td>' +
          (d.leave ? '<span class="chip stage-before">إجازة ' + LEAVE_TYPES[d.leave] + '</span>' : d.weekend && !d.present ? '<span class="muted">إجازة</span>' : d.absent ? '<span class="chip stage-during">غياب</span>' : '') + (d.late ?'<span class="chip stage-during">تأخير ' + minsAr(d.late) + '</span>' : '') +
          (d.missingOut ? '<span class="chip stage-during">ما سجّلش انصراف</span>' : '') + '</td></tr>';
      }).join('') + '</table></div></div>';
  }
  $('attBody').innerHTML = h;
}
function attWhere() {
  busy('بحدد مكانك…');
  attGetPos().then(function (p) { A.pos = p; done(); attRR(); }).catch(function (e) { done(); alert(e.message); });
}
function attPunch(type, input) {
  var file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  var selfie;
  busy('بجهّز الصورة…');
  compressImage(file, 640, 0.7).then(function (img) {
    selfie = img.data;
    busy('بحدد مكانك… (ممكن ياخد لحد 15 ثانية)');
    return attGetPos();
  }).then(function (pos) {
    A.pos = pos;
    busy(type === 'in' ? 'بسجّل الحضور…' : 'بسجّل الانصراف…');
    return ATT.call('punch', { type: type, pos: pos, selfie: selfie, device: navigator.userAgent });
  }).then(function (r) {
    done();
    toast('✔ اتسجّل ' + (type === 'in' ? 'الحضور' : 'الانصراف') + ' ' + r.time + ' — ' + r.siteName + (r.late ? ' (تأخير ' + minsAr(r.late) + ')' : ''), 5000);
    return attLoadMe();
  }).catch(function (e) {
    done();
    var msg = e && e.message || String(e);
    if (/^AUTH:/.test(msg)) return fail(e);
    alert('ما اتسجّلش:\n' + msg);
  });
}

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
  var h = '<div class="card no-print"><div class="row"><input type="date" class="grow" value="' + d.date + '" onchange="A.dayDate=this.value;attToday()">' +
    '<button class="btn ghost small" onclick="A.day=null;attToday()">تحديث</button></div>' +
    (d.weekend ? '<div class="alert warn">' + d.dow + ' — يوم إجازة.</div>' : '') +
    '<div class="rep-stats"><div><b>' + cnt.in + '</b>في الموقع دلوقتي</div><div><b>' + cnt.out + '</b>انصرفوا</div><div><b>' + cnt.absent + '</b>ما حضروش</div><div><b>' + cnt.late + '</b>متأخرين</div></div>' +
    (cnt.leave ? '<div class="muted">في إجازة النهارده: ' + cnt.leave + '</div>' : '') + '</div>';
  if (!es.length) h += '<div class="empty">مفيش موظفين لسه — ضيفهم من «إدارة ملفات الموظفين».</div>';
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
  var h = '<div class="entry" onclick="A.open[\'' + e.email + '\']=!A.open[\'' + e.email + '\'];attRR()" style="cursor:pointer;margin:8px 0 0"><div class="row">' +
    '<span class="chip ' + (e.status === 'in' ? 'stage-after' : e.status === 'out' || e.status === 'leave' ? 'stage-before' : 'stage-during') + '">' + (e.status === 'in' ? 'في الموقع' : e.status === 'out' ? 'انصرف' : e.status === 'leave' ? 'إجازة ' + LEAVE_TYPES[e.leave] : 'لسه') + '</span>' +
    '<b class="grow">' + esc(e.name) + '</b>' + (e.firstIn ? '<span>' + e.firstIn + (e.lastOut ? ' ← ' + e.lastOut : '') + '</span>' : '') + '</div>' +
    (e.late || e.mins ? '<div class="muted">' + [e.late ? '<span style="color:var(--err)">تأخير ' + minsAr(e.late) + '</span>' : '', e.mins ? minsAr(e.mins) : ''].filter(Boolean).join(' · ') + '</div>' : '');
  if (A.open[e.email] && e.pairs.length) {
    h += e.pairs.map(function (p) {
      return '<div class="row" style="margin-top:8px;align-items:flex-start">' + attPhotoBox(p.inSelfie, 'حضور ' + p.in + '<br>' + esc(p.inSite)) +
        (p.out ? attPhotoBox(p.outSelfie, 'انصراف ' + p.out + '<br>' + esc(p.outSite)) : '') + '</div>';
    }).join('');
  }
  return h + '</div>';
}
var ATT_PHOTOS = {};
function attPhotoBox(id, cap) {
  return '<div style="text-align:center;font-size:12px"><img class="att-selfie" data-sid="' + esc(id) + '" alt="">' + '<div>' + cap + '</div></div>';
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
function attReport() {
  var month = A.repMonth || A.me.now.date.slice(0, 7);
  var h = '<div class="card no-print"><h3>تقرير الحضور الشهري</h3><div class="row"><input type="month" class="grow" value="' + month + '" onchange="A.repMonth=this.value;A.rep=null;attRR()">' +
    '<button class="btn" onclick="attBuildReport()">عرض التقرير</button></div>' +
    '<label class="row" style="margin-top:8px"><input type="checkbox" style="width:auto" ' + (A.repDetail ? 'checked' : '') + ' onchange="A.repDetail=this.checked;attRR()"> تفاصيل يومية لكل موظف</label>' +
    (A.rep ? '<div class="row" style="margin-top:8px"><button class="btn secondary" onclick="window.print()">🖨 طباعة / PDF</button><button class="btn ghost" onclick="attCsv()">⬇ Excel (CSV)</button></div>' : '') +
    (A.admin.sheetUrl ? '<div style="margin-top:8px"><a target="_blank" href="' + A.admin.sheetUrl + '">فتح شيت الحضور على جوجل ↗</a></div>' : '') + '</div>';
  if (A.rep && A.rep.month === month) h += attReportHtml(A.rep);
  $('attBody').innerHTML = h;
}
function attBuildReport() {
  busy('بحسب التقرير…');
  ATT.call('report', { month: A.repMonth || A.me.now.date.slice(0, 7) }).then(function (r) { A.rep = r; done(); attRR(); }).catch(fail);
}
var AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
function attReportHtml(r) {
  var st = r.settings, es = r.employees, mo = AR_MONTHS[+r.month.slice(5) - 1] + ' ' + r.month.slice(0, 4);
  var wk = attWeekend(st).map(function (x) { return ATT_DOW[x]; }).join(' و ');
  var tot = { present: 0, absent: 0, lateDays: 0, mins: 0 };
  es.forEach(function (e) { tot.present += e.present; tot.absent += e.absent; tot.lateDays += e.lateDays; tot.mins += e.mins; });
  var h = '<div class="rep"><div class="rep-head"><img src="logo-dark.svg" alt=""><div class="grow"><div class="muted">المرمم المصري — Egyrestorer</div>' +
    '<h1>تقرير الحضور والانصراف — ' + mo + '</h1><div class="muted">المواعيد ' + st.start + ' ← ' + st.end + ' · السماح ' + st.grace + ' دقيقة · الإجازة: ' + (wk || 'مفيش') +
    ' · محسوب لحد ' + r.days + ' يوم من الشهر</div></div></div>';
  h += '<div class="rep-stats"><div><b>' + es.length + '</b>موظف</div><div><b>' + tot.present + '</b>يوم حضور</div><div><b>' + tot.absent + '</b>يوم غياب</div><div><b>' + tot.lateDays + '</b>يوم تأخير</div></div>';
  h += '<h2>الملخص</h2><div class="table-wrap" style="max-height:none"><table><tr><th>الموظف</th><th>أيام العمل</th><th>حضر</th><th>غاب</th><th>أيام تأخير</th><th>إجمالي التأخير</th><th>انصراف بدري</th><th>الساعات</th><th>ما سجّلش انصراف</th><th>اشتغل في إجازة</th><th>إجازات</th></tr>' +
    es.map(function (e) {
      return '<tr><td><b>' + esc(e.name) + '</b></td><td>' + e.workDays + '</td><td>' + e.present + '</td><td' + (e.absent ? ' style="color:var(--err)"' : '') + '>' + e.absent + '</td><td>' + e.lateDays + '</td><td>' + minsAr(e.lateMins) +
        '</td><td>' + minsAr(e.earlyMins) + '</td><td>' + minsAr(e.mins) + '</td><td>' + (e.missingOut || '—') + '</td><td>' + (e.extraDays || '—') + '</td><td>' + attLeaveSum(e) + '</td></tr>';
    }).join('') + '</table></div>';
  if (A.repDetail) {
    h += '<h2>التفاصيل اليومية</h2>' + es.map(function (e) {
      return '<h3>' + esc(e.name) + ' — حضر ' + e.present + ' من ' + e.workDays + '</h3><table><tr><th>اليوم</th><th>حضور</th><th>انصراف</th><th>الساعات</th><th>الموقع</th><th>ملاحظة</th></tr>' +
        e.days.map(function (d) {
          var note = [];
          if (d.leave) note.push('إجازة ' + LEAVE_TYPES[d.leave]);
          else if (d.weekend) note.push(d.present ? 'اشتغل في إجازة' : 'إجازة');
          if (d.absent) note.push('غياب');
          if (d.late) note.push('تأخير ' + minsAr(d.late));
          if (d.early) note.push('انصراف بدري ' + minsAr(d.early));
          if (d.missingOut) note.push('ما سجّلش انصراف');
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
function attCsv() {
  var r = A.rep, rows = [['الموظف', 'الإيميل', 'أيام العمل', 'حضر', 'غاب', 'أيام تأخير', 'التأخير (دقيقة)', 'انصراف بدري (دقيقة)', 'الساعات', 'ما سجّلش انصراف', 'اشتغل في إجازة', 'أيام إجازة', 'تفاصيل الإجازات']];
  r.employees.forEach(function (e) { rows.push([e.name, e.email, e.workDays, e.present, e.absent, e.lateDays, e.lateMins, e.earlyMins, (e.mins / 60).toFixed(2), e.missingOut, e.extraDays, e.leaveDays || 0, attLeaveSum(e).replace('—', '')]); });
  rows.push([]); rows.push(['التفاصيل']); rows.push(['الموظف', 'التاريخ', 'اليوم', 'حضور', 'انصراف', 'الساعات', 'تأخير (دقيقة)', 'انصراف بدري (دقيقة)', 'الموقع', 'ملاحظة']);
  r.employees.forEach(function (e) {
    e.days.forEach(function (d) {
      rows.push([e.name, d.date, d.dow, d.firstIn, d.lastOut, (d.mins / 60).toFixed(2), d.late, d.early, d.sites.join(' / '),
        [d.leave ? 'إجازة ' + LEAVE_TYPES[d.leave] : d.weekend ? 'إجازة' : '', d.absent ? 'غياب' : '', d.missingOut ? 'ما سجّلش انصراف' : ''].filter(Boolean).join(' ')]);
    });
  });
  var csv = '﻿' + rows.map(function (row) { return row.map(function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'الحضور ' + r.month + '.csv'; document.body.appendChild(a); a.click(); a.remove();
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
      '<label class="row" style="margin-top:8px"><input id="as_act" type="checkbox" style="width:auto" ' + (s.active !== false ? 'checked' : '') + '> الموقع شغال</label>' +
      '<div class="row" style="margin-top:12px"><button class="btn grow" onclick="attSaveSite()">حفظ</button><button class="btn ghost" onclick="A.edit=null;attRR()">إلغاء</button></div></div>';
  } else h += '<button class="btn block big" onclick="A.edit={kind:\'site\',v:{}};attRR()">+ موقع جديد</button>';
  if (!ad.sites.length) h += '<div class="empty">لسه مفيش مواقع.</div>';
  ad.sites.forEach(function (s, i) {
    h += '<div class="list-item" onclick="A.edit={kind:\'site\',v:Object.assign({},A.admin.sites[' + i + '])};attRR();window.scrollTo(0,0)"><div class="grow"><b>' + esc(s.name) + '</b><div class="muted" dir="ltr" style="text-align:right">' +
      (+s.lat).toFixed(5) + ', ' + (+s.lng).toFixed(5) + '</div></div><span class="chip">' + s.radius + ' م</span>' + (s.active === false ? '<span class="chip stage-during">موقوف</span>' : '') +
      '<a class="btn ghost small" target="_blank" onclick="event.stopPropagation()" href="https://www.google.com/maps?q=' + s.lat + ',' + s.lng + '">خريطة</a></div>';
  });
  $('attBody').innerHTML = h;
}
function attParseLL(t) {
  t = String(t || '');
  var m = /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(t) || /[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/.exec(t) || /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(t) || /(-?\d{1,2}\.\d+)\s*[,،\s]\s*(-?\d{1,3}\.\d+)/.exec(t);
  return m ? { lat: +m[1], lng: +m[2] } : null;
}
function attSiteHere() {
  busy('بحدد مكانك…');
  attGetPos().then(function (p) {
    done(); $('as_ll').value = p.lat.toFixed(6) + ', ' + p.lng.toFixed(6);
    toast('اتحدد مكانك بدقة ±' + p.acc + ' متر', 4000);
  }).catch(function (e) { done(); alert(e.message); });
}
function attSaveSite() {
  var ll = attParseLL($('as_ll').value);
  if (!ll) return alert('مش قادر أقرا الإحداثيات. اكتبها كده: 31.2001, 29.9187');
  var s = Object.assign({}, A.edit.v, { name: $('as_name').value, lat: ll.lat, lng: ll.lng, radius: +$('as_r').value, active: $('as_act').checked });
  busy('بحفظ الموقع…');
  ATT.call('saveSite', { site: s }).then(function (sites) { A.admin.sites = sites; A.edit = null; done(); toast('✔ اتحفظ'); attLoadMeQuiet(); attRR(); }).catch(fail);
}
function attLoadMeQuiet() { ATT.call('me').then(function (me) { A.me = me; }).catch(function () { }); }

// ---------- الموظفين ----------
function attEmps() {
  var ad = A.admin, h = '';
  if (A.edit && A.edit.kind === 'emp') {
    var e = A.edit.v, all = !e.sites || e.sites === 'all', sel = all ? [] : String(e.sites).split(',');
    h += '<div class="card"><h3>' + (e.email && A.edit.existing ? 'تعديل موظف' : 'موظف جديد') + '</h3>' +
      '<label>الاسم</label><input id="ae_name" value="' + esc(e.name || '') + '">' +
      '<label style="margin-top:8px;display:block">إيميل جوجل (Gmail)</label><input id="ae_email" type="email" dir="ltr" value="' + esc(e.email || '') + '" ' + (A.edit.existing ? 'disabled' : '') + ' placeholder="name@gmail.com">' +
      '<label style="margin-top:8px;display:block">الصلاحية</label><select id="ae_role"><option value="employee">موظف — يسجّل حضوره بس</option><option value="admin"' + (e.role === 'admin' ? ' selected' : '') + '>مدير — يشوف الكل ويعدّل</option></select>' +
      '<label style="margin-top:8px;display:block">المواقع اللي يسجّل فيها</label>' +
      '<label class="row"><input type="checkbox" id="ae_all" style="width:auto" ' + (all ? 'checked' : '') + ' onchange="document.getElementById(\'ae_sites\').style.display=this.checked?\'none\':\'block\'"> كل المواقع</label>' +
      '<div id="ae_sites" style="display:' + (all ? 'none' : 'block') + '">' + ad.sites.map(function (s) {
        return '<label class="row"><input type="checkbox" class="ae_site" value="' + esc(s.id) + '" style="width:auto" ' + (sel.indexOf(String(s.id)) >= 0 ? 'checked' : '') + '> ' + esc(s.name) + '</label>';
      }).join('') + '</div>' +
      '<label style="margin-top:8px;display:block">رصيد الإجازة السنوي (أيام)</label><input id="ae_annual" type="number" inputmode="numeric" value="' + (e.annual === '' || e.annual == null ? '' : e.annual) + '" placeholder="الافتراضي: ' + ad.settings.annualDays + '">' +
      '<div class="muted">سيبه فاضي علشان ياخد الرصيد الافتراضي من الإعدادات.</div>' +
      '<label class="row" style="margin-top:8px"><input id="ae_act" type="checkbox" style="width:auto" ' + (e.active !== false ? 'checked' : '') + '> شغال (لو اتشال، ما يقدرش يسجّل)</label>' +
      '<div class="row" style="margin-top:12px"><button class="btn grow" onclick="attSaveEmp()">حفظ</button><button class="btn ghost" onclick="A.edit=null;attRR()">إلغاء</button></div></div>';
  } else if (A.bulk) {
    h += '<div class="card"><h3>إضافة موظفين كتير مرة واحدة</h3><div class="muted">كل موظف في سطر: الاسم، وبعدين فاصلة، وبعدين الإيميل. كلهم هيتسجلوا «موظف» في كل المواقع، وتقدر تعدّل أي حد بعدين.</div>' +
      '<textarea id="ae_bulk" rows="8" dir="auto" placeholder="أحمد محمد، ahmed@gmail.com&#10;محمود علي، mahmoud@gmail.com"></textarea>' +
      '<div class="row" style="margin-top:10px"><button class="btn grow" onclick="attBulkSave()">إضافة</button><button class="btn ghost" onclick="A.bulk=false;attRR()">إلغاء</button></div></div>';
  } else {
    h += '<div class="row" style="margin-bottom:12px"><button class="btn grow" onclick="A.edit={kind:\'emp\',v:{}};attRR()">+ موظف</button><button class="btn secondary" onclick="A.bulk=true;attRR()">+ كذا موظف</button></div>';
  }
  var act = ad.employees.filter(function (e) { return e.active !== false; });
  h += '<div class="alert warn">كل إيميل هنا لازم يتضاف كمان في <b>Test users</b> على Google Cloud، وإلا جوجل مش هيخلّيه يدخل الآب.' +
    (act.length ? '<br><button class="btn ghost small" style="margin-top:6px" onclick="attCopyEmails()">📋 نسخ كل الإيميلات (' + act.length + ')</button>' : '') + '</div>';
  if (!ad.employees.length) h += '<div class="empty">لسه مفيش موظفين.</div>';
  var siteName = {}; ad.sites.forEach(function (s) { siteName[s.id] = s.name; });
  ad.employees.slice().sort(function (a, b) { return (b.active !== false) - (a.active !== false) || a.name.localeCompare(b.name, 'ar'); }).forEach(function (e) {
    var sites = !e.sites || e.sites === 'all' ? 'كل المواقع' : String(e.sites).split(',').map(function (id) { return siteName[id] || id; }).join('، ');
    h += '<div class="list-item" onclick="attEditEmp(\'' + esc(e.email) + '\')"' + (e.active === false ? ' style="opacity:.55"' : '') + '><div class="grow"><b>' + esc(e.name) + '</b>' +
      '<div class="muted" dir="ltr" style="text-align:right">' + esc(e.email) + '</div><div class="muted">' + esc(sites) + '</div></div>' +
      (e.role === 'admin' ? '<span class="chip on">مدير</span>' : '') + (e.active === false ? '<span class="chip">موقوف</span>' : '') + '</div>';
  });
  $('attBody').innerHTML = h;
}
function attEditEmp(email) {
  var e = A.admin.employees.filter(function (x) { return x.email === email; })[0];
  A.edit = { kind: 'emp', v: Object.assign({}, e), existing: true }; attRR(); window.scrollTo(0, 0);
}
function attSaveEmp() {
  var sites = $('ae_all').checked ? 'all' : Array.prototype.map.call(document.querySelectorAll('.ae_site:checked'), function (c) { return c.value; }).join(',');
  if (!sites) return alert('اختار موقع واحد على الأقل، أو «كل المواقع».');
  var e = { name: $('ae_name').value, email: $('ae_email').value, role: $('ae_role').value, sites: sites, active: $('ae_act').checked, annual: normDigits($('ae_annual').value).trim() };
  busy('بحفظ الموظف…');
  ATT.call('saveEmployee', { employee: e }).then(function (list) { A.admin.employees = list; A.edit = null; A.day = null; done(); toast('✔ اتحفظ'); attLoadMeQuiet(); attRR(); }).catch(fail);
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
      done(); A.bulk = false; A.day = null;
      toast('✔ اتضاف ' + (items.length - errs.length) + ' موظف', 4000);
      if (errs.length) alert('ما اتضافوش:\n' + errs.join('\n'));
      return attRR();
    }
    busy('بضيف ' + (i + 1) + ' من ' + items.length + '…');
    ATT.call('saveEmployee', { employee: items[i] }).then(function (list) { A.admin.employees = list; }, function (e) { errs.push(items[i].email + ': ' + e.message); })
      .then(function () { i++; next(); });
  })();
}
function attCopyEmails() {
  var t = A.admin.employees.filter(function (e) { return e.active !== false; }).map(function (e) { return e.email; }).join(', ');
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('✔ اتنسخت — الصقها في Test users', 4000); }, function () { prompt('انسخ الإيميلات دي:', t); });
}

// ---------- الإعدادات ----------
function attSettingsTab() {
  var st = A.admin.settings, wk = attWeekend(st);
  var h = '<div class="card"><h3>مواعيد العمل</h3><div class="row"><div class="grow"><label>الحضور</label><input id="at_start" type="time" value="' + esc(st.start) + '"></div>' +
    '<div class="grow"><label>الانصراف</label><input id="at_end" type="time" value="' + esc(st.end) + '"></div></div>' +
    '<label style="margin-top:8px;display:block">دقايق السماح قبل ما يتحسب تأخير</label><input id="at_grace" type="number" inputmode="numeric" value="' + st.grace + '">' +
    '<div class="muted">مثلًا 15: اللي يسجّل 08:14 مش متأخر، واللي يسجّل 08:20 متأخر 20 دقيقة.</div>' +
    '<label style="margin-top:8px;display:block">أيام الإجازة</label><div>' + ATT_DOW.map(function (d, i) {
      return '<label class="chip tog' + (wk.indexOf(i) >= 0 ? ' sel' : '') + '"><input type="checkbox" class="at_wk hide" value="' + i + '" ' + (wk.indexOf(i) >= 0 ? 'checked' : '') + ' onchange="this.parentNode.classList.toggle(\'sel\',this.checked)">' + d + '</label>';
    }).join('') + '</div>' +
    '<label style="margin-top:8px;display:block">أقصى خطأ مقبول في الـ GPS (متر)</label><input id="at_acc" type="number" inputmode="numeric" value="' + st.maxAcc + '">' +
    '<div class="muted">لو دقة الموبايل أسوأ من كده التسجيل يترفض. 100 مناسب؛ ارفعه لو المواقع مقفولة والإشارة ضعيفة.</div>' +
    '<h3 style="margin-top:16px">الإجازات</h3>' +
    '<div class="row"><div class="grow"><label>الرصيد السنوي الافتراضي (أيام)</label><input id="at_annual" type="number" inputmode="numeric" value="' + st.annualDays + '"></div>' +
    '<div class="grow"><label>أقصى عارضة في السنة</label><input id="at_casual" type="number" inputmode="numeric" value="' + st.casualMax + '"></div></div>' +
    '<div class="muted">الاعتيادي والعارضة بيتخصموا من نفس الرصيد. المرضي وبدون أجر ما بيتخصموش. تقدر تدّي موظف رصيد مختلف من «إدارة ملفات الموظفين».</div>' +
    '<button class="btn block" style="margin-top:12px" onclick="attSaveSettings()">حفظ الإعدادات</button></div>';
  $('attBody').innerHTML = h;
}
function attSaveSettings() {
  var o = { start: $('at_start').value, end: $('at_end').value, grace: normDigits($('at_grace').value), maxAcc: normDigits($('at_acc').value),
    annualDays: normDigits($('at_annual').value), casualMax: normDigits($('at_casual').value),
    weekend: Array.prototype.map.call(document.querySelectorAll('.at_wk:checked'), function (c) { return c.value; }).join(',') };
  busy('بحفظ…');
  ATT.call('saveSettings', { settings: o }).then(function (st) { A.admin.settings = st; A.day = null; A.rep = null; done(); toast('✔ اتحفظت الإعدادات'); attLoadMeQuiet(); attRR(); }).catch(fail);
}

// ================= الإجازات =================
var LV = { tab: 'mine', form: false, add: false, data: null, year: '' };
var LEAVE_CHIP = { pending: 'stage-during', approved: 'stage-after', rejected: '', cancelled: '' };
function openLeaves() { S.view = 'leaves'; LV.tab = S.from === 'hr' ? 'req' : 'mine'; LV.form = false; LV.add = false; LV.data = null; render(); }
function lvTab(t) { LV.tab = t; LV.form = false; LV.add = false; renderLeaves(); }
function lvRR() { var y = window.scrollY; renderLeaves(); window.scrollTo(0, y); }
function lvDays(from, to) {
  if (!attValidDate(from) || !attValidDate(to) || to < from) return 0;
  return attWorkDays(from, to, A.me.settings).length;
}
function fmtRange(l) { return l.from === l.to ? fmtDayAr(l.from) : fmtDayAr(l.from) + ' ← ' + fmtDayAr(l.to); }
function renderLeaves() {
  if (!A.me) { $('app').innerHTML = ''; busy('بحمّل بياناتك…'); return ATT.call('me').then(function (me) { A.me = me; done(); renderLeaves(); }).catch(fail); }
  var me = A.me, admin = me.role === 'admin' || !!me.leaveApprover, hr = admin && S.from === 'hr', h = '';
  if (admin) {
    h += '<div class="tabs no-print">' + (hr ? [] : [['mine', 'إجازاتي']]).concat([['req', 'الطلبات' + (me.pendingLeaves ? ' (' + me.pendingLeaves + ')' : '')], ['bal', me.role === 'admin' ? 'الأرصدة' : 'أرصدة القسم']]).map(function (t) {
      return '<button class="' + (LV.tab === t[0] ? 'on' : '') + '" onclick="lvTab(\'' + t[0] + '\')">' + t[1] + '</button>';
    }).join('') + '</div>';
  }
  h += '<div id="lvBody"></div>';
  $('app').innerHTML = h;
  var tab = admin ? LV.tab : 'mine';
  if (tab === 'mine') lvMine();
  else if (!LV.data) lvLoad();
  else if (tab === 'req') lvRequests();
  else lvBalances();
}
function lvLoad() {
  busy('بحمّل الإجازات…');
  ATT.call('leaves', { year: LV.year }).then(function (d) { LV.data = d; done(); lvRR(); }).catch(fail);
}
function lvTypeOptions(sel) {
  return Object.keys(LEAVE_TYPES).map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + LEAVE_TYPES[k] + '</option>'; }).join('');
}
function lvFormHtml(forAdmin) {
  var today = A.me.now.date;
  return '<div class="card"><h3>' + (forAdmin ? 'تسجيل إجازة لموظف' : 'طلب إجازة') + '</h3>' +
    (forAdmin ? '<label>الموظف</label><select id="lv_emp">' + LV.data.balances.map(function (b) { return '<option value="' + esc(b.email) + '">' + esc(b.name) + '</option>'; }).join('') + '</select>' : '') +
    '<label>نوع الإجازة</label><select id="lv_type">' + lvTypeOptions('annual') + '</select>' +
    '<div class="row"><div class="grow"><label>من</label><input id="lv_from" type="date" value="' + today + '" onchange="if($(\'lv_to\').value<this.value)$(\'lv_to\').value=this.value;lvCount()"></div>' +
    '<div class="grow"><label>لحد</label><input id="lv_to" type="date" value="' + today + '" onchange="lvCount()"></div></div>' +
    '<div id="lv_count" class="muted" style="margin-top:4px"></div>' +
    '<label>' + (forAdmin ? 'ملاحظة' : 'السبب (اختياري)') + '</label><textarea id="lv_note" rows="2"></textarea>' +
    (forAdmin ? '<div class="muted">الإجازة اللي بتسجّلها الإدارة بتتسجل «موافقة» على طول.</div>' : '<div class="muted">الطلب بيروح لمدير قسمك، وبعده لمدير مشروعك لو متعيّن على مشروع، وبعدهم للموارد البشرية للموافقة النهائية. الإجازة ما بتتحسبش غير بعد الموافقة النهائية.</div>') +
    '<div class="row" style="margin-top:12px"><button class="btn grow" onclick="lvSubmit(' + (forAdmin ? 'true' : 'false') + ')">' + (forAdmin ? 'تسجيل' : 'ابعت الطلب') + '</button>' +
    '<button class="btn ghost" onclick="LV.form=false;LV.add=false;lvRR()">إلغاء</button></div></div>';
}
function lvCount() {
  var n = lvDays($('lv_from').value, $('lv_to').value), el = $('lv_count');
  if (el) el.innerHTML = n ? '<b>' + n + '</b> يوم عمل (من غير أيام الإجازة الأسبوعية)' : '<span style="color:var(--err)">الفترة دي ما فيهاش أيام عمل، أو التاريخ غلط.</span>';
}
function lvSubmit(forAdmin) {
  var l = { type: $('lv_type').value, from: $('lv_from').value, to: $('lv_to').value, note: $('lv_note').value };
  if (!lvDays(l.from, l.to)) return alert('اختار فترة فيها أيام عمل.');
  busy(forAdmin ? 'بسجّل الإجازة…' : 'ببعت الطلب…');
  var call = forAdmin ? ATT.call('leaveAdd', { email: $('lv_emp').value, leave: l }) : ATT.call('leaveRequest', { leave: l });
  call.then(function () {
    done(); toast(forAdmin ? '✔ اتسجلت الإجازة' : '✔ الطلب اتبعت للإدارة', 4000);
    LV.form = false; LV.add = false; LV.data = null; A.day = null; A.rep = null; A.me = null;
    renderLeaves();
  }).catch(function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); alert('ما اتبعتش:\n' + e.message); });
}

function lvMine() {
  var me = A.me, h = '';
  if (!me.employee) {
    $('lvBody').innerHTML = '<div class="alert warn">إيميلك مش متسجل كموظف، فمفيش رصيد إجازات ليك.' + (me.role === 'admin' ? ' (إنت مدير: الطلبات والأرصدة في التبويبات اللي فوق.)' : ' كلّم الإدارة.') + '</div>';
    return;
  }
  var b = me.balance;
  h += '<div class="card"><h2>رصيدك ' + b.year + '</h2><div class="rep-stats"><div><b>' + Math.max(0, b.remaining) + '</b>متبقي</div><div><b>' + b.used + '</b>اتاخد</div><div><b>' + b.pending + '</b>مستني الموافقة</div><div><b>' + b.annual + '</b>الرصيد السنوي</div></div>' +
    '<div class="muted">العارضة: اتاخد ' + b.casualUsed + ' من ' + b.casualMax + (b.sick ? ' · مرضي: ' + b.sick + ' يوم' : '') + (b.unpaid ? ' · بدون أجر: ' + b.unpaid + ' يوم' : '') + '</div></div>';
  h += LV.form ? lvFormHtml(false) : '<button class="btn block big" onclick="LV.form=true;lvRR();lvCount()">+ طلب إجازة</button>';
  h += '<div class="card"><h3>طلباتك</h3>' + (me.leaves.length ? me.leaves.map(function (l) {
    return '<div class="entry"><div class="row"><span class="chip ' + LEAVE_CHIP[l.status] + '">' + LEAVE_STATUS[l.status] + '</span><b class="grow">' + LEAVE_TYPES[l.type] + ' — ' + l.days + ' يوم</b>' +
      (l.status === 'pending' ? '<button class="btn ghost small" onclick="lvCancel(\'' + esc(l.id) + '\')">إلغاء الطلب</button>' : '') + '</div>' +
      '<div class="muted">' + fmtRange(l) + (l.note ? ' · ' + esc(l.note) : '') + '</div>' + lvStageHtml(l) +
      (l.reply ? '<div class="muted">رد الإدارة: ' + esc(l.reply) + '</div>' : '') + '</div>';
  }).join('') : '<div class="muted">مفيش طلبات لسه.</div>') + '</div>';
  $('lvBody').innerHTML = h;
  if (LV.form) lvCount();
}
function lvCancel(id) {
  if (!confirm('تلغي طلب الإجازة ده؟')) return;
  busy('بلغي الطلب…');
  ATT.call('leaveCancel', { id: id }).then(function () { done(); toast('✔ الطلب اتلغى'); A.me = null; LV.data = null; renderLeaves(); }).catch(fail);
}

function lvRequests() {
  var d = LV.data, h = '', hr = A.me.role === 'admin';
  if (hr) h += LV.add ? lvFormHtml(true) : '<button class="btn block big" onclick="LV.add=true;lvRR();lvCount()">+ تسجيل إجازة لموظف</button>';
  h += '<div class="card no-print"><div class="row"><label class="grow" style="margin:0">سنة</label><input type="number" style="width:110px" value="' + d.year + '" onchange="LV.year=this.value;LV.data=null;lvRR()">' +
    '<button class="btn ghost small" onclick="LV.data=null;lvRR()">تحديث</button></div>' +
    '<div class="muted" style="margin-top:6px">الطلب بيعدّي على مدير القسم، وبعده مدير المشروع، وبعدهم الموافقة النهائية من الموارد البشرية.</div></div>';
  var pend = d.leaves.filter(function (l) { return l.status === 'pending' && l.canAct; }),
    waiting = d.leaves.filter(function (l) { return l.status === 'pending' && !l.canAct; }),
    rest = d.leaves.filter(function (l) { return l.status !== 'pending'; });
  h += '<h3 class="section-head">مستنية ردّك (' + pend.length + ')</h3>';
  if (!pend.length) h += '<div class="muted" style="margin:0 4px 12px">مفيش طلبات جديدة.</div>';
  var bal = {}; d.balances.forEach(function (b) { bal[b.email] = b; });
  pend.forEach(function (l) {
    var b = bal[l.email], final = l.stage !== 'dept' && l.stage !== 'pm';
    h += '<div class="entry"><div class="row"><b class="grow">' + esc(l.name) + '</b><span class="chip">' + LEAVE_TYPES[l.type] + ' — ' + l.days + ' يوم</span></div>' +
      '<div class="muted">' + fmtRange(l) + ' · اتطلب ' + esc(l.requested) + '</div>' + (l.note ? '<div>' + esc(l.note) + '</div>' : '') +
      lvStageHtml(l) +
      (b && (l.type === 'annual' || l.type === 'casual') ? '<div class="muted">رصيده المتبقي بعد الطلب ده: ' + b.remaining + ' يوم</div>' : '') +
      '<div class="row" style="margin-top:8px"><button class="btn grow" onclick="lvDecide(\'' + esc(l.id) + '\',\'approved\')">✔ ' + (final ? 'موافقة نهائية' : l.stage === 'pm' ? 'موافقة مدير المشروع' : 'موافقة مدير القسم') + '</button>' +
      '<button class="btn ghost grow" onclick="lvDecide(\'' + esc(l.id) + '\',\'rejected\')">✕ رفض</button></div></div>';
  });
  if (waiting.length) {
    h += '<h3 class="section-head">مستنية حد تاني (' + waiting.length + ')</h3>';
    waiting.forEach(function (l) {
      h += '<div class="entry"><div class="row"><b class="grow">' + esc(l.name) + '</b><span class="chip">' + LEAVE_TYPES[l.type] + ' — ' + l.days + ' يوم</span></div>' +
        '<div class="muted">' + fmtRange(l) + '</div>' + lvStageHtml(l) + '</div>';
    });
  }
  h += '<h3 class="section-head">السجل</h3>';
  if (!rest.length) h += '<div class="muted" style="margin:0 4px">مفيش.</div>';
  rest.forEach(function (l) {
    h += '<div class="entry"><div class="row"><span class="chip ' + LEAVE_CHIP[l.status] + '">' + LEAVE_STATUS[l.status] + '</span><b class="grow">' + esc(l.name) + '</b><span>' + LEAVE_TYPES[l.type] + ' — ' + l.days + ' يوم</span></div>' +
      '<div class="muted">' + fmtRange(l) + (l.reply ? ' · ' + esc(l.reply) : '') + '</div>' +
      (l.status === 'approved' && hr ? '<button class="btn ghost small" style="margin-top:6px" onclick="lvDecide(\'' + esc(l.id) + '\',\'rejected\',true)">إلغاء الموافقة</button>' : '') + '</div>';
  });
  $('lvBody').innerHTML = h;
  if (LV.add) lvCount();
}
/** فين الطلب دلوقتي في دورة الموافقة. */
function lvStageHtml(l) {
  if (l.status !== 'pending') return '';
  var ok = (l.deptBy ? ' <span class="muted">✔ مدير القسم وافق ' + esc(l.deptAt || '') + '</span>' : '') + (l.pmBy ? ' <span class="muted">✔ مدير المشروع وافق ' + esc(l.pmAt || '') + '</span>' : '');
  return '<div><span class="chip warn">' + (l.stage === 'dept' ? 'عند مدير القسم' : l.stage === 'pm' ? 'عند مدير المشروع' : 'عند الموارد البشرية') + '</span>' + ok + '</div>';
}
function lvDecide(id, decision, undo) {
  var reply = '';
  if (decision === 'rejected') {
    reply = prompt(undo ? 'إلغاء الموافقة على الإجازة دي — السبب (اختياري):' : 'سبب الرفض (اختياري):', '');
    if (reply === null) return;
  }
  busy('بحفظ…');
  ATT.call('leaveDecide', { id: id, decision: decision, reply: reply }).then(function () {
    done(); toast(decision === 'approved' ? '✔ اتوافق على الإجازة' : '✔ اتحفظ');
    LV.data = null; A.me = null; A.day = null; A.rep = null; renderLeaves();
  }).catch(fail);
}
function lvBalances() {
  var d = LV.data;
  var h = '<div class="card"><h3>أرصدة الإجازات ' + d.year + '</h3><div class="table-wrap"><table><tr><th>الموظف</th><th>الرصيد</th><th>اتاخد</th><th>مستني</th><th>متبقي</th><th>عارضة</th><th>مرضي</th><th>بدون أجر</th></tr>' +
    d.balances.map(function (b) {
      return '<tr><td><b>' + esc(b.name) + '</b></td><td>' + b.annual + '</td><td>' + b.used + '</td><td>' + (b.pending || '—') + '</td><td' + (b.remaining <= 0 ? ' style="color:var(--err)"' : '') + '><b>' + b.remaining + '</b></td><td>' +
        b.casualUsed + '/' + b.casualMax + '</td><td>' + (b.sick || '—') + '</td><td>' + (b.unpaid || '—') + '</td></tr>';
    }).join('') + '</table></div>' +
    (d.balances.length ? '' : '<div class="muted">مفيش موظفين.</div>') +
    '<div class="muted" style="margin-top:8px">تغيير رصيد موظف: الحضور والانصراف ← الموظفين ← اضغط على اسمه.</div></div>';
  $('lvBody').innerHTML = h;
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
      sites: function () { return d.sites.slice(); },
      employees: function () { return d.employees.slice(); },
      settings: function () { return Object.assign({}, d.settings); },
      recs: function (from, to) { return d.log.filter(function (r) { return r.date >= from && r.date <= to; }); },
      today: function (email, date) { return d.log.filter(function (r) { return r.date === date && r.email === email; }); },
      append: function (r) { d.log.push(r); },
      saveSite: function (s) { var i = d.sites.map(function (x) { return x.id; }).indexOf(s.id); if (i >= 0) d.sites[i] = s; else d.sites.push(s); },
      saveEmployee: function (e) { var i = d.employees.map(function (x) { return x.email; }).indexOf(e.email); if (i >= 0) d.employees[i] = e; else d.employees.push(e); },
      saveSettings: function (o) { Object.assign(d.settings, o); },
      leaves: function () { return JSON.parse(JSON.stringify(d.leaves)); },
      saveLeave: function (l) { var i = d.leaves.map(function (x) { return x.id; }).indexOf(l.id); if (i >= 0) d.leaves[i] = l; else d.leaves.push(l); },
      saveSelfie: function (b64) { var id = 'mock' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); d.photos[id] = b64.length < 120000 ? b64 : ''; return id; },
      photo: function (id) { return d.photos[id] || ''; },
      sheetUrl: function () { return 'https://docs.google.com/spreadsheets/'; }
    };
    var as = new URLSearchParams(location.search).get('as') || 'owner@example.com', extra = null;
    var sbs = SB.session();
    if (sbs) { // داخل بإيميل الشركة في التجريبي
      var u = SBMock.db().users.filter(function (x) { return 'mock:' + x.id === sbs.access; })[0];
      if (!u || u.status !== 'active') throw new Error('حسابك مش مفعّل لسه.');
      as = u.email;
      extra = { name: u.full_name, exempt: !u.attendance_required, super: !!u.is_super_admin,
        projects: (SBMock.db().members || []).filter(function (m) { return m.user === u.id; }).map(function (m) { return { id: m.project, role: m.role }; }),
        admin: u.is_super_admin || u.departments.some(function (x) { return x.id === 'hr' && x.role === 'admin'; }),
        depts: u.departments.map(function (x) { return x.id; }), deptAdmin: u.departments.filter(function (x) { return x.role === 'admin'; }).map(function (x) { return x.id; }) };
      attEnsureEmployee(store, as, extra, self.now());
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
      store.notify = function (to, subject, text) { d.mails = (d.mails || []).concat([{ to: to, subject: subject, text: text }]).slice(-30);
        var sd = SBMock.db(); sd.notes = sd.notes || [];
        sd.users.forEach(function (x) { if (to.indexOf(x.email) >= 0) sd.notes.unshift({ id: 'n' + Math.random().toString(36).slice(2), user: x.id, title: subject, body: text, view: 'leaves', created_at: new Date().toISOString(), read_at: null }); });
        SBMock.put(sd); console.log('📧 ' + to.join(',') + ' — ' + subject); };
    }
    var out = attHandle(store, as, action, JSON.parse(JSON.stringify(p)), self.now(), extra);
    self.save(d);
    return JSON.parse(JSON.stringify(out));
  }
};
