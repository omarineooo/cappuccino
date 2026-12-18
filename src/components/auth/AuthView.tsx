"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2 } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { BrewingCup } from "@/components/widgets/BrewingCup";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { services } from "@/lib/services";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function AuthView() {
  const { d } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useApp();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "signup" ? "signup" : "signin");
  const [form, setForm] = useState({ name: "", email: "", password: "", handle: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [busy, setBusy] = useState(false);
  const [cf, setCf] = useState<{ state: "idle" | "checking" | "done"; rating: number | null }>({ state: "idle", rating: null });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const validate = () => {
    const er: typeof errors = {};
    if (mode === "signup" && !form.name.trim()) er.name = d.auth.errName;
    if (!EMAIL_RE.test(form.email.trim())) er.email = d.auth.errEmail;
    if (form.password.length < 8) er.password = d.auth.errPassword;
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const checkHandle = async () => {
    const h = form.handle.trim();
    if (!h) return setCf({ state: "idle", rating: null });
    setCf({ state: "checking", rating: null });
    const rating = await services.codeforces.getRating(h);
    setCf({ state: "done", rating });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      // Move focus to the first invalid field
      requestAnimationFrame(() => document.querySelector<HTMLInputElement>("[aria-invalid=true]")?.focus());
      return;
    }
    setBusy(true);
    try {
      const user =
        mode === "signup"
          ? await services.auth.signUp({ name: form.name.trim(), email: form.email.trim(), password: form.password, cfHandle: form.handle.trim() || undefined })
          : await services.auth.signIn(form.email.trim(), form.password);
      setUser({ ...user, cfRating: cf.rating });
      router.push(user.level == null ? "/placement" : "/dashboard");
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
        <Link href="/" aria-label="Cappuccino home">
          <Logo tone="light" />
        </Link>
        <BrewingCup className="mx-auto h-72 w-auto" />
        <p className="display max-w-[14ch] text-5xl">{d.auth.side}</p>
      </aside>

      {/* Form side */}
      <main id="main" className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="lg:hidden" aria-label="Cappuccino home">
            <Logo />
          </Link>
          <LocaleToggle className="ms-auto hover:bg-crema-2" />
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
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

          <AnimatePresence mode="wait">
            <motion.h1
              key={mode}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="display text-4xl sm:text-5xl"
            >
              {mode === "signup" ? d.auth.signUpTitle : d.auth.signInTitle}
            </motion.h1>
          </AnimatePresence>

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

            <Button type="submit" size="lg" className="mt-2 w-full" disabled={busy}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {mode === "signup" ? d.auth.submitUp : d.auth.submitIn}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-muted">{d.auth.demo}</p>
        </div>
      </main>
    </div>
  );
}
