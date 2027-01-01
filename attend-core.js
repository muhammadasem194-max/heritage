/**
 * قواعد الحضور والانصراف — نفس الملف ده بيتنسخ في مشروع Apps Script باسم Core.gs
 * (السيرفر هو اللي بيقرر، والآب بيستخدمه بس في النسخة التجريبية ?mock=1).
 * من غير أي اعتماد على المتصفح أو Apps Script: دوال حسابية بس.
 */
var ATT_DEFAULTS = { start: '08:00', end: '17:00', grace: 15, weekend: '5', maxAcc: 100, annualDays: 21, casualMax: 6 };
var LEAVE_TYPES = { annual: 'اعتيادية', casual: 'عارضة', sick: 'مرضية', unpaid: 'بدون أجر', other: 'أخرى', excuse: 'إذن تأخير', mission: 'مأمورية' };
/** اسم اليوم في التقارير: «مأمورية» لوحدها، والباقي «إجازة …». */
function attLeaveName(k, half) { return (half ? 'نص يوم ' : '') + (k === 'mission' ? 'مأمورية' : 'إجازة ' + (LEAVE_TYPES[k] || k)); }
/** نص اليوم: am = النص الأول (بييجي متأخر)، pm = النص التاني (بيمشي بدري). */
var LEAVE_HALF = { am: 'النص الأول من اليوم', pm: 'النص التاني من اليوم' };
/** عذر تأخير ربع يوم (l.half = 'q1'): بيعفي من التأخير لحد ربع ساعات يوم الموظف. مش في LEAVE_HALF علشان نص اليوم يفضل للإجازات بس. */
var LEAVE_QUARTER = 'q1', LEAVE_QUARTER_AR = 'أول ربع من اليوم';
function attIsQuarter(l) { return !!l && l.type === 'excuse' && l.half === LEAVE_QUARTER; }
/** إذن التأخير بالساعات (l.half = 'h1' / 'h2' / 'h3'): بيعفي من التأخير لحد المدة دي. ربع اليوم والتأخير كله (half فاضي) طلبات قديمة: بتتقري وتتحسب زي ما كانت، وما بتتطلبش تاني. */
var LEAVE_HOURS = { h1: 'ساعة', h2: 'ساعتين', h3: '٣ ساعات' };
var LEAVE_HOURS_MSG = 'اختار مدة إذن التأخير: ساعة أو ساعتين أو ٣ ساعات. لو الاختيارات دي مش ظاهرة، اقفل التطبيق وافتحه تاني علشان يتحدّث.';
function attExcuseHours(l) { return l && l.type === 'excuse' && LEAVE_HOURS[l.half] ? +l.half.slice(1) : 0; }
/** مدة الطلب للعرض: «ساعتين» لإذن التأخير، و«3 يوم» لغيره. */
function attLeaveDur(l) { return attExcuseHours(l) ? LEAVE_HOURS[l.half] : l.days + ' يوم'; }
/** الإجازة بتتحسب على إيه لما تتاخد: الرصيد، أو الراتب، أو من غير خصم. */
function attLeaveOff(k) { return k === 'annual' || k === 'casual' ? 'balance' : k === 'unpaid' ? 'salary' : 'free'; }
/** إعلان إداري (1): فترة السماح 4 مرات في الشهر، وبعدها أي تأخير مخالفة بجزاء متدرج، والغياب من غير إذن بيومين. بيتطبق من التاريخ ده. */
var ATT_RULES_FROM = '2026-12-01', ATT_GRACE_MAX = 4;
/**
 * المأمورية في أي يوم (جمعة أو إجازة أسبوعية أو رسمية أو سبت إجازة من خطة السبت) بيتحسب يوم زيادة مدفوع. من 1 يناير 2027 (قرار الإدارة: جمعة 1/1 بتتحسب):
 * بيتطبق بس على المأموريات اللي اتطلبت من التاريخ ده وبعده، وعلى أيامها من التاريخ ده وبعده. القديمة بتفضل بأيام العمل ومن غير يوم زيادة، والشهور اللي فاتت ما بتتغيّرش.
 */
var ATT_MISSION_ANY_FROM = '2027-01-01';
/** يوم الغياب من غير إذن: يتخصم من الراتب ATT_ABS_SALARY يوم، ومن رصيد الإجازات ATT_ABS_BALANCE يوم (لو الرصيد خلص بيتخصم من الراتب). */
var ATT_ABS_SALARY = 1, ATT_ABS_BALANCE = 1;
/** نصيب الرصيد من الغياب من غير إذن بيتسجّل من الشيت الشهري كإجازة اعتيادية ملاحظتها بتبدأ بالكلام ده: بتنقص الرصيد بس، واليوم بيفضل غياب. */
var ATT_ABS_NOTE = 'خصم غياب من غير إذن';
function attIsAbsPen(l) { return !!l && l.type === 'annual' && String(l.note || '').indexOf(ATT_ABS_NOTE) === 0; }
/**
 * نسيان تسجيل الانصراف: أول ATT_OUT_FREE مرات في الشهر من غير جزاء، ومن بعدها كل مرة بيوم من الراتب حتى لو الموارد البشرية صلّحت الوقت.
 * الخصم من ATT_OUT_FROM (أول شهر كامل بعد القرار)؛ قبل كده العدد بيظهر من غير خصم.
 */
