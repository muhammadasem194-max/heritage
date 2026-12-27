/**
 * V36 — تبويب «الصلاحيات» جوه المشروع، وصلاحيات مدير المشروع، وشاشة «الصلاحيات الجاهزة».
 * القواعد نفسها في v36-core.js (VPR و vAcc و vMgAcc و vTabLv). العقد والمستخلصات في v36-ext.js.
 */
var VLV = ['مقفول', 'يشوف بس', 'يشوف ويسجّل'];
var VBUY = [['req', 'يعمل طلب احتياج (REQ)'], ['buy', 'يشوف المشتريات من غير أسعار'], ['rec', 'يسجّل استلام المواد']];
/** بيشوف المشروع بحكم وظيفته (مدير إدارة، أو الإدارة الهندسية)، فمدير المشروع ما يقفلش عليه. */
function vByJob(p) { return p.sup || p.deps.some(function (d) { return isEng(d.id) || d.role === 'admin' && (inSector(d.id) || d.id === 'hr'); }); }
function vTeamOf(pid) { var m = vMgr(pid); return vMembers(pid).filter(function (x) { return x.k === 'emp' && (!m || x.id !== m.id); }); }
function vLvSel(id, v, opts, js, off) { return '<select class="vprs" id="' + id + '"' + (off ? ' disabled' : '') + ' onchange="' + js + '">' + opts.map(function (n) { return '<option value="' + n + '"' + (+v === n ? ' selected' : '') + '>' + VLV[n] + '</option>'; }).join('') + '</select>'; }
function vPRow(name, sub, ctl) { return '<div class="vpr"><span class="grow"><b class="nt">' + name + '</b>' + (sub ? '<small class="muted nt">' + sub + '</small>' : '') + '</span>' + ctl + '</div>'; }
function vChk(on, js, t, off) { return '<label class="vchk"><input type="checkbox"' + (on ? ' checked' : '') + (off ? ' disabled' : '') + ' onchange="' + js + '"><span>' + t + '</span></label>'; }

