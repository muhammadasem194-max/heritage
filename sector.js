/**
 * الإدارة الهندسية (قسم التراث والقسم المعماري) وقطاع المشروعات (المشروعات، والأقسام، والمكتب الفني لكل مشروع)،
 * وتعيين الموظفين على المشروعات (من الموارد البشرية: Super Admin ورئيس القطاع بس).
 * القواعد الحقيقية على السيرفر (supabase/phase3_sector.sql و driveOp_ في Code.gs) — الواجهة بتعرض بس.
 */
var SECTIONS = [
  { id: 'restoration', ic: '🏛', view: 'restoration' },
  { id: 'siteeng', ic: '👷', view: 'siteeng' },
  { id: 'techoffice', ic: '🗺', view: 'techoffice' }
];
var SEC = { people: null, open: {}, err: '', fresh: false }; // fresh: بياناتي (مشروعاتي وعدّاد الرسايل) لسه متحدّثة

function inSector(d) { return d === 'projects' || SECTIONS.some(function (s) { return s.id === d; }); }
/** الإدارة الهندسية أو قسم من أقسامها. */
function isEng(d) { return d === 'engineering' || d === 'eng_heritage' || d === 'eng_arch' || d === 'eng_tender'; }
/** قسم ليه شغل على المشروعات: القطاع، أو الإدارة الهندسية. */
function onProjects(d) { return isEng(d) || inSector(d); }
/** من موظفين القطاع أو الإدارة الهندسية (أو Super Admin)؟ */
function sectorMember() { return SB.signedIn() && (isSuper() || !!(PROF && PROF.status === 'active' && PROF.departments.some(function (d) { return onProjects(d.id); }))); }
/** يدخل الإدارة الهندسية؟ موظفينها والـ Super Admin، ودخول جوجل بتاع الإدارة. موظفين القطاع لأ. */
function canEng() {
  return canDept('docs');
}
/** يسجّل في التوثيق قبل الأعمال للمشروع ده: عضو مجلس الإدارة، ورئيس الإدارة الهندسية، واللي رئيس الإدارة الهندسية اختارهم للمشروع (قسم التراث أو المكتب الفني بالموقع). الباقي يشوف بس. */
function canBefore(pid) {
  if (!SB.signedIn()) return false; // دخول جوجل من غير إيميل الشركة: قراءة بس
  if (isSuper() || adminDepts().indexOf('engineering') >= 0) return true;
  return !!pid && typeof vDb === 'function' && ((vDb().bwrm || {})[pid] || []).indexOf(PROF && PROF.id) >= 0;
}
/** خانة «التكويد والمساقط»: موظفين الإدارة الهندسية كلهم (التراث والمعماري ورئيس الإدارة) ومجلس الإدارة بس. الباقي ما تظهرلهمش. */
function canCode() {
  if (!SB.signedIn()) return false; // دخول جوجل من غير إيميل الشركة: قراءة بس
  return ['engineering', 'eng_heritage', 'eng_arch'].some(memberOf);
}
/** الشاشة دي تبع أنهي إدارة؟ (الحضور والإجازات والإشعارات لكل الموظفين، فمالهمش إدارة) */
function deptOf(v) { return v === 'docs' || v === 'heritage' || v === 'arch' ? 'docs' : v === 'projects' || v === 'teams' || v === 'prep' || inSector(v) ? 'projects' : v === 'hr' || v === 'workers' || HR_VIEWS[v] ? 'hr' : v === 'finance' || v === 'procurement' ? v : ''; }
var DEPT_LOCK = { docs: 'الإدارة الهندسية لموظفينها بس.', projects: 'قطاع المشروعات لموظفينه بس.', hr: 'إدارة الموارد البشرية لموظفينها بس.', finance: 'الإدارة المالية لموظفينها بس.', procurement: 'إدارة المشتريات لموظفينها بس.' };
/** كل حساب يفتح إدارته بس. الـ Super Admin ودخول جوجل بتاع الإدارة بيفتحوا الكل. */
function canDept(k) {
  if (!SB.signedIn() || Auth.hasDrive()) return canDocs() || k === 'hr' && !!(A.me && A.me.role === 'admin');
  if (k === 'hr' && A.me && A.me.role === 'admin') return true; // مدير في نظام الحضور نفسه
  if (k === 'projects' && PROF && PROF.status === 'active' && myProjs().length) return true; // متعيّن على مشروع وهو من إدارة تانية (الإدارة الهندسية مثلًا)
  return isSuper() || !!(PROF && PROF.status === 'active' && PROF.departments.some(function (d) { return k === 'docs' ? isEng(d.id) : k === 'projects' ? inSector(d.id) : d.id === k; }));
}
function deptLocked(v) { var k = deptOf(v); return !!k && signedIn() && !canDept(k); }
function sectorHead() { return isSuper() || adminDepts().indexOf('projects') >= 0; }
/** يعيّن على المشروعات: رئيس القطاع والـ Super Admin للكل، ومدير الإدارة لموظفين إدارته (can_assign في phase6_positions.sql). */
var ASSIGN_DEPTS = ['engineering', 'restoration', 'siteeng'];
function canProj() { return SB.signedIn() && (sectorHead() || adminDepts().some(function (d) { return ASSIGN_DEPTS.indexOf(d) >= 0; })); }
/** أسماء الموظفين بتظهر للمديرين بس (مدير قسم، أو مدير مشروع). */
function seesNames() { return isSuper() || adminDepts().some(onProjects) || !!(PROF && PROF.status === 'active' && (PROF.projects || []).some(function (p) { return p.role === 'manager'; })); }
/** يشوف كل المشروعات؟ (غيره بيشوف المتعيّن عليها بس). دخول جوجل بتاع الإدارة بيشوف الكل. */
function seesAllProjects() { return !SB.signedIn() || Auth.hasDrive() || !!(PROF && PROF.all_projects); }
/** يشوف كل المشروعات، حتى لو بيكتب في المتعيّن عليها بس (قسم الدراسات والعطاءات: view_projects من phase31). */
function viewsAllProjects() { return seesAllProjects() || !!(PROF && PROF.view_projects); }
/** يكتب في المشروع ده زي الإدارة الهندسية: كل المشروعات، أو قسم العطاءات في المتعيّن عليه بس. السيرفر (driveOp_) بيمنع الباقي. */
function writesProject(pid) { return seesAllProjects() || !techAll() && !!(PROF && PROF.view_projects) && myProjs().some(function (p) { return p.id === pid; }); }
/** مدير المشروع ده، أو حد بيشوف كل المشروعات (مدير، أو الإدارة الهندسية)؟ هو اللي بيجهّز المشروع والمقايسة والتكويد. موظف المكتب الفني ليه التوثيق والتقارير بس. */
function runsProject(pid) { return seesAllProjects() || !!(PROF && PROF.status === 'active' && (PROF.projects || []).some(function (p) { return p.id === pid && p.role === 'manager'; })); }
function projChip(p) { return p.building ? '<span class="chip code">' + esc(p.building) + '</span>' : '<span class="chip">لسه من غير توثيق</span>'; }
/** المشروعات بتيجي لوحدها من مواقع الشركة. دخول جوجل بتاع الإدارة لسه بيعمل المشروع بإيده. */
function newProjectHtml(phase) {
  if (!seesAllProjects()) return '';
  if (!useDriveServer()) return '<button class="btn block big" onclick="S.newPhase=\'' + phase + '\';S.newFor=null;S.view=\'new\';render()">+ مشروع جديد</button>';
  return '<div class="alert ok">المشروعات هي مواقع الشركة، وأي موقع جديد بيظهر هنا لوحده.' + (canDept('hr') && hrP('site') ? ' <button class="btn small" onclick="go(\'hrsites\')">مواقع الشركة</button>' : ' لو فيه مشروع ناقص، كلّم الموارد البشرية تضيف الموقع.') + '</div>';
}
function roleIn(u, dept) { var d = u.departments.filter(function (x) { return x.id === dept; })[0]; return d ? d.role : ''; }
function projRole(u, pid) { var x = u.projects.filter(function (y) { return y.id === pid; })[0]; return x ? x.role : ''; }
function secName(u) { return u.full_name || u.email; }
function secNames(list, none) { return list.length ? '<span class="nt">' + list.map(function (u) { return esc(secName(u)); }).join('، ') + '</span>' : '<span class="muted">' + (none || 'لسه ما اتحددش') + '</span>'; }

