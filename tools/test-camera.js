/**
 * node tools/test-camera.js [مسار Chrome] [فولدر لصور الشاشة]
 * كاميرا السيلفي من جوه التطبيق: Chrome حقيقي بكاميرا وهمية، على ?mock=1 وبروفايل مؤقت بيتمسح في الآخر.
 * مفيش اتصال بالسيرفر الحقيقي ولا بأي حساب.
 */
var cp = require('child_process'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), assert = require('assert');
var root = path.join(__dirname, '..'), exe = process.argv[2] || 'C:/Program Files/Google/Chrome/Application/chrome.exe', shots = process.argv[3], n = 0;
var MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(name) { n++; console.log('✔ ' + name); }

var SEED = { sites: [{ id: 's1', name: 'موقع التجربة', lat: 30, lng: 31, radius: 200, active: true }], settings: {}, log: [], photos: {}, leaves: [],
  employees: [{ email: 'owner@example.com', name: 'موظف تجربة', role: 'employee', sites: 'all', active: true, since: '2026-01-01', annual: '' }] };
// بيتشغّل قبل ملفات التطبيق: بيعدّ طلبات الكاميرا، وبيسجّل الرسايل بدل ما توقف الصفحة
var PRE = 'window.T={streams:[],alerts:[],mode:""};window.alert=function(m){T.alerts.push(m)};' +
  'if(!localStorage.hc_att_mock)localStorage.hc_att_mock=' + JSON.stringify(JSON.stringify(SEED)) + ';' +
  '(function(){var md=navigator.mediaDevices,g=md.getUserMedia.bind(md);md.getUserMedia=function(c){T.asked=c;' +
  'if(T.mode==="deny")return Promise.reject(new DOMException("x","NotAllowedError"));' +
  'return g(c).then(function(s){T.streams.push(s);return T.mode==="slow"?new Promise(function(r){setTimeout(function(){r(s)},500)}):s})}})();' +
  'T.live=function(){return T.streams.reduce(function(a,s){return a+s.getTracks().filter(function(t){return t.readyState==="live"}).length},0)};' +
  'T.hide=function(h){Object.defineProperty(document,"hidden",{configurable:true,get:function(){return h}});document.dispatchEvent(new Event("visibilitychange"))};' +
  'T.log=function(){return JSON.parse(localStorage.hc_att_mock).log};T.photos=function(){return JSON.parse(localStorage.hc_att_mock).photos};';

