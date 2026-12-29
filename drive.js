/**
 * Heritage Coding PWA — الاتصال بجوجل درايف مباشرة من المتصفح.
 * Auth: تسجيل دخول جوجل (OAuth) بصلاحية drive.file — الآب يشوف بس الملفات اللي هو عملها.
 * D: عمليات الدرايف. SERVER: نفس دوال Code.gs بتاعة نسخة Apps Script، بس async.
 */

// الترتيب: تطبيق المرمم المصري / 01 - المشروعات / الموقع / 01 - توثيق قبل الأعمال / الدور / الفراغ / النوع / العنصر
var APP_ROOT_NAME = '01 - المشروعات', OLD_ROOT_NAME = 'Heritage Coding — مشاريع التكويد', BEFORE_NAME = '01 - توثيق قبل الأعمال';
var CATS = [
  { kind: 'WL', name: 'WL - الحوائط' },
  { kind: 'D', name: 'D - الأبواب' },
  { kind: 'W', name: 'W - الشبابيك' },
  { kind: 'FL', name: 'FL - الأرضيات' },
  { kind: 'CL', name: 'CL - الأسقف' }
];
var KIND_NAMES = { space: 'فراغ', zone: 'زون', WL: 'وجه حائط', D: 'باب', W: 'شباك', FL: 'أرضية', CL: 'سقف', SKYLIGHT: 'سكاي لايت' };
var FOLDER_MIME = 'application/vnd.google-apps.folder';