function secLoad() {
  return SB.rpc('sector_people').then(function (p) { SEC.people = p || []; SEC.err = ''; }, function (e) { if (/^AUTH:/.test(e.message)) throw e; SEC.people = []; SEC.err = e.message; });
}
/** يتأكد إن بيانات الفريق (للمديرين) والمشروعات اتحمّلت، وإلا يحمّلها ويرسم تاني. */
function secReady() {
  var jobs = [];
  if (seesNames() && !SEC.people) jobs.push(secLoad());
  if (SB.signedIn() && !SEC.fresh) jobs.push(loadProfile().then(function () { SEC.fresh = true; }));
  if (!S.projectsLoaded) jobs.push(api('listProjects').then(function (l) { S.projects = l; S.projectsLoaded = true; }));
  if (!jobs.length) return true;
  $('app').innerHTML = ''; busy();
  Promise.all(jobs).then(function () { done(); render(); }).catch(fail);
  return false;
}
function secRR() { var y = window.scrollY; render(); window.scrollTo(0, y); }
function secErr() { return SEC.err ? '<div class="alert err">' + esc(SEC.err) + '</div>' : ''; }
function secNoProjects() { return viewsAllProjects() ? 'لسه مفيش مشروعات.' : 'إنت لسه مش متعيّن على مشروع. كلّم رئيس القطاع.'; }

