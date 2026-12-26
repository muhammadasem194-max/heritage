/**
 * منطق التكويد — نسخة JavaScript من scripts/register.py.
 * دوال نقية (بدون Drive) علشان تشتغل على السيرفر وفي معاينة المتصفح.
 *
 * شكل المشروع p:
 *  { building, levels:[{code,name}], rows:[ {id, kind, level, space, zone, number, type, serial,
 *    opens_into, adjacent, pending, code, ...} ], types:{W:[{type,description,refFileId}], D:[...]} }
 *
 * p.verbatim = true: مشروع بأكواد البلان زي ما هي. الكود بيتاخد بالنص (computeVerbatim_)،
 * والعلاقات من space / zone / level مش من تقسيم الكود. من غيرها كل حاجة زي ما كانت.
 */

var KINDS = ['space', 'zone', 'W', 'D', 'WL', 'CL', 'FL'];

function pad_(n, w) {
  var s = String(n);
  while (s.length < w) s = '0' + s;
  return s;
}

/** كود لسه اقتراح (status = مقترح). العنصر بيفضل بكوده، بعكس pending. */
function isProposed_(r) { return /^\s*(مقترح|proposed)\s*$/i.test((r && r.status) || ''); }

// ---------- أكواد البلان زي ما هي (p.verbatim) ----------
/** بيرجّع سبب الرفض، أو '' لو الكود سليم. الحروف محدودة لأن الكود بيبقى اسم فولدر واسم صورة. */
function badCode_(code) {
  if (!code) return 'الكود فاضي';
  if (code.length > 60) return 'الكود طويل زيادة: ' + code;
  if (!/^[A-Za-z0-9]([A-Za-z0-9._-]*[A-Za-z0-9])?$/.test(code) || code in {}) return 'الكود فيه حروف مش مسموحة (إنجليزي وأرقام و - _ . بس، من غير مسافات): ' + code;
  return '';
}
function zoneRow_(p, space, zone) {
  return p.rows.filter(function (r) { return r.kind === 'zone' && r.space === space && r.zone === zone; })[0] || null;
}
/** كود المكان: الفراغ، أو الزون لو محددة. */
function locCode_(p, space, zone) {
  if (!zone) return space || '';
  var z = p.verbatim ? zoneRow_(p, space, zone) : null;
  return z ? z.code : space + zone;
}
/** نفس الوجه أو السقف أو الأرضية متسجلة قبل كده في نفس المكان؟ (بالحقول مش بالكود) */
function twinRow_(p, r) {
  if (['WL', 'CL', 'FL'].indexOf(r.kind) < 0) return null;
  return p.rows.filter(function (x) {
    return x.kind === r.kind && x.code && x.id !== r.id && x.space === r.space && (x.zone || '') === (r.zone || '') &&
      (r.kind === 'CL' || (+x.number || 0) === (+r.number || 0));
  })[0] || null;
}
/** كود مقترح لعنصر جديد من غير كود، بنفس شكل البلان: WL05-GF-R01 و D2-GF-R01 و SKYLIGHT15. */
function suggestCode_(p, r) {
  var loc = locCode_(p, r.space, r.zone);
  function next(head, tail) {
    var max = 0;
    p.rows.forEach(function (x) {
      var c = x.code || '', mid = c.slice(head.length, c.length - tail.length);
      if (c.indexOf(head) === 0 && c.slice(c.length - tail.length) === tail && /^\d+$/.test(mid)) max = Math.max(max, +mid);
    });
    return max + 1;
  }
  if (r.kind === 'SKYLIGHT') return 'SKYLIGHT' + pad_(p.rows.reduce(function (m, x) { var k = /^SKYLIGHT(\d+)$/.exec(x.code || ''); return k ? Math.max(m, +k[1]) : m; }, 0) + 1, 2);
  if (!loc || r.kind === 'space' || r.kind === 'zone') throw new Error('اكتب الكود زي ما هو على البلان');
  if (r.kind === 'WL' || (r.kind === 'FL' && r.number)) return r.kind + pad_(r.number, 2) + '-' + loc;
  if (r.kind === 'CL' || r.kind === 'FL') return r.kind + '-' + loc;
  return r.kind + next(r.kind, '-' + loc) + '-' + loc;
}
/** بديل computeCode_ في المشروع اللي بأكواد البلان: الكود زي ما هو، والتحقق بس. */
function computeVerbatim_(p, item, prev, r) {
  var kind = r.kind, given = String(item.code == null ? '' : item.code).trim(), code = given || (prev && prev.code) || '';
  if (prev && prev.code && prev.kind !== kind) throw new Error('الكود ' + prev.code + ' متسجل ' + prev.kind + ' مش ' + kind);
  if (r.pending) { r.code = (prev && prev.code) || ''; return r; }

  if (kind === 'D' && r.opens_into) {
    var target = findRowByCode_(p, r.opens_into);
    if (!target || (target.kind !== 'space' && target.kind !== 'zone')) throw new Error('الفراغ اللي الباب بيفتح لجواه مش موجود: ' + r.opens_into);
    if (r.adjacent && r.adjacent === r.opens_into) throw new Error('الفراغ المجاور لازم يختلف عن الفراغ اللي الباب بيفتح لجواه');
    r.space = target.kind === 'zone' ? target.space : target.code; r.zone = target.kind === 'zone' ? target.zone : '';
  }
  if (kind !== 'space') {
    var sp = r.space ? findRowByCode_(p, r.space) : null;
    if (r.space && (!sp || sp.kind !== 'space')) throw new Error('الفراغ مش موجود في السجل: ' + r.space);
    if (!sp && ['D', 'W', 'SKYLIGHT'].indexOf(kind) < 0) throw new Error('حدد الفراغ (space)');
    if (sp) {
      // السكاي لايت ممكن يبقى على السطح وتابع لفراغ في الدور اللي تحته
      if (kind !== 'SKYLIGHT' && item.level && item.level !== sp.level) throw new Error('الدور ' + item.level + ' غير دور الفراغ ' + sp.code + ' (' + sp.level + ')');
      if (kind !== 'SKYLIGHT' || !r.level) r.level = sp.level;
      if (kind === 'zone') {
        if (!r.zone) throw new Error('حدد رمز الزون (zone)');
        var z = zoneRow_(p, r.space, r.zone);
        if (z && z.id !== r.id) throw new Error('الزون ' + r.zone + ' موجودة في ' + r.space + ' بالكود ' + z.code);
      } else if (r.zone && !zoneRow_(p, r.space, r.zone)) throw new Error('الزون مش موجودة: ' + r.zone + ' في ' + r.space);
      else if (!r.zone && kind !== 'SKYLIGHT' && spaceHasZones_(p, r.space)) throw new Error('الفراغ ' + r.space + ' متقسم لزونات — اختار الزون');
    } else r.zone = '';
  }
  if (!/^[A-Z0-9]+$/.test(r.level || '')) throw new Error('رمز الدور لازم يكون حروف إنجليزية كبيرة وأرقام: ' + (r.level || 'فاضي'));
  if (kind === 'WL' && !(r.number >= 1)) r.number = nextWallNumber_(p, r.space, r.zone);

  var twin = twinRow_(p, r);
  if (twin && !code) throw new Error('الكود ده مستخدم قبل كده: ' + twin.code);
  if (twin && kind === 'WL') throw new Error('الوجه رقم ' + r.number + ' في ' + locCode_(p, r.space, r.zone) + ' موجود بالكود ' + twin.code);
  if (!code) code = suggestCode_(p, r);
  var bad = badCode_(code);
  if (bad) throw new Error(bad);
  if (prev && prev.code && code !== prev.code)
    throw new Error('التعديل ده هيغيّر الكود ' + prev.code + ' إلى ' + code + ' — محتاج مراجعة وجدول تحويل قبل كده');
  // اختلاف الحروف الكبيرة والصغيرة بس (R11a / R11A) غلطة كتابة، والفولدرات هتتلخبط
  var used = p.rows.filter(function (x) { return x.id !== r.id && x.code && x.code.toLowerCase() === code.toLowerCase(); })[0];
  if (used) throw new Error('الكود ده مستخدم قبل كده: ' + used.code);
  r.code = code;
  return r;
}
/** ينفع نرجع للتكويد العادي؟ بس لو كل الأكواد هي نفسها اللي الآب كان هيطلّعها. */
function canLeaveVerbatim_(p) {
  var q = Object.assign({}, p, { verbatim: false });
  return p.rows.every(function (r) {
    if (!r.code) return true;
    try { return computeCode_(q, { id: r.id }).code === r.code; } catch (e) { return false; }
  });
}

