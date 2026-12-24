# احسبلي (Ehsebly) — نظام طلبات واتساب

تطبيق أندرويد لإدارة طلبات واتساب للشركات الصغيرة في مصر والمنطقة العربية (MENA):
صندوق وارد، تحويل المحادثة لطلب، متابعة الطلب من الاستلام للتوصيل، كتالوج منتجات،
عملاء وقوالب رد سريعة، تقارير توصيل وتحصيل، وحاسبة تكلفة رسائل Meta.

**Ehsebly (احسبلي)** — an Android app for small MENA businesses to manage WhatsApp orders: inbox,
chat-to-order conversion, order pipeline, product catalog, customers with
quick-reply templates, delivery/collection reports, and a Meta messaging
cost calculator.

## المميزات / Features

- **٦ لغات**: عربي (افتراضي، RTL)، English، Français، Español، Türkçe، اردو (RTL)
- **لوحة متابعة**: طلبات وإيراد اليوم، رسم آخر ٧ أيام، الأكثر مبيعًا
- **صندوق وارد محاكى** (بيانات تجريبية موسومة بوضوح) مع تحويل المحادثة لطلب
- **خط طلبات كامل**: جديد ← مؤكد ← بيتحضّر ← خرج للتوصيل ← تم التوصيل / ملغي
- **تأكيد صريح قبل الشحن** — سكوت العميل مش تأكيد — مع قائمة تحقق إلزامية
- **تنبيهات خطر**: طلب مكرر، رفض سابق، عنوان ناقص (لتقليل خسائر الدفع عند الاستلام)
- إجمالي ثابت (أصناف + توصيل)، مسؤول لكل طلب، سبب رفض، دفع كاش/بطاقة/محفظة
- كتالوج منتجات (إضافة/تعديل/حذف/بحث/مخزون) ومشاركة الكتالوج
- عملاء بسجل طلبات وقوالب رد بروابط `wa.me`
- تقرير توصيل ورفض وتحصيل + حاسبة تكلفة رسائل Meta لمصر (تقديرات للتحقق)
- إعدادات: اسم النشاط، العملة، مناطق التوصيل ورسومها، تصدير CSV
- بيشتغل **أوفلاين**، وكل البيانات محفوظة على الجهاز (localStorage)
- **الاسم واللوجو**: «احسبلي» بلوجو كرتوني أصلي (فقاعة محادثة خضرا ماسكة ورقة طلب وقلم) مرسوم بالكود
- **إشعارات في معادها** (@capacitor/local-notifications): تذكير بطلب غير مؤكد بعد مدة تختارها،
  متابعة طلب خرج للتوصيل، وملخص يومي في وقت تختاره — من الإعدادات، مع زر إشعار تجريبي.
  على أندرويد 13+ لازم توافق على إذن الإشعارات أول مرة. الإشعارات بتتجدول على الجهاز
  وبتشتغل حتى والتطبيق مقفول، وبتتلغي/تتعدل تلقائيًا لما حالة الطلب تتغير.
- الشريط العلوي بيظهر في الشاشة الرئيسية بس، وباقي الشاشات مستقلة، مع مراعاة
  مساحات أمان أندرويد (شريط الحالة فوق وشريط التنقل تحت)

## ملحوظة مهمة / Important note

النسخة الحالية **محاكاة**: صندوق الوارد بيانات تجريبية، ومفيش ربط حقيقي بواتساب بعد.
الربط الحقيقي بـ **WhatsApp Business API** (استقبال رسائل العملاء فعليًا، قوالب معتمدة،
إرسال تلقائي) هو الخطوة الجاية، وبيحتاج حساب Meta Business ورقم مخصص ومزود خدمة (BSP).

This version is a **simulation**: the inbox uses clearly-labeled demo data.
Connecting the real **WhatsApp Business API** is the next step and requires a
Meta Business account, a dedicated number, and a BSP provider.

## التقنية / Tech

- [Capacitor](https://capacitorjs.com/) — واجهة ويب (HTML/CSS/JS بدون خطوة بناء) داخل تطبيق أندرويد أصلي
- `www/` — كود التطبيق كله في `index.html` واحد
- `android/` — مشروع أندرويد مولّد من Capacitor
- App ID: `com.mobayoumy.whatsapporders` — App name: **احسبلي**
- **الأيقونات وشاشة البداية** بتتولد تلقائيًا من اللوجو المرسوم في
  `scripts/generate-icons.mjs` (باستخدام sharp) بعد كل `npx cap sync` عن طريق
  سكربت npm اسمه `capacitor:sync:after`، فـ GitHub Actions بينتج أيقونات احسبلي
  من غير أي تعديل في الـ workflow. لتوليدها يدويًا: `npm run icons`

## بناء APK عبر GitHub Actions (الأسهل)

1. ارفع المشروع على GitHub.
2. أي push على فرع `main` هيشغّل workflow اسمه **Build Android APK** تلقائيًا
   (أو شغّله يدويًا من تبويب **Actions** ← **Run workflow**).
3. بعد ما يخلص، افتح الـ run ونزّل الـ artifact اللي اسمه
   `whatsapp-orders-debug-apk` — جواه `app-debug.apk` جاهز للتثبيت على أي تليفون أندرويد
   (فعّل "التثبيت من مصادر غير معروفة" لو طلب).

Push to GitHub; the **Build Android APK** workflow builds a debug APK and
uploads it as the `whatsapp-orders-debug-apk` artifact.

## بناء محليًا بـ Android Studio

المتطلبات: Node.js 20+، JDK 21، Android Studio (SDK 35).

```bash
npm install
npx cap sync android
npx cap open android   # يفتح Android Studio
```

من Android Studio: **Build ← Build App Bundle(s) / APK(s) ← Build APK(s)**،
أو من سطر الأوامر:

```bash
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

بعد أي تعديل في `www/` شغّل `npx cap sync android` قبل البناء.

## نسخة النشر على Google Play

الـ APK الحالي **debug** للتجربة. للنشر على المتجر هتحتاج نسخة release موقّعة
(keystore خاص بيك) وبناء AAB بـ `./gradlew bundleRelease`، وحساب Google Play
Developer، وسياسة خصوصية، واختبار مغلق (١٢ مختبِر / ١٤ يوم للحسابات الشخصية الجديدة).
