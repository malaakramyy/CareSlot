# دليلك للمشروع

## عايزة تعدلي حاجة؟ روحي هنا
الكومنتات بالإنجليزي. دوري (Ctrl+Shift+F) على كلمة `HERE` هتلاقي أماكن الإضافة.

| المطلوب | السيرفر | الواجهة |
|---|---|---|
| إضافة دكتور | `server/routes/manage.js` | `client/src/pages/Manage.jsx` (Admin) |
| إضافة تخصص | `server/routes/manage.js` | `client/src/pages/Manage.jsx` |
| إضافة ميعاد | `server/routes/manage.js` (`/slots`) | `client/src/pages/Manage.jsx` (Slots) |
| الحجز وطرق الدفع | `server/routes/appointments.js` | `client/src/pages/Booking.jsx` + `PAYMENT` في `client/src/api.js` |
| شكل صفوف الحجوزات والـ receipt | | `client/src/pages/Appointments.jsx` (`AppointmentRow`) |
| قبول ورفض وإلغاء | `appointments.js` (`RULES`) | `client/src/pages/Appointments.jsx` |
| فلتر بحث جديد | `server/routes/doctors.js` | `client/src/pages/Public.jsx` |
| صفحة جديدة | | `client/src/App.jsx` |
| الألوان (الأزرق والداكن) | | `client/public/style.css` (أول 3 سطور: `--main` للأزرق، `--btn` لون الأزرار) |
| الإيميلات (`اسم@careslot.com`) | `server/db/seed.js` | |
| الإجازة الأسبوعية (الجمعة) | `manage.js` (`Friday`) و `seed.js` | `client/src/pages/Booking.jsx` (`isFriday`) |
| اختيار اليوم والمواعيد المتاحة | `doctors.js` (`mine`) | `client/src/pages/Booking.jsx` |
| عدد الكروت في الصف | | `style.css` (`.doctors .card`) |
| دكاترة التجربة | `server/db/seed.js` | |
| عمود جديد | ملف جديد `server/db/migrations/003_....sql` (الـ 002 فيه الخبرة وطريقة الدفع) | |

لو غيرتي في الواجهة شغلي `npm run build` تاني.

## مثال: دكتور اتطلب منك تضيفي حقل "رقم تليفون" للدكتور
1. ملف `003_phone.sql`: `ALTER TABLE doctors ADD COLUMN phone TEXT NOT NULL DEFAULT '';`
2. `manage.js`: ضيفي `phone` في الـ schema وفي جملة `INSERT INTO doctors`.
3. `doctors.js`: ضيفي `d.phone` في `DOCTOR_SELECT`.
4. `Manage.jsx`: ضيفي `<Field label="Phone" name="phone" required />`.
5. `npm run migrate && npm run build`

## أسئلة المناقشة
- **الباسورد بيتحفظ إزاي؟** متشفر بـ bcrypt، ومفيش طريقة نرجعه.
- **ليه session cookie مش JWT؟** أبسط، ونقدر نلغيها فوراً عند الخروج. العيب: كل طلب بيسأل الداتابيز.
- **لو اتنين حجزوا نفس الميعاد؟** `UPDATE ... WHERE is_booked = FALSE` جوه transaction، واحد بس بيرجع له صف. وكمان unique index.
- **منع SQL Injection؟** القيم بتتبعت منفصلة `$1`.
- **فين الـ RBAC؟** `requireRole` في `server/auth.js`، على السيرفر مش بس إخفاء أزرار.
- **فين الـ many-to-many؟** جدول `doctor_specialties`.
- **الإشعار اللحظي؟** `realtime.js`: نحفظه ونبعته على الـ WebSocket.
- **التذكير؟** `jobs.js` كل 10 دقايق، وعمود `reminded` بيمنع التكرار.
- **ازاي بنفرق بين upcoming و passed؟** في `DETAILS` جوه `appointments.js`: العمود `passed` بيبقى true لو الحجز خلص أو اتلغى أو وقته عدّى، والواجهة بس بتلوّن الصف.
- **امتى المريض يقيّم الدكتور؟** بعد ما الدكتور يعمل Mark completed، المريض يفتح View receipt ويختار النجوم (1 إلى 5)، والمتوسط بيظهر على كارت الدكتور. التقييم بيتسجل بس لو الحالة completed (`appointments.js`).
- **ازاي بنمنع حجزين في نفس الوقت للمريض؟** السيرفر بيفحص أي حجز pending أو confirmed في نص ساعة قبل أو بعد الميعاد (`clash` في `appointments.js`)، والواجهة بتعرض الميعاد برتقالي ومقفول.
- **هل الدفع حقيقي؟** لأ، الموقع بيسجل الطريقة المختارة بس (`payment_method`)، ومفيش بوابة دفع.
- **إيه حدود تصميمكم؟** الإشعارات والـ rate limit في ذاكرة سيرفر واحد، ولو كبرنا نستخدم Redis.

## الرفع أونلاين
1. اعملي repo على GitHub وارفعي الكود (من غير `.env`).
2. Neon: اعملي database وانسخي الـ connection string.
3. Cloudinary: انسخي الـ 3 مفاتيح. ولو رفع PDF ظهر بس مش بيفتح، فعّلي تسليم PDF من إعدادات الأمان.
4. Render: New ثم Blueprint ثم اختاري الـ repo، وحطي المتغيرات.
5. من جهازك حطي رابط Neon في `.env` وشغلي `npm run migrate` و `npm run seed` مرة واحدة، وبعدها رجعي الرابط المحلي.
6. من Render انسخي Deploy Hook وحطيه في GitHub Secrets باسم `RENDER_DEPLOY_HOOK`.
7. في Render اعملي أول Manual Deploy.
8. لو ربطتي دومين خاص ضيفي `APP_ORIGIN` بالرابط.

الخطة المجانية في Render بتنام بعد فترة خمول (والتذكيرات بتقف وهي نايمة). الـ rubric طالب من غير cold-start، فافتحي الموقع قبل المناقشة أو استخدمي خطة مدفوعة.

## Git للفريق
كل عضو من حسابه: branch باسم الميزة، commits صغيرة، pull request، وواحد تاني يراجع. وزعوا الشغل: (الدخول والأمان) (الدكاترة والبحث) (الحجز والملفات) (الأدمن والاختبارات). كل واحد لازم يشتغل ويعدل فعلاً في جزئه.

## قبل التسليم
- [ ] `npm install` و `npm test` على جهازك
- [ ] الرفع، وتجربة الأدوار التلاتة على الرابط
- [ ] الروابط في README، وأسماء الفريق والروابط في التقرير
- [ ] إضافة الدكتور collaborator
- [ ] راجعي سياسة استخدام الـ AI (القسم 5 في ملف المشروع) ووضحي للدكتور إنك استعنتي بيه