/** الملفات على OneDrive: الوصول عن طريق سيرفر الشركة بس، ودخول جوجل القديم ما بيفتحش المشروعات. */
function filesOnOneDrive() { return (window.HERITAGE_CONFIG || {}).filesStore === 'onedrive'; }
/** رقم ملف OneDrive؟ (أرقام جوجل شكلها مختلف) */
function isOneDriveId(id) { return /^01[A-Z2-7]{32}$/.test(id || ''); }
/** روابط الملفات. OneDrive: الرابط الحقيقي بيتجاب من السيرفر وقت الضغط (openFileLink). */
function folderLink(id) { return isOneDriveId(id) ? Auth.redirectUri() + '#od=' + id : 'https://drive.google.com/drive/folders/' + id; }
function sheetLink(id) { return isOneDriveId(id) ? Auth.redirectUri() + '#od=' + id : 'https://docs.google.com/spreadsheets/d/' + id; }
function fileLink(id) { return isOneDriveId(id) ? Auth.redirectUri() + '#odf=' + id : 'https://drive.google.com/file/d/' + id + '/view'; }
/** od = صفحته على OneDrive (لصاحب صلاحية على الحساب)، odf = الملف نفسه عن طريق التطبيق. */
function fileLinkUrl(hash) {
  var m = /#(odf?)=(01[A-Z2-7]{32})$/.exec(hash || ''); if (!m) return null;
  return m[1] === 'odf' ? D.readImageUrl(m[2]) : D.link(m[2]);
}
document.addEventListener('click', function (ev) {
  var a = ev.target.closest && ev.target.closest('a[href*="#od"]'), p = a && fileLinkUrl(a.getAttribute('href')); if (!p) return;
  ev.preventDefault();
  var w = window.open('', '_blank'); // لازم تتفتح مع الضغطة نفسها، وإلا المتصفح بيمنعها
  p.then(function (u) { if (w) w.location.href = u; else location.href = u; }, function (e) { if (w) w.close(); fail(e); });
});
/** رابط من سجل الإكسل: التطبيق بيتفتح وبيودّي على الفولدر. */
function openHashLink() {
  var h = location.hash; if (!/^#odf?=/.test(h) || !useDriveServer()) return;
  history.replaceState(null, '', location.pathname + location.search);
  var p = fileLinkUrl(h); if (p) p.then(function (u) { location.href = u; }, fail);
}

// ================= تسجيل الدخول =================
var Auth = (function () {
  // hc_token3: اتضافت صلاحية الإيميل (لنظام الحضور)، فالتوكن القديم مايتقبلش ويتطلب دخول جديد
  // نوعين دخول: staff = الإيميل بس (الموظفين — الحضور)، full = الإيميل + الدرايف (فريق التوثيق والإدارة)
  var KEY = 'hc_token3', SKEY = 'hc_state', KKEY = 'hc_kind';
  var SCOPES = { staff: 'email', full: 'email https://www.googleapis.com/auth/drive' };
  function cfg() { return window.HERITAGE_CONFIG || {}; }
  function redirectUri() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
  function get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function token(minMinutes) {
    var t = get();
    return t && t.exp - Date.now() > (minMinutes || 1) * 60000 ? t.token : null;
  }
  /** يقرا التوكن من الرابط بعد الرجوع من جوجل. يرجّع 'ok' أو رسالة خطأ أو ''. */
  function consumeRedirect() {
    var h = location.hash.slice(1);
    if (!/(access_token|error)=/.test(h)) return '';
    var q = new URLSearchParams(h);
    history.replaceState(null, '', location.pathname + location.search);
    if (q.get('state') !== localStorage.getItem(SKEY)) return 'رد تسجيل الدخول مش مطابق — جرّب تاني';
    localStorage.removeItem(SKEY);
    if (q.get('error')) return q.get('error');
    localStorage.setItem(KEY, JSON.stringify({ token: q.get('access_token'), exp: Date.now() + (+q.get('expires_in') || 3600) * 1000, scope: q.get('scope') || '' }));
    return 'ok';
  }
  /** شغال بدخول جوجل بصلاحية الدرايف؟ حساب الشركة له الأولوية دايمًا: دخول جوجل قديم على نفس الجهاز ما يأثرش عليه. */
  function hasDrive() { if (filesOnOneDrive() || typeof SB !== 'undefined' && SB.signedIn()) return false; var t = get(); return !!(t && /auth\/drive(\s|$)/.test(t.scope || '')); }
  function kind() { return localStorage.getItem(KKEY) || 'full'; }
  function signIn(silent, k) {
    if (k) localStorage.setItem(KKEY, k);
    if (!cfg().clientId) { alert('لسه مفيش Client ID في config.js'); return; }
    var st = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem(SKEY, st);
    var p = {
      client_id: cfg().clientId, redirect_uri: redirectUri(), response_type: 'token',
      // full: صلاحية الدرايف كاملة علشان الآب يشوف المشاريع اللي حساب تاني شاركها معاك
      scope: SCOPES[kind()] || SCOPES.full, include_granted_scopes: 'true', state: st
    };
    if (silent) p.prompt = 'none';
    location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams(p).toString();
  }
  function clear() { localStorage.removeItem(KEY); }
  return { token: token, consumeRedirect: consumeRedirect, signIn: signIn, clear: clear, redirectUri: redirectUri, hasDrive: hasDrive, kind: kind };
})();

// ================= عمليات الدرايف =================
var DriveReal = (function () {
  var API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';

  function req(method, url, body, headers, attempt) {
    attempt = attempt || 0;
    var tok = Auth.token();
    if (!tok) return Promise.reject(new Error('AUTH: انتهت جلسة الدخول — سجّل دخول تاني'));
    return fetch(url, { method: method, headers: Object.assign({ Authorization: 'Bearer ' + tok }, headers || {}), body: body })
      .then(function (r) {
        if (r.status === 401) { Auth.clear(); throw new Error('AUTH: انتهت جلسة الدخول — سجّل دخول تاني'); }
        if ((r.status === 429 || r.status === 403 || r.status >= 500) && attempt < 5) {
          return r.text().then(function (t) {
            if (r.status === 403 && !/rate|limit/i.test(t)) throw new Error('الدرايف رفض الطلب: ' + t.slice(0, 200));
            return new Promise(function (res) { setTimeout(res, 600 * Math.pow(2, attempt) + Math.random() * 400); })
              .then(function () { return req(method, url, body, headers, attempt + 1); });
          });
        }
        if (!r.ok) return r.text().then(function (t) { throw new Error('الدرايف (' + r.status + '): ' + t.slice(0, 200)); });
        if (r.status === 204) return null;
        return /json/.test(r.headers.get('content-type') || '') ? r.json() : r.text();
      }, function () { throw new Error('مفيش اتصال بالإنترنت — اتأكد من الشبكة وجرّب تاني'); });
  }
  function json(method, url, obj) { return req(method, url, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=UTF-8' }); }
  function qs(o) { return new URLSearchParams(o).toString(); }
  function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'"); }

  function list(q, fields) {
    var out = [];
    function page(tok) {
      var p = { q: q + ' and trashed=false', fields: 'nextPageToken,files(' + (fields || 'id,name') + ')', pageSize: 1000, spaces: 'drive' };
      if (tok) p.pageToken = tok;
      return req('GET', API + '?' + qs(p)).then(function (r) {
        out = out.concat(r.files || []);
        return r.nextPageToken ? page(r.nextPageToken) : out;
      });
    }
    return page();
  }
  function multipart(url, meta, blob) {
    var b = 'hc' + Date.now().toString(36) + Math.random().toString(36).slice(2);
    var body = new Blob(['--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) +
      '\r\n--' + b + '\r\nContent-Type: ' + (blob.type || 'application/octet-stream') + '\r\n\r\n', blob, '\r\n--' + b + '--']);
    return req('POST', url, body, { 'Content-Type': 'multipart/related; boundary=' + b });
  }

  return {
    createFolder: function (name, parent, extra) {
      var meta = Object.assign({ name: name, mimeType: FOLDER_MIME }, extra || {});
      if (parent) meta.parents = [parent];
      return json('POST', API + '?fields=id', meta).then(function (r) { return r.id; });
    },
    findByProp: function (key) {
      return list("appProperties has { key='" + key + "' and value='1' }", 'id,name,description,createdTime,ownedByMe')
        .then(function (fs) { return fs.sort(function (a, b) { return a.createdTime < b.createdTime ? 1 : -1; }); });
    },
    share: function (id, email) {
      return json('POST', API + '/' + id + '/permissions?sendNotificationEmail=false&fields=id', { type: 'user', role: 'writer', emailAddress: email });
    },
    listPermissions: function (id) {
      return req('GET', API + '/' + id + '/permissions?fields=permissions(id,emailAddress,displayName,role,type)').then(function (r) { return r.permissions || []; });
    },
    /** فولدرات اتشاركت معايا بالاسم ده (احتياطي لو الخصائص مش باينة للحساب التاني). */
    findSharedFolders: function (name) {
      return list("name='" + esc(name) + "' and mimeType='" + FOLDER_MIME + "' and sharedWithMe", 'id,name,createdTime,ownedByMe');
    },
    listFolders: function (parent) {
      return list("'" + parent + "' in parents and mimeType='" + FOLDER_MIME + "'", 'id,name,description,createdTime');
    },
    findFile: function (parent, name) {
      return list("'" + parent + "' in parents and name='" + esc(name) + "'").then(function (fs) { return fs[0] ? fs[0].id : null; });
    },
    uploadFile: function (name, parent, blob, convertTo) {
      var meta = { name: name, parents: [parent] };
      if (convertTo) meta.mimeType = convertTo;
      return multipart(UP + '?uploadType=multipart&fields=id', meta, blob).then(function (r) { return r.id; });
    },
    readText: function (id) { return req('GET', API + '/' + id + '?alt=media'); },
    /** يقرا صورة من الدرايف ويرجّع رابط محلي (blob) يتعرض في الآب أو التقرير. */
    readImageUrl: function (id) {
      var tok = Auth.token();
      if (!tok) return Promise.reject(new Error('AUTH: انتهت جلسة الدخول — سجّل دخول تاني'));
      return fetch(API + '/' + id + '?alt=media', { headers: { Authorization: 'Bearer ' + tok } }).then(function (r) {
        if (!r.ok) throw new Error('مش قادر أقرا الصورة (' + r.status + ')');
        return r.blob();
      }).then(function (b) { return URL.createObjectURL(b); });
    },
    link: function (id) { return Promise.resolve('https://drive.google.com/open?id=' + id); },
    projects: function () { return Promise.resolve(null); }, // ربط المشروعات بمواقع الشركة بيتعمل على السيرفر بس
    me: function () { return req('GET', 'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)').then(function (r) { return r.user || {}; }); },
    writeMedia: function (id, blob) { return req('PATCH', UP + '/' + id + '?uploadType=media&fields=id', blob, { 'Content-Type': blob.type || 'application/octet-stream' }); },
    patch: function (id, meta, addParent, removeParent) {
      var p = { fields: 'id' };
      if (addParent) p.addParents = addParent;
      if (removeParent) p.removeParents = removeParent;
      return json('PATCH', API + '/' + id + '?' + qs(p), meta || {});
    }
  };
})();

// نسخة وهمية من الدرايف للتجربة المحلية (?mock=1)
var DriveMock = (function () {
  var db = JSON.parse(localStorage.getItem('hc_mock') || '{"files":{}}');
  function save() { localStorage.setItem('hc_mock', JSON.stringify(db)); }
  function id() { return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function wait(v) { return new Promise(function (r) { setTimeout(function () { r(v); }, 15); }); }
  function blobText(b) { return b.text ? b.text() : Promise.resolve(''); }
  function live(f) { return f && !f.trashed; }
  return {
    db: db,
    createFolder: function (name, parent, extra) {
      var i = id(); db.files[i] = Object.assign({ id: i, name: name, mimeType: FOLDER_MIME, parents: parent ? [parent] : [], createdTime: new Date().toISOString() }, extra || {}); save(); return wait(i);
    },
    findByProp: function (key) {
      return wait(Object.keys(db.files).map(function (k) { return db.files[k]; })
        .filter(function (f) { return live(f) && f.appProperties && f.appProperties[key] === '1'; })
        .map(function (f) { return Object.assign({ ownedByMe: true }, f); }).reverse());
    },
    share: function (i, email) {
      var f = db.files[i]; f.shared = (f.shared || []).concat(email); save(); return wait({ id: 'perm' });
    },
    listPermissions: function (i) {
      var f = db.files[i];
      return wait([{ emailAddress: 'owner@example.com', role: 'owner', type: 'user' }].concat((f.shared || []).map(function (e) { return { emailAddress: e, role: 'writer', type: 'user' }; })));
    },
    findSharedFolders: function () { return wait([]); },
    listFolders: function (parent) {
      return wait(Object.keys(db.files).map(function (k) { return db.files[k]; })
        .filter(function (f) { return live(f) && f.mimeType === FOLDER_MIME && f.parents.indexOf(parent) >= 0; }));
    },
    findFile: function (parent, name) {
      var f = Object.keys(db.files).map(function (k) { return db.files[k]; }).filter(function (f) { return live(f) && f.name === name && f.parents.indexOf(parent) >= 0; })[0];
      return wait(f ? f.id : null);
    },
    uploadFile: function (name, parent, blob, convertTo) {
      var i = id();
      var keep = /json|csv/.test(blob.type);
      var small = /^image\//.test(blob.type) && blob.size < 150000;
      var read = keep ? blobText(blob) : small ? new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.readAsDataURL(blob); }) : Promise.resolve('');
      return read.then(function (t) {
        db.files[i] = { id: i, name: name, parents: [parent], mimeType: convertTo || blob.type, size: blob.size, text: t }; save(); return i;
      });
    },
    readText: function (i) { return wait(db.files[i].text); },
    readImageUrl: function (i) { return wait((db.files[i] && db.files[i].text) || 'icon-192.png'); },
    link: function (i) { return wait('icon-192.png?' + i); },
    me: function () { return wait({ displayName: PROF && PROF.full_name || 'مستخدم تجريبي' }); },
    projects: function () { // نفس syncProjects_ في Code.gs
      if (!SB.signedIn()) return wait(null);
      var self = this, all = function () { return Object.keys(db.files).map(function (k) { return db.files[k]; }).filter(live); };
      var root = all().filter(function (f) { return f.appProperties && f.appProperties.hcRoot; })[0];
      return (root ? Promise.resolve(root.id) : this.createFolder(APP_ROOT_NAME, null, { appProperties: { hcRoot: '1' } })).then(function (rid) {
        var kids = function () { return all().filter(function (f) { return f.mimeType === FOLDER_MIME && f.parents.indexOf(rid) >= 0; }); };
        var d = AttMock.db();
        return attSiteLinks(d.sites, kids()).filter(function (o) { return o.changed; }).reduce(function (p, o) {
          return p.then(function () { return o.folder || self.createFolder(o.site.name, rid, { description: attEmptyProject(o.site), appProperties: { hcProject: '1' } }); })
            .then(function (fid) { o.site.project = fid; });
        }, Promise.resolve()).then(function () { AttMock.save(d); return attProjectList(d.sites, kids()); });
      });
    },
    writeMedia: function (i, blob) { return (/^image\//.test(blob.type) ? new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.readAsDataURL(blob); }) : blobText(blob)).then(function (t) { db.files[i].text = t; save(); return { id: i }; }); },
    patch: function (i, meta, add, remove) {
      var f = db.files[i]; if (!f) return Promise.reject(new Error('mock: file not found ' + i));
      Object.assign(f, meta || {});
      if (remove) f.parents = f.parents.filter(function (x) { return x !== remove; });
      if (add) f.parents.push(add);
      save(); return wait({ id: i });
    },
    pathOf: function (i) { var parts = []; var f = db.files[i]; while (f) { parts.unshift(f.name); f = db.files[f.parents[0]]; } return parts.join(' / '); }
  };
})();

// ================= الدرايف عن طريق السيرفر (موظفين إيميلات الشركة — قطاع المشروعات) =================
// نفس دوال DriveReal، بس كل عملية بتروح لسيرفر الحضور (Apps Script) وهو بيشتغل على فولدر المشاريع بتاع الشركة.
var DriveServer = (function () {
  function call(op, args) { return ATT.call('drive', { op: op, args: args || {} }); }
  function toB64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result).replace(/^data:[^,]*,/, '')); };
      r.onerror = function () { rej(new Error('مش قادر أقرا الملف')); };
      r.readAsDataURL(blob);
    });
  }
  function b64ToBlob(b64, mime) {
    var bin = atob(b64), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime || 'application/octet-stream' });
  }
  return {
    createFolder: function (name, parent, extra) { return call('createFolder', { name: name, parent: parent, extra: extra || null }); },
    findByProp: function (key) { return call('findByProp', { key: key }); },
    share: function (id, email) { return call('share', { id: id, email: email }); },
    listPermissions: function (id) { return call('listPermissions', { id: id }); },
    findSharedFolders: function (name) { return call('findSharedFolders', { name: name }); },
    listFolders: function (parent) { return call('listFolders', { parent: parent }); },
    findFile: function (parent, name) { return call('findFile', { parent: parent, name: name }); },
    uploadFile: function (name, parent, blob, convertTo) {
      return toB64(blob).then(function (b64) { return call('uploadFile', { name: name, parent: parent, b64: b64, mime: blob.type || 'application/octet-stream', convertTo: convertTo || '' }); });
    },
    readText: function (id) { return call('readText', { id: id }); },
    readImageUrl: function (id) { return call('readImage', { id: id }).then(function (r) { return URL.createObjectURL(b64ToBlob(r.b64, r.mime)); }); },
    me: function () { return call('me'); },
    link: function (id) { return call('link', { id: id }); },
    projects: function () { return call('projects'); },
    writeMedia: function (id, blob) { return toB64(blob).then(function (b64) { return call('writeMedia', { id: id, b64: b64, mime: blob.type || 'application/octet-stream' }); }); },
    patch: function (id, meta, addParent, removeParent) { return call('patch', { id: id, meta: meta || {}, addParent: addParent || '', removeParent: removeParent || '' }); }
  };
})();

