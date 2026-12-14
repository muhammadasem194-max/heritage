/**
 * قسم الحضور والانصراف — الشاشات والاتصال بسيرفر Apps Script.
 * القواعد نفسها في attend-core.js (السيرفر هو اللي بيحكم، الآب بيعرض بس).
 */

// ================= الاتصال =================
var ATT = {
  call: function (action, p) {
    p = p || {};
    if (MOCK) return new Promise(function (res) { setTimeout(res, 150); }).then(function () { return AttMock.handle(action, p); });
    var url = (window.HERITAGE_CONFIG || {}).attendanceUrl;
    if (!url) return Promise.reject(new Error('نظام الحضور لسه ما اتربطش بالسيرفر.'));
    var tok = Auth.token();
    if (!tok) return Promise.reject(new Error('AUTH: انتهت جلسة الدخول — سجّل دخول تاني'));
    var body = JSON.stringify(Object.assign({}, p, { action: action, token: tok }));
    return fetch(url, { method: 'POST', body: body, redirect: 'follow' })
      .then(function (r) { return r.text(); }, function () { throw new Error('مفيش اتصال بالنت، أو سيرفر الحضور مش بيرد. جرّب تاني.'); })
      .then(function (t) {
        var j; try { j = JSON.parse(t); } catch (e) { throw new Error('سيرفر الحضور رد برد غريب — جرّب تاني بعد شوية.'); }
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
var A = { me: null, tab: 'me', admin: null, day: null, dayDate: '', rep: null, repMonth: '', repDetail: false, edit: null, bulk: false, pos: null, open: {} };
function openAtt() { S.view = 'att'; A.me = null; A.tab = 'me'; render(); }
function attLoadMe() {
  busy('بحمّل بياناتك…');
  return ATT.call('me').then(function (me) { A.me = me; done(); renderAtt(); }).catch(fail);
}
function attTab(t) { A.tab = t; A.edit = null; A.bulk = false; renderAtt(); }
function attRR() { var y = window.scrollY; renderAtt(); window.scrollTo(0, y); }
function fmtDayAr(d) { var p = d.split('-'); return ATT_DOW[attDow(d)] + ' ' + (+p[2]) + '/' + (+p[1]); }
function minsAr(m) { m = Math.round(m || 0); if (!m) return '—'; var h = Math.floor(m / 60), r = m % 60; return (h ? h + ' س' : '') + (h && r ? ' و ' : '') + (r ? r + ' د' : ''); }

// ================= الشاشة =================
function renderAtt() {
  if (!A.me) { $('app').innerHTML = ''; return attLoadMe(); }
  var me = A.me, admin = me.role === 'admin', h = '';
  if (admin) {
    h += '<div class="tabs scroll no-print">' + [['me', 'تسجيلي'], ['today', 'النهارده'], ['report', 'التقارير'], ['sites', 'المواقع'], ['emps', 'الموظفين'], ['settings', 'الإعدادات']].map(function (t) {
      return '<button class="' + (A.tab === t[0] ? 'on' : '') + '" onclick="attTab(\'' + t[0] + '\')">' + t[1] + '</button>';
    }).join('') + '</div>';
  }
  h += '<div id="attBody"></div>';
  $('app').innerHTML = h;
  var tab = admin ? A.tab : 'me';
  if (tab === 'me') attMe();
  else if (!A.admin) attLoadAdmin();
  else if (tab === 'today') attToday();
  else if (tab === 'report') attReport();
  else if (tab === 'sites') attSites();
  else if (tab === 'emps') attEmps();
  else if (tab === 'settings') attSettingsTab();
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
  if (!me.employee) {
    h += '<div class="alert warn">إيميلك مش متسجل كموظف في نظام الحضور. ابعت الإيميل ده للإدارة علشان تضيفك.' + (me.role === 'admin' ? '<br>(إنت مدير: لو عايز تسجّل حضورك إنت كمان، ضيف نفسك من تبويب «الموظفين».)' : '') + '</div></div>';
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
          (d.weekend && !d.present ? '<span class="muted">إجازة</span>' : d.absent ? '<span class="chip stage-during">غياب</span>' : '') + (d.late ? '<span class="chip stage-during">تأخير ' + minsAr(d.late) + '</span>' : '') +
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
  var es = d.employees, cnt = { in: 0, out: 0, absent: 0, late: 0 };
  es.forEach(function (e) { cnt[e.status]++; if (e.late) cnt.late++; });
  var h = '<div class="card no-print"><div class="row"><input type="date" class="grow" value="' + d.date + '" onchange="A.dayDate=this.value;attToday()">' +
    '<button class="btn ghost small" onclick="A.day=null;attToday()">تحديث</button></div>' +
    (d.weekend ? '<div class="alert warn">' + d.dow + ' — يوم إجازة.</div>' : '') +
    '<div class="rep-stats"><div><b>' + cnt.in + '</b>في الموقع دلوقتي</div><div><b>' + cnt.out + '</b>انصرفوا</div><div><b>' + cnt.absent + '</b>ما حضروش</div><div><b>' + cnt.late + '</b>متأخرين</div></div></div>';
  if (!es.length) h += '<div class="empty">مفيش موظفين لسه — ضيفهم من تبويب «الموظفين».</div>';
  var order = { in: 0, out: 1, absent: 2 };
  es.slice().sort(function (a, b) { return order[a.status] - order[b.status] || a.name.localeCompare(b.name, 'ar'); }).forEach(function (e) {
    var open = A.open[e.email];
    h += '<div class="entry" onclick="A.open[\'' + e.email + '\']=!A.open[\'' + e.email + '\'];attRR()" style="cursor:pointer"><div class="row">' +
      '<span class="chip ' + (e.status === 'in' ? 'stage-after' : e.status === 'out' ? 'stage-before' : 'stage-during') + '">' + (e.status === 'in' ? 'في الموقع' : e.status === 'out' ? 'انصرف' : 'لسه') + '</span>' +
      '<b class="grow">' + esc(e.name) + '</b>' + (e.firstIn ? '<span>' + e.firstIn + (e.lastOut ? ' ← ' + e.lastOut : '') + '</span>' : '') + '</div>' +
      '<div class="muted">' + (e.site ? esc(e.site) : '') + (e.late ? ' · <span style="color:var(--err)">تأخير ' + minsAr(e.late) + '</span>' : '') + (e.mins ? ' · ' + minsAr(e.mins) : '') + '</div>';
    if (open && e.pairs.length) {
      h += e.pairs.map(function (p) {
        return '<div class="row" style="margin-top:8px;align-items:flex-start">' + attPhotoBox(p.inSelfie, 'حضور ' + p.in + '<br>' + esc(p.inSite)) +
          (p.out ? attPhotoBox(p.outSelfie, 'انصراف ' + p.out + '<br>' + esc(p.outSite)) : '') + '</div>';
      }).join('');
    }
    h += '</div>';
  });
  $('attBody').innerHTML = h;
  attLoadPhotos();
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
  h += '<h2>الملخص</h2><div class="table-wrap" style="max-height:none"><table><tr><th>الموظف</th><th>أيام العمل</th><th>حضر</th><th>غاب</th><th>أيام تأخير</th><th>إجمالي التأخير</th><th>انصراف بدري</th><th>الساعات</th><th>ما سجّلش انصراف</th><th>اشتغل في إجازة</th></tr>' +
    es.map(function (e) {
      return '<tr><td><b>' + esc(e.name) + '</b></td><td>' + e.workDays + '</td><td>' + e.present + '</td><td' + (e.absent ? ' style="color:var(--err)"' : '') + '>' + e.absent + '</td><td>' + e.lateDays + '</td><td>' + minsAr(e.lateMins) +
        '</td><td>' + minsAr(e.earlyMins) + '</td><td>' + minsAr(e.mins) + '</td><td>' + (e.missingOut || '—') + '</td><td>' + (e.extraDays || '—') + '</td></tr>';
    }).join('') + '</table></div>';
  if (A.repDetail) {
    h += '<h2>التفاصيل اليومية</h2>' + es.map(function (e) {
      return '<h3>' + esc(e.name) + ' — حضر ' + e.present + ' من ' + e.workDays + '</h3><table><tr><th>اليوم</th><th>حضور</th><th>انصراف</th><th>الساعات</th><th>الموقع</th><th>ملاحظة</th></tr>' +
        e.days.map(function (d) {
          var note = [];
          if (d.weekend) note.push(d.present ? 'اشتغل في إجازة' : 'إجازة');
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
function attCsv() {
  var r = A.rep, rows = [['الموظف', 'الإيميل', 'أيام العمل', 'حضر', 'غاب', 'أيام تأخير', 'التأخير (دقيقة)', 'انصراف بدري (دقيقة)', 'الساعات', 'ما سجّلش انصراف', 'اشتغل في إجازة']];
  r.employees.forEach(function (e) { rows.push([e.name, e.email, e.workDays, e.present, e.absent, e.lateDays, e.lateMins, e.earlyMins, (e.mins / 60).toFixed(2), e.missingOut, e.extraDays]); });
  rows.push([]); rows.push(['التفاصيل']); rows.push(['الموظف', 'التاريخ', 'اليوم', 'حضور', 'انصراف', 'الساعات', 'تأخير (دقيقة)', 'انصراف بدري (دقيقة)', 'الموقع', 'ملاحظة']);
  r.employees.forEach(function (e) {
    e.days.forEach(function (d) {
      rows.push([e.name, d.date, d.dow, d.firstIn, d.lastOut, (d.mins / 60).toFixed(2), d.late, d.early, d.sites.join(' / '),
        [d.weekend ? 'إجازة' : '', d.absent ? 'غياب' : '', d.missingOut ? 'ما سجّلش انصراف' : ''].filter(Boolean).join(' ')]);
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
  var e = { name: $('ae_name').value, email: $('ae_email').value, role: $('ae_role').value, sites: sites, active: $('ae_act').checked };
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
    '<button class="btn block" style="margin-top:12px" onclick="attSaveSettings()">حفظ الإعدادات</button></div>';
  $('attBody').innerHTML = h;
}
function attSaveSettings() {
  var o = { start: $('at_start').value, end: $('at_end').value, grace: $('at_grace').value, maxAcc: $('at_acc').value,
    weekend: Array.prototype.map.call(document.querySelectorAll('.at_wk:checked'), function (c) { return c.value; }).join(',') };
  busy('بحفظ…');
  ATT.call('saveSettings', { settings: o }).then(function (st) { A.admin.settings = st; A.day = null; A.rep = null; done(); toast('✔ اتحفظت الإعدادات'); attLoadMeQuiet(); attRR(); }).catch(fail);
}

// ================= نسخة تجريبية (?mock=1) =================
var AttMock = {
  KEY: 'hc_att_mock',
  db: function () {
    var d; try { d = JSON.parse(localStorage.getItem(this.KEY) || 'null'); } catch (e) { }
    return d || { sites: [], employees: [], settings: {}, log: [], photos: {} };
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
      saveSelfie: function (b64) { var id = 'mock' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); d.photos[id] = b64.length < 120000 ? b64 : ''; return id; },
      photo: function (id) { return d.photos[id] || ''; },
      sheetUrl: function () { return 'https://docs.google.com/spreadsheets/'; }
    };
    var as = new URLSearchParams(location.search).get('as') || 'owner@example.com';
    var out = attHandle(store, as, action, JSON.parse(JSON.stringify(p)), self.now());
    self.save(d);
    return JSON.parse(JSON.stringify(out));
  }
};
