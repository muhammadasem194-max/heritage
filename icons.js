/**
 * أيقونات التطبيق: خطوط 24×24 بنفس السُمك، بدل الإيموجي.
 * ic('camera') بترجّع الأيقونة. وأي إيموجي في أول أو آخر نص على الشاشة بيتبدّل لوحده بالأيقونة بتاعته
 * (رسايل toast و alert بتفضل نص عادي، وكلام المستخدمين .nt ما بيتلمسش).
 */
var ICONS = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  megaphone: '<path d="M4 10v4h4l9 5V5L8 10zM8 14l1 6h3l-1-4.500M20 9.500v5"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 5h2m4 0h2"/>',
  engineering: '<path d="m3 21 9-18 9 18H3Zm6-6h6m-3-5v5"/>',
  projects: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m8 12 2 2 4-4m-6 8h8"/>',
  hr: '<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2m0-15a3 3 0 0 1 0 6m3 3a5 5 0 0 1 3 5v1"/>',
  finance: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18m-5 4h5v4h-5a2 2 0 0 1 0-4Z"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l3 12h11l2-8H6"/>',
  shield: '<path d="m12 2 8 4v6c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="m8 12 3 3 5-5"/>',
  right: '<path d="m9 18 6-6-6-6"/>', left: '<path d="m15 18-6-6 6-6"/>', down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m6 15 6-6 6 6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m5 12 4 4 10-10"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3m11-8h6v16h-6"/>',
  file: '<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h8m-8 4h8"/>',
  moon: '<path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/>',
  // ---------- المرسومة زيادة بنفس الطريقة ----------
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 18 5-5 3 3 4-5 4 5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3m-4 4v2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
  chat: '<path d="M4 4h16v12H10l-5 4v-4H4zM8 9h8m-8 3h5"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 17v3h16v-3"/>', download: '<path d="M12 4v12m-5-5 5 5 5-5M4 17v3h16v-3"/>',
  pin: '<path d="M12 22c-4-5-7-8-7-12a7 7 0 0 1 14 0c0 4-3 7-7 12Z"/><circle cx="12" cy="10" r="2.5"/>',
  folder: '<path d="M3 6a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  chart: '<path d="M4 4v16h16M8 16v-4m4 4V8m4 8v-6"/>',
  site: '<path d="M7 21V3m-3 4h16M7 3l9 4M7 3 4 7m12 0v5m-2 0h4v3h-4zM4 21h7M7 11h3m-3 4h3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.2 2.2m8.4 8.4 2.2 2.2m0-12.8-2.2 2.2m-8.4 8.4-2.2 2.2"/>',
  print: '<path d="M7 9V3h10v6M7 18H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-3M7 14h10v7H7z"/>',
  external: '<path d="M14 4h6v6m0-6-9 9M18 14v6H4V6h6"/>',
  vest: '<path d="M8 3 4 6v15h16V6l-4-3-4 6zM12 9v12M4 15h16"/>',
  helmet: '<path d="M3 18h18v-2H3zM5 16v-2a7 7 0 0 1 14 0v2M10 8V5h4v3"/>',
  map: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14m6-12v14"/>',
  ruler: '<path d="m3 16 13-13 5 5L8 21zM7 12l2 2m1-5 2 2m1-5 2 2"/>',
  heritage: '<path d="M3 9 12 3l9 6zM5 9v9m4-9v9m6-9v9m4-9v9M3 21h18M4 18h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  warn: '<path d="M12 3 2 20h20zM12 10v4m0 3v.01"/>',
  signal: '<path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0m-11 4a6 6 0 0 1 8 0m-4 3v.01"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2 6m2-11v5h-5"/>',
  door: '<path d="M6 21V3h12v18M3 21h18M14 12v.01"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
  pause: '<path d="M9 5v14m6-14v14"/>', play: '<path d="M7 4v16l12-8z"/>',
  wait: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9m10-18c0 5-10 5-10 9s10 4 10 9"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>'
};
function ic(name, cls) {
  return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}
(function () {
  var MAP = {
    '✕': 'x', '🕘': 'clock', '⏰': 'clock', '🏛': 'heritage', '✔': 'check', '✅': 'check', '⏳': 'wait', '📧': 'mail', '⛔': 'ban', '🔄': 'refresh', '🔁': 'refresh', '↻': 'refresh',
    '⏸': 'pause', '▶': 'play', '⚙': 'gear', '📍': 'pin', '🗂': 'folder', '📊': 'chart', '🏗': 'site', '👋': 'logout', '📸': 'camera', '📷': 'camera', '⬇': 'download', '⬆': 'upload',
    '🖨': 'print', '↗': 'external', '🔍': 'search', '💬': 'chat', '👷': 'helmet', '🦺': 'vest', '📐': 'ruler', '📏': 'ruler', '✏': 'edit', '✎': 'edit', '🗺': 'map', '➕': 'plus', '➖': 'minus', '📄': 'file',
    '🔔': 'bell', '📢': 'megaphone', '👥': 'hr', '📋': 'projects', '⚠': 'warn', '📡': 'signal', '🗑': 'trash', '🏢': 'engineering', '💰': 'finance', '🛒': 'cart', '🔒': 'lock', '🏠': 'home', '🌴': 'calendar', '🔑': 'shield',
    '📥': 'download', '🖼': 'image', '🚪': 'door', '👤': 'user', '☰': 'menu', '▴': 'up', '▾': 'down', '←': 'left', '→': 'right'
  };
  var ALT = Object.keys(MAP).join('|'), ANY = new RegExp('(' + ALT + ')'), L = new RegExp('^\\s*(' + ALT + ')\\uFE0F?\\s*'), R = new RegExp('\\s*(' + ALT + ')\\uFE0F?\\s*$');
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, OPTION: 1, TITLE: 1 };
  function skip(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) if (SKIP[e.tagName] || e.id === 'toast' || e.classList.contains('nt') && e.id !== 'ptr' || e.namespaceURI !== 'http://www.w3.org/1999/xhtml') return true;
    return false;
  }
  function make(name) { var t = document.createElement('template'); t.innerHTML = ic(name); return t.content.firstChild; }
  function text(n) {
    var v = n.nodeValue, p = n.parentNode, m;
    if (!p || !ANY.test(v) || skip(p)) return;
    while ((m = L.exec(v))) { p.insertBefore(make(MAP[m[1]]), n); v = v.slice(m[0].length); }
    var after = n.nextSibling;
    while ((m = R.exec(v))) { after = p.insertBefore(make(MAP[m[1]]), after); v = v.slice(0, v.length - m[0].length); }
    if (v !== n.nodeValue) n.nodeValue = v;
  }
  function walk(root) {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1 || !ANY.test(root.textContent)) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, l = [];
    while ((n = w.nextNode())) l.push(n);
    l.forEach(text);
  }
  // بعد i18n.js: الترجمة بتشتغل الأول (وبتقلب الأسهم في الإنجليزي)
  var ready = function () {
    walk(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { if (m.type === 'characterData') text(m.target); else for (var i = 0; i < m.addedNodes.length; i++) walk(m.addedNodes[i]); });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready(); // المسار الخفيف بيحمّل الملف بعد ما الصفحة تفتح
})();
