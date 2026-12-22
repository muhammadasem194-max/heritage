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