// ================= تبويب «الصلاحيات» جوه المشروع =================
function vTabPerm(p) {
  var pid = p.id, ed = vPermMay(pid), eng = !ed && vEngToh(), m = vMgr(pid), l = vTeamOf(pid), q = function (s) { return '\'' + jsArgP(s) + '\''; };
  var sub = function (x) { return VPR[vPRole(pid, x.id)].n + (vByJob(x) ? ' · بيشوف المشروع بحكم وظيفته' : ''); };
  var h = '<p class="muted" style="margin:0 2px 12px">كل كارت تحته فريق المشروع. اختار لكل شخص التبويب ده يتقفل عليه، أو يشوفه بس، أو يشوفه ويسجّل فيه. ' + (vR.head() || VCOSTOFF ? '' : 'التكاليف والعقد والمستخلصات ما بتتفتحش من هنا. ') + 'أي تغيير بيتحفظ على طول وبيتسجل في «سجل الحركة».</p>';
  if (eng) h += '<div class="alert info" style="margin-bottom:12px">بصفتك رئيس الإدارة الهندسية، تقدر تحدد مين «مدير مكتب فني بالموقع» في المشروع ده. باقي الصلاحيات تشوفها بس.</div>';
  else if (!ed) h += '<div class="alert warn" style="margin-bottom:12px">رئيس القطاع قافل عليك تعديل صلاحيات الفريق في المشروع ده. تقدر تشوفها بس.</div>';
  if (vR.head()) h += vSec('صلاحيات مدير المشروع', m ? vPRow(esc(m.n), 'مدير المشروع', '') + VMGT.map(function (t) {
    return vPRow(VCOSTOFF && t[0] === 'cost' ? 'أسعار الشراء' : t[1], '', vLvSel('mg_' + t[0], vMgAcc(pid)[t[0]], [0, 1, 2], 'vMgSet(' + q(pid) + ',' + q(t[0]) + ',+this.value)'));
  }).join('') + '<p class="muted" style="margin:10px 0 0">لما تقفل تبويب على مدير المشروع، الاعتمادات اللي محتاجاه بتيجي لرئيس القطاع. ' + (VCOSTOFF ? '«أسعار الشراء = مقفول» بتخفي عنه أسعار أوامر الشراء والفواتير.' : '«التكاليف = مقفول» بتقفل التكاليف والميزانية والمصروفات وأسعار الشراء.') + ' ولو «الفريق والعمالة» مش «يشوف ويسجّل»، مش هيقدر يغيّر صلاحيات فريقه.' + (VCOSTOFF ? '' : ' العقد والمستخلصات مقفولة عليه دايمًا.') + '</p>' : vEmpty('المشروع ده لسه من غير مدير.'));
  if (!l.length) return h + vSec('فريق المشروع', vEmpty('مفيش حد متعيّن على المشروع غير المدير.'), canProj() ? vBtn('التعيين', 'go(\'assign\')', 'edit', 'secondary') : '');
  h += vSec('أدوار الفريق', '<p class="muted" style="margin-top:0">كل دور ليه صلاحيات جاهزة. تغيير الدور بيرجّع صلاحيات الشخص للجاهزة بتاعة الدور الجديد.</p>' + l.map(function (x) {
    var cur = vPRole(pid, x.id), ks = ed ? Object.keys(VPR) : eng ? vTohOpts(pid, x.id) : Object.keys(VPR);
    return vPRow(esc(x.n), esc(x.job), '<select class="vprs"' + (ed || eng && ks.length > 1 ? '' : ' disabled') + ' onchange="vRoleSet(' + q(pid) + ',' + q(x.id) + ',this.value,this)">' + ks.map(function (k) { return '<option value="' + k + '"' + (k === vPRole(pid, x.id) ? ' selected' : '') + '>' + VPR[k].n + '</option>'; }).join('') + '</select>');
  }).join(''));
  h += '<div class="vprg">' + VTAB.map(function (t) {
    return vSec(t[1], l.map(function (x) {
      var r = vPRole(pid, x.id);
      if (t[0] === 'boq' && !VPR[r].a.boq) return vPRow(esc(x.n), sub(x), '<span class="muted vprl">' + ic('lock') + ' للمكتب الفني بس</span>');
      return vPRow(esc(x.n), sub(x), vLvSel('pa_' + t[0] + '_' + x.id, vAcc(pid, x.id)[t[0]], t[0] === 'team' ? [0, 1] : [0, 1, 2], 'vAccSet(' + q(pid) + ',' + q(x.id) + ',' + q(t[0]) + ',+this.value)', !ed));
    }).join(''));
  }).join('') + vSec('المشتريات', '<p class="muted" style="margin-top:0">الأسعار ما بتظهرش لحد من هنا. والطلبات بتفضل محتاجة اعتماد مدير المشروع.</p>' + l.map(function (x) {
    var a = vAcc(pid, x.id);
    return '<div class="vpr vprb"><span class="grow"><b class="nt">' + esc(x.n) + '</b><small class="muted nt">' + sub(x) + '</small></span><span class="vchks">' + VBUY.map(function (b) { return vChk(a[b[0]], 'vAccSet(' + q(pid) + ',' + q(x.id) + ',' + q(b[0]) + ',this.checked?1:0)', b[1], !ed); }).join('') + '</span></div>';
  }).join('')) + vSec('تقارير المشروع', '<p class="muted" style="margin-top:0">اللي تتفتحله بيطلع تقارير المشروع ويرفعها على الدرايف. بيفتحها رئيس الإدارة الهندسية، ورئيس القطاع، ومدير المشروع. وكل تقرير بيطلع بالبيانات اللي الشخص يقدر يشوفها.</p>' + l.map(function (x) {
    return vPRow(esc(x.n), sub(x), '<select class="vprs" id="pa_rep_' + x.id + '"' + (ed || eng ? '' : ' disabled') + ' onchange="vRepSet(' + q(pid) + ',' + q(x.id) + ',+this.value)"><option value="0"' + (vAcc(pid, x.id).rep ? '' : ' selected') + '>مقفول</option><option value="1"' + (vAcc(pid, x.id).rep ? ' selected' : '') + '>مفتوح</option></select>');
  }).join('')) + '</div>';
  return h;
}
/** «تقارير المشروع»: رئيس الإدارة الهندسية بيفتحها لأي حد في الفريق، وكمان اللي يقدر يغيّر صلاحيات الفريق. */
function vRepSet(pid, uid, v) {
  if (!vPermMay(pid) && !vEngToh()) return toast('تعديل صلاحيات الفريق مقفول عليك في المشروع ده.', 3500);
  vPermDo(vRpc('v36_set_access', { p_project: pid, p_user: uid, p_role: null, p_key: 'rep', p_val: +v ? 1 : 0 }));
}
function vKeepY(fn) { var y = window.scrollY; fn(); render(); window.scrollTo(0, y); }
/** حفظ صلاحية على السيرفر، وبعدها الشاشة بتترسم في نفس مكانها. لو اترفض، الاختيار بيرجع زي ما كان. */
function vPermDo(p) { vDo(p, function () { toast('✔ اتحفظ', 1500); vKeepY(function () { }); }, function () { vKeepY(function () { }); }); }
function vAccSet(pid, uid, k, v) {
  if (!vPermMay(pid)) return toast('تعديل صلاحيات الفريق مقفول عليك في المشروع ده.', 3500);
  vPermDo(vRpc('v36_set_access', { p_project: pid, p_user: uid, p_role: null, p_key: k, p_val: +v || 0 }));
}
function vRoleSet(pid, uid, role, el) {
  if (!vPermMay(pid) && !(vEngToh() && vTohOpts(pid, uid).indexOf(role) >= 0)) return toast('تعديل صلاحيات الفريق مقفول عليك في المشروع ده.', 3500);
  var go = function () { vPermDo(vRpc('v36_set_access', { p_project: pid, p_user: uid, p_role: role, p_key: null, p_val: null })); };
  if (!(vDb().pacc || {})[pid + ':' + uid]) return go();
  askBox({ icon: 'shield', title: 'تغيير دور ' + vPName(uid) + '؟', text: 'صلاحياته في المشروع ده هترجع للجاهزة بتاعة «' + VPR[role].n + '»، والتعديلات اللي اتعملتله هتتشال.', ok: 'غيّر الدور', cancel: 'إلغاء' }).then(function (y) { if (y) go(); else el.value = vPRole(pid, uid); });
}
/** رئيس القطاع بيحدد صلاحيات مدير المشروع نفسه. */
function vMgSet(pid, k, v) {
  if (!vR.head()) return toast('صلاحيات مدير المشروع بيحددها رئيس القطاع بس.', 3000);
  vPermDo(vRpc('v36_set_mgacc', { p_project: pid, p_key: k, p_val: +v || 0 }));
}

