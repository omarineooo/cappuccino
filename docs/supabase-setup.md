# Connecting Supabase

Accounts, unique usernames, the 6-digit email code and the login history all run
on Supabase. Until the two public env vars below exist the app keeps working on
the browser demo, so nothing breaks while you set this up.

## 1. Create the project and copy three keys

Supabase dashboard → **Project Settings → API**:

| Value | Where it goes |
| --- | --- |
| Project URL | `NEXT_PUBLIC_SUPABASE_URL` |
| `anon` / publishable key | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `service_role` / secret key | `SUPABASE_SERVICE_ROLE_KEY` |

Copy `.env.example` to `.env.local` and fill them in, then restart `npm run dev`.

- The two `NEXT_PUBLIC_` values are public by design: every table is protected by
  Row Level Security, so that key can only touch the signed-in user's own rows.
- `SUPABASE_SERVICE_ROLE_KEY` bypasses Row Level Security. It must never get a
  `NEXT_PUBLIC_` prefix, never be imported in a client component, and never be
  committed. Only `src/app/api/auth/login-event/route.ts` uses it, on the server.
  Without it everything still works; login rows then come from the browser
  (no IP address).

## 2. Run the schema

Supabase dashboard → **SQL Editor** → paste the whole of `supabase/schema.sql` →
**Run**. It is idempotent: run it again after every patch that touches the schema.

It creates `profiles` (unique username), `login_events`, `submissions`, the
sign-up trigger and the `username_available()` helper, and enables RLS so a user
can only read their own rows. Section 9 adds `solved_problems` (a problem counts
once), `problem_locks` (anti-cheat), `set_placement_level()` (the placement
level, once) and `award_solve()` (level gain after a verified Accepted, called by
the server only).
Section 10b adds `learning_paths` (My path: server only). Without it only that page
fails; the rest of the site works.

## 3. Make the 6-digit code actually arrive

Three settings in **Authentication**:

1. **Sign In / Providers → Email → Confirm email: ON.** With it off, sign-up
   returns a session immediately and no code is ever sent.
2. **Emails → Confirm signup**: the template must contain `{{ .Token }}`, for
   example:

   ```html
   <h2>Your Cappuccino code</h2>
   <p style="font-size:28px;letter-spacing:6px"><b>{{ .Token }}</b></p>
   ```

   The default template only has `{{ .ConfirmationURL }}`, which sends a link
   instead of a code — the code box would then never get a number to check.

   **Remove `{{ .ConfirmationURL }}` from this template.** Opening that link confirms
   the address at Supabase before our code runs. If a stranger registered the address
   first and the link is opened on another device, their password stays on the account.
   Only the code path can always replace it.
3. **SMTP (recommended before you demo it).** The built-in Supabase sender is
   rate-limited to a couple of messages per hour and often lands in spam. Set a
   custom SMTP under **Project Settings → Authentication → SMTP** (Resend,
   Brevo, or a Gmail app password all work) and set the sender name to
   Cappuccino.
4. **Emails → Magic link or OTP**: the same `{{ .Token }}` line, so "Sign in
   with an email code" gets a number too. Until you have custom SMTP the
   templates cannot be edited: the default email then carries a link instead,
   and that works as well — it goes through `/auth/callback` and signs in.

   **Settings that stop account theft** (Authentication → Sign In / Providers → Email):
   - **Email OTP length: 8** and **expiration: 600 seconds**. Wrong guesses do not use a
     code up, and Supabase limits guesses per address only, so somebody with many
     addresses can try a large part of all 6-digit codes while one is valid.
   - **Minimum password length: 8**.
   - **Require current password** when changing it: ON. The profile page sends it. Without
     this, a session left open on a shared computer is enough to take the account.
   - **Secure email change: ON**, so that a new address is confirmed from the old one too.
5. **URL Configuration → Redirect URLs**: add `http://localhost:3000/**` and
   your production address (`https://cappuccino.up.railway.app/**` today, or
   `https://your-domain/**` once a domain is linked). Without them, Google, GitHub and email links fall
   back to the Site URL and lose the next page. Set **Site URL** to the production
   address too.

## 3b. Google and GitHub sign-in

The callback for both providers is
`https://<project-ref>.supabase.co/auth/v1/callback` (shown on each provider's
page in **Sign In / Providers**).

- **GitHub**: github.com → Settings → Developer settings → OAuth Apps → New.
  Homepage `http://localhost:3000`, callback the URL above. Paste the Client ID
  and a new Client Secret into **Sign In / Providers → GitHub** and enable it.
- **Google**: console.cloud.google.com → APIs & Services → Credentials →
  Create OAuth client ID (Web application). Authorized redirect URI: the URL
  above. Paste the Client ID and Secret into **Sign In / Providers → Google**.

The app sends the student back through `/auth/callback`, which trades the code
for a session and records the sign-in.

## 3c. Bot protection with Cloudflare Turnstile

Every limit on the site is per account, so accounts must not be free for scripts.
Turnstile is Cloudflare's free CAPTCHA replacement; most students see nothing.
The site does not need to be behind Cloudflare.

1. dash.cloudflare.com → **Turnstile** → Add widget. Mode **Managed**, hostnames:
   your domain (and `localhost` for development).
