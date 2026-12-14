/**
 * دخول بإيميلات الشركة — اتصال مباشر بـ Supabase (Auth + RPC) من غير مكتبات.
 * الإعدادات في config.js: supabaseUrl و supabaseKey (المفتاح العام publishable/anon — مش سري).
 */
var SB = (function () {
  var KEY = 'hc_sb';
  function cfg() { var c = window.HERITAGE_CONFIG || {}; return { url: String(c.supabaseUrl || '').replace(/\/$/, ''), key: c.supabaseKey || '' }; }
  function enabled() { if (typeof MOCK !== 'undefined' && MOCK) return true; var c = cfg(); return !!(c.url && c.key); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(s) { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); }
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
    return fetch(c.url + path, { method: opt.method || 'GET', headers: h, body: opt.body !== undefined ? JSON.stringify(opt.body) : undefined })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { }
          if (!r.ok) { var e2 = new Error(errText(j, r.status)); e2.status = r.status; throw e2; }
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
    if (s.exp - Date.now() > 90000) return Promise.resolve(s.access);
    if (MOCK) { s.exp = Date.now() + 3600000; save(s); return Promise.resolve(s.access); }
    return req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } })
      .then(function (j) { var n = fromToken(j); n.email = n.email || s.email; save(n); return n.access; })
      .catch(function (e) { if (e.status === 400 || e.status === 401) { save(null); throw new Error('AUTH: جلسة الدخول انتهت — سجّل دخول تاني'); } throw e; });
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
    return fresh().then(function (t) { return req('/rest/v1/rpc/' + fn, { method: 'POST', token: t, body: args || {} }); });
  }
  function departments() {
    if (MOCK) return Promise.resolve(SBMock.DEPTS.slice());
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

  return { enabled: enabled, session: session, signedIn: signedIn, fresh: fresh, signIn: signIn, signUp: signUp, recover: recover, resend: resend,
    setPassword: setPassword, signOut: signOut, rpc: rpc, departments: departments, settings: settings, consumeHash: consumeHash };
})();

// ================= نسخة تجريبية (?mock=1) — نفس قواعد phase1.sql =================
var SBMock = {
  KEY: 'hc_sb_mock',
  DEPTS: [{ id: 'engineering', name: 'الإدارة الهندسية' }, { id: 'hr', name: 'إدارة الموارد البشرية' }, { id: 'projects', name: 'إدارة المشاريع' }, { id: 'finance', name: 'الإدارة المالية' }],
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
  rpc: function (tok, fn, a) {
    var d = this.db(), me = d.users.filter(function (u) { return 'mock:' + u.id === tok; })[0], self = this;
    if (!me) return this.fail('AUTH: جلسة الدخول انتهت — سجّل دخول تاني');
    var act = me.status === 'active', sup = act && me.is_super_admin;
    function canManage(t) {
      if (sup) return true; if (!act) return false;
      return t.departments.some(function (td) { return me.departments.some(function (md) { return md.id === td.id && md.role === 'admin'; }); });
    }
    function find(id) { return d.users.filter(function (u) { return u.id === id; })[0]; }
    function pub(u) { var o = Object.assign({}, u); delete o.pw; return o; }
    function supers(except) { return d.users.filter(function (u) { return u.is_super_admin && u.status === 'active' && u.id !== except; }).length; }
    try {
      var t = a.target && find(a.target), out = null;
      if (fn === 'my_profile') out = Object.assign(pub(me), { pending_count: d.users.filter(function (u) { return u.status === 'pending' && u.id !== me.id && canManage(u); }).length });
      else if (fn === 'admin_users') out = d.users.filter(canManage).map(pub).reverse();
      else if (fn === 'approve_user') {
        if (!t || !canManage(t)) throw new Error('الحساب ده مش من صلاحيتك');
        if (t.status !== 'pending') throw new Error('الحساب ده مش مستني موافقة');
        t.status = a.approve ? 'active' : 'rejected'; t.approved_at = new Date().toISOString(); t.approved_by = me.full_name;
      } else if (fn === 'set_user_active') {
        if (!t || !canManage(t)) throw new Error('الحساب ده مش من صلاحيتك');
        if (t.is_super_admin && !sup) throw new Error('الـ Super Admin بس يقدر يغيّر حساب Super Admin');
        if (a.active) { if (t.status !== 'suspended' && t.status !== 'rejected') throw new Error('الحساب ده مش موقوف'); t.status = 'active'; }
        else { if (t.status !== 'active') throw new Error('الحساب ده مش مفعّل'); if (t.is_super_admin && !supers(t.id)) throw new Error('لازم يفضل Super Admin واحد على الأقل'); t.status = 'suspended'; }
      } else if (fn === 'set_membership') {
        if (!sup) throw new Error('الـ Super Admin بس يقدر يغيّر الأقسام والصلاحيات');
        t.departments = t.departments.filter(function (x) { return x.id !== a.dept; });
        if (a.new_role) t.departments.push({ id: a.dept, role: a.new_role });
      } else if (fn === 'set_super_admin') {
        if (!sup) throw new Error('الـ Super Admin بس');
        if (!a.val && !supers(t.id)) throw new Error('لازم يفضل Super Admin واحد على الأقل');
        t.is_super_admin = !!a.val;
      } else if (fn === 'set_attendance_required') {
        if (!sup) throw new Error('الـ Super Admin بس يقدر يعفي حد من البصمة');
        t.attendance_required = !!a.val;
      } else throw new Error('دالة غير معروفة: ' + fn);
      this.put(d);
      return this.wait(JSON.parse(JSON.stringify(out)));
    } catch (e) { return self.fail(e.message); }
  }
};
