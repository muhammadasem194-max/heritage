/**
 * ملف PDF حقيقي من غير مكتبات. أمر الطباعة بتاع المتصفح (window.print) مش بيشتغل في التطبيق المتثبّت على الموبايل،
 * فعلى الموبايل بنرسم الصفحات صور بنفسنا ونعمل منها ملف وننزّله زي Excel. على الكمبيوتر الطباعة العادية زي ما هي.
 */
var PDF_W = 794, PDF_H = 1123, PDF_M = 45, PDF_K = 2; // ورقة A4 بالبكسل، والهامش 12 مم، ودقة الرسم
function pdfPhone() { return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent); }

/** زرار «طباعة / PDF» لأي تقرير ظاهر على الشاشة. */
function printPage(title) {
  if (!pdfPhone()) return window.print();
  var el = document.querySelector('#app .rep'); if (!el) return toast('اعرض التقرير الأول.', 3000);
  pdfSave(el.outerHTML, title, false);
}
/** html = صفحات .lh جاهزة (sheets)، أو تقرير .rep بيتقسّم على صفحات. sheets = 'a3': صفحات .lh.a3 على ورقة A3 بالعرض. */
function pdfSave(html, title, sheets, only, split) { // only = يرجّع الملف من غير ما ينزّله (للرفع على الدرايف). split = أقصى حجم للملف بالبايت: يرجّع قايمة ملفات أجزاء
  var b = document.createElement('div'), name = safeFile(title).trim() + '.pdf', was = [PDF_W, PDF_H], back = function () { PDF_W = was[0]; PDF_H = was[1]; };
  if (sheets === 'a3') { PDF_W = 1587; PDF_H = 1123; }
  b.style.cssText = 'position:fixed;left:0;top:0;width:' + (sheets ? PDF_W : PDF_W - 2 * PDF_M) + 'px;visibility:hidden;pointer-events:none;z-index:-1;font-size:' + (sheets ? '' : '12px');
  b.innerHTML = html;
  [].forEach.call(b.querySelectorAll('.no-print'), function (x) { x.remove(); });
  document.body.appendChild(b); busy('بجهّز ملف الـ PDF…');
  return Promise.all([].map.call(b.querySelectorAll('img'), function (i) { return i.complete || !i.getAttribute('src') ? null : new Promise(function (r) { i.onload = i.onerror = r; setTimeout(r, 20000); }); }))
    .then(function () { return document.fonts && document.fonts.ready; })
    .then(function () { return new Promise(function (r) { setTimeout(r, 60); }); }) // الترجمة والتنسيق يخلصوا
    .then(function () { return pdfPages(b, sheets); })
    .then(function (l) {
      b.remove(); done(); back();
      if (only && split) return pdfSplit(l, title, split);
      var f = pdfFile(l, title);
      if (only) return f;
      if (!navigator.standalone) { saveFile(f, name); toast('✔ ملف الـ PDF نزل في التنزيلات', 4000); return f; }
      // الآيفون بيفتح شاشة الحفظ من ضغطة جديدة بس
      return askBox({ icon: 'file', title: 'ملف الـ PDF جاهز', text: 'دوس «حفظ أو مشاركة» علشان تحفظه في الملفات أو تبعته.', ok: 'حفظ أو مشاركة', cancel: 'إلغاء' }).then(function (y) { if (y) saveFile(f, name); return f; });
    }).catch(function (e) { b.remove(); back(); if (only) throw e; fail(e); });
}