// ================= الصلاحيات الجاهزة للمشاريع الجديدة =================
V.P.pdef = function () {
  if (!vR.head()) return vDeny(); V.title = 'الصلاحيات الجاهزة'; V.crumb = [['الرئيسية', 'home'], ['الصلاحيات الجاهزة']];
  var q = function (s) { return '\'' + s + '\''; };
  return vHero('الصلاحيات الجاهزة', 'أي مشروع جديد بياخد الصلاحيات دي أول ما يتعمل. المشاريع الموجودة ما بتتغيرش، وصلاحياتها بتتعدّل من تبويب «الصلاحيات» جوه كل مشروع.', vBtn('رجّع الأساسية', 'vRDefReset()', 'refresh', 'light')) +
    '<div class="vprg">' + Object.keys(VPR).map(function (k) {
      var a = vRDef(k);
      return vSec(VPR[k].n, VTAB.map(function (t) {
        if (t[0] === 'boq' && !VPR[k].a.boq) return vPRow(t[1], '', '<span class="muted vprl">' + ic('lock') + ' للمكتب الفني بس</span>');
        return vPRow(t[1], '', vLvSel('rd_' + k + '_' + t[0], a[t[0]], t[0] === 'team' ? [0, 1] : [0, 1, 2], 'vRDefSet(' + q(k) + ',' + q(t[0]) + ',+this.value)'));
      }).join('') + '<div class="vpr vprb"><span class="grow"><b>المشتريات</b></span><span class="vchks">' + VBUY.map(function (b) { return vChk(a[b[0]], 'vRDefSet(' + q(k) + ',' + q(b[0]) + ',this.checked?1:0)', b[1]); }).join('') + '</span></div>');
    }).join('') + '</div>';
};
function vRDefSet(k, x, v) {
  if (!vR.head()) return;
  vPermDo(vRpc('v36_set_rdef', { p_role: k, p_key: x, p_val: +v || 0 }));
}
function vRDefReset() {
  askBox({ icon: 'refresh', title: 'ترجّع الصلاحيات الجاهزة الأساسية؟', text: 'المشاريع الجديدة هتاخد الصلاحيات الأساسية لكل دور. المشاريع الموجودة مش هتتغير.', ok: 'رجّع', cancel: 'إلغاء' }).then(function (y) { if (y) vPermDo(vRpc('v36_set_rdef', { p_role: '', p_key: null, p_val: 0 })); });
}

