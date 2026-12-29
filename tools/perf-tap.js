/**
 * node tools/perf-tap.js <commit أو new> <cpu> [مرات]
 * الوقت من الدوس على «الحضور والانصراف» لحد ما زرار البصمة يبان ويبقى شغال. موبايل 390×844. مفيش بصمة بتتبعت.
 * الردود وهمية بزمن ثابت قريب من الحقيقي: Supabase 0.35 ث (التجديد 0.7)، me ‏4.3 ث، devStatus ‏4.6 ث.
 */
var X = require('./chrome-lab.js'), wait = X.wait, rev = process.argv[2] === 'new' ? '' : process.argv[2], cpu = +process.argv[3] || 1, times = +process.argv[4] || 3;
var CHOICE = '!!document.querySelector(".pick2 button")', WATCH = 'window.PF={};openAttend();PF.tap=performance.now();(function f(){var b=document.querySelector("#attBody .att-btn"),i=b&&(b.tagName==="LABEL"?b.querySelector("input"):b);if(!PF.btn&&b&&b.offsetHeight&&!b.classList.contains("disabled")&&!(i&&i.disabled)&&document.getElementById("overlay").style.display!=="flex")PF.btn=performance.now();if(window.A&&A.me&&!A.stale&&!PF.fresh&&PF.btn)PF.fresh=performance.now();if(!PF.fresh)setTimeout(f,10)})();0';
function med(a) { a.sort(function (x, y) { return x - y; }); return a[a.length >> 1]; }
(async function () {
  var L = await X.lab({ set: X.files(rev), cpu: cpu, sb: 350, gas: 4300, api: function (u, b) {
    if (/auth\/v1\/token/.test(u)) return [{ access_token: 'n', refresh_token: 'n', expires_in: 3600, user: { email: X.PROFILE.email } }, 700];
    if (/script\.google/.test(u) && JSON.parse(b || '{}').action === 'devStatus') return [{ ok: true, data: { state: 'ok' } }, 4600];
  } });
  try {
    await L.pre(X.SIGNED); await L.go(); await L.until(CHOICE); await wait(2500); // الملفات اتخزّنت
    var kinds = { 'first use, no saved reply': 'localStorage.removeItem("hc_me")', 'repeat, same day': '0', 'repeat, sign-in about to expire': '(function(){var s=JSON.parse(localStorage.hc_sb);s.exp=Date.now()+20000;localStorage.hc_sb=JSON.stringify(s)})()' };
    for (var k in kinds) {
      var b = [], f = [], acts;
      for (var i = 0; i < times; i++) {
        await L.ev(kinds[k]); await L.go(); await L.until(CHOICE); await wait(1500); L.posts.length = 0; await L.ev(WATCH); await L.until('PF.fresh', 20000);
        var p = await L.ev('PF'); b.push(p.btn - p.tap); f.push(p.fresh - p.tap); acts = L.posts.map(function (x) { return JSON.parse(x).action; }).join('+');
      }
      console.log([rev || 'new', 'cpu ' + cpu + 'x', k, 'button ' + (med(b) / 1000).toFixed(2) + ' s (' + (b[0] / 1000).toFixed(2) + '-' + (b[b.length - 1] / 1000).toFixed(2) + ')', 'server data ' + (med(f) / 1000).toFixed(2) + ' s', 'server calls ' + acts, 'n=' + times].join(' | '));
    }
    if (L.errs.length || L.alerts.length) throw new Error(L.errs.concat(L.alerts).join());
  } finally { await L.close(); }
})().catch(function (e) { console.error(e); process.exitCode = 1; });
