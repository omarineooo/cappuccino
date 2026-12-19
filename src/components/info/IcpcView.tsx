"use client";

import { useEffect, useState } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Minus, Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;

/** A contest clock that runs down from 5:00:00 once, fast, then settles. */
function ContestClock() {
  const reduced = useReducedMotion();
  const [secs, setSecs] = useState(5 * 3600);
  useEffect(() => {
    if (reduced) return;
    const controls = animate(5 * 3600, 4 * 3600 + 59 * 60 + 12, {
      duration: 2.2,
      delay: 0.4,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setSecs(Math.round(v)),
    });
    // Then a real second-by-second tick.
    const tick = setInterval(() => setSecs((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => {
      controls.stop();
      clearInterval(tick);
    };
  }, [reduced]);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <p className="font-mono text-6xl font-medium tabular-nums tracking-tight text-caramel sm:text-8xl lg:text-9xl" dir="ltr" aria-hidden>
      {h}:{pad(m)}:{pad(s)}
    </p>
  );
}

interface Row {
  solved: boolean;
  minute: number;
  wrong: number;
}

/** Three problems, the way a scoreboard counts them. */
function PenaltyCalc() {
  const { d } = useI18n();
  const [rows, setRows] = useState<Row[]>([
    { solved: true, minute: 12, wrong: 0 },
    { solved: true, minute: 47, wrong: 2 },
    { solved: false, minute: 180, wrong: 3 },
  ]);
  const update = (i: number, patch: Partial<Row>) => setRows((r) => r.map((row, k) => (k === i ? { ...row, ...patch } : row)));
  const solved = rows.filter((r) => r.solved);
  const penalty = solved.reduce((sum, r) => sum + r.minute + 20 * r.wrong, 0);

  return (
    <div className="rounded-[28px] bg-night p-6 text-crema shadow-[var(--shadow-lift)] sm:p-8">
      <h3 className="text-lg font-bold">{d.icpc.calcTitle}</h3>
      <div className="mt-5 space-y-3">
        {rows.map((r, i) => (
          <div
            key={i}
            className={cn(
              "grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 rounded-2xl p-4 transition-colors sm:grid-cols-[auto_1fr_auto]",
              r.solved ? "bg-ok-dark/12" : "bg-crema/5",
            )}
          >
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={r.solved}
                onChange={(e) => update(i, { solved: e.target.checked })}
                className="size-4 accent-[var(--color-ok-dark)]"
              />
              <span dir="ltr" className="font-mono">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="sr-only">{d.icpc.calcSolved}</span>
            </label>
            <label className="flex items-center gap-3 text-sm text-crema/70">
              <span className="shrink-0">{d.icpc.calcMinute}</span>
              <input
                type="range"
                min={1}
                max={300}
                value={r.minute}
                onChange={(e) => update(i, { minute: Number(e.target.value) })}
                className="w-full accent-[var(--color-caramel)]"
              />
              <span className="w-9 font-mono text-crema tabular-nums" dir="ltr">
                {r.minute}
              </span>
            </label>
            <div className="col-span-2 flex items-center gap-2 text-sm sm:col-span-1">
              <span className="text-crema/70">{d.icpc.calcWrong}</span>
              <button
                type="button"
                onClick={() => update(i, { wrong: Math.max(0, r.wrong - 1) })}
                className="grid size-8 place-items-center rounded-full bg-crema/10 transition-colors hover:bg-crema/20"
                aria-label={`${d.icpc.calcWrong} −1`}
              >
                <Minus className="size-3.5" aria-hidden />
              </button>
              <span className="w-5 text-center font-mono tabular-nums">{r.wrong}</span>
              <button
                type="button"
                onClick={() => update(i, { wrong: Math.min(9, r.wrong + 1) })}
                className="grid size-8 place-items-center rounded-full bg-crema/10 transition-colors hover:bg-crema/20"
                aria-label={`${d.icpc.calcWrong} +1`}
              >
                <Plus className="size-3.5" aria-hidden />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-end justify-between border-t border-crema/10 pt-5" aria-live="polite">
        <p className="text-sm text-crema/70">
          <span className="display text-3xl text-crema">{solved.length}</span> {d.icpc.calcCount}
        </p>
        <p className="text-end text-sm text-crema/70">
          {d.icpc.calcTotal}
          <span className="block font-mono text-3xl text-caramel tabular-nums" dir="ltr">
            {penalty} <span className="text-base text-crema/60">{d.icpc.calcMinutes}</span>
          </span>
        </p>
      </div>
    </div>
  );
}

/** Fades up once on scroll. as="li" keeps lists valid. */
function Reveal({ children, className, delay = 0, as = "div" }: { children: React.ReactNode; className?: string; delay?: number; as?: "div" | "li" }) {
  const Tag = as === "li" ? motion.li : motion.div;
  return (
    <Tag
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 0.7, delay, ease }}
      className={className}
    >
      {children}
    </Tag>
  );
}

export function IcpcView() {
  const { d } = useI18n();
  const reduced = useReducedMotion();
  const verdictTone = ["text-ok-dark", "text-bad-dark", "text-warn-dark", "text-bad-dark", "text-info-dark"];

  return (
    <>
      <section className="grain relative overflow-hidden bg-night pb-20 pt-36 text-crema sm:pt-44">
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
          {/* The clock reads left to right; the flex row puts it at the start edge in Arabic too. */}
          <div className="flex">
            <ContestClock />
          </div>
          <motion.h1
            className="display mt-8 max-w-[14ch] text-5xl leading-[1.02] sm:text-7xl"
            initial={reduced ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease }}
          >
            {d.icpc.title}
          </motion.h1>
          <motion.p
            className="mt-5 max-w-xl text-lg text-crema/70"
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.4, ease }}
          >
            {d.icpc.desc}
          </motion.p>
          <a
            href="https://icpc.global"
            target="_blank"
            rel="noreferrer"
            className="group mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-caramel transition-colors hover:text-crema"
          >
            {d.icpc.official}
            <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 rtl:-scale-x-100" aria-hidden />
          </a>

          <ul className="mt-16 grid grid-cols-2 gap-px overflow-hidden rounded-[28px] bg-crema/10 lg:grid-cols-4" aria-label={d.icpc.formatTitle}>
            {d.icpc.format.map((f, i) => (
              <motion.li
                key={f.label}
                className="bg-night p-6 sm:p-8"
                initial={reduced ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.6 + i * 0.08, ease }}
              >
                <p className="display text-4xl sm:text-5xl rtl:text-end" dir="ltr">
                  {f.value}
                </p>
                <p className="mt-1 text-sm text-crema/60">{f.label}</p>
              </motion.li>
            ))}
          </ul>
        </div>
      </section>
      <div id="hero-end" aria-hidden />

      <section className="bg-crema py-24" aria-labelledby="scoring-title">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[1fr_1.15fr] lg:items-start">
          <Reveal>
            <h2 id="scoring-title" className="display text-4xl sm:text-5xl">
              {d.icpc.scoringTitle}
            </h2>
            <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted">{d.icpc.scoringBody}</p>
          </Reveal>
          <Reveal delay={0.1}>
            <PenaltyCalc />
          </Reveal>
        </div>
      </section>

      <section className="bg-crema-2 py-24" aria-labelledby="path-title">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal>
            <h2 id="path-title" className="display text-4xl sm:text-5xl">
              {d.icpc.pathTitle}
            </h2>
          </Reveal>
          {/* A real sequence, so the steps are numbered. */}
          <ol className="relative mt-12 grid gap-6 md:grid-cols-4">
            <motion.span
              className="absolute inset-x-0 top-5 hidden h-px origin-[0%_50%] bg-espresso/20 md:block rtl:origin-[100%_50%]"
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1.4, ease }}
              aria-hidden
            />
            {d.icpc.path.map((p, i) => (
              <Reveal as="li" key={p.title} delay={0.15 + i * 0.12} className="relative">
                  <span className={cn("relative grid size-10 place-items-center rounded-full font-mono text-sm font-bold", i === 3 ? "bg-espresso text-crema" : "bg-crema text-espresso ring-1 ring-espresso/15")}>
                    {i + 1}
                  </span>
                  <h3 className="mt-5 text-xl font-bold" dir="auto">
                    {p.title}
                  </h3>
                  <p className="mt-1 text-muted">{p.body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-crema py-24" aria-labelledby="verdicts-title">
        <div className="mx-auto grid max-w-7xl gap-16 px-5 sm:px-8 lg:grid-cols-2">
          <div>
            <Reveal>
              <h2 id="verdicts-title" className="display text-4xl">
                {d.icpc.verdictsTitle}
              </h2>
            </Reveal>
            <ul className="mt-8 divide-y divide-espresso/10">
              {d.icpc.verdicts.map((v, i) => (
                <Reveal as="li" key={v.name} delay={i * 0.05} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
                    <span className={cn("rounded-full bg-night px-3 py-1 font-mono text-sm", verdictTone[i])} dir="ltr">
                      {v.name}
                    </span>
                    <span className="text-muted">{v.body}</span>
                </Reveal>
              ))}
            </ul>
          </div>
          <div>
            <Reveal>
              <h2 className="display text-4xl">{d.icpc.rulesTitle}</h2>
            </Reveal>
            <ul className="mt-8 space-y-4">
              {d.icpc.rules.map((r, i) => (
                <Reveal as="li" key={r} delay={i * 0.05} className="flex gap-3 text-lg">
                    <span className="mt-2.5 size-2 shrink-0 rounded-full bg-caramel" aria-hidden />
                    {r}
                </Reveal>
              ))}
            </ul>
            <Reveal delay={0.2} className="mt-10">
              <ButtonLink href="/placement" size="lg">
                {d.icpc.cta}
              </ButtonLink>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
