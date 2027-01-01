/**
 * قسم الحضور والانصراف — الشاشات والاتصال بسيرفر Apps Script.
 * القواعد نفسها في attend-core.js (السيرفر هو اللي بيحكم، الآب بيعرض بس).
 */

// ================= الاتصال =================
var ATT = {
  call: function (action, p, again, busyN, t0) { // t0: أول مرة البصمة دي اتبعتت، علشان الانتظار كله ليه حد واحد
    p = p || {};
    var sent = Date.now(), meN = ME_N;
    if (MOCK) return new Promise(function (res) { setTimeout(res, 150); }).then(function () { // ?dev=… في التجريبي = جهاز تاني
      return AttMock.handle(action, Object.assign({}, p, { via: SB.session() ? 'sb' : '', dev: new URLSearchParams(location.search).get('dev') || attDevId(), devName: attDevName() }));
    }).then(function (r) { return attClock(r, sent); }).catch(function (e) { if (/^DEVICE/.test(e.message)) { devGate(true); throw new Error(e.message.replace(/^DEVICE:?\s*/, '')); } throw e; });
    var url = (window.HERITAGE_CONFIG || {}).attendanceUrl;
    if (!url) return Promise.reject(new Error('نظام الحضور لسه ما اتربطش بالسيرفر.'));
    // الدخول بإيميل الشركة (Supabase) له الأولوية، وإلا حساب جوجل
    var getTok = SB.signedIn() ? SB.fresh().then(function (t) { return { token: t, via: 'sb' }; })
      : Auth.token() ? Promise.resolve({ token: Auth.token(), via: 'google' }) : Promise.reject(new Error('AUTH: انتهت جلسة الدخول — سجّل دخول تاني'));
    return getTok.then(function (t) {
      var body = JSON.stringify(Object.assign({}, p, { action: action, token: t.token, via: t.via, dev: attDevId(), devName: attDevName() }));
      sent = Date.now();
      if (action === 'punch') {
        if (t0 == null) t0 = attTick();
        var rest = PUNCH_KEEP - (attTick() - t0);
        if (rest < 20000) throw new Error('مفيش اتصال بالنت، أو سيرفر الحضور مش بيرد. جرّب تاني.'); // الوقت خلص والسيرفر رافض اللي قبلها: ما اتبعتتش
        return attPunchSend(url, body, p, rest);
      }
      return fetch(url, { method: 'POST', body: body, redirect: 'follow' })
        .then(function (r) { return r.text(); }, function () { throw new Error('مفيش اتصال بالنت، أو سيرفر الحضور مش بيرد. جرّب تاني.'); });
    }).then(function (t) {
        var j; try { j = JSON.parse(t); } catch (e) { throw new Error('سيرفر الحضور رد برد غريب — جرّب تاني بعد شوية.'); }
        // السيرفر ما عرفش حساب الشركة: نجدد الجلسة لوحدنا ونجرب تاني، من غير ما نطلّع الموظف بره
        if (!j.ok && j.code === 'AUTH' && SB.signedIn()) {
          if (again) throw new Error('السيرفر مش قادر يتأكد من حسابك دلوقتي. إنت لسه داخل — جرّب تاني بعد شوية.');
          return SB.renew().then(function () { return ATT.call(action, p, true, busyN, t0); });
        }
        // زحمة على السيرفر: مفيش حاجة اتكتبت، فبنستنى شوية ونعيد لوحدنا (السيرفر القديم بيرد برسالة جوجل)
        if (!j.ok && (j.code === 'BUSY' || /lock timeout|مهلة التأمين/i.test(j.error))) {
          busyN = busyN || 0;
          if (busyN >= 2 || t0 != null && attTick() - t0 > PUNCH_KEEP - PUNCH_WAIT) throw new Error('السيرفر عليه زحمة دلوقتي، وما اتسجّلش حاجة. جرّب تاني بعد نص دقيقة.');
          if (action === 'punch') busy('السيرفر عليه زحمة. بعيد المحاولة لوحدي، ما تقفلش التطبيق…');
          return new Promise(function (res) { setTimeout(res, 2000 + Math.random() * 4000); }).then(function () { return ATT.call(action, p, again, busyN + 1, t0); });
        }
        // بصم تاني بعد بصمة ما اتأكدتش (حتى لو التطبيق اتقفل واتفتح)، والسيرفر بيقول إنها متسجّلة: بنسأله عنها قبل ما نقول «ما اتسجّلش»
        var old = !j.ok && action === 'punch' && /مسجّل حضور بالفعل|مفيش تسجيل حضور مفتوح/.test(j.error) ? attDoubt() : null;
        if (old && old.type === p.type) return attPunchFind(old).catch(function () { return null; }).then(function (r) {
          if (r && r.rec) { attDoubtSet(null); return r.rec; }
          throw r && !r.turn ? new Error(j.error) : attUnsure(old, r);
        });
        if (!j.ok && j.code === 'DEVICE') { attDropMe(); devGate(true); throw new Error(j.error); }
        if (!j.ok) throw new Error((j.code === 'AUTH' ? 'AUTH: ' : '') + j.error);
        if (action === 'me') { attKeepMe(j.data, meN); attDoubtSee(j.data); }
        return attClock(j.data, sent);
      });
  }
};

// ---------- بصمة من غير رد ----------
// الرد ممكن يضيع والبصمة متسجّلة. فبنسأل السيرفر (me) قبل ما نقول أي حاجة، وعمرنا ما بنبعتها تاني لوحدنا: وقتها هو وقت وصولها للسيرفر.
// لو الموظف بصم تاني، السيرفر بيراجع آخر بصمة جوه القفل وبيرفض نفس النوع مرتين.
// WAIT: بعدها بنبدأ نسأل والطلب الأصلي لسه ماشي. KEEP: الطلب الأصلي ما بيتقفلش قبلها، وهي حد الانتظار كله لو اتعاد بسبب زحمة. EVERY: بين الأسئلة، مش أسرع علشان زحمة الصبح. GAPS: مواعيد الأسئلة لو الطلب نفسه وقع.
var PUNCH_WAIT = 40000, PUNCH_KEEP = 105000, PUNCH_ASK = 15000, PUNCH_EVERY = 20000, PUNCH_GAPS = [1500, 6000, 12000];
/**
 * البصمة اللي لسه من غير رد أكيد، محفوظة على الموبايل نص ساعة باسم الحساب: {type, who, d, srv, shift, y, pos, told}. y: المعروض وقتها كان يوم إمبارح.
 * بتتحفظ مع الإرسال وبتتمسح مع الرد. لو التطبيق اتقفل في النص بنعرف نسأل عنها. مش بتتبعت منها أي حاجة، ومن غيرها مفيش أي طلب زيادة.
 */
