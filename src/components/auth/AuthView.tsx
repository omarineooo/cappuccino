"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { safeNext } from "@/lib/server/safe-next";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { BrewingCup } from "@/components/widgets/BrewingCup";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { AuthError, services, type OAuthProvider } from "@/lib/services";
import { enabledProviders } from "@/lib/services/supabase/auth";
import { isValidUsername, normalizeUsername } from "@/lib/username";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup";
type Step = "form" | "code";
/** How an existing account signs in: a code emailed to it, or the password. */
type Method = "code" | "password";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Supabase decides how long the emailed code is (its setting allows 6 to 10 digits). */
const CODE_MIN = 6;
const CODE_MAX = 10;

export function AuthView() {
  const { d } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useApp();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "signin");
  const [step, setStep] = useState<Step>("form");
  // A password works at any hour; emailed codes depend on the project's mail quota.
  const [method, setMethod] = useState<Method>("password");
  /** Which flow the code screen finishes: a new account, or a passwordless sign-in. */
  const [codeFor, setCodeFor] = useState<"signup" | "signin">("signup");
  const [oauthBusy, setOauthBusy] = useState<OAuthProvider | null>(null);
  /** Providers this project has switched on. Null until the settings answer arrives. */
  const [providers, setProviders] = useState<Set<OAuthProvider> | null>(null);
  const [form, setForm] = useState({ name: "", username: "", email: "", password: "", handle: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [formError, setFormError] = useState<string | null>(params.get("error") === "oauth" ? d.auth.errOAuth : null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cf, setCf] = useState<{
    state: "idle" | "checking" | "done" | "notfound";
    rating: number | null;
  }>({ state: "idle", rating: null });
  const [uname, setUname] = useState<{
    state: "idle" | "checking" | "free" | "taken";
    value: string;
  }>({ state: "idle", value: "" });
  const [pendingEmail, setPendingEmail] = useState("");
  const [code, setCode] = useState("");
  const [resendIn, setResendIn] = useState(0);

  // Resend cooldown: one tick a second, set from a click, never during render.
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  // Once per page load: a provider that is switched off must not be offered.
  useEffect(() => {
    let live = true;
    enabledProviders().then(
      (on) => {
        if (live) setProviders(on);
      },
      () => {
        // No answer: leave every button as it is.
      },
    );
    return () => {
      live = false;
    };
  }, []);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }));
    if (k === "username") setUname({ state: "idle", value: e.target.value });
    if (k === "handle") setCf({ state: "idle", rating: null });
    if (formError) setFormError(null);
  };

  /** Turns a service failure into a sentence in the user's language. */
  const messageFor = (error: unknown) => {
    const code = error instanceof AuthError ? error.code : "unknown";
    switch (code) {
      case "username_taken":
        return d.auth.usernameTaken;
      case "username_invalid":
        return d.auth.errUsername;
      case "email_exists":
        return d.auth.errEmailExists;
      case "invalid_credentials":
        return mode === "signin" && method === "code" ? d.auth.errNoAccount : d.auth.errCredentials;
      case "email_not_confirmed":
        return d.auth.errEmailNotConfirmed;
      case "invalid_code":
      case "code_expired":
        return d.auth.errCode;
      case "rate_limited":
        return d.auth.errRateLimited;
      case "email_limit":
        return d.auth.errEmailLimit;
      case "captcha":
        return d.auth.errCaptcha;
      case "weak_password":
        return d.auth.errWeakPassword;
      case "not_configured":
        return d.auth.errNotConfigured;
      case "network":
        return d.auth.errNetwork;
      default:
        return d.auth.errUnknown;
    }
  };

  const validate = () => {
    const er: typeof errors = {};
    if (mode === "signup" && !form.name.trim()) er.name = d.auth.errName;
    if (mode === "signup" && !isValidUsername(form.username)) er.username = d.auth.errUsername;
    if (!EMAIL_RE.test(form.email.trim())) er.email = d.auth.errEmail;
    if ((mode === "signup" || method === "password") && form.password.length < 8) er.password = d.auth.errPassword;
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  /** Looks the handle up on Codeforces itself, so a typo is caught before signup. */
  const checkHandle = async () => {
    const h = form.handle.trim();
    if (!h) return setCf({ state: "idle", rating: null });
    setCf({ state: "checking", rating: null });
    const result = await services.codeforces.resolve(h);
    if (result.status === "found") return setCf({ state: "done", rating: result.user.rating });
    if (result.status === "not-found") return setCf({ state: "notfound", rating: null });
    setCf({ state: "idle", rating: null });
  };

  /** Checks the username while the user is still typing: on blur, not per keystroke. */
  const checkUsername = async () => {
    const value = normalizeUsername(form.username);
    if (!value) return setUname({ state: "idle", value: "" });
    if (!isValidUsername(value)) return setUname({ state: "taken", value });
    setUname({ state: "checking", value });
    const free = await services.auth.isUsernameAvailable(value);
    // Ignore a stale answer for a name the user already changed.
    setUname((u) => (u.value === value ? { state: free ? "free" : "taken", value } : u));
  };

  const finish = (user: Awaited<ReturnType<typeof services.auth.signIn>>, rating: number | null) => {
    setUser({ ...user, cfRating: rating ?? user.cfRating });
    // A new student takes the placement test first; anyone else goes back to the page
    // the login wall stopped them at.
    router.push(user.level == null ? "/placement" : safeNext(params.get("next")));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setNotice(null);
    setFormError(null);

    setBusy(true);
    try {
      if (mode === "signup") {
        if (!validate()) {
          requestAnimationFrame(() => document.querySelector<HTMLInputElement>("[aria-invalid=true]")?.focus());
          return;
        }
        const handle = form.handle.trim();
        // A handle is only linked when Codeforces knows it; a typo stops the signup.
        let rating = cf.rating;
        if (handle && cf.state !== "done") {
          setCf({ state: "checking", rating: null });
          const lookup = await services.codeforces.resolve(handle);
          if (lookup.status === "not-found") {
            setCf({ state: "notfound", rating: null });
            setFormError(d.profile.cfNotFound);
            return;
          }
          if (lookup.status === "found") {
            rating = lookup.user.rating;
            setCf({ state: "done", rating });
          } else {
            setCf({ state: "idle", rating: null });
          }
        }

        const result = await services.auth.signUp({
          name: form.name.trim(),
          username: normalizeUsername(form.username),
          email: form.email.trim(),
          password: form.password,
          cfHandle: handle || undefined,
        });

        if (result.status === "verify") {
          setPendingEmail(result.email);
          setCodeFor("signup");
          setStep("code");
          setResendIn(60);
          setCode("");
          return;
        }
        if (handle) void services.profile.saveCodeforces(handle, rating);
        finish(result.user, rating);
      } else {
        if (!validate()) {
          requestAnimationFrame(() => document.querySelector<HTMLInputElement>("[aria-invalid=true]")?.focus());
          return;
        }
        if (method === "code") {
          const email = form.email.trim().toLowerCase();
          const sent = await services.auth.sendSignInCode(email);
          setPendingEmail(email);
          setCodeFor("signin");
          setStep("code");
          setResendIn(60);
          setCode("");
          setNotice(sent.demoCode ? d.auth.demoCode.replace("{code}", sent.demoCode) : null);
          return;
        }
        const user = await services.auth.signIn(form.email.trim(), form.password);
        finish(user, null);
      }
    } catch (error) {
      setFormError(messageFor(error));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const digits = code.replace(/\D/g, "");
    if (digits.length < CODE_MIN) {
      setFormError(d.auth.errCode);
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      if (codeFor === "signin") {
        finish(await services.auth.verifySignInCode(pendingEmail, digits), null);
        return;
      }
      const user = await services.auth.verifySignUpCode(pendingEmail, digits, form.password);
      const handle = form.handle.trim();
      if (handle) void services.profile.saveCodeforces(handle, cf.rating);
      finish(user, cf.rating);
    } catch (error) {
      setFormError(messageFor(error));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (busy || resendIn > 0) return;
    setFormError(null);
    setBusy(true);
    try {
      let demo: string | undefined;
      if (codeFor === "signin") demo = (await services.auth.sendSignInCode(pendingEmail)).demoCode;
      else await services.auth.resendSignUpCode(pendingEmail);
      setResendIn(60);
      setCode("");
      setNotice(demo ? d.auth.demoCode.replace("{code}", demo) : d.auth.codeSent);
    } catch (error) {
      setFormError(messageFor(error));
    } finally {
      setBusy(false);
    }
  };

  const oauth = async (provider: OAuthProvider) => {
    if (oauthBusy) return;
    setFormError(null);
    setOauthBusy(provider);
    try {
      await services.auth.signInWithProvider(provider, safeNext(params.get("next")));
      // The browser is on its way to the provider; keep the spinner until it leaves.
    } catch (error) {
      setFormError(messageFor(error));
      setOauthBusy(null);
    }
  };

  const tabs: { id: Mode; label: string }[] = [
    { id: "signin", label: d.auth.signInTab },
    { id: "signup", label: d.auth.signUpTab },
  ];

  return (
    <div className="grid min-h-[100svh] lg:grid-cols-[1fr_1.1fr]">
      {/* Brand side */}
      <aside className="grain relative hidden flex-col justify-between overflow-hidden bg-night p-12 text-crema lg:flex">
        <Link href="/" aria-label={d.nav.home}>
          <Logo tone="light" />
        </Link>
        <BrewingCup className="mx-auto h-72 w-auto" />
        <p className="display max-w-[14ch] text-5xl">{d.auth.side}</p>
      </aside>

      {/* Form side */}
      <main id="main" className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="lg:hidden" aria-label={d.nav.home}>
            <Logo />
          </Link>
          <LocaleToggle className="ms-auto hover:bg-crema-2" />
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          {step === "form" && (
            <div className="relative mb-8 grid grid-cols-2 rounded-full bg-crema-2 p-1" role="tablist" aria-label={d.auth.signInTab}>
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === t.id}
                  onClick={() => {
                    setMode(t.id);
                    setErrors({});
                    setFormError(null);
                    setNotice(null);
                  }}
                  className={cn(
                    "relative z-10 h-10 rounded-full text-sm font-semibold transition-colors",
                    mode === t.id ? "text-crema" : "text-muted hover:text-espresso",
                  )}
                >
                  {mode === t.id && (
                    <motion.span
                      layoutId="auth-tab"
                      className="absolute inset-0 -z-10 rounded-full bg-espresso"
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 34,
                      }}
                    />
                  )}
                  {t.label}
                </button>
              ))}
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.h1
              key={step === "code" ? "code" : mode}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="display text-4xl sm:text-5xl"
            >
              {step === "code" ? d.auth.codeTitle : mode === "signup" ? d.auth.signUpTitle : d.auth.signInTitle}
            </motion.h1>
          </AnimatePresence>

          {step === "code" ? (
            <form onSubmit={verify} noValidate className="mt-8 space-y-4">
              <p className="flex items-start gap-2 rounded-2xl bg-crema-2 px-4 py-3 text-sm">
                <MailCheck className="mt-0.5 size-4 shrink-0 text-mocha" aria-hidden />
                <span>
                  {d.auth.codeDesc}{" "}
                  <bdi className="font-semibold" dir="ltr">
                    {pendingEmail}
                  </bdi>
                </span>
              </p>

              <Field
                label={d.auth.codeLabel}
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                maxLength={CODE_MAX}
                autoFocus
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, "").slice(0, CODE_MAX));
                  if (formError) setFormError(null);
                }}
                error={formError ?? undefined}
                hint={notice ?? undefined}
                inputClassName="text-center text-xl font-bold tracking-[0.3em] tabular-nums"
              />

              <Button type="submit" size="lg" className="w-full" disabled={busy || code.length < CODE_MIN}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {d.auth.codeSubmit}
              </Button>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep("form");
                    setCode("");
                    setFormError(null);
                    setNotice(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-mocha hover:text-espresso"
                >
                  <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden />
                  {d.auth.codeBack}
                </button>
                <button
                  type="button"
                  onClick={resend}
                  disabled={busy || resendIn > 0}
                  className="text-sm font-semibold text-mocha hover:text-espresso disabled:pointer-events-none disabled:text-muted"
                >
                  {resendIn > 0 ? d.auth.codeResendIn.replace("{s}", String(resendIn)) : d.auth.codeResend}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={submit} noValidate className="mt-8 space-y-4">
              <div className="grid gap-2 sm:grid-cols-2">
                {(["google", "github"] as const).map((p) => {
                  // Off in the project's settings: the button would only land the
                  // student on a raw JSON error, so it is shown as unavailable.
                  const off = providers !== null && !providers.has(p);
                  return (
                    <div key={p}>
                      <motion.button
                        type="button"
                        onClick={() => oauth(p)}
                        disabled={!!oauthBusy || off}
                        title={off ? d.auth.providerOff : undefined}
                        whileHover={off ? undefined : { y: -2 }}
                        whileTap={off ? undefined : { scale: 0.97 }}
                        className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-espresso/12 bg-white/60 px-4 text-sm font-semibold text-espresso transition-colors hover:border-espresso/25 hover:bg-white disabled:opacity-60"
                      >
                        {oauthBusy === p ? <Loader2 className="size-4 animate-spin" aria-hidden /> : p === "google" ? <GoogleMark /> : <GithubMark />}
                        {p === "google" ? d.auth.withGoogle : d.auth.withGithub}
                      </motion.button>
                      {off && <p className="mt-1.5 text-center text-[11px] font-medium text-muted">{d.auth.providerOff}</p>}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-3 py-1 text-xs font-medium text-muted" aria-hidden>
                <span className="h-px flex-1 bg-espresso/10" />
                {d.auth.or}
                <span className="h-px flex-1 bg-espresso/10" />
              </div>

              {mode === "signin" && (
                <div className="flex gap-1 rounded-full bg-crema-2 p-1 text-sm" role="radiogroup" aria-label={d.auth.signInTab}>
                  {(["code", "password"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={method === m}
                      onClick={() => {
                        setMethod(m);
                        setErrors({});
                        setFormError(null);
                      }}
                      className={cn(
                        "relative h-9 flex-1 rounded-full font-semibold transition-colors",
                        method === m ? "text-espresso" : "text-muted hover:text-espresso",
                      )}
                    >
                      {method === m && (
                        <motion.span
                          layoutId="auth-method"
                          className="absolute inset-0 rounded-full bg-crema shadow-[var(--shadow-soft)]"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 34,
                          }}
                        />
                      )}
                      <span className="relative">{m === "code" ? d.auth.methodCode : d.auth.methodPassword}</span>
                    </button>
                  ))}
                </div>
              )}
              <AnimatePresence initial={false}>
                {mode === "signup" && (
                  <motion.div
                    key="name"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <Field label={d.auth.name} autoComplete="name" value={form.name} onChange={set("name")} error={errors.name} />
                  </motion.div>
                )}
              </AnimatePresence>
              <AnimatePresence initial={false}>
                {mode === "signup" && (
                  <motion.div
                    key="username"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <Field
                      label={d.auth.username}
                      dir="ltr"
                      autoComplete="username"
                      spellCheck={false}
                      value={form.username}
                      onChange={set("username")}
                      onBlur={checkUsername}
                      error={errors.username}
                      hint={
                        uname.state === "checking" ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Loader2 className="size-3.5 animate-spin" aria-hidden /> {d.auth.usernameChecking}
                          </span>
                        ) : uname.state === "free" ? (
                          <span className="font-semibold text-ok">{d.auth.usernameFree}</span>
                        ) : uname.state === "taken" ? (
                          <span className="font-semibold text-bad">{d.auth.usernameTaken}</span>
                        ) : (
                          d.auth.usernameHint
                        )
                      }
                    />
                  </motion.div>
                )}
              </AnimatePresence>
              <Field
                label={d.auth.email}
                type="email"
                autoComplete="email"
                inputMode="email"
                dir="ltr"
                value={form.email}
                onChange={set("email")}
                error={errors.email}
              />
              {mode === "signin" && method === "code" ? (
                <p className="text-sm text-muted">{d.auth.codeHelp}</p>
              ) : (
                <Field
                  label={d.auth.password}
                  type="password"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  dir="ltr"
                  value={form.password}
                  onChange={set("password")}
                  error={errors.password}
                />
              )}
              <AnimatePresence initial={false}>
                {mode === "signup" && (
                  <motion.div
                    key="handle"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <Field
                      label={d.auth.handle}
                      dir="ltr"
                      autoComplete="off"
                      spellCheck={false}
                      value={form.handle}
                      onChange={set("handle")}
                      onBlur={checkHandle}
                      hint={
                        cf.state === "checking" ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Loader2 className="size-3.5 animate-spin" aria-hidden /> {d.auth.checking}
                          </span>
                        ) : cf.state === "notfound" ? (
                          <span className="font-semibold text-bad">{d.profile.cfNotFound}</span>
                        ) : cf.state === "done" ? (
                          cf.rating ? (
                            <span className="font-semibold text-ok">
                              {d.auth.found}: <span dir="ltr">{cf.rating}</span>
                            </span>
                          ) : (
                            d.auth.none
                          )
                        ) : (
                          d.auth.handleHint
                        )
                      }
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {formError && (
                <p className="rounded-2xl bg-bad/10 px-4 py-3 text-sm font-semibold text-bad" role="alert">
                  {formError}
                </p>
              )}

              <Button type="submit" size="lg" className="mt-2 w-full" disabled={busy}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {mode === "signup" ? d.auth.submitUp : method === "code" ? d.auth.sendCode : d.auth.submitIn}
              </Button>
            </form>
          )}

          {!services.auth.isLive && <p className="mt-6 text-center text-xs text-muted">{d.auth.demo}</p>}
        </div>
      </main>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1 .7-2.4 1.1-4 1.1-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.4 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1c.9-2.8 3.5-4.9 6.6-4.9Z" />
    </svg>
  );
}

function GithubMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
      <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3Z" />
    </svg>
  );
}