/** داخل بإيميل الشركة؟ يبقى الدرايف عن طريق السيرفر. */
function useDriveServer() { return filesOnOneDrive() || typeof SB !== 'undefined' && SB.signedIn(); }
var D = /[?&]mock=1/.test(location.search) ? DriveMock : (function () {
  var o = {};
  Object.keys(DriveReal).forEach(function (k) {
    o[k] = function () { var impl = useDriveServer() ? DriveServer : DriveReal; return impl[k].apply(impl, arguments); };
  });
  return o;
})();

// ================= مكان التوثيق أثناء الأعمال: الفراغ والعنصر =================
var ELEMS = [['WL', 'حائط'], ['D', 'باب'], ['W', 'شباك'], ['FL', 'أرضية'], ['CL', 'سقف'], ['OT', 'عنصر تاني']];
function elemAr(k) { var m = ELEMS.filter(function (x) { return x[0] === k; })[0]; return m ? m[1] : k === 'SKYLIGHT' ? KIND_NAMES[k] : ''; }
function entryRows(p, e) { return (e.codes || []).map(function (c) { return p.rows.filter(function (r) { return r.code === c; })[0]; }).filter(Boolean); }
/** اسم الفراغ: من التكويد، أو اللي الموظف كتبه. */
function entrySpace(p, e) {
  if (e.place) return e.place;
  var r = entryRows(p, e)[0]; if (!r) return '';
  var c = r.kind === 'space' ? r.code : r.space, s = p.rows.filter(function (x) { return x.kind === 'space' && x.code === c; })[0];
  if (!c) return r.level ? 'الدور ' + r.level : ''; // عنصر على الدور من غير فراغ (سكاي لايت)
  return c + (isProposed_(s) ? ' (مقترح)' : '') + (s && s.usage ? ' - ' + s.usage : '');
}
function entryElem(p, e) {
  var l = entryRows(p, e).filter(function (r) { return r.kind !== 'space' && r.kind !== 'zone'; }).map(function (r) { return elemAr(r.kind) + ' ' + r.code + (isProposed_(r) ? ' (مقترح)' : ''); });
  if (e.elem) l.push(e.elem === 'OT' && e.elemNote ? e.elemNote : elemAr(e.elem) + (e.elemNote ? ' ' + e.elemNote : ''));
  return l.join(' ، ');
}

// ================= فحص project.json =================
/**
 * أي عضو في المشروع يقدر يكتب الملف ده، وقيمه بتتحط جوه الصفحة. الأكواد والأرقام والمراحل بتتنضّف من علامات HTML هنا،
 * مرة لما الملف يتقري ومرة قبل ما يتعرض. النصوص الحرة (أسماء وملاحظات) بتفضل زي ما هي لأن العرض بيعدّيها على esc.
 */
var PJ_IDS = {}, PJ_NUMS = { percent: 1, leaves_moving: 1, leaves_fixed: 1 };
['id', 'kind', 'code', 'level', 'space', 'zone', 'type', 'serial', 'number', 'opens_into', 'adjacent', 'wall_number', 'elem', 'date', 'created', 'started', 'uid',
  'fileId', 'refFileId', 'sheetId', 'f', 't', 'o', 'ot'].forEach(function (k) { PJ_IDS[k] = 1; });