var DOUBT_KEY = 'hc_punch', DOUBT_KEEP = 1800000;
function attWho() { return String((SB.session() || {}).email || A.me && A.me.email || '').toLowerCase(); }
function attDoubtSet(o) { try { if (o) localStorage.setItem(DOUBT_KEY, JSON.stringify(Object.assign({}, o, { t: undefined }))); else localStorage.removeItem(DOUBT_KEY); } catch (e) { } }
function attDoubt() {
  var o = null; try { o = JSON.parse(localStorage.getItem(DOUBT_KEY)); } catch (e) { }
  if (!o) return null;
  var age = Date.now() - o.d;
  if (!(age >= 0 && age <= DOUBT_KEEP)) { attDoubtSet(null); return null; }
  return o.who === attWho() ? o : null;
}
/** بيبعت البصمة، وبيرجّع نص رد السيرفر. لو الرد اتأخر أو ضاع: بيدوّر عليها، والرد الأصلي لو وصل في أي وقت بيتاخد. */
function attPunchSend(url, body, p, rest) {
  var seen = (A.me && A.me.today || []).slice(-1)[0], was = attDoubt(), off = navigator.onLine === false, stop = new AbortController();
  var at = { type: p.type, who: attWho(), t: attTick(), d: Date.now(), srv: ATT_CLOCK ? Date.now() + ATT_CLOCK.lo : 0, shift: A.me && A.me.shift || '', y: !!seen && !!A.me.now && seen.date < A.me.now.date, pos: [p.pos] };
  attDoubtSet(was && was.type === at.type ? Object.assign({}, was, { pos: was.pos.concat(at.pos) }) : at);
  return new Promise(function (ok, no) {
    var over = false, dead = false, left = 0, run = 0, timer = setTimeout(ask, PUNCH_WAIT);
    // اللي لسه ما وصلش لحد هنا ما يوصلش بعد ما نقول للموظف. وبعدها سؤال أخير، ممكن تكون وصلت في آخر لحظة
    var limit = setTimeout(function () { dead = true; left = 1; stop.abort(); ask(); }, rest);
    function end(f, v) { if (over) return; over = true; clearTimeout(timer); clearTimeout(limit); f(v); }
    fetch(url, { method: 'POST', body: body, redirect: 'follow', signal: stop.signal }).then(function (r) { return r.text(); }).then(function (t) {
      var j = JSON.parse(t); if (typeof j.ok !== 'boolean') throw 0;
      if (!over) attDoubtSet(j.ok ? null : was);
      end(ok, t);
    }).catch(function () {
      if (over || dead) return;
      if (off && navigator.onLine === false) { attDoubtSet(was); return end(no, new Error('مفيش اتصال بالنت، أو سيرفر الحضور مش بيرد. جرّب تاني.')); } // مفيش نت من الأول: ما اتبعتتش
      dead = true; left = PUNCH_GAPS.length; ask();
    });
    function ask() {
      if (over) return;
      var mine = ++run;
      busy('الرد اتأخر. بتأكد من السيرفر إن البصمة وصلت، ما تقفلش التطبيق…');
      (function look(n) {
        clearTimeout(timer);
        timer = setTimeout(function () {
          var last = dead && --left <= 0;
          attPunchFind(at).catch(function () { return null; }).then(function (r) {
            if (over) return;
            if (r && r.rec) { attDoubtSet(null); return end(ok, JSON.stringify({ ok: true, data: r.rec })); }
            if (mine !== run) return; // الطلب وقع أو اتقفل في النص: الأسئلة بدأت من جديد
            if (last) return end(no, attUnsure(at, r));
            look(n + 1);
          });
        }, dead || !n ? PUNCH_GAPS[n] : PUNCH_EVERY);
      })(0);
    }
  });
}
/** رسالة البصمة اللي ما اتأكدتش. r: آخر رد من attPunchFind، أو null لو السيرفر ما ردّش. */
function attUnsure(at, r) {
  var s = new Date(at.srv || at.d), m = s.getHours() * 60 + s.getMinutes();
  var turn = r ? r.turn : attTurned(at, m, m + (Date.now() - at.d) / 60000), o = r && turn && attDoubt();
  if (o) attDoubtSet(Object.assign(o, { told: 1 }));
  return Object.assign(new Error(turn ? r || at.type === 'in' ? ATT_TURN : 'النت ضعيف أو مقطوع، وما قدرناش نسأل السيرفر. ممكن تكون اتسجّلت. لما النت يرجع افتح الحضور: لو لسه مكتوب إنك حاضر، سجّل الانصراف. غير كده راجع الموارد البشرية.' : r ? 'السيرفر ردّ، والبصمة لسه مش ظاهرة عنده. سجّل تاني دلوقتي. لو الأولى كانت وصلت، مش هتتسجّل مرتين.'
    : 'النت ضعيف أو مقطوع، وما قدرناش نسأل السيرفر. ممكن تكون اتسجّلت. ما تسجّلش تاني قبل ما تشوف حالتك: لما النت يرجع افتح الحضور، ولو لسه مش متسجّلة سجّل تاني.'), { unsure: true });
}
var ATT_TURN = 'ممكن تكون اتسجّلت، بس يوم الشغل اتبدّل ومش هينفع نتأكد من هنا. ما تسجّلهاش تاني، وراجع الموارد البشرية.';
/**
 * السيرفر بدّل اليوم المعروض بين from و to (بالدقايق)، فالبصمة ممكن تكون متسجّلة ومش ظاهرة؟ نفس حدود shiftToday في attend-core.js:
 * المسائي 12 الضهر بس. الانصراف نص الليل و6 الصبح. الحضور نص الليل، بس من غير شيفت بيفضل ظاهر لحد 6 الصبح لأن يومه لسه مفتوح.
 * يوم تغيير الشيفت: shift (من رد السيرفر دلوقتي) غير اللي وقت الإرسال = أي حد من التلاتة. وآخر ليلة مسائي (y) بتتقفل 12 الضهر.
 */
function attTurned(at, from, to, shift) {
  var past = function (b) { return Math.floor((to - b) / 1440) > Math.floor((from - b) / 1440); };
  if (shift != null && shift !== at.shift) return past(0) || past(ATT_OUT_LATE) || past(720);
  if (at.y && past(720)) return true;
  if (at.shift === 'night') return past(720);
  return at.type === 'out' ? past(0) || past(ATT_OUT_LATE) : past(0) && (!!at.shift || (to % 1440 + 1440) % 1440 >= ATT_OUT_LATE);
}
/** البصمة at على السيرفر؟ {rec} موجودة، {turn: true} اليوم اتبدّل ومش ظاهرة، {} مش موجودة. بيفشل لو السيرفر ما ردّش أو لو ده حساب تاني. */
function attPunchFind(at) {
  var timer, late = new Promise(function (x, no) { timer = setTimeout(function () { no(new Error('late')); }, PUNCH_ASK); });
  return Promise.race([ATT.call('me', { lite: 1 }), late]).then(function (me) {
    clearTimeout(timer);
    if (String(me.email).toLowerCase() !== at.who) throw new Error('who');
    return attDoubtIn(at, me);
  }, function (e) { clearTimeout(timer); throw e; });
}
/** بيدوّر على at في رد me: آخر بصمة، نفس النوع والموقع واليوم، ومن ساعة ما اتبعتت. الأوقات كلها بساعة السيرفر. */
function attDoubtIn(at, me) {
  var abs = function (r) { return Date.parse(r.date + 'T00:00:00Z') / 60000 + r.mins; }; // بصمة بعد نص الليل بتيجي بتاريخ إمبارح و+1440
  var iso = Date.parse(me.now.iso) || 0, now = abs(me.now) + iso % 60000 / 60000;
  // عدّى قد إيه من الإرسال: بوقت السيرفر أو ساعة الموبايل، الأقل فيهم (الساعة ممكن تتقدّم في النص). والعدّاد أقل حد، لأنه بيقف والموبايل نايم
  var low = at.t == null ? 0 : attTick() - at.t, l = [Date.now() - at.d, at.srv && iso ? iso - at.srv : -1e9].filter(function (x) { return x >= low - 5000; });
  var sent = now - (l.length ? Math.min.apply(null, l) : low) / 60000, from = Math.max(Math.floor(sent - 5 / 60), Math.floor(sent / 1440) * 1440);
  var r = (me.today || []).slice(-1)[0];
  var here = r && at.pos.some(function (p) { var n = attNearest(me.sites || [], +p.lat, +p.lng); return !!n && String(n.site.id) === String(r.siteId); });
  if (r && r.type === at.type && here && abs(r) >= from && abs(r) <= now) return { rec: r };
  if (at.type === 'out' && r && r.type === 'in' && abs(r) <= sent) return {}; // لسه حاضر من قبل الإرسال: الانصراف ما وصلش، وينفع يتسجّل
  return attTurned(at, sent, now, me.shift || '') ? { turn: true } : {};
}
/** رد me وصل (بيتطلب أصلًا مع فتح الشاشة) وفيه بصمة محفوظة ما اتأكدتش: بنشوفها فيه، من غير طلب زيادة. */
function attDoubtSee(me) {
  var at = ATT_SENDING ? null : attDoubt();
  if (!at || String(me.email).toLowerCase() !== at.who) return;
  var r = attDoubtIn(at, me);
  if (r.rec) { attDoubtSet(null); toast('✔ اتسجّل ' + (at.type === 'in' ? 'الحضور' : 'الانصراف') + ' ' + r.rec.time + ' — ' + r.rec.siteName, 5000); }
  else if (r.turn && !at.told) { attDoubtSet(Object.assign(at, { told: 1 })); alert('البصمة لسه ما اتأكدتش:\n' + ATT_TURN); }
}