function spaceCode_(level, number) {
  if (!/^[A-Z0-9]+$/.test(level)) throw new Error('رمز الدور لازم يكون حروف إنجليزية كبيرة وأرقام: ' + level);
  if (!(number >= 1)) throw new Error('رقم الفراغ لازم يبدأ من 1');
  return level + pad_(number, 2);
}

function findRowByCode_(p, code) {
  for (var i = 0; i < p.rows.length; i++) if (p.rows[i].code === code) return p.rows[i];
  return null;
}

function spaceHasZones_(p, space) {
  return p.rows.some(function (r) { return r.kind === 'zone' && r.space === space; });
}

/** الرقم التالي لوجه حائط داخل فراغ/زون. */
function nextWallNumber_(p, space, zone) {
  var loc = space + (zone || '');
  var max = 0;
  p.rows.forEach(function (r) {
    if (r.kind === 'WL' && r.code && (p.verbatim ? r.space === space && (r.zone || '') === (zone || '') : r.code.split('-')[1] === loc)) max = Math.max(max, r.number || 0);
  });
  return max + 1;
}

/** الرقم التالي لنوع شباك/باب جديد في دليل الأنواع. */
function nextTypeNumber_(p, kind) {
  var list = (p.types && p.types[kind]) || [];
  var max = 0;
  list.forEach(function (t) { max = Math.max(max, t.type); });
  p.rows.forEach(function (r) { if (r.kind === kind && r.type) max = Math.max(max, r.type); });
  return max + 1;
}