// ---------- الرسم ----------
/** كل اللي في العنصر كقايمة رسم: [{a: أوله، z: آخره، f: دالة الرسم}]. */
function pdfList(root) {
  var o = root.getBoundingClientRect(), out = [], rg = document.createRange();
  var clear = function (c) { return !c || c === 'transparent' || /^rgba\(.*,\s*0\)$/.test(c); };
  function path(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); c.beginPath();
    if (!(r > 0)) return c.rect(x, y, w, h);
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function box(el, s) {
    var q = el.getBoundingClientRect(), x = q.left - o.left, y = q.top - o.top, w = q.width, h = q.height; if (!w || !h) return;
    var rad = /%$/.test(s.borderTopLeftRadius) ? w / 2 : parseFloat(s.borderTopLeftRadius) || 0, bg = s.backgroundColor;
    if (!clear(bg)) out.push({ a: y, z: y + h, f: function (c) { c.fillStyle = bg; path(c, x, y, w, h, rad); c.fill(); } });
    var B = ['Top', 'Right', 'Bottom', 'Left'].map(function (k) { return { w: s['border' + k + 'Style'] === 'none' ? 0 : parseFloat(s['border' + k + 'Width']) || 0, c: s['border' + k + 'Color'], d: /dot|dash/.test(s['border' + k + 'Style']) }; });
    var all = B.every(function (b) { return b.w && b.w === B[0].w && b.c === B[0].c; });
    if (B.some(function (b) { return b.w && !clear(b.c); })) out.push({ a: y, z: y + h, f: function (c) {
      if (all && rad) { c.strokeStyle = B[0].c; c.lineWidth = B[0].w; path(c, x + B[0].w / 2, y + B[0].w / 2, w - B[0].w, h - B[0].w, rad); c.stroke(); return; }
      B.forEach(function (b, i) {
        if (!b.w || clear(b.c)) return; c.fillStyle = b.c;
        var v = i % 2, L = v ? h : w, e = s.borderCollapse === 'collapse' ? b.w / 2 : 0, X = i === 1 ? x + w - b.w + e : i === 3 ? x - e : x, Y = i === 2 ? y + h - b.w + e : i === 0 ? y - e : y; // خط الجدول مشترك بين خانتين
        if (b.d) for (var t = 0; t < L; t += b.w * 2) c.fillRect(v ? X : X + t, v ? Y + t : Y, b.w, b.w);
        else c.fillRect(X, Y, v ? b.w : w, v ? h : b.w);
      });
    } });
    if (el.tagName === 'IMG' && el.complete && el.naturalWidth) out.push({ img: 1, a: y, z: y + h, f: function (c) {
      var nw = el.naturalWidth, nh = el.naturalHeight, k;
      c.save(); path(c, x, y, w, h, rad); c.clip();
      if (s.objectFit === 'cover') { k = Math.max(w / nw, h / nh); c.drawImage(el, x + (w - nw * k) / 2, y + (h - nh * k) / 2, nw * k, nh * k); } else c.drawImage(el, x, y, w, h);
      c.restore();
    } });
  }
  function word(n, from, to, s) {
    rg.setStart(n, from); rg.setEnd(n, to);
    var l = [].filter.call(rg.getClientRects(), function (r) { return r.width > 0; }); if (!l.length) return;
    if (to - from > 1 && l.some(function (r) { return Math.abs(r.top - l[0].top) > 3; })) { // الكلمة اتقسمت على سطرين
      for (var i = from, st = from, top = null; i < to; i++) {
        rg.setStart(n, i); rg.setEnd(n, i + 1); var r = rg.getClientRects()[0]; if (!r) continue;
        if (top !== null && Math.abs(r.top - top) > 3) { word(n, st, i, s); st = i; } top = r.top;
      }
      if (st > from) word(n, st, to, s); return;
    }
    var x = Math.min.apply(0, l.map(function (r) { return r.left; })) - o.left, y = l[0].top - o.top, h = l[0].height, t = n.data.slice(from, to), font = s.font || [s.fontStyle, s.fontWeight, s.fontSize, s.fontFamily].join(' '), z = parseFloat(s.fontSize);
    out.push({ a: y, z: y + h, f: function (c) {
      c.font = font; c.direction = s.direction; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = s.color;
      var m = c.measureText(t), up = m.fontBoundingBoxAscent || z * 0.9, dn = m.fontBoundingBoxDescent || z * 0.3;
      c.fillText(t, x, y + (h - up - dn) / 2 + up);
    } });
  }
  (function walk(el) {
    var cs = getComputedStyle(el), s = {}; if (cs.display === 'none') return;
    ['font', 'fontStyle', 'fontWeight', 'fontSize', 'fontFamily', 'direction', 'color'].forEach(function (k) { s[k] = cs[k]; });
    box(el, copy(cs, el.tagName));
    [].forEach.call(el.childNodes, function (n) {
      if (n.nodeType === 1) return walk(n);
      if (n.nodeType !== 3) return;
      for (var re = /\S+/g, m; (m = re.exec(n.data));) word(n, m.index, m.index + m[0].length, s);
    });
  })(root);
  function copy(cs, tag) {
    var r = { borderTopLeftRadius: cs.borderTopLeftRadius, backgroundColor: cs.backgroundColor, objectFit: cs.objectFit, borderCollapse: /^T[DH]$/.test(tag) ? cs.borderCollapse : '' };
    ['Top', 'Right', 'Bottom', 'Left'].forEach(function (k) { ['Style', 'Width', 'Color'].forEach(function (p) { r['border' + k + p] = cs['border' + k + p]; }); });
    return r;
  }
  return out;
}
/** بيرجّع الصفحات صور JPEG: [{d: البيانات، w، h}]. */
function pdfPages(b, sheets) {
  var jobs = [], cv = document.createElement('canvas'), cx = cv.getContext('2d'), out = [];
  cv.width = PDF_W * PDF_K; cv.height = PDF_H * PDF_K;
  if (sheets) jobs = [].map.call(b.querySelectorAll('.lh'), function (el) { return { el: el, k: 1, m: 0, y: 0, z: PDF_H }; });
  else {
    var W = PDF_W - 2 * PDF_M, el = b.querySelector('.rep'), need = W;
    el.style.cssText += ';border:0;padding:0;margin:0;border-radius:0;max-width:none';
    [].forEach.call(el.querySelectorAll('.table-wrap'), function (t) { t.style.border = '0'; t.style.borderRadius = '0'; });
    for (var i = 0; i < 4; i++) { // الجدول العريض: نوسّع الورقة ونصغّرها كلها علشان ما يتقصّش
      var more = Math.max.apply(0, [0].concat([].map.call(el.querySelectorAll('.table-wrap,table'), function (t) { return (t.tagName === 'TABLE' ? t.offsetWidth - t.parentNode.clientWidth : t.scrollWidth - t.clientWidth); })));
      if (more < 2 || need >= W * 2) break; need = Math.min(W * 2, need + more + 4); b.style.width = need + 'px';
    }
    var L = pdfList(el), k = W / need, H = (PDF_H - 2 * PDF_M) / k, top = el.getBoundingClientRect().top, end = el.offsetHeight;
    var keep = L.filter(function (x) { return x.img || x.z - x.a < 40; }).map(function (x) { return [x.a, x.z]; });
    [].forEach.call(el.querySelectorAll('tr,.rep-entry,.rep-head,.rep-stats,.lb-w,.alert,h2,h3'), function (x) {
      var q = x.getBoundingClientRect(), h = /^H/.test(x.tagName); if (q.height) keep.push([q.top - top, q.bottom - top + (h ? 70 : 0)]); // العنوان ما يفضلش لوحده في آخر الصفحة
    });
    keep = keep.filter(function (x) { return x[1] - x[0] < H * 0.9; });
    for (var y = 0; y < end - 1;) {
      var cut = y + H, moved = cut < end;
      while (moved) { moved = false; keep.forEach(function (x) { if (x[0] > y + 1 && x[0] < cut - 0.5 && x[1] > cut + 0.5) { cut = x[0]; moved = true; } }); }
      if (cut < y + H * 0.15) cut = y + H;
      jobs.push({ list: L, k: k, m: PDF_M, y: y, z: Math.min(cut, end) }); y = cut;
    }
  }
  if (!jobs.length) return Promise.reject(new Error('مفيش حاجة في التقرير تتطبع.'));
  return jobs.reduce(function (p, j, n) {
    return p.then(function () {
      if (jobs.length > 1) busy('بجهّز ملف الـ PDF… ' + (n + 1) + ' / ' + jobs.length);
      return new Promise(function (r) { setTimeout(r, 0); });
    }).then(function () {
      var l = j.list || pdfList(j.el);
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
      cx.save(); cx.setTransform(PDF_K * j.k, 0, 0, PDF_K * j.k, PDF_K * j.m, PDF_K * (j.m - j.y * j.k));
      cx.beginPath(); cx.rect(-5, j.y, (PDF_W - 2 * j.m) / j.k + 10, j.z - j.y); cx.clip();
      l.forEach(function (x) { if (x.z > j.y && x.a < j.z) x.f(cx); });
      cx.restore();
      return new Promise(function (ok, no) { cv.toBlob(function (bl) { if (bl) ok(bl); else no(new Error('الصفحة ما اترسمتش. جرّب فترة أقصر.')); }, 'image/jpeg', 0.85); });
    }).then(function (bl) { return bl.arrayBuffer(); }).then(function (a) { out.push({ d: new Uint8Array(a), w: cv.width, h: cv.height, pt: PDF_W > 1000 ? [1190.55, 841.89] : [595.28, 841.89] }); });
  }, Promise.resolve()).then(function () { cv.width = cv.height = 0; return out; });
}

