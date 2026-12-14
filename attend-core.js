/**
 * قواعد الحضور والانصراف — نفس الملف ده بيتنسخ في مشروع Apps Script باسم Core.gs
 * (السيرفر هو اللي بيقرر، والآب بيستخدمه بس في النسخة التجريبية ?mock=1).
 * من غير أي اعتماد على المتصفح أو Apps Script: دوال حسابية بس.
 */
var ATT_DEFAULTS = { start: '08:00', end: '16:00', grace: 15, weekend: '5', maxAcc: 100 };
var ATT_DOW = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function attMins(hhmm) { var p = String(hhmm || '0:0').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); }
function attHHMM(m) { m = Math.max(0, Math.round(m)); var h = Math.floor(m / 60), r = m % 60; return (h < 10 ? '0' : '') + h + ':' + (r < 10 ? '0' : '') + r; }
function attDow(date) { return new Date(date + 'T00:00:00Z').getUTCDay(); }
function attWeekend(settings) { return String(settings.weekend == null ? ATT_DEFAULTS.weekend : settings.weekend).split(',').filter(function (x) { return x !== ''; }).map(Number); }
function attSettings(s) {
  s = s || {}; var o = {};
  Object.keys(ATT_DEFAULTS).forEach(function (k) { o[k] = s[k] == null || s[k] === '' ? ATT_DEFAULTS[k] : s[k]; });
  o.grace = +o.grace || 0; o.maxAcc = +o.maxAcc || ATT_DEFAULTS.maxAcc; o.weekend = String(o.weekend);
  return o;
}