async function main() {
  var srv = http.createServer(function (q, r) {
    var f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (f.indexOf(root) !== 0 || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(function (r) { srv.listen(0, '127.0.0.1', r); });
  var url = 'http://127.0.0.1:' + srv.address().port + '/', prof = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-cam-'));
  var ch = cp.spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--no-first-run', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
  var gone = new Promise(function (r) { ch.on('exit', r); }), ws;
  try {
    var pf = path.join(prof, 'DevToolsActivePort'), i = 0;
    while (!fs.existsSync(pf) && i++ < 100) await wait(100);
    await wait(200);
    var port = fs.readFileSync(pf, 'utf8').split('\n')[0], tab = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).filter(function (t) { return t.type === 'page'; })[0];
    ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(function (r) { ws.onopen = r; });
    var id = 0, pend = {}, errs = [], choosers = 0;
    ws.onmessage = function (m) {
      m = JSON.parse(m.data);
      if (pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
      if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text);
      if (m.method === 'Page.fileChooserOpened') choosers++;
    };
    var send = function (method, params) { return new Promise(function (r) { var k = ++id; pend[k] = r; ws.send(JSON.stringify({ id: k, method: method, params: params || {} })); }); };
    var ev = async function (x) { var r = (await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, userGesture: true })).result; if (r.exceptionDetails) throw new Error(x + ' → ' + r.exceptionDetails.exception.description); return r.result.value; };
    var until = async function (x) { for (var k = 0; k < 80; k++) { if (await ev('!!(' + x + ')')) return; await wait(100); } throw new Error('ما حصلش: ' + x + ' | ' + JSON.stringify(await ev('({url:location.href,rs:document.readyState,cam:window.CAM&&CAM.st,alerts:window.T&&T.alerts,txt:document.body.innerText.slice(0,400)})')) + errs.join()); };
    var btn = function (t) { return ev('(function(){var b=[].filter.call(document.querySelectorAll(window.CAM?"#photoBox button":"#app button"),function(b){return b.textContent.trim().indexOf(' + JSON.stringify(t) + ')>=0&&!b.disabled})[0];if(!b)throw new Error("مفيش زرار");b.click()})()'); };
    var shot = async function (name) { if (shots) fs.writeFileSync(path.join(shots, name + '.png'), Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64')); };
    var open = 'صوّر من جوه التطبيق', live = 'CAM&&CAM.st==="live"', closed = '!CAM&&$("photoBox").classList.contains("hide")&&document.body.style.overflow===""&&T.live()===0';
    await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable'); await send('Network.setBlockedURLs', { urls: ['https://*'] }); // ولا طلب بيطلع بره الجهاز
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await send('Page.setInterceptFileChooserDialog', { enabled: true });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: PRE });
    await send('Page.navigate', { url: url + '?app=1&mock=1&at=09:00&date=2026-12-28' });
    await until('document.readyState==="complete"&&window.S&&window.go'); await wait(500);
    await ev('go("att")'); await until('document.querySelector("#app input[type=file]")');

    assert.strictEqual(await ev('T.streams.length'), 0); assert.strictEqual(await ev('document.querySelector("#app input[type=file]").getAttribute("capture")'), 'user'); await shot('1-screen');
    ok('الشاشة بتفتح من غير ما تطلب الكاميرا، والزرار الأساسي زي ما هو');
    await btn(open); await until(live); await wait(300); await shot('2-live');
    assert.strictEqual(await ev('T.live()'), 1); assert.strictEqual(await ev('T.asked.video.facingMode'), 'user'); assert.strictEqual(await ev('T.asked.audio'), false);
    ok('الكاميرا الأمامية بتفتح ومن غير صوت');
    await btn('إلغاء'); await until(closed); assert.strictEqual(await ev('T.log().length'), 0); ok('إلغاء: الكاميرا اتقفلت وما اتسجّلش حاجة');
    await ev('T.mode="slow"'); await btn(open); await btn('إلغاء'); await wait(1200); await until(closed); await ev('T.mode=""'); ok('إلغاء قبل ما الكاميرا ترد: اتقفلت أول ما ردّت');
    await btn(open); await until(live); await ev('T.hide(true)'); assert.strictEqual(await ev('T.live()'), 0); await ev('T.hide(false)'); await until(live); assert.strictEqual(await ev('T.live()'), 1);
    ok('خرج من التطبيق ورجع: الكاميرا اتقفلت وفتحت تاني');
    await btn('صوّر'); await until('CAM.blob'); assert.strictEqual(await ev('T.live()'), 0); await shot('3-review');
    await ev('T.hide(true);T.hide(false)'); assert.ok(await ev('CAM.blob&&T.live()===0')); ok('الصورة اتاخدت: الكاميرا اتقفلت، والصورة فضلت بعد الخروج والرجوع');
    await btn('صوّر تاني'); await until(live); await btn('صوّر'); await until('CAM.blob'); ok('صوّر تاني');
    assert.strictEqual(await ev('T.log().length'), 0); await btn('استخدم الصورة'); await until('T.log().length===1'); await until(closed);
    var rec = await ev('T.log()[0]'), dim = await ev('new Promise(function(r){var i=new Image();i.onload=function(){r([i.width,i.height])};i.src="data:image/jpeg;base64,"+T.photos()[T.log()[0].selfieId]})');
    assert.strictEqual(rec.type, 'in'); assert.strictEqual(Math.max.apply(null, dim), 640); ok('حضور اتسجّل بصورة JPEG ' + dim.join('×'));
    await until('$("attBody").innerText.indexOf("تسجيل انصراف")>=0&&$("overlay").style.display==="none"');
    // نفس الكادر من الزرار الأساسي: نفس الصيغة والمقاس
    var same = await ev('(function(){var c=document.createElement("canvas");c.width=1280;c.height=960;c.getContext("2d").fillRect(0,0,9,9);return new Promise(function(r){c.toBlob(function(b){var f=new File([b],"a.jpg",{type:"image/jpeg"});b.name="selfie.jpg";Promise.all([compressImage(f,640,0.7),compressImage(b,640,0.7)]).then(function(x){r(x[0].data===x[1].data&&x[0].mimeType===x[1].mimeType)})},"image/jpeg")})})()');
    assert.ok(same); ok('نفس الصورة كملف من الكاميرا أو من جوه التطبيق: نفس الناتج بالظبط');
    // السيرفر رفض أو مفيش نت: ما يقولش اتسجّل
    await ev('T.call=ATT.call;ATT.call=function(a){return a==="punch"?Promise.reject(new Error("مفيش اتصال بالنت")):T.call.apply(ATT,arguments)};T.alerts=[];$("toast").textContent=""');
    await btn(open); await until(live); await btn('صوّر'); await until('CAM.blob'); await btn('استخدم الصورة'); await until('T.alerts.length');
    assert.ok(/^ما اتسجّلش/.test(await ev('T.alerts[0]'))); assert.strictEqual(await ev('T.log().length'), 1); assert.strictEqual(await ev('$("toast").textContent'), ''); await ev('ATT.call=T.call'); ok('التسجيل فشل: بيقول «ما اتسجّلش» ومفيش رسالة نجاح');
    // الإذن مرفوض
    await ev('T.mode="deny"'); await btn(open); await until('CAM.st==="err"'); await shot('4-denied'); assert.ok(await ev('$("photoBox").innerText.indexOf("مش مسموح")>=0'));
    await btn('افتح كاميرا الموبايل'); await wait(400); assert.strictEqual(choosers, 1); await until(closed); ok('الإذن مرفوض: رسالة، والزرار بيفتح كاميرا الموبايل العادية');
    await ev('T.mode="";T.gum=navigator.mediaDevices.getUserMedia;navigator.mediaDevices.getUserMedia=undefined'); await btn(open); await until('CAM.st==="err"&&$("photoBox").innerText.indexOf("مش بيدعم")>=0'); await btn('إلغاء'); await until(closed); await ev('navigator.mediaDevices.getUserMedia=T.gum'); ok('متصفح من غير getUserMedia: رسالة ومفيش عطل');
    // راح شاشة تانية (إشعار) والكاميرا مفتوحة
    await btn(open); await until(live); await ev('go("home")'); await until(closed); await ev('go("att")'); await until('document.querySelector("#app input[type=file]")'); await btn(open); await until(live); await ev('vgo("search")'); await until(closed); ok('راح شاشة تانية (قديمة أو V36): الكاميرا اتقفلت');
    await ev('go("att")'); await until('document.querySelector("#app input[type=file]")'); await btn(open); await until(live); await btn('صوّر'); await until('CAM.blob'); await btn('استخدم الصورة'); await until('T.log().length===2'); assert.strictEqual(await ev('T.log()[1].type'), 'out'); ok('انصراف اتسجّل');
    // يوم إمبارح مفتوح: الزرارين موجودين، والتاني بيسجّل حضور
    await until('$("overlay").style.display==="none"'); await ev('A.me.lateOpen=true;A.me.today=[{type:"in",time:"08:00",siteName:"x"}];attMe()'); assert.strictEqual(await ev('document.querySelectorAll("#app button[onclick^=camOpen]").length'), 2);
    await ev('document.querySelectorAll("#app button[onclick^=camOpen]")[1].click()'); await until(live); assert.strictEqual(await ev('CAM.type+[].indexOf.call(document.querySelectorAll("#app label"),CAM.pick)'), 'in1'); await ev('camClose()'); ok('حضور يوم جديد: الزرار التاني بيسجّل حضور');
    assert.deepStrictEqual(errs, []); ok('مفيش أخطاء جافاسكربت');
    console.log('OK ' + n + ' checks');
  } finally {
    if (ws) try { ws.send('{"id":99999,"method":"Browser.close"}'); } catch (e) { }
    await Promise.race([gone, wait(4000)]); ch.kill(); srv.close(); srv.closeAllConnections();
    await wait(500); try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { console.log('البروفايل المؤقت ما اتمسحش: ' + prof); }
  }
}
main().catch(function (e) { console.error(e); process.exitCode = 1; });
