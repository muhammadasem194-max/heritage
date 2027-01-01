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
    return vPRow(esc(x.n), esc(x.job), '<select class="vprs" data-srch="0"' + (ed || eng && ks.length > 1 ? '' : ' disabled') + ' onchange="vRoleSet(' + q(pid) + ',' + q(x.id) + ',this.value,this)">' + ks.map(function (k) { return '<option value="' + k + '"' + (k === vPRole(pid, x.id) ? ' selected' : '') + '>' + VPR[k].n + '</option>'; }).join('') + '</select>');
  }).join(''));
  var no = l.filter(function (x) { return vPrNone(pid, x.id); }); l = l.filter(function (x) { return no.indexOf(x) < 0; });
  if (no.length) h += '<div class="alert info" style="margin-bottom:12px"><span>من غير صلاحيات في المشروع، فمش في الكروت اللي تحت:</span> <span class="nt">' + no.map(function (x) { return esc(x.n); }).join('، ') + '</span></div>';
  if (!l.length) return h;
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
    '<div class="vprg">' + Object.keys(VPR).filter(function (k) { return !VPR[k].none; }).map(function (k) {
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

// ================= صلاحيات الأشخاص: شخص واحد في مشروع أو في كل مشاريعه =================
/** نفس التخزين بتاع تبويب «الصلاحيات» (v36_set_access). هنا بس الأجزاء اللي السيرفر نفسه بيمنعها.
 * الفريق والتوثيق الفوتوغرافي وتقارير المشروع قفلها في التطبيق بس، فبتفضل جوه المشروع. */
var VPPK = VTAB.filter(function (t) { return t[0] !== 'team' && t[0] !== 'photos'; }).concat([['req', 'يعمل طلب احتياج'], ['buy', 'يشوف المشتريات من غير أسعار'], ['rec', 'يسجّل استلام المواد']]);
var VPPU = 'v_pp_undo';
function vPp1(k) { return k === 'req' || k === 'buy' || k === 'rec'; }
function vPpTxt(k, n) { return vPp1(k) ? (n ? 'مفتوح' : 'مقفول') : VLV[n]; }
/** المستوى الفعلي لشخص في مشروع (نفس v36_tab على السيرفر، ونفس vTabLv للحساب نفسه). val = لو القيمة المتسجّلة بقت كده.
 * مدير المشروع مش هنا: صلاحياته ليها جدول لوحدها (vMgAcc). */
function vLvOf(pid, p, k, val) {
  var has = function (d) { return p.deps.some(function (x) { return x.id === d; }); }, adm = function (d) { return p.deps.some(function (x) { return x.id === d && x.role === 'admin'; }); };
  if (p.sup || adm('projects')) return vPp1(k) && k !== 'buy' ? 1 : 2;
  // الصلاحيات اللي على المشروع بتشتغل للي في إدارات المشروعات والإدارة الهندسية بس (in_sector على السيرفر)
  // reg: بيسجّل في المستندات والحصر (زي v36_tab). قسم العطاءات لأ
  var sec = vPpSec(p), n = sec && vAcc(pid, p.id)[k] || 0, up = function (x) { n = Math.max(n, x); }, eng = p.deps.some(function (x) { return isEng(x.id); }), reg = has('engineering') || has('eng_heritage') || has('eng_arch'), proc = has('procurement'), fin = has(vFinOn() ? 'finance' : 'procurement');
  if (val != null && sec && !vPrNone(pid, p.id) && !(k === 'boq' && !VPR[vPRole(pid, p.id)].a.boq)) n = val;
  if (k === 'req') return n;
  if (k === 'rec') { if (proc && !vR.pcNew()) up(1); return n; } // على النظام الجديد: مستواه في المشتريات مش معروف هنا (vPpPc)
  if (k === 'buy') { if (proc || fin) up(2); return n; }
  if (k === 'boq') { if (proc || fin) up(1); if (adm('techoffice') || reg) up(2); return reg || !has('eng_tender') ? n : p.deps.some(function (x) { return inSector(x.id); }) ? Math.max(n, 1) : 1; }
  if (adm('hr')) up(1);
  if (eng || p.deps.some(function (x) { return x.role === 'admin' && inSector(x.id); })) up(adm('techoffice') ? VPR.toh.a[k] : adm('engineering') && k !== 'plan' ? 2 : 1);
  if (k === 'docs') return reg ? 2 : Math.min(n, 1);
  if (k === 'plan') return has('eng_arch') || adm('engineering') ? 2 : Math.min(n, 1);
  return n;
}
function vPpSec(p) { return p.sup || p.deps.some(function (d) { return isEng(d.id) || inSector(d.id); }); }
/** استلام المواد لحد في المشتريات: بيتحدد من «صلاحيات الإدارات»، والسيرفر ما بيبعتش مستوى حد تاني. */
function vPpPc(p, k) { return k === 'rec' && vR.pcNew() && p.deps.some(function (d) { return d.id === 'procurement'; }); }
/** الاختيارات اللي ليها أثر فعلي. أقل من اتنين = وظيفته هي اللي بتحدد. */
function vPpOpts(pid, p, k) { return vPpPc(p, k) ? [] : (vPp1(k) ? [0, 1] : [0, 1, 2]).filter(function (v) { return vLvOf(pid, p, k, v) === v; }); }
/** مشاريع الشخص اللي بتتعدّل من هنا (من غير اللي هو مديرها). mg = اللي هو مديرها. */
function vPpProj(p, mg) { return vProjects(true).filter(function (x) { return p.projs.some(function (y) { return y.id === x.id && (y.role === 'manager') === !!mg; }); }); }
function vPpAll() { return vPeople().filter(function (p) { return p.k === 'emp' && p.on && !p.sup && (vPpProj(p).length || vPpProj(p, 1).length); }).sort(function (a, b) { return a.n.localeCompare(b.n, 'ar'); }); }
function vPpSt() { return V.pp || (V.pp = { d: '', u: '', p: '', ch: {} }); }
function vPpScope(p) { var s = vPpSt(); return vPpProj(p).filter(function (x) { return !s.p || x.id === s.p; }); }
/** التغييرات اللي هتحصل فعلًا: من كام لكام، والقيمة المتسجّلة قبلها علشان نقدر نرجّعها. */
function vPpList(p) {
  var s = vPpSt(), o = [];
  vPpScope(p).forEach(function (x) {
    VPPK.forEach(function (t) {
      var k = t[0], v = s.ch[k]; if (v == null || vPpOpts(x.id, p, k).indexOf(v) < 0) return;
      var from = vLvOf(x.id, p, k); if (from !== v) o.push({ pid: x.id, k: k, from: from, to: v, old: vAcc(x.id, p.id)[k] || 0, role: vPRole(x.id, p.id) });
    });
  });
  return o;
}
V.P.pperm = function () {
  if (!vR.head()) return vDeny(); V.title = 'صلاحيات الأشخاص'; V.crumb = [['الرئيسية', 'home'], ['صلاحيات الأشخاص']];
  var s = vPpSt(), all = vPpAll(), l = all.filter(function (p) { return !s.d || p.deps.some(function (d) { return d.id === s.d; }); }), p = l.filter(function (x) { return x.id === s.u; })[0];
  var opt = function (v, t, cur) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(t) + '</option>'; };
  var h = vHero('صلاحيات الأشخاص', 'اختار الشخص، وبعدها مشروع واحد أو كل مشاريعه. المكتوب هو اللي بيقدر يعمله فعلًا دلوقتي.') + vPpUndoCard() +
    vSec('مين؟', '<label for="pp_d">الإدارة</label><select id="pp_d" onchange="vPpPick(\'d\',this)">' + opt('', 'كل اللي على المشروعات', s.d) + ['projects', 'restoration', 'siteeng', 'techoffice'].map(function (d) { return opt(d, DEPT_AR[d], s.d); }).join('') + '</select>' +
      '<label for="pp_u">الشخص</label><select id="pp_u" onchange="vPpPick(\'u\',this)">' + opt('', 'اختار الشخص…', s.u) + l.map(function (x) { return opt(x.id, x.n + (x.job ? ' — ' + x.job : ''), s.u); }).join('') + '</select>' +
      (p && vPpProj(p).length ? '<label for="pp_p">المشروع</label><select id="pp_p" onchange="vPpPick(\'p\',this)">' + opt('', 'كل مشاريعه', s.p) + vPpProj(p).map(function (x) { return opt(x.id, x.short || x.name, s.p); }).join('') + '</select>' : ''));
  if (!p) return h;
  var mg = vPpProj(p, 1);
  if (mg.length) h += '<div class="alert info" style="margin-bottom:12px">مدير المشروع في: ' + mg.map(function (x) { return vLink('p/' + x.id + '/perm', esc(x.short || x.name)); }).join('، ') + '. صلاحياته هناك بتتعدّل من تبويب «الصلاحيات» جوه المشروع.</div>';
  var sc = vPpScope(p); if (!sc.length) return h;
  var n = vPpList(p).length;
  if (Object.keys(s.ch).length) h += '<div class="alert warn" style="margin-bottom:12px">' + (n ? 'لسه ما اتحفظش: ' + n + ' تغيير.' : 'الاختيارات دي مش هتغيّر حاجة.') + ' <span class="row" style="margin-top:8px">' + (n ? vBtn('راجع واحفظ', 'vPpReview()', 'check', '') : '') + vBtn('إلغاء التغييرات', 'vPpSt().ch={};vKeepY(function(){})', 'x') + '</span></div>';
  if (!vPpSec(p)) h += '<div class="alert warn" style="margin-bottom:12px">متعيّن على المشروع، بس مش في إدارة من إدارات المشروعات أو الإدارة الهندسية. فالصلاحيات اللي على المشروع مقفولة عليه لحد ما يتضاف لإدارة منهم.</div>';
  return h + vSec(esc(p.n), VPPK.map(function (t) {
    if (vPpPc(p, t[0])) return vPRow(t[1], '', '<span class="muted vprl">' + ic('lock') + ' حسب صلاحيات المشتريات</span>');
    var k = t[0], lv = sc.map(function (x) { return vLvOf(x.id, p, k); }), same = lv.every(function (x) { return x === lv[0]; }), can = {}, off = 0;
    sc.forEach(function (x) { var o = vPpOpts(x.id, p, k); if (o.length < 2) return off++; o.forEach(function (v) { can[v] = 1; }); });
    var opts = Object.keys(can).map(Number), now = same ? vPpTxt(k, lv[0]) : 'مختلف حسب المشروع', ch = s.ch[k];
    if (!opts.length) return vPRow(t[1], !vPpSec(p) ? 'مش في إدارات المشروعات' : sc.every(function (x) { return vPrNone(x.id, p.id); }) ? 'دوره في المشروع من غير صلاحيات' : k === 'boq' && same && !lv[0] ? 'للمكتب الفني بس' : 'بحكم وظيفته', '<span class="muted vprl">' + ic('lock') + ' ' + now + '</span>');
    var cur = ch != null ? ch : same ? lv[0] : '';
    return vPRow(t[1], (ch != null ? 'دلوقتي: ' + now : '') + (off ? (ch != null ? ' · ' : '') + 'في ' + off + ' من مشاريعه وظيفته هي اللي بتحدد' : ''),
      '<select class="vprs" id="pp_k_' + k + '" onchange="vPpSet(\'' + k + '\',this.value)">' + (cur === '' || opts.indexOf(cur) < 0 ? '<option value="" selected>' + now + '</option>' : '') + opts.map(function (v) { return '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + vPpTxt(k, v) + '</option>'; }).join('') + '</select>');
  }).join('') + '<p class="muted" style="margin:10px 0 0">الفريق والعمالة، والتوثيق الفوتوغرافي، وتقارير المشروع بتتعدّل من تبويب «الصلاحيات» جوه المشروع.</p>');
};
function vPpPick(f, el) {
  var s = vPpSt(), go = function () { s[f] = el.value; if (f === 'd') s.u = ''; if (f !== 'p') s.p = ''; s.ch = {}; vKeepY(function () { }); };
  if (!Object.keys(s.ch).length) return go();
  askBox({ icon: 'warn', title: 'تسيب التغييرات؟', text: 'فيه اختيارات لسه ما اتحفظتش.', ok: 'سيبها', cancel: 'إلغاء' }).then(function (y) { if (y) go(); else el.value = s[f]; });
}
function vPpSet(k, v) {
  var s = vPpSt(), p = vPerson(s.u); if (!p) return;
  delete s.ch[k];
  if (v !== '' && vPpScope(p).some(function (x) { return vLvOf(x.id, p, k) !== +v; })) s.ch[k] = +v;
  vKeepY(function () { });
}
function vPpName(k) { return VPPK.filter(function (t) { return t[0] === k; })[0][1]; }
/** المعاينة على آخر بيانات من السيرفر، علشان لو حد غيّر حاجة في نفس الوقت. */
function vPpReview() {
  busy('بحمّل…');
  vLoad(1).then(function () {
    done(); var s = vPpSt(), p = vPerson(s.u), l = p ? vPpList(p) : [];
    if (!l.length) { s.ch = {}; toast('مفيش حاجة هتتغيّر.', 3000); return vLater(); }
    s.ask = l;
    vModal('هيتغيّر إيه؟', '<p><b class="nt">' + esc(p.n) + '</b></p>' + vTable(['المشروع', 'الصلاحية', 'دلوقتي', 'هتبقى'], l.map(function (x) { return { c: ['<span class="nt">' + esc((vProj(x.pid) || {}).short || x.pid) + '</span>', vPpName(x.k), vPpTxt(x.k, x.from), '<b>' + vPpTxt(x.k, x.to) + '</b>'] }; })) +
      '<p class="muted">هيوصله إشعار عن كل سطر.</p>', '<button class="btn" onclick="vPpGo()">' + ic('check') + '<span>احفظ</span></button>');
  }, function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); toast(e.message, 5000); });
}
/** واحدة ورا التانية: السيرفر بيقرا صف الشخص ويكتبه، فطلبين مع بعض ممكن واحد يمسح التاني. each بعد كل واحدة اتحفظت. */
function vPpRun(uid, l, each) {
  var i = 0;
  return (function next() {
    if (i >= l.length) return Promise.resolve();
    return vRpc('v36_set_access', { p_project: l[i].pid, p_user: uid, p_role: null, p_key: l[i].k, p_val: l[i].val }).then(function () { each(l[i++]); return next(); }, function (e) {
      if (!/^AUTH:/.test(e.message) && i) e = new Error('اتحفظ ' + i + ' من ' + l.length + ' بس. ' + e.message); throw e;
    });
  })();
}
function vPpGo() {
  var s = vPpSt(), uid = s.u, l = (s.ask || []).map(function (x) { return Object.assign({ val: x.to }, x); }), saved = []; s.ask = null; vClose(); if (!l.length) return;
  vDo(vPpRun(uid, l, function (x) { saved.push({ pid: x.pid, k: x.k, old: x.old, to: x.to, role: x.role }); vPpKeep({ by: vMe(), u: uid, at: new Date().toISOString(), l: saved }); }), function () { s.ch = {}; toast('✔ اتحفظ', 1500); vKeepY(function () { }); });
}
/** آخر حفظ من الجهاز ده: القيم القديمة، علشان «رجّع زي ما كان». */
function vPpKeep(o) { try { if (o) localStorage.setItem(VPPU, JSON.stringify(o)); else localStorage.removeItem(VPPU); } catch (e) { } }
function vPpLast() { try { var o = JSON.parse(localStorage.getItem(VPPU) || 'null'); return o && o.by === vMe() && Array.isArray(o.l) && o.l.length && vPerson(o.u) ? o : null; } catch (e) { return null; } }
function vPpUndoCard() {
  var o = vPpLast(); if (!o) return '';
  return '<div class="alert info" style="margin-bottom:12px">آخر حفظ: <b class="nt">' + esc(vPName(o.u)) + '</b>، ' + o.l.length + ' تغيير. <span class="row" style="margin-top:8px">' + vBtn('رجّع زي ما كان', 'vPpUndo()', 'refresh') + '</span></div>';
}
/** بيرجّع بس اللي لسه زي ما سابه. لو حد غيّره بعدها أو الدور اتغيّر، بيفضل زي ما هو. */
function vPpUndo() {
  var o = vPpLast(); if (!o) return;
  busy('بحمّل…');
  vLoad(1).then(function () {
    done();
    var l = o.l.filter(function (x) { return vMembers(x.pid).some(function (m) { return m.id === o.u; }) && vPRole(x.pid, o.u) === x.role && (vAcc(x.pid, o.u)[x.k] || 0) === x.to; }), skip = o.l.length - l.length;
    if (!l.length) { vPpKeep(null); toast('الصلاحيات دي اتغيّرت بعدها، فمفيش حاجة ترجع.', 4000); return vLater(); }
    askBox({ icon: 'refresh', title: 'ترجّع صلاحيات ' + vPName(o.u) + ' زي ما كانت؟', text: l.map(function (x) { return ((vProj(x.pid) || {}).short || x.pid) + ': ' + vPpName(x.k); }).join('، ') + (skip ? '. و' + skip + ' اتغيّر بعدها، فهيفضل زي ما هو.' : ''), ok: 'رجّع', cancel: 'إلغاء' }).then(function (y) {
      if (!y) return; var left = l.slice();
      vDo(vPpRun(o.u, l.map(function (x) { return Object.assign({}, x, { val: x.old }); }), function () { left.shift(); vPpKeep(left.length ? Object.assign({}, o, { l: left }) : null); }), function () { vPpSt().ch = {}; toast('✔ رجعت زي ما كانت', 2000); vKeepY(function () { }); });
    });
  }, function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); toast(e.message, 5000); });
}

