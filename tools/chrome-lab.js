/**
 * معمل الاختبار: سيرفر https محلي بيقلّد GitHub Pages (gzip و ETag و max-age=600)، و Chrome مخفي ببروفايل مؤقت بيتمسح.
 * Supabase وسيرفر الحضور بيترد عليهم من هنا ببيانات وهمية، وأي عنوان تاني مقفول. مفيش أي حاجة بتوصل للسيرفر الحقيقي.
 */
var cp = require('child_process'), crypto = require('crypto'), fs = require('fs'), https = require('https'), os = require('os'), path = require('path'), zlib = require('zlib');
var stamp = require('./set-version.js').stamp;
var root = path.join(__dirname, '..'), EXE = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/** ملفات نسخة: من الفولدر ده، أو من commit. edit(اسم، نص) بيعدّل (لتقليد نسخة جديدة). */
function files(rev, edit) {
  var o = {}, names = rev ? cp.execFileSync('git', ['ls-tree', '--name-only', rev], { cwd: root, encoding: 'utf8' }).trim().split('\n') : fs.readdirSync(root);
  var raw = {};
  names.forEach(function (n) {
    if (!MIME[path.extname(n)]) return;
    var b = rev ? cp.execFileSync('git', ['show', rev + ':' + n], { cwd: root, maxBuffer: 1e8 }) : fs.readFileSync(path.join(root, n));
    if (/\.(html|js)$/.test(n)) { b = b.toString('utf8').replace(/\r\n/g, '\n'); b = Buffer.from(edit ? edit(n, b) : b); }
    raw[n] = b;
  });
  // البصمات بعد التعديل، زي ما set-version.js بيعمل
  if (/^var HASH = /m.test(raw['sw.js'])) raw['sw.js'] = Buffer.from(stamp(raw['sw.js'].toString('utf8'), function (f) { return raw[f]; }));
  Object.keys(raw).forEach(function (n) {
    var b = raw[n];
    var gz = /\.(html|js|svg|webmanifest)$/.test(n);
    o[n] = { type: MIME[path.extname(n)], gz: gz, body: gz ? zlib.gzipSync(b) : b, tag: '"' + crypto.createHash('md5').update(b).digest('hex') + '"' };
  });
  return o;
}
function cert(dir) {
  var ssl = ['openssl', 'C:/Program Files/Git/usr/bin/openssl.exe', 'C:/Program Files/Git/mingw64/bin/openssl.exe'], ok = false;
  ssl.some(function (x) { try { cp.execFileSync(x, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem'), '-days', '2', '-subj', '/CN=localhost'], { stdio: 'ignore', env: Object.assign({}, process.env, { MSYS_NO_PATHCONV: '1' }) }); return (ok = true); } catch (e) { return false; } });
  if (!ok) throw new Error('openssl مش موجود');
  return { key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) };
}

var PROFILE = { id: '00000000-0000-0000-0000-000000000001', email: 'test@example.invalid', full_name: 'موظف تجربة', status: 'active', is_super_admin: false, departments: [{ id: 'restoration', role: 'employee' }], projects: [], attendance_required: true, unread: 0 };
/** رد me زي شكل السيرفر، من نفس attend-core.js عن طريق AttMock في الاختبار. هنا صورة ثابتة. */
var ME = { email: PROFILE.email, name: PROFILE.full_name, role: 'employee', employee: true, exempt: false, devState: 'ok', now: { date: '2026-12-28', time: '09:00', mins: 540 }, settings: { start: '08:00', end: '17:00', grace: 15, weekend: '5', maxAcc: 100 },
  sites: [{ id: 's1', name: 'موقع التجربة', lat: 30, lng: 31, radius: 200, active: true }], today: [], leaves: [], lateOpen: true, balance: { remaining: 12 },
  month: { present: 1, absent: 1, lateDays: 1, mins: 480, graceUsed: 1, viol: 1, forgot: 1, forgotCut: 0, days: [{ date: '2026-12-27', firstIn: '08:20', lastOut: '16:20', mins: 480, present: true, late: 5 }, { date: '2026-12-26', leave: 'annual' }, { date: '2026-12-24', absent: true }] } };

/** بيرجّع معمل شغال. o: {set, net, cpu, gps, api(url, body) → [رد، ms]} */
async function lab(o) {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-lab-')), L = { set: o.set, hits: [], posts: [], api: [], paused: [], errs: [], alerts: [], down: false, wire: [] };
  var pair = cert(dir), pin = crypto.createHash('sha256').update(new crypto.X509Certificate(pair.cert).publicKey.export({ type: 'spki', format: 'der' })).digest('base64');
  // الشهادة موثوقة عند Chrome ده بس. من غير كده كاش المتصفح مش بيشتغل، والقياس يطلع غلط
  var srv = https.createServer(pair, function (q, r) {
    var u = q.url.split('?'), n = decodeURIComponent(u[0]).replace(/^\/heritage\//, '') || 'index.html', f = L.set[n];
    L.hits.push(n + (u[1] ? '?' + u[1] : ''));
    if (L.down) return q.socket.destroy();
    if (L.hook && L.hook(n, q, r, f)) return; // عطل مقصود في ملف معيّن
    if (!f) { r.writeHead(404); return r.end(); }
    var h = { 'Content-Type': f.type, ETag: f.tag, 'Cache-Control': 'max-age=600' };
    if (q.headers['if-none-match'] === f.tag) { r.writeHead(304, h); return r.end(); }
    if (f.gz) h['Content-Encoding'] = 'gzip';
    h['Content-Length'] = f.body.length; r.writeHead(200, h); r.end(f.body);
  });
  await new Promise(function (r) { srv.listen(0, '127.0.0.1', r); });
  var base = L.url = 'https://127.0.0.1:' + srv.address().port + '/heritage/';
  var ch = cp.spawn(EXE, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + path.join(dir, 'p'), '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--ignore-certificate-errors-spki-list=' + pin, '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
  var gone = new Promise(function (r) { ch.on('exit', r); }), ws, id = 0, pend = {}, reqs = {}, page = '';
  L.close = async function () {
    try { ws.send('{"id":999999,"method":"Browser.close"}'); } catch (e) { }
    await Promise.race([gone, wait(4000)]); ch.kill(); srv.close(); srv.closeAllConnections(); await wait(300);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { console.log('البروفايل المؤقت ما اتمسحش: ' + dir); }
  };
  var pf = path.join(dir, 'p', 'DevToolsActivePort'); for (var i = 0; i < 100 && !fs.existsSync(pf); i++) await wait(100);
  await wait(200); var pt = fs.readFileSync(pf, 'utf8').split('\n');
  ws = new WebSocket('ws://127.0.0.1:' + pt[0] + pt[1].trim()); await new Promise(function (r) { ws.onopen = r; });
  var send = L.send = function (m, p, s) { return new Promise(function (r, no) { pend[++id] = r; if (m === 'Page.navigate') setTimeout(function () { no(new Error('Chrome ما ردّش: ' + m + ' ' + JSON.stringify(p || {}).slice(0, 150) + ' | ' + L.alerts.join() + ' | ' + L.hits.slice(-10).join())); }, 20000).unref(); ws.send(JSON.stringify({ id: id, method: m, params: p || {}, sessionId: s === undefined ? page || undefined : s || undefined })); }); };
  var CORS = [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: '*, authorization, apikey, content-type' }, { name: 'Content-Type', value: 'application/json' }];
  L.me = ME; L.profile = PROFILE;
  function api(u, body) {
    var c = o.api && o.api(u, body, L); if (c) return c;
    if (/script\.google/.test(u)) {
      var a = JSON.parse(body || '{}').action;
      return [{ ok: true, data: a === 'me' ? Object.assign({}, L.me, { now: Object.assign({}, L.me.now, { iso: new Date().toISOString() }) }) : a === 'punch' ? { time: '09:00', siteName: 'موقع التجربة', late: 0, now: { iso: new Date().toISOString() } } : a === 'admin' ? { employees: [], settings: L.me.settings, sites: L.me.sites, leaves: [], devices: [] } : { state: 'ok' } }, o.gas || 50];
    }
    var f = u.split('/').pop().split('?')[0];
    return [{ my_profile: L.profile, v36_load: { records: [], access: [], settings: {} }, v36_people: { users: [], workers: [] }, v36_bq_all: {}, my_perms: null, posts_list: { can_post: false, audience: null, posts: [] } }[f] || (f === 'my_perms' ? null : []), o.sb || 20];
  }
  ws.onmessage = async function (e) {
    var m = JSON.parse(e.data), p = m.params, s = m.sessionId;
    if (m.id) { if (pend[m.id]) pend[m.id](m.result || { error: m.error }); delete pend[m.id]; return; }
    if (m.method === 'Target.attachedToTarget') {
      var t = p.targetInfo.type, S = p.sessionId;
      if (t === 'page' && !page) page = S;
      send('Network.enable', {}, S); if (o.net) send('Network.emulateNetworkConditions', o.net, S);
      send('Runtime.runIfWaitingForDebugger', {}, S);
    } else if (m.method === 'Fetch.requestPaused') {
      var q = p.request, body = q.postData || ''; L.paused.push(q.method + ' ' + q.url.split('/').pop().slice(0, 16));
      if (q.method === 'OPTIONS') return send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 204, responseHeaders: CORS }, s);
      if (/script\.google/.test(q.url)) L.posts.push(body);
      var a = await api(q.url, body); await wait(a[1]);
      send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: a[2] || 200, responseHeaders: CORS, body: Buffer.from(JSON.stringify(a[0])).toString('base64') }, s).then(function (x) { L.api.push(q.url.split('/').pop().slice(0, 20) + (x && x.error ? ' ✘ ' + x.error.message : '')); });
    } else if (m.method === 'Network.requestWillBeSent') reqs[s + p.requestId] = { u: p.request.url, sw: s !== page, b: 0 };
    else if (m.method === 'Network.responseReceived' && reqs[s + p.requestId]) reqs[s + p.requestId].via = p.response.fromServiceWorker;
    else if (m.method === 'Network.loadingFinished' && reqs[s + p.requestId]) { var w = reqs[s + p.requestId]; w.b = p.encodedDataLength; if (!w.via && w.u.indexOf(base) === 0) L.wire.push(w); }
    else if (m.method === 'Network.dataReceived' && reqs[s + p.requestId]) reqs[s + p.requestId].part = (reqs[s + p.requestId].part || 0) + p.encodedDataLength;
    else if (m.method === 'Network.loadingFailed' && reqs[s + p.requestId]) { var x = reqs[s + p.requestId]; if (!x.via && x.part && x.u.indexOf(base) === 0) { x.b = x.part; x.cut = true; L.wire.push(x); } } // اتقطع في النص: اللي نزل منه محسوب
    else if (m.method === 'Runtime.exceptionThrown') L.errs.push(p.exceptionDetails.exception && p.exceptionDetails.exception.description || p.exceptionDetails.text);
    else if (m.method === 'Page.javascriptDialogOpening') { L.alerts.push(p.message); send('Page.handleJavaScriptDialog', { accept: true }, s); }
  };
// قياس الشبكة محتاج يمسك الـ service worker كمان. غير كده الصفحة بس، علشان الـ worker يشتغل زي الحقيقي (من غير debugger)
  if (o.wire) { await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, ''); await send('Target.createTarget', { url: 'about:blank' }, ''); }
  else await send('Target.attachToTarget', { targetId: (await send('Target.createTarget', { url: 'about:blank' }, '')).targetId, flatten: true }, '');
  while (!page) await wait(50);
  await send('Page.enable'); await send('Runtime.enable'); await send('Fetch.enable', { patterns: [{ urlPattern: '*supabase.co*' }, { urlPattern: '*script.google.com*' }] });
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  if (o.cpu) await send('Emulation.setCPUThrottlingRate', { rate: o.cpu });
  await send('Browser.grantPermissions', { origin: base.replace(/\/heritage\/$/, ''), permissions: ['geolocation', 'videoCapture'] }, '');
  // مكان ثابت بقراية جديدة كل مرة (المحاكاة بتاعة Chrome المخفي ما بتبعتش قراية)
  await send('Page.addScriptToEvaluateOnNewDocument', { source: '(function(g){if(!g)return;var n=0;g.watchPosition=function(s){setTimeout(function(){s({timestamp:Date.now(),coords:{latitude:30.0001,longitude:31.0001,accuracy:12.4}})},' + (o.gps || 100) + ');return ++n};g.clearWatch=function(){}})(navigator.geolocation)' });
  L.ev = async function (x) { var r = await Promise.race([wait(15000).then(function () { throw new Error('ما ردّش: ' + x.slice(0, 120)); }), send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, userGesture: true })]); if (r.exceptionDetails) throw new Error(x.slice(0, 120) + ' → ' + (r.exceptionDetails.exception || {}).description); return r.result && r.result.value; };
  L.until = async function (x, ms) { var end = Date.now() + (ms || 10000); while (Date.now() < end) { try { if (await Promise.race([L.ev('Promise.resolve(' + x + ').then(Boolean)'), wait(2500)])) return; /* الصفحة لو اتبدّلت في النص الرد بيضيع */ } catch (e) { } await wait(40); } throw new Error('ما حصلش: ' + x + ' | ' + JSON.stringify(await L.ev('(async function(){var r=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration(),s=function(w){return w&&w.state};return [location.href,typeof V==="string"?V:"","sw",r&&[s(r.installing),s(r.waiting),s(r.active)].join("/"),await caches.keys(),window.S&&S.view,(document.body||{}).innerText].join(" | ").slice(0,400)})()').catch(String)) + ' ' + L.alerts.join() + L.errs.join() + ' طلبات: ' + L.hits.slice(-12).join() + ' ردود: ' + L.api.slice(-10).join() + ' اتمسكت: ' + L.paused.slice(-14).join() + ' مستنية: ' + Object.keys(reqs).map(function (k) { return reqs[k]; }).filter(function (x) { return !x.b && !/127\.0\.0\.1|fonts/.test(x.u); }).map(function (x) { return x.u.split('/').pop().slice(0, 20); }).slice(-8).join()); };
  L.pre = function (src) { return send('Page.addScriptToEvaluateOnNewDocument', { source: src }); };
  L.go = function (u) { return send('Page.navigate', { url: base + (u || '') }); };
  L.shot = async function (f) { fs.writeFileSync(f, Buffer.from((await send('Page.captureScreenshot')).data, 'base64')); };
  return L;
}
// داخل بحساب وهمي، ورقم جهاز ثابت
var SIGNED = 'if(location.pathname.indexOf("/heritage/")===0){if(!localStorage.hc_sb&&!window.NOSIGN)localStorage.hc_sb=' + JSON.stringify(JSON.stringify({ access: 'fake', refresh: 'fake', exp: 4e12, email: PROFILE.email })) + ';if(!localStorage.hc_tech&&!window.NOSIGN)localStorage.hc_tech=' + JSON.stringify(JSON.stringify({ e: PROFILE.email, o: 1 })) + ';localStorage.hc_dev="d' + 'a'.repeat(24) + '"}';
module.exports = { lab: lab, files: files, wait: wait, root: root, SIGNED: SIGNED, ME: ME, PROFILE: PROFILE };