// ================= الإدارة الهندسية =================
function renderDocs() {
  var h = deptCard('heritage', '🏛', DEPT_AR.eng_heritage) + deptCard('arch', '📏', DEPT_AR.eng_arch) + deptCard('techoffice\',\'docs', '🗺', 'متابعة المكتب الفني');
  if (typeof tnShow === 'function' && tnShow()) h += deptCard('x:tenders', '📁', DEPT_AR.eng_tender, TNX.card);
  if (canProj()) h += deptCard('assign\',\'docs', '👥', 'التعيين على المشروعات');
  if (!useDriveServer()) h += '<div class="card"><h3>👥 مشاركة مع الفريق</h3><div class="muted">اكتب إيميل حد من الفريق، فيشوف كل المشاريع ويعدّل فيها من الآب على حسابه. ' +
    'لازم إيميله يكون متضاف في Google Cloud الأول.</div>' +
    '<div class="row" style="margin-top:8px"><input id="shareEmail" class="grow" type="email" dir="ltr" placeholder="name@example.com">' +
    '<button class="btn secondary" onclick="shareRoot()">شارك</button></div>' +
    '<div id="teamList" class="muted" style="margin-top:10px">بحمّل مين عنده صلاحية…</div></div>';
  $('app').innerHTML = h;
  if (!useDriveServer()) drawTeam();
}