/** المسافة بالمتر بين نقطتين (Haversine). */
function attDistance(lat1, lng1, lat2, lng2) {
  var R = 6371000, toR = Math.PI / 180;
  var dLat = (lat2 - lat1) * toR, dLng = (lng2 - lng1) * toR;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

/** المواقع المسموح للموظف يسجّل فيها. */
function attEmpSites(emp, sites) {
  var act = sites.filter(function (s) { return s.active !== false; });
  var ids = String(emp.sites || '').trim();
  if (!ids || ids === 'all' || ids === 'الكل') return act;
  var list = ids.split(',').map(function (x) { return x.trim(); });
  return act.filter(function (s) { return list.indexOf(String(s.id)) >= 0; });
}

/** أقرب موقع من المواقع المسموحة. */
function attNearest(sites, lat, lng) {
  var best = null;
  sites.forEach(function (s) {
    var d = attDistance(lat, lng, +s.lat, +s.lng);
    if (!best || d < best.dist) best = { site: s, dist: d };
  });
  return best;
}

/**
 * يتحقق من تسجيل حضور/انصراف. يرجّع {site, dist, late} أو يرمي Error برسالة عربي.
 * o = {emp, sites, settings, today (سجلات الموظف النهارده بالترتيب), type: 'in'|'out', pos: {lat,lng,acc}, now: {date,time,mins}}
 */
function attCheckPunch(o) {
  var st = attSettings(o.settings);
  if (!o.emp || o.emp.active === false) throw new Error('إيميلك مش متسجل كموظف في نظام الحضور — كلّم الإدارة.');
  if (o.type !== 'in' && o.type !== 'out') throw new Error('نوع تسجيل غير معروف');
  var pos = o.pos || {};
  if (pos.lat == null || pos.lng == null || isNaN(+pos.lat) || isNaN(+pos.lng)) throw new Error('ما وصلش مكانك — شغّل تحديد الموقع (GPS) واسمح للآب بيه.');
  if (+pos.acc > st.maxAcc) throw new Error('دقة تحديد المكان ضعيفة (±' + Math.round(pos.acc) + ' متر، والمطلوب ' + st.maxAcc + ' أو أقل). شغّل الـ GPS واطلع في مكان مفتوح وجرّب تاني.');
  var allowed = attEmpSites(o.emp, o.sites || []);
  if (!allowed.length) throw new Error('مفيش موقع متحدد ليك — كلّم الإدارة.');
  var near = attNearest(allowed, +pos.lat, +pos.lng);
  var radius = +near.site.radius || 150;
  if (near.dist > radius) throw new Error('إنت برّه نطاق الموقع: أقرب موقع ليك «' + near.site.name + '» على بُعد ' + near.dist + ' متر، والمسموح ' + radius + ' متر.');
  var today = o.today || [], last = today[today.length - 1];
  var isIn = last && last.type === 'in';
  if (o.type === 'in' && isIn) throw new Error('إنت مسجّل حضور بالفعل من ' + last.time + ' في «' + last.siteName + '». سجّل انصراف الأول.');
  if (o.type === 'out' && !isIn) throw new Error('مفيش تسجيل حضور مفتوح النهارده — سجّل حضور الأول.');
  var late = 0;
  if (o.type === 'in' && !today.some(function (r) { return r.type === 'in'; })) {
    var startM = attMins(st.start);
    if (o.now.mins > startM + st.grace) late = o.now.mins - startM;
  }
  return { site: near.site, dist: near.dist, late: late };
}

/** يقسّم سجلات يوم لموظف لفترات (حضور ← انصراف). */
function attPairs(recs) {
  var pairs = [], cur = null;
  recs.forEach(function (r) {
    if (r.type === 'in') { if (cur) pairs.push(cur); cur = { in: r, out: null }; }
    else if (cur) { cur.out = r; pairs.push(cur); cur = null; }
  });
  if (cur) pairs.push(cur);
  return pairs;
}

/** ملخص يوم واحد لموظف. */
function attDaySummary(recs, settings, date, isPast) {
  var st = attSettings(settings), pairs = attPairs(recs), mins = 0, missingOut = false;
  pairs.forEach(function (p) { if (p.out) mins += Math.max(0, p.out.mins - p.in.mins); else if (isPast) missingOut = true; });
  var firstIn = pairs.length ? pairs[0].in : null, lastPair = pairs[pairs.length - 1];
  var lastOut = lastPair && lastPair.out ? lastPair.out : null;
  var late = firstIn ? (firstIn.mins > attMins(st.start) + st.grace ? firstIn.mins - attMins(st.start) : 0) : 0;
  var early = lastOut && !(lastPair && !lastPair.out) ? Math.max(0, attMins(st.end) - lastOut.mins) : 0;
  var sites = {};
  recs.forEach(function (r) { if (r.siteName) sites[r.siteName] = 1; });
  return {
    date: date, present: !!firstIn, firstIn: firstIn ? firstIn.time : '', lastOut: lastOut ? lastOut.time : '',
    mins: mins, late: late, early: early, missingOut: missingOut, open: !!(lastPair && !lastPair.out),
    sites: Object.keys(sites), pairs: pairs.map(function (p) {
      return { in: p.in.time, out: p.out ? p.out.time : '', inSite: p.in.siteName, outSite: p.out ? p.out.siteName : '', inSelfie: p.in.selfieId || '', outSelfie: p.out ? p.out.selfieId || '' : '' };
    })
  };
}

function attMonthDays(month, today) {
  var y = +month.slice(0, 4), m = +month.slice(5, 7), n = new Date(Date.UTC(y, m, 0)).getUTCDate(), out = [];
  for (var d = 1; d <= n; d++) {
    var ds = month + '-' + (d < 10 ? '0' : '') + d;
    if (today && ds > today) break;
    out.push(ds);
  }
  return out;
}

/**
 * تقرير شهر: لكل موظف أيام العمل والحضور والغياب والتأخير والساعات.
 * records = كل سجلات الشهر، month = 'YYYY-MM'، today = 'YYYY-MM-DD'
 */
function attMonthReport(records, employees, settings, month, today) {
  var st = attSettings(settings), wk = attWeekend(st), days = attMonthDays(month, today);
  var byEmp = {};
  records.forEach(function (r) { if (r.date.slice(0, 7) === month) (byEmp[r.email] = byEmp[r.email] || []).push(r); });
  var list = employees.filter(function (e) { return e.active !== false || byEmp[e.email]; }).map(function (e) {
    var recs = byEmp[e.email] || [], byDay = {};
    recs.forEach(function (r) { (byDay[r.date] = byDay[r.date] || []).push(r); });
    var o = { email: e.email, name: e.name, workDays: 0, present: 0, absent: 0, lateDays: 0, lateMins: 0, earlyMins: 0, mins: 0, missingOut: 0, extraDays: 0, days: [] };
    days.forEach(function (d) {
      var weekend = wk.indexOf(attDow(d)) >= 0, before = e.since && d < e.since;
      var s = attDaySummary(byDay[d] || [], st, d, d < today);
      s.weekend = weekend; s.dow = ATT_DOW[attDow(d)];
      if (!weekend && !before) o.workDays++;
      if (s.present) {
        o.present++; if (weekend) o.extraDays++;
        if (s.late) { o.lateDays++; o.lateMins += s.late; }
        o.earlyMins += s.early; o.mins += s.mins; if (s.missingOut) o.missingOut++;
      } else if (!weekend && !before && d < today) { o.absent++; s.absent = true; }
      if (!before) o.days.push(s);
    });
    return o;
  });
  return { month: month, settings: st, days: days.length, employees: list };
}

/**
 * كل الطلبات بتعدّي من هنا. store = التخزين (شيت جوجل في Apps Script، أو localStorage في التجريبي):
 *   owner, sites(), employees(), settings(), recs(fromDate, toDate), today(email, date), append(rec),
 *   saveSite(s), saveEmployee(e), saveSettings(o), saveSelfie(b64, name) → id, photo(id) → b64, sheetUrl()
 * now = {date:'YYYY-MM-DD', time:'HH:mm', mins, iso}
 */
function attHandle(store, email, action, p, now) {
  email = String(email || '').toLowerCase();
  var emps = store.employees(), emp = emps.filter(function (e) { return e.email === email; })[0] || null;
  var isOwner = email === String(store.owner || '').toLowerCase();
  var isAdmin = isOwner || !!(emp && emp.role === 'admin' && emp.active !== false);
  function needAdmin() { if (!isAdmin) throw new Error('الصفحة دي للإدارة بس.'); }
  var settings = attSettings(store.settings());

  if (action === 'me') {
    var sites = store.sites();
    var month = now.date.slice(0, 7);
    var mine = emp ? store.recs(month + '-01', now.date).filter(function (r) { return r.email === email; }) : [];
    return {
      email: email, name: emp ? emp.name : '', role: isAdmin ? 'admin' : emp && emp.active !== false ? 'employee' : 'none',
      isOwner: isOwner, employee: !!(emp && emp.active !== false), settings: settings, now: now,
      sites: emp ? attEmpSites(emp, sites).map(function (s) { return { id: s.id, name: s.name, lat: +s.lat, lng: +s.lng, radius: +s.radius }; }) : [],
      today: mine.filter(function (r) { return r.date === now.date; }).map(attPublicRec),
      month: emp ? attMonthReport(mine, [emp], settings, month, now.date).employees[0] : null
    };
  }

  if (action === 'punch') {
    var today = store.today(email, now.date);
    var chk = attCheckPunch({ emp: emp, sites: store.sites(), settings: settings, today: today, type: p.type, pos: p.pos, now: now });
    if (!p.selfie) throw new Error('لازم صورة سيلفي مع التسجيل.');
    var selfieId = store.saveSelfie(p.selfie, now.date + '_' + now.time.replace(':', '') + '_' + (emp.name || email).replace(/[\\\/:*?"<>|]/g, '') + '_' + (p.type === 'in' ? 'حضور' : 'انصراف') + '.jpg');
    var rec = {
      date: now.date, time: now.time, mins: now.mins, iso: now.iso, email: email, name: emp.name, type: p.type,
      siteId: chk.site.id, siteName: chk.site.name, lat: +(+p.pos.lat).toFixed(6), lng: +(+p.pos.lng).toFixed(6),
      acc: Math.round(+p.pos.acc || 0), dist: chk.dist, late: chk.late, selfieId: selfieId, device: String(p.device || '').slice(0, 120)
    };
    store.append(rec);
    return attPublicRec(rec);
  }

  needAdmin();
  if (action === 'admin') return { sites: store.sites(), employees: emps, settings: settings, sheetUrl: isOwner ? store.sheetUrl() : '', now: now };
  if (action === 'day') {
    var d = p.date || now.date;
    var b = attDayBoard(store.recs(d, d), emps, settings, d, now);
    b.records = store.recs(d, d).map(attPublicRec);
    return b;
  }
  if (action === 'report') {
    var m = /^\d{4}-\d{2}$/.test(p.month || '') ? p.month : now.date.slice(0, 7);
    var rep = attMonthReport(store.recs(m + '-01', m + '-31'), emps, settings, m, now.date);
    if (p.email) rep.employees = rep.employees.filter(function (e) { return e.email === p.email; });
    return rep;
  }
  if (action === 'photo') return { b64: store.photo(String(p.id || '')) };
  if (action === 'saveSite') {
    var s = p.site || {};
    if (!String(s.name || '').trim()) throw new Error('اكتب اسم الموقع');
    if (isNaN(+s.lat) || isNaN(+s.lng) || s.lat === '' || s.lng === '' || Math.abs(+s.lat) > 90 || Math.abs(+s.lng) > 180) throw new Error('الإحداثيات مش مظبوطة');
    if (!(+s.radius >= 30 && +s.radius <= 2000)) throw new Error('نصف قطر النطاق لازم يكون بين 30 و 2000 متر');
    store.saveSite({ id: s.id || ('S' + Date.now().toString(36).toUpperCase()), name: String(s.name).trim(), lat: +s.lat, lng: +s.lng, radius: Math.round(+s.radius), active: s.active !== false });
    return store.sites();
  }
  if (action === 'saveEmployee') {
    var e = p.employee || {}, em = String(e.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) throw new Error('الإيميل مش مظبوط');
    if (!String(e.name || '').trim()) throw new Error('اكتب اسم الموظف');
    var prev = emps.filter(function (x) { return x.email === em; })[0];
    if (em === email && e.role !== 'admin' && !isOwner) throw new Error('ما ينفعش تشيل صلاحية الإدارة من نفسك.');
    store.saveEmployee({ email: em, name: String(e.name).trim(), role: e.role === 'admin' ? 'admin' : 'employee', sites: e.sites || 'all', active: e.active !== false, since: prev && prev.since ? prev.since : (e.since || now.date) });
    return store.employees();
  }
  if (action === 'saveSettings') {
    var o = p.settings || {};
    if (!/^\d{1,2}:\d{2}$/.test(o.start) || !/^\d{1,2}:\d{2}$/.test(o.end) || attMins(o.end) <= attMins(o.start)) throw new Error('مواعيد الحضور والانصراف مش مظبوطة');
    store.saveSettings({ start: o.start, end: o.end, grace: Math.max(0, Math.round(+o.grace || 0)), weekend: String(o.weekend || ''), maxAcc: Math.min(500, Math.max(20, Math.round(+o.maxAcc || ATT_DEFAULTS.maxAcc))) });
    return attSettings(store.settings());
  }
  throw new Error('طلب غير معروف: ' + action);
}
function attPublicRec(r) {
  return { date: r.date, time: r.time, mins: r.mins, email: r.email, name: r.name, type: r.type, siteId: r.siteId, siteName: r.siteName, dist: r.dist, acc: r.acc, late: r.late, selfieId: r.selfieId };
}

/** حالة كل موظف في يوم معين (للوحة «النهارده»). */
function attDayBoard(records, employees, settings, date, now) {
  var st = attSettings(settings), weekend = attWeekend(st).indexOf(attDow(date)) >= 0;
  var byEmp = {};
  records.forEach(function (r) { if (r.date === date) (byEmp[r.email] = byEmp[r.email] || []).push(r); });
  return {
    date: date, weekend: weekend, dow: ATT_DOW[attDow(date)], settings: st,
    employees: employees.filter(function (e) { return e.active !== false; }).map(function (e) {
      var s = attDaySummary(byEmp[e.email] || [], st, date, false);
      s.email = e.email; s.name = e.name;
      var last = (byEmp[e.email] || []).slice(-1)[0];
      s.status = s.open ? 'in' : s.present ? 'out' : 'absent';
      s.site = last ? last.siteName : '';
      return s;
    })
  };
}
