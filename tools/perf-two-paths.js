/**
 * node tools/perf-two-paths.js <4g|3g> <today|light> [مرات]
 * الوقت لحد ما زرار تسجيل الحضور يبقى جاهز، والكيلوبايت وعدد الطلبات: أول زيارة، وزيارة تانية. معالج أبطأ 4 مرات.
 * الردود وهمية بزمن ثابت: Supabase 0.35 ث، وسيرفر الحضور 1.9 ث. today = النسخة a8f322d (v48). v36_load الحقيقي أبطأ من كده، فأرقام today أحسن من الواقع.
 */
var X = require('./chrome-lab.js'), wait = X.wait, net = process.argv[2], who = process.argv[3], times = +process.argv[4] || 1;
var NET = { '4g': { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }, '3g': { offline: false, latency: 400, downloadThroughput: 400e3 / 8, uploadThroughput: 400e3 / 8 } }[net];
var AUTO = '(function(){var tap=0;window.PF={};function f(){try{if(document.querySelector(".pick2 button")||document.querySelector("#app .feature")){if(!PF.home)PF.home=Date.now();if(!tap&&document.getElementById("overlay").style.display!=="flex"){tap=1;window.openAttend?openAttend():go("att")}}if(!PF.ready&&window.A&&A.me&&document.querySelector("#attBody input[type=file]")&&document.getElementById("overlay").style.display!=="flex")PF.ready=Date.now()}catch(e){}}setInterval(f,20)})();';
async function idle(L) { var n = -1, still = 0; while (still < 8) { await wait(500); if (L.hits.length + L.wire.length === n) still++; else still = 0; n = L.hits.length + L.wire.length; } }
function kb(l) { return Math.round(l.reduce(function (a, x) { return a + x.b; }, 0) / 1024); }
(async function () {
  for (var i = 0; i < times; i++) {
    var L = await X.lab({ set: X.files(who === 'today' ? 'a8f322d' : ''), wire: true, net: NET, cpu: 4, sb: 350, gas: 1900 });
    try {
      await L.pre(X.SIGNED + ';' + AUTO);
      for (var v = 0; v < 2; v++) {
        L.wire.length = L.hits.length = 0; var t0 = Date.now(); await L.go(); await L.until('window.PF&&PF.ready', 60000);
        var p = await L.ev('PF'), at = [kb(L.wire), L.hits.length]; await idle(L);
        console.log([net, who, v ? 'repeat' : 'first ', 'screen ' + ((p.home - t0) / 1000).toFixed(1) + ' s', 'button ' + ((p.ready - t0) / 1000).toFixed(1) + ' s', 'until button ' + at[0] + ' KB / ' + at[1] + ' req', 'total ' + kb(L.wire) + ' KB / ' + L.hits.length + ' req'].join(' | '));
      }
    } finally { await L.close(); }
  }
})().catch(function (e) { console.error(e); process.exitCode = 1; });
