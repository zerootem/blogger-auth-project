# نظام مصادقة Blogger — مود ويب

مشروع SolidJS وTypeScript يضيف تسجيل دخول Google أو رابط دخول بالبريد إلى مدونة Blogger. يتحقق Supabase Auth من الجلسات، وتحفظ قاعدة PostgreSQL الملفات الشخصية ورسائل المجتمع. يعتمد التطبيق على سياسات RLS في قاعدة البيانات، لا على قيم `localStorage`.

## الحالة الحالية

- ملفات البناء ثابتة الأسماء: `auth.js` و`auth.css` و`toast.js` و`toast.css` و`fab.js` و`fab.css`.
- ينشئ كل بناء `assets/version.json`. يفحص التطبيق هذا الملف عند التشغيل، ثم كل خمس دقائق وعند عودة الصفحة إلى الواجهة.
- بيانات الدخول والملفات الشخصية والرسائل تُقرأ من Supabase. يحدّث التطبيق آخر ظهور كل دقيقة عندما تكون الصفحة مفتوحة ومرئية.
- أوقفت لوحة الإدارة القديمة لأنها لم تكن تملك تحقق صلاحيات على الخادم.
- لا تُظهر الإحصائيات عنوان IP أو معلومات جهاز غير موثّقة.

## المتطلبات

- Node.js 20.19 أو أحدث.
- مشروع Supabase.
- نطاق نشر HTTPS لملفات البناء، مثل Cloudflare Pages.
- نطاق المدونة الذي سيحمّل التطبيق.

## إعداد Supabase

1. أنشئ مشروع Supabase، ثم حدّث `src/config/supabase.ts` بقيمة Project URL ومفتاح `anon` الخاص بالمشروع. مفتاح `anon` مصمم للاستخدام في المتصفح؛ لا تضع مفتاح `service_role` في هذا المستودع أو القالب.
2. طبّق ملفات SQL في `supabase/migrations/` بترتيب أسمائها الزمني، أو نفّذها عبر Supabase CLI. تنشئ جداول المجتمع وسياسات RLS، وتحافظ على الجداول القديمة `profiles` و`sessions` وبياناتها مع منع الوصول إليها من واجهة API.
3. في Supabase Dashboard، فعّل Google من **Authentication → Providers**. سجّل عنوان callback الذي يعرضه Supabase في إعدادات OAuth لدى Google.
4. أضف عناوين المدونة ونطاق ملفات البناء وعنوان التطوير المحلي إلى **Authentication → URL Configuration → Redirect URLs**. يتطلب OAuth أن يكون كل عنوان عودة مسموحًا به في Supabase.
5. فعّل تسجيل الدخول بالبريد. استخدم مزود SMTP خاصًا قبل فتح الخدمة للجمهور، واضبط قالب الرسالة ليرجع إلى عنوان Blogger أو صفحة التطبيق.
6. اختبر Google ورابط البريد على النطاق المنشور، ثم اختبر الجداول بسياسات RLS بحسابين مختلفين. لا تُعطّل RLS.

تستخدم المصادقة واجهات Supabase OAuth وOTP. لا يحتاج التطبيق إلى Google Identity Client ID في القالب. قيم `allowedDomains` داخل JavaScript ليست حاجزًا أمنيًا؛ قائمة عناوين العودة في إعدادات Supabase هي التي تتحكم في إعادة التوجيه.

## التشغيل والفحوص

```bash
npm install
npm run dev
npm run build
npm test
npm audit --omit=dev
```

تتطلب اختبارات `npm test` تشغيل البناء أولًا. تتحقق من الملفات المنشورة، وملف الإصدار، وبعض خصائص الترحيل الأمني. لا تستبدل الاختبارات الساكنة اختبار تسجيل الدخول على مشروع Supabase الفعلي.

## النشر على Cloudflare Pages

- Build command: `npm run build`
- Output directory: `dist`
- أعد بناء المشروع وانشره بعد كل تعديل.
- يحتفظ `public/_headers` بملفات JavaScript وCSS قابلة لإعادة التحقق، ويمنع تخزين `version.json` في المتصفح.

لا تعدّل أسماء الملفات الناتجة في القالب بعد كل بناء؛ الأسماء ثابتة. تأكد أن رابط `assetsBaseUrl` ينتهي بشرطة `/` ويشير إلى جذر النشر، لا إلى مجلد `assets`.

## ربط ملفات التطبيق بقالب Blogger

ضع عنصر الجذر في القالب حيث تريد تركيب التطبيق، وأضف الروابط التالية قبل تحميل وحدات JavaScript. استبدل `https://YOUR-PAGES-DOMAIN/` بنطاق Pages الفعلي:

```html
<div id="modpro-auth-root"></div>

<script>
  window.__MOD_AUTH_CONFIG__ = {
    assetsBaseUrl: 'https://YOUR-PAGES-DOMAIN/'
  };
</script>
<link rel="stylesheet" href="https://YOUR-PAGES-DOMAIN/assets/auth.css">
<link rel="stylesheet" href="https://YOUR-PAGES-DOMAIN/assets/toast.css">
<script type="module" src="https://YOUR-PAGES-DOMAIN/assets/auth.js"></script>
<script type="module" src="https://YOUR-PAGES-DOMAIN/assets/toast.js"></script>
```

إذا أردت الزر العائم، أضف `fab.css` و`fab.js` بالطريقة نفسها. يحتاج قالب Blogger إلى تعريف أزرار الحساب وربطها بالدوال التي يوفرها التطبيق، مثل `openAccountSheet()` و`openCommunityMembers()` و`openStatsPage()` و`handleLogout()`.

يكتب التطبيق بعض بيانات العرض إلى مفاتيح `localStorage` القديمة لكي تحدّث قائمة الحساب الموجودة في القالب. هذه البيانات للعرض فقط. كل عمليات الحساب والرسائل تُرفض من قاعدة البيانات ما لم تصدر عن جلسة Supabase صالحة وسياسة RLS تسمح بها.

## التنبيهات وتحديث النسخة

التنبيه لا يعتمد على مدة الخمول أو تغييرات DOM. يختلف معرّف البناء داخل `toast.js` عن `assets/version.json` عند نشر نسخة أحدث، فيظهر التنبيه. يعيد زر التحديث تحميل الصفحة بعنوان مؤقت جديد، بينما تفرض ترويسات الملفات إعادة التحقق من وحدات JavaScript وCSS.

## حدود التشغيل قبل الإطلاق

- لم تُطبّق الترحيلة على مشروع Supabase حي ولم يُختبر OAuth أو SMTP فعليًا. بيانات الحسابات والمجتمع التي كانت محفوظة محليًا لا تُنقل تلقائيًا؛ على الأعضاء تسجيل الدخول من جديد لإنشاء ملفاتهم على الخادم.
- يجب على مالك المشروع إعداد Google OAuth وعناوين العودة وSMTP في لوحتي Google وSupabase.
- شغّل البناء والاختبارات وتدقيق الحزم بعد تحديث الاعتماديات.
- لا تنشر التغييرات إلى Blogger أو Cloudflare حتى تطبق الترحيل وتنجح تجربة الدخول وتبادل الرسائل بحسابين.
