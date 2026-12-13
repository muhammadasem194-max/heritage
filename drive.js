/**
 * Heritage Coding PWA — الاتصال بجوجل درايف مباشرة من المتصفح.
 * Auth: تسجيل دخول جوجل (OAuth) بصلاحية drive.file — الآب يشوف بس الملفات اللي هو عملها.
 * D: عمليات الدرايف. SERVER: نفس دوال Code.gs بتاعة نسخة Apps Script، بس async.
 */

var APP_ROOT_NAME = 'Heritage Coding — مشاريع التكويد';
var CATS = [
  { kind: 'WL', name: 'WL - الحوائط' },
  { kind: 'D', name: 'D - الأبواب' },
  { kind: 'W', name: 'W - الشبابيك' },
  { kind: 'FL', name: 'FL - الأرضيات' },
  { kind: 'CL', name: 'CL - الأسقف' }
];
var KIND_NAMES = { space: 'فراغ', zone: 'زون', WL: 'وجه حائط', D: 'باب', W: 'شباك', FL: 'أرضية', CL: 'سقف' };
var FOLDER_MIME = 'application/vnd.google-apps.folder';

// ================= تسجيل الدخول =================
var Auth = (function () {
  // hc_token2: الصلاحية اتغيرت من drive.file لـ drive، فالتوكن القديم مايتقبلش ويتطلب دخول جديد
  var KEY = 'hc_token2', SKEY = 'hc_state';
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
    localStorage.setItem(KEY, JSON.stringify({ token: q.get('access_token'), exp: Date.now() + (+q.get('expires_in') || 3600) * 1000 }));
    return 'ok';
  }
  function signIn(silent) {
    if (!cfg().clientId) { alert('لسه مفيش Client ID في config.js'); return; }
    var st = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem(SKEY, st);
    var p = {
      client_id: cfg().clientId, redirect_uri: redirectUri(), response_type: 'token',
      // صلاحية الدرايف كاملة علشان الآب يشوف المشاريع اللي حساب تاني شاركها معاك
      scope: 'https://www.googleapis.com/auth/drive', include_granted_scopes: 'true', state: st
    };
    if (silent) p.prompt = 'none';
    location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams(p).toString();
  }
  function clear() { localStorage.removeItem(KEY); }
  return { token: token, consumeRedirect: consumeRedirect, signIn: signIn, clear: clear, redirectUri: redirectUri };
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
    findFile: function (parent, name) {
      return list("'" + parent + "' in parents and name='" + esc(name) + "'").then(function (fs) { return fs[0] ? fs[0].id : null; });
    },
    uploadFile: function (name, parent, blob, convertTo) {
      var meta = { name: name, parents: [parent] };
      if (convertTo) meta.mimeType = convertTo;
      return multipart(UP + '?uploadType=multipart&fields=id', meta, blob).then(function (r) { return r.id; });
    },
    readText: function (id) { return req('GET', API + '/' + id + '?alt=media'); },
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
    findFile: function (parent, name) {
      var f = Object.keys(db.files).map(function (k) { return db.files[k]; }).filter(function (f) { return live(f) && f.name === name && f.parents.indexOf(parent) >= 0; })[0];
      return wait(f ? f.id : null);
    },
    uploadFile: function (name, parent, blob, convertTo) {
      var i = id();
      var keep = /json|csv/.test(blob.type);
      return (keep ? blobText(blob) : Promise.resolve('')).then(function (t) {
        db.files[i] = { id: i, name: name, parents: [parent], mimeType: convertTo || blob.type, size: blob.size, text: t }; save(); return i;
      });
    },
    readText: function (i) { return wait(db.files[i].text); },
    writeMedia: function (i, blob) { return blobText(blob).then(function (t) { db.files[i].text = t; save(); return { id: i }; }); },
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

var D = /[?&]mock=1/.test(location.search) ? DriveMock : DriveReal;

// ================= المنطق (نفس Code.gs) =================
var SERVER = (function () {
  var cache = {};          // id -> { p, jsonId }
  var inboxMeta = {};      // صور اترفعت ولسه ما اتنقلتش: fid -> {name, parent}
  var rootId = null;
  var chain = Promise.resolve();

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function folderUrl(id) { return 'https://drive.google.com/drive/folders/' + id; }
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

  function rootFolder() {
    if (rootId) return Promise.resolve(rootId);
    return D.findByProp('hcRoot').then(function (fs) {
      // لو فيه فولدر مشاريع متشارك معاك من حساب تاني، نشتغل عليه هو
      var shared = fs.filter(function (f) { return f.ownedByMe === false; });
      if (shared.length) return (rootId = shared[shared.length - 1].id);
      if (fs.length) return (rootId = fs[fs.length - 1].id);
      return D.createFolder(APP_ROOT_NAME, null, { appProperties: { hcRoot: '1' } }).then(function (id) { return (rootId = id); });
    });
  }

  function loadProject(id, fresh) {
    if (cache[id] && !fresh) return Promise.resolve(cache[id]);
    return D.findFile(id, 'project.json').then(function (jid) {
      if (!jid) throw new Error('ملف المشروع مش موجود');
      return D.readText(jid).then(function (t) {
        var p = typeof t === 'string' ? JSON.parse(t) : t;
        p.rows = p.rows || []; p.types = p.types || { W: [], D: [] };
        p.folders.names = p.folders.names || {}; p.photoMeta = p.photoMeta || {};
        return (cache[id] = { p: p, jsonId: jid });
      });
    });
  }

  var sheetTimers = {};
  function saveProject(entry, p) {
    p.updated = new Date().toISOString();
    var blob = new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' });
    var w = entry.jsonId ? D.writeMedia(entry.jsonId, blob) : D.uploadFile('project.json', p.id, blob).then(function (jid) { entry.jsonId = jid; });
    return w.then(function () {
      entry.p = p; cache[p.id] = entry;
      clearTimeout(sheetTimers[p.id]);
      sheetTimers[p.id] = setTimeout(function () { writeSheet(p).catch(function (e) { console.warn('sheet', e); }); }, 2500);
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
    var v = clone(p);
    v.folderUrl = folderUrl(p.id);
    v.sheetUrl = p.sheetId ? 'https://docs.google.com/spreadsheets/d/' + p.sheetId : '';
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

  function levelFolders(p) {
    return pool(p.levels.filter(function (l) { return !p.folders.levels[l.code]; }), 4, function (l) {
      return mkFolder(p, l.code + (l.name ? ' - ' + l.name : ''), p.id).then(function (fid) { p.folders.levels[l.code] = fid; });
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

  function elementFolder(p, row) {
    var entry = p.folders.spaces[row.space];
    var ready = entry && entry.cats[row.kind] ? Promise.resolve(entry) : spaceFolders(p, findRowByCode_(p, row.space));
    return ready.then(function (entry) {
      var name = row.code || ('معلّق - ' + (row.label || row.id));
      var fid = p.folders.elements[row.id];
      if (fid) return ensureName(p, fid, name);
      return mkFolder(p, name, entry.cats[row.kind]).then(function (fid) { p.folders.elements[row.id] = fid; return fid; });
    }).then(function (fid) { row.folderUrl = folderUrl(fid); return fid; });
  }

  function movePhotos(p, row, fileIds) {
    if (!row.space) return Promise.resolve();
    return elementFolder(p, row).then(function (folder) {
      row.photos = row.photos || [];
      fileIds.forEach(function (fid) { if (row.photos.indexOf(fid) < 0) row.photos.push(fid); });
      var base = row.code || ('PENDING-' + row.id);
      return pool(row.photos, 4, function (fid, i) {
        var m = p.photoMeta[fid] || inboxMeta[fid] || { name: '', parent: '' };
        var ext = (m.name.match(/\.[a-z0-9]+$/i) || ['.jpg'])[0];
        var name = base + '_' + pad_(i + 1, 2) + ext;
        if (m.name === name && m.parent === folder) { p.photoMeta[fid] = m; return; }
        return D.patch(fid, { name: name }, m.parent !== folder ? folder : '', m.parent !== folder ? m.parent : '').then(function () {
          p.photoMeta[fid] = { name: name, parent: folder }; delete inboxMeta[fid];
        });
      });
    });
  }

  // ---------- السجل (Google Sheet من CSV) ----------
  var SHEET_COLS = [
    ['code', 'الكود'], ['label', 'المرجع'], ['kind', 'الفئة'], ['level', 'الدور'], ['space', 'الفراغ'], ['zone', 'الزون'],
    ['type', 'النوع'], ['serial', 'رقم النسخة'], ['number', 'الرقم'], ['orientation', 'الاتجاه'],
    ['usage', 'الاستخدام'], ['description', 'الوصف'], ['material', 'الخامة'], ['condition', 'الحالة'],
    ['opens_into', 'يفتح داخل'], ['adjacent', 'المجاور'], ['pending', 'معلّق'], ['photosCount', 'عدد الصور'],
    ['folderUrl', 'فولدر الصور'], ['updated', 'آخر تحديث']
  ];
  function registerCsv(p) {
    var order = { space: 0, zone: 1, WL: 2, D: 3, W: 4, FL: 5, CL: 6 };
    var rows = p.rows.slice().sort(function (a, b) {
      var sa = (a.kind === 'space' ? a.code : a.space) || '', sb = (b.kind === 'space' ? b.code : b.space) || '';
      if (sa !== sb) return sa < sb ? -1 : 1;
      if (order[a.kind] !== order[b.kind]) return order[a.kind] - order[b.kind];
      return (a.code || '') < (b.code || '') ? -1 : 1;
    });
    var out = [SHEET_COLS.map(function (c) { return c[1]; })];
    rows.forEach(function (r) {
      out.push(SHEET_COLS.map(function (c) {
        if (c[0] === 'kind') return KIND_NAMES[r.kind] || r.kind;
        if (c[0] === 'photosCount') return (r.photos || []).length;
        if (c[0] === 'level') return r.level || (r.space ? r.space.replace(/\d+$/, '') : '');
        var v = r[c[0]];
        return v === undefined || v === null ? '' : v;
      }));
    });
    return '﻿' + out.map(function (line) {
      return line.map(function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',');
    }).join('\n');
  }
  function writeSheet(p) {
    var blob = new Blob([registerCsv(p)], { type: 'text/csv' });
    if (p.sheetId) return D.writeMedia(p.sheetId, blob);
    return Promise.resolve();
  }

  // ---------- الدوال اللي الواجهة بتناديها ----------
  return {
    listProjects: function () {
      return D.findByProp('hcProject').then(function (fs) {
        return fs.map(function (f) {
          var info = {}; try { info = JSON.parse(f.description || '{}'); } catch (e) { }
          return { id: f.id, name: info.name || f.name, building: info.building || '', site: info.site || '' };
        });
      });
    },

    createProject: function (data) {
      var building = String(data.building || 'B01').toUpperCase().trim();
      if (!/^[A-Z0-9]+$/.test(building)) return Promise.reject(new Error('كود المبنى لازم يكون حروف إنجليزية وأرقام'));
      var levels = (data.levels || []).map(function (l) { return { code: String(l.code).toUpperCase().trim(), name: l.name || '', plans: [] }; });
      if (!levels.length) return Promise.reject(new Error('ضيف دور واحد على الأقل'));
      for (var i = 0; i < levels.length; i++) if (!/^[A-Z0-9]+$/.test(levels[i].code)) return Promise.reject(new Error('رمز الدور غير صالح: ' + levels[i].code));
      var p;
      return serial(function () {
        return rootFolder().then(function (root) {
          return D.createFolder(data.name + ' — ' + building, root, {
            description: JSON.stringify({ name: data.name, site: data.site || '', building: building }),
            appProperties: { hcProject: '1' }
          });
        }).then(function (pid) {
          p = { id: pid, name: data.name, site: data.site || '', building: building, created: new Date().toISOString(),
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
        }).then(function () { return clientView(p); });
      });
    },

    getProject: function (id) { return loadProject(id, true).then(function (e) { return clientView(e.p); }); },

    addLevel: function (id, level) {
      return mutate(id, function (p) {
        var code = String(level.code).toUpperCase().trim();
        if (!/^[A-Z0-9]+$/.test(code)) throw new Error('رمز الدور غير صالح');
        if (p.levels.some(function (l) { return l.code === code; })) throw new Error('الدور موجود');
        p.levels.push({ code: code, name: level.name || '', plans: [] });
        return levelFolders(p).then(function () { return clientView(p); });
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
        return pool(p.rows.filter(function (r) { return r.kind === 'space' && r.level === levelCode; }), 3, function (r) { return spaceFolders(p, r); })
          .then(function () { return { project: clientView(p), created: created }; });
      });
    },

    uploadInbox: function (id, photos) {
      return loadProject(id).then(function (e) {
        var inbox = e.p.folders.inbox;
        return pool(photos, 3, function (ph) {
          var name = ph.name || 'photo.jpg';
          return D.uploadFile(name, inbox, b64Blob(ph.data, ph.mimeType || 'image/jpeg')).then(function (fid) {
            inboxMeta[fid] = { name: name, parent: inbox }; return fid;
          });
        });
      });
    },

    previewCode: function (id, draft) {
      return loadProject(id).then(function (e) { return computeCode_(e.p, draft).code; });
    },

    saveElement: function (id, draft, fileIds) {
      return mutate(id, function (p) {
        draft.sources = (draft.sources || []).concat(fileIds.map(function (f) { return 'photo:' + f; }));
        var isNewType = (draft.kind === 'W' || draft.kind === 'D') && draft.type &&
          !(p.types[draft.kind] || []).some(function (t) { return t.type === draft.type; });
        if (!draft.id && (draft.kind === 'WL' || draft.kind === 'FL' || draft.kind === 'CL')) {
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
        row.sources = (row.sources || []).concat(fileIds.map(function (f) { return 'photo:' + f; }));
        row.updated = new Date().toISOString();
        return movePhotos(p, row, fileIds).then(function () { return { row: row, project: clientView(p) }; });
      });
    },

    previewImport: function (id, text) {
      return loadProject(id).then(function (e) { return importBatchRows_(clone(e.p), parseBatch_(text)); });
    },

    importBatch: function (id, text) {
      return mutate(id, function (p) {
        var res = importBatchRows_(p, parseBatch_(text));
        if (res.errors.length) return { __noSave: true, value: { errors: res.errors, results: res.results } };
        p.rows.forEach(function (r) {
          if (r.kind === 'space' && !p.levels.some(function (l) { return l.code === r.level; })) p.levels.push({ code: r.level, name: '', plans: [] });
        });
        return levelFolders(p)
          .then(function () { return pool(p.rows.filter(function (r) { return r.kind === 'space'; }), 3, function (r) { return spaceFolders(p, r); }); })
          .then(function () {
            return pool(p.rows.filter(function (r) { return r.kind !== 'space' && r.kind !== 'zone' && r.space; }), 5, function (r) {
              return elementFolder(p, r).then(function () { return r.photos && r.photos.length ? movePhotos(p, r, []) : null; });
            });
          })
          .then(function () { return { project: clientView(p), results: res.results, errors: [] }; });
      });
    },

    /** يشارك فولدر المشاريع كله مع إيميل تاني (صلاحية تعديل). */
    shareRoot: function (email) {
      email = String(email || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Promise.reject(new Error('الإيميل مش مظبوط'));
      return rootFolder().then(function (id) { return D.share(id, email); }).then(function () { return email; });
    },
    exportRegisterJson: function (id) {
      return loadProject(id).then(function (e) {
        return JSON.stringify({ building: e.p.building, rules: { count: 'building', zones: 'all', surface_number: false }, rows: e.p.rows }, null, 2);
      });
    }
  };
})();
