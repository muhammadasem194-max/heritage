/**
 * منطق التكويد — نسخة JavaScript من scripts/register.py.
 * دوال نقية (بدون Drive) علشان تشتغل على السيرفر وفي معاينة المتصفح.
 *
 * شكل المشروع p:
 *  { building, levels:[{code,name}], rows:[ {id, kind, level, space, zone, number, type, serial,
 *    opens_into, adjacent, pending, code, ...} ], types:{W:[{type,description,refFileId}], D:[...]} }
 */

var KINDS = ['space', 'zone', 'W', 'D', 'WL', 'CL', 'FL'];

function pad_(n, w) {
  var s = String(n);
  while (s.length < w) s = '0' + s;
  return s;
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
    if (r.kind === 'WL' && r.code && r.code.split('-')[1] === loc) max = Math.max(max, r.number || 0);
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
  if (KINDS.indexOf(kind) < 0) throw new Error('نوع عنصر غير معروف: ' + kind);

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
  function rank(k) { return IMPORT_ORDER.hasOwnProperty(k) ? IMPORT_ORDER[k] : 9; }
  rows = rows.slice().sort(function (a, b) { return rank(a.kind) - rank(b.kind); });
  var results = [], errors = [], seen = {};
  rows.forEach(function (item, i) {
    var it = JSON.parse(JSON.stringify(item));
    try {
      // تحديث المسقط بس لعنصر موجود بالكود: {"code":"GF01","poly":[[x,y],…]}
      if (!it.id && it.code) { var byCode = findRowByCode_(p, String(it.code).toUpperCase()); if (byCode) { it.id = byCode.id; delete it.code; } }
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
      if (it.zone) it.zone = String(it.zone).toUpperCase();
      var prev = p.rows.filter(function (r) { return r.id === it.id; })[0];
      if ((it.kind === 'W' || it.kind === 'D') && !it.type && !(prev && prev.type) && !it.pending && !(prev && prev.code))
        it.pending = 'النوع يتحدد من الصور';
      var r;
      try {
        r = upsertRow_(p, it);
      } catch (e) {
        // نفس الكود موجود بـ id تاني (مثلًا اتعمل من الآب): نعتبره نفس العنصر
        var m = /مستخدم قبل كده: (\S+)/.exec(e.message);
        var same = m && findRowByCode_(p, m[1]);
        if (!same || same.kind !== it.kind || prev) throw e;
        it.id = same.id; prev = same;
        r = upsertRow_(p, it);
      }
      results.push({ id: r.id, code: r.code || '', kind: r.kind, space: r.space || (r.kind === 'space' ? r.code : ''),
        label: r.label || '', pending: r.pending || '', status: prev ? 'تحديث' : 'جديد' });
    } catch (e) {
      errors.push((item.id || ('سطر ' + (i + 1))) + ' (' + (item.kind || '?') + '): ' + e.message);
    }
  });
  return { results: results, errors: errors };
}

/** يعمل سجلات الفراغات والزونات والحوائط والأسقف والأرضيات من مسقط معتمد. */
function applySpacesToProject_(p, levelCode, spaces) {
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
