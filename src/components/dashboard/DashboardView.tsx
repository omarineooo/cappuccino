"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { ArrowUpRight, Flame } from "lucide-react";
import { PROBLEMS } from "@/lib/data/problems";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { problemHref, rankFor } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/Button";
import { VerdictBadge } from "@/components/ui/Verdict";
import { SkillRadar } from "@/components/widgets/SkillRadar";
import { TodaysCup } from "@/components/widgets/TodaysCup";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { PathCard } from "@/components/path/PathCard";

function CountUp({ to }: { to: number }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => Math.round(v).toString());
  useEffect(() => {
    const c = animate(mv, to, { duration: 1.2, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [to, mv]);
  return <motion.span>{text}</motion.span>;
}

const fade = (i: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.05 + i * 0.06, duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
});

export function DashboardView() {
  const { d, locale } = useI18n();
  const { user, submissions, solvedIds, triedIds, streak, todaySolved, skills, ready } = useApp();

  const level = user?.level ?? null;
  const next = useMemo(() => {
    const base = level ?? 800;
    return PROBLEMS.filter((p) => !solvedIds.has(p.id) && p.rating >= base - 100 && p.rating <= base + 300)
      .sort((a, b) => Math.abs(a.rating - base - 100) - Math.abs(b.rating - base - 100))
      .slice(0, 4);
  }, [level, solvedIds]);

  const weakest = useMemo(() => {
    // Lowest score wins; ties keep the topic order (basics first)
    return skills.reduce((a, b) => (b.value < a.value ? b : a), skills[0]);
  }, [skills]);

  const attempts = submissions.length;
  const accepted = submissions.filter((s) => s.result.verdict === "accepted").length;
  const accuracy = attempts ? Math.round((accepted / attempts) * 100) : 0;
  const rank = level != null ? rankFor(level) : null;

  if (!ready) return <div className="min-h-[60svh]" />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12">
      <motion.h1 {...fade(0)} className="display text-[clamp(2.2rem,5vw,3.6rem)]">
        {d.dashboard.hello}
        {user?.name ? `${locale === "ar" ? "،" : ","} ${user.name}` : ""}
      </motion.h1>

      <div className="mt-8 grid gap-4 md:grid-cols-12">
        {/* Level */}
        <motion.section {...fade(1)} className="grain relative overflow-hidden rounded-[24px] bg-night p-6 text-crema md:col-span-6 md:p-8 lg:col-span-5">
          <p className="text-sm font-semibold text-caramel">{d.dashboard.level}</p>
          {level != null && rank ? (
            <>
              <p className="display mt-3 text-7xl tabular-nums md:text-8xl rtl:text-end" dir="ltr">
                <CountUp to={level} />
              </p>
              <p className="mt-2 text-lg font-semibold" style={{ color: "#d5aa83" }}>
                {d.ranks[rank.key]}
              </p>
              <div className="mt-6 h-2 overflow-hidden rounded-full bg-crema/10">
                <motion.div
                  className="h-full rounded-full bg-caramel"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(4, Math.min(100, ((level - 800) / 1200) * 100))}%` }}
                  transition={{ duration: 1.2, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </>
          ) : (
            <>
              <p className="display mt-3 text-4xl">{d.dashboard.noLevel}</p>
              <ButtonLink href="/placement" variant="cream" className="mt-6">
                {d.dashboard.takeTest}
              </ButtonLink>
            </>
          )}
        </motion.section>

        {/* Today's cup */}
        <motion.section {...fade(2)} className="flex items-center gap-5 rounded-[24px] bg-crema-2 p-6 md:col-span-6 md:p-8 lg:col-span-4">
          <TodaysCup filled={todaySolved} className="h-28 w-auto shrink-0 md:h-32" />
          <div>
            <p className="font-semibold">{d.progress.todaysCup}</p>
            <p className="mt-1 text-sm text-muted">{todaySolved ? d.progress.cupDone : d.progress.cupEmpty}</p>
            <p className="mt-3 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-sm font-bold">
              <Flame className="size-4 text-mocha" aria-hidden />
              <span className="tabular-nums">{streak}</span>
              <span className="font-medium text-muted">{d.nav.streak}</span>
            </p>
          </div>
        </motion.section>

        {/* Stats */}
        <motion.section {...fade(3)} className="grid grid-cols-3 gap-2 rounded-[24px] bg-white p-4 md:col-span-12 md:p-6 lg:col-span-3 lg:grid-cols-1">
          {[
            { label: d.dashboard.solved, value: solvedIds.size },
            { label: d.dashboard.attempts, value: attempts },
            { label: d.dashboard.accuracy, value: accuracy, suffix: "%" },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-crema/60 px-3 py-3 lg:bg-transparent lg:px-0 lg:py-1">
              <p className="text-xs text-muted">{s.label}</p>
              <p className="text-2xl font-extrabold tabular-nums md:text-3xl rtl:text-end" dir="ltr">
                <CountUp to={s.value} />
                {s.suffix}
              </p>
            </div>
          ))}
        </motion.section>

        <motion.div {...fade(4)} className="empty:hidden md:col-span-12">
          <PathCard />
        </motion.div>

        {/* Next problems */}
        <motion.section {...fade(4)} className="rounded-[24px] bg-white p-6 md:col-span-7 md:p-8">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">{d.dashboard.next}</h2>
              <p className="text-sm text-muted">{d.dashboard.nextDesc}</p>
            </div>
            <Link href="/problems" className="text-sm font-semibold text-mocha hover:text-espresso">
              {d.nav.problems}
            </Link>
          </div>
          <ul className="mt-5 space-y-2">
            {next.map((p) => (
              <li key={p.id}>
                <Link href={problemHref(p.id)} className="group flex items-center justify-between gap-3 rounded-2xl bg-crema/60 px-4 py-3.5 transition-colors hover:bg-crema-2">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{p.title}</span>
                    <span className="text-xs text-muted">{d.topics[p.tags[0]]}</span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="font-extrabold tabular-nums" style={{ color: rankFor(p.rating).color }} dir="ltr">
                      {p.rating}
                    </span>
                    {triedIds.has(p.id) && <span className="size-2 rounded-full bg-warn" aria-label={d.problems.tried} />}
                    <ArrowUpRight className="size-4 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </motion.section>

        {/* Skill map */}
        <motion.section {...fade(5)} className="rounded-[24px] bg-white p-6 md:col-span-5 md:p-8">
          <h2 className="text-xl font-bold">{d.progress.skillMap}</h2>
          <div className="px-8 py-4">
            <SkillRadar skills={skills.slice(0, 8)} />
          </div>
          {weakest && (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-crema/60 px-4 py-3">
              <span className="text-sm">
                <span className="text-muted">{d.dashboard.weakest}: </span>
                <span className="font-semibold">{d.topics[weakest.topic]}</span>
              </span>
              <ButtonLink href={`/barista?topic=${weakest.topic}`} size="sm" variant="caramel">
                {d.dashboard.practiceTopic}
              </ButtonLink>
            </div>
          )}
        </motion.section>

        {/* Recent */}
        <motion.section {...fade(6)} className="rounded-[24px] bg-white p-6 md:col-span-12 md:p-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">{d.dashboard.recent}</h2>
            <Link href="/history" className="text-sm font-semibold text-mocha hover:text-espresso">
              {d.nav.history}
            </Link>
          </div>
          {submissions.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-crema/60 p-5 text-sm text-muted">{d.dashboard.noRecent}</p>
          ) : (
            <ul className="mt-4 divide-y divide-espresso/6">
              {submissions.slice(0, 5).map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <Link href={s.source === "barista" ? `/barista/${s.problemId}` : problemHref(s.problemId)} className="font-semibold hover:text-mocha">
                    {s.problemTitle}
                  </Link>
                  <span className="flex items-center gap-3 text-sm">
                    <VerdictBadge verdict={s.result.verdict} failedTest={s.result.failedTest} />
                    <span className="text-muted">
                      <TimeAgo iso={s.createdAt} />
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </motion.section>
      </div>
    </div>
  );
}
