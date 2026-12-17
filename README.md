# JudgeCraft · مدرّب مسائل ICPC

موقع بياخد مستوى الطالب وموضوعه، ويرجّعله ٥ مسائل من Codeforces مرتبة من الأسهل للأصعب،
بحيث يحلها في المتصفح وياخد حكم فوري وشرح عربي للغلط.

## التشغيل في 3 خطوات

```bash
npm install
npm run dev
```

افتح `http://localhost:3000`.

من غير أي مفاتيح الموقع شغال بالكامل على بيانات تجريبية: مسائل جاهزة، اختيار مستوى وموضوع،
محرر كود، وزرار حكم. أي خدمة مش متوصّلة بتطلع رسالة واضحة في مكانها بدل ما الصفحة تقع.

## الملفات

```
app/
  layout.js              الغلاف العام + الثيم + الخطوط
  page.js                الصفحة الرئيسية
  problems/page.js       قائمة المسائل (فلترة بالمستوى والموضوع)
  problems/[id]/page.js  صفحة المسألة: النص + المحرر + الحكم + الشرح
  login/page.js          تسجيل الدخول / حساب جديد
  auth/callback/route.js رجوع لينك تأكيد الإيميل
  api/problems/route.js  مسائل من Codeforces API
  api/submit/route.js    إنشاء submission على Judge0
  api/submission/[id]/route.js  الاستعلام عن النتيجة
  api/explain/route.js   شرح عربي من الـAI (مع rate limit)
components/              الواجهة (Navbar, CodeEditor, ProblemCard, ...)
constants/               المستويات، المواضيع، اللغات
mock/problems.js         بيانات تجريبية بنفس شكل بيانات الـAPI
services/                طبقة الاتصال بالـAPI (بترجع داتا تجريبية لو فشلت)
hooks/                   useTheme, useProblems, useSubmission
lib/supabase.js          دوال مشتركة + فحص المفاتيح
lib/supabase/client.js   عميل المتصفح
lib/supabase/server.js   عميل السيرفر + عميل الأدمن (service role)
middleware.js            تحديث جلسة Supabase مع كل طلب
scripts/import-problems.mjs  استيراد مسائل من Codeforces لـSupabase
supabase/schema.sql      الجداول + RLS
```

## المفاتيح: مكانها `.env.local`

انسخ `.env.example` لـ`.env.local` واملأ اللي محتاجه:

| المفتاح | بيجي من فين | بيعمل إيه |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | عنوان المشروع |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | نفس الصفحة | مفتاح عام، آمن في الفرونت |
| `SUPABASE_SERVICE_ROLE_KEY` | نفس الصفحة | **سيرفر بس**، بيتخطى RLS |
| `JUDGE0_URL` | سيرفر Judge0 بتاع اللجنة | عنوان الحكم، مثال `http://1.2.3.4:2358` |
| `JUDGE0_KEY` | لو بتستخدم RapidAPI | مفتاح الحكم |
| `JUDGE0_HOST` | لو بتستخدم RapidAPI | هوست الحكم |
| `AI_API_URL` | مزود الـAI | أي API متوافق مع OpenAI |
| `AI_API_KEY` | مزود الـAI | مفتاح الشرح |
| `AI_MODEL` | مزود الـAI | اسم الموديل |

أمثلة على `AI_API_URL`:

- OpenAI: `https://api.openai.com/v1` والموديل `gpt-4o-mini`
- Groq: `https://api.groq.com/openai/v1` والموديل `llama-3.3-70b-versatile`
- Gemini (متوافق OpenAI): `https://generativelanguage.googleapis.com/v1beta/openai` والموديل `gemini-2.0-flash`

`.env.local` في `.gitignore` من أول commit. عمره ما يروح جيت هاب.

## Supabase

1. اعمل مشروع جديد على [supabase.com](https://supabase.com).
2. SQL Editor → New query → الصق كل `supabase/schema.sql` → Run.
3. Authentication → Providers → Email: اقفل "Confirm email" لو عايز تسجيل دخول فوري في الديمو
   (الإيميل في الخطة المجانية محدود جدًا).
4. حط الـURL والمفاتيح في `.env.local` وشغّل السيرفر تاني.
5. استورد المسائل:

```bash
npm run import -- --min 800 --max 1000 --limit 20 --with-samples
```

`--with-samples` بيجيب نص المسألة والأمثلة من صفحة Codeforces (أبطأ، وبيستنى ثانية بين كل طلب).
لو سيبتها، بيتسجل الميتاداتا بس (الاسم، التقييم، المواضيع) وصفحة المسألة بتقول للطالب يفتحها على Codeforces.

> خطة Supabase المجانية بتوقف المشروع بعد أسبوع من غير استخدام. ادخل عليه قبل العرض بيوم.

## Judge0

الحكم محتاج سيرفر لينكس عليه Docker. الطريقة الرسمية من مستودع Judge0: استنسخ
[github.com/judge0/judge0](https://github.com/judge0/judge0)، اتبع خطوات الـREADME بتاعهم
(`docker compose up -d`)، والـAPI بيبقى على البورت `2358`.

بعدها حط العنوان في `.env.local`:

```
JUDGE0_URL=http://YOUR_SERVER_IP:2358
```

السيرفر ده بينفّذ كود ناس غريبة، فخليه معزول: مفيش مفاتيح المشروع عليه، ومفيش بيانات حقيقية،
وحدود الوقت والذاكرة مفعّلة (احنا بنبعت `cpu_time_limit: 5` و`memory_limit: 128000` مع كل طلب).

## النشر على Vercel

1. ارفع المشروع على GitHub (اتأكد إن `.env.local` مش مرفوع).
2. Vercel → Import Project → Framework: Next.js.
3. ضيف نفس المتغيرات في Settings → Environment Variables.
4. Deploy.

ملاحظة: route الحكم بيستعلم عن النتيجة من المتصفح، فمش بيقعد على الدالة أكتر من حد Vercel.

## حاجات لازم تعرفها

- **الحكم في وضع الديمو محاكاة.** من غير `JUDGE0_URL` مفيش تنفيذ حقيقي للكود، والصفحة بتقول ده
  بوضوح. أول ما تحط العنوان، الحكم بيبقى حقيقي.
- **Tailwind 3.** لو `create-next-app` عمل لك إعدادات Tailwind 4 (`@tailwindcss/postcss`)،
  شغّل `npm install` مرة واحدة بالـ`package.json` اللي جاي في الأرشيف عشان يظبط النسخة.
- لو عندك `next.config.ts` من الإنشاء القديم، امسحه. الملف المستخدم `next.config.mjs`.
- الشرح العربي محتاج `AI_API_KEY`. فيه rate limit بسيط (٥ طلبات في الدقيقة للـIP).
- شهادة الـSSL: لو الـVM بتاعة Judge0 من غير HTTPS، المتصفح بيشتغل معاها عادي لأن الطلب بيروح
  من السيرفر بتاعنا مش من المتصفح.
