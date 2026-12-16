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
    return s.exp - Date.now() > 90000 ? Promise.resolve(s.access) : renew();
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
    return req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } })
      .then(function (j) { var n = fromToken(j); n.email = n.email || s.email; save(n); return n.access; })
      .catch(function (e) {
        var now = load();
        if (now && now.refresh !== s.refresh) return now.access; // اتجددت من نافذة تانية
        if (e.status === 400 || e.status === 401) { save(null); throw new Error('AUTH: جلسة الدخول انتهت — سجّل دخول تاني'); } throw e; });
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
function deptBosses(id) { return id === 'techoffice' ? ['engineering', 'projects'] : id === 'restoration' || id === 'siteeng' ? [id, 'projects'] : isEng(id) ? ['engineering'] : [id]; }

// ================= نسخة تجريبية (?mock=1) — نفس قواعد phase1.sql و phase3_sector.sql =================
var SBMock = {
  KEY: 'hc_sb_mock',
  DEPTS: [{ id: 'engineering', name: 'الإدارة الهندسية' }, { id: 'projects', name: 'قطاع المشروعات' }, { id: 'eng_heritage', name: 'قسم التراث', hidden: true }, { id: 'eng_arch', name: 'القسم المعماري', hidden: true }, { id: 'restoration', name: 'إدارة الترميم والصيانة' }, { id: 'siteeng', name: 'الإدارة الهندسية للمشروعات' }, { id: 'techoffice', name: 'المكتب الفني' }, { id: 'hr', name: 'إدارة الموارد البشرية' }, { id: 'finance', name: 'الإدارة المالية' }],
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
    function wNeed() { if (!sup && !hrHead) throw new Error('قايمة العمال يعدّلها الـ Super Admin أو مدير الموارد البشرية بس'); }
    function wNext() { return d.workers.reduce(function (m, w) { return Math.max(m, w.id); }, 0) + 1; }
    function laborSee(pid) { if (!act || !(recs(pid) || head || hrHead)) throw new Error('العمالة لمدير المشروع ومدير القطاع والموارد البشرية بس'); }
    function laborRow(pid, day) { return d.labor.filter(function (l) { return l.project === pid && l.day === day; })[0]; }
    function chatMsgs(pid) { return d.msgs.filter(function (m) { return m.project === pid; }); }
    function inProject(pid, x) { return x.status === 'active' && sect(x) && projs(x).some(function (p) { return p.id === pid; }); }
    function find(id) { return d.users.filter(function (u) { return u.id === id; })[0]; }
    function pub(u) { var o = Object.assign({}, u); delete o.pw; return o; }
    function supers(except) { return d.users.filter(function (u) { return u.is_super_admin && u.status === 'active' && u.id !== except; }).length; }
    try {
      var t = a.target && find(a.target), out = null;
      if (fn === 'my_profile') out = Object.assign(pub(me), { pending_count: d.users.filter(function (u) { return u.status === 'pending' && u.id !== me.id && canManage(u); }).length,
        labor_due: act ? projs(me).filter(function (p) { return recs(p.id) && !laborRow(p.id, today()); }).map(function (p) { return { id: p.id, name: p.name }; }) : [],
        labor_lead: Object.keys(d.leads).filter(function (k) { var l = leadOf(k); return l && l.id === me.id; }),
        all_projects: all, projects: sect(me) ? projs(me).map(function (p) { p.unread = chatMsgs(p.id).filter(function (m) { return m.user !== me.id && !m.deleted && m.id > (d.reads[p.id + me.id] || 0); }).length; return p; }) : [], unread: d.notes.filter(function (n) { return n.user === me.id && !n.read_at; }).length });
      else if (fn === 'admin_users') out = d.users.filter(canManage).map(pub).reverse();
      else if (fn === 'approve_user') {
        if (!t || !canManage(t)) throw new Error('الحساب ده مش من صلاحيتك');
        if (t.status !== 'pending') throw new Error('الحساب ده مش مستني موافقة');
        t.status = a.approve ? 'active' : 'rejected'; t.approved_at = new Date().toISOString(); t.approved_by = me.full_name;
        if (a.approve) note([t.id], 'حسابك اتفعّل', 'أهلًا بيك في تطبيق المرمم المصري.', '');
      } else if (fn === 'set_user_active') {
        if (!t || !canManage(t)) throw new Error('الحساب ده مش من صلاحيتك');
        if (t.is_super_admin && !sup) throw new Error('الـ Super Admin بس يقدر يغيّر حساب Super Admin');
        if (a.active) { if (t.status !== 'suspended' && t.status !== 'rejected') throw new Error('الحساب ده مش موقوف'); t.status = 'active'; }
        else { if (t.status !== 'active') throw new Error('الحساب ده مش مفعّل'); if (t.is_super_admin && !supers(t.id)) throw new Error('لازم يفضل Super Admin واحد على الأقل'); t.status = 'suspended'; }
      } else if (fn === 'set_membership') {
        if (!sup) {
          if (!hrHead) throw new Error('الوظيفة يحددها الـ Super Admin أو مدير الموارد البشرية بس');
          if (t.id === me.id) throw new Error('ما ينفعش تغيّر وظيفتك إنت. كلّم الـ Super Admin.');
          if (t.is_super_admin) throw new Error('وظيفة الـ Super Admin يغيّرها Super Admin بس');
        }
        if (a.dept === 'techoffice' && a.new_role === 'admin') throw new Error('المكتب الفني بيتبع مدير الإدارة الهندسية ومدير المشروع، فمالوش مدير قسم لوحده');
        if (a.new_role === 'admin' && /^eng_/.test(a.dept)) throw new Error('القسم ده بيتبع مدير الإدارة الهندسية على طول');
        t.departments = t.departments.filter(function (x) { return x.id !== a.dept; });
        if (a.new_role) t.departments.push({ id: a.dept, role: a.new_role });
      } else if (fn === 'set_super_admin') {
        if (!sup) throw new Error('الـ Super Admin بس');
        if (!a.val && !supers(t.id)) throw new Error('لازم يفضل Super Admin واحد على الأقل');
        t.is_super_admin = !!a.val;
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
      } else if (fn === 'staff_directory') {
        var every = sup || act && adm(me, 'hr'), lead = projs(me).filter(function (p) { return p.role === 'manager'; }).map(function (p) { return p.id; });
        out = d.users.filter(function (x) { return every || x.id === me.id || canManage(x) || projs(x).some(function (p) { return lead.indexOf(p.id) >= 0; }); }).map(function (x) {
          return { id: x.id, is_super_admin: !!x.is_super_admin, roles: x.departments, email: x.email, full_name: x.full_name, job_title: x.job_title || '', hire_date: every || x.id === me.id ? x.hire_date || null : null, emp_code: every || x.id === me.id ? x.emp_code || '' : null, status: x.status, attendance_required: x.attendance_required, departments: x.departments.map(function (y) { return y.id; }),
            projects: projs(x).filter(function (p) { return every || all || x.id === me.id || lead.indexOf(p.id) >= 0; }).map(function (p) { return { id: p.id, name: p.name, role: p.role }; }) };
        });
      } else if (fn === 'set_project_member') {
        if (!t || !canAssign(t)) throw new Error('الموظف ده مش من صلاحيتك');
        var old = d.members.filter(function (m) { return m.user === t.id && m.project === a.p_project; })[0];
        if (a.new_role === 'manager' && !head && d.members.some(function (m) { return m.project === a.p_project && m.role === 'manager' && m.user !== t.id; })) throw new Error('المشروع ليه مدير بالفعل. تبديله عند مدير القطاع أو الـ Super Admin.');
        d.members = d.members.filter(function (m) { return m !== old; });
        if (a.new_role === 'manager') d.members.forEach(function (m) { if (m.project === a.p_project && m.role === 'manager') { m.role = 'member'; note([m.user], 'اتغيّر مدير المشروع', a.p_name, 'projects'); } });
        if (a.new_role) {
          d.members.push({ project: a.p_project, name: a.p_name, user: t.id, role: a.new_role });
          if ((!old || old.role !== a.new_role) && t.id !== me.id) note([t.id], a.new_role === 'manager' ? 'بقيت مدير مشروع' : 'اتعيّنت على مشروع', a.p_name, 'projects');
        }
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
        jt.job_title = String(a.p_title || '').trim();
      } else if (fn === 'set_employee_info') { // phase7_employee_info.sql
        if (!sup && !hrHead) throw new Error('بيانات الموظف يكتبها الـ Super Admin أو مدير الموارد البشرية بس');
        var ei = d.users.filter(function (u) { return u.email === String(a.p_email).toLowerCase(); })[0], ec = String(a.p_code || '').trim(); if (!ei) throw new Error('الحساب مش موجود');
        if (a.p_hire_date && (a.p_hire_date < '1950-01-01' || a.p_hire_date > addDays(today(), 366))) throw new Error('تاريخ التعيين مش مظبوط');
        var same = ec && d.users.filter(function (u) { return u !== ei && String(u.emp_code || '').toLowerCase() === ec.toLowerCase(); })[0]; if (same) throw new Error('الكود ده متسجل للموظف: ' + same.full_name);
        ei.hire_date = a.p_hire_date || null; ei.emp_code = ec;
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
        a.p_workers.forEach(function (w) { if (w.d === false && !w.s) throw new Error('اختار يوم كامل أو سهرة للعامل: ' + w.n); });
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