/** رقم النسخة التالي لنوع معيّن — مستمر على مستوى المبنى. */
function nextSerial_(p, kind, type) {
  var prefix = kind + pad_(type, 2) + '-';
  var max = 0;
  p.rows.forEach(function (r) {
    if (r.code && r.code.indexOf(prefix) === 0) {
      var parts = r.code.split('-');
      max = Math.max(max, parseInt(parts[parts.length - 1], 10) || 0);
    }
    if (r.kind === kind && r.type === type && r.serial) max = Math.max(max, r.serial);
  });
  return max + 1;
}

/**
 * يحسب كود سجل جديد أو محدّث ويتحقق من القواعد.
 * يرجّع نسخة جديدة من السجل فيها code (أو code فاضي لو معلّق).
 * لا يغيّر p.
 */
function computeCode_(p, item) {
  var prev = null;
  if (item.id) {
    for (var i = 0; i < p.rows.length; i++) if (p.rows[i].id === item.id) prev = p.rows[i];
  }
  var r = Object.assign({}, prev || {}, item);
  var kind = r.kind;
  if (KINDS.indexOf(kind) < 0 && !(p.verbatim && kind === 'SKYLIGHT')) throw new Error('نوع عنصر غير معروف: ' + kind);
  if (p.verbatim) return computeVerbatim_(p, item, prev, r);

  // الباب يتنسب للفراغ اللي بيفتح لجواه
  if (kind === 'D' && r.opens_into && !r.pending) {
    var target = findRowByCode_(p, r.opens_into);
    if (!target || (target.kind !== 'space' && target.kind !== 'zone'))
      throw new Error('الفراغ اللي الباب بيفتح لجواه مش موجود: ' + r.opens_into);
    if (r.adjacent && r.adjacent === r.opens_into)
      throw new Error('الفراغ المجاور لازم يختلف عن الفراغ اللي الباب بيفتح لجواه');
    if (target.kind === 'zone') { r.space = target.space; r.zone = target.zone; }
    else { r.space = target.code; r.zone = ''; }
  } else if (kind === 'D' && !r.opens_into && !r.pending && !(prev && prev.code)) {
    r.pending = 'مطلوب تحديد الفراغ الذي يفتح الباب داخله';
  }

  var code = '';
  if (r.pending) {
    code = prev && prev.code ? prev.code : '';
  } else if (kind === 'space') {
    code = spaceCode_(r.level, r.number);
  } else {
    var loc = r.space || '';
    if (!loc || !p.rows.some(function (x) { return x.kind === 'space' && x.code === loc; }))
      throw new Error('الفراغ مش موجود في السجل: ' + loc);
    var zone = r.zone || '';
    if (kind === 'zone') {
      if (!/^[A-Z]$/.test(zone)) throw new Error('حرف الزون لازم يكون حرف إنجليزي واحد كبير');
      code = loc + zone;
    } else {
      if (zone && !findRowByCode_(p, loc + zone)) throw new Error('الزون مش موجودة: ' + loc + zone);
      if (!zone && spaceHasZones_(p, loc)) throw new Error('الفراغ ' + loc + ' متقسم لزونات — اختار الزون');
      loc += zone;
      if (kind === 'W' || kind === 'D') {
        if (!(r.type >= 1)) throw new Error('حدد نوع ال' + (kind === 'W' ? 'شباك' : 'باب'));
        // رقم اللوحة المعتمدة (approved_serial) له الأولوية طالما مش محجوز لعنصر تاني من نفس النوع
        var want = parseInt(r.approved_serial, 10), head = kind + pad_(r.type, 2) + '-';
        var free = want >= 1 && !p.rows.some(function (x) {
          return x.id !== r.id && x.code && x.code.indexOf(head) === 0 && parseInt(x.code.split('-').pop(), 10) === want;
        });
        var n = (prev && prev.code && prev.serial && prev.type === r.type) ? prev.serial : free ? want : nextSerial_(p, kind, r.type);
        r.serial = n;
        code = kind + pad_(r.type, 2) + '-' + loc + '-' + pad_(n, 3);
      } else if ((kind === 'FL' || kind === 'CL') && !(kind === 'FL' && r.number)) {
        code = kind + '-' + loc;
      } else {
        if (!(r.number >= 1)) throw new Error('حدد رقم ' + kind);
        code = kind + pad_(r.number, 2) + '-' + loc;
      }
    }
  }

  if (prev && prev.code && code && code !== prev.code)
    throw new Error('التعديل ده هيغيّر الكود ' + prev.code + ' إلى ' + code + ' — محتاج مراجعة وجدول تحويل قبل كده');
  if (code && p.rows.some(function (x) { return x.code === code && x.id !== r.id; }))
    throw new Error('الكود ده مستخدم قبل كده: ' + code);

  // الأرضيات: الترقيم مسموح بس لما يتعدد التكوين في نفس الموقع
  if (kind === 'FL' && code) {
    var locKey = code.split('-')[1];
    var others = p.rows.filter(function (x) {
      return x.kind === 'FL' && x.code && x.id !== r.id && x.code.split('-')[1] === locKey;
    });
    if (others.length && others.some(function (x) { return !x.number; }))
      throw new Error('فيه أرضية غير مرقّمة في ' + locKey + ' — لو التكوينات متعددة لازم تحوّل الكود القديم لـ FL01 الأول');
    if (!r.number && others.length)
      throw new Error('الأرضيات في ' + locKey + ' مرقّمة — حدد رقم التكوين');
  }

  r.code = code;
  return r;
}

