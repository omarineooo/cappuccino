"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { AuthError, services } from "@/lib/services";
import type { UserProfile } from "@/lib/types";

/**
 * Account settings: the display name (the username never changes) and the
 * password. Changing the password asks for the current one first, so a session
 * left open on a shared laptop is not enough to take the account over.
 */
export function ProfileSettings({ profile, onChange }: { profile: UserProfile; onChange: (patch: Partial<UserProfile>) => void }) {
  const { d } = useI18n();
  const live = services.auth.isLive;

  const [name, setName] = useState(profile.name ?? "");
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameNote, setNameNote] = useState<string | null>(null);

  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwNote, setPwNote] = useState<string | null>(null);

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameBusy) return;
    const clean = name.trim();
    if (clean.length < 2 || clean.length > 40) {
      setNameError(d.settings.nameError);
      setNameNote(null);
      return;
    }
    setNameError(null);
    setNameNote(null);
    setNameBusy(true);
    try {
      const stored = await services.profile.updateName(clean);
      onChange({ name: clean });
      setNameNote(stored ? d.settings.nameSaved : d.settings.nameLocalOnly);
    } finally {
      setNameBusy(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwBusy) return;
    setPwError(null);
    setPwNote(null);

    if (pw.next.length < 8) return setPwError(d.settings.errShort);
    if (pw.next !== pw.confirm) return setPwError(d.settings.errMismatch);
    if (pw.next === pw.current) return setPwError(d.settings.errSame);

    setPwBusy(true);
    try {
      await services.auth.changePassword(pw.current, pw.next);
      setPw({ current: "", next: "", confirm: "" });
      setPwNote(d.settings.passwordSaved);
    } catch (error) {
      const code = error instanceof AuthError ? error.code : "unknown";
      setPwError(
        code === "invalid_credentials"
          ? d.settings.errCurrent
          : code === "weak_password"
            ? d.settings.errShort
            : code === "rate_limited"
              ? d.auth.errRateLimited
              : code === "captcha"
                ? d.auth.errCaptcha
                : code === "network"
                  ? d.auth.errNetwork
                  : code === "not_configured"
                    ? d.settings.demo
                    : d.auth.errUnknown,
      );
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <section className="rounded-[24px] bg-white p-6 md:col-span-12 md:p-8">
      <h2 className="text-xl font-bold">{d.settings.title}</h2>
      <p className="text-sm text-muted">{d.settings.desc}</p>

      <div className="mt-6 grid gap-8 md:grid-cols-2">
        {/* Display name */}
        <form onSubmit={saveName} noValidate className="space-y-3">
          <Field
            label={d.settings.nameLabel}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(null);
              if (nameNote) setNameNote(null);
            }}
            error={nameError ?? undefined}
            hint={d.settings.nameHint}
            autoComplete="name"
            maxLength={40}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={nameBusy || name.trim() === (profile.name ?? "").trim()}>
              {nameBusy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {d.settings.nameSave}
            </Button>
            {nameNote && (
              <span role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ok">
                <Check className="size-4" aria-hidden />
                {nameNote}
              </span>
            )}
          </div>
        </form>

        {/* Password */}
        <div className="md:border-s md:border-espresso/8 md:ps-8">
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{d.settings.password}</h3>
          {live ? (
            <form onSubmit={savePassword} noValidate className="mt-3 space-y-3">
              <p className="text-sm text-muted">{d.settings.passwordDesc}</p>
              <Field
                label={d.settings.current}
                type="password"
                dir="ltr"
                autoComplete="current-password"
                value={pw.current}
                onChange={(e) => {
                  setPw((p) => ({ ...p, current: e.target.value }));
                  if (pwError) setPwError(null);
                  if (pwNote) setPwNote(null);
                }}
              />
              <Field
                label={d.settings.next}
                type="password"
                dir="ltr"
                autoComplete="new-password"
                value={pw.next}
                onChange={(e) => {
                  setPw((p) => ({ ...p, next: e.target.value }));
                  if (pwError) setPwError(null);
                  if (pwNote) setPwNote(null);
                }}
              />
              <Field
                label={d.settings.confirm}
                type="password"
                dir="ltr"
                autoComplete="new-password"
                value={pw.confirm}
                onChange={(e) => {
                  setPw((p) => ({ ...p, confirm: e.target.value }));
                  if (pwError) setPwError(null);
                  if (pwNote) setPwNote(null);
                }}
                error={pwError ?? undefined}
              />
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={pwBusy || !pw.current || !pw.next || !pw.confirm}>
                  {pwBusy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  {d.settings.passwordSave}
                </Button>
                {pwNote && (
                  <span role="status" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ok">
                    <Check className="size-4" aria-hidden />
                    {pwNote}
                  </span>
                )}
              </div>
            </form>
          ) : (
            <p className="mt-3 rounded-2xl bg-crema/60 p-4 text-sm text-muted">{d.settings.demo}</p>
          )}
        </div>
      </div>
    </section>
  );
}
