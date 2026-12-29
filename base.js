/**
 * أدوات مشتركة بين التطبيق الكامل (index.html) والمسار الخفيف للحضور (light.html): نسخة واحدة بس من كل دالة.
 * fail بتنادي showSignIn، وكل صفحة عندها بتاعتها.
 */
var MOCK = /[?&]mock=1/.test(location.search);
var DEPT_AR = { projects: 'قطاع المشروعات', engineering: 'الإدارة الهندسية', eng_heritage: 'قسم التراث', eng_arch: 'القسم المعماري', eng_tender: 'الدراسات والعطاءات', restoration: 'إدارة الترميم والصيانة', siteeng: 'إدارة التنفيذ والإشراف', techoffice: 'المكتب الفني', hr: 'إدارة الموارد البشرية', finance: 'الإدارة المالية', procurement: 'إدارة المشتريات', stores: 'إدارة المخازن', qhse: 'إدارة الجودة والسلامة', legal: 'الشؤون القانونية والعقود', adminaff: 'الشؤون الإدارية', it: 'تكنولوجيا المعلومات' };

function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
/** قيمة جوه نص جافاسكربت في onclick/onchange. esc لوحدها مش كفاية هناك: المتصفح بيرجّع &#39; لعلامة ' قبل ما يشغّل الكود. */
function jsArg(s) { return String(s == null ? '' : s).replace(/[^\w\-.@ \u0600-\u06FF]/g, function (c) { return '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4); }); }
function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
function busy(text) { $('overlayText').textContent = text || 'جاري التحميل…'; $('overlay').style.display = 'flex'; }
function done() { $('overlay').style.display = 'none'; }
function toast(msg, ms) { var t = $('toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast._t); toast._t = setTimeout(function () { t.style.display = 'none'; }, ms || 3000); }
function fail(e) {
  done();
  var msg = e && e.message ? e.message : String(e);
  if (/^AUTH:/.test(msg) && (SB.signedIn() || PROF)) { SB.signOut(); PROF = null; return showSignIn(msg.slice(5).trim()); }
  if (/^AUTH:/.test(msg)) return showSignIn(msg.slice(5).trim());
  alert('حصلت مشكلة:\n' + msg);
}

function compressImage(file, maxSide, quality) {
  return new Promise(function (resolve, reject) {
    var img = new Image();
    img.onload = function () {
      var s = Math.min(1, maxSide / Math.max(img.width, img.height));
      var c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve({ name: file.name.replace(/\.[^.]+$/, '') + '.jpg', mimeType: 'image/jpeg', data: c.toDataURL('image/jpeg', quality).split(',')[1], preview: c.toDataURL('image/jpeg', 0.5) });
    };
    img.onerror = function () { reject(new Error('مش قادر أقرا الصورة ' + file.name)); };
    img.src = URL.createObjectURL(file);
  });
}
