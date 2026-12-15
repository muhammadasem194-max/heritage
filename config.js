// الإعدادات: Client ID من Google Cloud Console (OAuth client — Web application).
// ده مش سر، عادي يتنشر مع الآب.
window.HERITAGE_CONFIG = {
  clientId: '364434799844-17bee5d2l4o7up69p0se5lf8spo2t80k.apps.googleusercontent.com',
  // كود الإدارة (4 أرقام) لفتح تبويب «المساقط» — غيّره هنا وارفع الملف تاني.
  // ده قفل بسيط للفريق مش حماية كاملة: أي حد شاطر يقدر يشوف الملف ده.
  adminPin: '5555',
  // مكان ملفات المشروعات: 'google' أو 'onedrive'. بيتغيّر مرة واحدة يوم التحويل (بعد moveFinish على السيرفر).
  filesStore: 'google',
  // رابط سيرفر الحضور والانصراف (Apps Script web app — Deploy → Web app URL)
  attendanceUrl: 'https://script.google.com/macros/s/AKfycbyLYxfqafVTd5TUgC8i4bu0LvtF2tZ483T_BuhnSTDEjYHJTLee4vSTnlWJCk3OOWgiPA/exec',
  // دخول إيميلات الشركة (Supabase). المفتاح ده العام (publishable) — مش سري. الصلاحيات الحقيقية في قاعدة البيانات.
  supabaseUrl: 'https://ugrpvcjtvnnjdusitqyo.supabase.co',
  supabaseKey: 'sb_publishable_HOEBcfpPQVjXxwS8iOtDtA_GILt-xTS'
};