// ================= صلاحيات الإدارات (للمالك بس) =================
/** السيرفر هو اللي بيحسب ويحفظ (perm_screen وperm_preview وperm_apply). هنا: اختيار، ومعاينة بالأسماء، وتأكيد.
 * V.dp = { d: بيانات الشاشة، ch: اختيارات الأدوار اللي لسه ما اتحفظتش، ask: التغييرات المستنية تأكيد }. إدارة واحدة دلوقتي: المشتريات. */
var VDPD = 'procurement', VDPM = { old: ['النظام القديم', 'القواعد القديمة هي اللي شغالة. اللي هنا تجهيز بس، وما بيأثرش على حد.'], compare: ['مقارنة', 'القواعد القديمة لسه شغالة، وبتجهّز الجديدة وتقارن بينهم.'], new: ['النظام الجديد', 'الجدول ده هو اللي بيحكم صلاحيات المشتريات.'] };
function vDpCat(k) { return V.dp.d.cat.filter(function (c) { return c.key === k; })[0]; }
function vDpLv(c, l, a) { return VLV[l] + (c.can_a && a ? ' + يعتمد' : ''); }
function vDpRow(role, k) { var o = V.dp.d.rows.filter(function (r) { return r.role === role && r.key === k; })[0]; return V.dp.ch[role + '|' + k] || o; }
function vDpRpc(fn, a, ok) { busy('بحمّل…'); vRpc(fn, a).then(function (x) { done(); ok(x); }, function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); toast(e.message, 5000); }); }
/** keep = اختيارات لسه ما اتحفظتش: بتفضل، ما عدا اللي بقت زي المحفوظ. */
function vDpGot(d, keep) {
  V.dp = { d: d, ch: {} };
  Object.keys(keep || {}).forEach(function (x) { var o = keep[x], r = vDpRow(o.role, o.key); if (r && (r.l !== o.l || r.a !== o.a)) V.dp.ch[x] = o; });
}
/** استثناء أو تغيير وضع وفيه اختيارات ما اتحفظتش: لازم تتحفظ أو تتلغي الأول. */
function vDpBusy() { if (!Object.keys(V.dp.ch).length) return false; toast('احفظ التغييرات أو الغيها الأول.', 3500); return true; }
/** بعد الحفظ: صلاحيات الحساب نفسه بتتحمّل تاني، والشاشة بتترسم في مكانها. */
function vDpSave(p) { vDo(p, function (d) { vDpGot(d); toast('✔ اتحفظ', 1500); vKeepY(function () { }); }, function () { vDpLoad(V.dp && V.dp.ch); }); }
function vDpLoad(keep) { vRpc('perm_screen', { p_dept: VDPD }).then(function (d) { vDpGot(d, keep); vLater();}, function (e) { if (!keep) V.dp = { err: e.message }; vLater(); }); }
V.P.dperm = function () {
  if (!V.perm || !V.perm.owner) return vDeny(); V.title = 'صلاحيات الإدارات'; V.crumb = [['الرئيسية', 'home'], ['صلاحيات الإدارات']];
  var top = vHero('صلاحيات الإدارات', DEPT_AR[VDPD] + ' — كل صلاحية للمدير والموظفين، والاستثناءات بالاسم. محدش يفتح الشاشة دي غيرك.');
  if (!V.dp) { V.dp = { wait: 1 }; vDpLoad(); }
  if (V.dp.err) { var er = V.dp.err; V.dp = null; return top + '<div class="alert err">' + esc(er) + '</div>' + vBtn('حاول تاني', 'render()', 'refresh'); }
  if (V.dp.wait) return top + '<section class="card"><div class="muted">بحمّل…</div></section>';
  var d = V.dp.d, n = Object.keys(V.dp.ch).length, ex = d.exc.filter(function (x) { return !x.over; });
  var col = function (role, t) {
    return vSec(t, d.cat.map(function (c) {
      var r = vDpRow(role, c.key), q = '\'' + role + '\',\'' + c.key + '\'', opts = [0, 1, 2].filter(function (l) { return l >= c.min_l; });
      return vPRow(esc(c.name), esc(c.note), vLvSel('dp_' + role + '_' + c.key.replace('.', '_'), r.l, opts, 'vDpSet(' + q + ',+this.value,null)') + (c.can_a ? vChk(r.a, 'vDpSet(' + q + ',null,this.checked)', 'يعتمد', !r.l) : ''));
    }).join(''));
  };
  var who = d.people.map(function (p) {
    var own = ex.filter(function (x) { return x.user === p.id; }).map(function (x) { return x.key; });
    return { c: ['<b class="nt">' + esc(p.n) + '</b><br><small class="muted">' + (p.sup ? 'عضو مجلس إدارة' : p.role === 'admin' ? 'المدير' : 'موظف') + (p.on ? '' : ' · موقوف') + '</small>'].concat(d.cat.map(function (c) { var v = p.v[c.key]; return vDpLv(c, v[0], v[1]) + (own.indexOf(c.key) >= 0 ? ' <small class="muted">(استثناء)</small>' : ''); })) };
  });
  return top + vSec('الحالة: ' + VDPM[d.mode][0], '<p class="muted" style="margin-top:0">' + VDPM[d.mode][1] + '</p><div class="row">' + vBtn('قارن القديم بالجديد', 'vDpCheck()', 'swap') +
      (d.mode === 'new' ? vBtn('ارجع للنظام القديم', 'vDpMode(\'old\')', 'refresh') : vBtn('شغّل النظام الجديد', 'vDpCheck(1)', 'check', '')) + '</div>') +
    (n ? '<div class="alert warn" style="margin-bottom:12px">عندك ' + n + ' تغيير لسه ما اتحفظش. <span class="row" style="margin-top:8px">' + vBtn('راجع واحفظ', 'vDpReview()', 'check', '') + vBtn('إلغاء التغييرات', 'V.dp.ch={};vKeepY(function(){})', 'x') + '</span></div>' : '') +
    '<div class="vprg">' + col('admin', 'مدير المشتريات') + col('employee', 'موظفين المشتريات') + '</div>' +
    '<p class="muted">عضو مجلس الإدارة معاه كل الصلاحيات دايمًا. واللي سجّل الأمر أو الفاتورة ما يعتمدهاش بنفسه.</p>' +
    vSec('استثناءات لأشخاص', d.exc.length ? d.exc.map(function (x) {
      var c = vDpCat(x.key);
      return vPRow(esc((d.people.filter(function (p) { return p.id === x.user; })[0] || {}).n || vPName(x.user)), esc(c.name) + ': ' + vDpLv(c, x.l, x.a) + ' · ' + (x.over ? 'انتهى' : x.until ? 'لحد ' + vDate(x.until) : 'من غير نهاية') + ' · السبب: ' + esc(x.reason), vBtn('شيل', 'vDpDel([{user:\'' + jsArgP(x.user) + '\',key:\'' + x.key + '\',clear:true}])', 'x'));
    }).join('') : vEmpty('مفيش استثناءات. كل واحد ماشي على صلاحيات دوره.'), vBtn('استثناء جديد', 'vDpEx()', 'plus')) +
    vSec('مين يقدر يعمل إيه', vTable(['الاسم'].concat(d.cat.map(function (c) { return esc(c.name); })), who)) +
    vSec('آخر التغييرات', d.log.length ? vTable(['الوقت', 'مين', 'التغيير'], d.log.map(function (g) { return { c: ['<span class="nt vn" dir="ltr">' + esc(vAt(g.at)) + '</span>', '<span class="nt">' + esc(g.by || '—') + '</span>', vDpLog(g)] }; })) : vEmpty('مفيش تغييرات لسه.'), vBtn('رجّع قيم البداية', 'vDpReset()', 'refresh'));
};
function vDpLog(g) {
  var x = g.d || {};
  if (g.action === 'perm_mode') return (VDPM[x.from] || [''])[0] + ' ← ' + (VDPM[x.to] || [''])[0];
  if (g.action === 'perm_exception_removed') return 'استثناءات <span class="nt">' + esc(vPName(x.user)) + '</span> اتشالت لأنه ساب الإدارة أو دوره اتغيّر';
  return (x.changes || []).map(function (c) { var k = vDpCat(c.key); return (c.user ? '<span class="nt">' + esc(vPName(c.user)) + '</span>' : c.role === 'admin' ? 'المدير' : 'الموظفين') + ' — ' + (k ? esc(k.name) + ': ' + (c.clear ? 'الاستثناء اتشال' : vDpLv(k, c.l, c.a)) : ''); }).join('<br>');
}
/** اختيار لسه ما اتحفظش. لو رجع زي المحفوظ بيتشال من القايمة. */
function vDpSet(role, k, l, a) {
  var id = role + '|' + k, o = Object.assign({}, vDpRow(role, k)); if (l != null) o.l = l; if (a != null) o.a = a; if (!o.l) o.a = false;
  delete V.dp.ch[id]; var was = vDpRow(role, k); if (was.l !== o.l || was.a !== o.a) V.dp.ch[id] = o;
  vKeepY(function () { });
}
function vDpReview() { vDpAsk(Object.keys(V.dp.ch).map(function (x) { var o = V.dp.ch[x]; return { role: o.role, key: o.key, l: o.l, a: o.a }; })); }
function vDpReset() {
  V.dp.ch = {}; V.dp.d.cat.forEach(function (c) { vDpSet0('employee', c.key, c.ml, c.ma); vDpSet0('admin', c.key, c.hl, c.ha); });
  if (!Object.keys(V.dp.ch).length) return toast('الأدوار على قيم البداية أصلًا.', 3000);
  vDpReview();
}
function vDpSet0(role, k, l, a) { var o = vDpRow(role, k); if (o.l !== l || o.a !== a) V.dp.ch[role + '|' + k] = { role: role, key: k, l: l, a: a }; }
/** المعاينة: السيرفر بيقول مين هيتغيّر بالظبط، وبعدها التأكيد. */
function vDpAsk(ch) {
  vDpRpc('perm_preview', { p_dept: VDPD, p_changes: ch }, function (l) {
    V.dp.ask = ch;
    vModal('مين هيتغيّر؟', l.length ? vTable(['الاسم', 'الصلاحية', 'دلوقتي', 'هتبقى'], l.map(function (x) { var c = vDpCat(x.key); return { c: ['<b class="nt">' + esc(x.n) + '</b>', esc(c.name), vDpLv(c, x.from[0], x.from[1]), '<b>' + vDpLv(c, x.to[0], x.to[1]) + '</b>'] }; })) : '<div class="alert info">محدش صلاحياته هتتغيّر دلوقتي. التغيير هيمشي على أي حد ينضم للدور ده بعد كده.</div>',
      '<button class="btn" onclick="vDpGo()">' + ic('check') + '<span>احفظ</span></button>');
  });
}
function vDpDel(ch) { if (!vDpBusy()) vDpAsk(ch); }
function vDpGo() { var ch = V.dp.ask; vClose(); vDpSave(vRpc('perm_apply', { p_dept: VDPD, p_changes: ch, p_ver: V.dp.d.ver })); }
function vDpEx() {
  if (vDpBusy()) return;
  var d = V.dp.d, l = d.people.filter(function (p) { return p.on && !p.sup; }); if (!l.length) return toast('مفيش موظفين في الإدارة دي.', 3000);
  vModal('استثناء جديد', '<label for="dx_u">الموظف</label><select id="dx_u">' + l.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.n) + '</option>'; }).join('') + '</select><label for="dx_k">الصلاحية</label><select id="dx_k" onchange="vDpExK()">' + d.cat.map(function (c) { return '<option value="' + c.key + '">' + esc(c.name) + '</option>'; }).join('') + '</select><label for="dx_l">المستوى</label><span id="dx_v"></span>' +
    '<label for="dx_r">السبب <span class="vq">*</span></label><textarea id="dx_r" maxlength="300"></textarea><label for="dx_d">آخر يوم (اختياري)</label><input type="date" id="dx_d" min="' + today() + '"><div id="v_err"></div>', '<button class="btn" onclick="vDpExOk()">' + ic('check') + '<span>التالي</span></button>');
  vDpExK();
}
function vDpExK() { var c = vDpCat($('dx_k').value); $('dx_v').innerHTML = vLvSel('dx_l', 2, [0, 1, 2].filter(function (l) { return l >= c.min_l; }), '') + (c.can_a ? '<label class="vchk"><input type="checkbox" id="dx_a"><span>يعتمد</span></label>' : ''); }
function vDpExOk() {
  var r = $('dx_r').value.trim(), l = +$('dx_l').value, a = !!($('dx_a') && $('dx_a').checked), bad = r.length < 3 ? 'اكتب السبب الأول.' : a && !l ? 'الاعتماد محتاج إنه يشوف على الأقل.' : '';
  if (bad) { $('v_err').innerHTML = '<div class="alert err">' + bad + '</div>'; return; }
  var ch = [{ user: $('dx_u').value, key: $('dx_k').value, l: l, a: a, reason: r, until: $('dx_d').value }]; vClose(); vDpAsk(ch);
}
/** المقارنة: القواعد القديمة قصاد الجدول لكل الحسابات. on = بعدها يسأل على التشغيل. */
function vDpCheck(on) {
  if (on && vDpBusy()) return;
  vDpRpc('perm_check', { p_dept: VDPD }, function (r) {
    var l = r.l; V.dp.h = r.h;
    vModal('القديم قصاد الجديد', l.length ? '<div class="alert warn">' + l.length + ' فرق بين القواعد القديمة والجدول:</div>' + vTable(['الاسم', 'الشغل', 'القديم', 'الجديد'], l.map(function (x) { return { c: ['<b class="nt">' + esc(x.n) + '</b>', esc(x.what), x.old ? 'أيوه' : 'لأ', x.new ? 'أيوه' : 'لأ'] }; })) : '<div class="alert ok">مفيش أي فرق: كل حساب يقدر يعمل نفس اللي بيعمله النهارده.</div>',
      on ? '<button class="btn" onclick="vClose();vDpSet1(\'new\')">' + ic('check') + '<span>شغّل النظام الجديد</span></button>' : V.dp.d.mode === 'old' ? '<button class="btn" onclick="vClose();vDpSet1(\'compare\')"><span>خلّيها على وضع المقارنة</span></button>' : '');
  });
}
function vDpMode(m) { if (vDpBusy()) return; askBox({ icon: 'refresh', title: 'ترجع للنظام القديم؟', text: 'المشتريات هترجع للقواعد القديمة على طول. اختياراتك في الجدول بتفضل محفوظة.', ok: 'ارجع', cancel: 'إلغاء' }).then(function (y) { if (y) vDpSet1(m); }); }
function vDpSet1(m) { if (!vDpBusy()) vDpSave(vRpc('perm_set_mode', { p_dept: VDPD, p_mode: m, p_ver: V.dp.d.ver, p_expect: m === 'new' ? V.dp.h : null })); }