2. Put the **Site key** in `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and **deploy**. It is
   read at build time, so a restart is not enough.
3. Only then: Supabase → **Authentication → Attack Protection** → Enable CAPTCHA
   protection → Turnstile → paste the **Secret key** → Save.

The order matters: with step 3 first, nobody can sign in until the new build is
live. To switch it off, undo step 3 first. Google and GitHub sign-in do not use it.

## 4. Try it

Sign up with a username, an email you can open, and a password of 8+ characters.
The form says "Available" or "already taken" before submitting. After submitting,
the code box appears; the code is valid for 10 minutes with the settings in step 3.

If a sign-up fails, the dashboard shows the reason under
**Authentication → Users** and **Logs → Auth logs**.

## Codeforces and passwords (no extra setup)

- Linking a handle calls `GET /api/codeforces/handle?handle=...`, which reads
  `codeforces.com/api/user.info` from the server. No API key is needed for public
  data. Codeforces allows one request every two seconds per IP, so the route is
  only hit when someone links or refreshes a handle.
- Changing the password asks for the current one first and checks it by signing
  in again, then calls `updateUser({ password })`. That also satisfies Supabase's
  "Secure password change" setting, so it can stay on.

## Importing the problems

`public.problems` is filled by one script, `scripts/import-problems.mjs`. It needs
the same `.env.local` (it reads `SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_URL`, plus
`SUPABASE_SERVICE_ROLE_KEY`).

```bash
node scripts/import-problems.mjs            # everything that fits the budget
node scripts/import-problems.mjs --limit 50 # a quick check
node scripts/import-problems.mjs --dry-run  # fetch and map, write nothing
```

Other flags: `--max-bytes` (default 350 MB of payload), `--batch` (default 20),
`--source dataset|codeforces`, `--metadata-only`.

What a good run prints:

```
Source: Hugging Face dataset open-r1/codeforces (filter API)
Budget: ~350.0 MB of payload (Supabase free tier is 500 MB)

[batch 1] 20 problems · 20 total · 287 tests · ~1.4 MB · skipped 0 · rating 800-999
...
Imported 2890 problems and 61240 tests in 145 batches.
Estimated payload written: ~348.2 MB.
Skipped 94: no tests 71, no statement 20, interactive 3.
Stopped in the 1500-1699 rating band: the next problem (1618/C) needs 4.1 MB and only 0.4 MB of the 350.0 MB budget is left.
Done in 214s.
```

Three things worth knowing:

- The dataset's `/rows` endpoint currently answers "Scan size limit exceeded"
  (its parquet files have no page index). The script says so and switches to
  `/filter` on the same dataset, which pages the same rows. If both are down it
  falls back to the Codeforces problemset API, which has no statements or tests;
  by default it then imports nothing (the rule is to skip problems without a
  statement or tests) and tells you to re-run later or use `--metadata-only`.
- The full dataset is about 1.2 GB of text, which does not fit the free tier.
  The script imports easiest-first and stops at the budget, naming the problem
  and the rating band where it stopped. Re-run with a higher `--max-bytes` after
  raising the plan, or leave it: everything under roughly 1500 is in.
- `problem_tests` is readable only with the service role. That is deliberate:
  the expected outputs must never reach a browser, so judging stays on the server.

## Common messages

| Message | Cause |
| --- | --- |
| This username is already taken | Someone has it. The unique index is case-insensitive. |
| This email already has an account | Supabase does not reveal addresses, so the form says this when the sign-up returns no identity. Sign in instead. |
| The code is wrong or has expired | Wrong digits, or older than an hour. Send a new code. |
| Too many tries | Built-in email rate limit. Wait a minute, or set custom SMTP. |
| We could not check that you are human | An ad blocker stopped challenges.cloudflare.com, the hostname is missing in the Turnstile widget, or the two keys are from different widgets. |
| Accounts are not connected yet | `NEXT_PUBLIC_SUPABASE_URL` / `ANON_KEY` are missing in `.env.local`. |

---

## بالعربي — الخطوات باختصار

1. اعمل مشروع Supabase، وانسخ من **Project Settings → API**: الـ URL، ومفتاح `anon`، ومفتاح `service_role`.
2. حطهم في `.env.local` (المفتاحين الأولانيين بـ `NEXT_PUBLIC_`، ومفتاح `service_role` من غير `NEXT_PUBLIC_` لأنه سري وبيفتح كل الجداول).
3. افتح **SQL Editor** والصق `supabase/schema.sql` كله واضغط **Run**. آمن تشغله تاني في أي وقت.
4. **Authentication → Providers → Email**: خلي **Confirm email** شغال.
5. **Authentication → Emails → Confirm signup**: ضيف `{{ .Token }}` في القالب. القالب الافتراضي بيبعت لينك بس، من غير الكود. وامسح `{{ .ConfirmationURL }}` منه: اللينك ممكن يسيب كلمة سر حد تاني على الحساب.
6. يفضل تحط SMTP خاص بك، لأن إيميل Supabase الافتراضي محدود (رسالتين في الساعة) وبيقع في الـ spam.
7. جرّب تسجيل حساب بإيميلك، وبعدها هتلاقي الكود في الإيميل، وسجل الدخول بيتسجل في صفحتك.

### المسائل (import)
بعد ما تشغّل `supabase/schema.sql`، شغّل في PowerShell من فولدر المشروع:

```
node scripts/import-problems.mjs
```

بيقرا المفاتيح من `.env.local` لوحده، وبيبدأ بأسهل المسائل، وبيقف لوحده قبل ما يعدّي 350 ميجا (الخطة المجانية 500). لو عايز تجربه الأول: `node scripts/import-problems.mjs --dry-run --limit 20`.
