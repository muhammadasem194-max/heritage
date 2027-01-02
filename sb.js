/**
 * دخول بإيميلات الشركة — اتصال مباشر بـ Supabase (Auth + RPC) من غير مكتبات.
 * الإعدادات في config.js: supabaseUrl و supabaseKey (المفتاح العام publishable/anon — مش سري).
 */
var SB = (function () {
  var KEY = 'hc_sb';
  function cfg() { var c = window.HERITAGE_CONFIG || {}; return { url: String(c.supabaseUrl || '').replace(/\/$/, ''), key: c.supabaseKey || '' }; }
  function enabled() { if (typeof MOCK !== 'undefined' && MOCK) return true; var c = cfg(); return !!(c.url && c.key); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(s) { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else { localStorage.removeItem(KEY); localStorage.removeItem('hc_me'); try { indexedDB.deleteDatabase('tn_snap'); } catch (e) { } } /* نسخة المعاينة اللي على الموبايل (tenders-snap.js) بتتمسح مع أي خروج */ }
  function fromToken(j) {
    return { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (+j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || '' };
  }

  var ERR = {
    invalid_credentials: 'الإيميل أو الباسورد غلط.',
    email_not_confirmed: 'لسه ما أكّدتش إيميلك. افتح لينك التأكيد اللي وصلك على إيميل الشركة.',
    user_already_exists: 'الإيميل ده متسجل قبل كده. ادخل بيه، أو استخدم «نسيت الباسورد».',
    email_exists: 'الإيميل ده متسجل قبل كده. ادخل بيه، أو استخدم «نسيت الباسورد».',
    weak_password: 'الباسورد ضعيف. لازم 8 حروف على الأقل.',
    over_email_send_rate_limit: 'اتبعت إيميلات كتير في وقت قصير. استنى شوية وجرّب تاني.',
    over_request_rate_limit: 'محاولات كتير ورا بعض. استنى ربع ساعة وجرّب تاني.',
    same_password: 'الباسورد الجديد لازم يكون مختلف عن القديم.',
    otp_expired: 'اللينك ده انتهى أو اتستخدم قبل كده. اطلب لينك جديد.',
    session_not_found: 'جلسة الدخول انتهت. سجّل دخول تاني.'
  };
  function errText(j, status) {
    var code = j && (j.error_code || j.code);
    if (code && ERR[code]) return ERR[code];
    var m = j && (j.msg || j.message || j.error_description || j.error) || '';
    if (/Database error saving new user/i.test(m)) return 'ما اتسجلش: الإيميل لازم يكون إيميل الشركة، ولازم تختار قسم.';
    if (/Invalid login credentials/i.test(m)) return ERR.invalid_credentials;
    if (/Email not confirmed/i.test(m)) return ERR.email_not_confirmed;
    if (/JWT expired|invalid JWT/i.test(m) || status === 401) return 'AUTH: جلسة الدخول انتهت — سجّل دخول تاني';
    return m || ('حصلت مشكلة (' + status + ')');
  }

  function req(path, opt) {
    var c = cfg(); opt = opt || {};
    var h = { apikey: c.key, 'Content-Type': 'application/json' };
    if (opt.token) h.Authorization = 'Bearer ' + opt.token;
    return fetch(c.url + path, { method: opt.method || 'GET', headers: h, body: opt.body !== undefined ? JSON.stringify(opt.body) : undefined, signal: opt.signal })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { }
          if (!r.ok) { var e2 = new Error(errText(j, r.status)); e2.status = r.status; e2.body = j; throw e2; }
          return j;
        });
      }, function () { throw new Error('مفيش اتصال بالنت. جرّب تاني.'); });
  }
  function appUrl() { return location.origin + location.pathname; }

  // ---------- الجلسة ----------
  function session() { return load(); }
  function signedIn() { var s = load(); return !!(s && s.refresh); }
  /** توكن صالح (بيجدده لو قرّب يخلص). */
  function fresh() {
    var s = load();
    if (!s) return Promise.reject(new Error('AUTH: سجّل دخول الأول'));
    return s.exp - Date.now() > 90000 ? Promise.resolve(s.access) : renew();
  }
  /**
   * التجديد ليه مهلة ومحاولتين بس، علشان طلب من غير رد ما يوقّفش كل اللي بعده.
   * الإعادة بنفس الرمز آمنة: لو التجديد نجح على السيرفر والرد ضاع، Supabase بيرجّع نفس الرمز الجديد (supabase.com/docs/guides/auth/sessions).
   * waits: مهلة كل محاولة. الأولى 8 ثواني علشان الإعادة تلحق مدة إعادة الاستخدام (10 ثواني). ورد بطيء بعدها بيتاخد عادي، من غير تجديد تاني. gap: استنى قبل الإعادة لو النت قطع. drop: المحاولة اللي عدّت مهلتها بتتقفل بعد كده، ولو ردّت قبلها ردها بيتحفظ.
   */
  var RENEW = { waits: [8000, 24000], gap: 1000, drop: 60000 };
  /** السيرفر رفض الرمز نفسه؟ أي حاجة تانية (نت، زحمة، عطل، رد مش من سيرفر الدخول) ما بتطلّعش الموظف من حسابه. */
  function refused(e) {
    var b = e.body, t = b && typeof b === 'object' ? [b.error_code, b.error, b.msg, b.error_description].join(' ').trim() : '';
    return !!t && (e.status === 400 || (e.status === 401 || e.status === 403) && /refresh|session|grant|banned|user_not_found/i.test(t));
  }
  /** يجدد الجلسة لوحده من غير ما يسأل الموظف (طلب واحد بس مهما كان عدد اللي مستنيين). */
  var renewing = null;
  function renew() {
    if (!renewing) renewing = renewNow().then(function (t) { renewing = null; return t; }, function (e) { renewing = null; throw e; });
    return renewing;
  }
  function renewNow() {
    var s = load();
    if (!s) return Promise.reject(new Error('AUTH: سجّل دخول الأول'));
    if (MOCK) { s.exp = Date.now() + 3600000; save(s); return Promise.resolve(s.access); }
    return new Promise(function (ok, no) {
      var n = 0, live = [], timer = 0, over = false;
      function end(f, v) { if (over) return; over = true; clearTimeout(timer); f(v); }
      function drop() { live.splice(0).forEach(function (a) { a.abort(); }); }
      /** خرج، أو دخل بحساب تاني، أو اتجددت من نافذة تانية: المحفوظ هو اللي بيمشي، والرد ده ما بيتحفظش. */
      function moved() {
        var now = load();
        if (now && now.refresh === s.refresh) return false;
        drop();
        if (now) end(ok, now.access); else end(no, new Error('AUTH: سجّل دخول الأول'));
        return true;
      }
      function send() {
        if (over || moved()) return;
        var me = ++n, a = new AbortController(), kill = setTimeout(function () { a.abort(); }, RENEW.drop);
        live.push(a);
        timer = setTimeout(function () { next({ slow: true }); }, RENEW.waits[me - 1]);
        req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh }, signal: a.signal }).then(function (j) {
          clearTimeout(kill);
          if (!j || !j.access_token || !j.refresh_token) throw { status: 502 }; // رد ناقص: ما نحفظوش
          if (moved()) return;
          var f = fromToken(j); f.email = f.email || s.email; save(f); // حتى لو اتأخر عن المهلة: الطلب الجاي هيلاقيه جاهز
          drop(); end(ok, f.access);
        }).catch(function (e) {
          clearTimeout(kill);
          if (over || moved()) return;
          if (refused(e)) { save(null); drop(); return end(no, new Error('AUTH: جلسة الدخول انتهت — سجّل دخول تاني')); }
          if (me === n) { clearTimeout(timer); next(e); }
        });
      }
      function next(e) {
        if (over) return;
        if (n < RENEW.waits.length && e.status !== 429 && navigator.onLine !== false) {
          if (e.slow) return send();
          timer = setTimeout(send, RENEW.gap); return;
        }
        end(no, new Error(e.slow || e.status ? 'النت بطيء أو سيرفر الدخول مش بيرد. إنت لسه داخل بحسابك. جرّب تاني بعد شوية.' : 'مفيش اتصال بالنت. جرّب تاني.'));
      }
      send();
    });
  }

  // ---------- الدخول والتسجيل ----------
  function signIn(email, password) {
    email = String(email || '').trim().toLowerCase();
    if (MOCK) return SBMock.signIn(email, password).then(function (j) { save(fromToken(j)); });
    return req('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email, password: password } })
      .then(function (j) { save(fromToken(j)); });
  }
  function signUp(name, email, password, departments) {
    email = String(email || '').trim().toLowerCase();
    var body = { email: email, password: password, data: { full_name: String(name || '').trim(), departments: departments } };
    if (MOCK) return SBMock.signUp(body);
    return req('/auth/v1/signup?redirect_to=' + encodeURIComponent(appUrl()), { method: 'POST', body: body });
  }
  function recover(email) {
    email = String(email || '').trim().toLowerCase();
    if (MOCK) return Promise.resolve();
    return req('/auth/v1/recover?redirect_to=' + encodeURIComponent(appUrl()), { method: 'POST', body: { email: email } });
  }
  function resend(email) {
    if (MOCK) return Promise.resolve();
    return req('/auth/v1/resend?redirect_to=' + encodeURIComponent(appUrl()), { method: 'POST', body: { type: 'signup', email: String(email || '').trim().toLowerCase() } });
  }
  function setPassword(pw) {
    if (MOCK) return SBMock.setPassword(load(), pw);
    return fresh().then(function (t) { return req('/auth/v1/user', { method: 'PUT', token: t, body: { password: pw } }); });
  }
  function signOut() {
    var s = load(); save(null);
    if (!s || MOCK) return Promise.resolve();
    return req('/auth/v1/logout', { method: 'POST', token: s.access }).catch(function () { });
  }

  // ---------- قاعدة البيانات ----------
  function rpc(fn, args) {
    if (MOCK) return fresh().then(function (t) { return SBMock.rpc(t, fn, args || {}); });
    var send = function (t) { return req('/rest/v1/rpc/' + fn, { method: 'POST', token: t, body: args || {} }); };
    return fresh().then(function (t) { return send(t).catch(function (e) { if (e.status !== 401) throw e; return renew().then(send); }); });
  }
  function departments() {
    if (MOCK) return Promise.resolve(SBMock.DEPTS.filter(function (d) { return !d.hidden; }));
    return req('/rest/v1/departments?select=id,name&is_active=eq.true&order=sort');
  }
  function settings() {
    if (MOCK) return Promise.resolve({ allowed_domain: 'egyrestorer.com' });
    return req('/rest/v1/app_settings?select=key,value').then(function (rows) {
      var o = {}; (rows || []).forEach(function (r) { o[r.key] = r.value; }); return o;
    });
  }

  /** لينكات الإيميل (تأكيد / نسيت الباسورد) بترجع للآب بـ #access_token=…&refresh_token=…&type=… */
  function consumeHash() {
    var h = location.hash.replace(/^#/, '');
    if (!h || !/(refresh_token=|error_code=|error_description=)/.test(h)) return null;
    var q = new URLSearchParams(h);
    history.replaceState(null, '', location.pathname + location.search);
    if (q.get('error') || q.get('error_code')) return { error: ERR[q.get('error_code')] || q.get('error_description') || q.get('error') };
    if (!q.get('refresh_token') || !q.get('access_token')) return null;
    save({ access: q.get('access_token'), refresh: q.get('refresh_token'), exp: Date.now() + (+q.get('expires_in') || 3600) * 1000, email: '' });
    return { type: q.get('type') || '' };
  }

  return { enabled: enabled, session: session, signedIn: signedIn, fresh: fresh, renew: renew, signIn: signIn, signUp: signUp, recover: recover, resend: resend,
    setPassword: setPassword, signOut: signOut, rpc: rpc, departments: departments, settings: settings, consumeHash: consumeHash };
})();

