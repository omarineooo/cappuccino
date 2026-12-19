"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  AtSign,
  CalendarDays,
  Check,
  Copy,
  ExternalLink,
  Flame,
  Loader2,
  LogIn,
  Mail,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { VerdictBadge } from "@/components/ui/Verdict";
import { CodeforcesCard } from "@/components/profile/CodeforcesCard";
import { ProfileSettings } from "@/components/profile/ProfileSettings";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { services } from "@/lib/services";
import type { ProfileData } from "@/lib/services";
import type { UserProfile } from "@/lib/types";
import { cn, problemHref, rankFor } from "@/lib/utils";

const fade = (i: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.04 + i * 0.05, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
});

export function ProfileView() {
  const { d, locale } = useI18n();
  const { user, submissions: localSubmissions, setUser, ready } = useApp();
  const [remote, setRemote] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    services.profile
      .load()
      .then((data) => {
        if (alive) setRemote(data);
      })
      .catch(() => {
        if (alive) setRemote(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const profile = remote?.profile ?? user;
  const submissions = remote && remote.submissions.length ? remote.submissions : localSubmissions;
  const logins = remote?.logins ?? [];

  /** Writes an edit to the account row and to the copy this browser keeps. */
  const update = (patch: Partial<UserProfile>) => {
    if (profile) setUser({ ...profile, ...patch });
    setRemote((current) => (current ? { ...current, profile: { ...current.profile, ...patch } } : current));
  };

  const stats = useMemo(() => {
    const solved = new Set(submissions.filter((s) => s.result.verdict === "accepted").map((s) => s.problemId));
    const attempts = submissions.length;
    const accepted = submissions.filter((s) => s.result.verdict === "accepted").length;
    return { solved: solved.size, attempts, accuracy: attempts ? Math.round((accepted / attempts) * 100) : 0 };
  }, [submissions]);

  const copyUsername = async () => {
    if (!profile?.username) return;
    try {
      await navigator.clipboard.writeText(profile.username);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked: the name is on screen anyway */
    }
  };

  if (!ready || loading) {
    return (
      <div className="mx-auto flex min-h-[50svh] max-w-5xl items-center justify-center gap-2 px-4 text-muted">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        <span className="text-sm">{d.profile.loading}</span>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <motion.div {...fade(0)} className="grain rounded-[24px] bg-night p-8 text-crema md:p-12">
          <h1 className="display text-[clamp(2rem,5vw,3rem)]">{d.profile.signInTitle}</h1>
          <p className="mt-3 max-w-md text-crema/80">{d.profile.signInDesc}</p>
          <ButtonLink href="/auth?mode=signin" variant="cream" size="lg" className="mt-8">
            <LogIn className="size-4" aria-hidden />
            {d.profile.signIn}
          </ButtonLink>
        </motion.div>
      </div>
    );
  }

  const rank = profile.level != null ? rankFor(profile.level) : null;
  const initial = (profile.name || profile.username || profile.email || "?").trim().charAt(0).toUpperCase();
  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timeFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  const rows: { Icon: typeof Mail; label: string; value: React.ReactNode }[] = [
    {
      Icon: AtSign,
      label: d.profile.username,
      value: (
        <span className="inline-flex items-center gap-2">
          <bdi dir="ltr" className="font-semibold">
            @{profile.username ?? "—"}
          </bdi>
          {profile.username && (
            <button
              type="button"
              onClick={copyUsername}
              className="inline-flex size-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-crema-2 hover:text-espresso"
              aria-label={copied ? d.profile.copied : d.profile.copyUsername}
              title={copied ? d.profile.copied : d.profile.copyUsername}
            >
              {copied ? <Check className="size-3.5 text-ok" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
            </button>
          )}
        </span>
      ),
    },
    { Icon: Mail, label: d.profile.email, value: <bdi dir="ltr">{profile.email || "—"}</bdi> },
    {
      Icon: CalendarDays,
      label: d.profile.joined,
      value: <span dir="ltr">{profile.joinedAt ? dateFmt.format(new Date(profile.joinedAt)) : "—"}</span>,
    },
    {
      Icon: Flame,
      label: d.profile.level,
      value:
        profile.level != null && rank ? (
          <span className="inline-flex items-center gap-2">
            <bdi dir="ltr" className="font-extrabold tabular-nums" style={{ color: rank.color }}>
              {profile.level}
            </bdi>
            <span className="text-sm text-muted">{d.ranks[rank.key]}</span>
          </span>
        ) : (
          <Link href="/placement" className="text-sm font-semibold text-mocha hover:text-espresso">
            {d.profile.takeTest}
          </Link>
        ),
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 md:py-12">
      {/* Header */}
      <motion.header {...fade(0)} className="flex flex-wrap items-center gap-4">
        <span aria-hidden className="display grid size-16 shrink-0 place-items-center rounded-full bg-espresso text-3xl text-crema">
          {initial}
        </span>
        <div className="min-w-0">
          <h1 className="display text-[clamp(1.9rem,4.5vw,2.8rem)] leading-tight">{profile.name || d.profile.title}</h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            {profile.username && (
              <bdi dir="ltr" className="font-semibold text-mocha">
                @{profile.username}
              </bdi>
            )}
            {profile.cfHandle && (
              <a
                href={`https://codeforces.com/profile/${encodeURIComponent(profile.cfHandle)}`}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 hover:text-espresso"
              >
                <bdi dir="ltr">{profile.cfHandle}</bdi>
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
          </p>
        </div>
        {rank && profile.level != null && (
          <span
            className="ms-auto inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold"
            style={{ color: rank.color, backgroundColor: `${rank.color}1a` }}
          >
            <Trophy className="size-4" aria-hidden />
            <bdi dir="ltr" className="tabular-nums">
              {profile.level}
            </bdi>
            <span className="font-medium">{d.ranks[rank.key]}</span>
          </span>
        )}
      </motion.header>

      <div className="mt-8 grid gap-4 md:grid-cols-12">
        {/* Account details */}
        <motion.section {...fade(1)} className="rounded-[24px] bg-white p-6 md:col-span-7 md:p-8">
          <h2 className="text-xl font-bold">{d.profile.account}</h2>
          <dl className="mt-5 space-y-1">
            {rows.map(({ Icon, label, value }) => (
              <div key={label} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-crema/60 px-4 py-3">
                <dt className="inline-flex items-center gap-2 text-sm text-muted">
                  <Icon className="size-4" aria-hidden />
                  {label}
                </dt>
                <dd className="text-sm">{value}</dd>
              </div>
            ))}
          </dl>
        </motion.section>

        {/* Codeforces */}
        <motion.div {...fade(2)} className="md:col-span-5">
          <CodeforcesCard profile={profile} onChange={update} />
        </motion.div>

        {/* Name + password */}
        <motion.div {...fade(3)} className="md:col-span-12">
          <ProfileSettings profile={profile} onChange={update} />
        </motion.div>

        {/* Stats */}
        <motion.section {...fade(4)} className="grid grid-cols-3 gap-2 rounded-[24px] bg-white p-4 md:col-span-12 md:p-6">
          {[
            { label: d.profile.solved, value: stats.solved },
            { label: d.profile.attempts, value: stats.attempts },
            { label: d.profile.accuracy, value: stats.accuracy, suffix: "%" },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-crema/60 px-4 py-3">
              <p className="text-xs text-muted">{s.label}</p>
              <p className="text-2xl font-extrabold tabular-nums md:text-3xl rtl:text-end" dir="ltr">
                {s.value}
                {s.suffix}
              </p>
            </div>
          ))}
        </motion.section>

        {/* Submissions */}
        <motion.section {...fade(5)} className="rounded-[24px] bg-white p-6 md:col-span-7 md:p-8">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">{d.profile.submissions}</h2>
              <p className="text-sm text-muted">{d.profile.submissionsDesc}</p>
            </div>
            <Link href="/history" className="whitespace-nowrap text-sm font-semibold text-mocha hover:text-espresso">
              {d.nav.history}
            </Link>
          </div>

          {submissions.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-crema/60 p-5 text-sm text-muted">{d.profile.noSubmissions}</p>
          ) : (
            <ul className="mt-4 divide-y divide-espresso/6">
              {submissions.slice(0, 12).map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
                  <Link
                    href={s.source === "barista" ? `/barista/${s.problemId}` : problemHref(s.problemId)}
                    className="min-w-0 flex-1 truncate font-semibold hover:text-mocha"
                  >
                    {s.problemTitle}
                  </Link>
                  <span className="flex items-center gap-3 text-sm">
                    <span className="font-bold tabular-nums" style={{ color: rankFor(s.rating).color }} dir="ltr">
                      {s.rating}
                    </span>
                    <VerdictBadge verdict={s.result.verdict} failedTest={s.result.failedTest} />
                    <span className="w-16 text-end text-xs text-muted">
                      <TimeAgo iso={s.createdAt} />
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </motion.section>

        {/* Login history */}
        <motion.section {...fade(6)} className="rounded-[24px] bg-white p-6 md:col-span-5 md:p-8">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <ShieldCheck className="size-5 text-mocha" aria-hidden />
            {d.profile.logins}
          </h2>
          <p className="mt-1 text-sm text-muted">{d.profile.loginsDesc}</p>

          {logins.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-crema/60 p-5 text-sm text-muted">
              {services.auth.isLive ? d.profile.noLogins : d.profile.demoNote}
            </p>
          ) : (
            <ul className="mt-4 space-y-1">
              {logins.map((event) => (
                <li key={event.id} className="rounded-2xl bg-crema/60 px-4 py-3">
                  <p className="flex items-center justify-between gap-2 text-sm font-semibold">
                    <span dir="ltr">{timeFmt.format(new Date(event.at))}</span>
                    <span className="text-xs font-medium text-muted">
                      {event.method === "password"
                        ? d.profile.methodPassword
                        : event.method === "code"
                          ? d.profile.methodCode
                          : d.profile.methodOauth}
                    </span>
                  </p>
                  <p className={cn("mt-0.5 truncate text-xs text-muted")} dir="ltr">
                    {[event.device, event.ip].filter(Boolean).join(" · ") || "—"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </motion.section>
      </div>
    </div>
  );
}