function pjId_(v) { return typeof v === 'number' || typeof v === 'boolean' || v == null ? v : String(v).replace(/[<>"'`&\\\u0000-\u001f\u2028\u2029]/g, ''); }
function pjUrl_(v) { return typeof v === 'string' && /^https?:\/\/[^\s<>"'`\\]+$/.test(v) ? v : ''; }
// ================= استيراد التكويد: الأدوار من الدفعة =================
/** أسماء الأدوار من الدفعة: "levels":[{code,name}] أو plans.<الرمز>.name. */
function batchLevelNames_(batch) {
  var n = {};
  if (!batch || Array.isArray(batch)) return n;
  (Array.isArray(batch.levels) ? batch.levels : []).forEach(function (l) { if (l && l.code) n[String(l.code).toUpperCase().trim()] = String(l.name || '').trim(); });
  Object.keys(batch.plans && typeof batch.plans === 'object' ? batch.plans : {}).forEach(function (k) { var x = batch.plans[k]; if (x && x.name && !n[k.toUpperCase()]) n[k.toUpperCase()] = String(x.name).trim(); });
  return n;
}
/** يعمل الأدوار اللي فراغاتها في الدفعة ومش موجودة، ويحط الاسم للدور اللي ملوش اسم. */
function addBatchLevels_(p, batch) {
  var names = batchLevelNames_(batch);
  p.rows.forEach(function (r) {
    if ((r.kind === 'space' || p.verbatim) && r.level && !p.levels.some(function (l) { return l.code === r.level; })) p.levels.push({ code: r.level, name: names[r.level] || (r.level === 'ST' ? 'السلالم' : ''), plans: [] });
  });
  p.levels.forEach(function (l) { if (!l.name && names[l.code]) l.name = names[l.code]; });
}
/** ملخص المعاينة لكل دور: جديد ولا موجود، وعدد الفراغات الجديدة والمتحدثة، وباقي العناصر، وفيه مسقط ولا لأ. */
function batchLevelSummary_(was, p, results) {
  var out = {}, byId = {}, spLevel = {};
  p.rows.forEach(function (r) { byId[r.id] = r; if (r.kind === 'space' && r.code) spLevel[r.code] = r.level; });
  results.forEach(function (x) {
    var r = byId[x.id] || {}, lv = r.kind === 'space' ? r.level : p.verbatim && r.level || spLevel[r.space] || '';
    if (!lv) return;
    var o = out[lv] = out[lv] || { code: lv, spNew: 0, spUpd: 0, other: 0 };
    if (r.kind === 'space') { if (x.status === 'جديد') o.spNew++; else o.spUpd++; } else o.other++;
  });
  return Object.keys(out).map(function (k) {
    var old = was.levels.filter(function (l) { return l.code === k; })[0], now = p.levels.filter(function (l) { return l.code === k; })[0] || {};
    return Object.assign(out[k], { name: now.name || '', isNew: !old, hasPlan: !!(old && old.plans && old.plans.length) });
  }).sort(function (a, b) { return a.code < b.code ? -1 : 1; });
}

function cleanProject_(p, id) {
  function list(v) { return Array.isArray(v) ? v : []; }
  function ids(o) { Object.keys(o || {}).forEach(function (k) { if (k === 'names') return; if (o[k] && typeof o[k] === 'object') ids(o[k]); else o[k] = pjId_(o[k]); }); }
  function walk(o) {
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (k === 'folders') ids(v);
      else if (k === 'photoMeta') return;
      else if (k === 'photos' || k === 'codes' || k === 'entries') o[k] = list(v).filter(function (x) { return x != null; }).map(function (x) { if (k !== 'codes' && typeof x === 'object' && !Array.isArray(x)) { walk(x); return x; } return pjId_(x); });
      else if (k === 'stage') o[k] = ['before', 'during', 'after'].indexOf(v) >= 0 ? v : 'during';
      else if (k === 'folderUrl' || k === 'sheetUrl') o[k] = pjUrl_(v);
      else if (PJ_NUMS[k]) o[k] = v == null || v === '' || !isFinite(+v) ? null : +v;
      else if (PJ_IDS[k] === 1) o[k] = pjId_(v);
      else if (v && typeof v === 'object') walk(v);
    });
  }
  p.rows = list(p.rows); p.levels = list(p.levels);
  walk(p);
  if (id) p.id = id; // رقم المشروع هو فولدره، مش اللي مكتوب جوه الملف
  return p;
}
// ================= المنطق (نفس Code.gs) =================
var SERVER = (function () {
  var cache = {};          // id -> { p, jsonId }
  var inboxMeta = {};      // صور اترفعت ولسه ما اتنقلتش: fid -> {name, parent}
  var siteNames = {};      // اسم المشروع هو اسم الموقع في «مواقع الشركة»: id -> name
  var rootId = null;
  var chain = Promise.resolve();

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  var folderUrl = folderLink;
  function b64Blob(b64, mime) {
    var bin = atob(b64), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime || 'application/octet-stream' });
  }
  function pool(items, n, fn) {
    var i = 0, res = [];
    function next() {
      if (i >= items.length) return Promise.resolve();
      var k = i++;
      return Promise.resolve(fn(items[k], k)).then(function (v) { res[k] = v; return next(); });
    }
    var workers = [];
    for (var j = 0; j < Math.min(n, items.length); j++) workers.push(next());
    return Promise.all(workers).then(function () { return res; });
  }
  /** عمليات التعديل بتتنفذ واحدة ورا التانية علشان ما تبوظش بعض. */
  function serial(fn) {
    var r = chain.then(fn, fn);
    chain = r.catch(function () { });
    return r;
  }

  function rootFolder(noCreate) {
    if (rootId) return Promise.resolve(rootId);
    function byName(n) { return D.findSharedFolders(n).catch(function () { return []; }); }
    return Promise.all([D.findByProp('hcRoot'), byName(OLD_ROOT_NAME), byName(APP_ROOT_NAME)]).then(function (res) {
      var fs = res[0]; res[1] = res[1].concat(res[2]);
      // لو فيه فولدر مشاريع متشارك معاك من حساب تاني، نشتغل عليه هو
      var shared = fs.filter(function (f) { return f.ownedByMe === false; });
      if (!shared.length) shared = res[1].filter(function (f) { return f.ownedByMe === false; });
      if (shared.length) return (rootId = shared[shared.length - 1].id);
      if (fs.length) return (rootId = fs[fs.length - 1].id);
      if (noCreate) return null;
      return D.createFolder(APP_ROOT_NAME, null, { appProperties: { hcRoot: '1' } }).then(function (id) { return (rootId = id); });
    });
  }

  function loadProject(id, fresh) {
    if (cache[id] && !fresh) return Promise.resolve(cache[id]);
    // رقم ملف المشروع معروف من قبل كده: بنقراه على طول (طلب واحد بدل اتنين). لو القراية فشلت بندوّر عليه من الأول
    var known = cache[id] && cache[id].jsonId;
    var text = function (jid) {
      if (!jid) throw new Error('ملف المشروع مش موجود');
      return D.readText(jid).then(function (t) { return { jid: jid, t: t }; });
    };
    var find = function () { return D.findFile(id, 'project.json').then(text); };
    return (known ? text(known).catch(find) : find()).then(function (x) {
      var p = typeof x.t === 'string' ? JSON.parse(x.t) : x.t;
      cleanProject_(p, id);
      p.rows.forEach(polyOf_); p.types = p.types || { W: [], D: [] };
      p.folders.names = p.folders.names || {}; p.photoMeta = p.photoMeta || {};
      return (cache[id] = { p: p, jsonId: x.jid });
    });
  }

  var sheetTimers = {};
  function saveProject(entry, p) {
    p.updated = new Date().toISOString();
    var blob = new Blob([JSON.stringify(p)], { type: 'application/json' });
    var w = entry.jsonId ? D.writeMedia(entry.jsonId, blob) : D.uploadFile('project.json', p.id, blob).then(function (jid) { entry.jsonId = jid; });
    return w.then(function () {
      entry.p = p; cache[p.id] = entry;
      clearTimeout(sheetTimers[p.id]);
      sheetTimers[p.id] = setTimeout(function () {
        writeSheet(p).catch(function (e) { console.warn('sheet', e); });
        if (p.during && p.during.sheetId) D.writeMedia(p.during.sheetId, new Blob([workCsv(p)], { type: 'text/csv' })).catch(function (e) { console.warn('work sheet', e); });
      }, 2500);
    });
  }

  /** يحمّل المشروع، يشتغل على نسخة، ويحفظ لو نجح. */
  function mutate(id, fn) {
    return serial(function () {
      // نقرا آخر نسخة من الدرايف قبل أي تعديل، علشان لو حد تاني من الفريق عدّل في نفس المشروع ما نمسحش شغله
      return loadProject(id, true).then(function (entry) {
        var p = clone(entry.p);
        return Promise.resolve(fn(p)).then(function (result) {
          if (result && result.__noSave) return result.value;
          return saveProject(entry, p).then(function () { return result; });
        });
      });
    });
  }

  function clientView(p) {
    var v = cleanProject_(clone(p));
    v.name = siteNames[p.id] || p.name;
    v.folderUrl = folderUrl(p.id);
    v.sheetUrl = p.sheetId ? sheetLink(p.sheetId) : '';
    if (v.during) {
      v.during.folderUrl = folderUrl(p.during.folders.root);
      v.during.sheetUrl = p.during.sheetId ? sheetLink(p.during.sheetId) : '';
      v.during.boqFolderUrl = {};
      Object.keys(p.during.folders.boq).forEach(function (n) { v.during.boqFolderUrl[n] = folderUrl(p.during.folders.boq[n]); });
    }
    return v;
  }
  function levelOf(p, code) {
    for (var i = 0; i < p.levels.length; i++) if (p.levels[i].code === code) return p.levels[i];
    throw new Error('الدور مش موجود: ' + code);
  }

  function ensureName(p, fid, name) {
    if (p.folders.names[fid] === name) return Promise.resolve(fid);
    return D.patch(fid, { name: name }).then(function () { p.folders.names[fid] = name; return fid; });
  }
  function mkFolder(p, name, parent) {
    return D.createFolder(name, parent).then(function (fid) { p.folders.names[fid] = name; return fid; });
  }
  /** صور التوثيق: 02 - توثيق أثناء الأعمال / البند / فولدر لكل يوم باسم التاريخ. */
  function boqFolder(p, no) {
    var fs = p.during.folders, it = boqOf(p, no);
    if (fs.boq[no]) return Promise.resolve(fs.boq[no]);
    return mkFolder(p, safeName(no) + ' - ' + safeName(it ? it.title : '').slice(0, 60), fs.root).then(function (f) { fs.boq[no] = f; return f; });
  }
  function dayFolder(p, no, date) {
    var fs = p.during.folders, k = no + '|' + date; fs.day = fs.day || {};
    if (fs.day[k]) return Promise.resolve(fs.day[k]);
    return boqFolder(p, no).then(function (b) { return mkFolder(p, date, b); }).then(function (f) { fs.day[k] = f; return f; });
  }
  /** الفولدر اللي فيه الصورة فعلًا. الصور القديمة (قبل فولدرات الأيام) في فولدر البند. */
  function photoDir(p, e, ph) { return ph && ph.d || p.during.folders.boq[e.boq] || p.during.folders.root; }

  /** فولدر «توثيق قبل الأعمال»: كل الأدوار جواه. المشروعات القديمة الفولدر بتاعها اتعمل وقت الترتيب، فبندوّر عليه الأول. */
  function beforeFolder(p) {
    if (p.folders.before) return Promise.resolve(p.folders.before);
    return D.findFile(p.id, BEFORE_NAME).then(function (f) { return f || mkFolder(p, BEFORE_NAME, p.id); }).then(function (f) { return (p.folders.before = f); });
  }
  function levelFolders(p) {
    var need = p.levels.filter(function (l) { return !p.folders.levels[l.code]; });
    if (!need.length) return Promise.resolve([]);
    return beforeFolder(p).then(function (root) {
      return pool(need, 4, function (l) {
        return mkFolder(p, l.code + (l.name ? ' - ' + l.name : ''), root).then(function (fid) { p.folders.levels[l.code] = fid; });
      });
    });
  }

  function spaceFolders(p, spaceRow) {
    var entry = p.folders.spaces[spaceRow.code];
    var name = spaceRow.code + (spaceRow.usage ? ' - ' + spaceRow.usage : '');
    var step = entry ? ensureName(p, entry.id, name) : mkFolder(p, name, p.folders.levels[spaceRow.level]).then(function (fid) {
      entry = { id: fid, cats: {} }; p.folders.spaces[spaceRow.code] = entry; return fid;
    });
    return step.then(function () {
      return Promise.all(CATS.filter(function (c) { return !entry.cats[c.kind]; }).map(function (c) {
        return mkFolder(p, c.name, entry.id).then(function (fid) { entry.cats[c.kind] = fid; });
      }));
    }).then(function () { return entry; });
  }

  /** have: فولدرات موجودة فعلًا على الدرايف (من محاولة استيراد ما كملتش) — بنستخدمها بدل ما نكررها. */
  function elementFolder(p, row, have) {
    var entry = p.folders.spaces[row.space], sp = findRowByCode_(p, row.space);
    if (onLevel(p, row)) return levelFolders(p).then(function () { return put(p.folders.levels[row.level]); });
    if (!sp || !row.space) return Promise.reject(new Error('العنصر ده مربوط بفراغ لسه ملوش كود (' + (row.space || '؟') + '). كوّد الفراغ الأول.'));
    var ready = entry && entry.cats[row.kind] ? Promise.resolve(entry) : spaceFolders(p, sp);
    return ready.then(function (entry) { return put(entry.cats[row.kind] || entry.id); }); // السكاي لايت ملوش فولدر نوع: جوه فولدر الفراغ على طول
    function put(parent) {
      var name = row.code || ('معلّق - ' + (row.label || row.id));
      var fid = p.folders.elements[row.id];
      return (fid ? ensureName(p, fid, name) : (have ? have(parent) : Promise.resolve({})).then(function (m) {
        if (!m[name]) return null;
        var f = m[name]; delete m[name];
        p.folders.names[f] = name; return (p.folders.elements[row.id] = f);
      }).then(function (f) { return f || mkFolder(p, name, parent).then(function (fid) { p.folders.elements[row.id] = fid; return fid; }); })).then(function (fid) { row.folderUrl = folderUrl(fid); return fid; });
    }
  }
  /** عنصر بكود على الدور كله من غير فراغ (أكواد البلان بس). */
  function onLevel(p, row) { return !!(p.verbatim && row.code && !row.space && p.levels.some(function (l) { return l.code === row.level; })); }

  function movePhotos(p, row, fileIds) {
    if (!row.space && !onLevel(p, row)) return Promise.resolve();
    return elementFolder(p, row).then(function (folder) {
      row.photos = row.photos || [];
      fileIds.forEach(function (fid) { if (row.photos.indexOf(fid) < 0) row.photos.push(fid); });
      var base = row.code || ('PENDING-' + row.id);
      return pool(row.photos, 4, function (fid, i) {
        var m = p.photoMeta[fid] || inboxMeta[fid] || { name: '', parent: '' };
        var ext = (m.name.match(/\.[a-z0-9]+$/i) || ['.jpg'])[0];
        var name = base + '_' + pad_(i + 1, 2) + ext;
        if (m.name === name && m.parent === folder) { p.photoMeta[fid] = m; return; }
        return D.patch(fid, { name: name }, m.parent !== folder ? folder : '', m.parent !== folder ? m.parent : '').catch(function (e) {
          // محاولة قديمة نقلتها قبل ما النت يقطع: يكفي الاسم
          if (m.parent === folder || !/الدرايف \(4/.test(e.message)) throw e;
          return D.patch(fid, { name: name });
        }).then(function () { p.photoMeta[fid] = inboxMeta[fid] = { name: name, parent: folder }; });
      });
    });
  }

  // ---------- السجل (Google Sheet من CSV) ----------
  var SHEET_COLS = [
    ['code', 'الكود'], ['label', 'المرجع'], ['kind', 'الفئة'], ['level', 'الدور'], ['space', 'الفراغ'], ['zone', 'الزون'],
    ['type', 'النوع'], ['serial', 'رقم النسخة'], ['number', 'الرقم'], ['orientation', 'الاتجاه'],
    ['usage', 'الاستخدام'], ['description', 'الوصف'], ['material', 'الخامة'], ['condition', 'الحالة'],
    ['opens_into', 'يفتح داخل'], ['adjacent', 'المجاور'],
    ['leaves', 'عدد الضلف'], ['leaves_moving', 'ضلف متحركة'], ['leaves_fixed', 'ضلف ثابتة'], ['pending', 'معلّق'], ['photosCount', 'عدد الصور'],
    ['folderUrl', 'فولدر الصور'], ['updated', 'آخر تحديث']
  ];
  function registerCsv(p) {
    var order = { space: 0, zone: 1, WL: 2, D: 3, W: 4, FL: 5, CL: 6, SKYLIGHT: 7 };
    var cols = p.rows.some(isProposed_) ? SHEET_COLS.concat([['status', 'حالة الكود']]) : SHEET_COLS;
    var rows = p.rows.slice().sort(function (a, b) {
      var sa = (a.kind === 'space' ? a.code : a.space) || '', sb = (b.kind === 'space' ? b.code : b.space) || '';
      if (sa !== sb) return sa < sb ? -1 : 1;
      if (order[a.kind] !== order[b.kind]) return order[a.kind] - order[b.kind];
      return (a.code || '') < (b.code || '') ? -1 : 1;
    });
    var out = [cols.map(function (c) { return c[1]; })];
    rows.forEach(function (r) {
      out.push(cols.map(function (c) {
        if (c[0] === 'kind') return KIND_NAMES[r.kind] || r.kind;
        if (c[0] === 'photosCount') return (r.photos || []).length;
        if (c[0] === 'level') return r.level || (p.verbatim && (findRowByCode_(p, r.space) || {}).level) || (r.space ? r.space.replace(/\d+$/, '') : '');
        var v = r[c[0]];
        return v === undefined || v === null ? '' : v;
      }));
    });
    return '﻿' + out.map(function (line) {
      return line.map(function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',');
    }).join('\n');
  }
  // ---------- سجل الأعمال أثناء التنفيذ (Google Sheet) ----------
  var STAGE_AR = { before: 'قبل التنفيذ', during: 'أثناء التنفيذ', after: 'بعد التنفيذ' };
  function csvLine(line) { return line.map(function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }
  function workCsv(p) {
    var d = p.during || { entries: [], boq: [] }, out = [['التاريخ', 'رقم البند', 'البند', 'الأكواد', 'الفراغ المعماري', 'العنصر المعماري', 'مرحلة العمل', 'نسبة التنفيذ %', 'ملاحظات', 'عدد الصور', 'فولدر الصور', 'بواسطة']];
    d.entries.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.created < b.created ? -1 : 1); }).forEach(function (e) {
      var item = boqOf(p, e.boq) || {}, fid = e.photos[0] && e.photos[0].d || d.folders.boq[e.boq];
      out.push([e.date, e.boq, item.title || '', (e.codes || []).join(' ، '), entrySpace(p, e), entryElem(p, e), STAGE_AR[e.stage] || '', e.percent == null ? '' : e.percent, e.note || '', e.photos.length, fid ? folderUrl(fid) : '', e.by || '']);
    });
    return '﻿' + out.map(csvLine).join('\n');
  }
  /** المقايسة: وقت التجهيز (قبل الأعمال) في p.boq، وبعد النقل لمرحلة أثناء الأعمال في p.during.boq. */
  function boqList(p) { if (p.during) return p.during.boq; if (!Array.isArray(p.boq)) p.boq = []; return p.boq; }
  function boqOf(p, no) { var b = (p.during ? p.during.boq : p.boq) || []; for (var i = 0; i < b.length; i++) if (!b[i].section && b[i].no === no) return b[i]; return null; }
  function safeName(s) { return String(s).replace(/[\/\\:*?"<>|]+/g, '-').trim(); }
  var meCache = {}; // لكل حساب اسمه: ممكن اتنين يدخلوا ورا بعض من نفس الجهاز
  function whoAmI() { var k = upWho(); return meCache[k] ? Promise.resolve(meCache[k]) : D.me().then(function (u) { return (meCache[k] = u.displayName || u.emailAddress || ''); }, function () { return ''; }); }
  /** القفل على آخر نسخة من الدرايف: ممكن اليوم يخلص والشاشة لسه مفتوحة. */
  function mayEdit(p, e) { if (!canEditEntry(p.id, e)) throw new Error(ENTRY_LOCK); }
  function mayDelete(p, e) { if (!canDeleteEntry(p.id, e)) throw new Error(ENTRY_DEL_LOCK); }
  var imgCache = {};

  function writeSheet(p) {
    var blob = new Blob([registerCsv(p)], { type: 'text/csv' });
    if (p.sheetId) return D.writeMedia(p.sheetId, blob);
    return Promise.resolve();
  }

  // ---------- الدوال اللي الواجهة بتناديها ----------
  return {
    listProjects: function () {
      var self = this;
      return D.projects().then(function (list) {
        if (!list) return self.listFolders();
        siteNames = {}; list.forEach(function (p) { siteNames[p.id] = p.name; });
        if (MOCK && !viewsAllProjects()) list = list.filter(function (p) { return PROF.projects.some(function (x) { return x.id === p.id; }); }); // نفس فلتر السيرفر (driveOp_)
        return list;
      });
    },
    /** دخول جوجل بتاع الإدارة: من فولدرات الدرايف على طول. */
    listFolders: function () {
      // المشاريع بالخاصية + فولدرات المشاريع جوه فولدر المشاريع (احتياطي للحسابات المتشارك معاها)
      return Promise.all([
        D.findByProp('hcProject'),
        rootFolder(true).then(function (r) { return r ? D.listFolders(r) : []; }).catch(function () { return []; })
      ]).then(function (res) {
        var seen = {}, fs = [];
        res[0].concat(res[1].filter(function (f) { return /"building"/.test(f.description || ''); })).forEach(function (f) {
          if (!seen[f.id]) { seen[f.id] = 1; fs.push(f); }
        });
        return fs.map(function (f) {
          var info = {}; try { info = JSON.parse(f.description || '{}'); } catch (e) { }
          return { id: f.id, name: info.name || f.name, building: info.building || '', site: info.site || '', during: !!info.during, onlyDuring: !!info.onlyDuring, empty: !!info.empty };
        });
      });
    },

    createProject: function (data) {
      var building = String(data.building || 'B01').toUpperCase().trim();
      if (!/^[A-Z0-9]+$/.test(building)) return Promise.reject(new Error('كود المبنى لازم يكون حروف إنجليزية وأرقام'));
      var levels = (data.levels || []).map(function (l) { return { code: String(l.code).toUpperCase().trim(), name: l.name || '', plans: [] }; });
      if (!levels.length) return Promise.reject(new Error('ضيف دور واحد على الأقل'));
      for (var i = 0; i < levels.length; i++) if (!/^[A-Z0-9]+$/.test(levels[i].code)) return Promise.reject(new Error('رمز الدور غير صالح: ' + levels[i].code));
      var p, desc = JSON.stringify(data.onlyDuring ? { name: data.name, site: data.site || '', building: building, onlyDuring: true } : { name: data.name, site: data.site || '', building: building });
      return serial(function () {
        // مشروع جاي من «مواقع الشركة»: الفولدر موجود، وبنجهّزه للتوثيق
        return (data.id ? D.findFile(data.id, 'project.json').then(function (j) { if (j) throw new Error('المشروع ده اتجهّز خلاص. حدّث الصفحة.'); return data.id; }) : rootFolder().then(function (root) {
          return D.createFolder(data.name + ' — ' + building, root, { description: desc, appProperties: { hcProject: '1' } });
        })).then(function (pid) {
          p = { id: pid, name: data.name, site: data.site || '', building: building, created: new Date().toISOString(), onlyDuring: !!data.onlyDuring,
            levels: levels, rows: [], types: { W: [], D: [] }, folders: { levels: {}, spaces: {}, elements: {}, names: {} }, photoMeta: {} };
          return Promise.all([
            mkFolder(p, '00 - المساقط', pid).then(function (f) { p.folders.plans = f; }),
            mkFolder(p, '99 - صور واردة', pid).then(function (f) { p.folders.inbox = f; }),
            levelFolders(p),
            D.uploadFile('سجل العناصر — ' + data.name, pid, new Blob([registerCsv(p)], { type: 'text/csv' }), 'application/vnd.google-apps.spreadsheet')
              .then(function (sid) { p.sheetId = sid; })
          ]);
        }).then(function () {
          var entry = { p: p, jsonId: null };
          return saveProject(entry, p);
        }).then(function () { return data.id ? D.patch(data.id, { description: desc }) : null; }).then(function () { return clientView(p); });
      });
    },

    getProject: function (id) { return loadProject(id, true).then(function (e) { return clientView(e.p); }); },
    /** تقارير المشروع على الدرايف: path = فولدرات جوه فولدر المشروع (بتتعمل لو مش موجودة). الملف اللي بنفس الاسم بيتبدّل. */
    saveReports: function (id, path, files) {
      var dir = path.reduce(function (p, name) {
        return p.then(function (par) { return D.findFile(par, name).then(function (f) { return f || D.createFolder(name, par); }); });
      }, Promise.resolve(id));
      return dir.then(function (fid) {
        var bad = [];
        return files.reduce(function (p, x) {
          return p.then(function () {
            return D.findFile(fid, x.name).then(function (old) { return old ? D.writeMedia(old, x.blob) : D.uploadFile(x.name, fid, x.blob); })
              .catch(function (e) { if (/^AUTH:/.test(e.message)) throw e; bad.push(x.name + ': ' + e.message); });
          });
        }, Promise.resolve()).then(function () { return { url: folderUrl(fid), bad: bad }; });
      });
    },

    addLevel: function (id, level) {
      return mutate(id, function (p) {
        var code = String(level.code).toUpperCase().trim();
        if (!/^[A-Z0-9]+$/.test(code)) throw new Error('رمز الدور غير صالح');
        if (p.levels.some(function (l) { return l.code === code; })) throw new Error('الدور موجود');
        p.levels.push({ code: code, name: level.name || '', plans: [] });
        return levelFolders(p).then(function () { return clientView(p); });
      });
    },

    /** تعديل دور: الاسم دايمًا، والرمز بس لو الدور لسه مفيهوش فراغات. */
    editLevel: function (id, oldCode, level) {
      return mutate(id, function (p) {
        var lv = levelOf(p, oldCode);
        var code = String(level.code || oldCode).toUpperCase().trim(), name = String(level.name || '').trim();
        if (!/^[A-Z0-9]+$/.test(code)) throw new Error('رمز الدور لازم حروف إنجليزي وأرقام بس');
        if (code !== oldCode) {
          if (p.rows.some(function (r) { return (r.kind === 'space' || p.verbatim) && r.level === oldCode; }))
            throw new Error('الدور ده فيه فراغات متكودة، فرمزه مش هينفع يتغير (كل الأكواد مبنية عليه). تقدر تغيّر الاسم بس.');
          if (p.levels.some(function (l) { return l.code === code; })) throw new Error('فيه دور تاني بالرمز ده');
        }
        lv.code = code; lv.name = name;
        var fid = p.folders.levels[oldCode];
        if (code !== oldCode) { delete p.folders.levels[oldCode]; if (fid) p.folders.levels[code] = fid; }
        return (fid ? ensureName(p, fid, code + (name ? ' - ' + name : '')) : Promise.resolve()).then(function () { return clientView(p); });
      });
    },

    /** حذف دور مفيهوش فراغات. فولدره ومساقطه بيروحوا سلة مهملات الدرايف. */
    deleteLevel: function (id, code) {
      return mutate(id, function (p) {
        var lv = levelOf(p, code);
        if (p.rows.some(function (r) { return r.level === code; })) throw new Error('الدور ده فيه فراغات متكودة، فمش هينفع يتحذف. لو التكويد غلط، صلّحه واستورده تاني.');
        if (p.levels.length === 1) throw new Error('ده آخر دور في المشروع — ضيف الدور الصح الأول وبعدين احذف ده.');
        var trash = (lv.plans || []).map(function (pl) { return pl.fileId; });
        if (p.folders.levels[code]) trash.push(p.folders.levels[code]);
        return pool(trash, 3, function (fid) { return D.patch(fid, { trashed: true }).catch(function () { }); }).then(function () {
          p.levels = p.levels.filter(function (l) { return l.code !== code; });
          delete p.folders.levels[code];
          return clientView(p);
        });
      });
    },

    /** حذف مسقط اترفع بالغلط. */
    deletePlan: function (id, levelCode, fileId) {
      return mutate(id, function (p) {
        var lv = levelOf(p, levelCode);
        lv.plans = lv.plans.filter(function (pl) { return pl.fileId !== fileId; });
        return D.patch(fileId, { trashed: true }).catch(function () { }).then(function () { return clientView(p); });
      });
    },

    /** حذف صورة من عنصر (بتروح سلة مهملات الدرايف) وباقي الصور بتتعاد ترقيمها. */
    deletePhoto: function (id, rowId, fid) {
      return mutate(id, function (p) {
        var row = p.rows.filter(function (r) { return r.id === rowId; })[0];
        if (!row || (row.photos || []).indexOf(fid) < 0) throw new Error('الصورة مش موجودة');
        row.photos = row.photos.filter(function (x) { return x !== fid; });
        row.sources = (row.sources || []).filter(function (s) { return s !== 'photo:' + fid; });
        delete p.photoMeta[fid];
        row.updated = new Date().toISOString();
        return D.patch(fid, { trashed: true }).catch(function () { })
          .then(function () { return row.photos.length ? movePhotos(p, row, []) : null; })
          .then(function () { return clientView(p); });
      });
    },

    /** حذف صورة واحدة من توثيق أثناء الأعمال. */
    deleteEntryPhoto: function (id, entryId, fid) {
      return mutate(id, function (p) {
        var e = (p.during && p.during.entries || []).filter(function (x) { return x.id === entryId; })[0];
        if (!e) throw new Error('التوثيق مش موجود');
        mayDelete(p, e);
        var ph = e.photos.filter(function (x) { return x.f === fid; })[0];
        if (!ph) throw new Error('الصورة مش موجودة');
        if (e.photos.length === 1) throw new Error('دي آخر صورة في التوثيق — احذف التوثيق كله بدلها.');
        e.photos = e.photos.filter(function (x) { return x.f !== fid; });
        return pool([ph.f, ph.t, ph.o, ph.ot].filter(Boolean), 2, function (x) { return D.patch(x, { trashed: true }).catch(function () { }); })
          .then(function () { return clientView(p); });
      });
    },

    /** حذف المشروع كله (Super Admin بس). الفولدر بيروح سلة مهملات الدرايف ويترجع منها خلال 30 يوم. */
    deleteProject: function (id) {
      return serial(function () {
        return D.patch(id, { trashed: true }).then(function () { delete cache[id]; return true; });
      });
    },

    uploadPlan: function (id, levelCode, file) {
      if (/\.(dwg|dxf)$/i.test(file.name)) return Promise.reject(new Error('ملفات الأوتوكاد مش بتتقري مباشرة. من AutoCAD اعمل Plot/Export للمسقط PDF وارفعه.'));
      return mutate(id, function (p) {
        var level = levelOf(p, levelCode);
        return D.uploadFile(levelCode + ' - ' + file.name, p.folders.plans, b64Blob(file.data, file.mimeType)).then(function (fid) {
          level.plans.push({ fileId: fid, name: file.name, mimeType: file.mimeType });
          return clientView(p);
        });
      });
    },

    analyzePlan: function () { return Promise.reject(new Error('التحليل بيتعمل في مشروع Claude — استورد النتيجة من كارت الاستيراد')); },
    analyzePhotos: function () { return Promise.reject(new Error('التحليل بيتعمل في مشروع Claude')); },

    applySpaces: function (id, levelCode, spaces) {
      return mutate(id, function (p) {
        levelOf(p, levelCode);
        var created = applySpacesToProject_(p, levelCode, spaces);
        return pool(p.rows.filter(function (r) { return r.kind === 'space' && r.code && r.level === levelCode; }), 3, function (r) { return spaceFolders(p, r); })
          .then(function () { return { project: clientView(p), created: created }; });
      });
    },

    // ---------- الرفع في الخلفية (upload.js) ----------
    inboxFolder: function (id) { return loadProject(id).then(function (e) { return { folder: e.p.folders.inbox }; }); },
    /** فولدر صور مخالفات السيفتي جوه فولدر المشروع (بيتعمل أول مرة). المشروع مش لازم يكون متجهّز للتوثيق. */
    safetyFolder: function (id) {
      return D.listFolders(id).then(function (l) {
        var f = l.filter(function (x) { return x.name === SAFETY_FOLDER; })[0];
        return f ? f.id : D.createFolder(SAFETY_FOLDER, id);
      }).then(function (f) { return { folder: f, thumbs: f }; });
    },
    /** فولدر بند المقايسة (بيتعمل أول مرة) وأول اسم الصور. */
    workFolder: function (id, entry) {
      function out(p, item) {
        var where = (entry.codes && entry.codes[0]) || safeName(entry.place || 'عام').slice(0, 40);
        return { folder: p.during.folders.day[item.no + '|' + entry.date], thumbs: p.during.folders.thumbs, base: safeName(item.no) + '_' + where + '_' + entry.date.replace(/-/g, '') + '_' + entry.time };
      }
      function find(p) {
        if (!p.during) throw new Error('المشروع لسه ما اتنقلش لمرحلة أثناء الأعمال');
        var item = boqOf(p, entry.boq);
        if (!item) throw new Error('البند ' + entry.boq + ' مش موجود في المقايسة');
        return item;
      }
      function has(p, it) { return p.during.folders.day && p.during.folders.day[it.no + '|' + entry.date]; }
      return loadProject(id, true).then(function (e) {
        var item = find(e.p);
        if (has(e.p, item)) return out(e.p, item);
        return mutate(id, function (p) {
          var it = find(p);
          if (has(p, it)) return { __noSave: true, value: out(p, it) };
          return dayFolder(p, it.no, entry.date).then(function () { return out(p, it); });
        });
      });
    },
    /** صور اترفعت على بند واتغيّر بندها قبل ما التوثيق يتسجّل: ننقلها لفولدر البند الجديد. */
    moveWorkPhotos: function (id, files, folder) {
      return loadProject(id).then(function (e) {
        return pool(files, 3, function (x) {
          var old = x.d || e.p.during.folders.boq[x.from];
          return D.patch(x.f, { name: x.name }, old && old !== folder ? folder : '', old && old !== folder ? old : '');
        });
      });
    },
    /** صورة واحدة. again: محاولة تانية، فممكن تكون اترفعت والرد هو اللي ما وصلش. */
    uploadPhoto: function (name, folder, b64, again) {
      return (again ? D.findFile(folder, name) : Promise.resolve(null)).then(function (fid) { return fid || D.uploadFile(name, folder, b64Blob(b64, 'image/jpeg')); });
    },

    previewCode: function (id, draft) {
      return loadProject(id).then(function (e) { return computeCode_(e.p, draft).code; });
    },

    saveElement: function (id, draft, fileIds) {
      return mutate(id, function (p) {
        draft.sources = (draft.sources || []).concat(fileIds.map(function (f) { return 'photo:' + f; }));
        var isNewType = (draft.kind === 'W' || draft.kind === 'D') && draft.type &&
          !(p.types[draft.kind] || []).some(function (t) { return t.type === draft.type; });
        if (p.verbatim) {
          var twin = !draft.id && !draft.code && !draft.pending && twinRow_(p, draft);
          if (twin) { draft.id = twin.id; delete draft.sources; }
        } else if (!draft.id && (draft.kind === 'WL' || draft.kind === 'FL' || draft.kind === 'CL')) {
          var loc = draft.space + (draft.zone || '');
          var probe = draft.kind === 'WL' ? 'WL' + pad_(draft.number, 2) + '-' + loc : (draft.kind === 'FL' && draft.number ? 'FL' + pad_(draft.number, 2) + '-' + loc : draft.kind + '-' + loc);
          var existing = findRowByCode_(p, probe);
          if (existing) { draft.id = existing.id; delete draft.sources; }
        }
        var row = upsertRow_(p, draft);
        if (draft.sources === undefined) row.sources = (row.sources || []).concat(fileIds.map(function (f) { return 'photo:' + f; }));
        row.updated = new Date().toISOString();
        return movePhotos(p, row, fileIds).then(function () {
          if (isNewType) p.types[draft.kind].push({ type: draft.type, description: draft.new_type_description || draft.description || '', refFileId: fileIds[0] || '' });
          return { row: row, project: clientView(p) };
        });
      });
    },

    addPhotos: function (id, rowId, fileIds) {
      return mutate(id, function (p) {
        var row = p.rows.filter(function (r) { return r.id === rowId; })[0];
        if (!row) throw new Error('العنصر مش موجود');
        fileIds = fileIds.filter(function (f) { return (row.photos || []).indexOf(f) < 0; }); // اتسجلت في محاولة قبل كده
        if (!fileIds.length) return { __noSave: true, value: { row: row, project: clientView(p) } };
        fileIds.forEach(function (f) { if (!inboxMeta[f]) inboxMeta[f] = { name: '', parent: p.folders.inbox }; });
        row.sources = (row.sources || []).concat(fileIds.map(function (f) { return 'photo:' + f; }));
        row.updated = new Date().toISOString();
        (p.types[row.kind] || []).forEach(function (t) { if (t.type === row.type && !t.refFileId) t.refFileId = fileIds[0]; });
        return movePhotos(p, row, fileIds).then(function () { return { row: row, project: clientView(p) }; });
      });
    },

    /** عدد الضلف المتحركة والثابتة للباب أو الشباك. */
    setLeaves: function (id, rowId, lv) {
      return mutate(id, function (p) {
        var row = p.rows.filter(function (r) { return r.id === rowId; })[0];
        if (!row) throw new Error('العنصر مش موجود');
        if (row.kind !== 'D' && row.kind !== 'W') throw new Error('الضلف للأبواب والشبابيك بس');
        row.leaves_moving = +lv.moving || 0; row.leaves_fixed = +lv.fixed || 0;
        row.leaves = row.leaves_moving + row.leaves_fixed;
        row.updated = new Date().toISOString();
        return clientView(p);
      });
    },

    previewImport: function (id, text) {
      return loadProject(id).then(function (e) {
        var batch = parseBatch_(text), was = e.p, p = clone(e.p), res = importBatchRows_(p, batch);
        addBatchLevels_(p, batch);
        res.levels = batchLevelSummary_(was, p, res.results);
        return res;
      });
    },

    importBatch: function (id, text) {
      return mutate(id, function (p) {
        var batch = parseBatch_(text), res = importBatchRows_(p, batch);
        if (res.errors.length) return { __noSave: true, value: { errors: res.errors, results: res.results } };
        addBatchLevels_(p, batch);
        // الأكواد بتتحفظ هنا الأول. الفولدرات خطوة لوحدها (importFolders)، فلو وقفت في النص التكويد ما يضيعش.
        return { project: clientView(p), results: res.results, errors: [] };
      });
    },
    /** فولدرات التكويد بعد الاستيراد. اللي يفشل بيتعمل لوحده مع أول صورة للعنصر. */
    importFolders: function (id) {
      return mutate(id, function (p) {
        var failed = 0, lists = {}, why = '';
        function soft(pr) { return pr.catch(function (e) { if (/^AUTH/.test(e.message)) throw e; failed++; why = why || e.message; }); }
        function have(cat) {
          return lists[cat] || (lists[cat] = D.listFolders(cat).then(function (fs) { var m = {}, used = {}; Object.keys(p.folders.elements).forEach(function (k) { used[p.folders.elements[k]] = 1; }); fs.forEach(function (f) { if (!used[f.id]) m[f.name] = f.id; }); return m; }));
        }
        delete p.folders.spaces['']; // فراغ معلّق من غير كود كان بيتعمله فولدر بالغلط
        return levelFolders(p)
          .then(function () { return pool(p.rows.filter(function (r) { return r.kind === 'space' && r.code; }), 3, function (r) { return soft(spaceFolders(p, r)); }); })
          .then(function () {
            return pool(p.rows.filter(function (r) { return r.kind !== 'space' && r.kind !== 'zone' && (findRowByCode_(p, r.space || '-') || onLevel(p, r)); }), 5, function (r) {
              return soft(elementFolder(p, r, have).then(function () { return r.photos && r.photos.length ? movePhotos(p, r, []) : null; }));
            });
          })
          .then(function () { return { project: clientView(p), failed: failed, why: why }; });
      });
    },

    /** يشارك فولدر المشاريع كله مع إيميل تاني (صلاحية تعديل). */
    shareRoot: function (email) {
      email = String(email || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Promise.reject(new Error('الإيميل مش مظبوط'));
      return rootFolder().then(function (id) { return D.share(id, email); }).then(function () { return email; });
    },
    // ================= التوثيق أثناء الأعمال =================
    /** ينقل المشروع لمرحلة أثناء الأعمال: فولدر للتوثيق وسجل أعمال. التكويد والصور القديمة زي ما هي. */
    enableDuring: function (id) {
      return mutate(id, function (p) {
        if (p.during) return { __noSave: true, value: clientView(p) };
        p.during = { started: new Date().toISOString().slice(0, 10), boq: Array.isArray(p.boq) ? p.boq : [], entries: [], folders: { boq: {} } }; // المقايسة اللي اترفعت وقت التجهيز بتنتقل معاه
        delete p.boq;
        return mkFolder(p, '02 - توثيق أثناء الأعمال', p.id).then(function (f) {
          p.during.folders.root = f;
          return mkFolder(p, '_مصغرات', f);
        }).then(function (t) {
          p.during.folders.thumbs = t;
          return D.uploadFile('سجل الأعمال أثناء التنفيذ — ' + p.name, p.id, new Blob([workCsv(p)], { type: 'text/csv' }), 'application/vnd.google-apps.spreadsheet');
        }).then(function (sid) {
          p.during.sheetId = sid;
          var info = { name: p.name, site: p.site || '', building: p.building, during: true };
          if (p.onlyDuring) info.onlyDuring = true;
          return D.patch(p.id, { description: JSON.stringify(info) });
        }).then(function () { return clientView(p); });
      });
    },

    /** مشروع «أثناء الأعمال بس»: ما يظهرش في قائمة «قبل الأعمال». */
    setOnlyDuring: function (id, val) {
      return mutate(id, function (p) {
        p.onlyDuring = !!val;
        var info = { name: p.name, site: p.site || '', building: p.building };
        if (p.during) info.during = true;
        if (p.onlyDuring) info.onlyDuring = true;
        return D.patch(p.id, { description: JSON.stringify(info) }).then(function () { return clientView(p); });
      });
    },

    /** «أكواد البلان زي ما هي»: الكود بيتاخد بالنص من ملف التكويد من غير ترقيم. */
    setVerbatim: function (id, val) {
      return mutate(id, function (p) {
        if (!val && p.verbatim && !canLeaveVerbatim_(p)) throw new Error('المشروع فيه أكواد متسجلة بنص البلان، فمش هينفع يرجع للترقيم التلقائي.');
        if (val) p.verbatim = true; else delete p.verbatim;
        return clientView(p);
      });
    },

    /** يحفظ المقايسة المعتمدة. mode: merge (يحدّث ويضيف) أو replace. */
    saveBoq: function (id, items, mode, force) {
      return mutate(id, function (p) {
        var seen = {};
        items.forEach(function (it) {
          if (it.section) return;
          it.no = String(it.no).trim();
          if (!it.no) throw new Error('فيه بند من غير رقم: ' + it.title);
          if (seen[it.no]) throw new Error('رقم البند متكرر: ' + it.no);
          seen[it.no] = 1;
        });
        if (!p.during) { // لسه بيتجهز: مفيش توثيق ولا فولدرات بنود
          if (mode === 'replace') p.boq = items; else boqMerge(boqList(p), items);
          return clientView(p);
        }
        if (mode === 'replace') {
          var used = {}; p.during.entries.forEach(function (e) { used[e.boq] = 1; });
          var lost = Object.keys(used).filter(function (n) { return !seen[n]; });
          if (lost.length) throw new Error('البنود دي عليها توثيق ومش موجودة في المقايسة الجديدة: ' + lost.join('، ') + '\nاستخدم «تحديث وإضافة» بدل الاستبدال.');
          // بند ليه فولدر ومفيش عليه توثيق متسجّل: غالبًا صوره لسه بتترفع من موبايل حد
          var pend = Object.keys(p.during.folders.boq).filter(function (n) { return !seen[n] && boqOf(p, n); });
          if (pend.length && !force) throw new Error('BOQ_PENDING:' + pend.join('، '));
          p.during.boq = items;
        } else {
          boqMerge(p.during.boq, items);
        }
        // تحديث اسم فولدرات البنود لو العنوان اتغير
        return pool(Object.keys(p.during.folders.boq), 4, function (no) {
          var it = boqOf(p, no); if (!it) return;
          return ensureName(p, p.during.folders.boq[no], safeName(no) + ' - ' + safeName(it.title).slice(0, 60));
        }).then(function () { return clientView(p); });
      });
    },

    /** هيكل المقايسة: مجموعة جديدة، أو اسمها، أو مستواها، أو بند جديد جواها، أو نقل بند. */
    editBoq: function (id, op) {
      return mutate(id, function (p) {
        boqStruct(boqList(p), op);
        return clientView(p);
      });
    },

    /** نسخة معدّلة مكان صورة في التوثيق. الأصل بيفضل على الدرايف ومتسجل في o / ot. */
    replaceEntryPhoto: function (id, entryId, fid, b64, thumb) {
      var up = {};
      function find(p) {
        var e = (p.during && p.during.entries || []).filter(function (x) { return x.id === entryId; })[0], ph = e && e.photos.filter(function (x) { return x.f === fid; })[0];
        if (!ph) throw new Error('الصورة مش موجودة');
        mayEdit(p, e);
        return { e: e, ph: ph };
      }
      return Promise.all([whoAmI(), loadProject(id, true)]).then(function (r) {
        var x = find(r[1].p), base = String(x.ph.name || safeName(x.e.boq) + '_' + x.e.date).replace(/\.\w{3,4}$/, '').replace(/_معدلة_\w+$/, '') + '_معدلة_' + Date.now().toString(36), d = r[1].p.during;
        return D.uploadFile(base + '.jpg', photoDir(r[1].p, x.e, x.ph), b64Blob(b64, 'image/jpeg')).then(function (f) {
          up.f = f; return D.uploadFile(base + '_t.jpg', d.folders.thumbs, b64Blob(thumb, 'image/jpeg'));
        }).then(function (t) {
          up.t = t;
          return mutate(id, function (p) {
            var ph = find(p).ph, old = [];
            if (ph.o) old = [ph.f, ph.t]; else { ph.o = ph.f; ph.ot = ph.t || ''; }
            ph.f = up.f; ph.t = up.t; ph.ed = { by: r[0], at: new Date().toISOString() };
            return pool(old.filter(Boolean), 2, function (z) { return D.patch(z, { trashed: true }).catch(function () { }); }).then(function () { return clientView(p); });
          });
        });
      }).catch(function (e) { [up.f, up.t].filter(Boolean).forEach(function (z) { D.patch(z, { trashed: true }).catch(function () { }); }); throw e; });
    },
    restoreEntryPhoto: function (id, entryId, fid) {
      return mutate(id, function (p) {
        var e = p.during.entries.filter(function (x) { return x.id === entryId; })[0], ph = e && e.photos.filter(function (x) { return x.f === fid; })[0];
        if (!ph || !ph.o) throw new Error('الصورة مش موجودة');
        mayEdit(p, e);
        var old = [ph.f, ph.t]; ph.f = ph.o; ph.t = ph.ot || ''; delete ph.o; delete ph.ot; delete ph.ed;
        return pool(old.filter(Boolean), 2, function (z) { return D.patch(z, { trashed: true }).catch(function () { }); }).then(function () { return clientView(p); });
      });
    },
    /** صورة عنصر (قبل الأعمال): نفس الملف بمحتوى جديد، والدرايف بيحتفظ بالنسخة القديمة 30 يوم. */
    replaceRowPhoto: function (id, rowId, fid, b64) {
      return loadProject(id, true).then(function (e) {
        var r = e.p.rows.filter(function (x) { return x.id === rowId; })[0];
        if (!r || (r.photos || []).indexOf(fid) < 0) throw new Error('الصورة مش موجودة');
        return D.writeMedia(fid, b64Blob(b64, 'image/jpeg')).then(function () { delete imgCache[fid]; return clientView(e.p); });
      });
    },
    /** تعديل بيانات توثيق متسجل. لو البند اتغيّر، الصور بتتنقل لفولدر البند الجديد. */
    editWorkEntry: function (id, entryId, n) {
      return whoAmI().then(function (by) {
        return mutate(id, function (p) {
          var e = (p.during && p.during.entries || []).filter(function (x) { return x.id === entryId; })[0];
          if (!e) throw new Error('التوثيق مش موجود');
          mayEdit(p, e);
          var it = boqOf(p, n.boq); if (!it) throw new Error('اختار بند من المقايسة');
          // البند أو التاريخ اتغيّر: الصور تتنقل لفولدر اليوم الجديد جوه البند الجديد
          return (e.boq === it.no && e.date === n.date ? Promise.resolve() : dayFolder(p, it.no, n.date).then(function (to) {
            return pool(e.photos, 2, function (ph) {
              var from = photoDir(p, e, ph);
              if (from === to) return;
              return pool([ph.f, ph.o].filter(Boolean), 2, function (f) { return D.patch(f, {}, to, from); }).then(function () { ph.d = to; });
            });
          })).then(function () {
            e.boq = it.no; e.date = n.date; e.codes = n.codes || []; e.stage = n.stage; e.percent = n.percent == null || n.percent === '' ? null : +n.percent; e.note = n.note || '';
            ['level', 'place', 'elem', 'elemNote'].forEach(function (k) { if (n[k]) e[k] = n[k]; else delete e[k]; });
            e.edited = { by: by, at: new Date().toISOString() };
            return clientView(p);
          });
        });
      });
    },

    /** توثيق جديد: صور اترفعت خلاص + بند المقايسة + المكان + مرحلة العمل. نفس الـ id ما بيتسجلش مرتين. */
    addWorkEntry: function (id, entry, files) {
      return whoAmI().then(function (by) {
        return mutate(id, function (p) {
          if (!p.during) throw new Error('المشروع لسه ما اتنقلش لمرحلة أثناء الأعمال');
          var item = boqOf(p, entry.boq);
          if (!item) throw new Error('اختار بند من المقايسة');
          if (!files.length) throw new Error('صوّر صورة واحدة على الأقل');
          var old = p.during.entries.filter(function (x) { return x.id === entry.id; })[0];
          if (old) return { __noSave: true, value: { entry: old, project: clientView(p) } };
          var e = {
            id: entry.id, date: entry.date, boq: item.no,
            codes: entry.codes || [], stage: entry.stage || 'during', percent: entry.percent == null || entry.percent === '' ? null : +entry.percent,
            note: entry.note || '', photos: files, by: entry.by || by, created: entry.created || new Date().toISOString()
          };
          ['level', 'place', 'elem', 'elemNote'].forEach(function (k) { if (entry[k]) e[k] = entry[k]; });
          if (entry.uid || myUid()) e.uid = entry.uid || myUid(); // صاحب التوثيق
          p.during.entries.push(e);
          return { entry: e, project: clientView(p) };
        });
      });
    },

    /** صور زيادة على توثيق متسجل: نفس البند والمكان والمرحلة. الصورة ما بتتسجلش مرتين. */
    addEntryPhotos: function (id, entryId, files) {
      return mutate(id, function (p) {
        var e = (p.during && p.during.entries || []).filter(function (x) { return x.id === entryId; })[0];
        if (!e) throw new Error('التوثيق ده اتحذف، فالصور الجديدة ملهاش مكان');
        var more = files.filter(function (f) { return !e.photos.some(function (x) { return x.f === f.f; }); });
        if (!more.length) return { __noSave: true, value: { entry: e, project: clientView(p) } };
        e.photos = e.photos.concat(more);
        return { entry: e, project: clientView(p) };
      });
    },

    /** مرة واحدة لكل مشروع: الصور القديمة تتنقل لفولدر يومها جوه فولدر بندها، على دفعات صغيرة. */
    sortDays: function (id) {
      return mutate(id, function (p) {
        var d = p.during; if (!d || d.daysSorted) return { __noSave: true, value: null };
        var todo = [];
        d.entries.forEach(function (e) { e.photos.forEach(function (ph) { if (ph.d === undefined) todo.push({ e: e, ph: ph }); }); });
        var now = todo.slice(0, 8), ok = 0;
        return pool(now, 1, function (x) {
          return dayFolder(p, x.e.boq, x.e.date).then(function (to) {
            var from = d.folders.boq[x.e.boq] || d.folders.root;
            if (from === to) { x.ph.d = to; ok++; return; }
            return pool([x.ph.f, x.ph.o].filter(Boolean), 2, function (f) { return D.patch(f, {}, to, from); }).then(function () { x.ph.d = to; ok++; });
          }).catch(function () { x.ph.d = ''; }); // الصورة دي ما اتنقلتش: تفضل في فولدر البند
        }).then(function () {
          if (now.length && !ok) throw new Error('ما قدرتش أنقل الصور لفولدرات الأيام');
          if (todo.length <= now.length) d.daysSorted = true;
          return { more: !d.daysSorted };
        });
      });
    },

    deleteWorkEntry: function (id, entryId) {
      return mutate(id, function (p) {
        var e = p.during.entries.filter(function (x) { return x.id === entryId; })[0];
        if (!e) throw new Error('التوثيق مش موجود');
        mayDelete(p, e);
        p.during.entries = p.during.entries.filter(function (x) { return x.id !== entryId; });
        var ids = []; e.photos.forEach(function (f) { ids.push(f.f); if (f.t) ids.push(f.t); if (f.o) ids.push(f.o); if (f.ot) ids.push(f.ot); });
        return pool(ids, 4, function (fid) { return D.patch(fid, { trashed: true }).catch(function () { }); }).then(function () { return clientView(p); });
      });
    },

    /** رابط محلي لصورة (المصغرات في السجل والتقارير). */
    imageUrl: function (fid, fresh) {
      if (fresh) delete imgCache[fid];
      if (!imgCache[fid]) imgCache[fid] = D.readImageUrl(fid).catch(function (e) { delete imgCache[fid]; throw e; });
      return imgCache[fid];
    },

    /** مين عنده صلاحية على فولدر المشاريع. */
    teamList: function () {
      return rootFolder(true).then(function (r) {
        if (!r) return [];
        return D.listPermissions(r).then(function (ps) {
          return ps.filter(function (x) { return x.type === 'user' || x.emailAddress; })
            .map(function (x) { return { email: x.emailAddress || '', name: x.displayName || '', role: x.role }; });
        });
      });
    },

    exportRegisterJson: function (id) {
      return loadProject(id).then(function (e) {
        return JSON.stringify({ building: e.p.building, codes: e.p.verbatim ? 'verbatim' : undefined, rules: { count: 'building', zones: 'all', surface_number: false }, rows: e.p.rows }, null, 2);
      });
    }
  };
})();
