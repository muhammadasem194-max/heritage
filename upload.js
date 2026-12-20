/**
 * رفع الصور في الخلفية: الموظف يصوّر ويكمّل شغله، والصور بتتحفظ على الموبايل (IndexedDB) وتترفع واحدة ورا التانية.
 * لو النت قطع أو التطبيق اتقفل، الصور بتفضل محفوظة وتكمّل لما يتفتح تاني. الشريط اللي فوق بيوضّح وصلنا فين.
 * شغلانة (job): kind = 'el' (صور عنصر، قبل الأعمال) أو 'work' (توثيق أثناء الأعمال، ومعاها add لو الصور زيادة على توثيق متسجل).
 */
var UP = { jobs: [], loaded: false, running: false, timer: 0, auth: false, prep: 0, mem: false, total: 0, sent: 0, okTill: 0 };

// ---------- التخزين على الموبايل ----------
var UPDB = (function () {
  var mem = { jobs: {}, ph: {} }, opened = null;
  function open() {
    if (!opened) opened = new Promise(function (res) {
      var r; try { r = indexedDB.open('hc_uploads', 1); } catch (e) { return res(null); }
      r.onupgradeneeded = function () { r.result.createObjectStore('jobs'); r.result.createObjectStore('ph'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = r.onblocked = function () { res(null); }; // من غير تخزين: الصور في الذاكرة بس
    });
    return opened;
  }
  function tx(mode, fn) {
    return open().then(function (db) {
      if (!db) throw new Error('no db');
      return new Promise(function (res, rej) {
        var t = db.transaction(['jobs', 'ph'], mode), r = fn(t.objectStore('jobs'), t.objectStore('ph'));
        t.oncomplete = function () { res(r && r.result); };
        t.onerror = t.onabort = function () { rej(t.error || new Error('db')); };
      });
    });
  }
  return {
    all: function () { return tx('readonly', function (j) { return j.getAll(); }).catch(function () { return []; }); },
    job: function (id) { return mem.jobs[id] ? Promise.resolve(mem.jobs[id]) : tx('readonly', function (j) { return j.get(id); }); },
    photo: function (k) { return mem.ph[k] ? Promise.resolve(mem.ph[k]) : tx('readonly', function (j, p) { return p.get(k); }); },
    add: function (job, photos) {
      return tx('readwrite', function (j, p) { j.put(job, job.id); photos.forEach(function (x, i) { p.put(x, job.id + ':' + i); }); })
        .catch(function () { UP.mem = true; mem.jobs[job.id] = job; photos.forEach(function (x, i) { mem.ph[job.id + ':' + i] = x; }); }); // الذاكرة مليانة: نكمّل من غير حفظ
    },
    save: function (job) { if (mem.jobs[job.id]) return Promise.resolve(); return tx('readwrite', function (j) { j.put(job, job.id); }); },
    dropPhoto: function (k) { delete mem.ph[k]; return tx('readwrite', function (j, p) { p.delete(k); }).catch(function () { }); },
    remove: function (job) {
      delete mem.jobs[job.id]; for (var i = 0; i < job.n; i++) delete mem.ph[job.id + ':' + i];
      return tx('readwrite', function (j, p) { j.delete(job.id); for (var i = 0; i < job.n; i++) p.delete(job.id + ':' + i); }).catch(function () { });
    }
  };
})();

// ---------- القايمة ----------
/** صاحب الشغلانة: كل حساب بيرفع صوره هو بس. */
function upWho() { return SB.signedIn() ? (PROF ? PROF.email : '') : signedIn() ? 'google' : ''; }
function upMine() { var w = upWho(); return w ? UP.jobs.filter(function (j) { return j.who === w; }) : []; }
function upLeft(j) { return j.n - j.up.filter(Boolean).length; }
function upCount() { return upMine().reduce(function (n, j) { return n + upLeft(j); }, 0); }
function upFor(pid, row) { return upMine().filter(function (j) { return j.pid === pid && (row ? j.row === row : j.kind === 'work'); }); }

/** يصغّر الصور واحدة ورا التانية من غير ما يقفل الشاشة. thumb = نسخة صغيرة كمان للسجل. */
function upPrep(files, thumb) {
  var out = [];
  UP.prep++; upDraw();
  return files.reduce(function (p, f) {
    return p.then(function () { return compressImage(f, 1600, 0.85); }).then(function (a) {
      return (thumb ? compressImage(f, 420, 0.7) : Promise.resolve(null)).then(function (b) { out.push(b ? { data: a.data, thumb: b.data, preview: b.preview } : { data: a.data }); });
    });
  }, Promise.resolve()).then(function () { UP.prep--; upDraw(); return out; }, function (e) { UP.prep--; upDraw(); throw e; });
}
function upAdd(proj, job, photos) {
  job.id = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  job.who = upWho(); job.pid = proj.id; job.pname = proj.name;
  job.n = photos.length; job.up = []; job.tries = 0; job.next = 0; job.err = ''; job.failed = false; job.started = false; job.at = Date.now();
  if (!UP.jobs.length && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { });
  return UPDB.add(job, photos).then(function () { UP.jobs.push(job); UP.total += job.n; upDraw(); upKick(); return job; });
}
/** يبدأ أو يكمّل الرفع (بعد الدخول، أو رجوع النت، أو صور جديدة). */
function upKick() {
  UP.auth = false;
  if (UP.loaded) return upRun();
  if (UP.loading) return;
  UP.loading = true;
  UPDB.all().then(function (l) {
    var have = {}; UP.jobs.forEach(function (j) { have[j.id] = 1; });
    UP.jobs = (l || []).filter(function (j) { return !have[j.id]; }).concat(UP.jobs).sort(function (a, b) { return a.at - b.at; });
    UP.loaded = true; UP.total = UP.sent + upCount();
    if (UP.jobs.length) upRefresh();
    upRun();
  });
}
function upLater(ms) { clearTimeout(UP.timer); UP.timer = setTimeout(upRun, ms); }
function upRun() {
  // صور اتحفظت أيام دخول الإدارة بجوجل: تكمّل على حساب الشركة لو صاحبه بيشوف كل المشروعات
  if (SB.signedIn() && PROF && PROF.status === 'active' && seesAllProjects()) UP.jobs.forEach(function (j) { if (j.who === 'google') { j.who = upWho(); UP.total += upLeft(j); UPDB.save(j).catch(function () { }); } });
  upDraw();
  if (UP.running) return;
  upMine().forEach(function (j) { if (j.pick) upItemSet(j, j.pick); }); // بند اتختار والشغلانة كانت بتترفع
  if (UP.auth || !upWho() || navigator.onLine === false) return;
  var now = Date.now(), l = upMine().filter(function (j) { return !j.failed; });
  if (!l.length) return;
  var job = l.filter(function (j) { return j.next <= now; })[0];
  if (!job) return upLater(Math.max(500, Math.min.apply(null, l.map(function (j) { return j.next; })) - now));
  UP.running = true; UP.cur = job;
  var wait = 0, go = function () { return upJob(job); };
  // لو التطبيق مفتوح في نافذتين، واحدة بس اللي ترفع
  var p = navigator.locks ? navigator.locks.request('hc_up', { ifAvailable: true }, function (k) { if (k) return go(); wait = 10000; }) : go();
  Promise.resolve(p).catch(function (e) { return upFail(job, e); }).then(function () {
    UP.running = false; UP.cur = null; upDraw();
    if (wait) upLater(wait); else upRun();
  });
}
var UP_NET = /مفيش اتصال|مش بيرد|رد غريب|مش قادر يتأكد|الدرايف \((429|5)/;
function upFail(job, e) {
  var m = String(e && e.message || e);
  if (/^AUTH:/.test(m)) { UP.auth = true; return; }
  job.err = m.slice(0, 250);
  var net = UP_NET.test(m);
  job.tries++;
  if (!net) job.bad = (job.bad || 0) + 1;
  if (job.bad >= 4) job.failed = true; // مش مشكلة نت: نسيبها للموظف يقرر، والباقي يكمّل
  job.next = Date.now() + Math.min(60000, 4000 * Math.pow(2, Math.min(job.tries - 1, 4)));
  return UPDB.save(job).catch(function () { });
}
/** يرفع شغلانة واحدة. كل صورة بتتسجل أول ما تترفع، فلو وقف في النص يكمّل من مكانه. */
function upJob(job) {
  return UPDB.job(job.id).then(function (saved) {
    if (!saved) { UP.jobs = UP.jobs.filter(function (x) { return x !== job; }); return; } // نافذة تانية رفعتها
    job.up = saved.up;
    var again = saved.started, base = '', folder = '';
    job.started = true;
    return UPDB.save(job).then(function () {
      return job.kind === 'safety' ? api('safetyFolder', job.pid) : job.kind === 'work' ? api('workFolder', job.pid, job.entry) : api('inboxFolder', job.pid);
    }).then(function (dst) {
      base = dst.base; folder = dst.folder;
      var i = -1;
      function next() {
        while (++i < job.n && job.up[i]) { }
        if (i >= job.n) return Promise.resolve();
        if (job.who !== upWho()) throw new Error('AUTH: سجّل دخول تاني'); // خرج، أو دخل حساب تاني، في نص الرفع
        var k = i, key = job.id + ':' + k;
        return UPDB.photo(key).then(function (ph) {
          if (!ph) throw new Error('الصورة مش موجودة على الموبايل');
          var name = (job.kind === 'work' ? dst.base : job.id) + '_' + pad(k + 1, 2);
          return api('uploadPhoto', name + '.jpg', dst.folder, ph.data, again).then(function (f) {
            return (ph.thumb && dst.thumbs ? api('uploadPhoto', name + '_t.jpg', dst.thumbs, ph.thumb, again) : Promise.resolve('')).then(function (t) { var r = { f: f, t: t, name: name + '.jpg' }; if (job.kind === 'work') r.d = dst.folder; return r; });
          });
        }).then(function (r) {
          job.up[k] = r; job.tries = 0;
          return UPDB.save(job);
        }).then(function () { UP.sent++; upDraw(); return UPDB.dropPhoto(key); }).then(next);
      }
      return next();
    }).then(function () {
      var mv = job.up.map(function (x, i) { return x.from ? { f: x.f, from: x.from, d: x.d || '', name: base + '_' + pad(i + 1, 2) + '.jpg' } : null; }).filter(Boolean);
      if (!mv.length) return;
      return api('moveWorkPhotos', job.pid, mv, folder).then(function () {
        job.up.forEach(function (x, i) { if (x.from) { x.name = base + '_' + pad(i + 1, 2) + '.jpg'; x.d = folder; delete x.from; } });
        return UPDB.save(job);
      }, function (e) { if (/^AUTH:/.test(String(e && e.message)) || UP_NET.test(String(e && e.message))) throw e; job.up.forEach(function (x) { delete x.from; }); }); // ما اتنقلتش: التوثيق يتسجّل برضو والصورة تفضل في فولدرها القديم
    }).then(function () {
      if (job.kind === 'safety') return SB.rpc('add_violation', Object.assign({}, job.v, { p_photos: job.up.map(function (x) { return { f: x.f, t: x.t || '' }; }) }));
      return job.add ? api('addEntryPhotos', job.pid, job.entry.id, job.up) : job.kind === 'work' ? api('addWorkEntry', job.pid, job.entry, job.up) : api('addPhotos', job.pid, job.row, job.up.map(function (x) { return x.f; }));
    }).then(function (res) {
      if (job.kind === 'work') SB.rpc('v36_doc_mark', { p_project: job.pid }).catch(function () {}); // يوم توثيق للمشروع (لإشعارات المكتب الفني)
      UP.jobs = UP.jobs.filter(function (x) { return x !== job; });
      return UPDB.remove(job).then(function () {
        if (job.kind === 'safety') sfSent();
        else if (S.project && S.project.id === job.pid) S.project = res.project;
        if (!upMine().length) { UP.total = UP.sent = 0; UP.okTill = Date.now() + 3500; setTimeout(upDraw, 3600); }
        upRefresh(job.row);
      });
    });
  });
}

// ---------- الشاشة ----------
/** بنحدّث مكان الصور بس، ومش بنعيد رسم الشاشة: الموظف ممكن يكون فاتح الكاميرا أو بيكتب. */
function upRefresh(row) {
  if (S.view !== 'project' || !S.project) return;
  if (S.mode === 'during') { if (S.dtab === 'log' && $('workEntries')) drawWorkEntries(); return; }
  if (S.tab !== 'site') return;
  [].forEach.call(document.querySelectorAll('[data-ph]'), function (el) {
    var id = el.getAttribute('data-ph'), r = S.project.rows.filter(function (x) { return x.id === id; })[0];
    if (r && (!row || row === id)) { el.innerHTML = rowPhotosHtml(r); el.closest('.list-item').style.background = rowShot(r) ? 'var(--shot)' : ''; }
  });
  if ($('shotCount')) $('shotCount').textContent = shotText();
  if (S.showPhotos) loadImages();
}
function upDraw() {
  var el = $('upBar'), mine = upMine(), left = upCount(), bad = mine.filter(function (j) { return j.failed; }).length, h = '', cls = '';
  if (mine.length) {
    if (mine.length === bad) { cls = 'bad'; h = '<span>⚠ فيه صور ما اترفعتش</span> <u>دوس هنا</u>'; }
    else if (UP.auth) { cls = 'wait'; h = '<span>سجّل دخول علشان الصور تكمّل رفع</span>'; }
    else if (navigator.onLine === false || mine.some(function (j) { return j.next > Date.now() && UP_NET.test(j.err); }) && !UP.running) { cls = 'wait'; h = '<span>📡 النت ضعيف أو مقطوع. الصور محفوظة وهتترفع لوحدها</span>' + (left ? ' <b>(' + left + ')</b>' : ''); }
    else if (!left) h = '<span>⬆ بحفظ التوثيق</span>';
    else h = '<span>⬆ برفع الصور في الخلفية</span> <b dir="ltr">' + Math.min(UP.sent + 1, UP.total) + ' / ' + UP.total + '</b>';
    h = '<div class="up-t">' + h + '</div><i style="width:' + (UP.total ? Math.round(UP.sent / UP.total * 100) : 0) + '%"></i>';
  } else if (UP.prep) h = '<div class="up-t">بجهّز الصور…</div>';
  else if (UP.okTill > Date.now()) { cls = 'ok'; h = '<div class="up-t">✔ <span>كل الصور اترفعت</span></div>'; }
  el.className = 'no-print ' + (h ? cls : 'hide');
  if (el._h !== h) { el._h = h; el.innerHTML = h; }
  el.style.top = document.querySelector('header').offsetHeight + 'px';
  document.body.classList.toggle('uploading', !!h);
  var l = $('upList'), lh = l && upListHtml();
  if (l && l._h !== lh) { l._h = lh; l.innerHTML = lh; upPicsLoad(); } // من غير إعادة رسم لو مفيش جديد: الصور ما ترعشش
}
// ---------- صور الشغلانة: الموظف يشوفها قبل ما يغيّر البند ----------
var UPT = {}; // روابط الصور المصغّرة الجاهزة: رقم الشغلانة:رقم الصورة
/** الصورة من الموبايل لو لسه ما اترفعتش، ومن الدرايف لو اترفعت. */
function upPicUrl(j, i, full) {
  return UPDB.photo(j.id + ':' + i).catch(function () { return null; }).then(function (ph) {
    if (ph) return URL.createObjectURL(new Blob([Uint8Array.from(atob(!full && ph.thumb || ph.data), function (c) { return c.charCodeAt(0); })], { type: 'image/jpeg' }));
    return (j.up[i] ? Promise.resolve(j) : UPDB.job(j.id)).then(function (s) { // ممكن نافذة تانية تكون رفعتها
      var x = s && s.up[i]; if (!x) throw new Error('الصورة مش موجودة على الموبايل');
      return api('imageUrl', !full && x.t || x.f);
    });
  });
}
function upPicsHtml(j, strip) {
  var h = ''; for (var i = 0; i < j.n; i++) { var k = j.id + ':' + i; h += '<button class="up-pic' + (j.up[i] ? ' ok' : '') + '" aria-label="' + I18N.tr('افتح الصورة') + ' ' + (i + 1) + '" onclick="upPicOpen(\'' + j.id + '\',' + i + ')"><img alt="" data-up="' + k + '"' + (UPT[k] ? ' src="' + UPT[k] + '"' : '') + '></button>'; }
  return '<div class="up-pics' + (strip ? ' strip' : '') + '">' + h + '</div>';
}
function upPicsLoad() {
  var l = [].slice.call(document.querySelectorAll('img[data-up]:not([src])')).map(function (x) { return x.getAttribute('data-up'); }), n = 0;
  function next() {
    if (n >= l.length) return;
    var k = l[n++], at = k.lastIndexOf(':'), j = upFind(k.slice(0, at)); if (!j) return next();
    return (UPT[k] ? Promise.resolve(UPT[k]) : upPicUrl(j, +k.slice(at + 1))).then(function (u) { UPT[k] = u; upPicSet(k, function (im) { im.src = u; }); }, function () { upPicSet(k, function (im) { im.parentNode.classList.add('err'); }); }).then(next);
  }
  next(); next(); next();
}
function upPicSet(k, fn) { [].forEach.call(document.querySelectorAll('img[data-up="' + k + '"]'), fn); }
function upPicOpen(id, i) {
  var j = upFind(id); if (!j) return toast('الصور دي اترفعت خلاص', 2500);
  var l = []; for (var n = 0; n < j.n; n++) l.push(n);
  PX = { up: id, i: i, title: j.label || '', list: l.map(function (n) { var u; return { name: safeFile((j.label || 'photo').replace(/ · /g, '_')) + '_' + pad(n + 1, 2) + '.jpg', get: function () { return u || (u = upPicUrl(j, n, true).catch(function (e) { u = null; throw e; })); } }; }) };
  photoShow();
}
/** بيانات تفكّر الموظف هو صوّر إيه: التاريخ والوقت والمرحلة والمكان والملاحظة. */
function upInfoHtml(j) {
  var e = j.entry || {}, t = new Date(j.at), st = STAGES.filter(function (s) { return s[0] === e.stage; })[0];
  return '<div class="muted"><span>' + fmtDate(e.date || ymd(t)) + '</span> · <span dir="ltr">' + pad(t.getHours(), 2) + ':' + pad(t.getMinutes(), 2) + '</span>' + (st ? ' · <span>' + st[1] + '</span>' : '') +
    (e.percent || e.percent === 0 ? ' · <span dir="ltr">' + esc(e.percent) + '%</span>' : '') + '</div>' + (e.note ? '<div class="up-note nt">' + esc(e.note) + '</div>' : '');
}
function upListHtml() {
  var l = upMine();
  return l.length ? l.map(function (j) {
    var sent = j.n - upLeft(j);
    return '<div class="entry" style="text-align:start"><div class="row"><div class="grow"><b class="nt">' + esc(j.pname) + '</b><div class="muted nt">' + esc(j.label || '') + '</div></div><span class="chip" dir="ltr">' + sent + ' / ' + j.n + '</span></div>' + upInfoHtml(j) + upPicsHtml(j) +
      (j.err ? '<div class="muted" style="color:var(--err)">' + esc(j.err) + '</div>' : '') +
      (upNoItem(j) ? '<button class="btn block small" style="margin-top:6px" onclick="upItemOpen(\'' + j.id + '\')">🔁 اختار بند تاني</button>' : '') +
      (j.failed ? '<div class="row" style="margin-top:6px"><button class="btn small" onclick="upRetry(\'' + j.id + '\')">جرّب تاني</button><button class="btn ghost small danger" onclick="upDelete(\'' + j.id + '\')">🗑 حذف</button></div>' : '') + '</div>';
  }).join('') : '<div class="muted">✔ مفيش صور مستنية الرفع.</div>';
}
function upOpen() {
  if (UP.auth) return loginSheet();
  if (!upMine().length) return;
  Object.keys(UPT).forEach(function (k) { if (!upFind(k.slice(0, k.lastIndexOf(':')))) { if (/^blob:/.test(UPT[k])) URL.revokeObjectURL(UPT[k]); delete UPT[k]; } }); // شغلانات خلصت
  $('menu').innerHTML = '<div class="login-box"><button class="login-x" onclick="closeMenu()" aria-label="إغلاق">✕</button><h2>الصور اللي بتترفع</h2>' +
    '<div class="muted" style="margin-bottom:10px">كمّل شغلك عادي. الرفع بيمشي طول ما التطبيق مفتوح، ولو قفلته هيكمّل لما تفتحه تاني.</div><div class="muted" style="margin-bottom:10px">دوس على أي صورة علشان تكبّرها. علامة ✓ يعني اترفعت.</div><div id="upList"></div></div>';
  $('menu').classList.remove('hide'); upDraw();
}
/** البند اتشال من المقايسة بعد ما الصور اتاخدت: الموظف يختار البند الصح والصور تكمّل. */
function upNoItem(j) { return j.kind === 'work' && !j.add && !j.pick && /مش موجود في المقايسة/.test(j.err || ''); }
var UPI = null;
function upItemOpen(id) {
  var j = upFind(id); if (!j) return;
  busy();
  api('getProject', j.pid).then(function (p) {
    done();
    UPI = { id: id, list: p.during && p.during.boq || [], p: '', q: '', draw: upItemDraw };
    $('menu').innerHTML = '<div class="login-box"><button class="login-x" onclick="closeMenu()" aria-label="إغلاق">✕</button><h2>اختار بند تاني</h2>' +
      '<div class="muted" style="margin-bottom:10px"><span>البند القديم اتشال من المقايسة. اختار البند الصح والصور هتكمّل رفع عليه.</span> <b class="nt">' + esc(j.label || '') + '</b></div>' +
      '<div class="up-top">' + upInfoHtml(j) + upPicsHtml(j, true) + '<input id="upItemQ" placeholder="ابحث برقم البند أو جزء من الوصف…" oninput="upItemDraw()"></div><div id="upItemList" style="margin-top:6px;text-align:start"></div></div>';
    $('menu').classList.remove('hide'); upItemDraw(); upPicsLoad();
  }).catch(fail);
}
function upItemDraw() {
  UPI.q = $('upItemQ').value || '';
  $('upItemList').innerHTML = boqPickHtml(UPI.list, UPI, 'UPI', 'upItemPick');
}
function upItemPick(no) {
  var j = UPI && upFind(UPI.id); if (!j) return closeMenu();
  var p;
  if (UP.cur === j) { j.pick = no; p = UPDB.save(j); } // بتترفع دلوقتي: البند يتغيّر أول ما المحاولة دي تخلص (upRun)
  else p = upItemSet(j, no); // شغلانة تانية هي اللي بتترفع: مالهاش دعوة
  p.catch(function () { }).then(function () { closeMenu(); upKick(); toast('✔ الصور هتكمّل رفع على البند الجديد', 3500); });
}
function upItemSet(j, no) {
  var old = j.entry.boq;
  delete j.pick;
  if (no !== old) {
    j.up.forEach(function (x) { if (x && !x.from) x.from = old; });
    j.label = String(j.label || '').replace(old + ' · ', no + ' · '); j.entry.boq = no;
  }
  j.failed = false; j.bad = 0; j.tries = 0; j.next = 0; j.err = '';
  return UPDB.save(j).catch(function () { });
}
function upFind(id) { return UP.jobs.filter(function (j) { return j.id === id; })[0]; }
function upRetry(id) { var j = upFind(id); if (!j) return; j.failed = false; j.bad = 0; j.tries = 0; j.next = 0; j.err = ''; UPDB.save(j).catch(function () { }).then(upKick); }
function upDelete(id) {
  var j = upFind(id); if (!j || !confirm('تحذف الصور دي؟ مش هتترفع على الدرايف.')) return;
  UP.jobs = UP.jobs.filter(function (x) { return x !== j; }); UP.total -= upLeft(j);
  UPDB.remove(j).then(function () { upDraw(); upRefresh(j.row); });
}
window.addEventListener('online', function () { UP.jobs.forEach(function (j) { if (!j.failed) j.next = 0; }); upKick(); });
window.addEventListener('offline', function () { upDraw(); });
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && !UP.auth) upKick(); });