// ================= جهاز واحد لكل حساب =================
/** رقم الجهاز ده: بيتعمل مرة واحدة ويفضل على الجهاز (تسجيل الخروج ما بيمسحوش). */
function attDevId() {
  var k = 'hc_dev', v = ''; try { v = localStorage.getItem(k) || ''; } catch (e) { }
  if (!/^d[a-z0-9]{24}$/.test(v)) {
    var a = new Uint8Array(24); (window.crypto || window.msCrypto).getRandomValues(a);
    v = 'd' + Array.prototype.map.call(a, function (b) { return (b % 36).toString(36); }).join('');
    try { localStorage.setItem(k, v); } catch (e) { }
  }
  return v;
}
/** اسم الجهاز للإدارة (iPhone / Android وموديله / كمبيوتر). */
function attDevName() {
  var u = navigator.userAgent || '', m = /Android[^;]*;\s*([^;)]+?)(?:\sBuild|\))/.exec(u);
  return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : m ? 'Android ' + m[1].trim() : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'كمبيوتر Windows' : /Mac/.test(u) ? 'كمبيوتر Mac' : 'جهاز';
}
var DEVG = { who: '', st: null };
/** بيتأكد إن الحساب ده متسجّل على الجهاز ده. لو لأ، التطبيق كله بيتقفل (إلا أعضاء مجلس الإدارة، والإدارة بتتقفل عليها البصمة بس). */
function devGate(again) {
  if (!SB.signedIn() || isSuper()) return devLockOff();
  var who = (SB.session() || {}).access || '';
  if (DEVG.who === who && !again) return;
  DEVG.who = who;
  ATT.call('devStatus').then(function (r) { DEVG.st = r; if (r.state === 'ok' || r.state === 'pc' || r.admin) devLockOff(); else devLockShow(r); }).catch(function () { });
}
function devLockOff() { var el = document.getElementById('devLock'); if (el) el.remove(); }
function devLockShow(r) {
  camClose();
  var el = document.getElementById('devLock');
  if (!el) { el = document.createElement('div'); el.id = 'devLock'; el.setAttribute('role', 'alertdialog'); el.style.cssText = 'position:fixed;inset:0;z-index:9999;background:var(--bg,#faf7f2);display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto'; document.body.appendChild(el); }
  var msg = r.state === 'shared' ? 'الجهاز ده مسجّل باسم موظف تاني. كل موظف يدخل ويبصم من موبايله هو بس.'
    : r.state === 'old' ? 'التطبيق محتاج يتحدّث. اقفله وافتحه تاني.'
    : 'حسابك مربوط بجهاز تاني. ما ينفعش تدخل من الجهاز ده إلا بموافقة الموارد البشرية أو مجلس الإدارة.';
  el.innerHTML = '<div class="card" style="max-width:420px;width:100%;text-align:center"><div style="font-size:40px">🔒</div><h2>الجهاز ده مش مسموح</h2><p>' + msg + '</p>' +
    (r.state === 'other' ? (r.pending ? '<div class="alert ok">طلبك اتبعت للموارد البشرية ومجلس الإدارة، ومستني الموافقة.</div>' : '<div class="muted" style="margin-bottom:10px">لو غيّرت موبايلك أو مسحت التطبيق، اطلب نقل حسابك للجهاز ده.</div><button class="btn block" onclick="devAsk()">اطلب نقل حسابي للجهاز ده</button>') : '') +
    (r.state === 'other' && r.pcAsk ? (r.pcPending ? '<div class="alert ok" style="margin-top:10px">طلب ربط الكمبيوتر اتبعت، ومستني الموافقة.</div>'
      : '<div class="muted" style="margin:12px 0 8px">لو ده الكمبيوتر بتاعك في الشغل: اطلب ربطه بحسابك. هتقدر تستخدم التطبيق منه، والحضور والانصراف هيفضلوا من موبايلك بس.</div><button class="btn secondary block" onclick="devPcAsk()">🖥 طلب ربط الكمبيوتر</button>') : '') +
    '<div class="row" style="margin-top:10px"><button class="btn ghost grow" onclick="devGate(true)">تحديث</button><button class="btn secondary grow" onclick="devLockOff();signOutNow()">تسجيل خروج</button></div></div>';
}
var DEV_ASKING = false;
function devPcAsk() { if (DEV_ASKING) return; DEV_ASKING = true; setTimeout(function () { DEV_ASKING = false; }, 4000); busy('ببعت الطلب…'); ATT.call('devPcRequest').then(function (r) { done(); DEVG.st = Object.assign({}, DEVG.st, r); devLockShow(DEVG.st); }).catch(fail); }
function devAsk() { if (DEV_ASKING) return; DEV_ASKING = true; setTimeout(function () { DEV_ASKING = false; }, 4000); busy('ببعت الطلب…'); ATT.call('devRequest').then(function (r) { done(); DEVG.st = r; devLockShow(r); }).catch(fail); }

var ATT_POS_OLD = 30000; // قراية أقدم من كده (بالمللي ثانية) مكان محفوظ من قبل، فبتترفض
/** فرق ساعة الموبايل عن السيرفر (بالمللي ثانية): الحقيقي بين lo وhi، من آخر رد فيه وقت السيرفر. null = لسه مش معروف. */
var ATT_CLOCK = null;
function attClock(r, sent) {
  var t = r && r.now && Date.parse(r.now.iso), got = Date.now();
  if (t && got >= sent) ATT_CLOCK = { lo: t - got, hi: t - sent };
  return r;
}
/** عدّاد الموبايل من ساعة ما الصفحة اتفتحت: ما بيتأثرش بتغيير الساعة. */
function attTick() { return window.performance && performance.now ? performance.now() : Date.now(); }
/** عمر القراية من ساعة ما وصلت. بناخد الأكبر من العدّاد والساعة، لأن العدّاد ممكن يقف والموبايل نايم. */
function attPosAge(p) { return Math.max(Date.now() - p.at, p.t == null ? 0 : attTick() - p.t); }
/** قراية عمرها age بساعة الموبايل: جديدة؟ لو وقت السيرفر معروف بنقيس عليه كمان. */
function attPosNew(age) { var c = ATT_CLOCK; return c ? Math.abs(age) <= ATT_POS_OLD || age + c.lo <= ATT_POS_OLD && age + c.hi >= -ATT_POS_OLD : age <= ATT_POS_OLD; }
/**
 * فاحص لقرايات محاولة واحدة: بيرجّع {lat,lng,acc,at,t} للقراية الجديدة، وnull للقديمة.
 * وقت القراية ممكن يكون بساعة الموبايل أو بساعة القمر الصناعي، وساعة الموبايل ممكن تكون غلط. فالقراية جديدة لو وقتها قريب من
 * ساعة الموبايل أو من الوقت الحقيقي (وقت السيرفر)، أو لو وقتها ماشي مع اللي قبلها بنفس سرعة الساعة. القديمة فعلًا بتبقى بعيدة عن الاتنين.
 */