var ATT_OUT_FREE = 4, ATT_OUT_FROM = '2027-01-01';
/** آخر وقت (بالدقايق) يتقبل فيه انصراف بعد نص الليل تبع يوم إمبارح، لغير أصحاب الشيفتات: 6:00 الصبح. */
var ATT_OUT_LATE = 360;
function attDaysAr(n) { return n === 0.5 ? 'نص يوم' : n === 1 ? 'يوم' : n === 1.5 ? 'يوم ونص' : n === 2 ? 'يومين' : n + ' أيام'; }
var LATE_STEPS = ['', 'تنبيه شفهي', 'تنبيه رسمي من الإدارة', 'إنذار كتابي', 'خصم يوم من الراتب'];
var LEAVE_STATUS = { pending: 'مستنية الموافقة', approved: 'اتوافق عليها', rejected: 'اترفضت', cancelled: 'اتلغت' };
var SECTOR_DEPTS = ['restoration', 'siteeng', 'techoffice']; // أقسام قطاع المشروعات (الإدارة الهندسية مستقلة)
var ENG_DEPTS = ['eng_heritage', 'eng_arch', 'eng_tender']; // أقسام الإدارة الهندسية: مديرهم رئيس الإدارة الهندسية
/** شيفتات 12 ساعة (أفراد الأمن). المسائي بيكمّل لتاني يوم الصبح. */
var SHIFTS = { day: { name: 'صباحي', start: '07:00', label: 'صباحي 7ص لـ 7م' }, night: { name: 'مسائي', start: '19:00', label: 'مسائي 7م لـ 7ص' } };
var ATT_DOW =['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function attMins(hhmm) { var p = String(hhmm || '0:0').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); }
function attHHMM(m) { m = Math.max(0, Math.round(m)); var h = Math.floor(m / 60), r = m % 60; return (h < 10 ? '0' : '') + h + ':' + (r < 10 ? '0' : '') + r; }
function attDow(date) { return new Date(date + 'T00:00:00Z').getUTCDay(); }
function attWeekend(settings) { return String(settings.weekend == null ? ATT_DEFAULTS.weekend : settings.weekend).split(',').filter(function (x) { return x !== ''; }).map(Number); }
function attSettings(s) {
  s = s || {}; var o = {};
  Object.keys(ATT_DEFAULTS).forEach(function (k) { o[k] = s[k] == null || s[k] === '' ? ATT_DEFAULTS[k] : s[k]; });
  o.grace = +o.grace || 0; o.maxAcc = +o.maxAcc || ATT_DEFAULTS.maxAcc; o.weekend = String(o.weekend);
  o.holidays = Array.isArray(s.holidays) ? s.holidays : []; // [{from, to, title}] من منشورات الشركة
  o.annualDays = +o.annualDays >= 0 ? +o.annualDays : ATT_DEFAULTS.annualDays; o.casualMax = +o.casualMax >= 0 ? +o.casualMax : ATT_DEFAULTS.casualMax;
  o.siteHours = s.siteHours && typeof s.siteHours === 'object' ? s.siteHours : {}; // {كود الموقع: {start, end, prevStart, prevEnd, from}}
  o.voids = s.voids && typeof s.voids === 'object' ? s.voids : {}; // {إيميل: {يوم: {reason, by, at}}} حضور اتلغى (المسموح لهم في attVoidRole)
  o.fixes = s.fixes && typeof s.fixes === 'object' ? s.fixes : {}; // {إيميل: {يوم: {time, reason, by, at}}} انصراف صلّحته الموارد البشرية
  if (s.nowMins != null) o.nowMins = s.nowMins; // الساعة دلوقتي على السيرفر: انصراف إمبارح لسه ممكن لحد ATT_OUT_LATE
  o.hist = attSetHist(s.hist); // إعدادات الشركة قبل كل تغيير
  if (s.histBad || attSetHistBad(s.hist)) o.histBad = true; // الخانة مش مقرية كلها: الحفظ بيترفض والإدارة بتتنبّه
  if (s.start0) { o.start0 = s.start0; o.dayLen = s.dayLen; } // إعدادات يوم التغيير نفسه (attStOn)
  return o;
}
// ---------- تاريخ إعدادات الشركة (زي «ساري من» في المواقع والشيفتات) ----------
/** الإعدادات اللي تغييرها بيمشي من يومه بس. أقصى خطأ للـ GPS مش منهم: بيتبص عليه وقت البصمة بس. */
var ATT_HIST_KEYS = ['start', 'end', 'grace', 'weekend', 'annualDays', 'casualMax'];
/**
 * خانة hist في شيت الإعدادات: «v1;2027-01-05|08:00|17:00|15|5|21|6;…» الأحدث الأول. كل جزء = الإعدادات اللي كانت شغالة قبل التاريخ ده.
 * نص بيبدأ بحرف علشان الشيت ما يحوّلوش لتاريخ أو وقت. مفيش خانة = الإعدادات الحالية شغالة من الأول.
 */
function attSetHist(h) { return Array.isArray(h) ? h : attHistRead(h, attSetPart).list; }
/** الخانة فيها حاجة مش مقرية؟ */
function attSetHistBad(h) { return !Array.isArray(h) && attHistRead(h, attSetPart).bad; }
var ATT_SET_RE = { start: /^([01]\d|2[0-3]):[0-5]\d$/, end: /^([01]\d|2[0-3]):[0-5]\d$/, weekend: /^[0-6](,[0-6])*$/ }, ATT_NUM_RE = /^\d+(\.\d+)?$/;
function attSetPart(p) {
  if (p.length !== ATT_HIST_KEYS.length + 1) return null;
  var o = {}, ok = ATT_HIST_KEYS.every(function (k, i) { var v = p[i + 1]; o[k] = ATT_SET_RE[k] ? v : +v; return (ATT_SET_RE[k] || ATT_NUM_RE).test(v); });
  return ok ? o : null;
}
/**
 * قراية خانة تاريخ «v1;تاريخ|…;…» (إعدادات الشركة أو ساعات الموظف): {list: الأجزاء السليمة، الأحدث الأول، bad: فيها أي حرف مش مقري}.
 * الفاضية سليمة (مفيش تاريخ). اللي bad ما بيتكتبش فوقها أبدًا.
 */
function attHistRead(s, part) {
  s = String(s == null ? '' : s).trim(); if (!s) return { list: [], bad: false };
  var l = s.split(';'), bad = l.shift() !== 'v1', seen = {}, list = [];
  l.forEach(function (x) {
    var p = x.split('|'), o = attValidDate(p[0]) && !seen[p[0]] ? part(p) : null;
    if (!o) { bad = true; return; }
    seen[p[0]] = 1; o.to = p[0]; list.push(o);
  });
  return { list: list.sort(function (a, b) { return a.to < b.to ? 1 : -1; }), bad: bad };
}
function attSetHistStr(l) { return ['v1'].concat(l.map(function (o) { return [o.to].concat(ATT_HIST_KEYS.map(function (k) { return o[k]; })).join('|'); })).join(';'); }
/** الإعدادات اللي كانت شغالة يوم date (يوم التغيير = الجديدة). */
function attStAt(st, date) {
  var l = st && st.hist || [], w = null;
  for (var i = 0; i < l.length && date < l[i].to; i++) w = l[i];
  if (!w) return st;
  var o = Object.assign({}, st); ATT_HIST_KEYS.forEach(function (k) { o[k] = w[k]; }); return o;
}
/** إعدادات رصيد السنة: الرصيد الافتراضي وأقصى عارضة بس من اللي كان شغال في بدايتها (أي تغيير وسطها بيبدأ من 1 يناير اللي بعدها)، والباقي زي ما هو. */
function attYearSt(st, year) { var w = attStAt(st, (+year - 1) + '-12-31'); return w === st ? st : Object.assign({}, st, { annualDays: w.annualDays, casualMax: w.casualMax }); }
/**
 * الإعدادات اللي يوم date بيتحسب عليها. يوم التغيير نفسه فيه ناس سجّلت قبل التغيير، فبيتحسب بالأسهل من القديم والجديد:
 * البداية المتأخرة، والساعات الأقل، والسماح الأكبر، واليوم إجازة لو كان إجازة في أي واحد منهم.
 */
function attStOn(st, date) {
  var l = st && st.hist || []; if (!l.length || !date) return st;
  var a = attStAt(st, date), w = l.filter(function (x) { return x.to === date; })[0], o = Object.assign({}, a);
  o.hist = [];
  if (!w) return o;
  var len = function (x) { return attMins(x.end) - attMins(x.start); }, late = attMins(w.start) > attMins(a.start);
  o.start = late ? w.start : a.start; o.start0 = late ? a.start : w.start; o.dayLen = Math.min(len(w), len(a)); // start0: الانصراف البدري بيتحسب من البداية البدري
  o.end = attHHMM(attMins(o.start) + o.dayLen); o.grace = Math.max(w.grace, a.grace);
  o.weekend = attWeekend(w).concat(attWeekend(a)).filter(function (x, i, z) { return z.indexOf(x) === i; }).join(',');
  return o;
}
/** hist بعد حفظ إعدادات جديدة يوم today. كذا تغيير في نفس اليوم = تغيير واحد من إعدادات أول اليوم، ولو رجعت زي ما كانت التغيير بيتشال. */
function attHistNext(was, now, today) {
  var l = was.hist.slice(), same = function (a, b) { return ATT_HIST_KEYS.every(function (k) { return String(a[k]) === String(b[k]); }); };
  var pick = function (s) { var o = { to: today }; ATT_HIST_KEYS.forEach(function (k) { o[k] = k === 'start' || k === 'end' ? attHHMM(attMins(s[k])) : s[k]; }); o.weekend = attWeekend(o).sort().join(','); return o; };
  var base = l.length && l[0].to === today ? l.shift() : pick(was);
  if (!same(base, pick(now))) l.unshift(base);
  return l;
}
/** الحضور اللي اتلغى (شيت «إلغاء الحضور»): النشط بس. */
function attVoidMap(list) {
  var o = {};
  (list || []).forEach(function (v) { if (v.active !== false && v.email && v.date) (o[v.email] = o[v.email] || {})[v.date] = { reason: v.reason || '', by: v.by || '', at: v.at || '' }; });
  return o;
}
function attVoided(st, email, date) { return st && st.voids && st.voids[email] && st.voids[email][date] || null; }
/** تصحيحات الانصراف (شيت «تصحيح الانصراف»): كل تصحيح صف جديد، وآخر صف لليوم هو الشغال. */
function attFixMap(list) {
  var o = {};
  (list || []).forEach(function (v) {
    if (!v.email || !v.date) return; var m = o[v.email] = o[v.email] || {};
    if (v.active === false) delete m[v.date]; else m[v.date] = { time: v.time, reason: v.reason || '', by: v.by || '', at: v.at || '' };
  });
  return o;
}
function attFixOf(st, email, date) { return st && st.fixes && st.fixes[email] && st.fixes[email][date] || null; }
/** بصمات اليوم ومعاها الانصراف المصحح، لو آخر حضور من غير انصراف. البصمات نفسها ما بتتغيّرش. وقت قبل الحضور = تاني يوم. */
function attFixRecs(recs, fix) {
  var l = recs && recs[recs.length - 1]; if (!fix || !l || l.type !== 'in') return recs || [];
  var m = attMins(fix.time); while (m <= l.mins) m += 1440;
  return recs.concat({ date: l.date, time: fix.time, mins: m, email: l.email, name: l.name, type: 'out', siteId: l.siteId, siteName: l.siteName, selfieId: '', fix: fix });
}
/** أول يوم بيتحسب للموظف: الأحدث من تفعيل الحساب وتاريخ التعيين (hire من حسابات الشركة). */
function attStartDay(e) { var a = e && e.since || '', b = e && e.hire || ''; return a > b ? a : b; }
/** حساب معفي من البصمة، وصفه في الشيت علشان «آخر يوم عمل» بس: مش في قايمة الحضور. */
var ATT_NO_PUNCH = 'none';
function attOnList(e) { return e.sites !== ATT_NO_PUNCH; }
/** فرد أمن: المسمى في ملفه فيه كلمة «أمن» (من غير فرق بين أ/ا/إ/آ ولا المسافات الزيادة): فرد أمن، فرد امن، مشرف أمن، فرد أمن ليلي. الشيفتات ليهم بس. */
var ATT_GUARD = 'فرد أمن';
function attIsGuardTitle(t) { t = String(t || '').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim(); return /(^|\s)(ال)?امن(\s|$)/.test(t); }
function attGuardSet(staff) { var o = {}; (staff || []).forEach(function (u) { if (attIsGuardTitle(u.job_title) && u.email) o[String(u.email).toLowerCase()] = 1; }); return o; }
/** مواعيد كل موقع (لو متحددة) من شيت المواقع. */
function attSiteHours(sites) {
  var o = {};
  (sites || []).forEach(function (x) { if (x.start && x.end || x.from) o[String(x.id)] = { start: x.start || '', end: x.end || '', prevStart: x.prevStart || '', prevEnd: x.prevEnd || '', from: x.from || '' }; });
  return o;
}
/** المواعيد في موقع معين يوم معين: مواعيد الموقع لو متحددة، وإلا مواعيد الشركة. تغيير مواعيد الموقع بيبدأ من تاريخه. */
function attSiteSt(st, siteId, date) {
  var h = st && st.siteHours && st.siteHours[String(siteId)]; if (!h) return st;
  var now = !h.from || !date || date >= h.from, a = now ? h.start : h.prevStart, b = now ? h.end : h.prevEnd;
  if (!a || !b) return st;
  var o = {}; Object.keys(st).forEach(function (k) { o[k] = st[k]; }); o.start = a; o.end = b; o.start0 = ''; return o;
}

// ================= الإجازات =================
function attDateAdd(d, n) { var t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
function attValidDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(new Date(d + 'T00:00:00Z')); }
/**
 * إعدادات الموظف ده: الإجازات الرسمية اللي تخصه بس. الإجازة اللي ليها إدارة بيجي معاها emails (أعضاء الإدارة)، والفاضية للشركة كلها.
 * strip: نشيل قوايم الإيميلات (اللي بيروح لتليفون الموظف).
 */
function attStFor(settings, email, strip) {
  var st = attSettings(settings), hs = st.holidays || [], em = String(email || '').toLowerCase();
  if (!strip && !hs.some(function (h) { return h.emails; })) return st;
  var o = Object.assign({}, st);
  o.holidays = hs.filter(function (h) { return !h.emails || h.emails.indexOf(em) >= 0; }).map(function (h) { return strip ? { from: h.from, to: h.to, title: h.title, dept: h.dept || '' } : h; });
  if (strip) { o.fixes = {}; delete o.nowMins; }
  if (strip) o.voids = attVoidsOf(st, em); // الموظف بياخد إلغاء حضوره هو بس، مش زمايله
  return o;
}
/** إلغاء الحضور الخاص بموظف واحد بس: {إيميله: {يوم: …}}. */
function attVoidsOf(st, email) { var v = st && st.voids && st.voids[email], o = {}; if (v) o[email] = v; return o; }
/** الإعدادات من غير إلغاء الحضور (لأي رد بيروح للتطبيق ومش محتاجها: كل يوم ملغي بيوصل في سطره). */
function attStNoVoids(st) { var o = Object.assign({}, st); o.voids = {}; o.fixes = {}; delete o.nowMins; return o; }
/** اسم الإجازة الرسمية في اليوم ده، أو ''. */
function attHoliday(settings, date) {
  var h = (settings && settings.holidays || []).filter(function (x) { return x.from <= date && x.to >= date; })[0];
  return h ? h.title || 'إجازة رسمية' : '';
}
/** دقايق العمل المطلوبة من الموظف في اليوم: ساعاته الخاصة لو مكتوبة في ملفه، أو مواعيد الشركة. */
function attDayMins(emp, settings) {
  var st = attSettings(settings), of = function (h) { return +h > 0 ? Math.round(h * 60) : emp && SHIFTS[emp.shift] ? 720 : st.start0 ? st.dayLen : Math.max(0, attMins(st.end) - attMins(st.start)); };
  return emp && emp.hoursAlt !== undefined ? Math.min(of(emp.hours), of(emp.hoursAlt)) : of(emp && emp.hours); // hoursAlt: يوم تغيير ساعاته، الأقل من القديم والجديد
}
/**
 * تاريخ «ساعات العمل» الخاصة بالموظف: خانة hoursHist «v1;2027-01-05|8;2026-06-01|» الأحدث الأول، كل جزء = ساعاته قبل التاريخ ده (فاضي = مواعيد الشركة).
 * نفس شكل تاريخ إعدادات الشركة: نص بيبدأ بحرف. فاضية = الساعات الحالية من الأول.
 */
function attHoursHist(emp) { return attHistRead(emp && emp.hoursHist, attHoursPart).list; }
/** خانة الساعات القديمة فيها حاجة مش مقرية؟ */
function attHoursBad(emp) { return attHistRead(emp && emp.hoursHist, attHoursPart).bad; }
function attHoursPart(p) { return p.length === 2 && (p[1] === '' || ATT_NUM_RE.test(p[1]) && +p[1] >= 1 && +p[1] <= 16) ? { hours: p[1] && +p[1] } : null; }
/** ساعاته الخاصة يوم date (يوم التغيير = الجديدة). */
function attHoursAt(emp, date) {
  var l = attHoursHist(emp), h = emp.hours || '';
  for (var i = 0; i < l.length && date < l[i].to; i++) h = l[i].hours;
  return h;
}
/** hoursHist بعد حفظ ساعات جديدة يوم today. نفس قاعدة attHistNext: تغييرات نفس اليوم تغيير واحد، والرجوع بيشيله، والحفظ من غير تغيير ما بيسجّلش. الخانة البايظة بتفضل زي ما هي. */
function attHoursNext(prev, hours, today) {
  if (attHoursBad(prev)) {
    if (String(prev.hours || '') === String(hours)) return prev.hoursHist;
    throw new Error('ساعات الموظف ده ما اتغيّرتش: خانة «ساعات العمل قبل كل تغيير» بتاعته في شيت الموظفين مش مقرية. رجّعها من سجل نسخ الشيت الأول، علشان شهوره القديمة ما تتحسبش غلط.');
  }
  var l = attHoursHist(prev), base = l.length && l[0].to === today ? l.shift().hours : prev.hours || '';
  if (String(base) !== String(hours)) l.unshift({ to: today, hours: base });
  return l.length ? ['v1'].concat(l.map(function (x) { return x.to + '|' + x.hours; })).join(';') : '';
}
/** نسخة من الموظف بساعات اليوم ده. */
function attEmpHours(emp, date) { return emp && emp.hoursHist ? Object.assign({}, emp, { hours: attHoursAt(emp, date), hoursHist: '' }) : emp; }
/** بداية يوم الموظف بالدقايق: بداية شيفته، أو مواعيد الشركة. */
function attStartMins(emp, settings) { return emp && SHIFTS[emp.shift] ? attMins(SHIFTS[emp.shift].start) : attMins(attSettings(settings).start); }
/**
 * تاريخ الشيفتات: الشيفت الحالي (shift) من shiftFrom، وقبله shiftPrev. shiftPrev ممكن يبقى شيفت واحد (الشكل القديم: day أو night أو فاضي)
 * أو تاريخ كامل «night@2026-12-10;day@» (الأحدث الأول، كل جزء «الشيفت@بدايته»، والبداية الفاضية = من الأول). كده أي تغيير جديد ما بيمسحش اللي قبله.
 * بيرجّع [{s, f}] الأحدث الأول.
 */
function attShiftHist(emp) {
  if (!emp) return [];
  var out = [{ s: emp.shift || '', f: emp.shiftFrom || '' }], p = String(emp.shiftPrev || '');
  if (!emp.shiftFrom) return out;
  if (p.indexOf('@') < 0) { out.push({ s: p, f: '' }); return out; }
  p.split(';').forEach(function (x) { var i = x.indexOf('@'); if (i >= 0) out.push({ s: x.slice(0, i), f: x.slice(i + 1) }); });
  return out;
}
/** shiftPrev لتغيير بيبدأ من يوم from: كل اللي كان قبل اليوم ده زي ما هو. */
function attShiftPrevFor(emp, from) {
  var l = attShiftHist(emp).filter(function (x) { return !x.f || x.f < from; }).slice(0, 12);
  if (!l.length) return '';
  if (l.length === 1 && !l[0].f) return l[0].s; // الشكل القديم: شيفت واحد قبل التغيير
  if (l[l.length - 1].f) l.push({ s: '', f: '' }); // قبل أول تاريخ متسجّل: مواعيد الشركة
  return l.map(function (x) { return x.s + '@' + x.f; }).join(';');
}
/** الموظف كان أو هيبقى على المسائي في أي وقت (علشان بصمة الصبح تتنقل لليلة اللي قبلها). */
function attHasNight(emp) { return !!emp && attShiftHist(emp).some(function (x) { return x.s === 'night'; }); }
/** الشيفت في يوم معين: لو الشيفت اتغيّر من تاريخ (shiftFrom)، الأيام اللي قبله بتتحسب على الشيفت اللي كان وقتها. */
function attShiftOn(emp, date) {
  if (!emp) return '';
  if (!emp.shiftFrom || !date || date >= emp.shiftFrom) return emp.shift || '';
  var l = attShiftHist(emp).slice(1);
  for (var i = 0; i < l.length; i++) if (!l[i].f || date >= l[i].f) return l[i].s;
  return '';
}
/** اليوم خلص؟ الشيفت المسائي بيبدأ يوم D ويخلص صباح D+1، فيومه بيتقفل بعد ما D+1 يعدّي (وقبل كده حضوره وانصرافه لسه ممكن). */
function attDayDone(emp, date, today) { return attShiftOn(emp, date) === 'night' ? attDateAdd(date, 1) < today : date < today; }
/** نسخة من الموظف بشيفت وساعات اليوم ده. */
function attEmpOn(emp, date) {
  var w = attHoursHist(emp).filter(function (x) { return x.to === date; })[0], o = attEmpHours(emp, date);
  if (w) o.hoursAlt = w.hours;
  return attEmpShift(o, date);
}
function attEmpShift(emp, date) { var sh = attShiftOn(emp, date); if (!emp || sh === (emp.shift || '')) return emp; var o = {}; Object.keys(emp).forEach(function (k) { o[k] = emp[k]; }); o.shift = sh; return o; }
/** بصمة قبل 12 الضهر بتتنقل لليلة اللي قبلها لو الموظف كان مسائي الليلة دي. */
function attNightFix(emp, r) {
  if (!(r.mins < 720) || attShiftOn(emp, attDateAdd(r.date, -1)) !== 'night') return r;
  // يوم التحويل من مسائي لصباحي: انصراف الصبح بيقفل الليلة اللي فاتت، والحضور بيبدأ اليوم الجديد
  if (r.type === 'in' && attShiftOn(emp, r.date) !== 'night') return r;
  return attNightRec(r);
}
/** الشيفت المسائي: بصمة قبل 12 الضهر تبع شيفت الليلة اللي قبلها (دقايقها بعد نص الليل بتتحسب +24 ساعة). */
function attNightRec(r) {
  if (!(r.mins < 720)) return r;
  var o = {}; Object.keys(r).forEach(function (k) { o[k] = r[k]; });
  o.date = attDateAdd(r.date, -1); o.mins = r.mins + 1440; return o;
}
/**
 * كل بصمة في يوم شغلها: الحارس المسائي زي attNightFix، وغير أصحاب الشيفتات: انصراف قبل ATT_OUT_LATE من غير حضور قبله في نفس اليوم
 * بيقفل يوم إمبارح (السيرفر ما بيقبلوش إلا لو إمبارح مفتوح). السجلات لازم تيجي بترتيب تسجيلها.
 */
function attMoveRecs(records, employees) {
  var by = {}, open = {};
  (employees || []).forEach(function (e) { if (e) by[e.email] = e; });
  return (records || []).map(function (r) {
    var e = by[r.email], n = attHasNight(e) ? attNightFix(e, r) : r;
    if (n !== r) return n;
    if (r.type === 'in') { open[r.email] = r.date; return r; }
    var was = open[r.email]; open[r.email] = '';
    return r.mins < ATT_OUT_LATE && was !== r.date && !attShiftOn(e, attDateAdd(r.date, -1)) ? attNightRec(r) : r;
  });
}
/** إمبارح لسه ممكن يتقفل دلوقتي (قبل ATT_OUT_LATE)؟ */
function attLateOpen(st, emp, date, today) { return st.nowMins != null && st.nowMins < ATT_OUT_LATE && attDateAdd(date, 1) === today && !attShiftOn(emp, date); }
/** {إيميل: {يوم: 1}} الأيام اللي الموظف حضر فيها فعلًا (من غير الملغي)، و2 لو عنده نص يوم إجازة وحضر اليوم كله. records بترتيب تسجيلها. */
function attWorkedMap(records, employees, st, leaves) {
  var m = {}, recs = attMoveRecs(records, employees), by = {};
  recs.forEach(function (r) { if (r.type === 'in' && !attVoided(st, r.email, r.date)) (m[r.email] = m[r.email] || {})[r.date] = 1; });
  (employees || []).forEach(function (e) { if (e) by[e.email] = e; });
  (leaves || []).forEach(function (l) {
    var d = l.from, e = by[l.email];
    if (!e || l.status !== 'approved' || !LEAVE_HALF[l.half] || !(m[l.email] || {})[d]) return;
    var est = attStOn(attSettings(st), d);
    if (attFullDay(attDayFixed(recs.filter(function (r) { return r.email === l.email && r.date === d; }), st, est, l.email, d, false, attEmpOn(e, d)), est)) m[l.email][d] = 2;
  });
  return m;
}
/** حضر اليوم كله؟ جه في ميعاده وما مشيش بدري واشتغل ساعات اليوم، والفرق المسموح في كل واحدة هو دقايق السماح. */
function attFullDay(s, st) { return s.present && !s.late && s.early <= st.grace && s.mins >= s.dayMins - st.grace; }
/** أيام الإجازة اللي بتتخصم من الراتب علشان الرصيد ما كفاش: آخر أيام الإجازة. */
function attSalaryDates(l, settings) {
  var w = attWorkDays(l.from, l.to, settings), n = Math.min(w.length, +l.salaryDays || 0), tail = function (x, k) { return k > 0 ? x.slice(Math.max(0, x.length - k)) : []; };
  if (!n) return [];
  if (!attCrossYear(l) || l.salaryPrev === '' || l.salaryPrev == null) return w.slice(w.length - n);
  // الإجازة بتعدّي رأس السنة: كل سنة وأيامها اللي زادت عن رصيدها (salaryPrev = بتوع السنة الأولى)
  var y = l.from.slice(0, 4), p = Math.min(n, +l.salaryPrev || 0);
  return tail(w.filter(function (d) { return d.slice(0, 4) === y; }), p).concat(tail(w.filter(function (d) { return d.slice(0, 4) !== y; }), n - p));
}
function attCrossYear(l) { return String(l.from).slice(0, 4) !== String(l.to).slice(0, 4); }
/** الإجازة فيها أيام من السنة دي؟ */
function attLeaveInYear(l, y) { return String(l.from).slice(0, 4) <= String(y) && String(l.to).slice(0, 4) >= String(y); }
/** أيام العمل في فترة (من غير أيام الإجازة الأسبوعية والرسمية). */
function attWorkDays(from, to, settings) {
  var st = attSettings(settings), out = [], d = from, guard = 0;
  while (d <= to && guard++ < 400) { if (attWeekend(attStOn(st, d)).indexOf(attDow(d)) < 0 && !attHoliday(st, d)) out.push(d); d = attDateAdd(d, 1); }
  return out;
}
/** المأمورية دي ماشية بالقاعدة الجديدة (اتطلبت من ATT_MISSION_ANY_FROM أو بعده)؟ */
function attMissionAny(l) { return !!l && l.type === 'mission' && String(l.requested || '').slice(0, 10) >= ATT_MISSION_ANY_FROM; }
/** أيام الطلب: المأمورية الجديدة (attMissionAny) بتتحسب بكل أيامها من ATT_MISSION_ANY_FROM، وأي طلب تاني بأيام العمل بس. */
function attLeaveDays(l, settings) {
  if (!attMissionAny(l)) return attWorkDays(l.from, l.to, settings);
  var st = attSettings(settings), out = [], d = l.from, guard = 0;
  while (d <= l.to && guard++ < 400) { if (d >= ATT_MISSION_ANY_FROM || attWorkDays(d, d, st).length) out.push(d); d = attDateAdd(d, 1); }
  return out;
}
/** {email: {date: type}} للإجازات اللي اتوافق عليها. */
function attLeaveMap(leaves, settings) {
  var m = {};
  (leaves || []).forEach(function (l) {
    if (l.status !== 'approved') return;
    var ls = attStFor(settings, l.email), sal = attSalaryDates(l, ls); // الرصيد ما كفاش: آخر الأيام من الراتب
    var pen = attIsAbsPen(l), half = LEAVE_HALF[l.half] ? l.half : '';
    attLeaveDays(l, ls).forEach(function (d) {
      var e = m[l.email] = m[l.email] || {}, un = sal.indexOf(d) >= 0, t = un ? 'unpaid' : l.type, hs = attLeaveSide(e, '$half'), two = attLeaveSide(e, '$two'), mis = attLeaveSide(e, '$mis');
      if (pen) { attLeaveSide(e, '$pen')[d] = un ? 0 : half ? 0.5 : 1; return; } // خصم الغياب من الرصيد: اليوم مش إجازة، واللي اتخصم منه يوم أو نص
      if (l.type === 'mission' && (hs[d] || two[d])) { mis[d] = 1; return; } // نص إجازة ونص مأمورية في نفس اليوم
      if (half && e[d] === 'mission') mis[d] = 1;
      if (half && hs[d] && hs[d] !== half) { two[d] = t; delete hs[d]; return; } // نصين إجازة في نفس اليوم = يوم إجازة كامل
      e[d] = t;
      if (attMissionAny(l)) attLeaveSide(e, '$any')[d] = 1; // مأمورية بالقاعدة الجديدة: سبت إجازته من خطة السبت بيتحسب يوم زيادة
      if (half) hs[d] = half;
      if (attIsQuarter(l)) attLeaveSide(e, '$quarter')[d] = 1;
      if (attExcuseHours(l)) attLeaveSide(e, '$hours')[d] = attExcuseHours(l);
    });
  });
  return m;
}
/**
 * بيانات جنب خريطة الموظف (مش بتظهر لو لفّيت على الأيام): $half = {date: 'am'|'pm'} نص يوم، $two = {date: نوع النص التاني} لو النصين إجازة،
 * $mis = {date: 1} النص التاني من يوم نص الإجازة مأمورية، $pen = {date: اللي اتخصم من الرصيد عن غياب من غير إذن (1 أو 0.5 أو 0)}،
 * $any = {date: 1} المأمورية في اليوم ده بالقاعدة الجديدة (attMissionAny)، $quarter = {date: 1} إذن التأخير في اليوم ده ربع يوم بس، $hours = {date: 1|2|3} إذن التأخير في اليوم ده بالساعات.
 */
function attLeaveSide(e, k) { if (!e[k]) Object.defineProperty(e, k, { value: {}, enumerable: false }); return e[k]; }
/** نص يوم إجازة على ملخص اليوم: المستهدف نص اليوم، والتأخير (أو الانصراف البدري) بيتحسب من نص اليوم. */
function attHalfDay(s, half, st) {
  var hm = Math.round(s.dayMins / 2); s.half = half; s.dayMins -= hm;
  if (half === 'am' && s.present) { s.lateRaw = Math.max(0, s.lateRaw - hm); s.late = s.lateRaw > attSettings(st).grace ? s.lateRaw : 0; }
  if (half === 'pm') s.early = Math.max(0, s.early - hm);
}
/**
 * إذن تأخير لمدة محددة متوافق عليه (hours ساعة، أو ربع ساعات اليوم في الطلبات القديمة): المدة دي مش تأخير، واللي بعدها بيتحسب زي أي تأخير (فترة السماح والمخالفات).
 * المستهدف والرصيد زي إذن اليوم كله: ما بيتغيّروش. s.quarter = الدقايق اللي اتعفى منها، وs.permit = ساعات الإذن.
 */
function attQuarterDay(s, st, hours) {
  if (hours) s.permit = hours;
  s.quarter = Math.min(s.lateRaw, hours ? hours * 60 : Math.round(s.dayMins / 4)); s.lateRaw -= s.quarter;
  s.late = s.lateRaw > attSettings(st).grace ? s.lateRaw : 0;
}
/** نص الإجازة رجع علشان حضر اليوم كله: اليوم عادي، ومن غير حساب دقايق سماح على نص اليوم اللي كان واخده إجازة. */
function attHalfBack(s, leave, half) { s.leaveBack = leave; s.backHalf = half; s.leave = ''; if (half === 'am') s.lateRaw = 0; }
/** يوم d من الإجازة l رجع للموظف علشان حضر فيه؟ نص الإجازة بيرجع لو حضر اليوم كله (worked = 2)، أو لو النص التاني كمان إجازة وحضر. */
function attDayBack(l, d, leaves, worked) {
  if (l.type === 'mission' || l.type === 'excuse') return false;
  if (!LEAVE_HALF[l.half] || attIsAbsPen(l) || worked[d] === 2) return true;
  return leaves.some(function (x) { return x.email === l.email && x.status === 'approved' && LEAVE_HALF[x.half] && x.half !== l.half && x.from === d && !attIsAbsPen(x); });
}
/**
 * رصيد الموظف في سنة: الاعتيادي والعارضة بيتخصموا من نفس الرصيد. الرصيد الافتراضي هو اللي كان شغال في أول السنة.
 * كل يوم بيتخصم من رصيد سنته. worked = {يوم: 1 أو 2} من attWorkedMap: يوم الإجازة اللي حضره بيرجع لرصيده. واللي بعد آخر يوم عمل ما بيتخصمش.
 */
function attLeaveBalance(emp, leaves, settings, year, worked) {
  var st = attYearSt(attStFor(settings, emp && emp.email), year), annual = emp && emp.annual !== '' && emp.annual != null && !isNaN(+emp.annual) ? +emp.annual : st.annualDays;
  var b = { year: year, annual: annual, used: 0, pending: 0, casualUsed: 0, casualMax: st.casualMax, sick: 0, unpaid: 0, other: 0 };
  (leaves || []).forEach(function (l) {
    if (!emp || l.email !== emp.email || !attLeaveInYear(l, year)) return;
    if (l.status !== 'approved' && l.status !== 'pending') return;
    var n = +l.days || 0;
    // يوم من الإجازة طلع إجازة رسمية بعد الطلب: ما يتخصمش من الرصيد
    if (st.holidays.some(function (h) { return h.from <= l.to && h.to >= l.from; })) n = Math.min(n, attLeaveDays(l, st).length);
    var sal = Math.min(n, +l.salaryDays || 0), came = l.status === 'approved' && worked ? Object.keys(worked).filter(function (d) { return d >= l.from && d <= l.to; }) : [];
    if (came.length || attCrossYear(l) || emp.last && l.to > emp.last) { // أيام مش من رصيد السنة دي
      var sd = attSalaryDates(l, st), u = LEAVE_HALF[l.half] ? 0.5 : 1;
      attLeaveDays(l, st).forEach(function (d) {
        if (d.slice(0, 4) === String(year) && !(emp.last && d > emp.last) && !(came.indexOf(d) >= 0 && attDayBack(l, d, leaves, worked))) return;
        n -= u; if (sd.indexOf(d) >= 0) sal -= u;
      });
      n = Math.max(0, n); sal = Math.min(n, Math.max(0, sal));
    }
    if (sal) { n -= sal; if (l.status === 'approved') b.salary = (b.salary || 0) + sal; } // الأيام دي من الراتب، مش من الرصيد
    if (l.type === 'annual' || l.type === 'casual') {
      if (l.status === 'approved') b.used += n; else b.pending += n;
      if (l.type === 'casual') b.casualUsed += n;
    } else if (l.status === 'approved') b[l.type] = (b[l.type] || 0) + n;
  });
  b.remaining = b.annual - b.used - b.pending;
  return b;
}
var ANNUAL_AHEAD = 3; // الاعتيادية تتطلب قبلها بكام يوم
/** أول يوم عمل ينفع تبدأ فيه إجازة اعتيادية لو اتطلبت النهارده. */
function attAnnualFirst(today, settings) {
  var d = attDateAdd(today, ANNUAL_AHEAD);
  for (var i = 0; i < 60 && !attWorkDays(d, d, settings).length; i++) d = attDateAdd(d, 1);
  return d;
}
/** شروط طلب الموظف (مش اللي الإدارة بتسجّله). بيرجّع رسالة الرفض أو ''. */
function attLeaveRule(l, today, settings, hasReport) {
  if (l.type === 'annual' && l.from < attDateAdd(today, ANNUAL_AHEAD)) {
    var d = attAnnualFirst(today, settings);
    return 'الإجازة الاعتيادية لازم تتطلب قبلها بـ 3 أيام على الأقل. أول يوم متاح: ' + ATT_DOW[attDow(d)] + ' ' + (+d.slice(8)) + '/' + (+d.slice(5, 7));
  }
  if (l.type === 'excuse') {
    if (l.from !== l.to) return 'إذن التأخير بيبقى ليوم واحد بس.';
    if (l.from > today) return 'إذن التأخير بيتقدّم في اليوم اللي اتأخرت فيه أو بعده.';
    if (!String(l.note || '').trim()) return 'اكتب سبب التأخير.';
  }
  if (l.type === 'mission') {
    if (l.from < attDateAdd(today, -7)) return 'المأمورية بتتطلب قبلها أو في نفس اليوم، أو بعدها بحد أقصى 7 أيام.';
    if (!String(l.note || '').trim()) return 'اكتب المأمورية فين وليه.';
  }
  if (l.type === 'sick' && !hasReport) return 'الإجازة المرضية لازم معاها تقرير طبي (صورة أو PDF). لو مش لاقي مكان ترفعه، اقفل التطبيق وافتحه تاني علشان يتحدّث.';
  return '';
}
/** ملف التقرير الطبي اللي اتبعت: {b64, mime, ext}. النوع من أول الملف نفسه مش من اسمه. */
function attReportFile(r) {
  if (!r || !r.b64) return null;
  var b = String(r.b64).replace(/^data:[^,]*,/, ''), pdf = /^JVBER/.test(b);
  if (!pdf && !/^\/9j\//.test(b)) throw new Error('التقرير الطبي لازم يكون صورة أو ملف PDF.');
  if (b.length > 7000000) throw new Error('ملف التقرير كبير. أقصى حجم 5 ميجا.');
  return { b64: b, mime: pdf ? 'application/pdf' : 'image/jpeg', ext: pdf ? '.pdf' : '.jpg' };
}
/** الطلب زي ما بيوصل للتطبيق: فيه تقرير ولا لأ، من غير كود الملف. */
function attPublicLeave(l) {
  var o = {};
  Object.keys(l).forEach(function (k) { if (k !== 'report') o[k] = l[k]; });
  o.hasReport = !!l.report;
  return o;
}
/** يتحقق من طلب إجازة ويرجّع الإجازة الجاهزة للحفظ، أو يرمي Error. */
function attCheckLeave(o) {
  var l = o.leave || {}, emp = o.emp, st = attStFor(o.settings, emp && emp.email);
  if (!emp || emp.active === false) throw new Error('الموظف مش متسجل في النظام.');
  if (!LEAVE_TYPES[l.type]) throw new Error('اختار نوع الإجازة');
  if (!attValidDate(l.from) || !attValidDate(l.to)) throw new Error('اختار تاريخ البداية والنهاية');
  if (l.to < l.from) throw new Error('تاريخ النهاية قبل البداية');
  if (attWorkDays(l.from, l.to, st).length > 90 || l.from < attDateAdd(l.to, -120)) throw new Error('الفترة طويلة جدًا — قسّمها على كذا طلب');
  if (!o.byAdmin && l.from < attDateAdd(o.now.date, -30)) throw new Error('ما ينفعش تطلب إجازة لتاريخ فات عليه أكتر من 30 يوم — كلّم الإدارة.');
  var days = attLeaveDays({ type: l.type, from: l.from, to: l.to, requested: o.now.date }, st).length, half = LEAVE_HALF[l.half] ? l.half : '', hours = attExcuseHours(l);
  if (!days) throw new Error('الفترة دي كلها إجازات أسبوعية أو رسمية.');
  if (emp.last && l.to > emp.last) throw new Error('آخر يوم عمل متسجّل ' + emp.last + '، فما ينفعش إجازة بعده.');
  if (half) {
    if (l.type === 'excuse' || l.type === 'mission') throw new Error('نص اليوم للإجازات بس، مش لإذن التأخير أو المأمورية.');
    if (l.from !== l.to) throw new Error('إجازة نص اليوم بتبقى ليوم واحد بس.');
    days = 0.5;
  }
  if (l.type !== 'excuse' && (l.half === LEAVE_QUARTER || LEAVE_HOURS[l.half])) throw new Error('المدة دي لإذن التأخير بس.');
  if (l.type === 'excuse') {
    if (l.from !== l.to) throw new Error('إذن التأخير بيبقى ليوم واحد بس.');
    if (!hours) throw new Error(LEAVE_HOURS_MSG); // تطبيق قديم لسه بيبعت «ربع يوم» أو «التأخير كله»
    days = Math.round(hours * 6000 / attDayMins(attEmpOn(emp, l.from), attStOn(st, l.from))) / 100; // نصيبه من اليوم، للشيت بس: الحساب من الساعات
  }
  var rule = o.byAdmin ? '' : attLeaveRule(l, o.now.date, st, o.hasReport);
  if (rule) throw new Error(rule);
  var near = (o.leaves || []).filter(function (x) { return x.email === emp.email && (x.status === 'pending' || x.status === 'approved') && x.from <= l.to && x.to >= l.from; });
  var halfOn = function (d, h) { return near.some(function (y) { return LEAVE_HALF[y.half] && y.half !== h && y.from === d; }); };
  var clash = near.filter(function (x) {
    if (half && LEAVE_HALF[x.half] && x.half !== half) return false; // نص الصبح ونص آخر اليوم في نفس اليوم: مش تعارض
    // نص إجازة ومأمورية في نفس اليوم: المأمورية في النص التاني. لو النصين إجازة، مفيش مكان لمأمورية
    if (l.type === 'mission' && LEAVE_HALF[x.half]) return halfOn(x.from, x.half);
    if (half && x.type === 'mission') return halfOn(l.from, half);
    return true;
  })[0];
  if (clash) throw new Error('فيه طلب إجازة تاني في نفس الفترة (' + LEAVE_TYPES[clash.type] + ' من ' + clash.from + ' لـ ' + clash.to + ').');
  var salaryDays = 0, salaryPrev = null;
  if (l.type === 'annual' || l.type === 'casual') {
    var ys = attCrossYear(l) ? [l.from.slice(0, 4), l.to.slice(0, 4)] : [l.from.slice(0, 4)], wd = attWorkDays(l.from, l.to, st);
    ys.forEach(function (y, i) { // كل سنة وأيامها من رصيدها
      var n = ys.length === 1 ? days : wd.filter(function (d) { return d.slice(0, 4) === y; }).length, b = attLeaveBalance(emp, o.leaves, st, y, o.worked);
      if (l.type === 'casual' && b.casualUsed + n > b.casualMax) throw new Error('العارضة ليها حد أقصى ' + b.casualMax + ' أيام في السنة، واتاخد منها ' + b.casualUsed + (ys.length > 1 ? ' في ' + y : '') + '.');
      // الرصيد مش كفاية: الطلب ما يترفضش، والأيام الزيادة بس بتتخصم من الراتب
      var sd = Math.max(0, n - Math.max(0, b.remaining));
      if (!half) sd = Math.ceil(sd); // الأيام الكاملة بتتخصم من الراتب أيام كاملة، ونص اليوم اللي فاضل بيفضل في الرصيد
      salaryDays += sd; if (ys.length > 1 && !i) salaryPrev = sd;
    });
  }
  var out = {
    // الرقم بيتعمل هنا دايمًا، وأي رقم جاي مع الطلب بيتساب
    id: 'L' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 8).toUpperCase(),
    email: emp.email, name: emp.name, type: l.type, from: l.from, to: l.to, days: days, salaryDays: salaryDays, half: hours ? l.half : half,
    note: String(l.note || '').slice(0, 300), status: o.byAdmin ? 'approved' : 'pending',
    requested: o.now.date + ' ' + o.now.time, by: o.byAdmin ? o.byEmail : '', decided: o.byAdmin ? o.now.date + ' ' + o.now.time : '', reply: String(l.reply || '').slice(0, 300)
  };
  if (salaryPrev !== null) out.salaryPrev = salaryPrev; // أيام الراتب اللي من السنة الأولى
  return out;
}

/** المسافة بالمتر بين نقطتين (Haversine). */
function attDistance(lat1, lng1, lat2, lng2) {
  var R = 6371000, toR = Math.PI / 180;
  var dLat = (lat2 - lat1) * toR, dLng = (lng2 - lng1) * toR;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

/** إحداثيات ينفع نحسب عليها؟ الفاضي والنص و0,0 (خانة فاضية اتقرت رقم) لأ. */
function attOkLL(lat, lng) {
  function n(v) { return typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? +v : NaN; }
  lat = n(lat); lng = n(lng);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
}

/** أي موظف يسجّل من أي موقع شغال من مواقع الشركة (مفيش مواقع محددة لكل موظف). */
function attOpenSites(sites) { return sites.filter(function (s) { return s.active !== false; }); }

/** الموقع اللي الموظف جوه نطاقه (الأقرب لو أكتر من واحد)، ولو برّه كل المواقع: أقرب موقع. */
function attNearest(sites, lat, lng) {
  var best = null;
  sites.forEach(function (s) {
    if (!attOkLL(s.lat, s.lng)) return; // موقع نقطته ناقصة ما بيدخلش في الحساب
    var d = attDistance(lat, lng, +s.lat, +s.lng), inside = d <= (+s.radius || 150);
    if (!best || (inside !== best.inside ? inside : d < best.dist)) best = { site: s, dist: d, inside: inside };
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
  if (o.emp.last && (o.type === 'in' ? o.now.date : (o.today || []).length ? o.today[o.today.length - 1].date : o.now.date) > o.emp.last) throw new Error('آخر يوم عمل ليك متسجّل ' + o.emp.last + '، فالبصمة وقفت بعده. لو ده غلط كلّم الموارد البشرية.');
  var pos = o.pos || {};
  if (!attOkLL(pos.lat, pos.lng)) throw new Error('ما وصلش مكانك — شغّل تحديد الموقع (GPS) واسمح للآب بيه.');
  if (+pos.acc > st.maxAcc) throw new Error('دقة تحديد المكان ضعيفة (±' + Math.round(pos.acc) + ' متر، والمطلوب ' + st.maxAcc + ' أو أقل). شغّل الـ GPS واطلع في مكان مفتوح وجرّب تاني.');
  var allowed = attOpenSites(o.sites || []);
  if (!allowed.length) throw new Error('لسه مفيش مواقع متسجلة للشركة — كلّم الإدارة.');
  var near = attNearest(allowed, +pos.lat, +pos.lng);
  if (!near) throw new Error('مواقع الشركة إحداثياتها ناقصة — كلّم الإدارة.');
  var radius = +near.site.radius || 150;
  if (!(near.dist <= radius)) throw new Error('إنت برّه نطاق الموقع: أقرب موقع ليك «' + near.site.name + '» على بُعد ' + near.dist + ' متر، والمسموح ' + radius + ' متر.');
  var today = o.today || [], last = today[today.length - 1];
  var isIn = last && last.type === 'in';
  if (o.type === 'in' && isIn) throw new Error('إنت مسجّل حضور بالفعل من ' + last.time + ' في «' + last.siteName + '». سجّل انصراف الأول.');
  if (o.type === 'out' && !isIn) throw new Error('مفيش تسجيل حضور مفتوح النهارده — سجّل حضور الأول.');
  var late = 0, lateRaw = 0;
  if (o.type === 'in' && !today.some(function (r) { return r.type === 'in'; })) {
    var sd = o.now.mins < 720 && attShiftOn(o.emp, attDateAdd(o.now.date, -1)) === 'night' ? attDateAdd(o.now.date, -1) : o.now.date;
    st = attStOn(st, sd);
    var startM = attStartMins(attEmpOn(o.emp, sd), attSiteSt(st, near.site.id, sd)), nm = sd !== o.now.date ? o.now.mins + 1440 : o.now.mins;
    if (nm > startM + st.grace) late = nm - startM;
    lateRaw = Math.max(0, nm - startM);
  }
  return { site: near.site, dist: near.dist, late: late, lateRaw: lateRaw };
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

/** ملخص يوم واحد لموظف. emp: علشان ساعاته لو مختلفة عن الشركة. */
function attDaySummary(recs, settings, date, isPast, emp) {
  var st = attStOn(attSettings(settings), date), pairs = attPairs(recs), mins = 0, missingOut = false;
  if (pairs.length) st = attSiteSt(st, pairs[0].in.siteId, date); // مواعيد موقع أول حضور في اليوم
  pairs.forEach(function (p) { if (p.out) mins += Math.max(0, p.out.mins - p.in.mins); else if (isPast) missingOut = true; });
  var firstIn = pairs.length ? pairs[0].in : null, lastPair = pairs[pairs.length - 1];
  var lastOut = lastPair && lastPair.out ? lastPair.out : null;
  var s0 = attStartMins(emp, st), lateRaw = firstIn ? Math.max(0, firstIn.mins - s0) : 0, late = lateRaw > st.grace ? lateRaw : 0;
  var early = lastOut && !(lastPair && !lastPair.out) ? Math.max(0, (st.start0 && !(emp && SHIFTS[emp.shift]) ? attMins(st.start0) : s0) + attDayMins(emp, st) - lastOut.mins) : 0;
  var sites = {};
  recs.forEach(function (r) { if (r.siteName) sites[r.siteName] = 1; });
  return {
    date: date, present: !!firstIn, firstIn: firstIn ? firstIn.time : '', lastOut: lastOut ? lastOut.time : '', dayMins: attDayMins(emp, st),
    mins: mins, late: late, lateRaw: lateRaw, early: early, missingOut: missingOut, open: !!(lastPair && !lastPair.out),
    faceReview: recs.filter(function (r) { return r.face === 'review'; }).length, // مقارنة الوش ما اتأكدتش (نسبة متوسطة أو الخدمة ما ردّتش)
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
function attMonthReport(records, employees, settings, month, today, leaves) {
  var rep = attRangeReport(records, employees, settings, attMonthDays(month, today), today, leaves);
  rep.month = month; return rep;
}
/** أيام الفترة من — إلى (لحد النهارده بالكتير). */
function attRangeDays(from, to, today) {
  var out = [], d = from;
  while (d <= to && d <= today && out.length < 400) { out.push(d); d = attDateAdd(d, 1); }
  return out;
}
/**
 * إعلان إداري (1) على يوم واحد (الأيام لازم تيجي بالترتيب). lad = عدّاد الموظف {شهر: {g, v}}.
 * التأخير جوه فترة السماح بياخد من الـ 4 مرات. بعد ما الـ 4 يخلصوا، أي تأخير (ولو دقيقة) مخالفة: s.viol رقمها، s.step الجزاء.
 * يوم فيه عذر تأخير اتوافق عليه ما بيتحسبش.
 */
function attLateMark(s, lad, st, off) {
  if (!s.present || off || s.excuse || !(s.lateRaw > 0) || s.date < ATT_RULES_FROM) return;
  var m = s.date.slice(0, 7), c = lad[m] = lad[m] || { g: 0, v: 0 };
  // أكتر من فترة السماح = مخالفة على طول. جوه فترة السماح: أول 4 مرات سماح، وبعدها مخالفة
  if (s.lateRaw > st.grace || c.g >= ATT_GRACE_MAX) { c.v++; s.viol = c.v; s.step = Math.min(4, c.v); s.late = s.lateRaw; }
  else { c.g++; s.grace = c.g; }
}
/** يوم نسي فيه الانصراف (اتصلّح أو لأ): s.forgot = رقمه في الشهر، وs.forgotCut = خصم يوم. fg = {شهر: عدد}. */
function attForgotMark(s, fg) {
  if (!s.missingOut && !s.fixed) return;
  var m = s.date.slice(0, 7); s.forgot = fg[m] = (fg[m] || 0) + 1;
  if (s.forgot > ATT_OUT_FREE && s.date >= ATT_OUT_FROM) s.forgotCut = 1;
}
function attBackNote(d) { return 'كان ' + attLeaveName(d.leaveBack, d.backHalf) + ' وحضر' + (d.backHalf ? ' اليوم كله' : '') + ': يوم عمل' + (attLeaveOff(d.leaveBack) === 'balance' ? (d.backHalf ? '، والنص رجع لرصيده' : '، واليوم رجع لرصيده') : ''); }
/** ملخص اليوم ومعاه تصحيح الانصراف لو موجود. */
function attDayFixed(recs, st, est, email, date, isPast, emp) {
  var fx = attFixOf(st, email, date), l = attFixRecs(recs, fx), s = attDaySummary(l, est, date, isPast, emp);
  if (l.length > (recs || []).length) s.fixed = fx;
  return s;
}
/**
 * نفس تقرير الشهر، بس لأي أيام. فترة السماح والمخالفات عدّادها شهري، فلو الفترة بتبدأ من نص الشهر بنعدّ من أول الشهر
 * (الأيام دي warm: بتتحسب في العدّاد بس ومش بتظهر). records لازم تبدأ من أول شهر أول يوم.
 */
function attRangeReport(records, employees, settings, days, today, leaves) {
  var st = attSettings(settings), lm = attLeaveMap(leaves, st), stOn = {};
  var byEmp = {}, inRange = {}, warm = {};
  var pre = days.length && days[0].slice(8) !== '01' ? attRangeDays(days[0].slice(0, 8) + '01', attDateAdd(days[0], -1), days[0]) : [];
  pre.forEach(function (d) { inRange[d] = 1; warm[d] = 1; });
  days.forEach(function (d) { inRange[d] = 1; });
  pre.concat(days).forEach(function (d) { stOn[d] = attStOn(st, d); }); // إعدادات كل يوم
  attMoveRecs(records, employees).forEach(function (r) { if (inRange[r.date]) (byEmp[r.email] = byEmp[r.email] || []).push(r); });
  var list = employees.filter(function (e) {
    if (!attOnList(e) || e.last && e.last < days[0]) return false; // ساب الشغل قبل الفترة
    return e.active !== false || byEmp[e.email] || !!e.last;
  }).map(function (e) {
    var recs = byEmp[e.email] || [], byDay = {};
    recs.forEach(function (r) { (byDay[r.date] = byDay[r.date] || []).push(r); });
    var o = { email: e.email, name: e.name, active: e.active !== false, since: attStartDay(e), last: e.last || '', hours: attHoursAt(e, days[days.length - 1] || today), hoursHist: e.hoursHist || '', shift: e.shift || '', shiftFrom: e.shiftFrom || '', shiftPrev: e.shiftPrev || '', workDays: 0, present: 0, absent: 0, lateDays: 0, lateMins: 0, earlyMins: 0, mins: 0, missingOut: 0, forgot: 0, forgotCut: 0, extraDays: 0, leaveDays: 0, leaves: {}, days: [] };
    var myLeave = lm[e.email] || {}, myHalf = myLeave.$half || {}, myPen = myLeave.$pen || {}, myTwo = myLeave.$two || {}, myMis = myLeave.$mis || {}, myQuarter = myLeave.$quarter || {}, myHours = myLeave.$hours || {}, myAny = myLeave.$any || {}, lad = {}, fg = {}, est = attStFor(st, e.email);
    pre.concat(days).forEach(function (d) {
      var hol = attHoliday(est, d), weekend = attWeekend(stOn[d]).indexOf(attDow(d)) >= 0 || !!hol, before = o.since && d < o.since;
      if (e.last && d > e.last || before && d >= (e.since || '')) return; // بعد آخر يوم عمل، أو الحساب اتفعّل قبل تاريخ التعيين
      var vd = attVoided(st, e.email, d), w = !!warm[d];
      var dn = attDayDone(e, d, today), s = attDayFixed(vd ? [] : byDay[d] || [], st, stOn[d], e.email, d, dn && !attLateOpen(st, e, d, today), attEmpOn(e, d));
      s.weekend = weekend; s.holiday = hol; s.dow = ATT_DOW[attDow(d)];
      if (vd) { s.voided = vd.reason || 'اتلغى'; s.voidBy = vd.by; s.voidRecs = (byDay[d] || []).length; if (!w) o.voided = (o.voided || 0) + 1; } // البصمات محفوظة، واليوم بيتحسب غياب
      if (myPen[d] != null) s.absPen = myPen[d]; // نصيب الرصيد من الغياب اتسجّل خلاص (اللي نقص من الرصيد فعلًا)
      var lv = function (k, n) { if (!w) { o.leaveDays += n; o.leaves[k] = (o.leaves[k] || 0) + n; } };
      if (myLeave[d] === 'excuse' && (myQuarter[d] || myHours[d])) attQuarterDay(s, stOn[d], myHours[d]);
      else if (myLeave[d] === 'excuse') { s.excuse = true; s.late = 0; } // عذر متوافق عليه: مش يوم تأخير ولا دقايق تأخير (lateRaw فاضل للعرض)
      else if (myLeave[d] === 'mission') { s.leave = 'mission'; s.excuse = true; s.late = 0; if (myAny[d]) s.missionAny = true; if (!w) o.leaves.mission = (o.leaves.mission || 0) + 1; } // مأمورية: مش غياب، ولو حضر بعدها التأخير ما يتحسبش
      else if (myLeave[d] && myHalf[d] && attFullDay(s, stOn[d])) { // نص يوم إجازة وحضر اليوم كله: يوم عمل، والنص بيرجع لرصيده
        attHalfBack(s, myLeave[d], myHalf[d]);
        if (myMis[d]) { s.leave = 'mission'; s.excuse = true; if (!w) o.leaves.mission = (o.leaves.mission || 0) + 0.5; }
      }
      else if (myLeave[d] && myHalf[d]) {
        s.leave = myLeave[d]; attHalfDay(s, myHalf[d], stOn[d]); lv(s.leave, 0.5);
        if (myMis[d]) { s.mission = true; s.excuse = true; s.late = 0; s.early = 0; if (!w) o.leaves.mission = (o.leaves.mission || 0) + 0.5; } // النص التاني مأمورية: مش غياب ولا تأخير
      }
      else if (myLeave[d] && s.present) s.leaveBack = myLeave[d]; // حضر يوم إجازته: يوم عمل، واليوم بيرجع لرصيده
      else if (myLeave[d]) { s.leave = myLeave[d]; if (myTwo[d]) { s.leave2 = myTwo[d]; lv(s.leave, 0.5); lv(s.leave2, 0.5); } else lv(s.leave, 1); }
      attLateMark(s, lad, stOn[d], weekend); attForgotMark(s, fg);
      if (w) return; // قبل الفترة: للعدّاد بس
      if (!weekend && !before) o.workDays++;
      if (s.present) {
        o.present++; if (weekend) o.extraDays++;
        if (s.grace) o.graceUsed = s.grace; if (s.viol) { o.viol = s.viol; if (s.step >= 4) o.lateDeduct = (o.lateDeduct || 0) + 1; }
        if (s.late) { o.lateDays++; o.lateMins += s.late; }
        o.earlyMins += s.early; o.mins += s.mins; if (s.missingOut) o.missingOut++; if (s.forgot) o.forgot++; if (s.forgotCut) o.forgotCut++; if (s.faceReview) o.faceReview = (o.faceReview || 0) + s.faceReview;
      } else if (weekend && !before && dn && s.leave === 'mission') o.extraDays++; // مأمورية في يوم إجازة من غير حضور: يوم زيادة (زي ما يكون اشتغل)
      else if (!weekend && !before && dn && (!s.leave || s.half && !s.mission)) { o.absent += s.half ? 0.5 : 1; s.absent = true; } // نص يوم إجازة وما حضرش النص التاني: نص يوم غياب
      if (!before) o.days.push(s);
    });
    return o;
  });
  return { from: days[0] || '', to: days[days.length - 1] || '', settings: attStNoVoids(attStAt(st, days[days.length - 1] || today)), days: days.length, employees: list };
}

/**
 * الشيت الشهري لموظف: emp من attRangeReport للشهر كله. بيتحسب لحد آخر يوم خلص.
 * o = {eng: من الإدارة الهندسية (سبتين في الشهر من غير خصم)، sat: أيام إجازته من خطة السبت المعتمدة (لو موجودة بتاخد مكان السبتين)، toBalance: الغياب يتخصم من الرصيد بدل الراتب، balance: المتبقي من رصيده، hire: تاريخ التعيين من حسابات الشركة}
 * يوم الإجازة أو الغياب بيتشال من المستهدف، فالعجز بييجي من ساعات ناقصة في أيام حضرها بس. يوم الإجازة اللي اشتغله = يوم زيادة، وساعاته بره الإضافي.
 */
function attSheet(emp, month, today, settings, o) {
  o = o || {};
  var st = attStFor(settings, emp.email), day = attDayMins(attEmpHours(emp, attMonthDays(month).slice(-1)[0]), attStAt(st, attMonthDays(month).slice(-1)[0])), by = {}, plan = Array.isArray(o.sat) ? o.sat : null, sats = o.eng && !plan ? 2 : 0, left = Math.max(0, +o.balance || 0), all = attMonthDays(month);
  var r = { day: day, rows: [], target: 0, actual: 0, over: 0, short: 0, official: 0, balance: 0, salary: 0, free: 0, extra: 0, full: 0, forgot: 0, forgotCut: 0, upto: '' }, start = attStartDay({ since: emp.since, hire: o.hire });
  emp.days.forEach(function (d) { by[d.date] = d; });
  if (st.hist.length || emp.hoursHist) { // المواعيد أو ساعاته اتغيّرت في نص الشهر: ساعات اليوم (بيتحسب منها تمن الساعة) = متوسط أيام العمل
    var lens = all.filter(function (x) { return attWeekend(attStAt(st, x)).indexOf(attDow(x)) < 0; }).map(function (x) { return attDayMins(attEmpHours(emp, x), attStAt(st, x)); });
    if (lens.some(function (n) { return n !== lens[0]; })) r.day = lens.reduce(function (a, b) { return a + b; }, 0) / lens.length;
  }
  /**
   * غياب من غير إذن (part = 1 يوم، 0.5 نص يوم): من الراتب ومن الرصيد كمان (مهما كان اختيار «من الرصيد»). لو الرصيد خلص، نصيبه من الراتب.
   * balPen = اللي لسه ما اتسجّلش في الرصيد (زرار «سجّل الخصم» بيسجّله)، وd.absPen = اللي اتسجّل واتخصم خلاص.
   */
  function noLeave(x, d, part) {
    var wb = ATT_ABS_BALANCE * part, reg = d.absPen != null, fb = Math.min(wb, reg ? d.absPen : left), fs = ATT_ABS_SALARY * part + wb - fb;
    if (!reg) { left -= fb; x.balPen = fb; }
    r.balance += fb; r.salary += fs; x.off = 'salary'; x.cost = fs + fb;
    x.note.push((part < 1 ? 'وغاب النص التاني من غير إذن: ' : 'غياب من غير إذن: ') + attDaysAr(fs) + ' من الراتب' + (fb ? ' و' + attDaysAr(fb) + ' من الرصيد' + (reg ? ' (اتسجّل)' : '') : ' (الرصيد خلص)'));
  }
  all.forEach(function (date) {
    var d = by[date], hol = attHoliday(st, date), dow = attDow(date), dst = attStOn(st, date), weekend = attWeekend(dst).indexOf(dow) >= 0, off = weekend || !!hol, before = !!start && date < start, gone = !!emp.last && date > emp.last;
    var x = { date: date, dow: ATT_DOW[dow], in: '', out: '', mins: 0, target: 0, present: false, pairs: 0, weekend: weekend, holiday: hol, note: [], off: '', absent: false };
    if (gone) { x.note.push('بعد آخر يوم عمل'); r.rows.push(x); return; }
    if (off) { r.official++; x.note.push(hol ? 'إجازة رسمية: ' + hol : 'إجازة أسبوعية'); } else if (!before) r.full += attDayMins(attEmpOn(emp, date), dst); else x.note.push('قبل التعيين');
    var dn = attDayDone(emp, date, today); // المسائي: يوم D بيخلص صباح D+1
    if (d && !before && (dn || d.present && !d.open)) {
      r.upto = date;
      if (d.present) {
        x.present = true; x.in = d.firstIn; x.out = d.lastOut; x.mins = d.mins; x.pairs = d.pairs.length;
        if (off) { r.extra++; x.note.push(d.leave === 'mission' ? 'مأمورية في يوم إجازة وحضر: يوم زيادة' : 'اشتغل: يوم زيادة'); } // يوم زيادة واحد بس حتى لو مأمورية وحضر
        else if (plan && plan.indexOf(date) >= 0) { r.extra++; x.note.push(d.missionAny ? 'مأمورية في سبت إجازته (خطة السبت) وحضر: يوم زيادة' : 'اشتغل يوم إجازته (خطة السبت): يوم زيادة'); }
        else if (d.leave === 'mission') { x.target = Math.min(d.mins, d.dayMins || attDayMins(attEmpOn(emp, date), dst)); r.target += x.target; r.actual += d.mins; x.note.push('مأمورية وحضر بعدها'); if (d.leaveBack) x.note.push(attBackNote(d)); } // ساعات المأمورية ما تتحسبش عجز
        else if (d.mission) { x.target = Math.min(d.mins, d.dayMins); r.target += x.target; r.actual += d.mins; x.half = d.half; x.off = attLeaveOff(d.leave); r[x.off] += 0.5; x.note.push(attLeaveName(d.leave, 1) + ' (' + LEAVE_HALF[d.half] + ')', 'مأمورية في النص التاني'); }
        else { x.target = d.dayMins || attDayMins(attEmpOn(emp, date), dst); r.target += x.target; r.actual += d.mins; if (d.viol) { x.note.push('تأخير ' + d.lateRaw + ' دقيقة — مخالفة ' + d.viol + ': ' + LATE_STEPS[d.step]); if (d.step >= 4) { r.salary++; r.penalty = (r.penalty || 0) + 1; } } else if (d.late) x.note.push('تأخير ' + d.late + ' دقيقة'); else if (d.grace) x.note.push('فترة سماح (' + d.grace + ' من ' + ATT_GRACE_MAX + ')'); if (d.excuse && d.lateRaw) x.note.push('إذن تأخير متوافق عليه'); if (d.quarter) x.note.push('إذن تأخير ' + (d.permit ? LEAVE_HOURS['h' + d.permit] : 'ربع يوم') + ' متوافق عليه: ' + d.quarter + ' دقيقة'); if (d.half) { x.off = attLeaveOff(d.leave); r[x.off] += 0.5; x.note.push(attLeaveName(d.leave, 1) + ' (' + LEAVE_HALF[d.half] + ')'); } else if (d.leaveBack) x.note.push(attBackNote(d)); }
        if (d.missingOut) x.note.push('ما سجّلش انصراف' + (d.forgot ? ' (المرة ' + d.forgot + ' في الشهر)' : ''));
        if (d.fixed) { x.fixed = true; x.note.push('نسي الانصراف (المرة ' + d.forgot + ' في الشهر)، والموارد البشرية سجّلته ' + d.fixed.time); }
        if (d.forgot) r.forgot++;
        if (d.forgotCut) { r.salary++; r.forgotCut++; x.note.push('نسيان الانصراف أكتر من ' + ATT_OUT_FREE + ' مرات: خصم يوم'); }
      } else if (off && d.leave === 'mission') { r.extra++; x.note.push('مأمورية في يوم إجازة: يوم زيادة'); } // مأمورية متوافق عليها في يوم إجازة: يوم زيادة مدفوع
      else if (!off) {
        if (d.leave && d.half && d.mission) { x.half = d.half; x.off = attLeaveOff(d.leave); r[x.off] += 0.5; r.free += 0.5; x.cost = 1; x.note.push(attLeaveName(d.leave, 1) + ' (' + LEAVE_HALF[d.half] + ')', 'مأمورية في النص التاني'); }
        else if (d.leave && d.half) { x.half = d.half; // نص يوم إجازة وما حضرش النص التاني: نص من الإجازة، ونص غياب (نص خصم الغياب)
          var ho = attLeaveOff(d.leave); r[ho] += 0.5; x.absent = true; x.cost = 1; x.note.push(attLeaveName(d.leave, 1) + ' (' + LEAVE_HALF[d.half] + ')');
          if (d.voided) { r.salary += 0.5; x.off = 'salary'; x.note.push('الحضور اتلغى: خصم نص يوم' + (d.voided !== 'اتلغى' ? ' (' + d.voided + ')' : '')); } // نص اليوم اللي مش إجازة بس، زي اليوم الكامل الملغي
          else if (date >= ATT_RULES_FROM) noLeave(x, d, 0.5);
          else if (o.toBalance && left >= 0.5) { left -= 0.5; r.balance += 0.5; x.off = 'balance'; x.note.push('وغاب النص التاني: من الرصيد'); }
          else { r.salary += 0.5; x.off = 'salary'; x.note.push('وغاب النص التاني: من الراتب'); }
        }
        else if (d.leave2) { x.off = attLeaveOff(d.leave); r[x.off] += 0.5; r[attLeaveOff(d.leave2)] += 0.5; x.cost = 1; x.note.push(d.leave2 === d.leave ? attLeaveName(d.leave) : attLeaveName(d.leave, 1) + ' و' + attLeaveName(d.leave2, 1)); } // النصين إجازة
        // مأمورية جديدة في سبت إجازته من خطة السبت المعتمدة: يوم زيادة زي الجمعة. من غير خطة معتمدة (السبتين بتوع الإدارة الهندسية) المأمورية يوم مأمورية عادي زي الأول: من غير زيادة ولا خصم، ومش بتاخد سبت من السبتين
        else if (d.missionAny && plan && plan.indexOf(date) >= 0) { r.extra++; x.note.push('مأمورية في سبت إجازته (خطة السبت): يوم زيادة'); }
        else if (d.leave) { x.off = attLeaveOff(d.leave); x.note.push(attLeaveName(d.leave)); }
        else if (d.voided) { x.absent = true; x.off = 'salary'; x.note.push('الحضور اتلغى: خصم يوم' + (d.voided !== 'اتلغى' ? ' (' + d.voided + ')' : '')); } // يوم واحد بس، مش يومين الغياب
        else {
          x.absent = true;
          if (plan && plan.indexOf(date) >= 0) { x.off = 'free'; x.note.push('إجازة حسب خطة السبت (الإدارة الهندسية)'); }
          else if (sats && dow === 6) { sats--; x.off = 'free'; x.note.push('سبت إجازة (الإدارة الهندسية)'); }
          else if (date >= ATT_RULES_FROM) noLeave(x, d, 1);
          else if (o.toBalance && left > 0) { left--; x.off = 'balance'; x.note.push('غياب: من الرصيد'); }
          else { x.off = 'salary'; x.note.push('غياب: من الراتب'); }
        }
        if (!x.cost && x.off) r[x.off]++;
      }
    }
    r.rows.push(x);
  });
  if (today > all[all.length - 1]) r.upto = '';
  r.over = Math.max(0, r.actual - r.target); r.short = Math.max(0, r.target - r.actual);
  return r;
}

// ================= المشروعات = مواقع الشركة =================
/** اسم للمقارنة: من غير تشكيل ولا مسافات ولا علامات، والألف والتاء المربوطة والياء موحّدين. */
function attNameKey(s) {
  return String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/(^|\s)مشروع\s/g, ' ').replace(/[^a-z0-9ء-ي٠-٩]/g, '');
}
/** مشروعات الدرايف من فولدرات فولدر المشاريع: الوصف فيه بيانات المشروع. */
function attProjectInfo(f) { var i = null; try { i = JSON.parse(f.description || ''); } catch (e) { } return i && i.building !== undefined ? i : null; }
/**
 * كل موقع شغال ليه مشروع واحد على الدرايف. بيرجّع [{site, folder, changed}]:
 * folder = المشروع المربوط، أو اللي اسمه نفس اسم الموقع (أو اسم جوه التاني ومفيش غيره)، أو '' لو لازم يتعمل واحد جديد.
 */
function attSiteLinks(sites, folders) {
  var ps = folders.map(function (f) { var i = attProjectInfo(f); return i ? { id: f.id, key: attNameKey(i.name || f.name) } : null; }).filter(Boolean);
  var taken = {}, out = [];
  function free() { return ps.filter(function (p) { return !taken[p.id]; }); }
  sites.forEach(function (s) {
    if (s.hq) return; // مقر الشركة مش مشروع
    var ok = s.project && ps.some(function (p) { return p.id === s.project; });
    if (ok) taken[s.project] = 1;
    if (ok || s.active !== false) out.push({ site: s, folder: ok ? s.project : '', changed: !ok });
  });
  out.forEach(function (o) {
    var k = attNameKey(o.site.name);
    var m = o.folder || !k ? null : free().filter(function (p) { return p.key === k; })[0];
    if (m) { o.folder = m.id; taken[m.id] = 1; }
  });
  out.forEach(function (o) {
    if (o.folder) return;
    var k = attNameKey(o.site.name);
    var m = free().filter(function (p) { return Math.min(p.key.length, k.length) >= 6 && (p.key.indexOf(k) >= 0 || k.indexOf(p.key) >= 0); });
    if (m.length === 1) { o.folder = m[0].id; taken[m[0].id] = 1; }
  });
  return out;
}
/** قايمة المشروعات للتطبيق: الاسم هو اسم الموقع. مشروع فاضي مالوش موقع ما بيظهرش. */
function attProjectList(sites, folders) {
  var by = {};
  sites.forEach(function (s) { if (s.project && !s.hq && !by[s.project]) by[s.project] = s; });
  return folders.map(function (f) {
    var i = attProjectInfo(f), s = by[f.id];
    if (!i || !s && i.empty) return null;
    return { id: f.id, name: s ? s.name : i.name || f.name, building: i.building || '', site: i.site || '', during: !!i.during, onlyDuring: !!i.onlyDuring, empty: !!i.empty, siteId: s ? s.id : '' };
  }).filter(Boolean).sort(function (a, b) { return a.name.localeCompare(b.name, 'ar'); });
}
/** وصف فولدر مشروع جديد اتعمل من موقع، ولسه ما اتجهّزش للتوثيق. */
function attEmptyProject(site) { return JSON.stringify({ name: site.name, site: '', building: '', empty: true }); }

/** كل حساب مفعّل ومطلوب منه البصمة يبقى في شيت الموظفين، حتى لو لسه ما فتحش التطبيق. */
function attSyncStaff(store, staff, now) {
  function missing() {
    var have = {};
    store.employees().forEach(function (e) { if (attOnList(e)) have[e.email] = 1; });
    return (staff || []).filter(function (u) {
      var em = String(u.email || '').toLowerCase();
      if (!em || have[em] || u.status !== 'active' || u.attendance_required === false) return false;
      return have[em] = 1;
    });
  }
  if (!missing().length) return 0;
  return attLocked(store, function () { // نقرا تاني جوه القفل علشان ما نضيفش حد مرتين
    var l = missing();
    l.forEach(function (u) { var em = String(u.email).toLowerCase(); store.saveEmployee({ email: em, name: u.full_name || em.split('@')[0], role: 'employee', sites: 'all', active: true, since: now.date, annual: '' }); });
    return l.length;
  });
}
/** الكتابة في الشيت واحد ورا التاني. أي حاجة بطيئة (صور، إيميلات) لازم تفضل برّه. */
function attLocked(store, fn) { return store.locked ? store.locked(fn) : fn(); }

/**
 * كل الطلبات بتعدّي من هنا. store = التخزين (شيت جوجل في Apps Script، أو localStorage في التجريبي):
 *   owner, sites(), employees(), settings(), recs(fromDate, toDate), today(email, date), append(rec),
 *   saveSite(s), saveEmployee(e), saveSettings(o), saveSelfie(b64, name) → id, photo(id) → b64, sheetUrl()
 * now = {date:'YYYY-MM-DD', time:'HH:mm', mins, iso}
 */
/**
 * اللي داخل بإيميل الشركة (Supabase) وحسابه مفعّل ومطلوب منه البصمة: لو مش في شيت الموظفين نضيفه تلقائي (كل المواقع).
 * extra = {name, admin, exempt} من حسابه على Supabase.
 */
function attEnsureEmployee(store, email, extra, now) {
  if (!extra || extra.exempt) return;
  email = String(email || '').toLowerCase();
  function has() { return store.employees().some(function (e) { return e.email === email && attOnList(e); }); }
  if (!has()) attLocked(store, function () {
    if (!has()) store.saveEmployee({ email: email, name: extra.name || email.split('@')[0], role: 'employee', sites: 'all', active: true, since: now.date, annual: '' });
  });
}

/** الأجهزة زي ما بتروح للإدارة: من غير أرقام الأجهزة نفسها. */
function attDevList(l) { return (l || []).map(function (d) { return { email: d.email, name: d.name, devName: d.devName || '', since: d.since || '', has: !!d.dev, pend: !!d.pend, pendName: d.pendName || '', pendAt: d.pendAt || '',
  hasPc: !!d.pc, pcName: d.pcName || '', pcSince: d.pcSince || '', pcPend: !!d.pcPend, pcPendName: d.pcPendName || '', pcPendAt: d.pcPendAt || '' }; }); }
/** كمبيوتر مربوط من غير تسجيل حضور: للإدارة الهندسية وأقسامها والمكتب الفني، بموافقة مجلس الإدارة. */
var PC_DEPTS = ['engineering', 'eng_heritage', 'eng_arch', 'eng_tender', 'techoffice'];
/** مقارنة السيلفي بالصورة المرجعية للموظف (على السيرفر).
 *  yes مطابق، review مش متأكد أو الخدمة ما ردّتش (البصمة بتتقبل وبتتعلّم للمراجعة)، none مالوش صورة مرجعية، free معفي.
 *  مفيش وش في السيلفي، أو الوش مش مطابق خالص: البصمة بتترفض. */
var FACE_OK = 90, FACE_MIN = 60;
function attFaceMatch(store, emp, selfie) {
  if (emp.noFace) return { face: 'free', sim: '' };
  if (!emp.faceRef || !store.compareFace) return { face: 'none', sim: '' };
  var sim;
  try { sim = store.compareFace(emp.faceRef, selfie, true); } catch (e) { return { face: 'review', sim: '' }; }
  if (sim === null) throw new Error('الصورة لازم يبان فيها وشك. صوّر تاني بالكاميرا الأمامية، ووشك قدام الكاميرا.');
  sim = Math.round(sim);
  if (sim < FACE_MIN) throw new Error('الوش مش مطابق للصورة المسجّلة لصاحب الحساب. صوّر تاني في إضاءة كويسة، ولو المشكلة فضلت كلّم الموارد البشرية.');
  return { face: sim >= FACE_OK ? 'yes' : 'review', sim: sim };
}
var FACE_CONSENT_MSG = 'الصورة ما اتحفظتش: لازم تأكيد إن الموظف وافق على حفظ صورته. لو خانة الموافقة مش ظاهرة، حدّث التطبيق (اقفله وافتحه تاني).';
/** الصورة اتقارنت بنفسها وطلعت مطابقة = الخدمة ردّت فعلًا وفيها وش. */
function faceSelfOk(sim) { return sim !== null && sim >= FACE_OK; }
/** سطر الموافقة بتاع صورة: «كود الصورة | مين أكّد | إمتى»، والمستنية بيزيد عليها «| كود المعتمدة وقت حفظها» (أو -). مفيش سطر = null. */
function faceConsentOf(text, id) {
  var l = String(text || '').split('\n').filter(function (x) { return id && x.split(' | ')[0] === id; })[0];
  return l ? { base: l.split(' | ')[3] } : null;
}
/** المستنية تتعتمد بس لو المعتمدة ما اتغيّرتش من يوم ما المستنية اتحفظت (أو لو هي نفسها اللي معتمدة: كتابة ما كملتش). */
function faceBaseOk(text, id, ref) { var c = faceConsentOf(text, id); return !!c && (ref === id || c.base === (ref || '-')); }
/** بيراجع كل الصور «قيد التحقق» لحد ما يخلصوا أو يعدّي الوقت. ok اتعتمدت، bad الخدمة أكدت إن مفيهاش وش واتشالت، failed ما اتأكدتش وفضلت مستنية، left لسه مستنية.
 *  stale = المعتمدة اتغيّرت بعد ما المستنية اتحفظت، فما بتتعتمدش. down = الخدمة رافضة أو واقعة، والصور بتفضل زي ما هي. */
function attFaceRecheck(store, emps) {
  var l = emps.filter(function (e) { return e.facePend; }), out = { ok: [], bad: [], failed: [], stale: [], left: 0, down: false }, t0 = Date.now(), wait = 0;
  var k = Math.floor(Math.random() * l.length); l = l.slice(k).concat(l.slice(0, k)); // بداية مختلفة كل مرة، علشان اللي في الآخر ييجي عليهم الدور
  for (var i = 0; i < l.length; i++) {
    if (Date.now() - t0 > 90000) break;
    var e = l[i], id = e.facePend, good;
    if (!faceConsentOf(e.faceConsent, id)) { out.failed.push(e.name || e.email); continue; } // من غير موافقة متسجّلة ما بتتبعتش لأمازون ولا بتتعتمد
    if (!faceBaseOk(e.faceConsent, id, e.faceRef)) { out.stale.push(e.name || e.email); continue; }
    try { good = faceSelfOk(store.facePendCheck(id)); }
    catch (x) {
      if (x.service) { out.down = true; break; }
      if (!x.awsType) { out.failed.push(e.name || e.email); continue; } // الملف نفسه ما اتقراش
      good = false; // الخدمة ما قبلتش الصورة
    }
    if (!good) { // المسح بس لو الخدمة قالت صراحة إن عدد الوشوش صفر. أي حاجة تانية: الصورة بتفضل مستنية
      var none = false;
      try { none = store.facePendNone(id) === true; } catch (x) { if (x.service) { out.down = true; wait++; continue; } } // مشكلة في الخدمة مش في الصورة
      if (!none) { out.failed.push(e.name || e.email); continue; }
    }
    try { if (store.facePendDone(e, id, good)) out[good ? 'ok' : 'bad'].push(e.name || e.email); } // false = الصورة اتغيّرت وإحنا بنراجع
    catch (x) { if (/^BUSY/.test(x.message)) throw x; out.failed.push(e.name || e.email); } // موظف واحد ما يوقفش الباقي
  }
  out.left = l.length - i + wait;
  return out;
}
/** مين يلغي حضور يوم أو يرجّعه، ولمين. x = صلاحيات الحساب (extra). اللي معاه دورين بياخد الأوسع. null = مالوش.
 *  all = أي موظف، وإلا depts = الموظفين اللي في الإدارات دي بس. موظف الموارد البشرية العادي ومدير المشروع ومدير القسم مالهمش. */
function attVoidRole(x) {
  x = x || {};
  if (x.super) return { all: true, name: 'المالك' };
  if (x.admin) return { all: true, name: 'مدير الموارد البشرية' };
  if (x.techAll) return { all: true, name: 'عضو مجلس الإدارة' };
  var da = x.deptAdmin || [], e = da.indexOf('engineering') >= 0, s = da.indexOf('projects') >= 0;
  if (!e && !s) return null;
  return { all: false, name: [e ? 'رئيس الإدارة الهندسية' : '', s ? 'رئيس قطاع المشروعات' : ''].filter(Boolean).join(' و'),
    depts: (e ? ['engineering'].concat(ENG_DEPTS) : []).concat(s ? ['projects'].concat(SECTOR_DEPTS) : ['techoffice']) };
}
/** أجزاء الموارد البشرية في الحضور (شاشة «صلاحيات الإدارات»): كل طلب محتاج أنهي جزء وأنهي مستوى (1 يشوف، 2 يشوف ويسجّل).
 *  اللي مش هنا (السيلفي، والصورة المرجعية، وإعادة فحصها) لمدير الموارد البشرية والمالك بس. */
var ATT_HR = { day: ['att', 1], report: ['att', 1], fixList: ['fix', 1], fixOut: ['fix', 2], leaves: ['leave', 1], leaveDecide: ['leave', 1], leaveAdd: ['leave', 2], siteProjects: ['site', 1], saveSite: ['site', 2],
  saveEmployee: ['set', 2], lastInfo: ['set', 2], saveLast: ['set', 2], clearShifts: ['set', 2], saveSettings: ['set', 2], devApprove: ['dev', 2], devReset: ['dev', 2], devReject: ['dev', 2] };
/** نفس الرد من غير أي حاجة تخص السيلفي أو صورة الوش أو وجود تقرير طبي. */
var ATT_MEDIA = ['selfieId', 'inSelfie', 'outSelfie', 'face', 'faceSim', 'faceReview', 'noFace', 'faceRef', 'facePend', 'faceConsent', 'hasReport', 'report'];
function attNoMedia(o) {
  if (Array.isArray(o)) return o.map(attNoMedia);
  if (!o || typeof o !== 'object') return o;
  var r = {}; Object.keys(o).forEach(function (k) { if (ATT_MEDIA.indexOf(k) < 0) r[k] = attNoMedia(o[k]); });
  return r;
}
/** extra.hr = مستويات موظف الموارد البشرية من حساب الشركة (my_profile). مدير الموارد البشرية (extra.admin) بيشوف الصور زي ما هو. */
function attHandle(store, email, action, p, now, extra) {
  var r = attHandle_(store, email, action, p, now, extra);
  if (!extra || !extra.hr || extra.admin || extra.super || String(email || '').toLowerCase() === String(store.owner || '').toLowerCase()) return r;
  // رئيس قسم تاني وهو موظف موارد بشرية: ردود إجازات قسمه زي ما هي طول ما «الإجازات» مقفولة عنده
  return action === 'admin' || ATT_HR[action] && (ATT_HR[action][0] !== 'leave' || +extra.hr.leave) ? attNoMedia(r) : r;
}
function attHandle_(store, email, action, p, now, extra) {
  email = String(email || '').toLowerCase();
  extra = extra || {};
  var emps = store.employees(), emp = emps.filter(function (e) { return e.email === email; })[0] || null;
  var isOwner = email === String(store.owner || '').toLowerCase();
  // الصلاحية من حساب الشركة بس. خانة «مدير» القديمة في شيت الموظفين مالهاش أي أثر
  var isAdmin = isOwner || !!extra.admin;
  if (extra.exempt) emp = null; // معفي من البصمة
  /** مستوى الجزء ده من شغل الموارد البشرية: 0 مقفول، 1 يشوف، 2 يشوف ويسجّل. السيرفر القديم لقاعدة البيانات ما بيبعتش hr: المدير معاه الكل والباقي مفيش. */
  function hp(k) { return isOwner || extra.super ? 2 : extra.hr ? +extra.hr[k] || 0 : isAdmin ? 2 : 0; }
  function needAdmin() {
    var q = ATT_HR[action];
    if (action === 'admin' ? !['att', 'fix', 'leave', 'dev', 'site', 'set', 'file'].some(hp) : q ? hp(q[0]) < q[1] : !isAdmin) throw new Error('الصفحة دي للإدارة بس.');
  }
  /** محدش بيعدّل سجله هو ولا يوافق لنفسه، حتى الموارد البشرية. المالك بس مستثنى. */
  function isSelf(em) { return String(em || '').trim().toLowerCase() === email && !isOwner && !extra.super; }
  function noSelf(em, what) { if (isSelf(em)) throw new Error('ما ينفعش ' + what + ' لنفسك. خلّي حد تاني من الموارد البشرية أو المالك يعملها.'); }
  var settings = attSettings(store.settings());
  settings.siteHours = attSiteHours(store.sites());
  var voidList = store.voids ? store.voids() : [];
  settings.voids = attVoidMap(voidList);
  var fixList = store.fixes ? store.fixes() : [];
  settings.fixes = attFixMap(fixList); settings.nowMins = now.mins;
  var staffL = null;
  /** حسابات الشركة (بالمسمى الوظيفي). مرة واحدة في الطلب. null لو مش متاحة. */
  function staffList() { if (staffL === null && store.staff) { try { staffL = store.staff() || []; } catch (e) { staffL = false; } } return staffL || null; }
  /** نفس الموظفين ومعاهم تاريخ التعيين (hire). للحساب بس: ما بيتكتبش في الشيت. */
  function withHire(l) {
    var by = {}; (staffList() || []).forEach(function (u) { by[String(u.email).toLowerCase()] = String(u.hire_date || '').slice(0, 10); });
    return l.map(function (e) { return by[e.email] ? Object.assign({}, e, { hire: by[e.email] }) : e; });
  }
  /** قايمة الحضور للتطبيق (من غير صفوف المعفيين)، وآخر يوم عمل لكل اللي ليهم. */
  function listOf(l) { return l.filter(attOnList); }
  function lastsOf(l) { var o = {}; l.forEach(function (e) { if (e.last) o[e.email] = e.last; }); return o; }
  /** بداية أقدم إجازة معتمدة بدأت: من عندها بنقرا البصمات علشان نعرف مين حضر يوم إجازته. '' = مفيش. */
  function workedFrom(l) { return l.reduce(function (m, x) { return x.status === 'approved' && x.type !== 'mission' && x.type !== 'excuse' && x.from <= now.date && (!m || x.from < m) ? x.from : m; }, ''); }
  var workedM = {};
  /** أيام الحضور اللي ممكن ترجع إجازة. who = موظف واحد، أو فاضي للكل. */
  function worked(who) {
    var k = who || '*'; if (workedM[k]) return workedM[k];
    var lo = workedFrom(who ? leaves().filter(function (l) { return l.email === who; }) : leaves());
    return workedM[k] = lo ? attWorkedMap(store.recs(lo, attDateAdd(now.date, 1)), emps, settings, leaves()) : {};
  }
  function balanceOf(e, y, who) { return attLeaveBalance(e, leaves(), settings, y, worked(who)[e.email]); }
  var ownDepts = (extra.deptAdmin || []).filter(function (d) { return d !== 'hr'; });
  // رئيس قطاع المشروعات بيوافق مكان أي مدير قسم في القطاع
  var deptAdmin = ownDepts.indexOf('projects') >= 0 ? ownDepts.concat(SECTOR_DEPTS) : ownDepts.filter(function (d) { return d !== 'techoffice'; });
  if (ownDepts.indexOf('engineering') >= 0) deptAdmin = deptAdmin.concat('techoffice', ENG_DEPTS); // المكتب الفني كمان بيتبع رئيس الإدارة الهندسية
  var pmProjects = (extra.projects || []).filter(function (x) { return x.role === 'manager'; }).map(function (x) { return x.id; });
  var isLead = emps.some(function (e) { return e.lead === email && e.active !== false; });
  var isSuper = !!extra.super;
  var isApprover = hp('leave') > 0 || deptAdmin.length > 0 || pmProjects.length > 0 || isLead || ownDepts.indexOf('projects') >= 0;

  /** {dept:[{email,name,dept}], pm:[…], hr:[…], super:[…]} من حسابات الشركة. strict: لو السيرفر وقع نوقف بدل ما نعدّي مرحلة موافقة. */
  function attApprovers(depts, projects, strict) {
    var a = null;
    try { a = store.approvers ? store.approvers(depts || [], projects || []) : null; } catch (e) { if (strict) throw new Error('ما قدرتش أجيب بيانات المديرين دلوقتي. جرّب تاني بعد شوية.'); a = null; }
    a = a || {};
    return { dept: a.dept || [], pm: a.pm || [], hr: a.hr || [], super: a.super || [] };
  }
  function has(csv, list) { var xs = String(csv || '').split(','); return list.some(function (x) { return x && xs.indexOf(x) >= 0; }); }
  function leaveText(l) { return l.name + ' طلب ' + LEAVE_TYPES[l.type] + (LEAVE_HALF[l.half] ? ' نص يوم (' + LEAVE_HALF[l.half] + ') يوم ' + l.from + '.' : attIsQuarter(l) ? ' ربع يوم (' + LEAVE_QUARTER_AR + ') يوم ' + l.from + '.' : attExcuseHours(l) ? ' ' + attLeaveDur(l) + ' يوم ' + l.from + '.' : ' ' + l.days + ' يوم (من ' + l.from + ' لـ ' + l.to + ').'); }
  function attHrList(ap) {
    var notMe = function (x) { return x.email !== email; }, hr = ap.hr.filter(notMe);
    return hr.length ? hr : ap.super.filter(notMe);
  }
  function attNotify(list, subject, text, how) {
    if (!store.notify || !list || !list.length) return;
    var seen = {}, to = [];
    list.forEach(function (x) { var e = String(x.email || x).toLowerCase(); if (e && !seen[e]) { seen[e] = 1; to.push(e); } });
    try { store.notify(to, subject, text, how); } catch (e) { }
  }

  // ---------- جهاز واحد لكل حساب ----------
  // أول جهاز يدخل منه الموظف بيتسجّل باسمه. أي جهاز تاني بيتقفل لحد ما الموارد البشرية أو مجلس الإدارة يوافقوا على النقل.
  // أعضاء مجلس الإدارة من أي جهاز. مدير الموارد البشرية بيفتح شاشات الإدارة من أي جهاز، والبصمة من جهازه بس.
  var dev = String(p && p.dev || ''), devName = String(p && p.devName || '').slice(0, 60);
  // أي موظف مطلوب منه البصمة، مهما كانت طريقة الدخول (إيميل الشركة أو جوجل). p.via جاي من الموبايل فمش بنعتمد عليه هنا
  var devOn = !!store.devices && !!p && !isSuper && !!emp;
  var devAll = devOn ? store.devices() : [], devMine = devAll.filter(function (d) { return d.email === email; })[0] || null;
  var devOther = dev ? devAll.filter(function (d) { return (d.dev === dev || d.pc === dev) && d.email !== email; })[0] || null : null;
  var canPc = (extra.depts || []).some(function (d) { return PC_DEPTS.indexOf(d) >= 0; });
  // مسؤول ربط الكمبيوتر: إيميل واحد من إعدادات السيرفر، ولو مش متحدد يبقى مجلس الإدارة
  var pcBossMail = String(store.pcBoss || '').toLowerCase().trim(), isPcBoss = pcBossMail ? email === pcBossMail : isSuper;
  function pcBosses() { return (pcBossMail ? [pcBossMail] : attApprovers([], [], false).super.map(function (x) { return x.email; })).filter(function (x) { return x !== email; }); }
  // الموارد البشرية بس (مجلس الإدارة بس لو مفيش مدير موارد بشرية)
  function devBosses() { var ap = attApprovers([], [], false), l = ap.hr.filter(function (x) { return x.email !== email; }); return l.length ? l : ap.super.filter(function (x) { return x.email !== email; }); }
  function devAlert(d, why) { // مرة كل 6 ساعات على الأكتر لكل موظف
    var last = d && d.alertAt ? Date.parse(d.alertAt.replace(' ', 'T') + ':00') : 0, at = Date.parse(now.date + 'T' + now.time + ':00');
    if (last && at - last < 6 * 3600000) return;
    if (d) attLocked(store, function () { d.alertAt = now.date + ' ' + now.time; store.saveDevice(d); });
    attNotify(devBosses(), 'محاولة دخول من جهاز تاني — ' + (emp.name || email), (emp.name || email) + ' ' + why + (devName ? ' (' + devName + ')' : '') + '.\nلو ده جهازه الجديد، وافق على النقل من الحضور ← الموظفين.', 'push');
  }
  /** حالة الجهاز ده: ok، أو pc (كمبيوتره المربوط: كل حاجة إلا البصمة)، أو other (الحساب مربوط بجهاز تاني)، أو shared (الجهاز مسجّل لموظف تاني). */
  function devState(peek) {
    if (!devOn) return 'ok';
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(dev)) return 'old';
    if (devOther) return 'shared';
    if (devMine && devMine.pc && devMine.pc === dev) return 'pc';
    if (!devMine || !devMine.dev) { // أول جهاز (أو الإدارة فكّت الربط): يتسجّل. الإدارة بيتسجّل جهازها مع أول بصمة بس
      if (peek) return 'ok';
      attLocked(store, function () { devMine = Object.assign(devMine || { email: email }, { name: emp.name || '', dev: dev, devName: devName, since: now.date + ' ' + now.time, pend: '', pendName: '', pendAt: '' }); store.saveDevice(devMine); });
      return 'ok';
    }
    return devMine.dev === dev ? 'ok' : 'other';
  }
  var DEV_FREE = ['devStatus', 'devRequest', 'me', 'hireMail', 'admin', 'day', 'report', 'photo', 'leaves', 'leaveDecide', 'leaveAdd', 'saveSite', 'saveEmployee', 'saveSettings', 'siteProjects', 'projectDay', 'voidDay', 'voidLook', 'devApprove', 'devReset', 'devReject', 'devPcRequest', 'devPcApprove', 'devPcReject', 'devPcReset'];
  var devS = devOn && (DEV_FREE.indexOf(action) < 0 || !isAdmin && action !== 'devStatus' && action !== 'devRequest' && action !== 'devPcRequest') ? devState() : 'ok';
  if (devS === 'pc' && action === 'punch') throw new Error('الكمبيوتر ده مربوط بحسابك من غير تسجيل حضور. سجّل حضورك وانصرافك من موبايلك.');
  if (devS === 'old') throw new Error('DEVICE: حدّث التطبيق (اقفله وافتحه تاني) علشان تكمّل.');
  if (devS === 'shared') { devAlert(devOther, 'حاول يدخل من موبايل مسجّل باسم ' + (devOther.name || devOther.email)); throw new Error('DEVICE: الجهاز ده مسجّل باسم موظف تاني. كل موظف يبصم من موبايله هو بس.'); }
  if (devS === 'other') { devAlert(devMine, 'دخل من جهاز غير جهازه المسجّل'); throw new Error('DEVICE: حسابك مربوط بجهاز تاني. لو غيّرت موبايلك، اطلب نقل الحساب للجهاز ده والموارد البشرية توافق.'); }

  if (action === 'devStatus') {
    if (!devOn) return { state: 'ok' };
    var ds = devState(isAdmin);
    if (ds === 'other') devAlert(devMine, 'دخل من جهاز غير جهازه المسجّل');
    if (ds === 'shared') devAlert(devOther, 'حاول يدخل من موبايل مسجّل باسم ' + (devOther.name || devOther.email));
    return { state: ds, pending: ds === 'other' && devMine.pend === dev, admin: isAdmin, pcAsk: ds === 'other' && canPc, pcPending: ds === 'other' && devMine.pcPend === dev };
  }
  // طلب ربط الكمبيوتر ده من غير تسجيل حضور: بيروح لمسؤول ربط الكمبيوتر
  if (action === 'devPcRequest') {
    var ps = devOn ? devState(true) : 'ok';
    if (ps !== 'other') return { state: ps };
    if (!canPc) throw new Error('ربط الكمبيوتر للإدارة الهندسية والمكتب الفني بس.');
    if (devMine.pcPend === dev) return { state: 'other', pcAsk: true, pcPending: true };
    attLocked(store, function () { devMine.pcPend = dev; devMine.pcPendName = devName; devMine.pcPendAt = now.date + ' ' + now.time; store.saveDevice(devMine); });
    attNotify(pcBosses(), 'طلب ربط كمبيوتر — ' + (emp.name || email), (emp.name || email) + ' بيطلب يربط كمبيوتر بحسابه (من غير تسجيل حضور)' + (devName ? ' (' + devName + ')' : '') + '.\nوافق أو ارفض من «إدارة ملفات الموظفين والعمالة» ← «طلبات تغيير الموبايل».', 'both');
    return { state: 'other', pcAsk: true, pcPending: true };
  }
  if (action === 'devPcApprove' || action === 'devPcReject' || action === 'devPcReset') {
    if (!isPcBoss) throw new Error('ربط الكمبيوتر بيوافق عليه مسؤول ربط الكمبيوتر بس.');
    var pm = String(p.email || '').toLowerCase(), pd = (store.devices() || []).filter(function (x) { return x.email === pm; })[0];
    if (!pd) throw new Error('الموظف ده مالوش جهاز مسجّل.');
    if (action !== 'devPcReset' && !pd.pcPend) throw new Error('مفيش طلب ربط كمبيوتر مستني للموظف ده.');
    attLocked(store, function () {
      if (action === 'devPcApprove') { pd.pc = pd.pcPend; pd.pcName = pd.pcPendName; pd.pcSince = now.date + ' ' + now.time; }
      else if (action === 'devPcReset') pd.pc = pd.pcName = pd.pcSince = '';
      pd.pcPend = pd.pcPendName = pd.pcPendAt = ''; pd.by = email; store.saveDevice(pd);
    });
    var pmsg = { devPcApprove: ['تمت الموافقة على ربط الكمبيوتر', 'تقدر تستخدم التطبيق من الكمبيوتر. الحضور والانصراف من موبايلك بس.'], devPcReject: ['طلب ربط الكمبيوتر اترفض', 'التطبيق هيفضل شغال من موبايلك المسجّل بس.'], devPcReset: ['الكمبيوتر اتفك ربطه', 'التطبيق مش هيفتح من الكمبيوتر ده تاني إلا بطلب جديد.'] }[action];
    attNotify([pm], pmsg[0], pmsg[1], 'push');
    return attDevList(store.devices());
  }
  if (action === 'devRequest') {
    var rs = devOn ? devState(isAdmin) : 'ok';
    if (rs !== 'other') return { state: rs };
    if (devMine.pend === dev) return { state: 'other', pending: true }; // نفس الطلب لسه مستني: من غير إشعار تاني
    attLocked(store, function () { devMine.pend = dev; devMine.pendName = devName; devMine.pendAt = now.date + ' ' + now.time; store.saveDevice(devMine); });
    attNotify(devBosses(), 'طلب نقل حساب لجهاز جديد — ' + (emp.name || email), (emp.name || email) + ' بيطلب ينقل حسابه لجهاز جديد' + (devName ? ' (' + devName + ')' : '') + '.\nوافق أو ارفض من «إدارة ملفات الموظفين والعمالة» ← «طلبات تغيير الموبايل».', 'both');
    return { state: 'other', pending: true };
  }
  // رسالة ترحيب لموظف جديد على إيميل الشركة بتاعه. البيانات من قاعدة البيانات (مش من التطبيق)، ومن غير أي باسورد.
  if (action === 'hireMail') {
    if (hp('hire') < 2) throw new Error('رسالة الموظف الجديد لمدير الموارد البشرية بس.');
    if (!store.newHire) throw new Error('الخدمة دي لحسابات الشركة بس.');
    var hi = store.newHire(String(p.email || '').trim().toLowerCase());
    if (!hi || !hi.email) throw new Error('التعيين ده مش موجود');
    if (hi.used) throw new Error('الموظف ده فعّل حسابه خلاص.');
    var ht = 'أهلًا ' + hi.n + '،\nمرحبًا بيك في المرمم المصري.\n\n' + 'الوظيفة: ' + hi.job + (hi.dept ? ' — ' + hi.dept : '') + '\n' + (hi.hire ? 'تاريخ استلام العمل: ' + hi.hire + '\n' : '') + 'إيميل الشركة بتاعك: ' + hi.email + '\n(باسورد الإيميل هتاخده من مسؤول الـ IT، وغيّره أول ما تدخل.)\n\n' +
      'علشان تدخل تطبيق الشركة:\n1. افتح التطبيق من موبايلك إنت (الزرار تحت).\n2. اختار «حساب جديد»، واكتب إيميل الشركة، واختار باسورد ليك إنت وما تقولوش لحد.\n3. أكّد الإيميل من الرسالة اللي هتوصلك على إيميل الشركة.\n4. حسابك هيتفعّل لوحده بوظيفتك وإدارتك.\n\nمهم: أول موبايل تدخل منه هو اللي هيتسجّل باسمك، والحضور بيتسجّل منه بس.';
    if (!store.notify) throw new Error('الإيميل مش متاح دلوقتي.');
    store.notify([hi.email], 'أهلًا بيك في المرمم المصري', ht, 'mail');
    return { sent: true };
  }
  if (action === 'devApprove' || action === 'devReset' || action === 'devReject') {
    if (hp('dev') < 2) throw new Error('الموارد البشرية أو مجلس الإدارة بس.');
    if (action !== 'devReject') noSelf(p.email, 'توافق على تغيير الموبايل أو تفك ربطه');
    var dm = String(p.email || '').toLowerCase(), d = (store.devices() || []).filter(function (x) { return x.email === dm; })[0];
    if (!d) throw new Error('الموظف ده مالوش جهاز مسجّل.');
    if (action !== 'devReset' && !d.pend) throw new Error('مفيش طلب نقل مستني للموظف ده.');
    attLocked(store, function () {
      if (action === 'devApprove') { d.dev = d.pend; d.devName = d.pendName; d.since = now.date + ' ' + now.time; }
      else if (action === 'devReset') d.dev = d.devName = d.since = '';
      d.pend = d.pendName = d.pendAt = ''; d.by = email; store.saveDevice(d); // الرفض: الطلب بس بيتشال، والموبايل القديم فاضل
    });
    var dmsg = { devApprove: ['تمت الموافقة على جهازك الجديد', 'حسابك اتنقل للجهاز الجديد، والجهاز القديم اتقفل.'], devReset: ['الإدارة فكّت ربط جهازك', 'أول جهاز تدخل منه هيتسجّل جهازك.'], devReject: ['طلب تغيير الموبايل اترفض', 'موبايلك القديم لسه هو المسجّل. كلّم الموارد البشرية لو محتاج تغيّره.'] }[action];
    attNotify([dm], dmsg[0], dmsg[1], 'push');
    return attDevList(store.devices());
  }
  /**
   * إعلان إداري (1): بعد بصمة حضور متأخرة. المرة الرابعة في فترة السماح: تنبيه للموظف إنها خلصت.
   * المخالفة 1 تنبيه شفهي، 2 تنبيه رسمي بالإيميل، 3 إنذار كتابي بالإيميل، 4 وبعدها خصم يوم. الموارد البشرية بتتبلّغ من المخالفة التانية.
   */
  function attLateNotify() {
    if (!emp || now.date < ATT_RULES_FROM || !store.notify) return;
    // يوم الشيفت: حضور المسائي بعد نص الليل (قبل 12 الضهر) تأخير لليلة اللي فاتت
    var sd = now.mins < 720 && attShiftOn(emp, attDateAdd(now.date, -1)) === 'night' ? attDateAdd(now.date, -1) : now.date;
    var m1 = sd.slice(0, 8) + '01', rep = attRangeReport(store.recs(m1, now.date), [emp], settings, attRangeDays(m1, sd, now.date), now.date, leaves());
    var me = rep.employees[0], d = me && me.days.filter(function (x) { return x.date === sd; })[0];
    if (!d || !d.present) return;
    var nm = emp.name || email, when = ' (' + sd.split('-').reverse().join('/') + ')';
    if (d.grace === ATT_GRACE_MAX && !d.viol) return store.notify([email], 'تنبيه: خلصت مرات فترة السماح الشهر ده', 'استخدمت فترة السماح (لحد 15 دقيقة تأخير) ' + ATT_GRACE_MAX + ' مرات الشهر ده' + when + '.\nحسب إعلان إداري رقم (1)، أي تأخير تاني الشهر ده — حتى لو أقل من 15 دقيقة — هيتحسب مخالفة.', 'push');
    if (!d.viol) return;
    var ap = attApprovers([], [], false), hr = attHrList(ap), head = 'تأخير ' + d.lateRaw + ' دقيقة' + when + (d.lateRaw > (+attStOn(settings, sd).grace || 15) ? ' (أكتر من فترة السماح).\n' : ' بعد ما خلصت مرات فترة السماح الشهر ده.\n');
    if (d.step === 1) store.notify([email], 'مخالفة تأخير: تنبيه شفهي', head + 'دي أول مخالفة تأخير الشهر ده، والجزاء حسب إعلان إداري رقم (1): تنبيه شفهي من مديرك المباشر.\nالمخالفة الجاية: تنبيه رسمي من الإدارة.', 'push');
    else if (d.step === 2) { store.notify([email], 'تنبيه رسمي من الإدارة: تكرار التأخير', 'السيد/ ' + nm + '\n\n' + head + 'دي المخالفة التانية الشهر ده، وده تنبيه رسمي من إدارة الشركة حسب إعلان إداري رقم (1) — نظام العمل والانضباط.\nالمخالفة الجاية: إنذار كتابي، وبعدها خصم يوم من الراتب.\n\nإدارة شركة المرمم المصري', 'both'); attNotify(hr, 'للعلم: تنبيه رسمي بالتأخير — ' + nm, head + 'اتبعتله تنبيه رسمي بالإيميل (المخالفة التانية).'); }
    else if (d.step === 3) { store.notify([email], 'إنذار كتابي: تكرار التأخير', 'السيد/ ' + nm + '\n\n' + head + 'دي المخالفة التالتة الشهر ده، وده إنذار كتابي حسب إعلان إداري رقم (1) — نظام العمل والانضباط.\nأي تأخير تاني الشهر ده هيتخصم عنه يوم من الراتب.\n\nإدارة شركة المرمم المصري', 'both'); attNotify(hr, 'للعلم: إنذار كتابي بالتأخير — ' + nm, head + 'اتبعتله إنذار كتابي بالإيميل (المخالفة التالتة).'); }
    else { store.notify([email], 'خصم يوم من الراتب: تكرار التأخير', head + 'دي المخالفة رقم ' + d.viol + ' الشهر ده، والجزاء حسب إعلان إداري رقم (1): خصم يوم من الراتب. اليوم ده هيظهر في الشيت الشهري.', 'push'); attNotify(hr, 'خصم يوم تأخير — ' + nm, head + 'المخالفة رقم ' + d.viol + ' الشهر ده: خصم يوم من الراتب (بيظهر في الشيت الشهري).'); }
  }
  /** مين يقدر يرد على الطلب ده دلوقتي. */
  function canAct(l) {
    if (l.status !== 'pending') return false;
    if (l.email === email && !isSuper) return false;
    if (l.stage === 'dept') {
      return isSuper || has(l.depts, deptAdmin);
    }
    if (l.stage === 'eng') return isSuper || ownDepts.indexOf('engineering') >= 0;
    if (l.stage === 'pm') return isSuper || has(l.projects, pmProjects);
    if (l.stage === 'lead') return isSuper || l.lead === email;
    if (l.stage === 'sector') return isSuper || ownDepts.indexOf('projects') >= 0;
    if (l.stage === 'dept' && l.chain) return isSuper || has(l.depts, deptAdmin.concat(extra.deptAdmin || []));
    if (l.stage === 'board') return isSuper; // مالوش مدير: مجلس الإدارة
    return hp('leave') > 1; // طلبات قديمة كانت مستنية الموارد البشرية قبل التعديل
  }
  function salaryText(l) { return l.salaryDays ? '\nالرصيد مش كفاية: ' + (l.days - l.salaryDays) + ' يوم من الرصيد و' + l.salaryDays + ' يوم بخصم من الراتب.' : ''; }
  /** آخر موافقة: الإجازة اتعتمدت. الموظف يتبلّغ، والموارد البشرية للعلم. */
  function finalApprove(L, stamp, ap) {
    L.status = 'approved'; L.by = email; L.decided = stamp;
    store.saveLeave(L);
    attNotify([L.email], 'اتوافق على إجازتك', LEAVE_TYPES[L.type] + ' ' + attLeaveDur(L) + ' (من ' + L.from + ' لـ ' + L.to + '): موافقة نهائية ✔' + salaryText(L) + (L.reply ? '\nالرد: ' + L.reply : ''));
    attNotify(attHrList(ap || attApprovers([], [], false)), 'للعلم: إجازة اتعتمدت — ' + L.name, leaveText(L) + salaryText(L) + '\nاتعتمدت نهائيًا. الرسالة دي للعلم بس.');
    return attPublicLeave(L);
  }
  function mineToApprove(l) { return has(l.depts, deptAdmin) || has(l.projects, pmProjects) || l.lead === email || ownDepts.indexOf('projects') >= 0 && /(^|,)sector(,|$)/.test(l.chain || '') || canAct(l); } // يخص أقسامي أو مشروعاتي أو فريقي
  /** المسار حسب التدرج الوظيفي: كل مرحلة ومين يوافق فيها (صاحب الطلب ما بيوافقش على نفسه). */
  var STAGE_NAME = { lead: 'المدير المباشر', dept: 'مدير القسم', eng: 'رئيس الإدارة الهندسية', pm: 'مدير المشروع', sector: 'رئيس قطاع المشروعات', board: 'مجلس الإدارة' };
  function stageAp(L, k, ap) {
    var notOwner = function (a) { return a.email !== L.email; }, ds = String(L.depts || '').split(',').filter(Boolean);
    if (k === 'lead') return emps.filter(function (e) { return e.email === L.lead && e.active !== false && e.email !== L.email; }).map(function (e) { return { email: e.email, name: e.name }; });
    if (k === 'dept') return ap.dept.filter(function (a) { return notOwner(a) && ds.indexOf(a.dept) >= 0; });
    if (k === 'eng') return ap.dept.filter(function (a) { return notOwner(a) && a.dept === 'engineering'; });
    if (k === 'pm') return ap.pm.filter(notOwner);
    if (k === 'sector') return ap.dept.filter(function (a) { return notOwner(a) && a.dept === 'projects'; });
    return ap.super.filter(notOwner);
  }
  function chainAp(L, strict) { return attApprovers(String(L.depts || '').split(',').filter(Boolean).concat('engineering', 'projects'), String(L.projects || '').split(',').filter(Boolean), strict); }
  /** أنا أقدر أوافق في المرحلة دي؟ (علشان ما نسألش نفس الشخص مرتين) */
  function iAmStage(L, k) {
    if (k === 'lead') return L.lead === email;
    if (k === 'dept') return has(L.depts, deptAdmin.concat(extra.deptAdmin || []));
    if (k === 'eng') return ownDepts.indexOf('engineering') >= 0;
    if (k === 'pm') return has(L.projects, pmProjects);
    if (k === 'sector') return ownDepts.indexOf('projects') >= 0;
    return false;
  }
  function logStage(L, k, stamp) {
    L.log = (L.log ? L.log + ';' : '') + k + '|' + email + '|' + stamp;
    if (k === 'dept') { L.deptBy = email; L.deptAt = stamp; } else if (k === 'eng') { L.engBy = email; L.engAt = stamp; } else if (k === 'pm') { L.pmBy = email; L.pmAt = stamp; }
  }

  /** تسجيلات الشيفت الحالي: النهارده، أو للمسائي من 12 الضهر لحد 12 الضهر اللي بعده. newDay: حضور يوم جديد (من غير إمبارح المفتوح). get(date) = بصماتي في يوم. */
  function shiftToday(newDay, get) {
    var sd = now.mins < 720 && attShiftOn(emp, attDateAdd(now.date, -1)) === 'night' ? attDateAdd(now.date, -1) : attShiftOn(emp, now.date) === 'night' ? now.date : '';
    get = get || function (d) { return store.today(email, d); };
    if (!sd) {
      var y = attDateAdd(now.date, -1), t = get(now.date), on = function (l, d) { return l.filter(function (r) { return r.date === d; }); };
      var day = on(attMoveRecs(t, [emp]), now.date);
      if (newDay || day.length || now.mins >= ATT_OUT_LATE || !emp || attShiftOn(emp, y)) return day;
      // بعد نص الليل وقبل ATT_OUT_LATE: يوم إمبارح لو لسه مفتوح، أو لسه مقفول دلوقتي
      var yd = on(attMoveRecs(get(y).concat(t), [emp]), y), l = yd[yd.length - 1];
      return l && (l.type === 'in' || l.mins >= 1440) ? yd : day;
    }
    return get(sd).concat(get(attDateAdd(sd, 1))).map(attNightRec).filter(function (r) { return r.date === sd; });
  }
  var allLeaves = null;
  function leaves() { if (!allLeaves) allLeaves = store.leaves(); return allLeaves; }
  function myLeaves() {
    var y = now.date.slice(0, 4);
    return leaves().filter(function (l) { return l.email === email && (String(l.from).slice(0, 4) >= String(+y - 1)); })
      .sort(function (a, b) { return a.from < b.from ? 1 : -1; }).map(attPublicLeave);
  }

  if (action === 'me') {
    var sites = store.sites();
    var month = now.date.slice(0, 7);
    // lite: شاشة الحضور الخفيفة. النهارده وإمبارح بس (شيفت الليل واليوم المفتوح)، من غير الشهر والإجازات والرصيد
    var lite = !!(p.lite && emp);
    var my0 = attDateAdd(month + '-01', -1), wf = emp && !lite ? workedFrom(leaves().filter(function (l) { return l.email === email; })) : '';
    var mine = emp ? store.recs(lite ? attDateAdd(now.date, -1) : wf && wf < my0 ? wf : my0, now.date).filter(function (r) { return r.email === email; }) : [];
    if (!lite) workedM[email] = attWorkedMap(mine, [emp], settings, leaves());
    var mt = emp ? shiftToday(false, function (d) { return mine.filter(function (r) { return r.date === d; }); }) : [], ml = mt[mt.length - 1];
    var pendingCount = isApprover ? leaves().filter(canAct).length : 0;
    return {
      email: email, name: emp ? emp.name : '', role: isAdmin ? 'admin' : emp && emp.active !== false ? 'employee' : 'none',
      isOwner: isOwner, employee: !!(emp && emp.active !== false), exempt: !!extra.exempt, settings: attStFor(settings, email, true), now: now,
      sites: emp ? attOpenSites(sites).map(function (s) { return { id: s.id, name: s.name, lat: +s.lat, lng: +s.lng, radius: +s.radius }; }) : [],
      today: mt.map(attPublicRec), shift: attShiftOn(emp, now.date), last: emp && emp.last || '',
      lateOpen: !!(ml && ml.type === 'in' && ml.date < now.date && !attShiftOn(emp, ml.date)), // يوم إمبارح لسه مفتوح بعد نص الليل
      month: emp && !lite ? attMonthReport(mine, withHire([emp]), settings, month, now.date, leaves()).employees[0] : null,
      leaves: emp && !lite ? myLeaves() : [], balance: emp && !lite ? balanceOf(emp, now.date.slice(0, 4), email) : null, lite: lite,
      pendingLeaves: pendingCount, leaveApprover: isApprover, devState: devOn ? devState(true) : 'ok', noFace: !!(emp && emp.noFace), isSuper: isSuper, pcBoss: isPcBoss,
      devPending: (hp('dev') || isPcBoss) && store.devices ? (store.devices() || []).filter(function (x) { return hp('dev') && x.pend || isPcBoss && x.pcPend; }).length : 0,
      hr: extra.hr || undefined, // أجزاء الموارد البشرية للشاشة
      voidRole: attVoidRole(extra) || undefined // يقدر يلغي حضور يوم؟ (للشاشة بس، والمراجعة في voidDay)
    };
  }
  // مدير قسم أو مدير مشروع (مش موارد بشرية): يشوف ويرد على طلبات موظفينه بس
  if (!hp('leave') && isApprover && (action === 'leaves' || action === 'leaveDecide')) {
    if (action === 'leaves') {
      var yr0 = /^\d{4}$/.test(String(p.year || '')) ? String(p.year) : now.date.slice(0, 4);
      var mineL0 = leaves().filter(function (l) { return mineToApprove(l) && (l.status === 'pending' || attLeaveInYear(l, yr0)); });
      var who = {}; mineL0.forEach(function (l) { who[l.email] = 1; });
      return {
        year: yr0, now: now, deptOnly: true,
        leaves: mineL0.map(function (l) { l.canAct = canAct(l); return attPublicLeave(l); })
          .sort(function (a, b) { return (a.canAct ? 0 : 1) - (b.canAct ? 0 : 1) || (a.requested < b.requested ? 1 : -1); }),
        balances: emps.filter(function (e) { return who[e.email]; }).map(function (e) { var b = balanceOf(e, yr0); b.email = e.email; b.name = e.name; return b; })
      };
    }
  }
  if (action === 'leaveDecide' && isApprover) {
    var L = leaves().filter(function (l) { return l.id === p.id; })[0];
    if (!L) throw new Error('الطلب مش موجود');
    if (p.decision !== 'approved' && p.decision !== 'rejected') throw new Error('قرار غير معروف');
    var undo = L.status === 'approved' && p.decision === 'rejected';
    if (undo) noSelf(L.email, 'تلغي إجازة معتمدة');
    if (undo ? hp('leave') < 2 : !canAct(L)) throw new Error(L.status !== 'pending' ? 'الطلب ده اتّرد عليه خلاص.' : 'الطلب ده مش مستني ردّك.');
    var stamp = now.date + ' ' + now.time;
    if (p.decision === 'approved') {
      L.reply = String(p.reply || '').slice(0, 300);
      if (L.chain) { // المسار حسب التدرج الوظيفي
        var ch = L.chain.split(','), i = ch.indexOf(L.stage), cap = chainAp(L, true);
        if (isSuper && !iAmStage(L, L.stage) && L.stage !== 'board') { logStage(L, L.stage, stamp); return finalApprove(L, stamp, cap); } // عضو مجلس الإدارة قراره نهائي
        logStage(L, L.stage, stamp);
        var nxt = '';
        for (var j = i + 1; j < ch.length; j++) {
          if (!stageAp(L, ch[j], cap).length) continue; // مرحلة مالهاش حد: بتتعدّى
          if (iAmStage(L, ch[j])) { logStage(L, ch[j], stamp); continue; } // نفس الشخص: ما نسألوش تاني
          nxt = ch[j]; break;
        }
        if (!nxt) return finalApprove(L, stamp, cap);
        L.stage = nxt; store.saveLeave(L);
        attNotify(stageAp(L, nxt, cap), 'طلب إجازة مستني موافقتك: ' + L.name, leaveText(L) + salaryText(L) + '\n' + STAGE_NAME[ch[i]] + ' وافق، والطلب مستني موافقتك ك' + STAGE_NAME[nxt] + (ch.indexOf(nxt) === ch.length - 1 ? '، وموافقتك هي النهائية.' : '.'));
        return attPublicLeave(L);
      }
      if (L.stage !== 'dept' && L.stage !== 'eng' && L.stage !== 'pm') return finalApprove(L, stamp); // مجلس الإدارة، أو طلب قديم عند الموارد البشرية
      var nx = attApprovers(L.then === 'eng' && L.stage === 'dept' ? ['engineering'] : [], String(L.projects || '').split(',').filter(Boolean), true);
      var engs = nx.dept.filter(function (x) { return x.dept === 'engineering' && x.email !== L.email; });
      var pms = nx.pm.filter(function (x) { return x.email !== L.email; });
      var isEngHead = ownDepts.indexOf('engineering') >= 0;
      if (L.stage === 'dept') {
        L.deptBy = email; L.deptAt = stamp;
        // مدير القسم في الإدارة الهندسية وافق: لسه رئيس الإدارة الهندسية (إلا لو هو اللي وافق)
        L.stage = L.then === 'eng' && !isEngHead && engs.length ? 'eng' : 'pm';
        if (L.then === 'eng' && isEngHead) { L.engBy = email; L.engAt = stamp; }
      } else if (L.stage === 'eng') { L.engBy = email; L.engAt = stamp; L.stage = 'pm'; }
      else { L.pmBy = email; L.pmAt = stamp; L.stage = ''; }
      if (L.stage === 'pm') {
        // لو اللي وافق هو نفسه مدير المشروع، ما نسألوش مرتين
        if (has(L.projects, pmProjects)) { L.pmBy = email; L.pmAt = stamp; L.stage = ''; }
        else if (!pms.length) L.stage = '';
      }
      if (!L.stage) return finalApprove(L, stamp, nx);
      store.saveLeave(L);
      if (L.stage === 'eng') attNotify(engs, 'طلب إجازة مستني رئيس الإدارة الهندسية: ' + L.name, leaveText(L) + salaryText(L) + '\nمدير القسم وافق، والطلب مستني موافقتك.');
      else attNotify(pms, 'طلب إجازة مستني مدير المشروع: ' + L.name, leaveText(L) + salaryText(L) + '\nمدير القسم وافق، والطلب مستني موافقتك كمدير المشروع، وموافقتك هي النهائية.');
      return attPublicLeave(L);
    }
    L.status = p.decision; L.reply = String(p.reply || '').slice(0, 300); L.by = email; L.decided = stamp;
    store.saveLeave(L);
    attNotify([L.email], (p.decision === 'approved' ? 'اتوافق على إجازتك' : (undo ? 'اتلغت الموافقة على إجازتك' : 'اترفض طلب إجازتك')),
      LEAVE_TYPES[L.type] + ' ' + attLeaveDur(L) + ' (من ' + L.from + ' لـ ' + L.to + '): ' + (p.decision === 'approved' ? 'موافقة نهائية ✔' : 'مرفوضة') + (L.reply ? '\nالرد: ' + L.reply : ''));
    return attPublicLeave(L);
  }

  if (action === 'leaveRequest') {
    var rf = p.leave && p.leave.type === 'sick' ? attReportFile(p.report) : null;
    var checkL = function () { return attCheckLeave({ emp: emp, leave: p.leave, settings: settings, leaves: leaves(), now: now, hasReport: !!rf, worked: worked(email)[email] }); };
    var nl = checkL();
    // المسار حسب التدرج الوظيفي. أي مرحلة مالهاش حد (أو صاحب الطلب هو نفسه) بتتعدّى
    //   الإدارة الهندسية: مدير القسم ← رئيس الإدارة الهندسية (قائد الفريق مش في المسار)
    //   قطاع المشروعات: مدير المشروع ← رئيس القطاع
    //   باقي الإدارات: مدير الإدارة ← عضو مجلس الإدارة. ومالوش حد = مجلس الإدارة
    var dps = extra.depts || [], adm = extra.deptAdmin || [];
    var isEngP = dps.some(function (d) { return d === 'engineering' || ENG_DEPTS.indexOf(d) >= 0; });
    var isSecP = !isEngP && dps.some(function (d) { return d === 'projects' || SECTOR_DEPTS.indexOf(d) >= 0; });
    nl.projects = (extra.projects || []).filter(function (x) { return x.role !== 'manager'; }).map(function (x) { return x.id; }).join(',');
    nl.lead = emp && emp.lead && emp.lead !== email ? emp.lead : '';
    var chain;
    if (isEngP) { chain = adm.indexOf('engineering') >= 0 ? ['board'] : ['dept', 'eng']; nl.depts = dps.filter(function (d) { return ENG_DEPTS.indexOf(d) >= 0 && adm.indexOf(d) < 0; }).join(','); nl.projects = ''; }
    else if (isSecP) { chain = adm.indexOf('projects') >= 0 ? ['board'] : ['pm', 'sector']; nl.depts = ''; }
    else { chain = ['dept', 'board']; nl.depts = dps.filter(function (d) { return adm.indexOf(d) < 0; }).join(','); nl.projects = ''; }
    var ap = chainAp(nl, true);
    chain = chain.filter(function (k) { return stageAp(nl, k, ap).length; });
    if (!chain.length) chain = ['board'];
    nl.chain = chain.join(','); nl.stage = chain[0];    // رفع التقرير بطيء فبيتم برّه القفل. جواه بنقرا الطلبات ونراجع تاني، ولو الطلب ما كملش الملف يتشال
    if (rf) nl.report = store.saveReport(rf.b64, rf.mime, nl.from + '_' + (emp.name || email).replace(/[\\\/:*?"<>|]/g, '') + '_تقرير طبي' + rf.ext);
    try { attLocked(store, function () { allLeaves = null; checkL(); store.saveLeave(nl); }); }
    catch (e) { if (nl.report && store.dropSelfie) try { store.dropSelfie(nl.report); } catch (x) { } throw e; }
    attNotify(stageAp(nl, nl.stage, ap).length ? stageAp(nl, nl.stage, ap) : ap.super, 'طلب إجازة جديد من ' + nl.name,
      leaveText(nl) + salaryText(nl) + (nl.note ? '\nالسبب: ' + nl.note : '') + '\n\nالطلب مستني موافقتك ك' + STAGE_NAME[nl.stage] +
      (chain.length > 1 ? '، وبعدها: ' + chain.slice(1).map(function (k) { return STAGE_NAME[k]; }).join(' ← ') + '.' : '، وموافقتك هي النهائية.') +
      '\nالموارد البشرية بتتبلّغ بعد الموافقة النهائية.');
    if (nl.salaryDays) attNotify([nl.email].concat(attHrList(ap)), 'إجازة بخصم من الراتب: ' + nl.name,
      leaveText(nl) + salaryText(nl) + '\nالطلب اتبعت عادي للموافقة، والأيام الزيادة عن الرصيد بس هي اللي هتتخصم من الراتب لو اتوافق عليه.');
    return attPublicLeave(nl);
  }
  // التقرير الطبي: لصاحبه وللموارد البشرية بس
  if (action === 'leaveReport') {
    var rl = leaves().filter(function (l) { return l.id === p.id; })[0];
    if (!rl || rl.email !== email && !isAdmin) throw new Error('التقرير الطبي بيفتحه صاحبه والموارد البشرية بس.');
    if (!rl.report) throw new Error('الطلب ده مفيهوش تقرير طبي.');
    return store.report(rl.report);
  }
  if (action === 'leaveCancel') {
    var mineL = leaves().filter(function (l) { return l.id === p.id && l.email === email; })[0];
    if (!mineL) throw new Error('الطلب مش موجود');
    if (mineL.status !== 'pending') throw new Error('الطلب ده اتّرد عليه خلاص — كلّم الإدارة لو محتاج تلغيه.');
    mineL.status = 'cancelled'; mineL.decided = now.date + ' ' + now.time;
    store.saveLeave(mineL);
    return attPublicLeave(mineL);
  }

  if (action === 'punch') {
    var pSites = store.sites(), check = function () { return attCheckPunch({ emp: emp, sites: pSites, settings: settings, today: shiftToday(p.type === 'in'), type: p.type, pos: p.pos, now: now }); };
    var chk = check();
    if (!p.selfie) throw new Error('لازم صورة سيلفي مع التسجيل.');
    var fc = attFaceMatch(store, emp, p.selfie); // قبل رفع الصورة: لو اترفضت ما يتحفظش حاجة
    var okIn = false, selfieId = store.saveSelfie(p.selfie, now.date + '_' + now.time.replace(':', '') + '_' + (emp.name || email).replace(/[\\\/:*?"<>|]/g, '') + '_' + (p.type === 'in' ? 'حضور' : 'انصراف') + '.jpg');
    // الصورة اترفعت خلاص. القفل للكتابة بس، وبنراجع تاني جواه علشان دوستين ورا بعض ما يتسجّلوش مرتين
    try { return attLocked(store, function () {
    chk = check();
    var rec = {
      date: now.date, time: now.time, mins: now.mins, iso: now.iso, email: email, name: emp.name, type: p.type,
      siteId: chk.site.id, siteName: chk.site.name, lat: +(+p.pos.lat).toFixed(6), lng: +(+p.pos.lng).toFixed(6),
      acc: Math.round(+p.pos.acc || 0), dist: chk.dist, late: chk.late, selfieId: selfieId, device: String(p.device || '').slice(0, 120),
      face: fc.face, faceSim: fc.sim
    };
    store.append(rec); okIn = true;
    return attPublicRec(rec);
    }); } catch (e) { if (store.dropSelfie) try { store.dropSelfie(selfieId); } catch (x) { } throw e; }
    finally {
      if (okIn && p.type === 'in' && chk.lateRaw > 0) try { attLateNotify(); } catch (x) { }
    }
  }

  // مين حضر في موقع المشروع في يوم: لمدير المشروع ده، ورئيس قطاع المشروعات (كل المشروعات، عرض بس)، والمالك وعضو المجلس (extra.techAll من phase29b)
  if (action === 'projectDay') {
    var pj = String(p.project || ''), pd = p.date || now.date;
    if (!pj || !extra.techAll && ownDepts.indexOf('projects') < 0 && pmProjects.indexOf(pj) < 0) throw new Error('حضور الموقع لمدير المشروع بس.');
    if (!attValidDate(pd) || pd > now.date) throw new Error('اختار تاريخ النهارده أو قبله');
    var pSt = store.sites().filter(function (s) { return s.project === pj; }), ids = pSt.map(function (s) { return String(s.id); }), who = {}, seen = {};
    var empOf = function (em) { return emps.filter(function (e) { return e.email === em; })[0] || null; };
    // اليوم اللي بعده علشان انصراف الشيفت المسائي (بصمة الصبح تبع ليلة pd)
    if (ids.length) attMoveRecs(store.recs(pd, attDateAdd(pd, 1)), emps).forEach(function (r) { if (r.date !== pd) return; (who[r.email] = who[r.email] || []).push(r); if (ids.indexOf(String(r.siteId)) >= 0) seen[r.email] = 1; });
    return { date: pd, sites: pSt.map(function (s) { return s.name; }), people: Object.keys(seen).map(function (em) {
      var me = empOf(em), s = attDayFixed(who[em], settings, settings, em, pd, attDayDone(me, pd, now.date), attEmpOn(me, pd));
      return { email: em, name: me ? me.name : who[em][0].name, in: s.firstIn, out: s.lastOut, open: s.open, late: s.late };
    }) };
  }

  // إلغاء حضور يوم (voidDay)، وحالة يوم واحد لموظف واحد (voidLook). قبل needAdmin لأن المجلس والرئيسين مش إدارة حضور، ومفيش طلب تاني بيتفتح لهم.
  // البصمات بتفضل محفوظة، واليوم الملغي بيتحسب غياب بخصم يوم. undo يرجّعه.
  if (action === 'voidDay' || action === 'voidLook') {
    var vRole = attVoidRole(extra);
    if (!vRole) throw new Error('إلغاء الحضور للمالك ومجلس الإدارة ومدير الموارد البشرية ورئيس الإدارة الهندسية ورئيس قطاع المشروعات بس.');
    var vAp = attApprovers([], [], !isSuper), vOwners = vAp.super.map(function (x) { return String(x.email).toLowerCase(); }), vStaff = vRole.all ? [] : staffList();
    if (!isSuper && !vOwners.length || !vStaff) throw new Error('ما قدرتش أراجع بيانات الموظفين دلوقتي، فمفيش حاجة اتغيّرت. جرّب تاني بعد شوية.');
    if (store.owner) vOwners.push(String(store.owner).toLowerCase());
    /** ليه الموظف ده مش من حقه؟ '' = من حقه. */
    var vNo = function (em) {
      if (em === email) return 'ما ينفعش تلغي حضورك إنت أو ترجّعه. خلّي حد تاني يعملها.';
      if (!isSuper && vOwners.indexOf(em) >= 0) return 'حضور المالك محدش تاني يلغيه أو يرجّعه.';
      if (vRole.all) return '';
      var u = vStaff.filter(function (x) { return String(x.email).toLowerCase() === em; })[0], ds = u && Array.isArray(u.departments) ? u.departments.map(function (d) { return d && d.id || d; }) : [];
      return ds.some(function (d) { return vRole.depts.indexOf(d) >= 0; }) ? '' : 'الموظف ده مش من إدارتك.';
    };
    var vEm = String(p.email || '').trim().toLowerCase(), vDt = String(p.date || ''), vEmp = emps.filter(function (x) { return x.email === vEm; })[0];
    // من غير موظف: أسماء اللي من حقه بس، علشان يختار منهم
    if (action === 'voidLook' && !vEm) return { role: vRole.name, people: listOf(emps).filter(function (x) { return x.active !== false && !vNo(x.email); }).map(function (x) { return { email: x.email, name: x.name }; }) };
    if (vNo(vEm)) throw new Error(vNo(vEm));
    if (!vEmp) throw new Error('الموظف ده مش في نظام الحضور');
    if (!attValidDate(vDt) || vDt > now.date) throw new Error('اختار يوم النهارده أو قبله');
    /** حالة اليوم من الشيت: void ملغي، in حضر ولسه ما انصرفش، out انصرف، none مفيش بصمة، gone بعد آخر يوم عمل (مش محسوب عليه أصلًا). */
    var vDay = function () {
      var w = (store.voids ? store.voids() : []).filter(function (x) { return x.email === vEm && x.date === vDt; })[0] || null;
      var l = attFixRecs(attMoveRecs(store.recs(vDt, attDateAdd(vDt, 1)).filter(function (r) { return r.email === vEm; }), [vEmp]).filter(function (r) { return r.date === vDt; }), attFixOf(settings, vEm, vDt)).slice(-1)[0];
      return { was: w, state: w && w.active !== false ? 'void' : vEmp.last && vDt > vEmp.last ? 'gone' : l ? l.type : 'none' };
    };
    var vName = function (em) { var e = emps.filter(function (x) { return x.email === em; })[0]; return e && e.name || em; };
    var vTells = [], vSend = function () { vTells.splice(0).forEach(function (r) { // r = سطر السجل: مين عملها وليه
      attNotify([r.email].concat(vAp.hr.map(function (x) { return x.email; })).filter(function (x) { return String(x).toLowerCase() !== r.by; }), 'حضور يوم ' + r.date + (r.undo ? ' رجع' : ' اتلغى'),
        r.byName + ' (' + r.role + ') ' + (r.undo ? 'رجّع' : 'لغى') + ' حضور ' + r.name + ' يوم ' + r.date + (r.undo ? '.' : '، واليوم هيتحسب غياب بخصم يوم من الراتب.') + '\nالسبب: ' + r.reason, 'push');
    }); };
    var vLast = function () { return store.voidLogLast ? store.voidLogLast(vEm, vDt) : null; };
    /** عملية اتنفّذت والسيرفر اتقطع قبل ما يكتب «تم»: آخر سطر لليوم «اتطلب»، وحالة اليوم زي ما اتطلب ومن نفس الشخص. */
    var vPend = function () {
      var r = vLast(); if (!r || r.result !== 'ask') return null;
      var w = store.voids().filter(function (x) { return x.email === vEm && x.date === vDt; })[0];
      return w && (w.active !== false) === !r.undo && String(w.by).toLowerCase() === r.by ? r : null;
    };
    /** يكتب «تم». اللي بيكتبها هو بس اللي بيبعت الإشعار، وجوه القفل، فالإشعار ما بيتكررش. false = ما اتكتبتش ومفيش إشعار. */
    var vClose = function (r) {
      try { store.saveVoidLog(Object.assign({}, r, { at: now.date + ' ' + now.time, result: 'done' })); }
      catch (e) { var l = null; try { l = vLast(); } catch (x) { } if (!l || l.id !== r.id || l.result !== 'done') return false; } // الحفظ رد بخطأ بعد ما السطر نزل فعلًا
      vTells.push(r); return true;
    };
    if (action === 'voidLook') {
      try { if (vPend()) attLocked(store, function () { var r = vPend(); if (r) vClose(r); }); } catch (e) { } // السجل واقع: نعرض الحالة عادي، والتكملة المرة الجاية
      vSend();
      var vl = vDay(), vo = { email: vEm, name: vEmp.name, date: vDt, state: vl.state };
      if (vl.state === 'void') { vo.by = vName(vl.was.by); vo.at = vl.was.at; vo.reason = vl.was.reason; }
      return vo;
    }
    var vWhy = String(p.reason || '').trim().slice(0, 200), vUndo = !!p.undo, vWho = extra.name || vName(email);
    if (!vWhy) throw new Error(vUndo ? 'اكتب سبب ترجيع الحضور. لو مش لاقي مكان تكتبه، اقفل التطبيق وافتحه تاني علشان يتحدّث.' : 'اكتب سبب الإلغاء');
    if (!store.saveVoidLog) throw new Error('سجل إلغاء الحضور مش متاح، فمفيش حاجة اتغيّرت.');
    var vRes = null, vLogErr = function (e) { return e && e.voidHead ? e : new Error('سجل إلغاء الحضور مش بيرد، فالحضور زي ما هو. جرّب تاني بعد شوية.'); };
    try { attLocked(store, function () { // نقرا تاني جوه القفل: دوستين ورا بعض أو اتنين مع بعض، الأول بس اللي بيتنفّذ
      var old = null; try { old = vPend(); } catch (e) { throw vLogErr(e); }
      if (old && !vClose(old)) throw vLogErr(); // نكمّل اللي قبلها الأول
      var d = vDay();
      if (vUndo && d.state !== 'void') throw new Error('الحضور ده مش ملغي');
      if (!vUndo && d.state === 'void') throw new Error('حضور اليوم ده ملغي قبل كده. لغاه: ' + vName(d.was.by) + '.');
      if (!vUndo && d.state === 'gone') throw new Error('اليوم ده بعد آخر يوم عمل للموظف، فمفيش حاجة تتلغي.');
      if (!vUndo && d.state === 'none') throw new Error('الموظف ده مالوش حضور متسجّل في اليوم ده، فمفيش حاجة تتلغي.');
      // السجل الأول: «اتطلب»، وبعد التنفيذ صف تاني بنفس الكود: «تم» أو «ما تمش». «اتطلب» لوحده معناه إننا ما اتأكدناش إنه اتنفّذ
      var at = now.date + ' ' + now.time, row = { id: String(now.iso || at).replace(/\D/g, '') + '-' + Math.random().toString(36).slice(2, 6), at: at, by: email, byName: vWho, role: vRole.name, email: vEm, name: vEmp.name, date: vDt, undo: vUndo, reason: vWhy };
      var log = function (r) { store.saveVoidLog(Object.assign({ result: r }, row)); };
      try { log('ask'); } catch (e) { throw vLogErr(e); }
      try { store.saveVoid({ email: vEm, name: vEmp.name, date: vDt, reason: vUndo ? d.was.reason || '' : vWhy, by: email, at: at, active: !vUndo }); }
      catch (e) { // الكتابة وقعت: نقرا الشيت ونشوف اتكتبت ولا لأ
        var ok = null; try { ok = (vDay().state === 'void') === !vUndo; } catch (x) { }
        if (ok === null) throw new Error('الشيت مش بيرد، وما قدرتش أتأكد إن حضور اليوم اتغيّر. افتح اليوم ده تاني بعد شوية وشوف حالته.');
        if (!ok) { try { log('fail'); } catch (x) { } throw new Error('الشيت مش بيرد، فالحضور زي ما هو. جرّب تاني بعد شوية.'); }
      }
      vRes = vClose(row) ? { ok: true } : { ok: true, warn: 'الحضور اتغيّر، بس السجل والإشعار لسه ما اكتملوش. لو الموظف ما وصلوش إشعار، بلّغ المالك.' };
    }); } catch (e) { if (!vRes) { vSend(); throw e; } } // vRes = كل حاجة اتكتبت واتحفظت خلاص، فعطل بعدها ما يرجّعش خطأ
    vSend();
    return vRes;
  }

  needAdmin();
  // الصورة المرجعية للموظف: الإدارة بس اللي تسجّلها أو تغيّرها. السيلفي بيتقارن بيها مع كل بصمة
  if (action === 'faceRef') {
    var fe = emps.filter(function (x) { return x.email === String(p.email || '').trim().toLowerCase(); })[0];
    if (!fe) throw new Error('الموظف ده مش في نظام الحضور');
    noSelf(fe.email, 'تسجّل الصورة المرجعية');
    if (!p.photo) throw new Error('اختار صورة للموظف');
    if (p.consent !== true) throw new Error(FACE_CONSENT_MSG); // قبل ما الصورة تروح لأمازون أو تتحفظ. التطبيق القديم ما بيبعتش الموافقة فبيترفض
    var consent = { by: email, at: now.date + ' ' + now.time };
    if (!store.compareFace || !store.saveFaceRef) throw new Error('مقارنة الوش مش متاحة على السيرفر ده');
    var self;
    try { self = store.compareFace(p.photo, p.photo); } // الصورة مع نفسها: بتتأكد إن فيها وش واضح
    catch (e) {
      if (!e.service || !store.saveFacePend) throw e;
      // الخدمة نفسها واقعة أو رافضة: الصورة بتتحفظ «قيد التحقق» لوحدها. المعتمدة (لو فيه) بتفضل زي ما هي، والبصمة ما بتشوفش غير المعتمدة
      var pid = store.saveFacePend(fe, p.photo, consent);
      return { email: fe.email, faceRef: fe.faceRef || '', facePend: pid, pending: true };
    }
    if (!faceSelfOk(self)) throw new Error('الصورة مفيهاش وش واضح. صوّر الموظف من قدام في إضاءة كويسة.');
    return { email: fe.email, faceRef: store.saveFaceRef(fe, p.photo, consent), facePend: '' };
  }
  // الصور اللي «قيد التحقق»: مفيش واحدة بتتعتمد غير لما الخدمة ترد وتقول فيها وش
  if (action === 'faceRecheck') {
    if (!store.facePendCheck) throw new Error('مقارنة الوش مش متاحة على السيرفر ده');
    var fr = attFaceRecheck(store, emps);
    fr.employees = listOf(store.employees());
    return fr;
  }
  if (action === 'admin' && extra.admin && store.staff) { // من حسابات الشركة. لو وقعت، الشاشة تفتح عادي باللي في الشيت
    try { if (staffList() && attSyncStaff(store, staffList(), now)) emps = store.employees(); } catch (e) { }
  }
  if (action === 'siteProjects') return store.projects ? store.projects() : [];
  if (action === 'admin') return { sites: store.sites(), employees: listOf(emps).map(function (e) { return isAdmin || hp('leave') || hp('set') ? e : Object.assign({}, e, { annual: '' }); }), lasts: lastsOf(emps), settings: attStNoVoids(settings), sheetUrl: isOwner ? store.sheetUrl() : '', now: now, devices: store.devices && (hp('dev') || isPcBoss) ? attDevList(store.devices()) : [],
    guards: staffList() ? Object.keys(attGuardSet(staffList())) : null, isSuper: isSuper, pcBoss: isPcBoss };
  // شاشة تصحيح الانصراف: كل اللي نسيوا الانصراف في شهر، وسجل كل تصحيح
  if (action === 'fixList') {
    if (hp('fix') < ATT_HR[action][1]) throw new Error('تصحيح الانصراف للموارد البشرية بس.');
    var fm = /^\d{4}-\d{2}$/.test(p.month || '') ? p.month : now.date.slice(0, 7), fItems = [];
    attMonthReport(store.recs(fm + '-01', attDateAdd(attMonthDays(fm).slice(-1)[0], 1)), withHire(emps), settings, fm, now.date, leaves()).employees.forEach(function (e) {
      e.days.forEach(function (d) {
        if (d.forgot) fItems.push({ email: e.email, name: e.name, date: d.date, n: d.forgot, cut: !!d.forgotCut, in: d.pairs[d.pairs.length - 1].in, site: d.pairs[d.pairs.length - 1].inSite, shift: attShiftOn(e, d.date), fix: d.fixed || null,
          log: fixList.filter(function (x) { return x.email === e.email && x.date === d.date; }) });
      });
    });
    return { month: fm, free: ATT_OUT_FREE, from: ATT_OUT_FROM, items: fItems };
  }
  // الموارد البشرية بتسجّل انصراف ناسيه الموظف (undo يلغي التصحيح). البصمات ما بتتلمسش، وكل تصحيح أو إلغاء صف جديد باسم اللي عمله والسبب
  if (action === 'fixOut') {
    if (hp('fix') < ATT_HR[action][1]) throw new Error('تصحيح الانصراف للموارد البشرية بس.');
    var xEm = String(p.email || '').toLowerCase(), xDt = String(p.date || ''), xEmp = emps.filter(function (x) { return x.email === xEm; })[0];
    if (!xEmp) throw new Error('الموظف ده مش في نظام الحضور');
    if (xEm === email && !isSuper) throw new Error('ما ينفعش تصحّح انصرافك إنت. خلّي حد تاني من الموارد البشرية أو مجلس الإدارة يصحّحه.');
    if (!attValidDate(xDt) || !attDayDone(xEmp, xDt, now.date) || attLateOpen(settings, xEmp, xDt, now.date)) throw new Error('اليوم ده لسه ما خلصش. التصحيح بعد ما يخلص.');
    if (xEmp.last && xDt > xEmp.last) throw new Error('اليوم ده بعد آخر يوم عمل للموظف.');
    var xWhy = String(p.reason || '').trim().slice(0, 200), xTime = String(p.time || '').trim();
    if (!xWhy) throw new Error('اكتب سبب التصحيح');
    if (attVoided(settings, xEm, xDt)) throw new Error('حضور اليوم ده ملغي.');
    var xAll = attMoveRecs(store.recs(xDt, attDateAdd(xDt, 1)).filter(function (r) { return r.email === xEm; }), [xEmp]);
    var xRecs = xAll.filter(function (r) { return r.date === xDt; }), xIn = xRecs[xRecs.length - 1], xWas = attFixOf(settings, xEm, xDt);
    if (p.undo) { if (!xWas) throw new Error('مفيش تصحيح شغال لليوم ده.'); xTime = xWas.time; }
    else {
      if (!xIn || xIn.type !== 'in') throw new Error('اليوم ده مفيهوش حضور من غير انصراف.');
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(xTime)) throw new Error('اكتب وقت الانصراف');
      var xM = attFixRecs(xRecs, { time: xTime }).slice(-1)[0].mins, xNight = attShiftOn(xEmp, xDt) === 'night', xNext = xAll.filter(function (r) { return r.date > xDt && r.type === 'in'; })[0];
      if (xM > (xNight ? 2160 : 1440 + ATT_OUT_LATE)) throw new Error('وقت الانصراف لازم يكون بعد الحضور (' + xIn.time + ')' + (xNight ? '، وقبل 12 الضهر تاني يوم.' : '، ولحد ' + attHHMM(ATT_OUT_LATE) + ' الصبح بالكتير.'));
      if (xNext && xM > xNext.mins + 1440) throw new Error('الوقت ده بعد حضوره تاني يوم (' + xNext.time + ').');
    }
    attLocked(store, function () { store.saveFix({ email: xEm, name: xEmp.name, date: xDt, time: xTime, reason: xWhy, by: email, at: now.date + ' ' + now.time, active: !p.undo }); });
    attNotify([xEm], p.undo ? 'تصحيح انصراف يوم ' + xDt + ' اتلغى' : 'انصراف يوم ' + xDt + ' اتصحّح', (p.undo ? 'الموارد البشرية لغت تصحيح انصرافك يوم ' + xDt + '.' : 'الموارد البشرية سجّلت انصرافك يوم ' + xDt + ' الساعة ' + xTime + '.') + '\nالسبب: ' + xWhy, 'push');
    return { ok: true };
  }
  // آخر يوم عمل: الحضور والغياب والمرتب بيقفوا بعده. فاضي = لسه شغال. المعفي من البصمة بيتسجّل له صف من غير حضور
  // التاريخ بيتسجّل في قاعدة البيانات الأول (phase32: هي اللي بتقفل الحساب وبتشيله من المشروعات)، وبعدها في الشيت
  if (action === 'lastInfo' || action === 'saveLast') {
    if (!isOwner && !extra.admin && !isSuper) throw new Error('آخر يوم عمل بيسجّله مدير الموارد البشرية أو المالك بس.'); // حتى لو «إعدادات الحضور» مفتوحة لموظف الموارد البشرية
    noSelf(p.email, 'تسجّل آخر يوم عمل');
    if (!store.exitSet) throw new Error('سجّل آخر يوم عمل بحساب الشركة.');
    var lEm = String(p.email || '').trim().toLowerCase(), lDt = String(p.date || '').trim(), lEmp = withHire(emps.filter(function (x) { return x.email === lEm; }))[0];
    if (lDt && !attValidDate(lDt)) throw new Error('تاريخ آخر يوم عمل مش مظبوط');
    var lU = lEmp ? null : (staffList() || []).filter(function (u) { return String(u.email).toLowerCase() === lEm; })[0];
    if (!lEmp && !lU) throw new Error('الموظف ده مش متسجل.');
    var lStart = lEmp ? attOnList(lEmp) && attStartDay(lEmp) || lEmp.hire || '' : String(lU.hire_date || '').slice(0, 10);
    if (lDt && lStart && lDt < lStart) throw new Error('آخر يوم عمل قبل بداية شغله (' + lStart + ').');
    if (action === 'lastInfo') { // قبل الحفظ: إيه اللي هيحصل، ومين مستنيه. ما بتكتبش حاجة
      var lIn = store.exitInfo(lEm, lDt, lEmp && lEmp.last || ''), lAsk = !!((lIn.manager || []).length || (lIn.heads || []).length);
      lIn.leads = emps.filter(function (x) { return x.lead === lEm && x.active !== false && !x.last; }).map(function (x) { return x.name || x.email; });
      lIn.waits = leaves().filter(function (l) {
        if (l.status !== 'pending' || l.email === lEm) return false;
        return l.stage === 'lead' ? l.lead === lEm : lAsk && /^(dept|eng|pm|sector)$/.test(l.stage) && stageAp(l, l.stage, chainAp(l, false)).some(function (a) { return String(a.email).toLowerCase() === lEm; });
      }).length;
      return lIn;
    }
    var lDb = null;
    attLocked(store, function () {
      var c = store.employees().filter(function (x) { return x.email === lEm; })[0];
      lDb = store.exitSet(lEm, lDt, c && c.last || ''); // رفضت = ما اتكتبش حاجة
      try {
        store.saveEmployee(c ? Object.assign({}, c, { last: lDt }) : { email: lEm, name: lU.full_name || lEm.split('@')[0], role: 'employee', sites: ATT_NO_PUNCH, active: false, since: now.date, annual: '', last: lDt });
        if (store.flush) store.flush();
      } catch (err) { // الشيت ما اتكتبش: القاعدة ترجع للتاريخ اللي كان فيها
        var lBk = null;
        try { if (!lDb.none) lBk = store.exitSet(lEm, lDb.prev || '', c && c.last || ''); }
        catch (e2) { throw new Error('الشيت ما اتكتبش، والحساب اتسجّل له التاريخ الجديد. افتح ملف الموظف وسجّل آخر يوم عمل تاني.'); }
        throw new Error('ما اتسجّلش آخر يوم عمل: الشيت ما اتكتبش. ' + (lBk && lBk.state === 'hold' ? 'الحساب مفتوح دلوقتي، وقفله محتاج موافقة المالك تاني.' : 'راجع حالة الحساب وجرّب تاني.'));
      }
    });
    emps = store.employees();
    return { employees: listOf(emps), lasts: lastsOf(emps), exit: lDb };
  }
  // الشيفتات لأفراد الأمن بس: أي حد تاني عليه شيفت بيرجع لمواعيد الشركة من النهارده. الأيام اللي فاتت بتفضل على الشيفت اللي كان عليه
  if (action === 'clearShifts') {
    var gs = staffList(); if (!gs) throw new Error('ما قدرتش أجيب المسميات الوظيفية دلوقتي. جرّب تاني بعد شوية.');
    var gset = attGuardSet(gs), cl = emps.filter(function (x) { return !gset[x.email] && !!x.shift; });
    attLocked(store, function () { cl.forEach(function (x) { var o = Object.assign({}, x, { shift: '', shiftFrom: now.date, shiftPrev: attShiftPrevFor(x, now.date) }); store.saveEmployee(o); }); });
    return { cleared: cl.map(function (x) { return x.name || x.email; }), employees: listOf(store.employees()) };
  }
  if (action === 'day') {
    var d = p.date || now.date;
    var b = attDayBoard(store.recs(d, attDateAdd(d, 1)), emps, settings, d, leaves()); // اليوم اللي بعده علشان انصراف الشيفت المسائي
    b.records = store.recs(d, d).map(attPublicRec);
    return b;
  }
  if (action === 'report') {
    var m = /^\d{4}-\d{2}$/.test(p.month || '') ? p.month : now.date.slice(0, 7), rep;
    if (p.from || p.to) {
      if (!attValidDate(p.from) || !attValidDate(p.to)) throw new Error('اختار تاريخ البداية والنهاية');
      if (p.to < p.from) throw new Error('تاريخ النهاية قبل البداية');
      if (p.from > now.date) throw new Error('الفترة دي لسه ما جاتش');
      if (p.to > attDateAdd(p.from, 366)) throw new Error('أقصى فترة للتقرير سنة واحدة');
      rep = attRangeReport(store.recs(p.from.slice(0, 8) + '01', attDateAdd(p.to, 1)), withHire(emps), settings, attRangeDays(p.from, p.to, now.date), now.date, leaves()); // من أول الشهر علشان عدّاد فترة السماح
    } else rep = attMonthReport(store.recs(m + '-01', attDateAdd(attMonthDays(m).slice(-1)[0], 1)), withHire(emps), settings, m, now.date, leaves());
    rep.lasts = lastsOf(emps); // للمرتبات: المعفيين من البصمة كمان
    if (p.email) rep.employees = rep.employees.filter(function (e) { return e.email === p.email; });
    // خصم الغياب في الشيت بيتحسب من الرصيد: اللي «الإجازات» مقفولة عنده بياخد المتبقي بس
    if (p.bal && hp('leave') < 1) { rep.bal = {}; emps.forEach(function (e) { if (e.active !== false) rep.bal[e.email] = balanceOf(e, (p.from || m).slice(0, 4)).remaining; }); }
    return rep;
  }
  if (action === 'photo') return { b64: store.photo(String(p.id || '')) };
  if (action === 'leaves') {
    var yr = /^\d{4}$/.test(String(p.year || '')) ? String(p.year) : now.date.slice(0, 4);
    return {
      year: yr, now: now,
      leaves: leaves().filter(function (l) { return l.status === 'pending' || attLeaveInYear(l, yr); })
        .map(function (l) { l.canAct = canAct(l); return attPublicLeave(l); })
        .sort(function (a, b) { return (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || (a.requested < b.requested ? 1 : -1); }),
      balances: emps.filter(function (e) { return e.active !== false; }).map(function (e) { var b = balanceOf(e, yr); b.email = e.email; b.name = e.name; return b; })
    };
  }
  if (action === 'leaveAdd') {
    noSelf(p.email, 'تسجّل إجازة أو إذن'); // بتتسجّل معتمدة على طول، فتبقى موافقة لنفسه
    var target = emps.filter(function (e) { return e.email === String(p.email || '').toLowerCase(); })[0];
    var al = attCheckLeave({ emp: target, leave: p.leave, settings: settings, leaves: leaves(), now: now, byAdmin: true, byEmail: email, worked: target && worked(target.email)[target.email] });
    store.saveLeave(al);
    return al;
  }
  if (action === 'saveSite') {
    var s = p.site || {};
    if (!String(s.name || '').trim()) throw new Error('اكتب اسم الموقع');
    // النقطة ما اتغيرتش في الشاشة: ناخد المتسجّل دلوقتي، مش اللي كان على الشاشة (ممكن حد غيّره بعدها)
    if (s.keepPoint) store.sites().forEach(function (x) { if (x.id === s.id) { s.lat = x.lat; s.lng = x.lng; } });
    if (!attOkLL(s.lat, s.lng)) throw new Error('الإحداثيات مش مظبوطة');
    if (!(+s.radius >= 30 && +s.radius <= 2000)) throw new Error('نصف قطر النطاق لازم يكون بين 30 و 2000 متر');
    var was = store.sites().filter(function (x) { return x.id === s.id; })[0];
    var hq = s.hq === undefined ? !!(was && was.hq) : !!s.hq; // مقر الشركة: مكان بصمة بس، مش موقع مشروع
    var proj = hq ? '' : s.project === undefined ? (was && was.project || '') : String(s.project || '');
    if (proj && !/^[A-Za-z0-9_-]{5,100}$/.test(proj)) throw new Error('المشروع مش معروف');
    if (proj && store.sites().some(function (x) { return x.id !== s.id && x.project === proj; })) throw new Error('المشروع ده مربوط بموقع تاني');
    // مواعيد الموقع (فاضي = مواعيد الشركة). التغيير بيبدأ من تاريخ، والأيام اللي قبله على المواعيد القديمة
    var t1 = String(s.start || '').trim(), t2 = String(s.end || '').trim(), hf = String(s.hoursFrom || '').trim();
    if (t1 || t2) {
      if (!/^\d{1,2}:\d{2}$/.test(t1) || !/^\d{1,2}:\d{2}$/.test(t2) || attMins(t2) <= attMins(t1)) throw new Error('مواعيد الموقع مش مظبوطة (مثلًا من 08:00 لـ 17:00)');
      t1 = attHHMM(attMins(t1)); t2 = attHHMM(attMins(t2));
    }
    if (hf && !attValidDate(hf)) throw new Error('تاريخ بداية المواعيد مش مظبوط');
    var hFrom = was && was.from || '', pS = was && was.prevStart || '', pE = was && was.prevEnd || '';
    if (was && ((was.start || '') !== t1 || (was.end || '') !== t2)) {
      hFrom = hf || now.date;
      var oldSt = attSiteSt({ siteHours: { x: { start: was.start || '', end: was.end || '', prevStart: pS, prevEnd: pE, from: was.from || '' } }, start: '', end: '' }, 'x', attDateAdd(hFrom, -1));
      pS = oldSt.start || ''; pE = oldSt.end || '';
    } else if (was && hf && hFrom && hf !== hFrom) hFrom = hf;
    store.saveSite({ id: s.id || ('S' + Date.now().toString(36).toUpperCase()), name: String(s.name).trim(), lat: +s.lat, lng: +s.lng, radius: Math.round(+s.radius), active: s.active !== false, project: proj, start: t1, end: t2, prevStart: hFrom ? pS : '', prevEnd: hFrom ? pE : '', from: hFrom, hq: hq });
    return store.sites();
  }
  if (action === 'saveEmployee') {
    var e = p.employee || {}, em = String(e.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) throw new Error('الإيميل مش مظبوط');
    if (!String(e.name || '').trim()) throw new Error('اكتب اسم الموظف');
    var prev = emps.filter(function (x) { return x.email === em; })[0];
    noSelf(em, 'تعدّل ملف الحضور');
    // نسخة قديمة من التطبيق بتبعت admin للي كان متعلّم: بيتحفظ موظف. أي حد جديد بيترفض
    if (e.role === 'admin' && !(prev && prev.role === 'admin')) throw new Error('صلاحية «مدير» في نظام الحضور اتلغت. الصلاحيات من حساب الشركة بس.');
    var annual = e.annual === '' || e.annual == null ? (prev && prev.annual !== undefined ? prev.annual : '') : Math.max(0, Math.min(60, Math.round(+e.annual)));
    if (annual !== '' && isNaN(annual)) throw new Error('رصيد الإجازات لازم يكون رقم');
    // التطبيق القديم ما بيبعتش hours: نسيب المتسجل. فاضي = مواعيد الشركة
    var hours = e.hours === undefined ? (prev && prev.hours || '') : e.hours === null || String(e.hours).trim() === '' ? '' : +e.hours;
    if (hours !== '' && !(hours >= 1 && hours <= 16)) throw new Error('ساعات العمل لازم تكون رقم من 1 لـ 16');
    var prevShift = prev && prev.shift || '', shift = e.shift === undefined ? prevShift : String(e.shift || '');
    if (shift && !SHIFTS[shift]) throw new Error('الشيفت مش معروف');
    // تغيير أو شيل الشيفت لازم تأكيد صريح من الشاشة (shiftOk). نسخة قديمة من التطبيق كانت بتبعت شيفت فاضي لما الخانة مستخبية: الشيفت يفضل زي ما هو
    if (prev && shift !== prevShift && !e.shiftOk) {
      if (shift) throw new Error('حدّث التطبيق (اقفله وافتحه تاني) علشان تغيّر الشيفت.');
      shift = prevShift;
    }
    // شيفت جديد لأفراد الأمن بس. اللي عليه شيفت ومسماه اتغيّر: الشيفت بيفضل لحد ما الموارد البشرية تشيله بنفسها (مفيش شيل لوحده)
    if (shift && shift !== prevShift) {
      var gl = staffList();
      if (!gl) throw new Error('ما قدرتش أتأكد من المسمى الوظيفي دلوقتي. جرّب تاني بعد شوية.');
      if (!attGuardSet(gl)[em]) throw new Error('الشيفت لأفراد الأمن بس (المسمى فيه «أمن» زي «' + ATT_GUARD + '» في ملف الموظف).');
    }
    var noFace = e.noFace === undefined || !isAdmin ? // فحص الوش والمدير المباشر (بيوافق على إجازاته): مدير الموارد البشرية بس
       !!(prev && prev.noFace) : !!e.noFace;
    // تغيير الشيفت بيبدأ من النهارده (أو يوم بعده)، والأيام اللي قبله بتفضل على الشيفتات اللي كانت وقتها (التاريخ كله في shiftPrev)
    var sFrom = prev && prev.shiftFrom || '', sPrev = prev && prev.shiftPrev || '', nf = e.shiftFrom ? String(e.shiftFrom).trim() : '';
    if (nf && !attValidDate(nf)) throw new Error('تاريخ بداية الشيفت مش مظبوط');
    if (prev && shift !== prevShift) {
      if (nf && nf < now.date) throw new Error('تغيير الشيفت بيبدأ من النهارده أو بعده. الأيام اللي فاتت بتفضل على الشيفت القديم.');
      sFrom = nf || now.date; sPrev = attShiftPrevFor(prev, sFrom);
    } else if (prev && nf && sFrom && nf !== sFrom) { // تأجيل أو تقديم تغيير لسه ما بداش
      if (sFrom < now.date || nf < now.date) throw new Error('التغيير ده بدأ خلاص. تاريخ بداية الشيفت الجديد لازم يكون النهارده أو بعده.');
      sFrom = nf;
    }
    // المدير المباشر (قائد الفريق مثلًا): أول واحد يوافق على إجازاته
    var lead = e.lead === undefined || !isAdmin ? (prev && prev.lead || '') : String(e.lead || '').trim().toLowerCase();
    if (lead && (lead === em || !emps.some(function (x) { return x.email === lead; }))) throw new Error('المدير المباشر لازم يكون موظف تاني في نظام الحضور');
    store.saveEmployee({ email: em, name: String(e.name).trim(), role: 'employee', sites: 'all', active: e.active !== false, since: prev && prev.since ? prev.since : (e.since || now.date), annual: annual, hours: hours, hoursHist: prev ? attHoursNext(prev, hours, now.date) : '', shift: shift, shiftFrom: sFrom, shiftPrev: sPrev, lead: lead, noFace: noFace, last: prev && prev.last || '' });
    return listOf(store.employees());
  }
  if (action === 'saveSettings') {
    var o = p.settings || {};
    if (!/^\d{1,2}:\d{2}$/.test(o.start) || !/^\d{1,2}:\d{2}$/.test(o.end) || attMins(o.end) <= attMins(o.start)) throw new Error('مواعيد الحضور والانصراف مش مظبوطة');
    var ns = { start: o.start, end: o.end, grace: Math.max(0, Math.round(+o.grace || 0)), weekend: String(o.weekend || ''), maxAcc: Math.min(500, Math.max(20, Math.round(+o.maxAcc || ATT_DEFAULTS.maxAcc))),
      annualDays: Math.max(0, Math.min(60, Math.round(o.annualDays === '' || o.annualDays == null ? settings.annualDays : +o.annualDays))),
      casualMax: Math.max(0, Math.min(30, Math.round(o.casualMax === '' || o.casualMax == null ? settings.casualMax : +o.casualMax))) };
    // التغيير بيمشي من النهارده، والأيام اللي فاتت بتفضل على اللي كان شغال وقتها. hist الأول: لو الكتابة وقفت في النص، القديم محفوظ
    if (settings.histBad) throw new Error('الإعدادات ما اتحفظتش: خانة hist في شيت الإعدادات (المواعيد القديمة) مش مقرية. رجّعها من سجل نسخ الشيت الأول، علشان الشهور القديمة ما تتحسبش غلط.');
    var nh = attSetHistStr(attHistNext(settings, attSettings(ns), now.date));
    if (attSetHistBad(nh)) throw new Error('الإعدادات ما اتحفظتش: فيه قيمة مش مظبوطة في شيت الإعدادات. راجع المواعيد وأيام الإجازة هناك الأول.');
    store.saveSettings(Object.assign({ hist: nh }, ns));
    return attSettings(store.settings());
  }
  throw new Error('طلب غير معروف: ' + action);
}
function attPublicRec(r) {
  return { date: r.date, time: r.time, mins: r.mins, email: r.email, name: r.name, type: r.type, siteId: r.siteId, siteName: r.siteName, dist: r.dist, acc: r.acc, late: r.late, selfieId: r.selfieId, face: r.face || '', faceSim: r.faceSim || '' };
}

/** حالة كل موظف في يوم معين (للوحة «النهارده»). */
function attDayBoard(records, employees, settings, date, leaves) {
  var st = attSettings(settings), dst = attStOn(st, date), hol = attHoliday(attStFor(st, ''), date), weekend = attWeekend(dst).indexOf(attDow(date)) >= 0 || !!hol, lm = attLeaveMap(leaves, st);
  var byEmp = {};
  attMoveRecs(records, employees).forEach(function (r) { if (r.date === date) (byEmp[r.email] = byEmp[r.email] || []).push(r); });
  return {
    date: date, weekend: weekend, holiday: hol, dow: ATT_DOW[attDow(date)], settings: attStNoVoids(attStAt(st, date)),
    employees: employees.filter(function (e) { return e.active !== false && !(e.last && date > e.last); }).map(function (e) {
      var vd = attVoided(st, e.email, date);
      var s = attDayFixed(vd ? [] : byEmp[e.email] || [], st, st, e.email, date, false, attEmpOn(e, date));
      s.email = e.email; s.name = e.name;
      if (vd) { s.voided = vd.reason || 'اتلغى'; s.voidBy = vd.by; }
      var last = (byEmp[e.email] || []).slice(-1)[0];
      var lme = lm[e.email] || {}; s.leave = lme[date] || '';
      var lh = s.leave === 'excuse' && (lme.$hours || {})[date]; // إذن بالساعات
      if (lh || s.leave === 'excuse' && lme.$quarter && lme.$quarter[date]) attQuarterDay(s, dst, lh);
      else if (s.leave === 'excuse' || s.leave === 'mission') s.late = 0; else if (s.leave && lme.$half && lme.$half[date] && attFullDay(s, dst)) { attHalfBack(s, s.leave, lme.$half[date]); if (lme.$mis && lme.$mis[date]) s.leave = 'mission'; } // نص إجازة وحضر اليوم كله
      else if (s.leave && lme.$half && lme.$half[date]) { attHalfDay(s, lme.$half[date], dst); if (lme.$mis && lme.$mis[date]) { s.mission = true; s.late = 0; s.early = 0; } }
      else if (s.leave && s.present) { s.leaveBack = s.leave; s.leave = ''; } // حضر يوم إجازته: يوم عمل
      if (!hol && attHoliday(attStFor(st, e.email), date)) s.leave = 'holiday'; // إجازة رسمية لإدارته بس
      s.status = s.open ? 'in' : s.present ? 'out' : s.leave ? 'leave' : 'absent';
      s.site = last ? last.siteName : '';
      return s;
    })
  };
}
