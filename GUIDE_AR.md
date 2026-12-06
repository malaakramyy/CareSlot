# دليلك للمشروع

## عايزة تعدلي حاجة؟ روحي هنا
الكومنتات بالإنجليزي. دوري (Ctrl+Shift+F) على كلمة `HERE` هتلاقي أماكن الإضافة.

| المطلوب | السيرفر | الواجهة |
|---|---|---|
| إضافة دكتور | `server/routes/admin.js` | `client/src/pages/AddDoctorForm.jsx` (بيظهر في `Admin.jsx`) |
| إضافة تخصص | `server/routes/admin.js` | `client/src/pages/Admin.jsx` |
| إضافة ميعاد | `server/routes/slots.js` | `client/src/pages/Slots.jsx` |
| الحجز وطرق الدفع | `server/routes/appointments.js` | `client/src/pages/Booking.jsx` و`BookingForm.jsx` + `PAYMENT` في `client/src/api.js` |
| شكل صفوف الحجوزات والـ receipt | | `client/src/pages/AppointmentRow.jsx` |
| قبول ورفض وإلغاء | `server/routes/status.js` (`RULES`) | `client/src/pages/AppointmentRow.jsx` |
| فلتر بحث جديد | `server/routes/doctors.js` | `client/src/pages/Doctors.jsx` |
| صفحة جديدة | | `client/src/App.jsx` |
| الألوان (الأزرق والداكن) | | `client/public/style.css` (أول 3 سطور: `--main` للأزرق، `--btn` لون الأزرار) |
| الإيميلات (`اسم@careslot.com`) | `server/db/seed.js` | |
| الإجازة الأسبوعية (الجمعة) | `server/routes/slots.js` (`Friday`) و `seed.js` | `client/src/pages/Booking.jsx` (`isFriday`) |
| اختيار اليوم والمواعيد المتاحة | `doctors.js` (`mine`) | `client/src/pages/Booking.jsx` |
| عدد الكروت في الصف | | `style.css` (`.doctors .card`) |
| دكاترة التجربة | `server/db/seed.js` | |
| عمود جديد | ملف جديد `server/db/migrations/003_....sql` (الـ 002 فيه الخبرة وطريقة الدفع) | |

لو غيرتي في الواجهة شغلي `npm run build` تاني.

## مثال: دكتور اتطلب منك تضيفي حقل "رقم تليفون" للدكتور
1. ملف `003_phone.sql`: `ALTER TABLE doctors ADD COLUMN phone TEXT NOT NULL DEFAULT '';`
2. `server/routes/admin.js`: ضيفي `phone` في الـ schema وفي جملة `INSERT INTO doctors`.
3. `doctors.js`: ضيفي `d.phone` في `DOCTOR_SELECT`.
4. `AddDoctorForm.jsx`: ضيفي `<Field label="Phone" name="phone" required />`.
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
- **ازاي بنفرق بين upcoming و passed؟** في `DETAILS` جوه `server/appointmentData.js`: العمود `passed` بيبقى true لو الحجز خلص أو اتلغى أو وقته عدّى، والواجهة بس بتلوّن الصف.
- **امتى المريض يقيّم الدكتور؟** بعد ما الدكتور يعمل Mark completed، المريض يفتح View receipt ويختار النجوم (1 إلى 5)، والمتوسط بيظهر على كارت الدكتور. التقييم بيتسجل بس لو الحالة completed (`routes/status.js`).
- **ازاي بنمنع حجزين في نفس الوقت للمريض؟** السيرفر بيفحص أي حجز pending أو confirmed في نص ساعة قبل أو بعد الميعاد (`clash` في `routes/appointments.js`)، والواجهة بتعرض الميعاد برتقالي ومقفول.
- **هل الدفع حقيقي؟** لأ، الموقع بيسجل الطريقة المختارة بس (`payment_method`)، ومفيش بوابة دفع.
- **إيه حدود تصميمكم؟** الإشعارات والـ rate limit في ذاكرة سيرفر واحد، ولو كبرنا نستخدم Redis.

## الرفع أونلاين (Railway)
1. الكود على GitHub (من غير `.env`).
2. Railway: New Project ثم Deploy from GitHub repo (بيبني من الـ `Dockerfile`)، وضيفي PostgreSQL من نفس المشروع.
3. المتغيرات: `DATABASE_URL` و `NODE_ENV=production` و `APP_ORIGIN` (رابط الموقع بالظبط، من غيره تسجيل الدخول بيتحجب) ومفاتيح `CLOUDINARY_*` لو عايزة رفع سحابي.
4. من جهازك حطي رابط قاعدة Railway العام في `.env` وشغلي `npm run migrate` و `npm run seed` (مع `ALLOW_SEED=yes`) مرة واحدة، وبعدها رجعي الرابط المحلي.
5. الـ CI على GitHub بيشغل الاختبارات بس، والنشر بيتم من Railway تلقائي بعد كل push على main.

## Git للفريق
كل عضو من حسابه: branch باسم الميزة، commits صغيرة، pull request، وواحد تاني يراجع. الـ branches: `malak/auth-app-shell` و`rana/search-booking` و`rawan/appointment-lifecycle` و`retaj/admin-dashboard` و`youssef/realtime-devops`، وكلها بتتعمل من `refactor` وبتتدمج فيه، وبعدين `refactor` يتدمج في `main`. كل واحد لازم يشتغل ويعدل فعلاً في جزئه.

## قبل التسليم
- [ ] `npm install` و `npm test` على جهازك
- [ ] تجربة الأدوار التلاتة على رابط Railway
- [ ] الروابط في README، وأسماء الفريق والروابط في التقرير
- [ ] إضافة الدكتور collaborator
- [ ] راجعي سياسة استخدام الـ AI (القسم 5 في ملف المشروع) ووضحي للدكتور إنك استعنتي بيه