function attPosCheck() {
  var prev = null;
  return function (p) {
    var now = Date.now(), ts = +p.timestamp || now, age = now - ts, was = prev;
    prev = { ts: ts, now: now };
    var live = was && now - was.now >= 500 && ts > was.ts && Math.abs((ts - was.ts) - (now - was.now)) <= 3000;
    var near = age >= 0 && age <= ATT_POS_OLD;
    if (!attPosNew(age) && !live) return null;
    return { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy), at: near ? ts : now, t: attTick() - (near ? age : 0), age: age, live: !!live };
  };
}
/** مكان الموبايل: الـ GPS لحد 30 ثانية (12 لو لقى مكان)، ولو ما لقاش خالص، المكان من الواي فاي والشبكة. الاتنين بيطلبوا قراية جديدة (maximumAge 0). الخطأ فيه why للتسجيل. */
function attGetPos() {
  if (MOCK) {
    var q = new URLSearchParams(location.search), m = AttMock.db(), s = m.sites[0] || { lat: 31.2, lng: 29.9 };
    return Promise.resolve({ lat: +(q.get('lat') || +s.lat + 0.0003), lng: +(q.get('lng') || +s.lng + 0.0003), acc: +(q.get('acc') || 12), at: Date.now() });
  }
  var no = function (msg, why, pos) { var e = new Error(msg); e.why = why; e.pos = pos; return e; };
  if (!navigator.geolocation) return Promise.reject(no('الموبايل ده مش بيدعم تحديد الموقع.', 'nogps'));
  var NOFIX = 'ما قدرتش أحدد مكانك.\n\nاتأكد إن الـ GPS (Location) شغال، وشغّل «دقة الموقع من جوجل» (Google Location Accuracy) من إعدادات الموقع في الموبايل.\nافتح Google Maps واستنى لحد ما النقطة الزرقا تظهر، وبعدين جرّب تاني.';
  var OLD = 'الموبايل بعت مكان قديم محفوظ عنده، مش مكانك دلوقتي.\n\nافتح Google Maps واستنى لحد ما النقطة الزرقا تيجي على مكانك، واتأكد إن ساعة الموبايل مظبوطة (الوقت التلقائي)، وبعدين جرّب تاني.';
  var DENIED = 'الآب مش مسموح له يعرف مكانك.\n\nآيفون: الإعدادات ← الخصوصية والأمان ← خدمات الموقع ← شغّلها، وبعدين «مواقع Safari» ← «أثناء الاستخدام».\nأندرويد: اسمح للموقع لما Chrome يسأل، أو من إعدادات Chrome ← إعدادات المواقع ← الموقع.';
  // 1) الـ GPS: بنقف أول ما الدقة توصل 25 متر، أو بعد 12 ثانية لو فيه مكان، ولو مفيش أي مكان بنستنى لحد 30 ثانية
  return new Promise(function (resolve, reject) {
    var best = null, id, t1, t2, check = attPosCheck();
    function finish() { navigator.geolocation.clearWatch(id); clearTimeout(t1); clearTimeout(t2); resolve(best); }
    id = navigator.geolocation.watchPosition(function (p) {
      var r = check(p); if (!r) return;
      if (!best || p.coords.accuracy < best.acc) best = r;
      if (p.coords.accuracy <= 25) finish();
    }, function (err) {
      if (err.code === 1) { navigator.geolocation.clearWatch(id); clearTimeout(t1); clearTimeout(t2); reject(no(DENIED, 'nogps')); }
      else finish();
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    t1 = setTimeout(function () { if (best) finish(); }, 12000);
    t2 = setTimeout(finish, 30000);
  }).then(function (best) {
    if (best) return best;
    // 2) الـ GPS ما لقاش حاجة (جوه مبنى غالبًا): المكان من الواي فاي والشبكة. السيرفر بيرفض لو الدقة أسوأ من حد الموقع.
    return new Promise(function (resolve, reject) {
      navigator.geolocation.getCurrentPosition(function (p) {
        var r = attPosCheck()(p); if (r) resolve(r); else reject(no(OLD, 'old', { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }));
      }, function (err) { reject(no(err.code === 1 ? DENIED : NOFIX, 'nogps')); }, { enableHighAccuracy: false, maximumAge: 0, timeout: 15000 });
    });
  });
}

// ================= الحالة =================
var A = { me: null, admin: null, day: null, dayDate: '', rep: null, repFrom: '', repTo: '', repDetail: false, empF: { q: '', dept: '', proj: '' }, edit: null, bulk: false, pos: null, open: {} };
function openAtt() { S.view = 'att'; A.me = null; render(); }

// ---------- آخر رد محفوظ (المسار الخفيف) ----------
// زرار البصمة بيظهر على طول من آخر رد me على الموبايل ده، والرد الجديد بييجي في الخلفية. السيرفر هو اللي بيحكم على كل بصمة زي ما هو.
// A.stale = المعروض محفوظ، A.next = الرد الجديد وصل ومستني الكاميرا أو البصمة تخلص. ME_N بيزيد مع كل بصمة: رد me اتطلب قبلها ما بيتاخدش.
var ME_KEY = 'hc_me', ME_N = 0, ATT_PICK = false, ATT_SENDING = false, ATT_TOUCH = 0;
function attKeepMe(me, n) {
  var s = SB.session(); if (!s || n !== ME_N) return;
  // طلبات الإجازة وأسبابها والرصيد ما بيتحفظوش: الشاشة دي مش بتعرضهم، وتبويب الإجازات بيستنى السيرفر
  try { if (me && me.email && me.email === String(s.email || '').toLowerCase()) localStorage.setItem(ME_KEY, JSON.stringify({ dev: attDevId(), at: Date.now(), me: Object.assign({}, me, { leaves: undefined, balance: undefined }) })); else localStorage.removeItem(ME_KEY); }
  catch (e) { try { localStorage.removeItem(ME_KEY); } catch (x) { } }
}
/** البصمة اتبعتت أو الموبايل اترفض: المحفوظ ما بقاش صح. (تسجيل الخروج بيمسحه في sb.js) */
function attDropMe() { ME_N++; try { localStorage.removeItem(ME_KEY); } catch (e) { } }
/**
 * المحفوظ لو ينفع يتعرض، وإلا null (بنستنى السيرفر): نفس الحساب ونفس الموبايل، وموظف مطلوب منه البصمة وموبايله مقبول.
 * نفس اليوم: زي ما هو. اليوم اللي بعده على طول: «تسجيل حضور» بس لو إمبارح انتهى بانصراف ومالوش شيفت مسائي. غير كده null.
 * اليوم بيتحسب من وقت السيرفر المحفوظ والوقت اللي عدّى، مش من تاريخ الموبايل.
 */
function attSavedMe() {
  var s = SB.session(), o = null;
  if (MOCK || !s) return null;
  try { o = JSON.parse(localStorage.getItem(ME_KEY)); } catch (e) { }
  var me = o && o.me, n = me && me.now, gone = o ? (Date.now() - o.at) / 60000 : -1;
  if (o && !(gone < 2880)) { try { localStorage.removeItem(ME_KEY); } catch (e) { } return null; } // عدّى يومين: ما بقاش ينفع يتعرض، فبيتمسح
  if (!n || !(gone >= 0) || me.email !== String(s.email || '').toLowerCase() || o.dev !== attDevId()) return null;
  if (!me.employee || me.exempt || me.devState !== 'ok') return null;
  var mins = Math.floor(n.mins + gone), day = Math.floor(mins / 1440), today = me.today || [], last = today[today.length - 1], night = me.shift === 'night' || !!me.month && me.month.shift === 'night';
  var now = { date: attDateAdd(n.date, day), mins: mins % 1440, time: attHHMM(mins % 1440) };
  if (me.last && now.date > me.last) return null;
  if (!day) {
    // 6 الصبح و12 الضهر بيبدّلوا يوم الشيفت لو المعروض تبع إمبارح
    var turn = [ATT_OUT_LATE, 720].some(function (b) { return n.mins < b && mins >= b; });
    return turn && (night || me.lateOpen || today.some(function (r) { return r.date !== n.date; })) ? null : Object.assign({}, me, { now: now });
  }
  if (day !== 1 || night || !last || last.type !== 'out' || last.date !== n.date) return null;
  return Object.assign({}, me, { now: now, today: [], lateOpen: false, month: now.date.slice(0, 7) === n.date.slice(0, 7) ? me.month : null });
}
/** الكاميرا مفتوحة أو البصمة بتتبعت: ما نرسمش الزرار من جديد، علشان الصورة ما تضيعش. */
function attHands() { return !!CAM || ATT_PICK || ATT_SENDING; }
/** سطر صغير تحت، من غير ما يحرّك الزرار. */
function attNote(k) {
  var el = $('attNote'), app = $('app'); if (el) el.remove();
  if (!k || S.view !== 'att') return;
  el = document.createElement('div'); el.id = 'attNote'; el.className = 'alert ' + (k === 'err' ? 'warn' : 'ok'); el.setAttribute('role', 'status');
  el.style.cssText = 'position:fixed;inset-inline:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:3;margin:0 auto;max-width:420px;text-align:center';
  el.innerHTML = k === 'wait' ? '<span>بحدّث بياناتك…</span>' : k === 'err' ? '<span>ما قدرتش أحدّث بياناتك. المعروض آخر حاجة محفوظة.</span> <button class="btn ghost small" onclick="attAgain()">جرّب تاني</button>'
    : '<span>بياناتك اتحدّثت.</span> <button class="btn ghost small" onclick="ATT_PICK=false;attSettle()">اعرضها</button>';
  app.appendChild(el);
}
/** الرد الجديد وصل. n = ME_N وقت ما اتطلب. */
function attFresh(me, n) { if (!A.stale || n !== ME_N) return; A.next = me; attSettle(); }
function attSettle() {
  if (!A.next) return;
  if (attHands()) return attNote('ready');
  if (Date.now() - ATT_TOUCH < 700) { setTimeout(attSettle, 700); return; } // صباعه على الشاشة دلوقتي
  var was = A.me, me = A.next; A.next = null; A.stale = false; A.me = me;
  if (S.view !== 'att') return;
  attNote();
  if (!$('attBody') || me.role === 'admin' && (!me.employee || me.exempt) || !was || was.pendingLeaves !== me.pendingLeaves || attMeHtml(was) !== attMeHtml(me)) attRR();
}
function attFreshErr(e) {
  if (!A.stale) return;
  if (/^AUTH:/.test(e && e.message) && !attHands()) return fail(e);
  attNote('err');
}
function attAgain() { var n = ME_N; attNote('wait'); return attOnce('me', true).then(function (r) { attFresh(r, n); }).catch(attFreshErr); }
document.addEventListener('pointerdown', function () { ATT_TOUCH = Date.now(); }, true);
document.addEventListener('click', function (e) { if (e.target.matches && e.target.matches('#attBody input[type=file]')) ATT_PICK = true; }, true);
document.addEventListener('cancel', function (e) { if (ATT_PICK && e.target.type === 'file') { ATT_PICK = false; attSettle(); } }, true);
/** طلب واحد بس لنفس البيانات: لو فيه طلب لسه ماشي، الشاشات كلها بتستنى نفسه (السيرفر بيمشّي الطلبات ورا بعض). */
var ATT_WAIT = {};
function attOnce(action, again, full) {
  // شاشة الحضور الخفيفة: «me» بيرجّع النهارده بس (lite). الشهر والإجازات والرصيد بيتطلبوا لما تفتحهم. السيرفر القديم بيرجّع كله زي الأول
  // نفس المفتاح (ATT_WAIT.me) للخفيف والكامل: البصمة بتستنى رد «me» ده علشان وقت السيرفر. الكامل بيتطلب بـ again بس
  var lite = action === 'me' && window.ATT_LITE && !full, key = action;
  var who = (SB.session() || {}).access || Auth.token() || '', w = ATT_WAIT[key];
  if (w && w.who === who && !again) return w.p;
  w = ATT_WAIT[key] = { who: who };
  var end = function () { if (ATT_WAIT[key] === w) ATT_WAIT[key] = null; };
  w.p = ATT.call(action, lite ? { lite: 1 } : undefined).then(function (r) { end(); return r; }, function (e) { end(); throw e; });
  return w.p;
}
/** «الشهر ده» في شاشة الحضور الخفيفة: بيتحمّل لما يدوس عليه بس. */
function attMonthOpen() {
  busy('بحمّل الشهر…');
  attOnce('me', true, true).then(function (r) { done(); A.me = r; if (S.view === 'att') renderAtt(); }).catch(fail);
}
/** مدير في الموارد البشرية؟ من بيانات الحساب على طول (نفس قاعدة السيرفر) من غير ما نستنى سيرفر الحضور. */
/** جزء من شغل الموارد البشرية (شاشة «صلاحيات الإدارات»): att fix leave dev site set file docs work asset adv hire post. n = 1 يشوف، 2 يشوف ويسجّل.
 * المستويات من حساب الشركة (my_profile). لو السيرفر لسه القديم ما بيبعتهاش: مدير الموارد البشرية معاه الكل والباقي مفيش. */
function hrP(k, n) {
  if (typeof isSuper === 'function' && isSuper()) return true;
  var h = PROF && PROF.hr !== undefined ? PROF.hr : A.me && A.me.hr;
  return h ? (+h[k] || 0) >= (n || 1) : hrAdmin();
}
/** الشاشة دي (من HR_VIEWS) مفتوحة للحساب ده؟ */
function hrView(v) {
  return v === 'hrpay' ? hrAdmin() && hrP('att') : v === 'hrfix' ? hrP('fix') : v === 'hremps' ? hrP('file') || hrP('set') : v === 'hrdev' ? hrP('dev') || hrAdmin() && pcBoss() : v === 'hrsites' ? hrP('site') : v === 'hrset' ? hrP('set') : hrP('att');
}
function hrAdmin() { return A.me ? A.me.role === 'admin' : isSuper() || adminDepts().indexOf('hr') >= 0; }
function attLoadMe(again) {
  busy('بحمّل بياناتك…');
  var v = S.view; // رجع لشاشة تانية قبل ما الرد يوصل: ما نرسمش فوقها
  return attOnce('me', again).then(function (me) { A.me = me; A.stale = false; A.next = null; done(); if (S.view === v) renderAtt(); }).catch(fail);
}
function attRR() { var y = window.scrollY; renderAtt(); window.scrollTo(0, y); }
function fmtDayAr(d) { var p = d.split('-'); return ATT_DOW[attDow(d)] + ' ' + (+p[2]) + '/' + (+p[1]); }
function minsAr(m) { m = Math.round(m || 0); if (!m) return '—'; var h = Math.floor(m / 60), r = m % 60; return (h ? h + ' س' : '') + (h && r ? ' و ' : '') + (r ? r + ' د' : ''); }

// ================= الشاشة =================
/** شاشات الحضور جوه الموارد البشرية (للمديرين). «الحضور والانصراف» في الرئيسية بيسجّل حضور الموظف نفسه بس. */
var HR_VIEWS = {
  hrday: { ic: '📍', title: 'كشفات الحضور والانصراف', fn: function () { attToday(); } },
  hrsheet: { ic: '📄', title: 'كشفات الحضور والانصراف', sub: true, fn: function () { attSheets(); } }, // تبويب جوه hrday
  hrpay: { ic: '💰', title: 'كشفات الحضور والانصراف', sub: true, fn: function () { attPay(); } }, // payroll.js
  hrfix: { ic: '🕔', title: 'كشفات الحضور والانصراف', sub: true, fn: function () { attFixes(); } }, // تبويب جوه hrday: تصحيح الانصراف
  hremps: { ic: '🗂', title: 'إدارة ملفات الموظفين والعمالة', fn: function () { attEmps(); } },
  hrdev: { ic: '📱', title: 'إدارة ملفات الموظفين والعمالة', sub: true, fn: function () { attDevReqs(); } }, // تبويب جوه hremps
  hrrep: { ic: '📊', title: 'التقارير', fn: function () { hrReports(); } },
  hrsites: { ic: '🏗', title: 'مواقع الشركة', fn: function () { attSites(); } },
  hrset: { ic: '⚙️', title: 'الإعدادات', fn: function () { attSettingsTab(); } }
};
function openHrView(v) { S.view = v; A.edit = null; A.bulk = false; A.day = null; A.dayDate = ''; render(); }
function renderAtt() {
  if (!A.me) { A.pos = null; $('app').innerHTML = ''; return attLoadMe(); } // الشاشة بتتفتح من جديد: المكان القديم ما يفضلش
  var admin = A.me.role === 'admin';
  // مدير مش بيسجّل بصمة: يفتح له حضور النهارده على طول
  if (S.view === 'att' && admin && hrP('att') && (!A.me.employee || A.me.exempt)) { S.from = 'home'; return openHrView('hrday'); }
  if (S.view !== 'att' && !hrView(S.view)) { $('app').innerHTML = '<div class="empty">الصفحة دي مش من صلاحياتك في الموارد البشرية.</div>'; return; }
  if (S.view !== 'att' && !A.admin) { $('app').innerHTML = ''; return attLoadAdmin(); }
  $('app').innerHTML = '<div id="attBody"></div>';
  if (S.view === 'att') attMe(); else if (HR_VIEWS[S.view]) HR_VIEWS[S.view].fn();
}
function attLoadAdmin() {
  busy('بحمّل بيانات الإدارة…');
  attOnce('admin').then(function (d) { A.admin = d; done(); renderAtt(); }).catch(fail);
}

// ---------- تسجيلي (الموظف) ----------
function attMe() { $('attBody').innerHTML = attMeHtml(A.me); }
function attMeHtml(me) {
  var today = me.today || [], last = today[today.length - 1], isIn = last && last.type === 'in';
  var h = '<div class="card"><div class="row"><div class="grow"><h2>' + esc(me.name || me.email) + '</h2><div class="muted" dir="ltr" style="text-align:right">' + esc(me.email) + '</div></div>' +
    '<span class="chip">' + fmtDayAr(me.now.date) + '</span></div>';
  if (me.exempt) {
    h += '<div class="alert ok">إنت معفي من البصمة، فمش مطلوب منك تسجّل حضور أو انصراف.</div></div>';
    return h;
  }
  if (!me.employee) {
    h += '<div class="alert warn">إيميلك مش متسجل كموظف في نظام الحضور. ابعت الإيميل ده للإدارة علشان تضيفك.' + (me.role === 'admin' ? '<br>(إنت مدير: لو عايز تسجّل حضورك إنت كمان، ضيف نفسك من «إدارة ملفات الموظفين والعمالة».)' : '') + '</div></div>';
    return h;
  }
  if (me.devState && me.devState !== 'ok') {
    h += '<div class="alert warn">' + (me.devState === 'shared' ? 'الجهاز ده مسجّل باسم موظف تاني، فما ينفعش تبصم منه.' : me.devState === 'pc' ? '🖥 الكمبيوتر ده مربوط بحسابك من غير تسجيل حضور. سجّل حضورك وانصرافك من موبايلك.' : 'البصمة من جهازك المسجّل بس. شاشات الإدارة شغالة عادي من هنا.') + '</div></div>';
    return h;
  }
  h += '<div class="att-status ' + (isIn ? 'in' : '') + '">' + (isIn
    ? '✅ حاضر من <b>' + last.time + '</b> في «' + esc(last.siteName) + '»'
    : last ? '👋 انصرفت <b>' + last.time + '</b> من «' + esc(last.siteName) + '»' : '⏰ لسه ما سجّلتش حضور النهارده') + '</div>';
  var type = isIn ? 'out' : 'in';
  h += '<label class="btn block big att-btn ' + type + '">📸 ' + (isIn ? 'تسجيل انصراف' : 'تسجيل حضور') +
    '<input type="file" accept="image/*" capture="user" class="hide" onchange="attPunch(\'' + type + '\', this)"></label>' + camBtn(type) +
    (me.lateOpen ? '<div class="alert warn"><span>يوم إمبارح لسه من غير انصراف. لو لسه مخلّص شغله، سجّل الانصراف. لو نسيته وإنت بادئ يوم جديد، سجّل حضور يوم جديد.</span></div><label class="btn secondary block">📸 <span>تسجيل حضور يوم جديد</span><input type="file" accept="image/*" capture="user" class="hide" onchange="attPunch(\'in\', this)"></label>' + camBtn('in') : '') +
    '<div class="muted">هيتفتح الكاميرا الأمامية علشان صورة سيلفي، وبعدين الآب هيحدد مكانك. لازم تكون جوه أي موقع من مواقع الشركة وتكون شغّلت الـ GPS.</div>' +
    (attHoliday(me.settings, me.now.date) ? '<div class="alert ok" style="margin-top:8px">🌴 <span>النهارده إجازة رسمية</span>: <b class="nt">' + esc(attHoliday(me.settings, me.now.date)) + '</b></div>' : '') +
    '<div class="muted" style="margin-top:4px">المواعيد: ' + esc(me.settings.start) + ' ← ' + esc(me.settings.end) + ' · السماح ' + me.settings.grace + ' دقيقة</div></div>';

  h += '<div class="card" id="attSites">' + attSitesCard() + '</div>';

  if (today.length) {
    h += '<div class="card"><h3>النهارده</h3>' + today.map(function (r) {
      return '<div class="row" style="padding:5px 0"><span class="chip ' + (r.type === 'in' ? 'stage-after' : 'stage-before') + '">' + (r.type === 'in' ? 'حضور' : 'انصراف') + '</span>' +
        '<b>' + r.time + '</b><span class="grow muted">' + esc(r.siteName) + '</span>' + (r.late ? '<span class="chip stage-during">تأخير ' + minsAr(r.late) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  var m = me.month;
  if (!m && me.lite && me.employee) h += '<div class="card"><button class="btn ghost block" onclick="attMonthOpen()">📅 الشهر ده: أيام الحضور والغياب والتأخير</button></div>';
  if (m) {
    h += '<div class="card"><h3>الشهر ده</h3><div class="rep-stats"><div><b>' + m.present + '</b>يوم حضور</div><div><b>' + m.absent + '</b>غياب</div><div><b>' + m.lateDays + '</b>أيام تأخير</div><div><b>' + minsAr(m.mins).replace(' و ', '<br>') + '</b>ساعات</div></div>' +
      (me.now.date >= ATT_RULES_FROM ? '<div class="muted" style="margin-top:6px">فترة السماح: استخدمت <b>' + (m.graceUsed || 0) + '</b> من ' + ATT_GRACE_MAX + ' مرات الشهر ده' + (m.viol ? ' · <span style="color:var(--err)">مخالفات التأخير: <b>' + m.viol + '</b> (' + LATE_STEPS[Math.min(4, m.viol)] + ')</span>' : '') + '</div>' : '') + attForgotLine(m) +
      '<div class="table-wrap"><table><tr><th>اليوم</th><th>حضور</th><th>انصراف</th><th>ساعات</th><th></th></tr>' +
      m.days.slice().reverse().map(function (d) {
        return '<tr><td>' + fmtDayAr(d.date) + '</td><td>' + (d.firstIn || '—') + '</td><td>' + (d.lastOut || (d.open ? '…' : '—')) + '</td><td>' + minsAr(d.mins) + '</td><td>' +
          (d.leave ? '<span class="chip stage-before">' + attDayLeave(d) + '</span>' : d.holiday && !d.present ? '<span class="chip stage-before">إجازة رسمية</span>' : d.weekend && !d.present ? '<span class="muted">إجازة</span>' : d.absent ? '<span class="chip stage-during">غياب</span>' : '') + (d.late ?'<span class="chip stage-during">تأخير ' + minsAr(d.late) + '</span>' : '') +
          (d.missingOut ? '<span class="chip stage-during">ما سجّلش انصراف</span>' : d.fixed ? '<span class="chip">الانصراف اتصحّح</span>' : '') + '</td></tr>';
      }).join('') + '</table></div></div>';
  }
  return h;
}
/** نسيان الانصراف الشهر ده (السيرفر القديم ما بيرجّعش العدد). */
function attForgotLine(m) {
  return m.forgot ? '<div class="muted" style="margin-top:6px"><span>نسيت تسجيل الانصراف</span> <b>' + m.forgot + '</b> <span>مرة الشهر ده. أول</span> ' + ATT_OUT_FREE + ' <span>مرات من غير خصم، وبعدها كل مرة بيوم من الراتب.</span>' + (m.forgotCut ? ' <span style="color:var(--err)"><span>الخصم:</span> <b>' + attDaysAr(m.forgotCut) + '</b></span>' : '') + '</div>' : '';
}
/** اسم إجازة اليوم للعرض، ومعاه المأمورية لو النص التاني مأمورية. */
function attBackLabel(d) { return d.backHalf ? 'نص إجازة وحضر اليوم كله' : 'حضر يوم إجازته'; }
function attDayLeave(d) { return attLeaveName(d.leave, d.half) + (d.mission ? ' + مأمورية' : ''); }
/** أسوأ دقة مقبولة (متر): نفس حد السيرفر من الإعدادات. */
function attMaxAcc() { return A.me && A.me.settings && +A.me.settings.maxAcc || ATT_DEFAULTS.maxAcc; }
function attPosTime(p) { var d = new Date(p.at); return attHHMM(d.getHours() * 60 + d.getMinutes()); }
/** كارت المواقع في «تسجيلي». المسافة بتتعرض لو الدقة مقبولة بس، علشان قراية ضعيفة ما تقولش «بعيد» لحد واقف في الموقع. */
function attSitesCard() {
  var pos = A.pos, sure = pos && pos.acc <= attMaxAcc(), sites = A.me.sites;
  return '<div class="row"><h3 class="grow">📍 مواقع الشركة</h3><button class="btn ghost small" onclick="attWhere()">أنا فين؟</button></div>' +
    (pos && !sure ? '<div class="alert warn"><b>مكانك مش محدد بدقة كفاية</b><br><span>الدقة ±' + pos.acc + ' متر، والمطلوب ' + attMaxAcc() + ' أو أقل، فمش هينفع نحسب المسافة.</span><br><span>شغّل الـ GPS و«الموقع الدقيق»، واطلع في مكان مفتوح، واستنى دقيقة، ودوس «أنا فين؟» تاني.</span></div>' : '') +
    (sites.length ? sites.map(function (s) {
      var d = sure && attOkLL(s.lat, s.lng) ? attDistance(pos.lat, pos.lng, s.lat, s.lng) : null;
      return '<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><b class="grow">' + esc(s.name) + '</b>' +
        (d == null ? '<span class="muted">النطاق ' + s.radius + ' م</span>' : '<span class="chip ' + (d <= s.radius ? 'stage-after' : 'stage-during') + '">' + (d <= s.radius ? 'جوه النطاق' : 'بعيد') + ' · ' + d + ' م</span>') + '</div>';
    }).join('') : '<div class="muted">لسه مفيش مواقع متسجلة للشركة — كلّم الإدارة.</div>') +
    (pos ? '<div class="muted" style="margin-top:6px"><span>دقة القراية: ±' + pos.acc + ' م</span> · <span>وقت القراية: ' + attPosTime(pos) + '</span></div>' : '');
}
/** بيرسم كارت المواقع بس: باقي الشاشة فيها زرار الكاميرا، ورسمها من جديد ممكن يضيّع الصورة. */
function attSitesDraw() { var el = $('attSites'); if (el && A.me) el.innerHTML = attSitesCard(); }
function attWhere() {
  A.pos = null; busy('بحدد مكانك…');
  attGetPos().then(function (p) { A.pos = p; done(); attSitesDraw(); if (p.acc >= ATT_COARSE) alert(attCoarseMsg(p.acc)); }).catch(function (e) { done(); attSitesDraw(); alert(e.message); });
}
// رجع للتطبيق والشاشة لسه مفتوحة: مكان من أكتر من دقيقة ما يفضلش معروض
document.addEventListener('visibilitychange', function () {
  if (!document.hidden && A.pos && attPosAge(A.pos) > ATT_POS_USE) { A.pos = null; attSitesDraw(); }
});
/** دقة 1000 متر أو أكتر = الموبايل مدّي المتصفح «الموقع التقريبي» (أندرويد بيدّي ±2000 متر). */
var ATT_COARSE = 1000;
function attCoarseMsg(acc) {
  return 'الموبايل مدّي التطبيق مكانك بالتقريب بس (±' + acc + ' متر)، والمطلوب 100 متر أو أقل.\n\nشغّل «الموقع الدقيق»:\n' +
    'أندرويد: الإعدادات ← التطبيقات ← Chrome ← الأذونات ← الموقع ← «السماح أثناء الاستخدام» وشغّل «استخدام الموقع الدقيق».\n' +
    'آيفون: الإعدادات ← الخصوصية والأمان ← خدمات الموقع ← Safari (أو مواقع Safari) ← شغّل «الموقع الدقيق».\n\nواتأكد إن الـ GPS شغال، وجرّب «أنا فين؟» الأول.';
}
// ---------- مقارنة الوش ----------
// السيرفر بيقارن السيلفي بالصورة المرجعية للموظف (Amazon Rekognition). مفيش أي فحص تقيل على الموبايل.
var ATT_POS_USE = 60000; // قراية عمرها أكتر من كده بناخد بدلها واحدة جديدة قبل ما نبعت
var ATT_POS_KEEP = 180000; // لو الجديدة ما نفعتش: الأولى تتبعت لحد العمر ده بس
var ATT_OUT = /برّه نطاق الموقع/; // رسالة السيرفر لما يكون برّه النطاق
/** برّه النطاق بحساب الموبايل؟ (السيرفر هو اللي بيحكم، ده بس علشان ناخد قراية تانية قبل ما نبعت) */
function attLooksOut(pos) { var near = attPosNear(pos); return !!near && !near.inside; }
function attPosNear(pos) { return pos.acc <= attMaxAcc() && A.me ? attNearest(A.me.sites || [], pos.lat, pos.lng) : null; }
/** تجهيز الصورة خد وقت: قراية جديدة. لو فشلت أو دقتها أسوأ من الحد، بنكمّل بالأولى لو دقتها مقبولة وجوه الموقع وما عدّاش عليها 3 دقايق. */
function attPosFresh(pos) {
  var near = attPosNear(pos), ok = !!near && near.inside, use = function () { return ok && attPosAge(pos) <= ATT_POS_KEEP; };
  var p = attGetPos().then(function (n) { return n.acc <= attMaxAcc() || !use() ? n : pos; }, function (e) { if (use()) return pos; throw e; });
  if (!use()) return p;
  return Promise.race([p, new Promise(function (res) { setTimeout(function () { res(pos); }, Math.max(0, ATT_POS_KEEP - attPosAge(pos) - 2000)); })]); // الأولى قربت تعدّي الـ 3 دقايق
}
/** قراية جديدة مرة واحدة. لو ما نفعتش أو دقتها ضعيفة، بنكمّل بالأولى. */
function attPosAgain(pos) {
  busy('أول قراية طلعت برّه النطاق. باخد قراية تانية للتأكيد…');
  return attGetPos().then(function (p) { return p.acc <= attMaxAcc() ? p : pos; }, function () { return pos; });
}
/** الموبايل هو اللي رفض (مكان قديم، مفيش GPS، مكان تقريبي): بيتسجّل في «محاولات مرفوضة». السيرفر القديم بيتجاهله، وأي عطل هنا ما بيبانش للموظف. */
function attTellRefused(type, e) {
  var p = e.pos; ATT.call('punchRefused', { type: type, why: e.why, pos: p ? { lat: p.lat, lng: p.lng, acc: p.acc } : null }).catch(function () { });
}
/**
 * المسار الخفيف (light.html) بيبدأ يحدد المكان أول ما شاشة الحضور تفتح، بنفس attGetPos وشروطها.
 * القراية دي بتتاخد للبصمة مرة واحدة، ولو دقتها مقبولة وعمرها دقيقة أو أقل بس. غير كده قراية جديدة زي العادي.
 * وممكن تكون اتاخدت قبل ما وقت السيرفر يوصل، فبتتفحص تاني بيه (attEarlyOk). ولو وقت السيرفر لسه مش معروف ما بتتاخدش.
 */
var ATT_EARLY = null;
function attEarlyOk(p) { return !!p && !!ATT_CLOCK && (p.live || attPosNew(p.age)) && p.acc <= attMaxAcc() && attPosAge(p) <= ATT_POS_USE; }
function attPosEarly() {
  var w = ATT_EARLY;
  if (w && (w.end ? attEarlyOk(w.pos) && attPosAge(w.pos) <= ATT_POS_OLD : attTick() - w.t < 50000)) return;
  w = ATT_EARLY = { t: attTick(), end: false, pos: null };
  w.p = attGetPos().then(function (p) { w.end = true; return (w.pos = p); }, function () { w.end = true; return null; });
}
function attPunchPos() {
  var w = ATT_EARLY, ok = attEarlyOk;
  ATT_EARLY = null;
  if (w && ok(w.pos)) return Promise.resolve(w.pos);
  var now = attGetPos();
  if (!w || w.end) return now;
  return new Promise(function (res, rej) { w.p.then(function (p) { if (ok(p)) res(p); }); now.then(res, rej); });
}
/**
 * الزرار بيظهر من المحفوظ قبل أي رد، فالقراية ممكن تكون اتفحصت بساعة الموبايل بس. قبل ما نبعت بنفحصها بوقت السيرفر:
 * لو لسه ما وصلش بنستنى رد me لحد 10 ثواني. طلعت قديمة: قراية جديدة. ولو وقت السيرفر ما اتعرفش خالص، القراية البعيدة عن ساعة الموبايل ما بتتبعتش.
 */
function attPosSure(pos) {
  if (pos.age == null || pos.live) return Promise.resolve(pos);
  var w = ATT_WAIT.me, wait = ATT_CLOCK || !w ? Promise.resolve() : Promise.race([w.p.catch(function () { }), new Promise(function (r) { setTimeout(r, 10000); })]);
  return wait.then(function () {
    if (ATT_CLOCK) return attPosNew(pos.age) ? pos : attGetPos();
    if (Math.abs(pos.age) <= ATT_POS_OLD) return pos;
    throw new Error('ما قدرتش أتأكد إن مكانك جديد، لأن السيرفر لسه ما ردّش. استنى شوية وجرّب تاني.');
  });
}
function attPunch(type, input) {
  var file = input.files && input.files[0];
  input.value = '';
  ATT_PICK = false;
  if (!file) return attSettle();
  ATT_SENDING = true;
  var selfie, again = false, used = null;
  function send(pos) {
    if (attPosAge(pos) > ATT_POS_KEEP) throw new Error('مكانك اتحدد من أكتر من 3 دقايق، فما اتبعتش. جرّب تاني.');
    A.pos = used = pos;
    busy(type === 'in' ? 'بسجّل الحضور…' : 'بسجّل الانصراف…');
    attDropMe();
    return ATT.call('punch', { type: type, pos: { lat: pos.lat, lng: pos.lng, acc: pos.acc }, selfie: selfie, device: navigator.userAgent }).catch(function (e) {
      if (again || !ATT_OUT.test(e && e.message)) throw e;
      again = true; // المواقع على الموبايل قديمة، فالسيرفر هو اللي قال برّه النطاق
      return attPosAgain(pos).then(function (p) { if (p === pos) throw e; return attPosSure(p).then(send); });
    });
  }
  // المكان بيبدأ يتحدد على طول، مع تجهيز الصورة (مش بعدها)، علشان الـ GPS ياخد وقته.
  var posP = attPunchPos(); posP.catch(function () { });
  busy('بجهّز الصورة…');
  compressImage(file, 640, 0.7).then(function (img) {
    selfie = img.data;
  }).then(function () {
    busy('بحدد مكانك… (ممكن ياخد لحد 30 ثانية)');
    return posP;
  }).then(function (pos) {
    return attPosAge(pos) > ATT_POS_USE ? attPosFresh(pos) : pos;
  }).then(function (pos) {
    if (pos.acc >= ATT_COARSE) throw Object.assign(new Error(attCoarseMsg(pos.acc)), { why: 'coarse', pos: pos });
    if (!attLooksOut(pos)) return pos;
    again = true;
    return attPosAgain(pos);
  }).then(attPosSure).then(send).then(function (r) {
    ATT_SENDING = false; done();
    toast('✔ اتسجّل ' + (type === 'in' ? 'الحضور' : 'الانصراف') + ' ' + r.time + ' — ' + r.siteName + (r.late ? ' (تأخير ' + minsAr(r.late) + ')' : ''), 5000);
    return attLoadMe(true);
  }).catch(function (e) {
    ATT_SENDING = false; done();
    var msg = e && e.message || String(e);
    if (/^AUTH:/.test(msg)) return fail(e);
    if (e && e.unsure) { A.next = null; A.stale = true; alert('البصمة لسه ما اتأكدتش:\n' + msg); return attAgain(); } // الشاشة بتتحدّث من السيرفر
    if (used) A.next = null; // اتطلب قبل ما البصمة تتبعت
    if (A.next) setTimeout(attSettle, 0); else if (A.stale && used) attAgain();
    if (e && e.why) attTellRefused(type, e);
    if (used && ATT_OUT.test(msg)) msg += '\n\nدقة القراية: ±' + used.acc + ' متر\nوقت القراية: ' + attPosTime(used);
    alert('ما اتسجّلش:\n' + msg);
  });
}

// ---------- كاميرا من جوه التطبيق (اختياري) ----------
// لموبايلات أندرويد اللي بتقفل المتصفح وكاميرا الموبايل مفتوحة، فالسيلفي بيضيع. الزرار الأساسي زي ما هو.
// الصورة بتتبعت لـ attPunch زي أي صورة من كاميرا الموبايل: نفس التصغير والمكان ومقارنة الوش والتسجيل.
var CAM = null; // {type, pick: الزرار الأساسي اللي فوقه, st: start|live|pause|shot|err, stream, blob, url, n}
function camBtn(type) { return '<button type="button" class="btn ghost block" style="margin:8px 0" onclick="camOpen(\'' + type + '\',this.previousElementSibling)">📷 <span>صوّر من جوه التطبيق</span></button>'; }
function camOpen(type, pick) {
  if (CAM) camClose();
  CAM = { type: type, pick: pick, st: 'start', stream: null, blob: null, url: '', n: 0 };
  $('photoBox').classList.remove('hide'); document.body.style.overflow = 'hidden';
  camStart();
}
/** بيقفل الكاميرا نفسها. أي طلب كاميرا لسه ما ردّش بيتقفل أول ما يرد (n اتغيّر). */
function camStop() {
  if (!CAM) return;
  CAM.n++;
  var s = CAM.stream, v = $('camVid'); CAM.stream = null;
  if (v) { v.pause(); v.srcObject = null; }
  camKill(s);
}
function camKill(s) { if (s) s.getTracks().forEach(function (t) { t.onended = null; t.stop(); }); }
function camDrop() { if (CAM.url) URL.revokeObjectURL(CAM.url); CAM.url = ''; CAM.blob = null; }
function camClose() {
  if (!CAM) return;
  camStop(); camDrop(); CAM = null;
  $('photoBox').classList.add('hide'); $('photoBox').innerHTML = ''; document.body.style.overflow = '';
  if (A.next) setTimeout(attSettle, 0);
}
function camStart() {
  camStop(); camDrop(); CAM.st = 'start'; camDraw();
  var me = CAM, n = CAM.n, md = navigator.mediaDevices, p;
  if (!md || !md.getUserMedia) return camFail({ name: 'NoApi' });
  try { p = md.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } }); } catch (e) { return camFail(e); }
  p.then(function (s) {
    if (CAM !== me || me.n !== n) return camKill(s); // قفل الشاشة أو خرج قبل ما الكاميرا ترد
    me.stream = s;
    s.getTracks().forEach(function (t) { t.onended = function () { if (CAM === me && me.stream === s) camFail({ name: 'NotReadableError' }); }; });
    var v = $('camVid');
    v.onloadeddata = function () { if (CAM !== me || me.n !== n) return; me.st = 'live'; $('camWait').classList.add('hide'); v.classList.remove('hide'); $('camGo').disabled = false; };
    v.srcObject = s;
    var r = v.play(); if (r && r.catch) r.catch(function () { }); // autoplay بيشغّلها لوحده
  }).catch(function (e) { if (CAM === me && me.n === n) camFail(e); });
}
function camFail(e) {
  var k = e && e.name;
  camStop(); CAM.st = 'err';
  CAM.msg = k === 'NoApi' ? 'المتصفح ده مش بيدعم الكاميرا من جوه التطبيق.'
    : k === 'NotAllowedError' || k === 'SecurityError' || k === 'PermissionDeniedError' ? 'الآب مش مسموح له يفتح الكاميرا. اسمح بالكاميرا من إعدادات المتصفح، أو صوّر بكاميرا الموبايل.'
    : k === 'NotFoundError' ? 'مفيش كاميرا على الجهاز ده.' : 'الكاميرا ما اتفتحتش. ممكن يكون تطبيق تاني بيستخدمها.';
  camDraw();
}
/** بياخد كادر واحد على قد أقصى مقاس للسيلفي (640)، وبيقفل الكاميرا على طول. */
function camShot() {
  var v = $('camVid'), me = CAM;
  if (!me || me.st !== 'live' || !v || !v.videoWidth) return;
  var s = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
  c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s);
  try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); } catch (e) { return camFail(e); }
  me.st = 'shot'; camStop();
  var n = me.n;
  c.toBlob(function (b) {
    c.width = c.height = 0;
    if (CAM !== me || me.n !== n) return;
    if (!b) return camFail();
    b.name = 'selfie.jpg'; // compressImage بيقرا الاسم
    me.blob = b; me.url = URL.createObjectURL(b); camDraw();
  }, 'image/jpeg', 0.95);
}
function camUse() {
  if (!CAM || !CAM.blob) return;
  var b = CAM.blob, type = CAM.type;
  camClose(); attPunch(type, { files: [b], value: '' });
}
/** الرجوع للزرار الأساسي: كاميرا الموبايل. */
function camPhone() { var el = CAM && CAM.pick; camClose(); if (el) el.querySelector('input').click(); }
function camDraw() {
  var st = CAM.st;
  $('photoBox').innerHTML = '<div class="pv-head"><b class="grow">' + (CAM.type === 'in' ? 'تسجيل حضور' : 'تسجيل انصراف') + '</b><button class="login-x" style="position:static" onclick="camClose()" aria-label="إغلاق">✕</button></div>' +
    '<div class="stage">' + (st === 'err' ? '<div style="text-align:center;padding:0 16px">' + CAM.msg + '</div>' : CAM.blob ? '<img src="' + CAM.url + '" alt="صورة السيلفي">' :
      '<div id="camWait">بفتح الكاميرا…</div><video id="camVid" class="hide" autoplay muted playsinline style="max-width:100%;max-height:100%;transform:scaleX(-1)"></video>') + '</div>' +
    '<div class="acts">' + (st === 'err' ? '<button class="btn" onclick="camPhone()">📸 <span>افتح كاميرا الموبايل</span></button><button class="btn ghost" onclick="camStart()">جرّب تاني</button>'
      : CAM.blob ? '<button class="btn" onclick="camUse()">✔ <span>استخدم الصورة</span></button><button class="btn ghost" onclick="camStart()">صوّر تاني</button>'
      : '<button class="btn" id="camGo" disabled onclick="camShot()">📸 <span>صوّر</span></button>') +
    '<button class="btn ghost" onclick="camClose()">إلغاء</button></div>';
  if ($('camVid')) $('camVid').muted = true; // الخاصية مش بتتاخد من innerHTML في كل المتصفحات
}
// خرج من التطبيق: الكاميرا بتتقفل. رجع: بتفتح تاني. لو الصورة اتاخدت بتفضل زي ما هي.
document.addEventListener('visibilitychange', function () {
  if (!CAM) return;
  if (document.hidden) { if (CAM.st === 'start' || CAM.st === 'live') { camStop(); CAM.st = 'pause'; } } else if (CAM.st === 'pause') camStart();
});
window.addEventListener('pagehide', function () { if (CAM && (CAM.st === 'start' || CAM.st === 'live')) { camStop(); CAM.st = 'pause'; } });
document.addEventListener('keydown', function (e) { if (CAM && e.key === 'Escape') { e.stopImmediatePropagation(); camClose(); } });

