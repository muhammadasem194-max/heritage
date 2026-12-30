/**
 * ملف Excel حقيقي (.xlsx) من غير مكتبات، وتحميله على الجهاز.
 * sheets = [{name, widths: [..], rows: [[..]], heads: [أرقام صفوف العناوين]}] — الأرقام بتتكتب أرقام.
 * للشكل الرسمي: الخانة ممكن تبقى {v, s: اسم شكل من XS, f: معادلة}، ومعاها merges: ['A1:H1']، وheights: {رقم الصف: ارتفاع}،
 * وimg: صورة jpg فوق أول صف بعرض imgCols عمود، وfit: صفحة A4 واحدة بالعرض، وwide: الورقة بالعرض.
 */
var XS = { title: 2, name: 3, head: 4, cell: 5, cellOff: 6, time: 7, timeOff: 8, label: 9, sum: 10, sumTime: 11, money: 12, sumMoney: 13, pct: 14 };
function xlsxBlob(sheets) {
  var enc = new TextEncoder(), files = [], imgs = sheets.filter(function (s) { return s.img; });
  function x(s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function col(i) { var s = ''; i++; while (i > 0) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; }
  function add(name, text) { files.push({ name: enc.encode(name), data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + text) }); }
  var M = 'http://schemas.openxmlformats.org/', R = M + 'officeDocument/2006/relationships', PR = M + 'package/2006/relationships', SM = M + 'spreadsheetml/2006/main', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  add('[Content_Types].xml', '<Types xmlns="' + M + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + (imgs.length ? '<Default Extension="jpg" ContentType="image/jpeg"/>' : '') +
    '<Override PartName="/xl/workbook.xml" ContentType="' + CT + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + CT + 'styles+xml"/>' +
    sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + CT + 'worksheet+xml"/>' + (s.img ? '<Override PartName="/xl/drawings/drawing' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ''); }).join('') + '</Types>');
  add('_rels/.rels', '<Relationships xmlns="' + PR + '"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  add('xl/workbook.xml', '<workbook xmlns="' + SM + '" xmlns:r="' + R + '"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + x(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets><calcPr fullCalcOnLoad="1"/></workbook>');
  add('xl/_rels/workbook.xml.rels', '<Relationships xmlns="' + PR + '">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
    '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + R + '/styles" Target="styles.xml"/></Relationships>');
  var xf = function (num, font, fill, border) { return '<xf numFmtId="' + num + '" fontId="' + font + '" fillId="' + fill + '" borderId="' + border + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>'; };
  var side = function (n) { return '<' + n + ' style="thin"><color rgb="FFCDB597"/></' + n + '>'; };
  add('xl/styles.xml', '<styleSheet xmlns="' + SM + '"><numFmts count="2"><numFmt numFmtId="164" formatCode="[h]:mm;-[h]:mm;"/><numFmt numFmtId="165" formatCode="[h]:mm"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>' +
    '<font><b/><sz val="16"/><color rgb="FF640000"/><name val="Arial"/></font><font><b/><sz val="12"/><name val="Arial"/></font></fonts>' +
    '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF8A4B2A"/></patternFill></fill>' + ['FF640000', 'FFF1E6D6', 'FFE6D3BC'].map(function (c) { return '<fill><patternFill patternType="solid"><fgColor rgb="' + c + '"/></patternFill></fill>'; }).join('') + '</fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + side('left') + side('right') + side('top') + side('bottom') + '<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="15"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
    xf(0, 2, 0, 0) + xf(0, 3, 0, 0) + xf(0, 1, 3, 1) + xf(0, 0, 0, 1) + xf(0, 0, 4, 1) + xf(164, 0, 0, 1) + xf(164, 0, 4, 1) + xf(0, 3, 5, 1) + xf(0, 3, 0, 1) + xf(165, 3, 0, 1) + xf(4, 0, 0, 1) + xf(4, 3, 0, 1) + xf(10, 0, 0, 1) + '</cellXfs></styleSheet>');
  sheets.forEach(function (s, i) {
    add('xl/worksheets/sheet' + (i + 1) + '.xml', '<worksheet xmlns="' + SM + '" xmlns:r="' + R + '">' + (s.fit ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : '') + '<sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><cols>' +
      (s.widths || [20]).map(function (w, c) { return '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' +
      s.rows.map(function (row, r) {
        var st = (s.heads || []).indexOf(r) >= 0 ? ' s="1"' : '';
        var ht = s.heights && s.heights[r];
        return '<row r="' + (r + 1) + '"' + (ht ? ' ht="' + ht + '" customHeight="1"' : '') + '>' + row.map(function (v, c) {
          var ref = col(c) + (r + 1), f = '';
          if (v && typeof v === 'object') { st = ' s="' + XS[v.s] + '"'; if (v.f) f = '<f>' + x(v.f) + '</f>'; v = v.v; if ((v === '' || v == null) && !f) return '<c r="' + ref + '"' + st + '/>'; }
          if (f) return '<c r="' + ref + '"' + st + '>' + f + (v === '' || v == null ? '' : '<v>' + v + '</v>') + '</c>';
          if (v === '' || v == null) return '';
          return typeof v === 'number' ? '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>' : '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>';
        }).join('') + '</row>';
      }).join('') + '</sheetData>' + (s.merges ? '<mergeCells count="' + s.merges.length + '">' + s.merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' : '') +
      (s.fit ? '<printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.3" bottom="0.3" header="0" footer="0"/><pageSetup paperSize="9" orientation="' + (s.wide ? 'landscape' : 'portrait') + '" fitToWidth="1" fitToHeight="' + (s.wide ? 0 : 1) + '"/>' : '') +
      (s.img ? '<drawing r:id="rId1"/>' : '') + '</worksheet>');
    if (!s.img) return;
    var DR = M + 'drawingml/2006/', n = i + 1;
    add('xl/worksheets/_rels/sheet' + n + '.xml.rels', '<Relationships xmlns="' + PR + '"><Relationship Id="rId1" Type="' + R + '/drawing" Target="../drawings/drawing' + n + '.xml"/></Relationships>');
    add('xl/drawings/_rels/drawing' + n + '.xml.rels', '<Relationships xmlns="' + PR + '"><Relationship Id="rId1" Type="' + R + '/image" Target="../media/image1.jpg"/></Relationships>');
    add('xl/drawings/drawing' + n + '.xml', '<xdr:wsDr xmlns:xdr="' + DR + 'spreadsheetDrawing" xmlns:a="' + DR + 'main"><xdr:twoCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>' + s.imgCols + '</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
      '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="letterhead"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="' + R + '" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>');
  });
  if (imgs.length) files.push({ name: enc.encode('xl/media/image1.jpg'), data: imgs[0].img });
  return new Blob(zipStore(files), { type: CT + 'sheet' });
}
/** ZIP من غير ضغط. */
function zipStore(files) {
  var T = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  function crc(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function rec(fields) { // [حجم, قيمة]…
    var len = fields.reduce(function (a, f) { return a + f[0]; }, 0), b = new Uint8Array(len), v = new DataView(b.buffer), o = 0;
    fields.forEach(function (f) { if (f[0] === 2) v.setUint16(o, f[1], true); else v.setUint32(o, f[1], true); o += f[0]; });
    return b;
  }
  var out = [], cen = [], off = 0, size = 0, DATE = 0x21; // 1980-01-01
  files.forEach(function (f) {
    var h = crc(f.data), l = f.data.length, nl = f.name.length;
    out.push(rec([[4, 0x04034b50], [2, 20], [2, 0x800], [2, 0], [2, 0], [2, DATE], [4, h], [4, l], [4, l], [2, nl], [2, 0]]), f.name, f.data);
    cen.push(rec([[4, 0x02014b50], [2, 20], [2, 20], [2, 0x800], [2, 0], [2, 0], [2, DATE], [4, h], [4, l], [4, l], [2, nl], [2, 0], [2, 0], [2, 0], [2, 0], [4, 0], [4, off]]), f.name);
    off += 30 + nl + l; size += 46 + nl;
  });
  return out.concat(cen, [rec([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, off], [2, 0]])]);
}
/** ينزّل الملف على الجهاز. التطبيق المتثبّت على الآيفون: شاشة المشاركة (حفظ في الملفات). */
function saveFile(blob, name) {
  function link() {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  }
  if (!navigator.standalone || !navigator.canShare) return link();
  var f = new File([blob], name, { type: blob.type });
  if (!navigator.canShare({ files: [f] })) return link();
  navigator.share({ files: [f] }).catch(function (e) { if (e.name !== 'AbortError') link(); });
}
/** يقرا ملف .xlsx: بيرجّع كل ورقة كصفوف من النصوص. من غير مكتبات. more(g, xml, sheet, styles): معلومات زيادة لمقايسة العطاءات (tenders-xl.js)، والناتج نفسه ما بيتغيّرش. */
function xlsxRead(buf, more) {
  var b = new Uint8Array(buf), v = new DataView(buf), dec = new TextDecoder(), files = {}, e = b.length - 22, BAD = 'الملف مش Excel حديث. افتحه في Excel واحفظه بصيغة xlsx.';
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) return Promise.reject(new Error(BAD));
  for (var n = v.getUint16(e + 10, true), o = v.getUint32(e + 16, true); n--;) {
    var nl = v.getUint16(o + 28, true);
    files[dec.decode(b.subarray(o + 46, o + 46 + nl))] = { m: v.getUint16(o + 10, true), s: v.getUint32(o + 42, true), l: v.getUint32(o + 20, true) };
    o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
  }
  function text(name) {
    var f = files[name]; if (!f) return Promise.resolve('');
    var s = f.s + 30 + v.getUint16(f.s + 26, true) + v.getUint16(f.s + 28, true), d = b.subarray(s, s + f.l);
    if (!f.m) return Promise.resolve(dec.decode(d));
    if (!window.DecompressionStream) return Promise.reject(new Error('المتصفح ده قديم ومش بيقرا Excel. افتح الصفحة من الكمبيوتر.'));
    return new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  function xml(t) { return new DOMParser().parseFromString(t, 'text/xml'); }
  function all(x, tag) { return Array.prototype.slice.call(x.getElementsByTagNameNS('*', tag)); }
  function str(x) { return all(x, 't').filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join(''); }
  return Promise.all([text('xl/workbook.xml'), text('xl/_rels/workbook.xml.rels'), text('xl/sharedStrings.xml'), more ? text('xl/styles.xml') : '']).then(function (r) {
    if (!r[0]) throw new Error(BAD);
    var rel = {}, sh = r[2] ? all(xml(r[2]), 'si').map(str) : [];
    all(xml(r[1]), 'Relationship').forEach(function (x) { var t = x.getAttribute('Target'); rel[x.getAttribute('Id')] = t[0] === '/' ? t.slice(1) : 'xl/' + t; });
    var ss = all(xml(r[0]), 'sheet');
    return Promise.all(ss.map(function (s) { return text(rel[s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')]); })).then(function (l) {
      // كل ورقة مصفوفة صفوف، واسمها في name
      return l.map(function (t, k) { return { t: t, name: ss[k].getAttribute('name') || '', s: ss[k] }; }).filter(function (x) { return x.t; }).map(function (x) {
        var d = xml(x.t), g = all(d, 'row').map(function (row) {
          var out = [], i = -1;
          all(row, 'c').forEach(function (c) {
            var ref = (c.getAttribute('r') || '').replace(/\d/g, ''), ty = c.getAttribute('t'), val = all(c, 'v')[0];
            i = ref ? ref.split('').reduce(function (a, ch) { return a * 26 + ch.charCodeAt(0) - 64; }, 0) - 1 : i + 1;
            out[i] = ty === 'inlineStr' ? str(c) : !val ? '' : ty === 's' ? sh[+val.textContent] || '' : val.textContent;
          });
          return Array.from(out, function (x) { return x == null ? '' : x; });
        });
        g.name = x.name; if (more) more(g, d, x.s, r[3]); return g;
      });
    });
  });
}