/** يضيف/يحدّث سجل في المشروع بعد التحقق. */
function upsertRow_(p, item) {
  if (!item.id) item.id = newId_(item.kind);
  var r = computeCode_(p, item);
  var idx = -1;
  for (var i = 0; i < p.rows.length; i++) if (p.rows[i].id === r.id) idx = i;
  if (idx >= 0) p.rows[idx] = r; else p.rows.push(r);
  return r;
}

function newId_(kind) {
  return (kind || 'r') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/** حدود الفراغ ممكن تيجي باسم polygon بدل poly — الاتنين نفس الحاجة. */
function polyOf_(r) {
  if (r.poly === undefined && Array.isArray(r.polygon) && r.polygon.length >= 3 && r.polygon.every(function (pt) { return Array.isArray(pt) && pt.length >= 2 && isFinite(+pt[0]) && isFinite(+pt[1]); })) r.poly = r.polygon;
  return r;
}

/** يقرا نص الدفعة اللي طالع من Claude/ChatGPT (حتى لو جوه ```json). */
function parseBatch_(text) {
  var t = String(text || '').trim();
  var fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  if (fence) t = fence[1].trim();
  var start = t.search(/[\[{]/);
  if (start < 0) throw new Error('مش لاقي JSON في النص اللي لصقته');
  t = t.slice(start);
  try { return JSON.parse(t); } catch (e) { throw new Error('الـ JSON فيه غلط: ' + e.message); }
}

var IMPORT_ORDER = { space: 0, zone: 1, WL: 2, FL: 3, CL: 4, W: 5, D: 6 };

/**
 * يطبّق دفعة بصيغة مهارة heritage-coding على المشروع p (بيعدّل p).
 * يرجّع {results, errors}. لو فيه errors المفروض ما يتحفظش.
 */
function importBatchRows_(p, batch) {
  var rows = Array.isArray(batch) ? batch : batch.rows;
  if (!Array.isArray(rows)) throw new Error('الدفعة لازم يكون فيها rows');
  if (!Array.isArray(batch) && batch.building && p.building && String(batch.building).toUpperCase() !== p.building)
    throw new Error('الدفعة لمبنى ' + batch.building + ' والمشروع ده ' + p.building);
  var v = !!p.verbatim;
  if (!v && batch.codes === 'verbatim') throw new Error('الملف ده بأكواد البلان زي ما هي. شغّل «أكواد البلان زي ما هي» في المشروع الأول، علشان الآب ما يعيدش ترقيمها.');
  function rank(k) { return IMPORT_ORDER.hasOwnProperty(k) ? IMPORT_ORDER[k] : 9; }
  rows = rows.slice().sort(function (a, b) { return rank(a.kind) - rank(b.kind); });
  var results = [], errors = [], seen = {}, times = {}, dups = [];
  function key(it) { return String(it.code == null ? '' : it.code).trim().toLowerCase(); }
  if (v) {
    rows.forEach(function (it) { var k = key(it); if (k) times['c:' + k] = (times['c:' + k] || 0) + 1; });
    rows.forEach(function (it) {
      var k = 'c:' + key(it);
      if (times[k] > 1 && !dups.some(function (d) { return d.key === k; })) { dups.push({ key: k, code: String(it.code).trim(), n: times[k] }); errors.push('كود مكرر في الملف: ' + String(it.code).trim() + ' (' + times[k] + ' مرات)'); }
    });
  }
  rows.forEach(function (item, i) {
    var it = JSON.parse(JSON.stringify(item));
    try {
      // تحديث المسقط بس لعنصر موجود بالكود: {"code":"GF01","poly":[[x,y],…]}
      if (v && times['c:' + key(it)] > 1) return;
      if (!it.id && it.code) { var byCode = findRowByCode_(p, v ? String(it.code).trim() : String(it.code).toUpperCase()); if (byCode) { it.id = byCode.id; delete it.code; if (v && !it.kind) it.kind = byCode.kind; } }
      if (!it.id && v) it.id = newId_(it.kind);
      if (!it.id) throw new Error('ملوش id');
      polyOf_(it);
      if (it.poly !== undefined) {
        var okPoly = Array.isArray(it.poly) && it.poly.length >= 3 && it.poly.every(function (pt) { return Array.isArray(pt) && pt.length >= 2 && isFinite(+pt[0]) && isFinite(+pt[1]); });
        if (!okPoly) throw new Error('poly لازم يكون 3 نقط أو أكتر بالشكل [[x,y],[x,y],…]');
        it.poly = it.poly.map(function (pt) { return [Math.round(+pt[0] * 100) / 100, Math.round(+pt[1] * 100) / 100]; });
      }
      if (seen[it.id]) throw new Error('الـ id متكرر في الدفعة');
      seen[it.id] = true;
      if (it.level) it.level = String(it.level).toUpperCase();
      if (it.zone) it.zone = v ? String(it.zone).trim() : String(it.zone).toUpperCase();
      var prev = p.rows.filter(function (r) { return r.id === it.id; })[0];
      if (v && it.code && it.pending) throw new Error('فيه كود و«معلّق» مع بعض. لو الكود لسه اقتراح اكتب status: مقترح من غير pending');
      if (v && !it.code && !it.pending && !(prev && prev.code)) throw new Error('الكود فاضي');
      if (!v && (it.kind === 'W' || it.kind === 'D') && !it.type && !(prev && prev.type) && !it.pending && !(prev && prev.code))
        it.pending = 'النوع يتحدد من الصور';
      var r;
      try {
        r = upsertRow_(p, it);
      } catch (e) {
        // نفس الكود موجود بـ id تاني (مثلًا اتعمل من الآب): نعتبره نفس العنصر
        var m = /مستخدم قبل كده: (\S+)/.exec(e.message);
        var same = m && findRowByCode_(p, m[1]);
        if (v || !same || same.kind !== it.kind || prev) throw e;
        it.id = same.id; prev = same;
        r = upsertRow_(p, it);
      }
      results.push({ id: r.id, code: r.code || '', kind: r.kind, space: r.space || (r.kind === 'space' ? r.code : ''),
        label: r.label || '', pending: r.pending || '', status: prev ? 'تحديث' : 'جديد' });
      if (isProposed_(r)) results[results.length - 1].proposed = true;
    } catch (e) {
      errors.push(((v && item.code) || item.id || ('سطر ' + (i + 1))) + ' (' + (item.kind || '?') + '): ' + e.message);
    }
  });
  // المشروع العادي: صفين في نفس الملف طلعوا بنفس الكود واتدمجوا — بننبّه في المعاينة
  if (!v) {
    results.forEach(function (x) { if (x.code) times[x.code] = (times[x.code] || 0) + 1; });
    Object.keys(times).forEach(function (c) { if (times[c] > 1) dups.push({ code: c, n: times[c] }); });
  }
  var out = { results: results, errors: errors };
  if (dups.length) out.dups = dups.map(function (d) { return { code: d.code, n: d.n }; });
  return out;
}

/** يعمل سجلات الفراغات والزونات والحوائط والأسقف والأرضيات من مسقط معتمد. */
function applySpacesToProject_(p, levelCode, spaces) {
  if (p.verbatim) throw new Error('المشروع ده بأكواد البلان زي ما هي: الفراغات بتدخل من كارت الاستيراد.');
  var created = [];
  spaces.forEach(function (s) {
    var code = spaceCode_(levelCode, s.number);
    var row = findRowByCode_(p, code);
    if (!row) {
      row = upsertRow_(p, { kind: 'space', level: levelCode, number: s.number, usage: s.usage || '', sources: ['plan'] });
      created.push(row.code);
    } else if (s.usage) {
      row.usage = s.usage;
    }
    row.planOpenings = s.openings || row.planOpenings || [];
    row.notes = s.notes || row.notes || '';
    var zones = (s.zones || []).filter(function (z) { return /^[A-Z]$/.test(z); });
    zones.forEach(function (z) {
      if (!findRowByCode_(p, code + z)) {
        upsertRow_(p, { kind: 'zone', space: code, zone: z, sources: ['plan'] });
        created.push(code + z);
      }
    });
    var locs = zones.length ? zones : [''];
    locs.forEach(function (z) {
      var walls = (s.walls || []).filter(function (w) { return (w.zone || '') === z || (!w.zone && locs.length === 1); });
      walls.forEach(function (w) {
        var wcode = 'WL' + pad_(w.number, 2) + '-' + code + z;
        if (!findRowByCode_(p, wcode)) {
          upsertRow_(p, { kind: 'WL', space: code, zone: z, number: w.number, orientation: w.orientation || '', wall_ref: w.wall_ref || '', sources: ['plan'] });
          created.push(wcode);
        }
      });
      ['CL', 'FL'].forEach(function (k) {
        var hasAny = p.rows.some(function (x) { return x.kind === k && x.space === code && (x.zone || '') === z; });
        if (!hasAny) {
          var nr = upsertRow_(p, { kind: k, space: code, zone: z, sources: ['plan'] });
          created.push(nr.code);
        }
      });
    });
  });
  return created;
}