// ================= قطاع المشروعات =================
function renderSector() {
  $('app').innerHTML = deptCard('teams', '📋', 'المشروعات') + '<div class="section-head">أقسام القطاع</div>' +
    SECTIONS.map(function (s) { return deptCard(s.view, s.ic, deptName(s.id)); }).join('') +
    (canLabor() || canCases() ? '<div class="section-head">متابعة الموقع</div>' : '') + (canLabor() ? deptCard('labor', '👷', 'العمالة اليومية', 'أسماء العمال الموجودين في كل موقع كل يوم.') : '') +
    (canCases() ? deptCard('safety\',\'projects', '🦺', 'المخالفات والجزاءات', 'مخالفات السيفتي بالصور، وجزاءات الموظفين والعمال.') : '') +
    (canProj() && !canDept('hr') ? '<div class="section-head">الموظفين</div>' + deptCard('assign', '👥', 'التعيين على المشروعات') : '');
}
/** المشروعات: كل واحد بيشوف مشروعاته، والمديرين بيشوفوا الفريق كمان. */
function renderTeams() {
  if (!secReady()) return;
  var h = '', names = seesNames();
  if (!S.projects.length) h += '<div class="empty">' + secNoProjects() + '</div>';
  S.projects.forEach(function (p) {
    h += '<div class="card"><div class="row"><h2 class="grow nt" style="margin:0">' + esc(p.name) + '</h2>' + projChip(p) + '</div>' +
      (p.site ? '<div class="muted nt">' + esc(p.site) + '</div>' : '');
    if (names) {
      var team = SEC.people.filter(function (u) { return projRole(u, p.id); }), rest = team.filter(function (u) { return projRole(u, p.id) !== 'manager'; });
      var mgr = team.filter(function (u) { return projRole(u, p.id) === 'manager'; });
      h += '<div style="margin-top:8px;font-size:14px"><div><span class="muted">مدير المشروع:</span> ' + secNames(mgr) + '</div>' +
        (mgr.length > 1 && sectorHead() || !mgr.length && canProj() ? '<div class="alert warn">' + (mgr.length ? 'المشروع ده عليه أكتر من مدير. اختار واحد بس.' : 'المشروع ده لسه مالوش مدير.') + ' <button class="btn small" onclick="go(\'assign\')">تحديد المدير</button></div>' : '');
      SECTIONS.map(function (s) { return s.id; }).concat('projects').forEach(function (d) {
        var ms = rest.filter(function (u) { return roleIn(u, d); });
        if (ms.length) h += '<div><span class="muted">' + deptName(d) + ':</span> ' + secNames(ms) + '</div>';
      });
      var out = rest.filter(function (u) { return !u.departments.some(function (d) { return inSector(d.id); }); }); // متعيّنين من بره القطاع
      if (out.length) h += '<div><span class="muted">' + deptName('engineering') + ':</span> ' + secNames(out) + '</div>';
      h += '</div>';
    }
    if (canProjRep(p.id)) h += '<button class="btn secondary block" style="margin-top:10px" onclick="openPrep(\'' + p.id + '\')">📊 <span>تقارير المشروع</span></button>';
    h += (laborRuns(p.id) ? '<button class="btn block" style="margin-top:10px" onclick="openLabor(\'' + p.id + '\')">👷 <span>تسجيل العمالة اليومية</span></button>' : '') +
      (canProjRep(p.id) || sfSafe().some(function (x) { return x.id === p.id; }) ? '<button class="btn secondary block" style="margin-top:10px" onclick="openSafety(\'' + p.id + '\',\'teams\')">🦺 <span>المخالفات والجزاءات</span></button>' : '') + chatBtn(p.id) + '</div>';
  });
  $('app').innerHTML = h + secErr();
}
/** إدارة الترميم والصيانة، وإدارة التنفيذ والإشراف: مشروعاتي، وموظفين القسم للمديرين. */
function renderSection(dept) {
  if (!secReady()) return;
  var h = '<h3 class="section-head">المشروعات</h3>' + (S.projects.length ? S.projects.map(function (p) {
    return '<div class="entry"><div class="row"><b class="grow nt">' + esc(p.name) + '</b>' + projChip(p) + '</div>' + chatBtn(p.id) + '</div>';
  }).join('') : '<div class="empty">' + secNoProjects() + '</div>');
  $('app').innerHTML = h + secStaffHtml(dept) + secErr();
}
function secStaffHtml(dept) {
  if (!seesNames()) return '';
  var all = SEC.people.filter(function (u) { return roleIn(u, dept); }), mgr = all.filter(function (u) { return roleIn(u, dept) === 'admin'; }), staff = all.filter(function (u) { return roleIn(u, dept) !== 'admin'; });
  return (mgr.length ? '<h3 class="section-head">مدير الإدارة</h3>' + mgr.map(secUserCard).join('') : '') +
    (staff.length ? '<h3 class="section-head">الموظفين (' + staff.length + ')</h3>' + staff.map(secUserCard).join('') : '');
}
function secUserCard(u) {
  return '<div class="entry"><b class="nt">' + esc(secName(u)) + '</b>' + titleChip(u.job_title) + '<div style="margin-top:4px">' + secProjChips(u) + '</div></div>';
}
function secProjChips(u) {
  return u.projects.length ? u.projects.map(function (p) { return '<span class="chip' + (p.role === 'manager' ? ' sel' : '') + '"><span class="nt">' + esc(p.name) + '</span>' + (p.role === 'manager' ? ' <span>(مدير المشروع)</span>' : '') + '</span>'; }).join('')
    : secNeedsProject(u) ? '<span class="chip stage-during">مش متعيّن على مشروع</span>' : '';
}
/** كل موظف في القطاع لازم يبقى على مشروع واحد على الأقل (ما عدا رئيس القطاع). */
function secNeedsProject(u) { return !u.projects.length && roleIn(u, 'projects') !== 'admin' && u.departments.some(function (d) { return inSector(d.id); }); }

// ================= المكتب الفني لكل مشروع (التوثيق أثناء الأعمال) =================
function renderTechOffice() {
  if (!secReady()) return;
  var names = seesNames(), h = newProjectHtml('during');
  if (!S.projects.length) h += '<div class="empty">' + secNoProjects() + '</div>';
  S.projects.forEach(function (p) {
    h += '<div class="card"><div class="row"><h2 class="grow nt" style="margin:0">' + esc(p.name) + '</h2>' + projChip(p) + '</div>';
    if (names) {
      h += '<div style="margin-top:6px;font-size:14px"><div><span class="muted">مدير المشروع:</span> ' + secNames(SEC.people.filter(function (u) { return projRole(u, p.id) === 'manager'; })) + '</div>' +
        '<div><span class="muted">مهندسين المكتب الفني:</span> ' + secNames(SEC.people.filter(function (u) { return roleIn(u, 'techoffice') && projRole(u, p.id) === 'member'; }), 'لسه محدش اتعيّن') + '</div></div>';
    }
    h += (p.during || runsProject(p.id) ? '<button class="btn block' + (p.during ? '' : ' ghost') + '" style="margin-top:10px" onclick="openProject(\'' + p.id + '\',\'during\')">🏗 <span>' + (p.during ? MODE_AR.during : 'بدء التوثيق أثناء الأعمال') + '</span></button>'
      : '<div class="muted" style="margin-top:8px">التوثيق لسه ما بدأش في المشروع ده. مدير المشروع هو اللي بيجهّزه.</div>') + chatBtn(p.id) + '</div>';
  });
  $('app').innerHTML = h + secErr();
}