// ---------- الملف ----------
/** يقسّم الصفحات على كذا ملف، كل ملف حجم صوره ما يعدّيش max (وفيه صفحة واحدة على الأقل). */
function pdfSplit(pages, title, max) {
  var groups = [], cur = [], size = 0;
  pages.forEach(function (p) {
    if (cur.length && size + p.d.length > max) { groups.push(cur); cur = []; size = 0; }
    cur.push(p); size += p.d.length;
  });
  if (cur.length) groups.push(cur);
  return groups.map(function (g) { return pdfFile(g, title); });
}
function pdfFile(pages, title) {
  var enc = new TextEncoder(), parts = [], off = [], pos = 0, n = pages.length;
  function put(x) { if (typeof x === 'string') x = enc.encode(x); parts.push(x); pos += x.length; }
  function obj(i, head, data) { off[i] = pos; put(i + ' 0 obj\n' + head); if (data) { put('\nstream\n'); put(data); put('\nendstream'); } put('\nendobj\n'); }
  var hex = 'FEFF' + String(title).split('').map(function (c) { return ('000' + c.charCodeAt(0).toString(16)).slice(-4); }).join('');
  put('%PDF-1.4\n%'); put(new Uint8Array([226, 227, 207, 211, 10]));
  obj(1, '<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</Direction/R2L/DisplayDocTitle true>>>>');
  obj(2, '<</Type/Pages/Count ' + n + '/Kids[' + pages.map(function (p, i) { return 4 + i * 3 + ' 0 R'; }).join(' ') + ']>>');
  obj(3, '<</Title<' + hex + '>>>');
  pages.forEach(function (p, i) {
    var a = 4 + i * 3, W = p.pt ? p.pt[0] : 595.28, H = p.pt ? p.pt[1] : 841.89, c = enc.encode('q ' + W + ' 0 0 ' + H + ' 0 0 cm /I Do Q');
    obj(a, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + W + ' ' + H + ']/Resources<</XObject<</I ' + (a + 2) + ' 0 R>>>>/Contents ' + (a + 1) + ' 0 R>>');
    obj(a + 1, '<</Length ' + c.length + '>>', c);
    obj(a + 2, '<</Type/XObject/Subtype/Image/Width ' + p.w + '/Height ' + p.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + p.d.length + '>>', p.d);
  });
  var x = pos, N = 4 + n * 3;
  put('xref\n0 ' + N + '\n0000000000 65535 f \n'); for (var i = 1; i < N; i++) put(('000000000' + off[i]).slice(-10) + ' 00000 n \n');
  put('trailer\n<</Size ' + N + '/Root 1 0 R/Info 3 0 R>>\nstartxref\n' + x + '\n%%EOF');
  return new Blob(parts, { type: 'application/pdf' });
}
