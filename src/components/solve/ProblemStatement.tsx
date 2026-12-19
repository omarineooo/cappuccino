"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Clock, Cpu, ExternalLink, Lock, Lightbulb } from "lucide-react";
import type { Problem } from "@/lib/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { services } from "@/lib/services";
import { cn, rankFor } from "@/lib/utils";
import { MathText } from "./MathText";

export function ProblemStatement({ problem, showSteps = true }: { problem: Problem; showSteps?: boolean }) {
  const { d } = useI18n();
  const rank = rankFor(problem.rating);

  return (
    // Problem text is English by product rule; it stays LTR inside Arabic layouts.
    <article className="space-y-7" dir="ltr" lang="en">
      <header>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="rounded-full px-2.5 py-1 text-white" style={{ background: rank.color }}>
            {problem.rating}
          </span>
          {problem.tags.map((tag) => (
            <span key={tag} className="rounded-full bg-crema-2 px-2.5 py-1 text-muted">
              {d.topics[tag]}
            </span>
          ))}
          {problem.source === "barista" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-night px-2.5 py-1 text-caramel">
              <Lock className="size-3" aria-hidden />
              Barista
            </span>
          )}
        </div>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight md:text-4xl">{problem.title}</h1>
        <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden />
            {d.solve.time}: {problem.timeLimitSec} {d.solve.sec}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="size-4" aria-hidden />
            {d.solve.memory}: {problem.memoryLimitMb} {d.solve.mb}
          </span>
          {problem.origin && (
            <a
              className="inline-flex items-center gap-1.5 underline decoration-cappuccino underline-offset-2 hover:text-espresso"
              href={`https://codeforces.com/problemset/problem/${problem.origin.contestId}/${problem.origin.index}`}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink className="size-4" aria-hidden />
              {d.solve.original}
            </a>
          )}
        </div>
      </header>

      <div className="text-[1.02rem] leading-relaxed whitespace-pre-line">
        <MathText text={problem.statement} />
      </div>

      <section>
        <h2 className="mb-1.5 font-bold">{d.solve.input}</h2>
        <div className="leading-relaxed text-espresso/85 whitespace-pre-line">
          <MathText text={problem.inputFormat} />
        </div>
      </section>
      <section>
        <h2 className="mb-1.5 font-bold">{d.solve.output}</h2>
        <div className="leading-relaxed text-espresso/85 whitespace-pre-line">
          <MathText text={problem.outputFormat} />
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-bold">{d.solve.samples}</h2>
        <div className="space-y-3">
          {problem.samples.map((s, i) => (
            <div key={i} className="grid overflow-hidden rounded-xl bg-white shadow-[inset_0_0_0_1px_rgb(53_37_31/0.08)] sm:grid-cols-2">
              <div className="border-b border-espresso/8 p-3 sm:border-e sm:border-b-0">
                <p className="mb-1 text-xs font-semibold text-muted">{d.solve.input}</p>
                <pre className="code text-sm whitespace-pre-wrap">
                  <MathText text={s.input} />
                </pre>
              </div>
              <div className="p-3">
                <p className="mb-1 text-xs font-semibold text-muted">{d.solve.output}</p>
                <pre className="code text-sm whitespace-pre-wrap">
                  <MathText text={s.output} />
                </pre>
              </div>
            </div>
          ))}
        </div>
      </section>

      {problem.note && (
        <section>
          <h2 className="mb-1.5 font-bold">{d.solve.note}</h2>
          <div className="text-espresso/85 whitespace-pre-line">
            <MathText text={problem.note} />
          </div>
        </section>
      )}

      {showSteps && <StepByStep problem={problem} />}
    </article>
  );
}

/** Hint → idea → approach. Each step is revealed on purpose, in order. */
function StepByStep({ problem }: { problem: Problem }) {
  const { d, dir } = useI18n();
  const [texts, setTexts] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = texts.length;
  const steps = [d.solve.hint, d.solve.idea, d.solve.approach].map((label, i) => ({ label, text: texts[i] }));

  const reveal = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const text = await services.ai.hint(problem, (open + 1) as 1 | 2 | 3);
      setTexts((all) => [...all, text]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl bg-crema-2 p-4 md:p-5" dir={dir}>
      <h2 className="mb-3 flex items-center gap-2 font-bold">
        <Lightbulb className="size-4 text-mocha" aria-hidden />
        {d.solve.hints}
      </h2>
      <ol className="space-y-2">
        {steps.map((s, i) => {
          const revealed = i < open;
          const next = i === open;
          return (
            <li key={s.label} className="rounded-xl bg-white/80">
              <button
                type="button"
                disabled={(!next && !revealed) || (next && loading)}
                onClick={() => next && reveal()}
                aria-expanded={revealed}
                className={cn(
                  "flex w-full items-center justify-between gap-3 px-4 py-3 text-start text-sm font-semibold transition-colors",
                  next && "hover:bg-white",
                  !next && !revealed && "cursor-not-allowed opacity-50",
                )}
              >
                <span className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-espresso text-xs text-crema">{i + 1}</span>
                  {s.label}
                </span>
                {next && <span className="text-mocha">{loading ? d.common.loading : d.solve.reveal}</span>}
              </button>
              <AnimatePresence initial={false}>
                {revealed && (
                  <motion.p
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden px-4 text-sm leading-relaxed text-espresso/85"
                    dir="ltr"
                    lang="en"
                  >
                    <span className="block pb-3">{s.text}</span>
                  </motion.p>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>
      {error && (
        <p className="mt-3 text-sm text-bad" role="alert" dir="auto">
          {error}
        </p>
      )}
    </section>
  );
}