// ================= التعيين على المشروع بالدور =================
/** اختيارات الدور في شاشات التعيين: member:الدور. */
function vAsgOpts() { return Object.keys(VPR).map(function (k) { return ['member:' + k, VPR[k].n]; }); }
function vAsgVal(role, uid, pid) { return role === 'member' ? 'member:' + vPRole(pid, uid) : role; }
(function () {
  var assign0 = projAssign;
  /** الدور جوه المشروع بيتحفظ بعد التعيين (السيرفر بيرفض الدور لحد مش متعيّن). الشيل من المشروع بيشيل الدور لوحده. */
  projAssign = function (pid, uid, role, redraw) {
    var x = /^member:(\w+)$/.exec(role || ''), old = (vPerson(uid) || { projs: [] }).projs.filter(function (p) { return p.id === pid; })[0];
    var again = function () { vLoad(1).then(redraw, redraw); };
    if (!x || !VPR[x[1]]) return assign0(pid, uid, role, again);
    var setRole = function () { return vRpc('v36_set_access', { p_project: pid, p_user: uid, p_role: x[1], p_key: null, p_val: null }); };
    if (old && old.role === 'member') return vDo(setRole(), function () { toast('✔ اتحفظ', 2500); redraw(); }, redraw);
    var u0 = (SEC.people || []).filter(function (u) { return u.id === uid; })[0], p = S.projects.filter(function (y) { return y.id === pid; })[0] || u0 && (u0.projects || []).filter(function (y) { return y.id === pid; })[0] || vProj(pid);
    busy('بحفظ…');
    SB.rpc('set_project_member', { p_project: pid, p_name: p ? p.name : '', target: uid, new_role: 'member' }).then(setRole)
      .then(function () { return Promise.all([secLoad(), loadProfile(), vLoad(1)]); })
      .then(function () { LB.projects = null; done(); toast('✔ اتحفظ', 2500); redraw(); })
      .catch(function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); alert(e.message); again(); });
  };
})();

// ================= شاشات التوثيق بتاعة v35 =================
/** المقايسة: يرفعها ويعدّلها مدير المشروع والمكتب الفني. والكميات بتظهر للي المقايسة مفتوحة له بس. */
function vBoqEd(pid) { return vR.tab(pid, 'boq') >= 2; }
function vBoqSee(pid) { return vR.tab(pid, 'boq') > 0; }
(function () {
  var doc0 = canDocument, open0 = openProject;
  canDocument = function (pid) { return doc0(pid) && vR.tab(pid, 'photos') >= 2; };
  openProject = function (id, mode) { if (!vDocOk(id)) return toast('توثيق المشروع ده مش من صلاحيتك.', 3500); return open0(id, mode); };
})();
