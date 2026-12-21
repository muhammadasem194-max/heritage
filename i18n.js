// عربي / English: بيترجم النصوص اللي على الشاشة بس (مش البيانات ولا أسماء الفولدرات على الدرايف).
// الكود كله مكتوب بالعربي؛ لو اللغة إنجليزي، الملف ده بيبدّل النص المعروض بالترجمة.
(function () {
  var LANG = 'ar';
  try { LANG = localStorage.getItem('hc_lang') === 'en' ? 'en' : 'ar'; } catch (e) {}
  var I18N = window.I18N = {
    lang: LANG,
    toggle: function () {
      try { localStorage.setItem('hc_lang', LANG === 'en' ? 'ar' : 'en'); } catch (e) {}
      location.reload();
    },
    tr: function (s) { return s; }
  };
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('langBtn');
    if (b) { b.textContent = LANG === 'en' ? 'ع' : 'EN'; b.title = LANG === 'en' ? 'عربي' : 'English'; }
  });
  if (LANG !== 'en') return;

  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';

  var D = {
    'الوظيفة يحددها الـ Super Admin ومدير الموارد البشرية.': 'The position is set by the Super Admin and the HR manager.', 'الوظيفة يحددها الـ Super Admin أو مدير الموارد البشرية بس': 'Only the Super Admin or the HR manager can set the position', 'ما ينفعش تغيّر وظيفتك إنت. كلّم الـ Super Admin.': 'You cannot change your own position. Ask the Super Admin.', 'وظيفة الـ Super Admin يغيّرها Super Admin بس': 'Only a Super Admin can change a Super Admin\'s position',
    'المشاريع يحددها الـ Super Admin ورئيس القطاع ومدير إدارته.': 'Projects are set by the Super Admin, the sector director and their department manager.', 'المشروع ليه مدير بالفعل. تبديله عند رئيس القطاع أو الـ Super Admin.': 'This project already has a manager. Only the sector director or the Super Admin can replace them.',
    'التعيين على المشروعات لرئيس القطاع ومديرين الإدارات بس.': 'Project assignments are for the sector director and department managers only.', 'لسه مفيش موظفين في إدارتك.': 'There are no employees in your department yet.', 'مدير المشروع بيشوف التوثيق بس.': 'The project manager can only view the documentation.',
    'مدير المشروع بيسجّل العمالة ويوافق على إجازات فريقه في المشروع ده بس. بيشوف التوثيق من غير ما يعدّل فيه.': 'The project manager records labor and approves the team\'s leave for that project only. They view the documentation but cannot edit it.',
    'التعديل والحذف للي وثّق الشغل في نفس اليوم بس. بعد كده كلّم الإدارة الهندسية.': 'Only the person who recorded the work can edit or delete it, on the same day. After that, ask the engineering department.',
    // ===== نسخة 32: الشيت الشهري، وتقارير الشركة والمشروعات، ومسح طلب التسجيل =====
    'المخالفات والجزاءات': 'Violations & penalties', 'مخالفات السيفتي بالصور، وجزاءات الموظفين والعمال.': 'Safety violations with photos, and penalties for staff and workers.', 'مخالفات سيفتي مستنية موافقتك': 'Safety violations awaiting your approval', 'تسجيل مخالفة': 'Record violation', 'تسجيل جزاء': 'Record penalty', 'تسجيل مخالفة سيفتي': 'Record a safety violation',
    'مخالفات السيفتي': 'Safety violations', 'الجزاءات': 'Penalties', 'النوع': 'Type', 'مخالفة سيفتي': 'Safety violation', 'جزاء': 'Penalty', 'مستنية الموافقة': 'Awaiting approval', 'اتوافق عليها': 'Approved', 'اترفضت': 'Rejected', 'ملغي': 'Cancelled', 'مستنية موافقتك': 'Awaiting your approval', 'الباقي': 'Others', 'عليك': 'On you',
    'مفيش مخالفات ولا جزاءات في الشهر ده.': 'No violations or penalties this month.', 'سجّلها': 'Recorded by', 'وافق عليها': 'Approved by', 'رفضها': 'Rejected by', 'ألغاها': 'Cancelled by', 'الرد': 'Reply', 'رد أو سبب (اختياري)': 'Reply or reason (optional)', 'موافقة': 'Approve', 'رفض': 'Reject', 'الصور عند مدير المشروع': 'Photos are with the project manager',
    'أول ما توافق، المخالف هيوصله إشعار.': 'Once you approve, the person will be notified.', 'ده عامل مالوش حساب على التطبيق، فمش هيوصله إشعار. بلّغه في الموقع.': 'This worker has no app account, so no notification will be sent. Tell them on site.', 'تسجيل جزاء عليها': 'Record a penalty for it', 'سحب المخالفة': 'Withdraw violation',
    'مسؤول السيفتي في المشروع': 'Project safety officer', '— من غير مسؤول —': '— No officer —', 'المسؤول': 'Officer', 'بحمّل الموظفين…': 'Loading staff…', 'المسؤول بيصوّر المخالفات ويسجّلها، ومدير المشروع بيوافق عليها.': 'The officer photographs and records violations, and the project manager approves them.', 'مفيش موظفين متعيّنين على المشروع ده. عيّن موظف الأول من «التعيين على المشروعات».': 'No staff are assigned to this project. Assign someone first from "Project assignments".',
    'من غير مشروع (كل إداراتك)': 'No project (all your departments)', 'صور المخالفة': 'Violation photos', 'المسؤول عن المخالفة': 'Person responsible', 'الجزاء على مين؟': 'Who is the penalty for?', 'المخالفة': 'Violation', 'السبب': 'Reason', 'اكتبها، أو اختار من تحت': 'Type it, or choose below', 'اكتب السبب': 'Type the reason', 'الجزاء': 'Penalty',
    'تسجيل المخالفة': 'Record violation', 'هتتسجّل أول ما الصور تترفع.': 'It is recorded once the photos upload.', 'إنت مدير المشروع، فالمخالفة بتتعتمد على طول، ولو على موظف هيوصله إشعار.': 'You are the project manager, so the violation is approved right away. If it is on an employee, they will be notified.',
    'إنذار': 'Warning', 'خصم': 'Deduct', 'جنيه': 'EGP', 'خصم أيام': 'Deduct days', 'خصم مبلغ': 'Deduct amount', 'كام يوم؟': 'How many days?', 'المبلغ (جنيه)': 'Amount (EGP)', 'الخصم ما بينزلش في المرتب لوحده. الموارد البشرية بيوصلها إشعار وبتكتبه في «خصومات».': 'The deduction is not applied to payroll automatically. HR is notified and enters it under "Deductions".', 'تفاصيل (اختياري)': 'Details (optional)', 'إرسال لمدير المشروع': 'Send to the project manager', 'تسجيل الجزاء': 'Record penalty',
    'عمالة الموقع': 'Site labor', 'بحمّل الأسماء…': 'Loading names…', 'مفيش حد بالاسم ده.': 'No one by that name.', 'مفيش موظفين ولا عمالة متسجلين في المشروع ده.': 'No staff or labor are recorded for this project.', 'ابحث بالاسم علشان توصل للباقي.': 'Search by name to reach the rest.', 'بتترفع': 'Uploading', 'ما اتبعتتش': 'Not sent', 'هتوصل لمدير المشروع أول ما الصور تترفع.': 'It reaches the project manager once the photos upload.',
    'عدم ارتداء الخوذة': 'No helmet', 'عدم ارتداء حزام الأمان': 'No safety harness', 'عدم ارتداء حذاء السلامة': 'No safety shoes', 'عدم ارتداء السترة العاكسة': 'No reflective vest', 'شغل على سقالة غير آمنة': 'Working on unsafe scaffolding', 'شغل كهرباء من غير تأمين': 'Unsecured electrical work', 'عدم تأمين منطقة الشغل': 'Work area not secured', 'مخلفات أو خامات في ممرات الموقع': 'Debris or materials in walkways', 'تدخين في مكان ممنوع': 'Smoking in a prohibited area',
    'نص يوم': 'Half day', 'يوم عمل': 'Work days', 'لازم يوم كامل أو نص يوم أو سهرة. لو العامل ما حضرش، احذفه بـ ✕': 'Choose a full day, a half day or a night shift. If the worker was absent, remove them with ✕',
    'إدارة المشتريات': 'Procurement', 'إدارة المشتريات لموظفينها بس.': 'Procurement is for its own employees only.', 'قريبًا': 'Coming soon', 'المرتبات': 'Payroll', 'تقفيلة المرتبات': 'Payroll closing', 'المرتبات للـ Super Admin ومدير الموارد البشرية بس.': 'Payroll is for the Super Admin and the HR manager only.',
    'الشهر لسه ما خلصش. الأرقام دي مبدئية.': 'The month is not over. These figures are provisional.', 'بيانات الموظفين ما اتحمّلتش. حدّث الصفحة قبل ما تطبع.': 'Employee data did not load. Refresh before printing.', 'المرتب الشهري (جنيه)': 'Monthly salary (EGP)', 'مكافآت وبدلات الشهر ده': 'Bonuses and allowances this month', 'خصومات الشهر ده': 'Deductions this month', 'سلف الشهر ده': 'Advances this month',
    'المرتب بيمشي من الشهر ده ولقدّام، والشهور اللي فاتت ما بتتغيّرش.': 'The salary applies from this month onward. Earlier months do not change.', 'حفظ والتالي': 'Save and next', 'موظفين من غير مرتب متسجل': 'Employees with no salary recorded', 'إجمالي الأساسي': 'Total basic', 'إجمالي الصافي': 'Total net', 'الكشف المجمّع': 'Combined statement', 'ورقة لكل موظف': 'One sheet per employee', 'الكشف بيطلع للي ظاهرين في الفلتر بس.': 'The statement covers only the people shown by the filter.',
    'قواعد الحساب': 'Calculation rules', 'المرتب مقسوم على كام يوم': 'Salary divided by (days)', 'ساعة الإضافي بكام ساعة': 'Overtime hour counts as (hours)', 'ساعة العجز بكام ساعة': 'Shortage hour counts as (hours)', 'يوم الإجازة اللي اشتغله بكام يوم': 'Worked day off counts as (days)', 'القواعد بتمشي من الشهر ده ولقدّام. اكتب 0 علشان البند ما يتحسبش.': 'Rules apply from this month onward. Enter 0 to skip an item.', 'حفظ القواعد': 'Save rules',
    'الأساسي': 'Basic', 'الخصومات': 'Deductions', 'الإضافات': 'Additions', 'الصافي': 'Net', 'المرتب لسه ما اتسجّلش': 'Salary not recorded yet', 'دوس على اسم الموظف علشان تكتب مرتبه وتشوف ورقته.': 'Tap an employee name to enter the salary and see the sheet.', 'بحمّل المرتبات…': 'Loading payroll…', 'اكتب أرقام بس في خانات الفلوس.': 'Enter numbers only in the money fields.', 'اكتب رقم في كل خانة.': 'Enter a number in every field.',
    'العمال': 'Workers', 'الشركة': 'Company', 'أيام حضور': 'Days present',
    'كشفات الحضور والانصراف': 'Attendance sheets', 'إدارة ملفات الموظفين والعمالة': 'Employee and worker files', 'حضور اليوم': 'Today', 'الشيت الشهري': 'Monthly sheet', 'الشهر لسه ما خلصش. الحساب لحد آخر يوم خلص.': 'The month is not over. Totals run to the last finished day.',
    'اخصم الغياب من رصيد الإجازات': 'Deduct absence from the leave balance', 'الغياب من غير إجازة معتمدة بيتخصم من الرصيد، ولو الرصيد خلص بيتخصم من الراتب.': 'Absence without approved leave is deducted from the balance, then from salary once the balance runs out.',
    'القاعدة العامة: الغياب من غير إجازة معتمدة بيتخصم من الراتب.': 'General rule: absence without approved leave is deducted from salary.', 'القطاع أو الإدارة': 'Sector or department', 'كل المهن': 'All trades', 'النتيجة': 'Results',
    'طباعة / PDF للكل': 'Print / PDF for all', 'Excel للكل': 'Excel for all', 'رجوع للكل': 'Back to all', 'تسجيل الخصم في الأرصدة': 'Record the deduction in balances', 'سجّل خصم الأيام دي': 'Record these days',
    'الشيت بيعرض الخصم بس. لما تتأكد منه، سجّله علشان رصيد الموظفين ينقص فعلًا.': 'The sheet only shows the deduction. Once you have checked it, record it so balances actually go down.', 'بيانات الإدارات ما اتحمّلتش، فيومين السبت بتوع الإدارة الهندسية مش محسوبين. حدّث الصفحة قبل ما تطبع.': 'Department data did not load, so the two engineering Saturdays are not counted. Refresh before printing.',
    'المستهدف': 'Target', 'الفعلي': 'Actual', 'إضافي': 'Overtime', 'عجز': 'Shortage', 'من الرصيد': 'From balance', 'من الراتب': 'From salary', 'دوس على اسم الموظف علشان تشوف الشيت بتاعه.': 'Tap an employee name to see their sheet.', 'بجهّز الشيت…': 'Preparing the sheet…', 'بجهّز ملف Excel…': 'Preparing the Excel file…', 'الملف اتحمّل': 'File downloaded',
    'تسجّل خصم الغياب ده من رصيد الإجازات؟ هيتسجّل إجازة اعتيادية متوافق عليها لكل يوم، وتقدر تلغيها من «الإجازات».': 'Record this absence against the leave balance? An approved annual leave is recorded for each day, and you can cancel it from "Leave".', 'اتسجّل الخصم في الأرصدة': 'Deduction recorded', 'ما اتسجّلوش:': 'Not recorded:',
    'عدد ساعات العمل في اليوم': 'Working hours per day', 'مواعيد الشركة': 'Company hours', 'سيبه فاضي لو الموظف على مواعيد الشركة. اكتب رقم بس للحالات الاستثنائية، زي 8.': 'Leave empty for company hours. Enter a number only for exceptions, such as 8.', 'ساعات العمل لازم تكون رقم من 1 لـ 16': 'Working hours must be a number from 1 to 16',
    'مشروع العامل بيتعرف من كشوف العمالة في آخر 90 يوم.': 'A worker\'s project comes from the labor records of the last 90 days.', 'مفيش عامل بالبحث ده.': 'No worker matches this search.', 'مفيش موظف بالبحث ده.': 'No employee matches this search.',
    'تقرير الحضور': 'Attendance report', 'تقرير الشركة': 'Company report', 'تقرير المشروعات': 'Projects report', 'متعيّنين على مشروعات': 'assigned to projects', 'عامل اشتغلوا': 'workers on site', 'متوسط الحضور في اليوم': 'average present per day', 'موظف اتأخر': 'employees late', 'يوم غياب': 'absence days', 'يوم إجازة': 'leave days', 'مرات التأخير': 'Times late', 'أيام غياب': 'Absence days',
    'الموظف اللي في أكتر من إدارة بيتعد في كل واحدة.': 'An employee in several departments is counted in each.', 'الأكتر تأخيرًا': 'Most often late', 'الأكتر غيابًا': 'Most often absent', 'مفيش تأخير في الفترة دي.': 'Nobody was late in this period.', 'مفيش غياب في الفترة دي.': 'No absence in this period.', 'الموظفين المتعيّنين': 'Assigned employees', 'متوسط حضور الموظفين في اليوم': 'Average employees per day', 'موظفين اتأخروا': 'Employees late', 'متوسط العمال في اليوم': 'Average workers per day', 'أيام اتسجّلت عمالتها': 'Days with labor recorded',
    'حضروا في الموقع (أيام)': 'Present on site (days)', 'اتأخروا (مرات)': 'Late (times)', 'العمال (أيام)': 'Workers (days)', 'سهرات': 'Night shifts', 'مفيش موظفين ولا عمالة متسجلين هنا في الفترة دي.': 'No employees or workers recorded here in this period.', 'الحضور والتأخير محسوبين على الموقع اللي الموظف سجّل حضوره منه.': 'Attendance and lateness count for the site where the employee checked in.',
    'تقارير المشروع': 'Project reports', 'قوة العمل اليومية': 'Daily workforce', 'متابعة الأعمال': 'Works progress', 'تقرير قوة العمل اليومية': 'Daily workforce report', 'تقارير المشروع لمدير المشروع ورئيس القطاع بس.': 'Project reports are for the project manager and the sector director only.', 'لحد دلوقتي': 'so far', 'إجمالي قوة العمل': 'total workforce', 'موظف حاضر': 'employees present', 'موظف متعيّن': 'employees assigned',
    'الفئة': 'Category', 'المتعيّنين': 'Assigned', 'الحاضرين في الموقع': 'Present on site', 'مهندسين المكتب الفني': 'Technical office engineers', 'فريق الترميم': 'Restoration team', 'مهندسين الموقع': 'Site engineers', 'إدارة القطاع': 'Sector management', 'إدارات تانية': 'Other departments', 'حضروا من غير تعيين': 'Present but not assigned', 'ما سجّلش في الموقع': 'Not checked in on site', 'العدد': 'Count', 'الأسماء': 'Names', 'لسه محدش متعيّن على المشروع.': 'Nobody is assigned to this project yet.',
    'المشروع ده مش مربوط بموقع حضور، فالظاهر هو المتعيّنين بس.': 'This project is not linked to an attendance site, so only assigned people are shown.', 'حضور الموظفين ما اتحمّلش': 'Employee attendance did not load', 'العمالة ما اتحمّلتش': 'Labor did not load', 'عمالة اليوم ده لسه ما اتسجّلتش.': 'Labor for this day is not recorded yet.', 'التوثيق أثناء الأعمال لسه ما بدأش في المشروع ده. التقرير بيطلع منه أول ما يبدأ.': 'Documentation during works has not started for this project. The report will appear once it does.', 'بحمّل توثيق المشروع…': 'Loading project documentation…', 'بجهّز التقرير…': 'Preparing the report…', 'تقرير متابعة يومي': 'Daily progress report', 'يومي': 'Daily',
    'مسح الطلب': 'Delete request', 'مسح طلب التسجيل؟': 'Delete this sign-up request?', 'الطلب هيتمسح نهائي ومش هيرجع، وصاحبه يقدر يسجّل من جديد بنفس الإيميل.': 'The request will be permanently deleted. Its owner can sign up again with the same email.', 'الطلب اتمسح': 'Request deleted', 'مسح طلبات التسجيل للـ Super Admin بس': 'Only the Super Admin can delete sign-up requests', 'الحساب ده اتفعّل قبل كده. تقدر توقفه بس.': 'This account was active before. You can only suspend it.',
    'تغيير رصيد موظف: من «إدارة ملفات الموظفين والعمالة» اضغط على اسمه.': 'To change a balance: open "Employee and worker files" and tap the name.', 'إنت مدير: لو عايز تسجّل حضورك إنت كمان، ضيف نفسك من «إدارة ملفات الموظفين والعمالة».': 'You are a manager: to record your own attendance too, add yourself from "Employee and worker files".', 'مفيش موظفين لسه — ضيفهم من «إدارة ملفات الموظفين والعمالة».': 'No employees yet — add them from "Employee and worker files".',
    'الاعتيادي والعارضة بيتخصموا من نفس الرصيد. المرضي وبدون أجر ما بيتخصموش. تقدر تدّي موظف رصيد مختلف من «إدارة ملفات الموظفين والعمالة».': 'Annual and casual leave come from the same balance. Sick and unpaid leave do not. You can give an employee a different balance from "Employee and worker files".',
    // ===== نسخة 30: صور الرفع، ومسؤول العمالة وقايمة عمال الشركة =====
    'السيرفر عليه زحمة. بعيد المحاولة لوحدي، ما تقفلش التطبيق…': 'The server is busy. Retrying automatically, keep the app open…', 'السيرفر عليه زحمة دلوقتي، وما اتسجّلش حاجة. جرّب تاني بعد نص دقيقة.': 'The server is busy and nothing was recorded. Try again in half a minute.',
    'منشورات الشركة': 'Company posts', '📢 منشور جديد': '📢 New post', 'منشور جديد': 'New post', 'تعديل المنشور': 'Edit post', 'مفيش منشورات لسه.': 'No posts yet.', 'المنشورات لحسابات إيميلات الشركة.': 'Posts are for company email accounts.',
    '✔ قريته': '✔ Mark as read', 'قراه': 'Read by', 'لسه ما قراهوش': 'Not read yet', 'مهم': 'Important', 'انتهى': 'Ended', 'اتعدّل': 'Edited', 'إجازة رسمية': 'Official holiday', 'اشتغل في إجازة رسمية': 'Worked on an official holiday', 'النهارده إجازة رسمية': 'Today is an official holiday',
    'العنوان': 'Title', 'النص': 'Text', 'مثلًا: إجازة عيد الفطر': 'e.g. Eid al-Fitr holiday', 'منشور مهم (يظهر الأول وبلون مميز)': 'Important post (shown first and highlighted)', 'ده إعلان إجازة رسمية': 'This announces an official holiday', 'من يوم': 'From', 'لحد يوم': 'To',
    'الأيام دي مش هتتحسب غياب في تقرير الحضور، ولا هتتخصم من رصيد الإجازات.': 'These days will not count as absence in the attendance report or be deducted from leave balances.', 'يختفي من الرئيسية بعد يوم (اختياري)': 'Hide from Home after (optional)',
    'لو سبته فاضي، هيفضل ظاهر لكل واحد لحد ما يدوس «قريته». والإجازة الرسمية بتختفي بعد ما تخلص.': 'If left empty, it stays visible to each person until they mark it as read. An official holiday disappears after it ends.', 'ابعت إشعار تاني للكل، ويظهر لهم كأنه جديد': 'Notify everyone again and show it as new',
    'مراجعة قبل النشر': 'Review before publishing', 'المنشور هيظهر كده': 'The post will look like this', 'هيوصل لكل الحسابات المفعّلة، وعددهم': 'It will reach all active accounts:', 'التعديل هيظهر للكل من غير إشعار جديد.': 'Everyone will see the edit, without a new notification.', '📢 نشر للكل': '📢 Publish to everyone', 'حفظ التعديل': 'Save edit', 'رجوع للتعديل': 'Back to editing',
    'بنشر…': 'Publishing…', '✔ المنشور اتنشر': '✔ Post published', '✔ التعديل اتحفظ': '✔ Edit saved', '✔ المنشور اتحذف': '✔ Post deleted', 'تحذف المنشور؟': 'Delete this post?', 'حذف المنشور': 'Delete post', 'هيختفي من عند الكل.': 'It will disappear for everyone.', 'هيختفي من عند الكل، وأيام الإجازة الرسمية هترجع أيام شغل عادية في تقرير الحضور.': 'It will disappear for everyone, and the holiday days will become normal work days in the attendance report.',
    'تلغي المنشور؟': 'Discard this post?', 'اللي كتبته هيتمسح.': 'What you wrote will be lost.', 'إلغاء المنشور': 'Discard post', 'أكمّل كتابة': 'Keep writing', 'فيه منشور لسه ما اتنشرش': 'There is an unpublished post', 'لو فتحت المنشور ده للتعديل، اللي كتبته هيتمسح.': 'Opening this post for editing will discard what you wrote.', 'افتح للتعديل': 'Open for editing',
    'اكتب عنوان المنشور': 'Enter the post title', 'اكتب نص المنشور': 'Enter the post text', 'اختار بداية ونهاية الإجازة الرسمية': 'Choose the holiday start and end', 'نهاية الإجازة قبل بدايتها': 'The holiday ends before it starts', 'تاريخ الانتهاء فات': 'The hide date has passed', 'الفترة دي كلها إجازات أسبوعية أو رسمية.': 'This whole period is weekends or official holidays.',
    'افتح الصورة': 'Open photo', 'دوس على أي صورة علشان تكبّرها. علامة ✓ يعني اترفعت.': 'Tap any photo to enlarge it. ✓ means it was uploaded.', 'الصور دي اترفعت خلاص': 'These photos have already been uploaded', 'الصورة مش موجودة على الموبايل': 'The photo is not on this phone',
    'مسؤول تسجيل العمالة': 'Labor recorder', 'إنت (مدير المشروع)': 'You (project manager)', 'تكليف موظف': 'Assign someone', 'تغيير': 'Change', 'اختار من موظفين المشروع': 'Choose from the project staff', 'أنا بسجّل بنفسي (من غير تكليف)': 'I record it myself (no assignment)', 'حفظ التكليف': 'Save assignment',
    'التكليف لمرة واحدة، وبيفضل لنهاية المشروع أو لحد ما تغيّره. وإنت تقدر تسجّل وتعدّل في أي وقت.': 'You assign once. It stays until the project ends or you change it. You can still record and edit at any time.', 'مفيش موظفين متعيّنين على المشروع غيرك. التعيين عند رئيس القطاع أو مدير الإدارة.': 'No one else is assigned to this project. The sector or department manager assigns staff.',
    'اتكلّف، وهيوصله إشعار': 'Assigned. They will be notified', 'التسجيل بقى عليك إنت': 'You now record the labor', 'بقيت مسؤول تسجيل العمالة': 'You now record the daily labor', 'تسجيل العمالة مابقاش عليك': 'You no longer record the labor', 'مسؤول العمالة اتشال من المشروع. اختار غيره.': 'The labor recorder was removed from the project. Choose someone else.',
    'إضافة عمال': 'Add workers', 'من قايمة الشركة': 'From company list', 'كتابة بالإيد': 'Type a name', 'اختار العمال': 'Choose workers', 'ابحث بالاسم أو المهنة': 'Search by name or trade', '🔍 ابحث بالاسم أو المهنة': '🔍 Search by name or trade', 'إضافة المختارين': 'Add selected', 'اتضافوا:': 'Added:', 'الاسم المكتوب بالإيد بيتسجّل في المشروع ده بس.': 'A typed name is saved in this project only.', 'اشتغلوا في المشروع قبل كده. دوس على اللي حضر:': 'Worked on this project before. Tap who is present:',
    'يوم كامل': 'Full day', 'سهرة': 'Night shift', 'عدد السهرات': 'Night shifts', 'لازم يوم كامل أو سهرة. لو العامل ما حضرش، احذفه بـ ✕': 'Choose a full day or a night shift. If the worker was absent, remove them with ✕', 'بحمّل القايمة…': 'Loading list…', 'قايمة العمال ما اتحمّلتش. اكتب الاسم بالإيد.': 'The worker list did not load. Type the name.',
    'قايمة الشركة لسه فاضية. الموارد البشرية هي اللي بترفعها. تقدر تكتب الأسماء بالإيد.': 'The company list is still empty. HR uploads it. You can type names.', 'مفيش عامل بالاسم ده. تقدر تكتبه بالإيد.': 'No worker with this name. You can type it.', 'كل العمال متضافين.': 'All workers are added.', 'تسجيل العمالة لمدير المشروع أو المسؤول اللي كلّفه بس.': 'Only the project manager or the person they assigned records labor.',
    'عمال الشركة': 'Company workers', 'القايمة اللي بيتختار منها في تسجيل العمالة.': 'The list used when recording labor.', 'رفع شيت العمال': 'Upload worker sheet', 'ملف Excel فيه عمود «الاسم»، ومعاه «المهنة» و«الكود» لو موجودين. الرفع بيضيف ويحدّث، وما بيمسحش حد.': 'An Excel file with a «الاسم» (name) column, plus «المهنة» (trade) and «الكود» (code) if available. Uploading adds and updates; it never deletes.',
    'اتقرا من الشيت': 'Read from the sheet', 'دول أول 5 أسماء للمراجعة.': 'These are the first 5 names to check.', 'حفظ في القايمة': 'Save to list', 'اختار ملف Excel': 'Choose Excel file', 'نموذج فاضي': 'Blank template', 'تعديل عامل': 'Edit worker', 'إضافة عامل': 'Add worker', 'الكود (اختياري)': 'Code (optional)', 'إيقاف': 'Deactivate', 'تشغيل': 'Activate', 'القايمة لسه فاضية.': 'The list is still empty.', 'مفيش عامل بالاسم ده.': 'No worker with this name.', 'ظاهر أول 100. ابحث بالاسم علشان توصل للباقي.': 'Showing the first 100. Search to find the rest.', 'اكتب اسم العامل': 'Enter the worker name', 'الاسم أو الكود ده متسجل لعامل تاني': 'This name or code belongs to another worker', 'بقرا الشيت…': 'Reading sheet…',
    // ===== نسخة 29: شاشة الدخول وكارت الموظف =====
    'الدخول بإيميل الشركة فقط': 'Sign in with your company email only', 'تسجيل الخروج': 'Sign out', 'خروج': 'Sign out', 'هتحتاج إيميل الشركة والباسورد علشان تدخل تاني.': 'You will need your company email and password to sign in again.',
    'صورة لسه ما اترفعتش. هتفضل محفوظة على الموبايل وتكمّل لما تدخل بنفس الحساب.': 'photos are not uploaded yet. They stay on this phone and continue when you sign in with the same account.',
    'الشركة الرائدة في ترميم التراث والتشكيل المعماري في مصر': 'Egypt\'s leading company in heritage restoration and architectural ornament',
    '✍ اكتب مسمى بإيدك…': '✍ Type a title…', 'اكتب المسمى الوظيفي': 'Type the job title', 'حفظ المسمى': 'Save title', 'رجوع للقايمة': 'Back to list', 'اكتب المسمى الأول': 'Type the title first',
    'بيانات الوظيفة': 'Job details', 'الإدارة التابع ليها': 'Department', 'صفته في الإدارة': 'Role in the department', 'شيله من الإدارة': 'Remove from department', 'إدارة أو قسم تاني': 'Another department', 'اختار الإدارة أو القسم': 'Choose the department',
    'تاريخ التعيين': 'Hire date', 'كود الموظف': 'Employee code', 'حفظ التاريخ والكود': 'Save date and code', 'المشروع التابع ليه': 'Assigned project', 'اسم المشروع': 'Project name', 'دوره في المشروع': 'Role in the project', '+ مشروع تاني': '+ Another project', 'اختار المشروع': 'Choose the project',
    'بيانات الموظف يكتبها الـ Super Admin أو مدير الموارد البشرية بس': 'Only the Super Admin or the HR manager can edit employee details', 'تاريخ التعيين مش مظبوط': 'The hire date is not valid', 'الكود ده متسجل للموظف:': 'This code is already used by:',
    'مهندس موقع': 'Site engineer', 'رئيس قطاع': 'Sector head', 'مدير إدارة': 'Department manager',
    // ===== نسخة 28: الوظيفة في الإدارة منفصلة عن المشاريع =====
    'الوظيفة والمشاريع': 'Position and projects', 'الوظيفة في الإدارة': 'Position in the department', 'صلاحيات على الإدارة وموظفينها. مالهاش علاقة بالمشاريع.': 'Authority over the department and its staff. Not related to projects.', 'صلاحيات خاصة': 'Special permissions',
    'إضافة إدارة أو قسم': 'Add a department', '+ إضافة إدارة أو قسم': '+ Add a department', 'المكتب الفني وقسم التراث والقسم المعماري بيتبعوا رئيس الإدارة الهندسية، فمالهمش مدير لوحدهم.': 'The technical office, heritage and architecture sections report to the engineering manager, so they have no manager of their own.', 'رئيس الإدارة الهندسية': 'Head of Engineering', 'مدير القسم': 'Section Manager', 'مدير قسم التراث': 'Heritage Section Manager', 'مدير القسم المعماري': 'Architecture Section Manager', 'قائد فريق توثيق تراث': 'Heritage Documentation Team Lead', 'قائد فريق معماري': 'Architecture Team Lead',
    'الوظيفة يحددها الـ Super Admin.': 'The position is set by the Super Admin.', 'المشاريع': 'Projects', 'مدير المشروع بيسجّل العمالة ويوافق على إجازات فريقه في المشروع ده بس. تقدر تعيّنه على أكتر من مشروع.': 'The project manager records labor and approves the team\'s leave for that project only. A person can be on more than one project.',
    'الحساب لازم يكون مفعّل الأول.': 'The account must be active first.', 'علشان يتعيّن على مشروع، لازم يكون في قطاع المشروعات أو الإدارة الهندسية. ضيفه للإدارة من فوق الأول.': 'To be assigned to a project, they must belong to the projects sector or engineering. Add them to the department above first.',
    'شيله من المشروع': 'Remove from project', 'الدور في المشروع': 'Role in the project', 'تعيين على مشروع': 'Assign to a project', '+ تعيين على مشروع': '+ Assign to a project', 'تعيين': 'Assign', 'اختار المشروع الأول.': 'Choose the project first.', 'قايمة المشروعات ما اتحمّلتش. افتح الصفحة تاني.': 'The project list did not load. Open the page again.',
    'الشخص ده لسه مالوش حساب مفعّل بإيميل الشركة، أو مش تابع لك.': 'This person has no active company account yet, or is not under your authority.', 'الصلاحية في نظام الحضور': 'Attendance system permission', 'بيانات الحضور والإجازات': 'Attendance and leave data', 'يحددهم الـ Super Admin ورئيس القطاع.': 'Set by the Super Admin and the sector director.',
    'بيتحفظ على طول. المسمى للتعريف بس، ومالوش صلاحيات.': 'Saved immediately. The title is a label only and grants no permissions.',
    // ===== نسخة 27: قفل تعديل التوثيق بعد يومه، وكل المشروعات في العمالة =====
    'التعديل والحذف للي وثّق الشغل في نفس اليوم بس. بعد كده كلّم مدير المشروع.': 'Only the person who recorded the work can edit or delete it, on the same day. After that, ask the project manager.', 'تقدر تعدّل أو تحذف لحد آخر النهارده بس.': 'You can edit or delete this until the end of today.', 'التعديل للي وثّق الشغل خلال أسبوع بس. بعد كده كلّم الإدارة الهندسية.': 'Only the person who recorded the work can edit it, within a week. After that, ask the engineering department.', 'الحذف للي وثّق الشغل في نفس اليوم بس. بعد كده كلّم الإدارة الهندسية.': 'Only the person who recorded the work can delete it, on the same day. After that, ask the engineering department.', 'تقدر تعدّل لمدة أسبوع من يوم التوثيق، وتحذف لحد آخر النهارده بس.': 'You can edit this for a week after recording it, and delete it until the end of today.', 'تقدر تعدّل لمدة أسبوع من يوم التوثيق. الحذف كان في نفس اليوم بس.': 'You can edit this for a week after recording it. Deleting was only possible on the same day.',
    'مدير المشروع هو اللي بيسجّل العمالة.': 'The project manager records the labor.', 'قايمة المشروعات ما اتحمّلتش كلها. افتح الصفحة تاني.': 'The project list did not fully load. Open the page again.',
    // ===== نسخة 26: الشكل الجديد، وهيكل المقايسة، والصور، والعمالة، والمسميات =====
    'الوضع الليلي': 'Dark mode', 'الوضع النهاري': 'Light mode', 'حسابي': 'My account', 'التصميم والتوثيق الفني': 'Design & technical documentation', 'المتابعة والتنفيذ': 'Follow-up & execution',
    'شؤون الموظفين': 'Staff affairs', 'المصروفات والمستحقات': 'Expenses & dues', 'الطلبات والأرصدة': 'Requests & balances', 'المستخدمون والأدوار': 'Users & roles', 'الحسابات': 'Accounts',
    'سجّل حضورك وانصرافك من موقعك': 'Check in and out from your site', 'فتح الحضور': 'Open attendance', 'لسه ما سجّلتش': 'Not checked in', 'حاضر': 'Checked in', 'انصرفت': 'Checked out', 'التنقل': 'Navigation',
    'مجموعة': 'group', 'بند متفرع': 'sub-items', 'كل المجموعات': 'All groups', 'فتح كل المجموعات': 'Open all groups', 'قفل الكل': 'Close all', 'البنود المتفرعة': 'Sub-items',
    '+ مجموعة رئيسية': '+ Main group', 'مجموعة رئيسية': 'Main group', 'مجموعة فرعية': 'Sub-group', 'مجموعة رئيسية جديدة': 'New main group', 'مجموعة فرعية جديدة': 'New sub-group', 'تعديل اسم المجموعة': 'Rename group', 'تعديل الاسم': 'Rename',
    'خليها مجموعة رئيسية': 'Make it a main group', 'دخّلها جوه المجموعة اللي قبلها': 'Move into the group above', 'المجموعة دي لسه فاضية.': 'This group is still empty.', 'بند جديد': 'New item',
    'نقل لمجموعة تانية': 'Move to another group', 'نقل البند لمجموعة تانية': 'Move item to another group', 'ابحث برقم البند أو جزء من الوصف': 'Search by item number or description', 'اكتب اسم المجموعة': 'Enter the group name',
    'مثال: مجموعة بنود الأعمال الاعتيادية': 'e.g. Ordinary works', 'مثال: بنود الفك والإزالة': 'e.g. Dismantling and removal', 'دي المجموعات زي ما هتظهر للمهندس. افتحها واتأكد قبل الاعتماد.': 'These are the groups as the engineer will see them. Open them and check before approving.',
    'رقم البند موجود قبل كده': 'This item number already exists', 'المقايسة اتغيّرت من جهاز تاني. حدّث الصفحة وجرّب تاني.': 'The BOQ was changed from another device. Refresh and try again.', 'المجموعة فيها بنود. انقلها أو احذفها الأول.': 'The group has items. Move them first.', 'مفيش مجموعة رئيسية قبلها تدخل جواها': 'There is no main group above it',
    'الصورة': 'Photo', 'فتح الصورة': 'Open photo', 'بحمّل الصورة…': 'Loading photo…', 'تنزيل الصورة': 'Download photo', 'رفع نسخة معدّلة': 'Upload edited version', 'عرض الأصل': 'Show original', 'عرض المعدّلة': 'Show edited', 'رجّع الأصل': 'Restore original', 'اتعدّلت بواسطة': 'Edited by', 'معدّلة': 'Edited',
    'الصورة اللي قبلها': 'Previous photo', 'الصورة اللي بعدها': 'Next photo', 'الصورة ما اتفتحتش': 'Could not open the photo', 'بنزّل الصورة…': 'Downloading…', 'برفع النسخة المعدّلة…': 'Uploading the edited version…', 'برجّع الأصل…': 'Restoring…',
    'النسخة المعدّلة اترفعت': 'Edited version uploaded', 'رجعت الصورة الأصلية': 'Original restored', 'اختار ملف صورة': 'Choose an image file',
    'ترفع الصورة دي مكان الصورة الحالية؟\nالصورة الأصلية هتفضل محفوظة وتقدر ترجّعها.': 'Replace the current photo with this one?\nThe original stays saved and can be restored.', 'ترفع الصورة دي مكان الصورة الحالية؟\nالنسخة القديمة بتفضل في سجل نسخ الدرايف 30 يوم.': 'Replace the current photo with this one?\nDrive keeps the old version for 30 days.',
    'ترجّع الصورة الأصلية؟\nالنسخة المعدّلة هتروح سلة مهملات الدرايف.': 'Restore the original photo?\nThe edited version goes to the Drive trash.', 'فيه توثيق جديد لسه ما اتحفظش. تسيبه وتفتح التعديل؟': 'There is an unsaved new entry. Leave it and open the edit?',
    'تعديل توثيق متسجّل': 'Edit a saved entry', 'الصور زي ما هي. عدّل البند أو المكان أو المرحلة أو الملاحظات واحفظ.': 'Photos stay as they are. Edit the item, place, stage or notes, then save.', 'إلغاء التعديل': 'Cancel edit', 'حفظ التعديل': 'Save changes', 'اتحفظ التعديل': 'Changes saved', 'بحفظ التعديل…': 'Saving changes…',
    'صور البند': 'Photos of item', 'عرض الكل': 'Show all', 'ابحث بالبند أو المكان أو التاريخ أو الاسم': 'Search by item, place, date or name', 'مفيش توثيق بالبحث ده.': 'No entries match.',
    'العمالة اليومية': 'Daily labor', 'تسجيل العمالة اليومية': 'Record daily labor', 'متابعة الموقع': 'Site follow-up', 'أسماء العمال الموجودين في كل موقع كل يوم.': 'Names of the workers on each site, every day.', 'مهمة النهارده: سجّل العمالة': 'Today\'s task: record labor', 'عمالة اليوم': 'Day sheet', 'كشف الشهر': 'Month sheet',
    'عمالة النهارده لسه ما اتسجّلتش.': 'Today\'s labor is not recorded yet.', 'اليوم ده ما اتسجّلتش عمالته.': 'Labor was not recorded on this day.', 'اتسجّلت': 'Recorded', 'الموجودين في الموقع': 'On site', 'دوس على اسم العامل اللي حضر:': 'Tap the workers who are present:', 'ضيف الكل': 'Add all', 'اسم العامل': 'Worker name', 'المهنة': 'Trade',
    'لسه مفيش أسماء.': 'No names yet.', 'حفظ العمالة': 'Save labor', 'مفيش عمالة في اليوم ده': 'No workers on this day', 'اتسجّل إن مفيش عمالة.': 'Recorded: no workers.', 'مفيش أسماء متسجلة.': 'No names recorded.', 'التسجيل والتعديل لآخر 7 أيام بس.': 'You can record and edit the last 7 days only.', 'اتحفظت العمالة': 'Labor saved', 'بحفظ العمالة…': 'Saving labor…', 'بحمّل العمالة…': 'Loading labor…', 'بحمّل الكشف…': 'Loading sheet…',
    'الاسم ده موجود في القايمة': 'This name is already listed', 'تسجّل إن مفيش عمالة في الموقع اليوم ده؟': 'Record that there were no workers on site this day?', 'فيه أسماء لسه ما اتحفظتش. تسيبها؟': 'Some names are not saved. Leave them?', 'يوم اتسجّل': 'days recorded', 'عامل': 'workers', 'يومية': 'man-days', 'العامل': 'Worker', 'عدد الأيام': 'Days', 'تحميل الكشف (Excel)': 'Download sheet (Excel)', 'مفيش عمالة متسجلة في الشهر ده.': 'No labor recorded this month.',
    'اليوم اللي قبله': 'Previous day', 'اليوم اللي بعده': 'Next day', 'تسجيل العمالة لمديرين المشروعات بس.': 'Labor recording is for project managers only.', 'لسه مفيش مشروعات ليها مدير مشروع. حدّد مدير لكل مشروع من «التعيين على المشروعات».': 'No project has a manager yet. Set one per project in “Project assignments”.',
    'المشروع ده عليه أكتر من مدير. اختار واحد بس.': 'This project has more than one manager. Choose one.', 'المشروع ده لسه مالوش مدير.': 'This project has no manager yet.', 'تحديد المدير': 'Set manager', 'المشروع ليه مدير واحد بس.': 'A project has one manager only.', 'المدير الحالي:': 'Current manager:', 'هيبقى موظف في المشروع بدل مدير. تكمّل؟': 'They will become a project member. Continue?', 'اتغيّر مدير المشروع': 'The project manager changed',
    'المسمى الوظيفي': 'Job title', '— من غير مسمى —': '— No title —', 'من غير مسمى': 'No title', 'مسمى تاني…': 'Other title…', 'مسمى تاني': 'Other title', 'اكتب المسمى الوظيفي:': 'Enter the job title:', 'اتحفظ المسمى الوظيفي': 'Job title saved', 'بيتحفظ على طول. المسمى للتعريف بس، والصلاحيات من الأقسام.': 'Saved right away. The title is a label only; permissions come from departments.', 'المسمى بيتكتب بعد ما الموظف يعمل حساب بإيميل الشركة.': 'The title can be set once they have a company-email account.',
    'أخصائي ترميم': 'Conservation specialist', 'مشرف ترميم': 'Restoration supervisor', 'مدير قسم الترميم': 'Restoration department manager', 'مهندس مشرف': 'Supervising engineer', 'مدير مشروعات': 'Projects manager', 'رئيس قطاع المشروعات': 'Head of Projects Sector', 'مهندس مكتب فني': 'Technical office engineer',
    'مرمم': 'Conservator', 'فني ترميم': 'Restoration technician', 'نجار': 'Carpenter', 'حداد': 'Blacksmith', 'بنّا': 'Mason', 'مبيّض': 'Plasterer', 'نقاش': 'Painter', 'نحّات': 'Sculptor', 'كهربائي': 'Electrician', 'سباك': 'Plumber',
    // ===== عام =====
    'المرمم المصري': 'Egyrestorer',
    'المرمم المصري — Egyrestorer': 'Egyrestorer',
    'المرمم المصري — الشركة الرائدة في ترميم التراث والتشكيل المعماري في مصر': 'Egyrestorer — Egypt\'s leading company in heritage restoration and architectural craftsmanship',
    'خبراء ترميم وصيانة التراث المعماري والحفاظ على المباني الأثرية': 'Experts in restoring and maintaining architectural heritage and conserving historic buildings',
    'المرمم المصري — رسالة تلقائية من نظام الحضور والإجازات': 'Egyrestorer — automatic message from the attendance and leave system',
    'رجوع': 'Back', 'دخول': 'Sign in', 'خروج': 'Sign out', 'القايمة': 'Menu', 'جاري التحميل': 'Loading',
    'الرئيسية': 'Home', 'الإعدادات': 'Settings', 'الإعداد': 'Setup', 'حفظ': 'Save', 'إضافة': 'Add', 'تحديث': 'Refresh',
    'إخفاء': 'Hide', 'قفل': 'Close', 'شارك': 'Share', 'معاينة': 'Preview', 'جديد': 'New', 'الكل': 'All', 'قريبًا': 'Coming soon',
    'نعم': 'Yes', 'لا': 'No', 'من': 'from', 'إلى': 'to', 'و': 'and', 'لـ': 'for', 'في': 'in', 'بواسطة': 'by',
    'حذف': 'Delete', 'تعديل': 'Edit', 'إيقاف': 'Suspend', 'تفعيل': 'Activate', 'رفض': 'Reject', 'موافقة': 'Approve',
    'اتحفظ': 'Saved', 'اتحذف': 'Deleted', 'اتحذفت': 'Deleted', 'اتاخد': 'used', 'اتوقف': 'Suspended', 'اتفعّل': 'Activated', 'اترفض': 'Rejected',
    'تسجيل الدخول': 'Sign in', 'تسجيل خروج': 'Sign out', 'تسجيل خروج من الآب': 'Sign out of the app',
    'تسجّل دخول دلوقتي': 'Sign in now', 'أهلًا': 'Hello', 'الإيميل': 'Email', 'الاسم': 'Name', 'الحالة': 'Status',
    'التاريخ': 'Date', 'الوقت': 'Time', 'الموقع': 'Site', 'المواقع': 'Sites', 'الجهاز': 'Device', 'النوع': 'Type',
    'الوصف': 'Description', 'الشرح': 'Description', 'السبب': 'Reason', 'السبب:': 'Reason:', 'الرد': 'Reply', 'ملاحظات': 'Notes',
    'القيمة': 'Value', 'الرقم': 'No.', 'الكود': 'Code', 'كود': 'Code', 'الأكواد': 'Codes', 'المرجع': 'Ref.', 'الفئة': 'Category',
    'الشهر': 'Month', 'الأيام': 'Days', 'يوم': 'day', 'يوم.': 'days.', 'الدقائق': 'Minutes', 'د': 'min', 'س': 'h',
    'النهارده': 'Today', 'آخر تحديث': 'Last updated', 'عرض أكتر': 'Show more', 'أخرى': 'Other', 'عام': 'General',
    'مدير': 'Manager', 'موظف': 'Employee', 'مستخدم تجريبي': 'Demo user', 'المالك': 'Owner', 'إنت': 'you',
    'نشط': 'Active', 'مفعّل': 'Active', 'موقوف': 'Suspended', 'معلّق': 'Pending', 'مستني': 'Pending', 'مستنية': 'Pending',
    'مستني الموافقة': 'Awaiting approval', 'مستنية الموافقة': 'Awaiting approval', 'مرفوض': 'Rejected', 'مرفوضة': 'Rejected',
    'ملغية': 'Cancelled', 'اتلغت': 'Cancelled', 'اترفضت': 'Rejected', 'اتوافق عليها': 'Approved',
    'السبت': 'Saturday', 'الأحد': 'Sunday', 'الاثنين': 'Monday', 'الثلاثاء': 'Tuesday', 'الأربعاء': 'Wednesday', 'الخميس': 'Thursday', 'الجمعة': 'Friday',
    'حصلت مشكلة': 'Something went wrong', 'حصلت مشكلة:': 'Something went wrong:',
    'مفيش اتصال بالإنترنت — اتأكد من الشبكة وجرّب تاني': 'No internet connection — check the network and try again',
    'مفيش اتصال بالنت. جرّب تاني.': 'No internet connection. Try again.',
    'مفيش اتصال بالنت، أو سيرفر الحضور مش بيرد. جرّب تاني.': 'No internet connection, or the attendance server is not responding. Try again.',
    'سيرفر الحضور رد برد غريب — جرّب تاني بعد شوية.': 'The attendance server sent an unexpected reply — try again shortly.',
    'جلسة الدخول انتهت. سجّل دخول تاني.': 'Your session has expired. Please sign in again.',
    'جلسة الدخول انتهت — سجّل دخول تاني': 'Your session has expired — please sign in again',
    'انتهت جلسة الدخول — سجّل دخول تاني': 'Your session has expired — please sign in again',
    'سجّل دخول الأول': 'Please sign in first',
    'الحساب ده مش موجود': 'This account does not exist',
    'الحساب ده مش موجود — سجّل دخول تاني': 'This account does not exist — please sign in again',
    'الدخول مش من تطبيق الشركة': 'This sign-in is not from the company app',
    'محتاج صلاحية الإيميل — سجّل دخول تاني': 'Email permission is needed — please sign in again',
    'رد تسجيل الدخول مش مطابق — جرّب تاني': 'Sign-in response did not match — try again',
    'ما تمش تسجيل الدخول:': 'Sign-in failed:',
    'سجّل دخول بحساب جوجل بتاعك علشان تكمّل.': 'Sign in with your Google account to continue.',
    'لسه مفيش Client ID في config.js': 'No Client ID in config.js yet',
    'دالة غير معروفة:': 'Unknown function:', 'طلب غير معروف:': 'Unknown request:', 'قرار غير معروف': 'Unknown decision',
    'بحفظ…': 'Saving…', 'بتحقّق…': 'Checking…', 'برفع': 'Uploading', 'سطر': 'line', 'صورة': 'photo', 'صور': 'photos',

    // ===== القايمة والأقسام =====
    'إدارة المشاريع': 'Project Management', 'إدارة الموارد البشرية': 'Human Resources', 'الموارد البشرية': 'Human Resources',
    'الإدارة المالية': 'Finance', 'الإدارة الهندسية': 'Engineering', 'الإدارات': 'Departments', 'الإدارة': 'Management',
    'الحضور والانصراف': 'Attendance', 'الحضور والانصراف — المرمم المصري': 'Attendance — Egyrestorer',
    'الحضور والانصراف — صور السيلفي': 'Attendance — selfie photos',
    'الحضور والانصراف، والإجازات.': 'Attendance and leave.',
    'الإجازات': 'Leave', 'الحسابات': 'Accounts', 'الحسابات والصلاحيات': 'Accounts & Permissions',
    'الأقسام والصلاحيات': 'Departments & Permissions', 'طلبات التسجيل': 'Sign-up requests',
    'التوثيق الفوتوغرافي والتكويد للمشاريع.': 'Photo documentation and coding for projects.',
    'التوثيق الفوتوغرافي قبل بدء الأعمال': 'Photo documentation before works',
    'التوثيق الفوتوغرافي أثناء الأعمال': 'Photo documentation during works',
    'التوثيق الفوتوغرافي للأعمال أثناء التنفيذ.': 'Photo documentation of works during execution.',
    'تسجيل الحضور في المواقع بصورة سيلفي وتحديد الموقع، وتقارير شهرية.': 'Site check-in with a selfie and location, plus monthly reports.',
    'طلب إجازة، وموافقة الإدارة، والأرصدة.': 'Leave requests, management approval and balances.',
    'موافقة الحسابات الجديدة، والأقسام، والصلاحيات.': 'Approve new accounts, departments and permissions.',
    'إدارة ملفات الموظفين': 'Employee files', 'في الموقع': 'On site', 'الإدارة دي بتفتح بإيميل الشركة. ادخل بيه مرة واحدة ومش هيتطلب منك تاني.': 'This department opens with your company email. Sign in once and you will not be asked again.', 'السيرفر مش قادر يتأكد من حسابك دلوقتي. إنت لسه داخل — جرّب تاني بعد شوية.': 'The server cannot verify your account right now. You are still signed in - try again shortly.', 'حضور النهارده': 'Today\'s attendance', 'مواقع الشركة': 'Company sites', 'موجود': 'on site', 'محدش سجّل حضور هنا.': 'Nobody has checked in here.', 'الصفحة دي لمديرين الموارد البشرية بس.': 'This page is for HR managers only.',
    'القسم ده لسه بيتجهّز، وهيتضاف قريبًا.': 'This section is still being prepared and will be added soon.',
    'Heritage Coding — مشاريع التكويد': 'Heritage Coding — coding projects',
    'الصفحة دي للإدارة بس.': 'This page is for management only.',
    'الصفحة دي لمديرين الإدارات بس.': 'This page is for department managers only.',
    'زيارة الموقع': 'Visit website',

    // ===== الدخول والحسابات =====
    'تسجيل دخول الإدارة': 'Management sign-in', 'دخول الإدارة بجوجل': 'Management sign-in with Google',
    'تسجيل دخول الموظفين': 'Employee sign-in', 'دخول الموظفين بجوجل': 'Employee sign-in with Google',
    'الدخول بإيميل الشركة': 'Sign in with company email', 'عندي حساب — دخول': 'I have an account — sign in',
    'حساب جديد': 'New account', 'نسيت الباسورد': 'Forgot password', 'باسورد جديد': 'New password', 'رجوع للدخول': 'Back to sign-in',
    'ادخل بإيميل الشركة (@': 'Sign in with your company email (@', 'اكتب إيميل الشركة (@': 'Enter your company email (@',
    'لازم إيميل الشركة (@': 'A company email is required (@',
    'اكتب إيميل الشركة، وهيوصلك لينك تعمل بيه باسورد جديد.': 'Enter your company email and you will receive a link to set a new password.',
    'ابعت اللينك': 'Send link', 'ابعت اللينك تاني': 'Resend link', 'ببعت اللينك…': 'Sending link…', 'اتبعت تاني': 'Sent again',
    'اكتب اسمك.': 'Enter your name.', 'اكتب الباسورد.': 'Enter your password.', 'اختار قسمك.': 'Choose your department.',
    'الإيميل مش مظبوط': 'Invalid email', 'الإيميل أو الباسورد غلط.': 'Wrong email or password.',
    'الإيميل ده متسجل قبل كده. ادخل بيه، أو استخدم «نسيت الباسورد».': 'This email is already registered. Sign in with it, or use "Forgot password".',
    'الباسورد ضعيف. لازم 8 حروف على الأقل.': 'Weak password. It must be at least 8 characters.',
    'الباسورد لازم 8 حروف على الأقل.': 'The password must be at least 8 characters.',
    'الباسوردين مش زي بعض.': 'The passwords do not match.',
    'الباسورد الجديد لازم يكون مختلف عن القديم.': 'The new password must be different from the old one.',
    'اتغيّر الباسورد': 'Password changed', 'إيميلك اتأكد': 'Your email is confirmed', 'حسابك اتفعّل': 'Your account is active',
    'اتبعت إيميلات كتير في وقت قصير. استنى شوية وجرّب تاني.': 'Too many emails were sent in a short time. Wait a bit and try again.',
    'محاولات كتير ورا بعض. استنى ربع ساعة وجرّب تاني.': 'Too many attempts. Wait 15 minutes and try again.',
    'اللينك ده انتهى أو اتستخدم قبل كده. اطلب لينك جديد.': 'This link has expired or was already used. Request a new one.',
    'اللينك صالح 24 ساعة. لو ما وصلكش، بُص في الـ Spam.': 'The link is valid for 24 hours. If it did not arrive, check Spam.',
    'لو الإيميل متسجل، هيوصلك لينك تغيير الباسورد.': 'If the email is registered, you will receive a password reset link.',
    'افتح إيميلك': 'Check your email', 'بعتنالك لينك تأكيد على': 'We sent a confirmation link to',
    'بعد التأكيد حسابك هيستنى موافقة مدير إدارتك، وهيوصلك إنه اتفعّل لما تدخل.': 'After confirming, your account waits for your department manager\'s approval; you will see it is active when you sign in.',
    'الحساب بيشتغل بعد ما تأكّد إيميلك ومدير إدارتك يوافق.': 'The account works once you confirm your email and your department manager approves.',
    'لسه ما أكّدتش إيميلك. افتح لينك التأكيد اللي وصلك على إيميل الشركة.': 'You have not confirmed your email yet. Open the confirmation link sent to your company email.',
    'لسه ما أكّدتش إيميلك. افتح لينك التأكيد اللي وصلك.': 'You have not confirmed your email yet. Open the confirmation link you received.',
    'حسابك قيد المراجعة.': 'Your account is under review.', 'حسابك لسه مش مفعّل.': 'Your account is not active yet.',
    'حسابك مش مفعّل لسه.': 'Your account is not active yet.',
    'حسابك مش مفعّل لسه — مستني موافقة الإدارة.': 'Your account is not active yet — awaiting management approval.',
    'حسابك موقوف. كلّم الإدارة.': 'Your account is suspended. Contact management.',
    'طلب الحساب اترفض. لو ده غلط، كلّم الإدارة.': 'Your account request was rejected. If this is a mistake, contact management.',
    'اتفعّل؟ تحقّق تاني': 'Activated? Check again',
    'لازم يوافق عليه الأول. هتقدر تستخدم الآب أول ما يتفعّل.': 'must approve it first. You can use the app once it is activated.',
    'مدير إدارتك (': 'Your department manager (',
    // ===== نسخة 22 =====
    'لسه من غير توثيق': 'No documentation yet', 'تجهيز المشروع': 'Set up project', 'تجهيز المشروع للتوثيق': 'Set up the project for documentation',
    'المشروعات هي مواقع الشركة، وأي موقع جديد بيظهر هنا لوحده.': 'Projects are the company sites; any new site appears here automatically.',
    'لو فيه مشروع ناقص، كلّم الموارد البشرية تضيف الموقع.': 'If a project is missing, ask HR to add the site.',
    'افتح المشروع علشان تبدأ التوثيق أو تكمّله.': 'Open a project to start or continue its documentation.',
    'المشروع جاي من مواقع الشركة. حدّد كود المبنى والأدوار مرة واحدة، وبعدها الفريق يبدأ التوثيق.': 'This project comes from the company sites. Set the building code and levels once, then the team can start documenting.',
    'المشروع ده لسه ما اتجهّزش للتوثيق. مدير المشروع هو اللي بيجهّزه.': 'This project is not set up for documentation yet. The project manager sets it up.',
    'التوثيق لسه ما بدأش في المشروع ده. مدير المشروع هو اللي بيجهّزه.': 'Documentation has not started on this project yet. The project manager sets it up.',
    'المقايسة لسه ما اترفعتش، والتوثيق بيبدأ بعدها. كلّم مدير المشروع.': 'The BOQ is not uploaded yet, and documentation starts after it. Contact the project manager.',
    'مشروع التوثيق المربوط بالموقع': 'Documentation project linked to this site', 'مشروع جديد باسم الموقع': 'New project with the site name', 'تلقائي: باسم الموقع': 'Automatic: by site name',
    'كل موقع هنا بيبقى مشروع لوحده في التطبيق. غيّر الربط بس لو الموقع ليه توثيق قديم متسجل باسم مختلف.': 'Every site here becomes a project in the app automatically. Change the link only if the site has older documentation under a different name.',
    'بيتحمّل…': 'Loading…', 'مش متاح دلوقتي': 'Not available now',
    'ابحث باسم الموظف': 'Search by employee name', 'كل الإدارات': 'All departments', 'كل المشروعات': 'All projects', 'الإدارة': 'Department', 'المشروع': 'Project',
    'مفيش موظف بالاسم ده.': 'No employee with this name.', 'مفيش موظف بالبحث ده.': 'No employee matches this search.', 'الموظفين (': 'Employees (',
    'حسابات مش في قايمة الحضور (': 'Accounts not in the attendance list (', 'الحساب بيدخل القايمة لوحده أول ما يتفعّل.': 'An account joins the list automatically once it is activated.',
    'فتح الحسابات والصلاحيات': 'Open accounts and permissions', 'معفي من البصمة': 'Exempt from check-in', 'هيظهر بعد التحديث': 'Will appear after refresh',
    'تغيير رصيد موظف: من «إدارة ملفات الموظفين» اضغط على اسمه.': 'To change a balance: open "Employee files" and tap the name.',
    'تقرير الحضور والانصراف': 'Attendance report', 'من يوم': 'From', 'إلى يوم': 'To', 'الشهر ده': 'This month', 'الشهر اللي فات': 'Last month', 'آخر 7 أيام': 'Last 7 days',
    'تحميل التقرير (Excel)': 'Download report (Excel)', 'التقرير اتحمّل': 'Report downloaded', 'عدد الأيام:': 'Number of days:',
    'اعرض تفاصيل كل يوم على الشاشة (ملف Excel فيه التفاصيل دايمًا)': 'Show daily details on screen (the Excel file always has them)',
    'اختار تاريخ البداية والنهاية': 'Choose the start and end dates', 'تاريخ النهاية قبل البداية': 'The end date is before the start', 'الفترة دي لسه ما جاتش': 'This period has not come yet', 'أقصى فترة للتقرير سنة واحدة': 'The longest report period is one year',
    'برفع الصور في الخلفية': 'Uploading photos in the background', 'كل الصور اترفعت': 'All photos uploaded', 'بحفظ التوثيق': 'Saving documentation',
    'النت ضعيف أو مقطوع. الصور محفوظة وهتترفع لوحدها': 'Weak or no internet. Photos are saved and will upload automatically',
    'فيه صور ما اترفعتش': 'Some photos were not uploaded', 'دوس هنا': 'Tap here', 'سجّل دخول علشان الصور تكمّل رفع': 'Sign in so the photos finish uploading',
    'الصور اللي بتترفع': 'Photos being uploaded', 'جرّب تاني': 'Try again', 'مفيش صور مستنية الرفع.': 'No photos waiting.',
    'كمّل شغلك عادي. الرفع بيمشي طول ما التطبيق مفتوح، ولو قفلته هيكمّل لما تفتحه تاني.': 'Keep working. Uploading runs while the app is open; if you close it, it continues when you open it again.',
    'تحذف الصور دي؟ مش هتترفع على الدرايف.': 'Delete these photos? They will not be uploaded to Drive.',
    'صورة بتترفع': 'photos uploading', 'بيترفع': 'Uploading', 'ما اترفعش': 'Not uploaded', 'ثانية واحدة، الصور بتتجهّز.': 'One second, photos are being prepared.', 'بحفظ العنصر…': 'Saving element…', 'عنصر معلّق': 'Pending element',
    'اتحفظ، والصور بتترفع في الخلفية. كمّل تصوير.': 'Saved; photos are uploading in the background. Keep shooting.',
    'صورة لسه ما اترفعتش. هتفضل محفوظة على الموبايل وتكمّل لما تدخل بنفس الحساب.': 'photos are not uploaded yet. They stay saved on the phone and continue when you sign in with the same account.',
    'فراغ تاني': 'Other space', 'الفراغ:': 'Space:', 'العنصر:': 'Element:', 'عنصر تاني': 'Other element', 'حائط': 'Wall', 'الدور': 'Level',
    'العنصر المعماري (اختياري — لو مختارتش هيتسجل على الفراغ كله)': 'Architectural element (optional — otherwise it is recorded on the whole space)',
    'أو نوع العنصر، لو مش متكوّد:': 'Or the element type, if it is not coded:',
    'اكتب اسم الفراغ، مثال: الصالة الرئيسية': 'Type the space name, e.g. main hall', 'اكتب اسم العنصر، مثال: كرنيش': 'Type the element name, e.g. cornice', 'رقم أو وصف العنصر (اختياري)، مثال: الشمالي': 'Element number or description (optional), e.g. northern',
    'اكتب اسم الفراغ المعماري اللي الصورة فيه': 'Type the architectural space the photo is in', 'اكتب اسم العنصر المعماري': 'Type the architectural element name',
    'مش معاك إيميل شركة لسه؟': 'No company email yet?',
    'ما اتسجلش: الإيميل لازم يكون إيميل الشركة، ولازم تختار قسم.': 'Not registered: the email must be a company email and you must choose a department.',
    'التجريبي: الحساب اتعمل واتأكد — ادخل بيه': 'Demo: the account was created and confirmed — sign in with it',
    'بعمل الحساب…': 'Creating account…', 'بسجّل دخولك…': 'Signing you in…', 'بحمّل حسابك…': 'Loading your account…',
    'بحمّل بياناتك…': 'Loading your data…', 'بحمّل بيانات الإدارة…': 'Loading management data…',
    'بحمّل الحسابات…': 'Loading accounts…', 'بحمّل الأقسام…': 'Loading departments…', 'بحمّل مين عنده صلاحية…': 'Loading who has access…',
    'القسم أو الأقسام اللي إنت تابع ليها:': 'Your department(s):',
    'مفيش حسابات.': 'No accounts.', 'مفيش حسابات مستنية موافقة.': 'No accounts awaiting approval.',
    'في طلبات مستنية الموافقة)': 'requests awaiting approval)',
    'لسه ما أكّدوش إيميلهم (': 'Have not confirmed their email yet (', 'ما أكّدش الإيميل': 'Email not confirmed',
    'الحساب ده مش مستني موافقة': 'This account is not awaiting approval', 'الحساب ده مش مفعّل': 'This account is not active',
    'الحساب ده مش من صلاحيتك': 'This account is outside your permissions', 'الحساب ده مش موقوف': 'This account is not suspended',
    'الحساب اتفعّل': 'Account activated', 'ترفض حساب': 'Reject the account of', 'توقف حساب': 'Suspend the account of',
    'Super Admin (كل الصلاحيات)': 'Super Admin (all permissions)', 'تدّي': 'Give',
    'الـ Super Admin بس': 'Super Admin only',
    'الـ Super Admin بس يقدر يعفي حد من البصمة': 'Only a Super Admin can exempt someone from check-in',
    'الـ Super Admin بس يقدر يغيّر الأقسام والصلاحيات': 'Only a Super Admin can change departments and permissions',
    'الـ Super Admin بس يقدر يغيّر حساب Super Admin': 'Only a Super Admin can change a Super Admin account',
    'لازم يفضل Super Admin واحد على الأقل': 'There must be at least one Super Admin',
    'ما ينفعش تشيل صلاحية الإدارة من نفسك.': 'You cannot remove management permission from yourself.',
    'عنوان قسم': 'Department title', 'كل الأقسام': 'All departments',

    // ===== المشاريع والتوثيق =====
    'مشروع': 'Project', 'مشروع جديد': 'New project', 'المشروع': 'The project', 'بيانات المشروع': 'Project details',
    'اسم المشروع / المبنى': 'Project / building name', 'اكتب اسم المشروع': 'Enter the project name',
    'كود المبنى (بيتكتب في السجل فقط، مش في كود العنصر)': 'Building code (written in the register only, not in the element code)',
    'كود المبنى لازم يكون حروف إنجليزية وأرقام': 'The building code must be English letters and digits',
    'إنشاء المشروع والفولدرات': 'Create project and folders', 'بعمل فولدر المشروع على الدرايف…': 'Creating the project folder on Drive…',
    'بفتح المشروع…': 'Opening project…', 'ملف المشروع مش موجود': 'Project file not found',
    'لسه مفيش مشاريع. ابدأ بمشروع جديد وارفع المساقط.': 'No projects yet. Start a new project and upload the plans.',
    'لإنشاء مشروع جديد يُرجى التواصل مع الإدارة لتجهيز هيكل المشروع. يمكنك فقط إضافة المشروع وتحديد الاسم وكود المشروع وعدد الأدوار.': 'To create a new project, contact management to prepare the project structure. You can only add the project and set its name, code and number of levels.',
    'يُرجى الرجوع للإدارة قبل بداية أي مشروع جديد لتجهيز الأكواد الخاصة به — يُرجى التواصل مع الإدارة الهندسية.': 'Please check with management before starting any new project so its codes can be prepared — contact the Engineering Department.',
    'حذف المشروع': 'Delete project', 'حذف المشروع «': 'Delete project "', 'حذف المشروع للـ Super Admin بس.': 'Only a Super Admin can delete a project.',
    'اتحذف المشروع': 'Project deleted', 'بحذف المشروع…': 'Deleting project…',
    'للتأكيد اكتب اسم المشروع بالظبط:': 'To confirm, type the project name exactly:',
    'الاسم مش مطابق — ما اتحذفش حاجة.': 'The name does not match — nothing was deleted.',
    'كله بكل صوره وفولدراته؟': 'with all its photos and folders?',
    'فولدره ومساقطه هيروحوا سلة مهملات الدرايف (تقدر ترجّعهم خلال 30 يوم).': 'Its folder and plans will go to the Drive trash (you can restore them within 30 days).',
    'فولدر المشاريع الرئيسي مش بيتحذف.': 'The main projects folder cannot be deleted.',
    'الملف ده مش جوه فولدر المشاريع.': 'This file is not inside the projects folder.',
    'فولدر المشاريع لسه ما اتربطش بالسيرفر.': 'The projects folder is not linked to the server yet.',
    'لسه مفيش فولدر مشاريع.': 'No projects folder yet.',
    'الدرايف رفض الطلب:': 'Drive rejected the request:', 'الدرايف (': 'Drive (', 'عملية درايف غير معروفة:': 'Unknown Drive operation:',
    'الدرايف عن طريق السيرفر لحسابات الشركة بس.': 'Drive through the server is for company accounts only.',
    'فولدر الدرايف': 'Drive folder', 'فولدر الصور': 'Photos folder', 'السجل': 'Log',
    'مشاركة مع الفريق': 'Share with the team', 'بشارك فولدر المشاريع…': 'Sharing the projects folder…', 'اتشارك مع': 'Shared with',
    'اكتب إيميل حد من الفريق، فيشوف كل المشاريع ويعدّل فيها من الآب على حسابه.': 'Enter a team member\'s email so they can see and edit all projects from the app with their own account.',
    'اللي يقدروا يشوفوا المشاريع (': 'People who can see the projects (',
    'لازم إيميله يكون متضاف في Google Cloud الأول.': 'Their email must be added in Google Cloud first.',
    'أي إيميل مش في القايمة دي مش هيشوف المشاريع حتى لو متضاف في Google Cloud.': 'Any email not on this list will not see the projects, even if added in Google Cloud.',
    'مشاركة فولدر المشاريع بتتعمل من حساب جوجل بتاع الإدارة.': 'Sharing the projects folder is done from the management Google account.',
    'الإدارة وفريق التوثيق:': 'Management and documentation team:',
    'المشروعات لموظفين قطاع المشروعات بس. كلّم الإدارة تضيفك للقسم.': 'Projects are only for Projects Sector employees. Ask management to add you to a department.',
    'المشروعات لموظفين القطاع والإدارة الهندسية بس. لو إنت منهم، اطلب من الإدارة تضيفك للقسم من «الحسابات والصلاحيات». أو ادخل بحساب جوجل الإدارة:': 'Projects are only for Projects Sector employees. If you are one, ask management to add you from "Accounts & Permissions". Or sign in with the management Google account:',
    'المشروعات محتاجة «تسجيل دخول الإدارة» بحساب جوجل (Google Drive)، أو ادخل بإيميل الشركة لو إنت من موظفين القطاع أو الإدارة الهندسية.': 'Projects need "Management sign-in" with a Google account (Google Drive), or sign in with your company email if you are a Projects Sector employee.',
    'مراحل العمل': 'Work stages', 'مرحلة العمل': 'Work stage', 'قبل التنفيذ': 'Before works', 'أثناء التنفيذ': 'During works',
    'بعد التنفيذ': 'After works', 'أثناء الأعمال': 'During works', 'قبل الأعمال': 'Before works',
    'التوثيق أثناء الأعمال': 'documentation during works', 'نقل المشروع لمرحلة أثناء الأعمال': 'Move project to the during-works stage',
    'فتح التوثيق أثناء الأعمال': 'Open during-works documentation',
    'بجهّز فولدر التوثيق أثناء الأعمال…': 'Preparing the during-works documentation folder…',
    'المشروع لسه ما اتنقلش لمرحلة أثناء الأعمال': 'The project has not moved to the during-works stage yet',
    'مفيش مشاريع في مرحلة أثناء الأعمال لسه.': 'No projects in the during-works stage yet.',
    'افتح مشروع من «توثيق قبل الأعمال» ودوس «🏗 نقل لمرحلة أثناء الأعمال»، أو اعمل مشروع جديد.': 'Open a project from "Before works" and tap "🏗 Move to during works", or create a new project.',
    'المشروع ده «أثناء الأعمال» بس — ما يظهرش في قائمة «قبل الأعمال»': 'This project is "during works" only — hide it from the "before works" list',
    'المشروع مش هيظهر في «قبل الأعمال»': 'The project will not appear in "Before works"',
    'المشروع هيظهر في القائمتين': 'The project will appear in both lists',
    'المشروع ده للتوثيق أثناء الأعمال بس. التكويد بتاعه بيتعمل هنا: الصق رد Claude في كارت الاستيراد، وبعدها الفراغات والمسقط هيظهروا في التوثيق.': 'This project is for during-works documentation only. Its coding is done here: paste Claude\'s reply in the import card, then the spaces and plan will appear in documentation.',
    'التكويد ده نفسه بتاع «قبل الأعمال» — أي فراغ أو عنصر اتكود هناك موجود هنا تلقائي، وأي تعديل هنا بيظهر هناك.': 'This is the same coding as "Before works" — any space or element coded there is here automatically, and any change here shows there.',
    'مشروع «أثناء الأعمال» برضه بيستخدم نفس التكويد: الإدارة الهندسية بتستورده من خانة «التكويد والمساقط» في ملف المشروع.': 'A "during works" project uses the same coding: the engineering department imports it from the "Coding & plans" tab of the project.', 'التكويد والمساقط': 'Coding & plans', 'مختصر منطوق البند': 'Short item description', 'الكمية التعاقدية': 'Contract qty', 'الكمية الفعلية': 'Actual qty', 'الكمية المنفذة': 'Executed qty', 'الإنجاز من التعاقدي': 'Progress vs contract', 'الإنجاز من الفعلي': 'Progress vs actual', 'تحديث الكميات': 'Update quantities', 'الإنجاز حسب التعاقدية': 'Progress by contract qty', 'الإنجاز حسب الفعلية': 'Progress by actual qty', 'المنفذة ÷ الكمية التعاقدية': 'Executed ÷ contract qty', 'المنفذة ÷ الكمية الفعلية': 'Executed ÷ actual qty', '✔ الكميات اتحفظت': '✔ Quantities saved', '📐 التكويد والمساقط': '📐 Coding & plans', 'المساقط والتكويد': 'Plans & coding', 'مفيش فراغات معتمدة في الدور ده. الإدارة الهندسية بتضيفها من خانة «التكويد والمساقط».': 'No approved spaces on this level. The engineering department adds them from the "Coding & plans" tab.', 'مفيش عناصر متكودة في الفراغ ده. الإدارة الهندسية بتستورد التكويد من خانة «التكويد والمساقط».': 'No coded elements in this space. The engineering department imports the coding from the "Coding & plans" tab.', 'الصور حسب الفراغات': 'Photos by space', 'فتح صور قبل الأعمال': 'Open before-works photos',
    'التكويد والمسقط': 'Coding & plan',
    'لازم تختار الفراغ المعماري، والمشروع لسه مفيهوش تكويد.': 'You must choose the architectural space, and the project has no coding yet.',
    'استورد التكويد من تبويب «📐 التكويد والمسقط» الأول.': 'Import the coding from the "📐 Coding & plan" tab first.',
    'اختار الفراغ المعماري اللي الصورة فيه': 'Choose the architectural space the photo is in',

    // ===== المساقط والأدوار =====
    'المساقط': 'Plans', 'مسقط': 'Plan', '00 - المساقط': '00 - Plans', 'تبويب المساقط للإدارة والمكتب الفني.': 'The plans tab is for management and the technical office.',
    'ارفع المسقط الأفقي للدور ده: PDF أو صورة. ملفات DWG صدّرها PDF من الأوتوكاد الأول.': 'Upload the floor plan for this level: PDF or image. Export DWG files to PDF from AutoCAD first.',
    'ملفات الأوتوكاد مش بتتقري مباشرة. من AutoCAD اعمل Plot/Export للمسقط PDF وارفعه.': 'AutoCAD files cannot be read directly. In AutoCAD, Plot/Export the plan to PDF and upload it.',
    'حذف المسقط': 'Delete plan', 'حذف المسقط «': 'Delete plan "', 'اتحذف المسقط': 'Plan deleted', 'بحذف المسقط…': 'Deleting plan…',
    'الدور': 'Level', 'الأدوار': 'Levels', 'دور': 'level', 'الدور الأرضي': 'Ground floor', 'اسم الدور': 'Level name', 'اسم الدور:': 'Level name:',
    'رمز الدور بالإنجليزي (مثال FF):': 'Level code in English (e.g. FF):', 'رمز الدور بالإنجليزي:': 'Level code in English:',
    'رمز الدور بالإنجليزي: GF للأرضي، FF للأول، SF للتاني، B1 للبدروم… حسب نظام المشروع.': 'Level code in English: GF ground, FF first, SF second, B1 basement… per the project system.',
    'رمز الدور غير صالح': 'Invalid level code', 'رمز الدور غير صالح:': 'Invalid level code:',
    'رمز الدور لازم حروف إنجليزي وأرقام بس': 'The level code must be English letters and digits only',
    'رمز الدور لازم يكون حروف إنجليزية كبيرة وأرقام:': 'The level code must be capital English letters and digits:',
    'ضيف دور الأول.': 'Add a level first.', 'ضيف دور واحد على الأقل': 'Add at least one level',
    'فيه دور تاني بالرمز ده': 'Another level already uses this code', 'الدور موجود': 'The level exists', 'الدور مش موجود:': 'Level not found:',
    'اتعدّل الدور': 'Level updated', 'اتحذف الدور': 'Level deleted', 'حذف الدور': 'Delete level',
    'بعدّل الدور…': 'Updating level…', 'بحذف الدور…': 'Deleting level…',
    'الدور ده فيه فراغات متكودة، فرمزه مش هينفع يتغير (كل الأكواد مبنية عليه). تقدر تغيّر الاسم بس.': 'This level has coded spaces, so its code cannot change (all codes are built on it). You can change the name only.',
    'الدور ده فيه فراغات متكودة، فمش هينفع يتحذف. لو التكويد غلط، صلّحه واستورده تاني.': 'This level has coded spaces, so it cannot be deleted. If the coding is wrong, fix it and import it again.',
    'فيه فراغات متكودة، فمش هينفع يتحذف.': 'It has coded spaces, so it cannot be deleted.',
    'مش هيتغير لأن الدور فيه فراغات متكودة)': 'will not change because the level has coded spaces)',
    'ده آخر دور في المشروع — ضيف الدور الصح الأول وبعدين احذف ده.': 'This is the last level in the project — add the correct level first, then delete this one.',
    'لو الرمز أو الاسم غلط استخدم ✏ تعديل.': 'If the code or name is wrong, use ✏ Edit.',
    'التعديل ده هيغيّر الكود': 'This change will alter the code',
    '(الرمز': '(code',

    // ===== التكويد =====
    'الفراغ': 'Space', 'فراغ': 'Space', 'الزون': 'Zone', 'زون': 'Zone', 'المجاور': 'Adjacent', 'الاتجاه': 'Direction',
    'الاستخدام': 'Use', 'الخامة': 'Material', 'العنصر مش موجود': 'Element not found', 'سجل العناصر': 'Element register',
    'باب': 'Door', 'شباك': 'Window', 'سقف': 'Ceiling', 'أرضية': 'Floor', 'وجه حائط': 'Wall face',
    'D - الأبواب': 'D - Doors', 'W - الشبابيك': 'W - Windows', 'WL - الحوائط': 'WL - Walls', 'CL - الأسقف': 'CL - Ceilings', 'FL - الأرضيات': 'FL - Floors',
    'ضلف ثابتة': 'Fixed leaves', 'ضلف متحركة': 'Operable leaves', 'عدد الضلف': 'Number of leaves',
    'الضلف للأبواب والشبابيك بس': 'Leaves apply to doors and windows only',
    'يفتح داخل': 'Opens into', 'مطلوب تحديد الفراغ الذي يفتح الباب داخله': 'You must set the space the door opens into',
    'الفراغ اللي الباب بيفتح لجواه مش موجود:': 'The space the door opens into does not exist:',
    'الفراغ المجاور لازم يختلف عن الفراغ اللي الباب بيفتح لجواه': 'The adjacent space must differ from the space the door opens into',
    'الفراغ مش موجود في السجل:': 'Space not found in the register:', 'الزون مش موجودة:': 'Zone not found:',
    'متقسم لزونات — اختار الزون': 'Divided into zones — choose the zone',
    'مرقّمة — حدد رقم التكوين': 'Numbered — set the configuration number',
    'حرف الزون لازم يكون حرف إنجليزي واحد كبير': 'The zone letter must be one capital English letter',
    'رقم الفراغ لازم يبدأ من 1': 'The space number must start from 1',
    'نوع عنصر غير معروف:': 'Unknown element type:', 'الكود ده مستخدم قبل كده:': 'This code is already used:',
    'الكود غلط': 'Wrong code', 'الكود مش موجود في التكويد:': 'Code not found in the coding:',
    'فيه أرضية غير مرقّمة في': 'There is an unnumbered floor in', 'الأرضيات في': 'Floors in',
    'لو التكوينات متعددة لازم تحوّل الكود القديم لـ FL01 الأول': 'if there are multiple configurations, convert the old code to FL01 first',
    'محتاج مراجعة وجدول تحويل قبل كده': 'needs review and a conversion table first',
    'حدد رقم': 'Set the number', 'حدد نوع ال': 'Set the type of the',
    'الدفعة لمبنى': 'The batch is for building', 'الدفعة لازم يكون فيها rows': 'The batch must contain rows',
    'الـ id متكرر في الدفعة': 'Duplicate id in the batch', 'ملوش id': 'has no id',
    'الـ JSON فيه غلط:': 'The JSON has an error:', 'الـ JSON مش سليم:': 'Invalid JSON:', 'مش لاقي JSON في النص اللي لصقته': 'No JSON found in the pasted text',
    'poly لازم يكون 3 نقط أو أكتر بالشكل [[x,y],[x,y],…]': 'poly must be 3 or more points in the form [[x,y],[x,y],…]',
    'التحليل بيتعمل في مشروع Claude': 'The analysis is done in the Claude project',
    'التحليل بيتعمل في مشروع Claude — استورد النتيجة من كارت الاستيراد': 'The analysis is done in the Claude project — import the result from the import card',
    'الإحداثيات مش مظبوطة': 'The coordinates are not valid',

    // ===== التوثيق والصور =====
    'توثيق': 'Documentation', 'توثيقات': 'Documentation entries', 'توثيق جديد': 'New documentation',
    'تفاصيل التوثيق': 'Documentation details', 'سجل التوثيق (': 'Documentation log (', 'لسه مفيش توثيق.': 'No documentation yet.',
    'التوثيق مش موجود': 'Documentation not found', 'حذف التوثيق ده؟': 'Delete this documentation entry?', 'بحذف التوثيق…': 'Deleting documentation…',
    'الموقع والتصوير': 'Site & photos', 'صوّر صورة واحدة على الأقل': 'Take at least one photo',
    'حذف الصورة': 'Delete photo', 'حذف الصورة دي؟': 'Delete this photo?', 'حذف الصورة دي من التوثيق؟': 'Delete this photo from the documentation entry?',
    '+ صور لنفس البند:': '+ Photos for the same item:', 'الصور بتتضاف لنفس التوثيق في الخلفية': 'Photos are being added to the same entry in the background',
    'التوثيق ده اتحذف، فالصور الجديدة ملهاش مكان': 'This entry was deleted, so the new photos have nowhere to go',
    'اختار بند تاني': 'Choose another item', 'البند القديم اتشال من المقايسة. اختار البند الصح والصور هتكمّل رفع عليه.': 'The old item was removed from the BOQ. Choose the right item and the photos will continue uploading to it.',
    'الصور هتكمّل رفع على البند الجديد': 'Photos will continue uploading to the new item', 'ثانية واحدة وجرّب تاني': 'One second, then try again',
    'البنود دي بدأ عليها رفع صور ومش موجودة في المقايسة الجديدة:': 'Photos have started uploading to these items, which are not in the new BOQ:', 'لو كمّلت، اللي صوره لسه بتترفع هيحتاج يختار بند تاني. تكمّل؟': 'If you continue, anyone still uploading will need to choose another item. Continue?',
    'اتحذفت الصورة': 'Photo deleted', 'بحذف الصورة…': 'Deleting photo…', 'الصورة مش موجودة': 'Photo not found',
    'دي آخر صورة في التوثيق — احذف التوثيق كله بدلها.': 'This is the last photo in the entry — delete the whole entry instead.',
    'هتروح سلة مهملات الدرايف (تقدر ترجّعها خلال 30 يوم)، وباقي صور العنصر هتتعاد ترقيمها.': 'It will go to the Drive trash (restorable within 30 days), and the element\'s other photos will be renumbered.',
    'هتروح سلة مهملات الدرايف.': 'It will go to the Drive trash.', 'هيروح سلة مهملات الدرايف.': 'It will go to the Drive trash.',
    'هيروح سلة مهملات الدرايف (تقدر ترجّعه منها خلال 30 يوم).': 'It will go to the Drive trash (restorable within 30 days).',
    'صوره هتتنقل لسلة مهملات الدرايف (تقدر ترجّعها من هناك خلال 30 يوم).': 'Its photos will move to the Drive trash (restorable within 30 days).',
    'الصورة كبيرة جدًا': 'The photo is too large', 'صورة غير معروفة': 'Unknown photo', 'مش قادر أقرا الصورة (': 'Cannot read the photo (',
    'بجهّز الصور…': 'Preparing photos…', 'صورة على الدرايف…': 'photos to Drive…', 'عدد الصور': 'Photo count',
    '99 - صور واردة': '99 - Incoming photos', '02 - توثيق أثناء الأعمال': '02 - During-works documentation',
    'النوع يتحدد من الصور': 'Type is set from the photos',
    'سجل الأعمال أثناء التنفيذ —': 'Works log during execution —', 'سجل العناصر —': 'Element register —',
    'اتحفظ التوثيق:': 'Documentation saved:', 'وثّقه:': 'Documented by:',
    'من تطبيق Egyrestorer Heritage Coding · الصور الأصلية على Google Drive في فولدر «02 - توثيق أثناء الأعمال» مترتبة ببند المقايسة.': 'From the Egyrestorer Heritage Coding app · original photos are on Google Drive in the "02 - During-works documentation" folder, sorted by BOQ item.',

    // ===== المقايسة والتقارير =====
    'البند': 'Item', 'بند': 'item', 'بند ·': 'item ·', 'بند)': 'items)', 'البيان': 'Description', 'الوحدة': 'Unit', 'الكمية': 'Quantity',
    'رقم البند': 'Item no.', 'رقم البند · البيان · الوحدة · الكمية': 'Item no. · Description · Unit · Quantity',
    'المقايسة المعتمدة (': 'Approved BOQ (', 'رفع المقايسة المعتمدة': 'Upload approved BOQ', 'فتح المقايسة': 'Open BOQ',
    'تحديث المقايسة': 'Update BOQ', 'اعتماد المقايسة': 'Approve BOQ', 'اتحفظت المقايسة:': 'BOQ saved:',
    'بحفظ المقايسة…': 'Saving BOQ…', 'بحفظ البند…': 'Saving item…', 'اتضاف البند': 'Item added', 'بند يدوي': 'Manual item',
    'ارفع المقايسة المعتمدة الأول، علشان كل صورة تتنسب لبند منها.': 'Upload the approved BOQ first, so every photo is linked to one of its items.',
    'استبدال المقايسة الحالية كلها بالجديدة؟': 'Replace the whole current BOQ with the new one?',
    'استبدال المقايسة كلها': 'Replace the whole BOQ', 'تحديث وإضافة': 'Update and add',
    'استخدم «تحديث وإضافة» بدل الاستبدال.': 'Use "Update and add" instead of replacing.',
    'البنود دي عليها توثيق ومش موجودة في المقايسة الجديدة:': 'These items have documentation and are missing from the new BOQ:',
    'الصق المقايسة الأول': 'Paste the BOQ first', 'اكتب رقم البند والبيان': 'Enter the item number and description',
    'فيه بند من غير رقم:': 'An item has no number:', 'رقم البند متكرر:': 'Duplicate item number:',
    'مالقيتش بنود — اتأكد إن أول عمود رقم البند والتاني البيان': 'No items found — make sure the first column is the item number and the second the description',
    'من Excel: حدد الأعمدة بالترتيب': 'From Excel: select the columns in order', 'وانسخها والصقها هنا. أو ارفع ملف CSV.': 'and copy-paste them here. Or upload a CSV file.',
    'افتحه في Excel وانسخ الأعمدة (رقم البند، البيان، الوحدة، الكمية) والصقها هنا، أو احفظه CSV UTF-8.': 'Open it in Excel and copy the columns (item no., description, unit, quantity) here, or save it as CSV UTF-8.',
    'ملف Excel مش بيتقري مباشرة.': 'Excel files cannot be read directly.', 'ملف CSV': 'CSV file', 'من غير مكان': 'No location', 'بحمّل ملف المشروع…': 'Loading the project file…', 'ملف التوثيق بتاع المشروع مش متاح دلوقتي. جرّب تاني بعد شوية.': 'The project documentation file is not available right now. Try again later.', 'المشروع ده لسه في مرحلة قبل الأعمال. المقايسة بتترفع بعد ما المشروع يتنقل لمرحلة أثناء الأعمال (التكويد والصور الحالية بيفضلوا زي ما هما).': 'This project is still in the before-works stage. The BOQ is uploaded after the project moves to the during-works stage (current coding and photos stay as they are).', 'مدير المشروع هو اللي بينقله.': 'The project manager moves it.', 'مش قادر أقرا الملف': 'Cannot read the file',
    'اختار بند المقايسة': 'Choose the BOQ item', 'اختار بند من المقايسة': 'Choose an item from the BOQ', 'بند اشتغل عليه': 'items worked on',
    'نسبة التنفيذ': 'Progress', 'نسبة التنفيذ %': 'Progress %', 'نسبة التنفيذ لازم تكون من 0 لـ 100': 'Progress must be between 0 and 100',
    'التنفيذ': 'Execution', '· التنفيذ': '· execution', 'ملخص البنود': 'Items summary',
    'التقارير': 'Reports', 'تقارير المتابعة': 'Progress reports', 'تقرير متابعة': 'Progress report', 'عرض التقرير': 'View report',
    'اتعمل التقرير': 'Report created', 'بجهّز صور التقرير…': 'Preparing report photos…', 'فيه صور ما اتحمّلتش': 'Some photos did not load', 'عدد الصور الناقصة:': 'Missing photos:', 'اتأكد من النت وجرّب تاني، أو اطبع والصور دي فاضية.': 'Check the connection and try again, or print with these photos blank.', 'اطبع كده': 'Print anyway', 'طباعة / حفظ PDF': 'Print / Save PDF',
    'على الموبايل: الزرار بينزّل ملف PDF على طول.': 'On mobile: the button downloads a PDF file directly.',
    'بجهّز ملف الـ PDF…': 'Preparing the PDF file…', 'ملف الـ PDF نزل في التنزيلات': 'The PDF is in your downloads', 'ملف الـ PDF جاهز': 'The PDF is ready', 'حفظ أو مشاركة': 'Save or share',
    'دوس «حفظ أو مشاركة» علشان تحفظه في الملفات أو تبعته.': 'Tap "Save or share" to keep it in Files or send it.', 'اعرض التقرير الأول.': 'Open the report first.',
    'مفيش حاجة في التقرير تتطبع.': 'There is nothing in the report to print.', 'الصفحة ما اترسمتش. جرّب فترة أقصر.': 'The page could not be drawn. Try a shorter period.',
    'مفيش توثيق في الفترة دي.': 'No documentation in this period.', 'من بدء التوثيق': 'since documentation began',
    'أسبوعي': 'Weekly', 'شهري': 'Monthly', '· الأسبوع رقم': '· week no.', 'الأسبوع رقم': 'week no.',
    'الفترة:': 'Period:', 'الفترة دي كلها أيام إجازة أسبوعية.': 'This whole period is weekly days off.',
    'الفترة طويلة جدًا — قسّمها على كذا طلب': 'The period is too long — split it into several requests',
    '_مصغرات': '_thumbnails',

    // ===== الحضور =====
    'حضور': 'Check-in', 'انصراف': 'Check-out', 'تسجيل حضور': 'Check in', 'تسجيل انصراف': 'Check out',
    'سجل الحضور': 'Attendance log', 'تسجيلي': 'My records', 'تأخير (دقيقة)': 'Late (minutes)', 'حاضر من': 'Present since',
    'انصرفت': 'You checked out', 'لسه ما سجّلتش حضور النهارده': 'You have not checked in today',
    'إنت مسجّل حضور بالفعل من': 'You are already checked in since',
    'مفيش تسجيل حضور مفتوح النهارده — سجّل حضور الأول.': 'No open check-in today — check in first.',
    'سجّل انصراف الأول.': 'Check out first.',
    'إنت معفي من البصمة، فمش مطلوب منك تسجّل حضور أو انصراف.': 'You are exempt from check-in, so you do not need to check in or out.',
    'معفي من البصمة': 'Exempt from check-in',
    'إنت مدير: لو عايز تسجّل حضورك إنت كمان، ضيف نفسك من «إدارة ملفات الموظفين».': 'You are a manager: to record your own attendance too, add yourself from "Employee files".',
    'صورة السيلفي': 'Selfie', 'لازم صورة سيلفي مع التسجيل.': 'A selfie is required with the check-in.',
    'إنت برّه نطاق الموقع: أقرب موقع ليك «': 'You are outside the site radius: your nearest site is "',
    '» على بُعد': '" at a distance of', 'متر، والمسموح': 'm, and the allowed is', 'متر، والمطلوب': 'm, and the required is', 'متر.': 'm.',
    'دقة تحديد المكان ضعيفة (±': 'Location accuracy is weak (±',
    'أو أقل). شغّل الـ GPS واطلع في مكان مفتوح وجرّب تاني.': 'or less). Turn on GPS, go somewhere open and try again.',
    'ما قدرتش أحدد مكانك. شغّل الـ GPS (Location) واطلع في مكان مفتوح وجرّب تاني.': 'Could not get your location. Turn on GPS (Location), go somewhere open and try again.',
    'ما قدرتش أحدد مكانك. شغّل الـ GPS واطلع في مكان مفتوح وجرّب تاني.': 'Could not get your location. Turn on GPS, go somewhere open and try again.',
    'ما وصلش مكانك — شغّل تحديد الموقع (GPS) واسمح للآب بيه.': 'Your location did not arrive — turn on location (GPS) and allow the app to use it.',
    'الآب مش مسموح له يعرف مكانك.': 'The app is not allowed to know your location.',
    'الموبايل ده مش بيدعم تحديد الموقع.': 'This phone does not support location.',
    'أندرويد: اسمح للموقع لما Chrome يسأل، أو من إعدادات Chrome ← إعدادات المواقع ← الموقع.': 'Android: allow location when Chrome asks, or from Chrome settings → Site settings → Location.',
    'آيفون: الإعدادات ← الخصوصية والأمان ← خدمات الموقع ← شغّلها، وبعدين «مواقع Safari» ← «أثناء الاستخدام».': 'iPhone: Settings → Privacy & Security → Location Services → turn on, then "Safari Websites" → "While Using".',
    'لسه مفيش مواقع متسجلة للشركة — كلّم الإدارة.': 'No company sites are registered yet — contact management.',
    'إيميلك مش متسجل كموظف في نظام الحضور — كلّم الإدارة.': 'Your email is not registered as an employee in the attendance system — contact management.',
    'إيميلك مش متسجل كموظف في نظام الحضور. ابعت الإيميل ده للإدارة علشان تضيفك.': 'Your email is not registered as an employee in the attendance system. Send this email to management so they can add you.',
    'الموظف مش متسجل في النظام.': 'The employee is not registered in the system.',
    'نظام الحضور لسه ما اتربطش بالسيرفر.': 'The attendance system is not linked to the server yet.',
    'سيرفر الحضور لسه ما اتربطش بحسابات الشركة.': 'The attendance server is not linked to company accounts yet.',
    'نوع تسجيل غير معروف': 'Unknown record type', 'وقت السيرفر': 'Server time',
    'الموظفين': 'Employees', 'الموظف': 'Employee', 'مفيش موظفين.': 'No employees.', 'اكتب اسم الموظف': 'Enter the employee name',
    'موجود — تحدّث بياناته؟': 'exists — update their details?',
    'كود الموقع': 'Site code', 'اكتب اسم الموقع': 'Enter the site name', 'خط العرض': 'Latitude', 'خط الطول': 'Longitude',
    'نصف القطر (متر)': 'Radius (m)', 'المسافة (متر)': 'Distance (m)', 'دقة الـ GPS (متر)': 'GPS accuracy (m)',
    'أقصى خطأ مقبول في الـ GPS بالمتر': 'Maximum accepted GPS error in meters',
    'نصف قطر النطاق لازم يكون بين 30 و 2000 متر': 'The radius must be between 30 and 2000 m',
    'ميعاد الحضور': 'Start time', 'ميعاد الانصراف': 'End time', 'مواعيد الحضور والانصراف مش مظبوطة': 'The working hours are not valid',
    'دقايق سماح قبل ما يتحسب تأخير': 'Grace minutes before lateness counts',
    'أيام الإجازة (0 الأحد … 5 الجمعة، 6 السبت)': 'Days off (0 Sunday … 5 Friday, 6 Saturday)',
    'من تاريخ': 'From date', 'الشيت:': 'Sheet:', 'رقم النسخة': 'Version',

    // ===== الإجازات =====
    'طلب إجازة': 'Leave request', 'طلب': 'request', 'إجازة': 'leave', 'الرصيد': 'Balance', 'متبقي': 'remaining', 'رصيدك المتبقي': 'Your remaining balance',
    'أرصدة الإجازات': 'Leave balances', 'أرصدة القسم': 'Department balances', 'بتاعتي': 'Mine',
    'اعتيادية': 'Annual', 'عارضة': 'Casual', 'مرضي': 'Sick', 'مرضية': 'Sick', 'بدون أجر': 'Unpaid',
    'اختار نوع الإجازة': 'Choose the leave type', 'اختار تاريخ البداية والنهاية': 'Choose the start and end dates',
    'تاريخ النهاية قبل البداية': 'The end date is before the start date',
    'تاريخ الطلب': 'Request date', 'تاريخ الرد': 'Reply date', 'رد الإدارة': 'Management reply', 'الرد:': 'Reply:',
    'المرحلة': 'Stage', 'أقسام الموافقة': 'Approving departments', 'موافقة مدير القسم': 'Department manager approval',
    'تاريخ موافقة القسم': 'Department approval date', 'موافقة نهائية': 'Final approval',
    'عند مدير القسم': 'With the department manager', '١) عند مدير القسم': '1) With the department manager', '٢)': '2)',
    'عند الموارد البشرية': 'With HR', 'بعدها الموارد البشرية': 'then HR', 'مدير القسم وافق': 'Department manager approved',
    'مدير القسم وافق، والطلب مستني الموافقة النهائية من الموارد البشرية.': 'The department manager approved, and the request awaits final approval from HR.',
    'كمدير القسم، وبعدها بيروح للموارد البشرية.': 'as department manager, then it goes to HR.',
    '(الموارد البشرية).': '(HR).',
    'مستنية ردّك': 'Waiting for your reply', 'مستنية حد تاني': 'Waiting for someone else',
    'الطلب مستني موافقتك': 'The request awaits your approval', 'الطلب ده مش مستني ردّك.': 'This request is not waiting for your reply.',
    'الطلب ده اتّرد عليه خلاص.': 'This request has already been answered.',
    'الطلب ده اتّرد عليه خلاص — كلّم الإدارة لو محتاج تلغيه.': 'This request has already been answered — contact management if you need to cancel it.',
    'الطلب مش موجود': 'Request not found', 'اتوافق على الإجازة': 'Leave approved',
    'اتوافق على إجازتك': 'Your leave was approved', 'اترفض طلب إجازتك': 'Your leave request was rejected',
    'اتلغت الموافقة على إجازتك': 'The approval of your leave was cancelled',
    'إلغاء الموافقة': 'Cancel approval', 'إلغاء الموافقة على الإجازة دي — السبب (اختياري):': 'Cancel approval of this leave — reason (optional):',
    'سبب الرفض (اختياري):': 'Rejection reason (optional):',
    'طلب إجازة جديد من': 'New leave request from', 'طلب إجازة مستني الموارد البشرية:': 'Leave request awaiting HR:',
    'تسجيل إجازة لموظف': 'Record leave for an employee', 'الرصيد مش كفاية: المتبقي': 'Insufficient balance: remaining',
    'العارضة ليها حد أقصى': 'Casual leave has a maximum',
    'أقصى عارضة في السنة (من ضمن الرصيد)': 'Maximum casual days per year (within the balance)',
    'رصيد الإجازة السنوي': 'Annual leave balance', 'رصيد الإجازة السنوي الافتراضي (أيام)': 'Default annual leave balance (days)',
    'رصيد الإجازات لازم يكون رقم': 'The leave balance must be a number',
    'أيام في السنة، واتاخد منها': 'days per year, of which used',
    'تغيير رصيد موظف: الحضور والانصراف ← الموظفين ← اضغط على اسمه.': 'Change an employee\'s balance: Attendance → Employees → tap their name.',
    'فيه طلب إجازة تاني في نفس الفترة (': 'There is another leave request in the same period (',
    'ما ينفعش تطلب إجازة لتاريخ فات عليه أكتر من 30 يوم — كلّم الإدارة.': 'You cannot request leave for a date more than 30 days ago — contact management.',
    'أي يوم في الأسبوع (الأسبوع من السبت للجمعة)': 'Any day of the week (week runs Saturday to Friday)',
    'فتح الأبلكيشن ← الإجازات': 'Open the app → Leave',
    'الإيميلات المتاحة النهارده:': 'Emails available today:',
    'بند المقايسة المعتمدة': 'Approved BOQ item', 'يوم حضور': 'days present', 'من 6': 'of 6',

    // ===== دفعة 2 =====
    'إنت مدير: الطلبات والأرصدة في التبويبات اللي فوق.': 'You are a manager: requests and balances are in the tabs above.',
    'منهم': 'of them', 'افتحه من الموبايل ده.': 'Open it from this phone.', 'تأخير': 'Late', 'التأخير (دقيقة)': 'Lateness (min)',
    '2) الفراغ المعماري': '2) Architectural space', '— والعنصر جواه (اختياري)': '— and the element inside it (optional)',
    '3) مرحلة العمل في الصورة': '3) Work stage in the photo',
    '31.2001, 29.9187  أو  رابط Google Maps': '31.2001, 29.9187  or  a Google Maps link',
    'اكتب كل سطر كده: الاسم، الإيميل': 'Write each line like this: name, email',
    'اكتب كود الإدارة (4 أرقام):': 'Enter the management PIN (4 digits):',
    'التكويد والصور الحالية هيفضلوا زي ما هما، وهيتعمل فولدر للتوثيق وسجل أعمال.': 'The current coding and photos will stay as they are, and a documentation folder and works log will be created.',
    'من AutoCAD اعمل Plot للمسقط بصيغة PDF وارفعه هنا.': 'From AutoCAD, Plot the plan as PDF and upload it here.',
    'اتطلب': 'requested', 'الثقة:': 'Confidence:', 'السماح': 'grace', 'محسوب لحد': 'counted until', 'وافق عليه': 'approved by',
    '، والطلب': ', and the request', 'مش هيقدر يدخل الآب.': 'will not be able to use the app.',
    'يناير': 'January', 'فبراير': 'February', 'مارس': 'March', 'أبريل': 'April', 'مايو': 'May', 'يونيو': 'June',
    'يوليو': 'July', 'أغسطس': 'August', 'سبتمبر': 'September', 'أكتوبر': 'October', 'نوفمبر': 'November', 'ديسمبر': 'December',
    'أقصى خطأ مقبول في الـ GPS (متر)': 'Maximum accepted GPS error (m)', 'أقصى عارضة في السنة': 'Maximum casual days per year',
    'أنا فين؟': 'Where am I?', 'أوجه الحوائط بالترتيب (مع عقارب الساعة من الشمال)': 'Wall faces in order (clockwise from north)',
    'أيام إجازة': 'Leave days', 'أيام الإجازة': 'Days off', 'أيام العمل': 'Working days', 'أيام تأخير': 'Late days',
    'إجازات': 'Leave', 'إجازاتي': 'My leave', 'إجمالي التأخير': 'Total lateness', 'إضافة موظفين كتير مرة واحدة': 'Add many employees at once',
    'إغلاق': 'Close', 'إلغاء': 'Cancel', 'إلغاء الطلب': 'Cancel request', 'إيميل جوجل (Gmail)': 'Google email (Gmail)',
    'إيميلك مش متسجل كموظف، فمفيش رصيد إجازات ليك.': 'Your email is not registered as an employee, so you have no leave balance.',
    'ابحث برقم البند أو جزء من الوصف…': 'Search by item no. or part of the description…',
    'ابعت الطلب': 'Send request', 'اتجاه الفتح:': 'Opening direction:', 'اتحدد مكانك بدقة ±': 'Your location was found with accuracy ±',
    'اتحفظ كعنصر معلّق': 'Saved as a pending element', 'اتعمل': 'Created',
    'اتنسخ السجل — الصقه في Claude علشان يكمل عليه': 'Register copied — paste it into Claude to continue from it',
    'اختار الفراغ': 'Choose the space', 'اختار فترة فيها أيام عمل.': 'Choose a period that has working days.',
    'اختار موقع واحد على الأقل، أو «كل المواقع».': 'Choose at least one site, or "All sites".',
    'اختياري': 'optional', 'استورد التكويد من تبويب «📐 التكويد والمسقط».': 'Import the coding from the "📐 Coding & plan" tab.',
    'استيراد': 'Import', 'اسم الموقع': 'Site name', 'اشتغل في إجازة': 'Worked on a day off',
    'اعتماد وإنشاء فولدرات الفراغات': 'Approve and create space folders', 'اقتراح التكويد — راجعه قبل الاعتماد': 'Suggested coding — review it before approving',
    'اقتراح الذكاء الاصطناعي:': 'AI suggestion:', 'اكتب أرقام صحيحة': 'Enter valid numbers',
    'اكتب الباسورد تاني': 'Enter the password again', 'اكتبه تاني': 'Enter it again', 'الأرصدة': 'Balances',
    'الإجازة اللي بتسجّلها الإدارة بتتسجل «موافقة» على طول.': 'Leave recorded by management is saved as "approved" right away.',
    'الإحداثيات': 'Coordinates', 'الاسم بالكامل': 'Full name',
    'الاعتيادي والعارضة بيتخصموا من نفس الرصيد. المرضي وبدون أجر ما بيتخصموش. تقدر تدّي موظف رصيد مختلف من «إدارة ملفات الموظفين».': 'Annual and casual leave come from the same balance. Sick and unpaid leave do not. You can give an employee a different balance from "Employee files".',
    'الافتراضي:': 'Default:', 'الانصراف': 'Check-out', 'الباب بيفتح لجوه أنهي فراغ؟ (الباب بيتنسب له)': 'Which space does the door open into? (the door belongs to it)',
    'الباسورد': 'Password', 'الباسورد الجديد (8 حروف على الأقل)': 'New password (at least 8 characters)',
    'التالي: بيانات العنصر': 'Next: element details',
    'التسجيل بيتم من الآب بصورة سيلفي وتحديد الموقع، والوقت من سيرفر جوجل مش من الموبايل.': 'Check-in is done from the app with a selfie and location, and the time comes from Google\'s server, not the phone.',
    'التفاصيل': 'Details', 'التفاصيل اليومية': 'Daily details', 'التقط / اختار صور': 'Take / choose photos',
    'التكويد بيتعمل في «قبل الأعمال» أو من تبويب «📐 التكويد والمسقط».': 'Coding is done in "Before works" or from the "📐 Coding & plan" tab.',
    'التكويد نفسه بيتعمل في مشروع Claude، وبعدين تلصق النتيجة في كارت الاستيراد اللي فوق.': 'The coding itself is done in the Claude project, then you paste the result in the import card above.',
    'التكويد والمساقط للإدارة والمكتب الفني.': 'Coding and plans are for management and the technical office.',
    'الحضور': 'Check-in',
    'الحوائط: اكتب الاتجاهات بالترتيب مفصولة بفاصلة (شمال، شرق، جنوب، غرب). للفراغ المقسّم اكتب حرف الزون قبل الاتجاه: A:شمال، A:شرق، B:شمال…': 'Walls: write the directions in order separated by commas (north, east, south, west). For a divided space write the zone letter before the direction: A:north, A:east, B:north…',
    'الذكاء الاصطناعي بيتعرف على العنصر ويقارنه بدليل الأنواع…': 'AI is identifying the element and comparing it to the type guide…',
    'الذكاء الاصطناعي بيقرا المسقط ويرقّم الفراغات… ممكن ياخد دقيقة أو اتنين': 'AI is reading the plan and numbering the spaces… this may take a minute or two',
    'الرصيد السنوي': 'Annual balance', 'الرصيد السنوي الافتراضي (أيام)': 'Default annual balance (days)', 'الساعات': 'Hours',
    'السبب (اختياري)': 'Reason (optional)', 'السطور دي مش مفهومة:': 'These lines could not be understood:', 'الشمال:': 'North:',
    'الشهر ده': 'This month', 'الصق رد Claude (دفعة JSON) والآب يعمل الأكواد وفولدر لكل عنصر.': 'Paste Claude\'s reply (JSON batch) and the app creates the codes and a folder for each element.',
    'الصق رد Claude الأول': 'Paste Claude\'s reply first', 'الصلاحية': 'Permission', 'الضلف:': 'Leaves:',
    'الطلب بيروح لمدير قسمك، وبعده لمدير مشروعك لو متعيّن على مشروع، وبعدهم للموارد البشرية للموافقة النهائية. الإجازة ما بتتحسبش غير بعد الموافقة النهائية.': 'The request goes to your department manager, then your project manager if you are on a project, then HR for final approval. The leave only counts after final approval.',
    'الطلب بيعدّي على مدير القسم، وبعده مدير المشروع، وبعدهم الموافقة النهائية من الموارد البشرية.': 'The request goes through the department manager, then the project manager, then final approval from HR.',
    'الطلبات': 'Requests', 'العارضة: اتاخد': 'Casual: used', 'العنصر': 'Element',
    'العنصر المعماري (اختياري — لو مختارتش هيتسجل على الفراغ كله):': 'Architectural element (optional — if you do not choose, it is recorded on the whole space):',
    'العنصر موجود — الصور هتتضاف عليه': 'The element exists — the photos will be added to it',
    'الفترة دي ما فيهاش أيام عمل، أو التاريخ غلط.': 'This period has no working days, or the date is wrong.',
    'الفراغ المجاور (الناحية التانية)': 'Adjacent space (other side)', 'الفراغ ده متقسم لزونات — اختار الزون الأول.': 'This space is divided into zones — choose the zone first.',
    'الفراغات المعتمدة (': 'Approved spaces (',
    'الفراغات دي لسه ملهاش رسم على المسقط. اطلب من مشروع Claude يضيف poly لكل فراغ واستورد تاني، وساعتها المهندس هيدوس على الفراغ من المسقط.': 'These spaces have no drawing on the plan yet. Ask the Claude project to add poly for each space and import again; then the engineer can tap the space on the plan.',
    'المدخل:': 'Entrance:', 'المسافة المسموح للموظف يسجّل منها حوالين النقطة. 100 – 200 متر مناسب لأغلب المواقع.': 'The distance around the point within which an employee can check in. 100–200 m suits most sites.',
    'المسقط المرسوم من ملف التكويد': 'Plan drawn from the coding file', 'المشروع ده لسه في مرحلة قبل الأعمال.': 'This project is still in the before-works stage.',
    'المقايسة': 'BOQ', 'الملخص': 'Summary', 'المواعيد': 'Hours', 'المواعيد:': 'Hours:', 'المواقع اللي يسجّل فيها': 'Sites they can check in at',
    'الموقع شغال': 'Site active', 'النطاق': 'Radius', 'النوع (دليل الأنواع)': 'Type (type guide)', 'اليوم': 'Day',
    'انسخ الإحداثيات من Google Maps (اضغط مطوّل على المكان)، أو الصق الرابط، أو قف في الموقع ودوس «مكاني الحالي».': 'Copy the coordinates from Google Maps (long-press the place), paste the link, or stand at the site and tap "My location".',
    'انسخ الإيميلات دي:': 'Copy these emails:', 'انصراف بدري': 'Left early', 'انصراف بدري (دقيقة)': 'Left early (min)', 'انصرف': 'Checked out', 'انصرفوا': 'Checked out',
    'باسورد (8 حروف على الأقل)': 'Password (at least 8 characters)', 'ببعت الطلب…': 'Sending request…', 'بجهّز الصورة…': 'Preparing photo…',
    'بحث بالكود أو الوصف…': 'Search by code or description…', 'بحدد مكانك…': 'Finding your location…', 'بحدد مكانك… (ممكن ياخد لحد 15 ثانية)': 'Finding your location… (may take up to 15 seconds)',
    'بحسب التقرير…': 'Calculating the report…', 'بحفظ الأكواد وبعمل فولدر لكل عنصر على الدرايف… ممكن ياخد دقيقة': 'Saving the codes and creating a folder for each element on Drive… may take a minute',
    'بحفظ العنصر وبنقل الصور لفولدره على الدرايف…': 'Saving the element and moving the photos to its Drive folder…',
    'بحمّل الإجازات…': 'Loading leave…', 'بحمّل حضور اليوم…': 'Loading today\'s attendance…', 'براجع الأكواد على القواعد…': 'Checking the codes against the rules…',
    'برفع الصور…': 'Uploading photos…', 'برفع المسقط على الدرايف…': 'Uploading the plan to Drive…', 'بسجّل الإجازة…': 'Recording leave…',
    'بسجّل الانصراف…': 'Checking out…', 'بسجّل الحضور…': 'Checking in…', 'بضيف': 'Adding', 'بعمل فولدرات الفراغات والعناصر على الدرايف…': 'Creating space and element folders on Drive…',
    'بعيد': 'Far', 'بلغي الطلب…': 'Cancelling request…', 'بند في المقايسة ·': 'items in the BOQ ·',
    'تسجيل': 'Record', 'تعديل موقع': 'Edit site', 'تغيير': 'Change', 'تفاصيل الإجازات': 'Leave details', 'تفاصيل يومية لكل موظف': 'Daily details per employee',
    'تقرير الحضور الشهري': 'Monthly attendance report', 'تقرير الحضور والانصراف —': 'Attendance report —', 'تكويد يدوي من غير صور': 'Manual coding without photos',
    'تلغي طلب الإجازة ده؟': 'Cancel this leave request?', 'تم رفع المسقط': 'Plan uploaded', 'ثابتة': 'Fixed', 'جوه النطاق': 'Inside the radius',
    'حسم': 'Deduction', 'حضر': 'Present', 'خريطة': 'Map', 'خصائص تمييز النوع الجديد': 'Distinguishing features of the new type',
    'خطأ — صححهم في Claude والصق تاني': 'errors — fix them in Claude and paste again', 'دقايق السماح قبل ما يتحسب تأخير': 'Grace minutes before lateness counts',
    'دقة الـ GPS دلوقتي: ±': 'Current GPS accuracy: ±', 'دقيقة': 'min', 'دقيقة · الإجازة:': 'min · leave:',
    '🗺 مش عارف كود الفراغ؟ افتح المسقط المتكوّد': '🗺 Not sure of the space code? Open the coded plan', 'مش عارف كود الفراغ؟ افتح المسقط المتكوّد': 'Not sure of the space code? Open the coded plan',
    'المسقط المتكوّد': 'Coded plan', 'المسقط المرسوم': 'Drawn plan', 'المسقط المرفوع': 'Uploaded plan', 'أكواد الفراغات': 'Space codes',
    'لسه مفيش مسقط مرفوع للدور ده. اعرف الكود من القايمة اللي تحت، أو كلّم مدير المشروع يرفع المسقط المتكوّد.': 'No plan has been uploaded for this level yet. Find the code in the list below, or ask the project manager to upload the coded plan.',
    'بحمّل المسقط…': 'Loading the plan…', 'تكبير': 'Zoom in', 'تصغير': 'Zoom out', 'دوس على الفراغ علشان تختاره': 'Tap a space to select it',
    'ابحث بالكود أو اسم الفراغ': 'Search by code or space name', 'مفيش فراغ بالبحث ده.': 'No space matches this search.', 'الدور ده لسه ما اتكوّدش.': 'This level has not been coded yet.',
    'افتح المسقط (PDF)': 'Open the plan (PDF)', 'المسقط ما اتفتحش:': 'The plan did not open:',
    'الأحسن ترفع صورة (JPG أو PNG) مكتوب عليها أكواد الفراغات، لأن دي اللي الموظف بيفتحها وهو بيصوّر.': 'Best to upload an image (JPG or PNG) with the space codes written on it, because that is what staff open while photographing.',
    '01 - المشروعات': '01 - Projects', '01 - توثيق قبل الأعمال': '01 - Before-works documentation',
    'دوس على الفراغ اللي إنت فيه في المسقط:': 'Tap the space you are in on the plan:',
    'دوس على الفراغ اللي إنت فيه في المسقط، أو اختاره من تحت:': 'Tap the space you are in on the plan, or choose it below:',
    'رصيد الإجازة السنوي (أيام)': 'Annual leave balance (days)', 'رصيدك': 'Your balance', 'رصيده المتبقي بعد الطلب ده:': 'Remaining balance after this request:',
    'رفع مسقط': 'Upload plan', 'رقم': 'No.', 'رقم تكوين الأرضية (سيبه فاضي لو تكوين واحد بس)': 'Floor configuration number (leave empty if only one)',
    'زونات': 'zones', 'ساعات': 'hours', 'سجل الأعمال': 'Works log', 'سجّل': 'Record', 'سنة': 'Year',
    'سيبه فاضي علشان ياخد الرصيد الافتراضي من الإعدادات.': 'Leave empty to use the default balance from settings.',
    'شغال (لو اتشال، ما يقدرش يسجّل)': 'Active (if unticked, they cannot check in)', 'شمال، شرق، جنوب، غرب': 'north, east, south, west',
    'صلاحية Super Admin؟ هيقدر يتحكم في كل حاجة.': 'Super Admin permission? They will control everything.',
    'صوّر الشغل': 'Photograph the work', 'ضعيفة': 'Weak', 'ضلف': 'leaves', 'ضلفة واحدة': 'Single leaf', 'ضلفتين': 'Double leaf',
    'طلباتك': 'Your requests', 'عالية': 'High', 'على Google Cloud، وإلا جوجل مش هيخلّيه يدخل الآب.': 'on Google Cloud, otherwise Google will not let them into the app.',
    'على WL': 'on WL', 'عناصر الفراغ — اتصوّر': 'Space elements — photographed', 'عنصر': 'element', 'عنصر ·': 'elements ·', 'عنصر وفولدراتهم ✔': 'elements and their folders ✔',
    'غاب': 'Absent', 'غياب': 'Absence', 'غير واضح': 'Unclear', 'فتح التكويد': 'Open coding', 'فتح شيت الحضور على جوجل ↗': 'Open the attendance sheet on Google ↗',
    'فراغ لسه ملوش رسم': 'spaces have no drawing yet', 'فولدر التوثيق': 'Documentation folder', 'في الموقع دلوقتي': 'On site now',
    'كاميرا': 'Camera', 'كذا موظف': 'Several employees', 'كل إيميل هنا لازم يتضاف كمان في': 'Every email here must also be added in',
    'كل المواقع': 'All sites', 'كل موظف في سطر: الاسم، وبعدين فاصلة، وبعدين الإيميل. كلهم هيتسجلوا «موظف»، وتقدر تعدّل أي حد بعدين.': 'One employee per line: name, then a comma, then the email. All will be registered as "employee", and you can edit anyone later.',
    'كلّم الإدارة.': 'Contact management.', 'كود جديد وفولدراتهم': 'new codes and their folders', 'لحد': 'until', 'لسه': 'not yet',
    'لسه مفيش فراغات معتمدة في الدور ده.': 'No approved spaces on this level yet.', 'لسه مفيش مواقع.': 'No sites yet.', 'لسه مفيش موظفين.': 'No employees yet.',
    'لو دقة الموبايل أسوأ من كده التسجيل يترفض. 100 مناسب؛ ارفعه لو المواقع مقفولة والإشارة ضعيفة.': 'If the phone\'s accuracy is worse than this, check-in is rejected. 100 is suitable; raise it for indoor sites with weak signal.',
    'لو لقيت في الموقع عنصر Claude ما كوّدوش: صوّره (من 1 لـ 4 صور) واختار بياناته، والآب يحسب الكود.': 'If you find an element on site that Claude did not code: photograph it (1 to 4 photos) and choose its details, and the app computes the code.',
    'م': 'm', 'ما اتبعتش:': 'Not sent:', 'ما اتسجّلش:': 'Not recorded:', 'ما اتضافوش:': 'Not added:', 'ما حضروش': 'Did not attend', 'ما سجّلش انصراف': 'No check-out',
    'متأخرين': 'Late', 'متحركة': 'Operable', 'متقسم لزونات — اكتب حرف الزون قبل كل اتجاه': 'Divided into zones — write the zone letter before each direction',
    'متوسطة': 'Medium', 'مثال: إزالة البياض المتهالك حتى الوصول لطبقة الحجر': 'e.g. removing deteriorated plaster down to the stone layer',
    'مثال: الخليفة — القاهرة': 'e.g. El Khalifa — Cairo', 'مثال: قصر الأمير طاز': 'e.g. Prince Taz Palace',
    'مثلًا 15: اللي يسجّل 08:14 مش متأخر، واللي يسجّل 08:20 متأخر 20 دقيقة.': 'e.g. 15: checking in at 08:14 is not late, checking in at 08:20 is 20 minutes late.',
    'مثلًا: المركز الثقافي الروسي — الإسكندرية': 'e.g. Russian Cultural Center — Alexandria', 'مدير — يشوف الكل ويعدّل': 'Manager — sees everyone and edits',
    'مسار الحركة:': 'Circulation path:', 'مسح': 'Clear', 'مش قادر أقرا الإحداثيات. اكتبها كده: 31.2001, 29.9187': 'Cannot read the coordinates. Write them like this: 31.2001, 29.9187',
    'معلّق (اكتب السبب لو الإسناد مش محسوم — العنصر هيتحفظ من غير كود)': 'Pending (write the reason if the assignment is unresolved — the element is saved without a code)',
    'معلّق — بدون كود': 'Pending — no code', 'مفيش': 'None', 'مفيش.': 'None.', 'مفيش بند بالبحث ده': 'No item matches this search',
    'مفيش تكويد معتمد في المشروع لسه، والفراغ لازم يتحدد مع كل توثيق.': 'The project has no approved coding yet, and a space must be set with every documentation entry.',
    'مفيش طلبات جديدة.': 'No new requests.', 'مفيش طلبات لسه.': 'No requests yet.',
    'مفيش عناصر متكودة في الفراغ ده. استورد التكويد من مشروع Claude في تبويب المساقط.': 'No coded elements in this space. Import the coding from the Claude project in the plans tab.',
    'مفيش فراغات معتمدة في الدور ده. روح لتبويب المساقط وحلّل المسقط الأول.': 'No approved spaces on this level. Go to the plans tab and analyse the plan first.',
    
    'مفيش موظفين لسه — ضيفهم من «إدارة ملفات الموظفين».': 'No employees yet — add them from "Employee files".',
    'ملاحظات (اختياري)': 'Notes (optional)', 'ملاحظة': 'Note', 'ملفات الأوتوكاد مش بتتقري مباشرة.': 'AutoCAD files cannot be read directly.',
    'من المسقط:': 'From the plan:', 'من المعرض': 'From gallery', 'مواعيد العمل': 'Working hours', 'موظف — يسجّل حضوره بس': 'Employee — records own attendance only',
    'موقع جديد': 'New site', 'نسبة تنفيذ البند %': 'Item progress %', 'نصف قطر النطاق (متر)': 'Radius (m)', 'نوع الإجازة': 'Leave type',
    'نوع العنصر': 'Element type', 'نوع جديد': 'New type',
    'هيتفتح الكاميرا الأمامية علشان صورة سيلفي، وبعدين الآب هيحدد مكانك. لازم تكون جوه أي موقع من مواقع الشركة وتكون شغّلت الـ GPS.': 'The front camera will open for a selfie, then the app will find your location. You must be inside any company site with GPS on.',
    'والمشروع ده': 'and this project', 'وجه الحائط': 'Wall face', 'وجه جديد WL': 'New face WL',
    'يوم تأخير': 'late days', 'يوم عمل (من غير أيام الإجازة الأسبوعية)': 'working days (excluding weekly days off)', 'يوم غياب': 'absent days',
    'حضر': 'Present', '— حضر': '— present', 'خارج المبنى / غير معروف': 'Outside the building / unknown',
    'اتحفظت الإعدادات': 'Settings saved', 'اترفعت على الدرايف:': 'Uploaded to Drive:', 'اتسجلت الإجازة': 'Leave recorded', 'اتسجّل': 'Recorded',
    'اتضاف': 'Added', 'اتكوّد:': 'Coded:', 'اتنسخت — الصقها في Test users': 'Copied — paste them in Test users',
    'اعتماد وإنشاء الفولدرات على الدرايف': 'Approve and create the folders on Drive', 'اعتماد وحفظ على الدرايف': 'Approve and save to Drive',
    'الطلب اتبعت للإدارة': 'Request sent to management', 'الطلب اتلغى': 'Request cancelled',
    'المشروع بقى في مرحلة أثناء الأعمال — ارفع المقايسة المعتمدة': 'The project is now in the during-works stage — upload the approved BOQ',
    'حفظ التوثيق على الدرايف': 'Save documentation to Drive', 'عنصر مش موجود في التكويد': 'Element not in the coding',
    'نسخ السجل الحالي لـ Claude': 'Copy the current register for Claude', 'نسخ كل الإيميلات (': 'Copy all emails (',
    'مكاني الحالي': 'My location', 'فتح التكويد (قبل الأعمال)': 'Open coding (before works)',
    'استيراد التكويد من مشروع Claude': 'Import coding from the Claude project', 'التوثيق': 'Documentation',
    'طباعة / PDF': 'Print / PDF',
    // ===== قطاع المشروعات =====
    'قطاع المشروعات': 'Projects Sector', 'إدارة الترميم والصيانة': 'Restoration & Maintenance Department', 'إدارة التنفيذ والإشراف': 'Execution & Supervision Department', 'إدارة المخازن': 'Stores Department', 'إدارة الجودة والسلامة': 'Quality & Safety Department', 'الشؤون القانونية والعقود': 'Legal & Contracts', 'الشؤون الإدارية': 'Administrative Affairs', 'تكنولوجيا المعلومات': 'Information Technology', 'مجلس الإدارة': 'Board of Directors', 'مهندس تنفيذ': 'Execution engineer', 'مهندس تنفيذ بالموقع': 'Site execution engineer', 'مشرف موقع': 'Site supervisor', 'دليل الوظايف': 'Job catalogue', 'الهيكل': 'Structure', 'الدرجة': 'Grade', 'التخصص': 'Specialty', 'قسم التراث': 'Heritage Section', 'القسم المعماري': 'Architectural Section', 'مدير الإدارة': 'Department Manager', 'رئيس الإدارة الهندسية': 'Engineering Manager',
    'المشروعات': 'Projects', 'التعيين على المشروعات': 'Project assignments', 'تعديل المشروعات': 'Edit projects', 'موظف في المشروع': 'Project employee', 'مش متعيّن على مشروع': 'Not assigned to a project', 'موظفين لسه مش متعيّنين على مشروع:': 'Employees not assigned to a project yet:',
    'التعيين على المشروعات لرئيس القطاع والـ Super Admin بس.': 'Only the sector manager and Super Admins can assign people to projects.', 'لسه مفيش موظفين في قطاع المشروعات.': 'No employees in the Projects Sector yet.', 'الإدارة الهندسية لموظفينها بس.': 'Engineering is for its own employees only.', 'احفظ اللي كتبته الأول، وبعدها حدّث.': 'Save what you entered first, then refresh.', 'مفيش اتصال بالنت.': 'No internet connection.', 'قطاع المشروعات لموظفينه بس.': 'The Projects Sector is for its own employees only.', 'إدارة الموارد البشرية لموظفينها بس.': 'Human Resources is for its own employees only.', 'الإدارة المالية لموظفينها بس.': 'Finance is for its own employees only.', 'القسم ده بيتبع رئيس الإدارة الهندسية على طول': 'This section reports directly to the engineering manager', 'المكتب الفني': 'Technical Office',
    'رئيس القطاع': 'Sector Head', 'مدير القسم': 'Department Manager', 'مدير القسم:': 'Department manager:', 'مدير المشروع': 'Project Manager', 'مدير المشروع:': 'Project manager:',
    '(مدير المشروع)': '(Project manager)', 'رئيس الإدارة الهندسية:': 'Engineering manager:', 'مهندسين المكتب الفني:': 'Technical office engineers:',
    'بيتبع:': 'Reports to:', 'رئيس الإدارة الهندسية ومدير المشروع': 'Engineering manager and project manager',
    'إدارة الترميم، والمكتب الفني، وفرق المشروعات.': 'Restoration, the technical offices and project teams.',
    'أقسام القطاع': 'Sector departments', 'فرق المشروعات': 'Project teams', 'مدير كل مشروع وفريقه، والتعيين على المشروعات.': 'Each project\'s manager and team, and project assignments.',
    'التكويد والتوثيق قبل الأعمال، ومتابعة المكتب الفني في كل المشروعات.': 'Coding and documentation before works, and oversight of every project\'s technical office.',
    'فريق الترميم في المواقع.': 'The restoration team on site.',
    'المكتب الفني لكل مشروع، والتوثيق الفوتوغرافي أثناء الأعمال.': 'Each project\'s technical office, and photo documentation during works.',
    'متابعة المكتب الفني': 'Technical office oversight', 'بدء التوثيق أثناء الأعمال': 'Start during-works documentation',
    'لسه ما اتحددش': 'Not set yet', 'لسه محدش اتعيّن': 'Nobody assigned yet', 'الموظفين (': 'Employees (', 'الموظف': 'Employee',
    'تحديد رئيس القطاع ومديرين الأقسام من «الحسابات والصلاحيات».': 'Set the sector and department managers from "Accounts & Permissions".',
    'بيانات الموظفين بتظهر لموظفين القطاع والإدارة الهندسية لما يدخلوا بإيميل الشركة.': 'Employee details appear to sector and engineering employees when they sign in with a company email.',
    'مفيش موظفين ظاهرين ليك في القسم ده.': 'No employees visible to you in this department.',
    'تعيين على مشروع': 'Assign to project', 'تعيين': 'Assign', 'مش متعيّن على مشروع.': 'Not assigned to a project.', '(إنت)': '(you)',
    'اختار المشروعات اللي يشتغل عليها:': 'Choose the projects they work on:', 'لسه مفيش مشروعات.': 'No projects yet.',
    'إنت لسه مش متعيّن على مشروع. كلّم رئيس القطاع.': 'You are not assigned to a project yet. Contact the sector manager.',
    'إنت مش متعيّن على المشروع ده. كلّم رئيس القطاع.': 'You are not assigned to this project. Contact the sector manager.',
    'العملية دي للإدارة الهندسية ومديرين القطاع بس.': 'This is only for Engineering and the sector managers.',
    'دوره في المشروع': 'Role in the project', 'من فريق المشروع': 'Team member', 'مدير المشروع بيحدده رئيس القطاع.': 'The project manager is set by the sector manager.',
    'شيله من المشروع': 'Remove from project', 'تشيل الموظف ده من المشروع؟': 'Remove this employee from the project?',
    'ده مدير المشروع دلوقتي. تخليه من الفريق بس؟': 'This is currently the project manager. Make them a team member only?',
    'الموظف ده مش من صلاحيتك': 'This employee is outside your permissions', 'مشروع غير معروف': 'Unknown project', 'دور غير معروف': 'Unknown role',
    'مدير المشروع يحدده رئيس القطاع أو الـ Super Admin بس': 'Only the sector manager or a Super Admin can set the project manager',
    'الصفحة دي لموظفين قطاع المشروعات والإدارة الهندسية بس': 'This page is for Projects Sector and Engineering employees only',
    'المكتب الفني بيتبع رئيس الإدارة الهندسية ومدير المشروع، فمالوش مدير قسم لوحده': 'The technical office reports to the engineering manager and the project manager, so it has no separate department manager',
    'المكتب الفني بيتبع رئيس الإدارة الهندسية ومدير المشروع، فمالوش مدير قسم لوحده. مدير المشروع بيتحدد من «التعيين على المشروعات».': 'The technical office reports to the engineering manager and the project manager, so it has no separate department manager. Set project managers in "Project assignments".',
    'عند مدير المشروع': 'With the project manager', 'موافقة مدير المشروع': 'Project manager approval', 'مدير المشروع وافق': 'Project manager approved',
    'ما قدرتش أجيب بيانات المديرين دلوقتي. جرّب تاني بعد شوية.': 'Could not load the managers right now. Try again shortly.',

    // ===== محادثة المشروع =====
    'محادثة المشروع': 'Project chat', 'المحادثة للمتعيّنين على المشروع بس.': 'The chat is only for people assigned to this project.', 'اكتب رسالة…': 'Write a message…', 'إرسال': 'Send',
    'في المحادثة:': 'In this chat:', 'رسايل أقدم': 'Older messages', 'لسه مفيش رسايل. ابدأ المحادثة.': 'No messages yet. Start the conversation.', 'الرسالة اتمسحت': 'Message deleted', 'مسح': 'Delete',
    'تمسح الرسالة دي من عند الكل؟': 'Delete this message for everyone?', 'تقدر تمسح رسايلك إنت بس': 'You can only delete your own messages', 'اكتب الرسالة الأول': 'Write a message first', 'الرسالة طويلة. أقصى حد 2000 حرف.': 'The message is too long. Maximum 2000 characters.',

    // ===== الإشعارات =====
    'الإشعارات': 'Notifications', 'حسابي': 'My account', 'إشعارات التليفون': 'Phone notifications', 'آخر الإشعارات': 'Recent notifications', 'مفيش إشعارات لسه.': 'No notifications yet.',
    'شغّل إشعارات التليفون': 'Turn on phone notifications', 'علشان يوصلك كل جديد حتى لو التطبيق مقفول.': 'So you get updates even when the app is closed.',
    'تشغيل الإشعارات': 'Turn on notifications', 'بشغّل الإشعارات…': 'Turning on notifications…', 'الإشعارات اشتغلت': 'Notifications are on',
    'الإشعارات شغالة على التليفون ده.': 'Notifications are on for this phone.', 'ابعتلي إشعار تجربة': 'Send me a test notification', 'اتبعت. هيظهر خلال ثواني.': 'Sent. It will appear in a few seconds.',
    'هيوصلك إشعار على التليفون حتى لو التطبيق مقفول: طلبات الإجازات والرد عليها، والتعيين على مشروع، وتسجيل العمالة اليومي، ورسايل محادثات مشروعاتك، والحسابات الجديدة.': 'You get a phone notification even when the app is closed: leave requests and replies, project assignments, daily labor, project chat messages and new accounts.',
    'الإشعارات مقفولة من إعدادات التليفون. افتح إعدادات التليفون ← الإشعارات، واسمح للتطبيق، وبعدها ارجع هنا.': 'Notifications are blocked in the phone settings. Open phone settings → Notifications, allow the app, then come back.',
    'على الآيفون لازم تثبّت التطبيق الأول: من Safari دوس زرار المشاركة، وبعدها «إضافة إلى الشاشة الرئيسية». افتحه من الأيقونة الجديدة وارجع للصفحة دي.': 'On iPhone you must install the app first: in Safari tap Share, then "Add to Home Screen". Open it from the new icon and return to this page.',
    'المتصفح ده مش بيدعم الإشعارات. افتح التطبيق من Chrome على الأندرويد، أو من Safari على الآيفون.': 'This browser does not support notifications. Open the app in Chrome on Android, or Safari on iPhone.',
    'المتصفح ده مش مدعوم للإشعارات': 'This browser is not supported for notifications', 'الإشعارات لحسابات إيميلات الشركة.': 'Notifications are for company email accounts.',
    'ما سمحتش بالإشعارات. افتح إعدادات التليفون ← الإشعارات، واسمح للتطبيق.': 'Notifications were not allowed. Open phone settings → Notifications and allow the app.',
    'الإشعارات لسه بتتجهّز على السيرفر.': 'Notifications are still being set up on the server.', 'التطبيق لسه بيجهّز نفسه. اقفله وافتحه تاني وجرّب.': 'The app is still getting ready. Close it, reopen it and try again.',
    'الإشعارات شغالة': 'Notifications are working', 'هيوصلك هنا كل جديد يخصك.': 'Everything new for you will arrive here.', 'أهلًا بيك في تطبيق المرمم المصري.': 'Welcome to the Egyrestorer app.',
    'اتعيّنت على مشروع': 'You were assigned to a project', 'بقيت مدير مشروع': 'You are now a project manager', 'حساب جديد مستني الموافقة': 'New account awaiting approval',
    'طلب إجازة جديد من': 'New leave request from', 'طلب إجازة مستني مدير المشروع:': 'Leave request awaiting the project manager:', 'طلب إجازة مستني الموارد البشرية:': 'Leave request awaiting HR:',
    'اتوافق على إجازتك': 'Your leave was approved', 'اترفض طلب إجازتك': 'Your leave request was rejected',
    // ===== شروط الإجازات والتقرير الطبي =====
    'الإجازة الاعتيادية لازم تتطلب قبلها بـ 3 أيام على الأقل. أول يوم متاح:': 'Annual leave must be requested at least 3 days ahead. First available day:',
    'الإجازة المرضية لازم معاها تقرير طبي (صورة أو PDF). لو مش لاقي مكان ترفعه، اقفل التطبيق وافتحه تاني علشان يتحدّث.': 'Sick leave needs a medical report (photo or PDF). If you cannot see where to attach it, close the app and open it again to update.',
    'لازم ترفع التقرير الطبي مع الطلب. تقدر تبعته لحد 30 يوم من بداية الإجازة.': 'You must attach the medical report. You can send the request up to 30 days after the leave started.',
    'التقرير الطبي (مطلوب)': 'Medical report (required)', 'اختار صورة أو PDF': 'Choose a photo or PDF', 'التقرير بتفتحه إنت والموارد البشرية بس.': 'Only you and HR can open the report.',
    'فتح التقرير الطبي': 'Open medical report', 'التقرير الطبي مرفق': 'Medical report attached', 'بجهّز التقرير…': 'Preparing the report…', 'بفتح التقرير…': 'Opening the report…',
    'التقرير نزل على جهازك': 'The report was downloaded', 'اختار صورة أو ملف PDF.': 'Choose a photo or a PDF file.', 'ملف التقرير كبير. أقصى حجم 5 ميجا.': 'The report file is too large. Maximum 5 MB.',
    'مش قادر أقرا الملف.': 'The file could not be read.', 'التقرير الطبي لازم يكون صورة أو ملف PDF.': 'The medical report must be a photo or a PDF file.', 'تقرير طبي': 'Medical report',
    'التقرير الطبي بيفتحه صاحبه والموارد البشرية بس.': 'Only its owner and HR can open the medical report.', 'الطلب ده مفيهوش تقرير طبي.': 'This request has no medical report.',
    // ===== استيراد الأنشطة =====
    'استيراد الأنشطة': 'Import activities',
    'ارفع ملف Excel بتاع الأنشطة وربطها ببنود المقايسة (شيت «الأنشطة»)، وهتشوف معاينة قبل الحفظ.': 'Upload the Excel file of activities and their BOQ links (sheet «الأنشطة»). You will see a preview before saving.',
    'اختار ملف Excel': 'Choose Excel file', 'اختار ملف تاني': 'Choose another file', 'طباعة PDF': 'Print PDF', 'رفع ملف الكميات': 'Upload quantities file',
    'تحديث الكميات من Excel': 'Update quantities from Excel', 'بند هيتحدّث': 'items to update', 'من غير تغيير': 'unchanged', 'اختار ملف Excel (.xlsx).': 'Choose an Excel file (.xlsx).',
    'الصق الأنشطة كلها مرة واحدة من Excel أو JSON بدل ما تدخلها نشاط نشاط، وهتشوف معاينة قبل الحفظ.': 'Paste all activities at once from Excel or JSON instead of entering them one by one. You will see a preview before saving.',
    'من Excel: حدد الـ 12 عمود بالترتيب ده وانسخهم والصقهم هنا (سطر العناوين بيتشال لوحده):': 'From Excel: select the 12 columns in this order, copy and paste them here (a header row is removed automatically):',
    'أو الصق JSON (مصفوفة أنشطة). النشاط اللي مالوش بند مقايسة وحدته % وكميته 100.': 'Or paste JSON (an array of activities). An activity with no BOQ item gets unit % and quantity 100.',
    'كود النشاط': 'Activity code', 'منفذ قبل التسجيل': 'Done before recording', 'وصف العمل': 'Work description',
    'نشاط جديد': 'new activities', 'هيتحدّث': 'to update', 'فيه أخطاء': 'with errors', 'غلط': 'Error', 'السطر': 'Row',
    'المنفذ زي ما هو': 'Done quantity kept', 'التنبيهات دي ما بتمنعش الحفظ.': 'These warnings do not block saving.',
    'الصق الأنشطة الأول': 'Paste the activities first', 'مالقيتش أنشطة — اتأكد من ترتيب الأعمدة': 'No activities found — check the column order',
    'اسم النشاط فاضي': 'Activity name is empty', 'الإدارة المسؤولة فاضية': 'Responsible department is empty', 'تاريخ البداية غلط': 'Invalid start date', 'تاريخ النهاية غلط': 'Invalid end date',
    'النهاية قبل البداية': 'End is before start', 'الكمية المخططة لازم تبقى رقم أكبر من صفر': 'Planned quantity must be a number above zero', 'الوحدة فاضية': 'Unit is empty',
    '«منفذ قبل التسجيل» لازم يبقى رقم': '“Done before recording” must be a number', 'المنفذ قبل التسجيل أكبر من الكمية المخططة': 'Done before recording is more than the planned quantity',
    'الـ JSON مش سليم': 'The JSON is not valid', 'الإدارة مش من القايمة': 'Department is not in the list', 'الحالة مش من القايمة': 'Status is not in the list',
    'بند المقايسة مش موجود في مقايسة المشروع': 'BOQ item is not in the project BOQ', 'النشاط متكرر في اللي لصقته، أول مرة في سطر': 'Activity repeated in the pasted rows, first seen in row',
    'الكمية المخططة أقل من المنفذ المتسجل': 'Planned quantity is less than the recorded done quantity', 'مجموع الكميات المخططة مش زي كمية المقايسة': 'Total planned quantity differs from the BOQ quantity', 'بحمّل مقايسة المشروع…': 'Loading the project BOQ…', 'مقايسة المشروع ما اتحمّلتش. جرّب المعاينة تاني.': 'The project BOQ did not load. Try the preview again.',
    // ===== رفع المقايسة من تبويب الكميات =====
    'رفع المقايسة وتحديثها بقى من تبويب «المقايسة والكميات» في ملف المشروع، وبتظهر هنا لوحدها علشان تختار البند.': 'The BOQ is now uploaded and updated from the «BOQ & Quantities» tab in the project file. It shows here automatically so you can pick the item.',
    'فتح المقايسة والكميات': 'Open BOQ & Quantities',
    'المقايسة لسه ما اترفعتش': 'The BOQ has not been uploaded yet',
    'السطر اللي مالوش رقم بيبقى مجموعة. أو ارفع ملف CSV.': 'A row with no number becomes a group. Or upload a CSV file.',
    'السطر اللي مالوش رقم بيبقى مجموعة. أو ارفع ملف Excel أو CSV.': 'A row with no number becomes a group. Or upload an Excel or CSV file.', 'ملف Excel أو CSV': 'Excel or CSV file',
    'وانسخها والصقها هنا.': 'then copy and paste them here.',
    'رفع المقايسة': 'Upload BOQ',
    'النشاط': 'Activity', 'المكان': 'Location', 'البداية': 'Start', 'الإدارة المسؤولة': 'Responsible department', 'الكمية المخططة': 'Planned quantity', 'بند المقايسة': 'BOQ item', 'النهاية': 'End'
  };

  var AR = /[؀-ۿ]/;
  var EDGE_L = /^[^؀-ۿA-Za-z0-9]+/, EDGE_R = /[^؀-ۿA-Za-z0-9]+$/;
  function core(s) { return s.replace(EDGE_L, '').replace(EDGE_R, ''); }
  function punct(s) {
    return s.replace(/؟/g, '?').replace(/،/g, ',').replace(/؛/g, ';').replace(/[→←]/g, function (c) { return c === '→' ? '←' : '→'; });
  }
  var MAP = {}, MULTI = [], SINGLE = [];
  Object.keys(D).forEach(function (k) {
    var c = core(k); if (!c || MAP[c]) return;
    var v = D[k];
    // لو المفتاح فيه رموز على الأطراف، الرموز الأصلية بترجع من النص نفسه، فناخد قلب الترجمة بس
    MAP[c] = k === c ? v : (v.replace(EDGE_L, '').replace(EDGE_R, '') || v);
    if (/\s/.test(c)) MULTI.push(c); else SINGLE.push(c);
  });
  MULTI.sort(function (a, b) { return b.length - a.length; });
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  var SINGLE_RE = SINGLE.length ? new RegExp('(^|[^\\u0600-\\u06FF])(' + SINGLE.sort(function (a, b) { return b.length - a.length; }).map(esc).join('|') + ')(?=$|[^\\u0600-\\u06FF])', 'g') : null;

  var cache = {};
  function tr(s) {
    if (!s || !AR.test(s)) return s;
    if (cache.hasOwnProperty(s)) return cache[s];
    var out, c = core(s);
    if (MAP[c]) {
      var i = s.indexOf(c);
      out = punct(s.slice(0, i)) + MAP[c] + punct(s.slice(i + c.length));
    } else {
      out = s;
      for (var j = 0; j < MULTI.length; j++) {
        if (out.indexOf(MULTI[j]) >= 0) out = out.split(MULTI[j]).join(MAP[MULTI[j]]);
      }
      // الكلمات المفردة بتتترجم بس لو كل الكلام العربي الباقي معروف (علشان ما نلخبطش أسماء وبيانات المستخدم)
      var words = out.match(/[؀-ۿ]+/g);
      if (SINGLE_RE && words && words.every(function (w) { return MAP.hasOwnProperty(w); })) {
        out = out.replace(SINGLE_RE, function (m, pre, w) { return pre + MAP[w]; });
      }
      // لو لسه فيه عربي (بيانات المستخدم) السهم يفضل زي ما هو، وإلا هيتقلب مع كل مراجعة ويفضل يلف
      var arrows = AR.test(out.replace(/[؟،؛]/g, '')); out = arrows ? out.replace(/؟/g, '?').replace(/،/g, ',').replace(/؛/g, ';') : punct(out);
    }
    // جمع بسيط: "2 Project" ← "2 Projects"
    out = out.replace(/\b(\d+)(\s+)(Project|project|item|level|day|request|line|Employee|Space|Zone|photo)\b(?!s)/g, function (m, n, sp, w) { return +n === 1 ? m : n + sp + w + 's'; });
    out = out.replace(/\b1(\s+)(items|photos|days|zones|hours|elements|leaves|spaces)\b/g, function (m, sp, w) { return '1' + sp + w.slice(0, -1); });
    cache[s] = out;
    return out;
  }
  I18N.tr = tr;

  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, PRE: 1 };
  function skip(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP[e.tagName] || e.isContentEditable || (e.classList && e.classList.contains('nt'))) return true;
    }
    return false;
  }
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var FLIPPED = new WeakSet();
  function doEl(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute && el.getAttribute(ATTRS[i]);
      if (v && AR.test(v)) { var tv = tr(v); if (tv !== v) el.setAttribute(ATTRS[i], tv); }
    }
    if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit') && AR.test(el.value)) { var tb = tr(el.value); if (tb !== el.value) el.value = tb; }
  }
  // بنغيّر النص بس لو اتغيّر فعلًا، وإلا الـ observer هيفضل يلف على نفسه
  function setText(n) { var t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; }
  function walk(root) {
    if (root.nodeType === 3) {
      if (AR.test(root.nodeValue) && !skip(root.parentNode)) setText(root);
      return;
    }
    if (root.nodeType !== 1) return;
    if (root.classList && root.classList.contains('nt')) return;
    if (!skip(root.parentNode)) doEl(root);
    if (skip(root)) return;
    var all = root.querySelectorAll('[placeholder],[title],[aria-label],[alt],input[type=button],input[type=submit]');
    // الـ placeholder بتاع textarea بيتترجم، بس النص اللي جواها لأ
    for (var i = 0; i < all.length; i++) if (!all[i].classList.contains('nt') && !skip(all[i].parentNode)) doEl(all[i]);
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = tw.nextNode())) {
      if (AR.test(n.nodeValue)) list.push(n);
      // سهم الكروت يبص يمين في الإنجليزي (مرة واحدة لكل نص، وإلا هيفضل يتقلب)
      else if (!FLIPPED.has(n) && /^\s*[←→]\s*$/.test(n.nodeValue)) { FLIPPED.add(n); n.nodeValue = punct(n.nodeValue); }
    }
    for (var k = 0; k < list.length; k++) if (!skip(list[k].parentNode)) setText(list[k]);
  }

  // رسايل alert / confirm / prompt
  var A = window.alert, C = window.confirm, P = window.prompt;
  window.alert = function (m) { return A.call(window, tr(String(m))); };
  window.confirm = function (m) { return C.call(window, tr(String(m))); };
  window.prompt = function (m, d) { return P.call(window, tr(String(m)), d); };

  // التواريخ بالإنجليزي
  function fixLoc(fn) {
    return function (loc, o) { if (typeof loc === 'string' && /^ar/i.test(loc)) loc = 'en-GB'; return fn.call(this, loc, o); };
  }
  Date.prototype.toLocaleDateString = fixLoc(Date.prototype.toLocaleDateString);
  Date.prototype.toLocaleTimeString = fixLoc(Date.prototype.toLocaleTimeString);
  Date.prototype.toLocaleString = fixLoc(Date.prototype.toLocaleString);

  document.addEventListener('DOMContentLoaded', function () {
    document.title = tr(document.title);
    walk(document.body);
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'characterData') { walk(m.target); continue; }
        if (m.type === 'attributes') { if (!skip(m.target.parentNode)) doEl(m.target); continue; }
        for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  });
})();