/** أدمن أنهي أقسام بيديروا القسم ده (نفس dept_bosses في phase3_sector.sql). */
function deptBosses(id) { return id === 'techoffice' ? ['engineering', 'projects'] : id === 'restoration' || id === 'siteeng' ? [id, 'projects'] : id !== 'engineering' && isEng(id) ? [id, 'engineering'] : [id]; }

// ================= نسخة تجريبية (?mock=1) — نفس قواعد phase1.sql و phase3_sector.sql =================
var SBMock = {
  KEY: 'hc_sb_mock',
  DEPTS: [{ id: 'engineering', name: 'الإدارة الهندسية' }, { id: 'projects', name: 'قطاع المشروعات' }, { id: 'eng_heritage', name: 'قسم التراث', hidden: true }, { id: 'eng_arch', name: 'القسم المعماري', hidden: true }, { id: 'eng_tender', name: 'الدراسات والعطاءات', hidden: true }, { id: 'restoration', name: 'إدارة الترميم والصيانة' }, { id: 'siteeng', name: 'إدارة التنفيذ والإشراف' }, { id: 'techoffice', name: 'المكتب الفني' }, { id: 'hr', name: 'إدارة الموارد البشرية' }, { id: 'finance', name: 'الإدارة المالية' }, { id: 'procurement', name: 'إدارة المشتريات' }, { id: 'stores', name: 'إدارة المخازن' }, { id: 'qhse', name: 'إدارة الجودة والسلامة' }, { id: 'legal', name: 'الشؤون القانونية والعقود' }, { id: 'adminaff', name: 'الشؤون الإدارية' }, { id: 'it', name: 'تكنولوجيا المعلومات' }],
  db: function () { try { return JSON.parse(localStorage.getItem(this.KEY) || 'null') || { users: [] }; } catch (e) { return { users: [] }; } },
  put: function (d) { localStorage.setItem(this.KEY, JSON.stringify(d)); },
  wait: function (v) { return new Promise(function (r) { setTimeout(function () { r(v); }, 120); }); },
  fail: function (m) { return new Promise(function (r, j) { setTimeout(function () { j(new Error(m)); }, 120); }); },
  signUp: function (b) {
    var d = this.db();
    if (!/@egyrestorer\.com$/.test(b.email)) return this.fail('ما اتسجلش: الإيميل لازم يكون إيميل الشركة، ولازم تختار قسم.');
    if (!b.data.departments.length) return this.fail('ما اتسجلش: الإيميل لازم يكون إيميل الشركة، ولازم تختار قسم.');
    if (String(b.password).length < 8) return this.fail(SB && 'الباسورد ضعيف. لازم 8 حروف على الأقل.');
    if (d.users.some(function (u) { return u.email === b.email; })) return this.wait({});
    var first = !d.users.length;
    // في التجريبي: التأكيد بيحصل على طول (كأنه فتح اللينك)، وأول حساب بيبقى Super Admin
    d.users.push({ id: 'u' + Date.now().toString(36), email: b.email, pw: b.password, full_name: b.data.full_name || b.email.split('@')[0],
      status: first ? 'active' : 'pending', is_super_admin: first, attendance_required: true, created_at: new Date().toISOString(),
      departments: b.data.departments.map(function (x) { return { id: x, role: 'employee' }; }) });
    this.put(d); return this.wait({});
  },
  signIn: function (email, pw) {
    var u = this.db().users.filter(function (x) { return x.email === email; })[0];
    if (!u || u.pw !== pw) return this.fail('الإيميل أو الباسورد غلط.');
    return this.wait({ access_token: 'mock:' + u.id, refresh_token: 'r:' + u.id, expires_in: 3600, user: { email: u.email } });
  },
  setPassword: function (s, pw) {
    if (String(pw).length < 8) return this.fail('الباسورد ضعيف. لازم 8 حروف على الأقل.');
    var d = this.db(), id = s && s.access.slice(5);
    d.users.forEach(function (u) { if (u.id === id) u.pw = pw; }); this.put(d); return this.wait({});
  },
  /** نفس hr_me في phase30: مدير الموارد البشرية والمالك معاهم الكل، والموظف: كشوف الحضور وتصحيح الانصراف وعرض الملفات. */
  hr: function (u) {
    var r = u.is_super_admin ? 'admin' : (u.departments.filter(function (x) { return x.id === 'hr'; })[0] || {}).role, all = r === 'admin'; if (!r) return null;
    return { att: 1, fix: 2, leave: all ? 2 : 0, dev: all ? 2 : 0, site: all ? 2 : 0, set: all ? 2 : 0, file: all ? 2 : 1, docs: all ? 2 : 0, work: all ? 2 : 0, asset: all ? 2 : 0, adv: all ? 2 : 0, hire: all ? 2 : 0, post: all ? 2 : 1, head: all };
  },
  /** phase32: آخر يوم عمل بيقفل الحساب. d.exit = {id: {last, state, own, saved, ran}}. الميعاد بيتحسب وقت ما الشاشة تسأل (مفيش مهمة كل ساعة هنا). */
  exit: function (d, mid, fn, a, now) {
    var X = d.exit = d.exit || {}, find = function (id) { return d.users.filter(function (u) { return u.id === id; })[0]; }, me = find(mid), sup = me && me.status === 'active' && me.is_super_admin;
    var hrA = function (u) { return u.departments.some(function (y) { return y.id === 'hr' && y.role === 'admin'; }); }, due = function (l) { return !!l && attDateAdd(l, 1) + ' 12:00' <= now.date + ' ' + now.time; };
    var close = function (u, x) {
      if (!/^(active|suspended)$/.test(u.status) || u.is_super_admin) return false; x.was = u.status; var its = function (o) { return Object.keys(o || {}).filter(function (k) { return o[k] === u.id; }); };
      x.saved = { members: (d.members || []).filter(function (m) { return m.user === u.id; }), leads: its(d.leads), safe: its(d.safe) };
      d.members = (d.members || []).filter(function (m) { return m.user !== u.id; }); x.saved.leads.forEach(function (k) { delete d.leads[k]; }); x.saved.safe.forEach(function (k) { delete d.safe[k]; });
      u.status = 'suspended'; x.state = 'done'; x.ran = now.date; return true;
    };
    var back = function (u, x) {
      var miss = []; if (x.was !== 'suspended') u.status = 'active'; x.state = 'undone';
      x.saved.members.forEach(function (m) { var r = m.role; if (r === 'manager' && d.members.some(function (z) { return z.project === m.project && z.role === 'manager'; })) { r = 'member'; miss.push({ p: m.name, w: 'manager' }); } d.members.push(Object.assign({}, m, { role: r })); });
      [['leads', 'labor'], ['safe', 'safety']].forEach(function (z) { x.saved[z[0]].forEach(function (k) { if (d[z[0]][k]) miss.push({ p: k, w: z[1] }); else d[z[0]][k] = u.id; }); }); return miss;
    };
    if (!sup && !(me && me.status === 'active' && hrA(me))) throw new Error('آخر يوم عمل بيسجّله مدير الموارد البشرية أو المالك بس.');
    Object.keys(X).forEach(function (k) { var u = find(k); if (u && X[k].state === 'waiting' && due(X[k].last)) close(u, X[k]); });
    if (fn === 'staff_exit_list') return { on: true, rows: Object.keys(X).filter(function (k) { return X[k].state !== 'undone' && find(k); }).map(function (k) { var x = X[k], u = find(k); return { email: u.email, last: x.last, closes: attDateAdd(x.last, 1), state: x.state, active: u.status === 'active', by: '', ran: x.ran || null, failed: false }; }) };
    var t = d.users.filter(function (u) { return u.email === String(a.p_email).toLowerCase(); })[0]; if (!t) return { none: true };
    if (t.is_super_admin) { if (a.p_date) throw new Error('حساب المالك مالوش آخر يوم عمل.'); }
    else if (t.id === mid) throw new Error('ما ينفعش تسجّل آخر يوم عمل لنفسك. المالك يعملها.');
    else if (!sup && (hrA(t) || /مجلس (ال)?[إا]دارة/.test(t.job_title || ''))) throw new Error('آخر يوم عمل لمدير الموارد البشرية وأعضاء مجلس الإدارة بيسجّله المالك بس.');
    var x = X[t.id], late = due(a.p_date), own = x ? !!x.own : due(a.p_was), P = (d.members || []).filter(function (m) { return m.user === t.id; }), names = function (l) { return l.map(function (m) { return m.name; }); }, prev = x && x.state !== 'undone' ? x.last : null, miss = [], ran = false;
    if (fn === 'staff_exit_info') return { state: x ? x.state : null, on: true, active: t.status === 'active', closes: a.p_date ? attDateAdd(a.p_date, 1) : null, due: late, hold: late && own && !(x && x.state === 'done'), back: !!x && x.state === 'done' && !late, stays: !!x && x.state === 'done' && x.was === 'suspended', back_projects: x && x.state === 'done' ? names(x.saved.members) : [],
      projects: names(P), manager: names(P.filter(function (m) { return m.role === 'manager'; })), labor: names(P.filter(function (m) { return (d.leads || {})[m.project] === t.id; })), safety: names(P.filter(function (m) { return (d.safe || {})[m.project] === t.id; })), heads: t.departments.filter(function (y) { return y.role === 'admin'; }).map(function (y) { return y.name || y.id; }), assets: 0, advances: 0 };
    if (fn === 'staff_exit_approve') {
      if (!sup) throw new Error('المالك بس'); if (!x || x.state !== 'hold') throw new Error('الحساب ده مش مستني موافقتك.'); if (x.last !== a.p_date) throw new Error('التاريخ اتغيّر. حدّث الصفحة وراجعه.');
      return close(t, x);
    }
    if (a.p_date && t.hire_date && a.p_date < t.hire_date) throw new Error('آخر يوم عمل قبل تاريخ التعيين.');
    if (!x) { if (!a.p_date && !own) return { prev: null, state: null, missed: [] }; x = X[t.id] = { own: own, state: 'undone' }; }
    if (a.p_date && x.state === 'done' && late) { x.last = a.p_date; return { prev: prev, state: 'done', closed: false, on: true, missed: [] }; }
    if (x.state === 'done') miss = back(t, x);
    if (!a.p_date) { x.state = 'undone'; return { prev: prev, state: 'undone', missed: miss }; }
    x.last = a.p_date; x.state = late && own ? 'hold' : 'waiting'; if (late && !own) ran = close(t, x);
    return { prev: prev, state: x.state, closed: ran, on: true, missed: miss };
  },
  rpc: function (tok, fn, a) {
    var d = this.db(), me = d.users.filter(function (u) { return 'mock:' + u.id === tok; })[0], self = this;
    if (!me) return this.fail('AUTH: جلسة الدخول انتهت — سجّل دخول تاني');
    var act = me.status === 'active', sup = act && me.is_super_admin;
    function canManage(t) {
      if (sup) return true; if (!act) return false;
      return t.departments.some(function (td) { return me.departments.some(function (md) { return md.role === 'admin' && deptBosses(td.id).indexOf(md.id) >= 0; }); });
    }
    function sect(x) { return proj(x) || !!x.is_super_admin; } // in_sector في phase6_positions.sql: ينفع يتعيّن على مشروع
    function adm(x, id) { return x.departments.some(function (y) { return y.id === id && y.role === 'admin'; }); }
    var head = sup || act && adm(me, 'projects'), all = sup || act && me.departments.some(function (y) { return isEng(y.id) || inSector(y.id) && y.role === 'admin'; });
    var boss = me.departments.some(function (y) { return onProjects(y.id) && y.role === 'admin'; });
    function proj(x) { return x.departments.some(function (y) { return onProjects(y.id); }); }
    function canAssign(x) { // can_assign في phase6_positions.sql
      return sect(x) && (head || act && !x.is_super_admin && x.departments.some(function (t) { return me.departments.some(function (m) { return m.role === 'admin' && ASSIGN_DEPTS.indexOf(m.id) >= 0 && deptBosses(t.id).indexOf(m.id) >= 0; }); }));
    }
    d.members = d.members || []; d.notes = d.notes || [];
    function projs(x) { return d.members.filter(function (m) { return m.user === x.id; }).map(function (m) { return { id: m.project, name: m.name, role: m.role }; }); }
    function note(ids, title, body, view) { ids.forEach(function (i) { d.notes.unshift({ id: 'n' + Math.random().toString(36).slice(2), user: i, title: title, body: body || '', view: view, created_at: new Date().toISOString(), read_at: null }); }); }
    d.msgs = d.msgs || []; d.reads = d.reads || {}; d.labor = d.labor || [];
    var hrHead = act && adm(me, 'hr'), runsP = function (x, pid) { return sect(x) && projs(x).some(function (p) { return p.id === pid && p.role === 'manager'; }); };
    d.leads = d.leads || {}; d.workers = d.workers || []; // phase8_labor_lead.sql
    function leadOf(pid) { var u = d.leads[pid] && find(d.leads[pid]); return u && inProject(pid, u) ? u : null; }
    function recs(pid) { var l = leadOf(pid); return act && (runsP(me, pid) || !!l && l.id === me.id); }
    d.safe = d.safe || {}; d.cases = d.cases || []; // phase12_safety.sql
    function safe(pid) { var u = d.safe[pid] && find(d.safe[pid]); return act && !!u && u.id === me.id && inProject(pid, u); }
    function rules(pid) { return !!pid && act && (runsP(me, pid) || head); }
    function bossesOf(pid) { return d.members.filter(function (m) { return m.project === pid && m.role === 'manager'; }).map(function (m) { return m.user; }); }
    function siteW(pid) { var k = {}; d.labor.filter(function (l) { return l.project === pid && l.day >= addDays(today(), -90); }).sort(function (x, y) { return x.day < y.day ? -1 : 1; }).forEach(function (l) { l.workers.forEach(function (w) { k[w.n + '|' + (w.c || '')] = { n: w.n, j: w.j || '', c: w.c || '' }; }); }); return Object.keys(k).map(function (x) { return k[x]; }); }
    function caseW(pid, w) { var r = siteW(pid).filter(function (x) { return w && x.n === w.n && x.c === (w.c || ''); })[0]; if (!r) throw new Error('العامل ده مش متسجّل في عمالة المشروع'); return r; }
    function caseN(c) { return c.user ? (find(c.user) || {}).full_name : c.worker.n; }
    function hrs(not) { return d.users.filter(function (u) { return adm(u, 'hr') && u.id !== me.id && u.id !== not; }).map(function (u) { return u.id; }); }
    function wNeed() { if (!sup && !hrHead) throw new Error('قايمة العمال يعدّلها الـ Super Admin أو مدير الموارد البشرية بس'); }
    function wNext() { return d.workers.reduce(function (m, w) { return Math.max(m, w.id); }, 0) + 1; }
    function laborSee(pid) { if (!act || !(recs(pid) || head || hrHead)) throw new Error('العمالة لمدير المشروع ورئيس القطاع والموارد البشرية بس'); }
    function laborRow(pid, day) { return d.labor.filter(function (l) { return l.project === pid && l.day === day; })[0]; }
    function chatMsgs(pid) { return d.msgs.filter(function (m) { return m.project === pid; }); }
    function inProject(pid, x) { return x.status === 'active' && sect(x) && projs(x).some(function (p) { return p.id === pid; }); }
    function find(id) { return d.users.filter(function (u) { return u.id === id; })[0]; }
    function pub(u) { var o = Object.assign({}, u); delete o.pw; return o; }
    function supers(except) { return d.users.filter(function (u) { return u.is_super_admin && u.status === 'active' && u.id !== except; }).length; }
    try {
      var t = a.target && find(a.target), out = null;
      if (fn === 'my_profile') out = Object.assign(pub(me), { hr: this.hr(me), pending_count: d.users.filter(function (u) { return u.status === 'pending' && u.id !== me.id && canManage(u); }).length,
        labor_due: act ? projs(me).filter(function (p) { return recs(p.id) && !laborRow(p.id, today()); }).map(function (p) { return { id: p.id, name: p.name }; }) : [],
        safety_lead: Object.keys(d.safe).filter(function (k) { return safe(k); }), cases_due: act ? d.cases.filter(function (c) { return c.kind === 'violation' && c.status === 'pending' && c.user !== me.id && (runsP(me, c.project) || head && !bossesOf(c.project).length); }).length : 0,
        labor_lead: Object.keys(d.leads).filter(function (k) { var l = leadOf(k); return l && l.id === me.id; }),
        view_projects: all, all_projects: sup || act && me.departments.some(function (y) { return y.id !== 'eng_tender' && isEng(y.id) || inSector(y.id) && y.role === 'admin'; }), projects: sect(me) ? projs(me).map(function (p) { p.unread = chatMsgs(p.id).filter(function (m) { return m.user !== me.id && !m.deleted && m.id > (d.reads[p.id + me.id] || 0); }).length; return p; }) : [], unread: d.notes.filter(function (n) { return n.user === me.id && !n.read_at; }).length });
      else if (fn === 'admin_users') out = d.users.filter(canManage).map(pub).reverse();
      else if (fn === 'approve_user') {
        if (!t || !canManage(t)) throw new Error('الحساب ده مش من صلاحيتك');
        if (t.status !== 'pending') throw new Error('الحساب ده مش مستني موافقة');
        t.status = a.approve ? 'active' : 'rejected'; t.approved_at = new Date().toISOString(); t.approved_by = me.full_name;
        if (a.approve) note([t.id], 'حسابك اتفعّل', 'أهلًا بيك في تطبيق المرمم المصري.', '');
      } else if (fn === 'delete_signup') { // phase10_delete_signup.sql
        if (!sup) throw new Error('مسح طلبات التسجيل للـ Super Admin بس');
        if (!t) throw new Error('الطلب ده مش موجود');
        if (['pending', 'unverified', 'rejected'].indexOf(t.status) < 0 || t.is_super_admin || t.was_active) throw new Error('الحساب ده اتفعّل قبل كده. تقدر توقفه بس.');
        d.users = d.users.filter(function (x) { return x !== t; }); d.notes = d.notes.filter(function (n) { return n.user !== t.id; });
      } else if (fn === 'payroll_month' || fn === 'save_payroll' || fn === 'save_payroll_rules') { // phase11_payroll.sql
        if (!sup && !hrHead) throw new Error('المرتبات للـ Super Admin ومدير الموارد البشرية بس');
        var py = d.pay = d.pay || { sal: [], items: [], rules: [] }, at = function (l, f) { return l.filter(function (x) { return x.m <= a.p_month && f(x); }).sort(function (x, y) { return x.m < y.m ? 1 : -1; })[0]; }, yes = function () { return true; };
        if (fn === 'payroll_month') {
          var rl = at(py.rules, yes);
          out = { rules: rl ? rl.r : { divisor: 30, over: 1, short: 1, extra: 1 }, people: d.users.map(function (u) {
            var s = at(py.sal, function (x) { return x.u === u.id; }), i = py.items.filter(function (x) { return x.u === u.id && x.m === a.p_month; })[0];
            return s || i ? Object.assign({ email: u.email, salary: s ? s.v : null, bonus: 0, deduct: 0, advance: 0, note: '' }, i && i.o) : null;
          }).filter(Boolean) };
        } else if (fn === 'save_payroll') {
          var pu = d.users.filter(function (u) { return u.email === String(a.p_email).toLowerCase(); })[0]; if (!pu) throw new Error('الحساب مش موجود');
          var mine2 = function (x) { return x.u === pu.id; }, os = at(py.sal, mine2);
          if (a.p_salary != null && !(os && os.v === a.p_salary)) { py.sal = py.sal.filter(function (x) { return !(mine2(x) && x.m === a.p_month); }); py.sal.push({ u: pu.id, m: a.p_month, v: a.p_salary }); }
          py.items = py.items.filter(function (x) { return !(mine2(x) && x.m === a.p_month); }); py.items.push({ u: pu.id, m: a.p_month, o: { bonus: a.p_bonus, deduct: a.p_deduct, advance: a.p_advance, note: a.p_note } }); out = true;
        } else {
          if (!(a.p_divisor >= 20 && a.p_divisor <= 31)) throw new Error('أيام الشهر لازم تكون من 20 لـ 31');
          if ([a.p_over, a.p_short, a.p_extra].some(function (n) { return !(n >= 0 && n <= 5); })) throw new Error('الرقم لازم يكون من 0 لـ 5');
          py.rules = py.rules.filter(function (x) { return x.m !== a.p_month; }); py.rules.push({ m: a.p_month, r: { divisor: a.p_divisor, over: a.p_over, short: a.p_short, extra: a.p_extra } }); out = true;
        }
      } else if (fn === 'set_user_active') {
        if (!t || !canManage(t)) throw new Error('الحساب ده مش من صلاحيتك');
        if (t.is_super_admin && !sup) throw new Error('الـ Super Admin بس يقدر يغيّر حساب Super Admin');
        if (a.active && ((d.exit || {})[t.id] || {}).state === 'done') throw new Error('الموظف ده ليه آخر يوم عمل فات. الموارد البشرية تشيل التاريخ من ملفه في الحضور الأول.');
        if (a.active) { if (t.status !== 'suspended' && t.status !== 'rejected') throw new Error('الحساب ده مش موقوف'); t.status = 'active'; }
        else { if (t.status !== 'active') throw new Error('الحساب ده مش مفعّل'); if (t.is_super_admin && !supers(t.id)) throw new Error('لازم يفضل Super Admin واحد على الأقل'); t.status = 'suspended'; }
      } else if (fn === 'set_membership') {
        if (!sup) {
          if (!hrHead) throw new Error('الوظيفة يحددها الـ Super Admin أو مدير الموارد البشرية بس');
          if (t.id === me.id) throw new Error('ما ينفعش تغيّر وظيفتك إنت. كلّم الـ Super Admin.');
          if (t.is_super_admin) throw new Error('وظيفة الـ Super Admin يغيّرها Super Admin بس');
        }
        if (a.dept === 'techoffice' && a.new_role === 'admin') throw new Error('المكتب الفني بيتبع رئيس الإدارة الهندسية ومدير المشروع، فمالوش مدير قسم لوحده');
        t.departments = t.departments.filter(function (x) { return x.id !== a.dept; });
        if (a.new_role) t.departments.push({ id: a.dept, role: a.new_role });
      } else if (fn === 'set_super_admin') {
        if (!sup) throw new Error('الـ Super Admin بس');
        if (a.val || t.id === me.id) throw new Error('الـ Super Admin للمالك بس، ومفيش غيره');
        t.is_super_admin = false;
      } else if (fn === 'set_attendance_required') {
        if (!sup) throw new Error('الـ Super Admin بس يقدر يعفي حد من البصمة');
        t.attendance_required = !!a.val;
      } else if (fn === 'sector_people') {
        if (!sup && !proj(me)) throw new Error('الصفحة دي لموظفين قطاع المشروعات والإدارة الهندسية بس');
        var mine = projs(me).filter(function (p) { return p.role === 'manager'; }).map(function (p) { return p.id; });
        out = d.users.filter(function (x) {
          return x.status === 'active' && sect(x) && (x.id === me.id || canAssign(x) || canManage(x) || boss && projs(x).some(function (p) { return p.role === 'manager'; }) || projs(x).some(function (p) { return mine.indexOf(p.id) >= 0; }));
        }).map(function (x) {
          return { id: x.id, full_name: x.full_name, email: x.email, job_title: x.job_title || '', can_assign: canAssign(x), departments: x.departments.filter(function (y) { return onProjects(y.id); }),
            projects: projs(x).filter(function (p) { return all || x.id === me.id || mine.indexOf(p.id) >= 0; }) };
        });
      } else if (/^staff_exit_/.test(fn)) {
        var xn = new Date(); out = this.exit(d, me.id, fn, a, { date: today(), time: pad(xn.getHours(), 2) + ':' + pad(xn.getMinutes(), 2) });
      } else if (fn === 'staff_directory') {
        var every = sup || act && !!this.hr(me), lead = projs(me).filter(function (p) { return p.role === 'manager'; }).map(function (p) { return p.id; });
        out = d.users.filter(function (x) { return every || x.id === me.id || canManage(x) || projs(x).some(function (p) { return lead.indexOf(p.id) >= 0; }); }).map(function (x) {
          return { id: x.id, is_super_admin: !!x.is_super_admin, roles: x.departments, email: x.email, full_name: x.full_name, job_title: x.job_title || '', hire_date: every || x.id === me.id ? x.hire_date || null : null, emp_code: every || x.id === me.id ? x.emp_code || '' : null, status: x.status, attendance_required: x.attendance_required, departments: x.departments.map(function (y) { return y.id; }), gone: every && ((d.exit || {})[x.id] || {}).state === 'done' ? d.exit[x.id].saved.members.map(function (m) { return { id: m.project, name: m.name, role: m.role }; }) : null,
            projects: projs(x).filter(function (p) { return every || all || x.id === me.id || lead.indexOf(p.id) >= 0; }).map(function (p) { return { id: p.id, name: p.name, role: p.role }; }) };
        });
      } else if (fn === 'set_project_member') {
        if (!t || !canAssign(t)) throw new Error('الموظف ده مش من صلاحيتك');
        var old = d.members.filter(function (m) { return m.user === t.id && m.project === a.p_project; })[0];
        if (a.new_role === 'manager' && !head && d.members.some(function (m) { return m.project === a.p_project && m.role === 'manager' && m.user !== t.id; })) throw new Error('المشروع ليه مدير بالفعل. تبديله عند رئيس القطاع أو الـ Super Admin.');
        d.members = d.members.filter(function (m) { return m !== old; });
        if (a.new_role === 'manager') d.members.forEach(function (m) { if (m.project === a.p_project && m.role === 'manager') { m.role = 'member'; note([m.user], 'اتغيّر مدير المشروع', a.p_name, 'projects'); } });
        if (a.new_role) {
          d.members.push({ project: a.p_project, name: a.p_name, user: t.id, role: a.new_role });
          if ((!old || old.role !== a.new_role) && t.id !== me.id) note([t.id], a.new_role === 'manager' ? 'بقيت مدير مشروع' : 'اتعيّنت على مشروع', a.p_name, 'projects');
        }
        if (a.new_role !== 'member' && d.safe[a.p_project] === t.id) { delete d.safe[a.p_project]; if (!a.new_role) note(bossesOf(a.p_project), 'مسؤول السيفتي اتشال من المشروع. اختار غيره.', a.p_name, 'safety'); }
        if (a.new_role !== 'member' && d.leads[a.p_project] === t.id) {
          delete d.leads[a.p_project];
          if (!a.new_role) note(d.members.filter(function (m) { return m.project === a.p_project && m.role === 'manager'; }).map(function (m) { return m.user; }), 'مسؤول العمالة اتشال من المشروع. اختار غيره.', a.p_name, 'labor');
        }
      } else if (fn === 'set_labor_lead') {
        if (!act || !runsP(me, a.p_project)) throw new Error('مسؤول العمالة يحدده مدير المشروع بس');
        if (t && (!inProject(a.p_project, t) || runsP(t, a.p_project))) throw new Error('اختار حد من الموظفين المتعيّنين على المشروع');
        var lw = d.leads[a.p_project], ln = projs(me).filter(function (p) { return p.id === a.p_project; })[0].name;
        if (t) d.leads[a.p_project] = t.id; else delete d.leads[a.p_project];
        if (t && lw !== t.id) note([t.id], 'بقيت مسؤول تسجيل العمالة', ln, 'labor');
        if (lw && (!t || lw !== t.id)) note([lw], 'تسجيل العمالة مابقاش عليك', ln, '');
        out = true;
      } else if (fn === 'company_workers_list') {
        if (!sup && !hrHead && !projs(me).some(function (p) { return recs(p.id); })) throw new Error('قايمة العمال للي بيسجّل العمالة والموارد البشرية بس');
        out = d.workers.filter(function (w) { return sup || hrHead || w.active; }).sort(function (x, y) { return x.n.localeCompare(y.n, 'ar'); });
      } else if (fn === 'set_company_worker') {
        wNeed(); if (!a.p_name) throw new Error('اكتب اسم العامل');
        if (d.workers.some(function (w) { return w.id !== a.p_id && (a.p_code ? w.c.toLowerCase() === a.p_code.toLowerCase() : !w.c && w.n === a.p_name); })) throw new Error('الاسم أو الكود ده متسجل لعامل تاني');
        var cw = { id: a.p_id || wNext(), n: a.p_name, j: a.p_trade, c: a.p_code, active: a.p_active };
        d.workers = d.workers.filter(function (w) { return w.id !== a.p_id; }).concat([cw]); out = true;
      } else if (fn === 'import_company_workers') {
        wNeed(); out = { added: 0, updated: 0 };
        a.p_rows.forEach(function (r) {
          var by = function (f) { return d.workers.filter(f)[0]; }, x = r.c ? by(function (w) { return w.c.toLowerCase() === r.c.toLowerCase(); }) || by(function (w) { return !w.c && w.n === r.n; }) : by(function (w) { return w.n === r.n; });
          if (x) { x.n = r.n; x.j = r.j || x.j; x.c = r.c || x.c; out.updated++; } else { d.workers.push({ id: wNext(), n: r.n, j: r.j, c: r.c, active: true }); out.added++; }
        });
      } else if (fn === 'set_job_title') {
        if (!sup && !hrHead) throw new Error('المسمى الوظيفي يكتبه الـ Super Admin أو مدير الموارد البشرية بس');
        var jt = d.users.filter(function (u) { return u.email === String(a.p_email).toLowerCase(); })[0]; if (!jt) throw new Error('الحساب مش موجود');
        if (String(a.p_title || '').length > 60) throw new Error('المسمى طويل');
        if (!sup && /مجلس (ال)?[إا]دارة/.test(jt.job_title || '') && !/مجلس (ال)?[إا]دارة/.test(a.p_title || '')) throw new Error('مسمى عضو مجلس الإدارة بيغيّره المالك بس.'); // phase32
        jt.job_title = String(a.p_title || '').trim();
      } else if (fn === 'set_employee_info') { // phase7_employee_info.sql
        if (!sup && !hrHead) throw new Error('بيانات الموظف يكتبها الـ Super Admin أو مدير الموارد البشرية بس');
        var ei = d.users.filter(function (u) { return u.email === String(a.p_email).toLowerCase(); })[0], ec = String(a.p_code || '').trim(); if (!ei) throw new Error('الحساب مش موجود');
        if (a.p_hire_date && (a.p_hire_date < '1950-01-01' || a.p_hire_date > addDays(today(), 366))) throw new Error('تاريخ التعيين مش مظبوط');
        var same = ec && d.users.filter(function (u) { return u !== ei && String(u.emp_code || '').toLowerCase() === ec.toLowerCase(); })[0]; if (same) throw new Error('الكود ده متسجل للموظف: ' + same.full_name);
        ei.hire_date = a.p_hire_date || null; ei.emp_code = ec;
      } else if (/^(set_safety_lead|case_people|cases_list|add_violation|decide_violation|add_penalty|cancel_case)$/.test(fn)) { // phase12_safety.sql
        if (!act) throw new Error('الحساب مش مفعّل');
        var pn = (d.members.filter(function (m) { return m.project === a.p_project; })[0] || {}).name || '', cs = d.cases.filter(function (c) { return c.id === a.p_id; })[0], now = new Date().toISOString(), cu = a.p_user && find(a.p_user);
        if (fn === 'set_safety_lead') {
          if (!rules(a.p_project)) throw new Error('مسؤول السيفتي يحدده مدير المشروع أو رئيس القطاع بس');
          if (t && (!inProject(a.p_project, t) || runsP(t, a.p_project))) throw new Error('اختار حد من الموظفين المتعيّنين على المشروع');
          var sw = d.safe[a.p_project]; if (t) d.safe[a.p_project] = t.id; else delete d.safe[a.p_project];
          if (t && sw !== t.id) note([t.id], 'بقيت مسؤول السيفتي', pn, 'safety'); if (sw && (!t || sw !== t.id)) note([sw], 'السيفتي مابقاش عليك', pn, ''); out = true;
        } else if (fn === 'case_people') {
          if (!a.p_project && !head) throw new Error('الجزاء من غير مشروع لرئيس القطاع بس');
          if (a.p_project && !rules(a.p_project) && !safe(a.p_project)) throw new Error('الصفحة دي لمدير المشروع ومسؤول السيفتي بس');
          var sl = a.p_project && d.safe[a.p_project] && find(d.safe[a.p_project]);
          out = { lead: sl ? { id: sl.id, n: sl.full_name } : null, workers: a.p_project ? siteW(a.p_project) : [], staff: d.users.filter(function (u) { return u.status === 'active' && u.id !== me.id && !u.is_super_admin && (a.p_project ? inProject(a.p_project, u) : canManage(u)); }).map(function (u) { return { id: u.id, n: u.full_name, j: u.job_title || '', mgr: !!a.p_project && runsP(u, a.p_project) }; }) };
        } else if (fn === 'cases_list') {
          out = d.cases.filter(function (c) {
            return (c.status === 'pending' || c.day >= a.p_from && c.day <= a.p_to) && (c.user !== me.id || c.status === 'approved') && (head || hrHead && c.kind === 'penalty' || runsP(me, c.project) || c.kind === 'violation' && safe(c.project) || c.user === me.id);
          }).map(function (c) {
            var on = c.user === me.id, ru = runsP(me, c.project);
            return Object.assign({}, c, { name: caseN(c), on_me: on, by: on && c.kind === 'violation' ? null : find(c.by).full_name, decided_by: c.decider ? find(c.decider).full_name : null,
              can_decide: c.kind === 'violation' && c.status === 'pending' && !on && (head || ru), can_punish: c.kind === 'violation' && c.status === 'approved' && !on && (head || ru),
              can_cancel: !on && (c.status === 'pending' && c.by === me.id && safe(c.project) || c.status === 'approved' && (head || ru && (c.kind === 'violation' || c.by === me.id))) });
          }).sort(function (x, y) { return (y.status === 'pending') - (x.status === 'pending') || (x.day < y.day ? 1 : x.day > y.day ? -1 : x.at < y.at ? 1 : -1); });
        } else if (fn === 'add_violation' || fn === 'add_penalty') {
          if (cs) out = true;
          else {
            var pen = fn === 'add_penalty';
            var own = !pen && runsP(me, a.p_project);
            if (!pen && !own && !safe(a.p_project)) throw new Error('المخالفات يسجّلها مسؤول السيفتي أو مدير المشروع بس');
            if (pen && (a.p_project ? !rules(a.p_project) : !head)) throw new Error('الجزاءات لمدير المشروع ورئيس القطاع بس');
            if (!a.p_title) throw new Error(pen ? 'اكتب سبب الجزاء' : 'اكتب المخالفة');
            if (!cu === !a.p_worker) throw new Error('اختار الشخص');
            if (cu && (cu.id === me.id || cu.is_super_admin)) throw new Error('ما ينفعش تسجّل على الحساب ده');
            if (cu && (a.p_project ? !inProject(a.p_project, cu) || !pen && runsP(cu, a.p_project) : !canManage(cu))) throw new Error('اختار حد من موظفين المشروع');
            if (pen && a.p_action === 'days' && !(a.p_amount >= 0.25 && a.p_amount <= 30)) throw new Error('أيام الخصم لازم تكون من ربع يوم لـ 30 يوم');
            var nc = { id: a.p_id, kind: pen ? 'penalty' : 'violation', status: pen || own ? 'approved' : 'pending', decider: own ? me.id : null, project: a.p_project, project_name: pn, day: a.p_day, user: cu ? cu.id : null, worker: cu ? null : caseW(a.p_project, a.p_worker), title: a.p_title, note: a.p_note || '', action: a.p_action || '', amount: a.p_amount || null, photos: a.p_photos || [], violation: a.p_violation || null, by: me.id, at: now, reply: '' };
            d.cases.push(nc);
            if (own) { if (cu) note([cu.id], 'اتسجّلت عليك مخالفة سيفتي', nc.title + '\n' + pn, 'safety'); }
            else if (!pen) note(bossesOf(a.p_project).length ? bossesOf(a.p_project) : d.users.filter(function (u) { return adm(u, 'projects') || u.is_super_admin; }).map(function (u) { return u.id; }), 'مخالفة سيفتي مستنية موافقتك', caseN(nc) + ' · ' + nc.title + '\n' + pn, 'safety');
            else { if (cu) note([cu.id], 'اتسجّل عليك جزاء: ' + sfAct(nc), nc.title, 'safety'); note(hrs(nc.user), 'جزاء جديد: ' + caseN(nc), sfAct(nc) + ' · ' + nc.title, 'safety'); }
            out = true;
          }
        } else if (fn === 'decide_violation') {
          if (!cs || cs.kind !== 'violation' || !rules(cs.project) || cs.user === me.id) throw new Error('الموافقة لمدير المشروع أو رئيس القطاع بس');
          if (cs.status !== 'pending') throw new Error('المخالفة دي اترد عليها خلاص');
          cs.status = a.p_ok ? 'approved' : 'rejected'; cs.decider = me.id; cs.reply = a.p_reply || '';
          note([cs.by], a.p_ok ? 'المخالفة اتوافق عليها' : 'المخالفة اترفضت', caseN(cs) + ' · ' + cs.title, 'safety');
          if (a.p_ok && cs.user) note([cs.user], 'اتسجّلت عليك مخالفة سيفتي', cs.title + '\n' + cs.project_name, 'safety'); out = true;
        } else {
          var rn = cs && runsP(me, cs.project);
          if (!cs || cs.user === me.id || !(cs.status === 'pending' && cs.by === me.id && safe(cs.project) || cs.status === 'approved' && (head || rn && (cs.kind === 'violation' || cs.by === me.id)))) throw new Error('الإلغاء مش من صلاحيتك');
          if (cs.status === 'approved' && cs.user) note([cs.user], cs.kind === 'penalty' ? 'الجزاء اتلغى' : 'المخالفة اتلغت', cs.title, 'safety');
          if (cs.status === 'approved' && cs.kind === 'penalty') note(hrs(cs.user), 'جزاء اتلغى: ' + caseN(cs), cs.title, 'safety');
          cs.status = 'cancelled'; cs.decider = me.id; out = true;
        }
      } else if (fn === 'labor_projects') {
        if (!head && !hrHead) throw new Error('not allowed');
        var sp = {}; d.members.forEach(function (m) { sp[m.project] = m.name; });
        out = Object.keys(sp).map(function (k) { return { id: k, name: sp[k] }; });
      } else if (fn === 'labor_day') {
        laborSee(a.p_project);
        var lr = laborRow(a.p_project, a.p_day), kn = {};
        d.labor.filter(function (l) { return l.project === a.p_project; }).sort(function (x, y) { return x.day < y.day ? -1 : 1; }).forEach(function (l) { l.workers.forEach(function (w) { kn[w.n + '|' + (w.c || '')] = { n: w.n, j: w.j, c: w.c || '' }; }); });
        var ll = leadOf(a.p_project);
        out = { saved: !!lr, workers: lr ? lr.workers : [], note: lr ? lr.note : '', by: lr ? find(lr.by).full_name : '', at: lr ? lr.at : null, can_save: recs(a.p_project), lead: ll ? { id: ll.id, name: ll.full_name } : null,
          team: runsP(me, a.p_project) ? d.users.filter(function (x) { return inProject(a.p_project, x) && !runsP(x, a.p_project); }).map(function (x) { return { id: x.id, name: x.full_name }; }) : null, known: Object.keys(kn).map(function (k) { return kn[k]; }) };
      } else if (fn === 'save_labor') {
        if (!recs(a.p_project)) throw new Error('تسجيل العمالة لمدير المشروع أو المسؤول اللي كلّفه بس');
        a.p_workers.forEach(function (w) { if (w.d === false && !w.h && !w.s) throw new Error('اختار يوم كامل أو نص يوم أو سهرة للعامل: ' + w.n); });
        if (a.p_day > today() || a.p_day < addDays(today(), -7)) throw new Error('التسجيل لآخر 7 أيام بس');
        d.labor = d.labor.filter(function (l) { return !(l.project === a.p_project && l.day === a.p_day); });
        d.labor.push({ project: a.p_project, day: a.p_day, workers: a.p_workers, note: a.p_note || '', by: me.id, at: new Date().toISOString() });
      } else if (fn === 'labor_range') {
        laborSee(a.p_project);
        out = d.labor.filter(function (l) { return l.project === a.p_project && l.day >= a.p_from && l.day <= a.p_to; }).sort(function (x, y) { return x.day < y.day ? -1 : 1; }).map(function (l) { return { day: l.day, workers: l.workers, note: l.note, by: find(l.by).full_name }; });
      } else if (fn === 'project_chat' || fn === 'send_project_message') {
        var pid = a.p_project;
        if (!inProject(pid, me)) throw new Error('المحادثة للمتعيّنين على المشروع بس.');
        if (fn === 'send_project_message') {
          var b = String(a.p_body || '').trim(); if (!b) throw new Error('اكتب الرسالة الأول');
          out = d.msgs.length + 1;
          d.msgs.push({ id: out, project: pid, user: me.id, body: b, at: new Date().toISOString() }); d.reads[pid + me.id] = out;
          var to = d.users.filter(function (x) { return x.id !== me.id && inProject(pid, x); }).map(function (x) { return x.id; });
          d.notes = d.notes.filter(function (n) { return !(n.ref === 'chat:' + pid && !n.read_at && n.user !== me.id); });
          note(to, '💬 ' + projs(me).filter(function (p) { return p.id === pid; })[0].name, me.full_name + ': ' + b, 'teams');
          d.notes.slice(0, to.length).forEach(function (n) { n.ref = 'chat:' + pid; });
        } else {
          var ms = chatMsgs(pid).filter(function (m) { return !a.p_before || m.id < a.p_before; }), pg = ms.slice(-50);
          if (!a.p_before) {
            if (pg.length) d.reads[pid + me.id] = pg[pg.length - 1].id;
            d.notes.forEach(function (n) { if (n.user === me.id && n.ref === 'chat:' + pid) n.read_at = n.read_at || new Date().toISOString(); });
          }
          out = { more: ms.length > 50, members: d.users.filter(function (x) { return inProject(pid, x); }).map(function (x) { return x.full_name; }),
            messages: pg.map(function (m) { return { id: m.id, name: find(m.user).full_name, mine: m.user === me.id, body: m.body, deleted: !!m.deleted, at: m.at }; }) };
        }
      } else if (fn === 'delete_project_message') {
        var dm = d.msgs.filter(function (m) { return m.id === a.p_id && m.user === me.id && !m.deleted && inProject(m.project, me); })[0];
        if (!dm) throw new Error('تقدر تمسح رسايلك إنت بس');
        dm.deleted = true; dm.body = ''; out = true;
      } else if (fn === 'my_notifications') out = d.notes.filter(function (n) { return n.user === me.id; }).slice(0, 50);
      else if (fn === 'mark_notifications_read') d.notes.forEach(function (n) { if (n.user === me.id) n.read_at = n.read_at || new Date().toISOString(); });
      else if (/^(posts_list|save_post|delete_post|read_post|post_readers)$/.test(fn)) { // phase9_posts.sql
        if (!act) throw new Error('حسابك لسه مش مفعّل');
        d.posts = d.posts || [];
        var boss = sup || hrHead, aud = function (x) { return d.users.filter(function (u) { return u.status === 'active' && u.id !== x; }); }, po = d.posts.filter(function (x) { return x.id === a.p_id && !x.deleted; })[0];
        var unseen = function (id) { d.notes = d.notes.filter(function (n) { return !(n.ref === 'post:' + id && !n.read_at); }); };
        if (!boss && !/^(posts_list|read_post)$/.test(fn)) throw new Error('المنشورات ينشرها الـ Super Admin أو مدير الموارد البشرية بس');
        if (fn === 'posts_list') out = { can_post: boss, audience: boss ? aud(me.id).length : null, posts: d.posts.filter(function (x) { return !x.deleted; }).map(function (x) {
          var mine = x.author === me.id, rd = mine || x.reads.indexOf(me.id) >= 0, end = x.expires_on || x.holiday_to, w = find(x.author), o = Object.assign({}, x, { author: w ? w.full_name : '', read: rd, ended: !!end && end < today(),
            show: !rd && (!end || end >= today()) && ((x.updated_at || x.created_at) >= (me.approved_at || me.created_at || '') || !!x.holiday_to && x.holiday_to >= today()), reads: boss ? aud(x.author).filter(function (u) { return x.reads.indexOf(u.id) >= 0; }).length : null, total: boss ? aud(x.author).length : null });
          return o; }).reverse() };
        else if (fn === 'save_post') {
          if (a.p_title.length < 3) throw new Error('العنوان لازم يكون من 3 لـ 120 حرف');
          if (!a.p_id && a.p_expires && a.p_expires < today()) throw new Error('تاريخ الانتهاء فات');
          if (a.p_id && !po) throw new Error('المنشور ده اتشال');
          var vals = { title: a.p_title, body: a.p_body, important: a.p_important, expires_on: a.p_expires, holiday_from: a.p_from, holiday_to: a.p_to };
          if (po) { Object.assign(po, vals, { updated_at: new Date().toISOString() }); if (a.p_notify) { po.reads = []; unseen(po.id); } }
          else { po = Object.assign({ id: 'p' + Math.random().toString(36).slice(2), author: me.id, reads: [], created_at: new Date().toISOString(), updated_at: null }, vals); d.posts.push(po); }
          if (!a.p_id || a.p_notify) { var to9 = aud(me.id).map(function (u) { return u.id; }); note(to9, '📢 ' + po.title, (po.holiday_from ? 'إجازة رسمية: ' + po.holiday_from.split('-').reverse().join('/') + '\n' : '') + po.body, 'posts'); d.notes.slice(0, to9.length).forEach(function (n) { n.ref = 'post:' + po.id; }); }
          out = po.id;
        } else if (fn === 'delete_post') { if (po) { po.deleted = true; unseen(po.id); } out = true; }
        else if (fn === 'read_post') {
          if (po && po.reads.indexOf(me.id) < 0) po.reads.push(me.id);
          d.notes.forEach(function (n) { if (n.user === me.id && n.ref === 'post:' + a.p_id) n.read_at = n.read_at || new Date().toISOString(); });
          out = d.notes.filter(function (n) { return n.user === me.id && !n.read_at; }).length;
        } else out = aud(po.author).map(function (u) { return { n: u.full_name, read: po.reads.indexOf(u.id) >= 0 }; });
      }
      else if (fn === 'test_push') note([me.id], 'الإشعارات شغالة', 'هيوصلك هنا كل جديد يخصك.', 'notif');
      else throw new Error('دالة غير معروفة: ' + fn);
      this.put(d);
      return this.wait(JSON.parse(JSON.stringify(out)));
    } catch (e) { return self.fail(e.message); }
  }
};
