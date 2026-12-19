"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
import { AuthError, services } from "@/lib/services";
import { isValidUsername, normalizeUsername } from "@/lib/username";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup";
type Step = "form" | "code";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function AuthView() {
  const { d } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useApp();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "signin");
  const [step, setStep] = useState<Step>("form");
  const [form, setForm] = useState({ name: "", username: "", email: "", password: "", handle: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cf, setCf] = useState<{ state: "idle" | "checking" | "done" | "notfound"; rating: number | null }>({ state: "idle", rating: null });
  const [uname, setUname] = useState<{ state: "idle" | "checking" | "free" | "taken"; value: string }>({ state: "idle", value: "" });
  const [pendingEmail, setPendingEmail] = useState("");
  const [code, setCode] = useState("");
  const [resendIn, setResendIn] = useState(0);

  // Resend cooldown: one tick a second, set from a click, never during render.
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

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
        return d.auth.errCredentials;
      case "email_not_confirmed":
        return d.auth.errEmailNotConfirmed;
      case "invalid_code":
      case "code_expired":
        return d.auth.errCode;
      case "rate_limited":
        return d.auth.errRateLimited;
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
    if (form.password.length < 8) er.password = d.auth.errPassword;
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
    router.push(user.level == null ? "/placement" : "/dashboard");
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
    if (digits.length !== 6) {
      setFormError(d.auth.errCode);
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      const user = await services.auth.verifySignUpCode(pendingEmail, digits);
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
      await services.auth.resendSignUpCode(pendingEmail);
      setResendIn(60);
      setCode("");
      setNotice(d.auth.codeSent);
    } catch (error) {
      setFormError(messageFor(error));
    } finally {
      setBusy(false);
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
                  className={cn("relative z-10 h-10 rounded-full text-sm font-semibold transition-colors", mode === t.id ? "text-crema" : "text-muted hover:text-espresso")}
                >
                  {mode === t.id && (
                    <motion.span layoutId="auth-tab" className="absolute inset-0 -z-10 rounded-full bg-espresso" transition={{ type: "spring", stiffness: 400, damping: 34 }} />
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
                  {d.auth.codeDesc} <bdi className="font-semibold" dir="ltr">{pendingEmail}</bdi>
                </span>
              </p>

              <Field
                label={d.auth.codeLabel}
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                maxLength={6}
                autoFocus
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  if (formError) setFormError(null);
                }}
                error={formError ?? undefined}
                hint={notice ?? undefined}
                inputClassName="text-center text-xl font-bold tracking-[0.5em] tabular-nums"
              />

              <Button type="submit" size="lg" className="w-full" disabled={busy || code.replace(/\D/g, "").length !== 6}>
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
              <Field label={d.auth.email} type="email" autoComplete="email" inputMode="email" dir="ltr" value={form.email} onChange={set("email")} error={errors.email} />
              <Field
                label={d.auth.password}
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                dir="ltr"
                value={form.password}
                onChange={set("password")}
                error={errors.password}
              />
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
                {mode === "signup" ? d.auth.submitUp : d.auth.submitIn}
              </Button>
            </form>
          )}

          {!services.auth.isLive && <p className="mt-6 text-center text-xs text-muted">{d.auth.demo}</p>}
        </div>
      </main>
    </div>
  );
}