// ================= الموارد البشرية ← تعيين الموظفين على المشروعات =================
function renderAssign() {
  if (!canProj()) { $('app').innerHTML = '<div class="empty">التعيين على المشروعات لرئيس القطاع ومديرين الإدارات بس.</div>'; return; }
  if (!secReady()) return;
  var list = SEC.people.filter(function (u) { return u.can_assign; }), free = list.filter(secNeedsProject);
  var h = free.length ? '<div class="alert warn">موظفين لسه مش متعيّنين على مشروع: <b>' + free.length + '</b></div>' : '';
  if (!list.length) h += '<div class="empty">' + (sectorHead() ? 'لسه مفيش موظفين في قطاع المشروعات.' : 'لسه مفيش موظفين في إدارتك.') + '</div>';
  free.concat(list.filter(function (u) { return !secNeedsProject(u); })).forEach(function (u) {
    var open = SEC.open[u.id];
    h += '<div class="entry"><div class="row"><div class="grow"><b class="nt">' + esc(secName(u)) + '</b>' + titleChip(u.job_title) + '<div class="muted">' + u.departments.map(function (d) { return '<span>' + deptName(d.id) + (d.role === 'admin' ? ' — ' + adminRole(d.id) : '') + '</span>'; }).join('، ') + '</div></div>' +
      '<button class="btn ghost small" onclick="SEC.open[\'' + u.id + '\']=!SEC.open[\'' + u.id + '\'];secRR()">' + (open ? 'قفل' : 'تعديل المشروعات') + '</button></div><div style="margin-top:4px">' + secProjChips(u) + '</div>';
    if (open) {
      h += '<div class="acc-box">' + (S.projects.length ? '<table>' + S.projects.map(function (p) {
        var r = projRole(u, p.id);
        return '<tr><td class="nt">' + esc(p.name) + '</td><td><select data-srch="0" onchange="secAssign(\'' + p.id + '\',\'' + u.id + '\',this.value||null)">' + [['', '—']].concat(vAsgOpts(), [['manager', 'مدير المشروع']]).map(function (o) {
          return '<option value="' + o[0] + '"' + (vAsgVal(r, u.id, p.id) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></td></tr>';
      }).join('') + '</table>' : '<div class="muted">لسه مفيش مشروعات.</div>') + '</div>';
    }
    h += '</div>';
  });
  $('app').innerHTML = h + secErr();
}
function secAssign(pid, uid, role) { projAssign(pid, uid, role, secRR); }
function projAssign(pid, uid, role, redraw) {
  var u0 = SEC.people.filter(function (u) { return u.id === uid; })[0], p = S.projects.filter(function (x) { return x.id === pid; })[0] || u0 && u0.projects.filter(function (x) { return x.id === pid; })[0];
  var old = role === 'manager' ? SEC.people.filter(function (u) { return u.id !== uid && projRole(u, pid) === 'manager'; }) : [];
  if (old.length && !sectorHead()) { alert('المشروع ليه مدير بالفعل. تبديله عند رئيس القطاع أو الـ Super Admin.'); return redraw(); }
  if (old.length && !confirm('المشروع ليه مدير واحد بس.\nالمدير الحالي: ' + old.map(secName).join('، ') + '\nهيبقى موظف في المشروع بدل مدير. تكمّل؟')) return redraw();
  busy('بحفظ…');
  SB.rpc('set_project_member', { p_project: pid, p_name: p ? p.name : '', target: uid, new_role: role })
    .then(function () { return Promise.all([secLoad(), loadProfile()]); })
    .then(function () { LB.projects = null; done(); toast('✔ اتحفظ', 2500); redraw(); })
    .catch(function (e) { done(); if (/^AUTH:/.test(e.message)) return fail(e); alert(e.message); redraw(); });
}