// ================= صلاحيات الإدارات (للمالك بس) =================
/** السيرفر هو اللي بيحسب ويحفظ (perm_screen وperm_preview وperm_apply). هنا: اختيار، ومعاينة بالأسماء، وتأكيد.
 * V.dp = { d: بيانات الشاشة، ch: اختيارات الأدوار اللي لسه ما اتحفظتش، ask: التغييرات المستنية تأكيد }. VDPD = الإدارة المفتوحة. */
var VDPD = 'procurement', VDPM = { old: ['النظام القديم', 'القواعد القديمة هي اللي شغالة. اللي هنا تجهيز بس، وما بيأثرش على حد.'], compare: ['مقارنة', 'القواعد القديمة لسه شغالة، وبتجهّز الجديدة وتقارن بينهم.'], new: ['النظام الجديد', 'الجدول ده هو اللي بيحكم الصلاحيات.'] };
/** كلام كل إدارة: المدير، والموظفين، والسطر اللي تحت الجدول، ورسالة الرجوع للنظام القديم. */
var VDPT = {
  procurement: { h: 'مدير المشتريات', m: 'موظفين المشتريات', on: 'الجدول ده هو اللي بيحكم صلاحيات المشتريات.', note: 'عضو مجلس الإدارة معاه كل الصلاحيات دايمًا. واللي سجّل الأمر أو الفاتورة ما يعتمدهاش بنفسه.', old: 'المشتريات هترجع للقواعد القديمة على طول. اختياراتك في الجدول بتفضل محفوظة.' },
  hr: { h: 'مدير الموارد البشرية', m: 'موظفين الموارد البشرية', on: 'الجدول ده هو اللي بيحكم صلاحيات الموارد البشرية.', note: 'المالك معاه كل الصلاحيات دايمًا. المرتبات واعتمادها والسلف ويوميات العمال والتقارير الطبية والسيلفي وصور الوش مش هنا: بتفضل لمدير الموارد البشرية والمالك بس. وإلغاء حضور يوم للمالك بس. أي تغيير في الحضور بيوصل خلال دقيقتين.', old: 'الموارد البشرية هترجع للقواعد القديمة: المدير معاه كل حاجة، والموظف من غير كشوف الحضور والملفات. اختياراتك في الجدول بتفضل محفوظة.' }
};
/** يفتح إدارة تانية في الشاشة. */
function vDpDept(d) { if (d === VDPD || V.dp && V.dp.ch && vDpBusy()) return; VDPD = d; V.dp = null; vRR(); }
/** المستويات اللي ينفع تتختار للصلاحية دي (max_l: السيرفر القديم ما بيبعتهاش). */
function vDpOpts(c) { return [0, 1, 2].filter(function (l) { return l >= c.min_l && l <= (c.max_l == null ? 2 : c.max_l); }); }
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
function vDpLoad(keep) { vRpc('perm_screen', { d: VDPD }).then(function (d) { vDpGot(d, keep); vLater();}, function (e) { if (!keep) V.dp = { err: e.message }; vLater(); }); }
V.P.dperm = function () {
  if (!V.perm || !V.perm.owner) return vDeny(); V.title = 'صلاحيات الإدارات'; V.crumb = [['الرئيسية', 'home'], ['صلاحيات الإدارات']];
  var top = vHero('صلاحيات الإدارات', DEPT_AR[VDPD] + ' — كل صلاحية للمدير والموظفين، والاستثناءات بالاسم. محدش يفتح الشاشة دي غيرك.') +
    '<div class="tabs no-print">' + Object.keys(VDPT).map(function (k) { return '<button class="' + (k === VDPD ? 'on' : '') + '" onclick="vDpDept(\'' + k + '\')">' + DEPT_AR[k] + '</button>'; }).join('') + '</div>', T = VDPT[VDPD];
  if (!V.dp) { V.dp = { wait: 1 }; vDpLoad(); }
  if (V.dp.err) { var er = V.dp.err; V.dp = null; return top + '<div class="alert err">' + esc(er) + '</div>' + vBtn('حاول تاني', 'render()', 'refresh'); }
  if (V.dp.wait) return top + '<section class="card"><div class="muted">بحمّل…</div></section>';
  var d = V.dp.d, n = Object.keys(V.dp.ch).length, ex = d.exc.filter(function (x) { return !x.over; });
  var col = function (role, t) {
    return vSec(t, d.cat.map(function (c) {
      var r = vDpRow(role, c.key), q = '\'' + role + '\',\'' + c.key + '\'', opts = vDpOpts(c);
      return vPRow(esc(c.name), esc(c.note), vLvSel('dp_' + role + '_' + c.key.replace('.', '_'), r.l, opts, 'vDpSet(' + q + ',+this.value,null)') + (c.can_a ? vChk(r.a, 'vDpSet(' + q + ',null,this.checked)', 'يعتمد', !r.l) : ''));
    }).join(''));
  };
  var who = d.people.map(function (p) {
    var own = ex.filter(function (x) { return x.user === p.id; }).map(function (x) { return x.key; });
    return { c: ['<b class="nt">' + esc(p.n) + '</b><br><small class="muted">' + (p.sup ? 'عضو مجلس إدارة' : p.role === 'admin' ? 'المدير' : 'موظف') + (p.on ? '' : ' · موقوف') + '</small>'].concat(d.cat.map(function (c) { var v = p.v[c.key]; return vDpLv(c, v[0], v[1]) + (own.indexOf(c.key) >= 0 ? ' <small class="muted">(استثناء)</small>' : ''); })) };
  });
  return top + vSec('الحالة: ' + VDPM[d.mode][0], '<p class="muted" style="margin-top:0">' + (d.mode === 'new' ? T.on : VDPM[d.mode][1]) + '</p><div class="row">' + vBtn('قارن القديم بالجديد', 'vDpCheck()', 'swap') +
      (d.mode === 'new' ? vBtn('ارجع للنظام القديم', 'vDpMode(\'old\')', 'refresh') : vBtn('شغّل النظام الجديد', 'vDpCheck(1)', 'check', '')) + '</div>') +
    (n ? '<div class="alert warn" style="margin-bottom:12px">عندك ' + n + ' تغيير لسه ما اتحفظش. <span class="row" style="margin-top:8px">' + vBtn('راجع واحفظ', 'vDpReview()', 'check', '') + vBtn('إلغاء التغييرات', 'V.dp.ch={};vKeepY(function(){})', 'x') + '</span></div>' : '') +
    '<div class="vprg">' + col('admin', T.h) + col('employee', T.m) + '</div>' +
    '<p class="muted">' + T.note + '</p>' +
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
function vDpExK() { var c = vDpCat($('dx_k').value); $('dx_v').innerHTML = vLvSel('dx_l', vDpOpts(c).slice(-1)[0], vDpOpts(c), '') + (c.can_a ? '<label class="vchk"><input type="checkbox" id="dx_a"><span>يعتمد</span></label>' : ''); }
function vDpExOk() {
  var r = $('dx_r').value.trim(), l = +$('dx_l').value, a = !!($('dx_a') && $('dx_a').checked), bad = r.length < 3 ? 'اكتب السبب الأول.' : a && !l ? 'الاعتماد محتاج إنه يشوف على الأقل.' : '';
  if (bad) { $('v_err').innerHTML = '<div class="alert err">' + bad + '</div>'; return; }
  var ch = [{ user: $('dx_u').value, key: $('dx_k').value, l: l, a: a, reason: r, until: $('dx_d').value }]; vClose(); vDpAsk(ch);
}
/** المقارنة: القواعد القديمة قصاد الجدول لكل الحسابات. on = بعدها يسأل على التشغيل. */
function vDpCheck(on) {
  if (on && vDpBusy()) return;
  vDpRpc('perm_check', { d: VDPD }, function (r) {
    var l = r.l; V.dp.h = r.h;
    vModal('القديم قصاد الجديد', l.length ? '<div class="alert warn">' + l.length + ' فرق بين القواعد القديمة والجدول:</div>' + vTable(['الاسم', 'الشغل', 'القديم', 'الجديد'], l.map(function (x) { return { c: ['<b class="nt">' + esc(x.n) + '</b>', esc(x.what), x.old ? 'أيوه' : 'لأ', x.new ? 'أيوه' : 'لأ'] }; })) : '<div class="alert ok">مفيش أي فرق: كل حساب يقدر يعمل نفس اللي بيعمله النهارده.</div>',
      on ? '<button class="btn" onclick="vClose();vDpSet1(\'new\')">' + ic('check') + '<span>شغّل النظام الجديد</span></button>' : V.dp.d.mode === 'old' ? '<button class="btn" onclick="vClose();vDpSet1(\'compare\')"><span>خلّيها على وضع المقارنة</span></button>' : '');
  });
}
function vDpMode(m) { if (vDpBusy()) return; askBox({ icon: 'refresh', title: 'ترجع للنظام القديم؟', text: VDPT[VDPD].old, ok: 'ارجع', cancel: 'إلغاء' }).then(function (y) { if (y) vDpSet1(m); }); }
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
  openProject = function (id, mode) { if (!vDocOk(id) || (mode || S.mode) === 'before' && !vR.tab(id, 'photos')) return toast('توثيق المشروع ده مش من صلاحيتك.', 3500); return open0(id, mode); };
})();
