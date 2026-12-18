"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RotateCcw, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useInView } from "@/lib/hooks";
import { VerdictBadge } from "@/components/ui/Verdict";
import { cn } from "@/lib/utils";

const LINES = [
  { t: "int main() {", fix: false },
  { t: "  int n; cin >> n;", fix: false },
  { t: "  int total = 0;", fix: true },
  { t: "  for (int i = 0; i < n; i++) {", fix: false },
  { t: "    int x; cin >> x;", fix: false },
  { t: "    total += x;", fix: false },
  { t: "  }", fix: false },
  { t: "  cout << total;", fix: false },
  { t: "}", fix: false },
];

type Phase = "idle" | "judging" | "verdict" | "fixed";

/** Plays a scripted submission: judging → wrong answer → diagnosis → fix. */
export function DiagnosisDemo() {
  const { d } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, "-20% 0px");
  const [phase, setPhase] = useState<Phase>("idle");
  const [test, setTest] = useState(0);
  const [run, setRun] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    if (inView && !started.current) {
      started.current = true;
      setRun(1);
    }
  }, [inView]);

  useEffect(() => {
    if (!run) return;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(() => !cancelled && fn(), ms));
    at(0, () => {
      setPhase("judging");
      setTest(0);
    });
    for (let i = 1; i <= 9; i++) at(300 + i * 220, () => setTest(i));
    at(2500, () => setPhase("verdict"));
    at(5200, () => setPhase("fixed"));
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [run]);

  const diag = d.diag.overflow;

  return (
    <section className="bg-crema pb-24 md:pb-36" aria-labelledby="diag-title">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div>
          <h2 id="diag-title" className="display text-[clamp(2.2rem,5vw,4rem)]">
            {d.diag.title}
          </h2>
          <p className="mt-4 max-w-[30ch] text-lg text-muted">{d.diag.desc}</p>
          <ul className="mt-8 space-y-3 text-sm">
            {(["understanding", "edge_cases", "overflow", "complexity"] as const).map((k) => (
              <li key={k} className="flex items-center gap-3">
                <span className={cn("size-2 rounded-full", k === "overflow" ? "bg-bad" : "bg-cappuccino")} aria-hidden />
                <span className={k === "overflow" ? "font-semibold" : "text-muted"}>{d.diag[k].title}</span>
              </li>
            ))}
          </ul>
        </div>

        <div ref={box} className="relative">
          <div className="overflow-hidden rounded-[22px] bg-night text-crema shadow-[var(--shadow-lift)]">
            <div className="flex items-center justify-between border-b border-crema/10 px-5 py-3 text-xs text-crema/60">
              <span className="code" dir="ltr">
                sum.cpp
              </span>
              <button
                type="button"
                onClick={() => setRun((r) => r + 1)}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-crema/70 transition-colors hover:bg-crema/10 hover:text-crema"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                {d.diag.replay}
              </button>
            </div>
            <pre className="code overflow-x-auto px-5 py-4 text-[13px] leading-7 md:text-sm" dir="ltr">
              {LINES.map((l, i) => (
                <div
                  key={i}
                  className={cn(
                    "-mx-5 px-5 transition-colors duration-500",
                    l.fix && phase === "verdict" && "bg-bad-dark/15",
                    l.fix && phase === "fixed" && "bg-ok-dark/15",
                  )}
                >
                  <span className="me-4 inline-block w-4 text-end text-crema/30 select-none">{i + 1}</span>
                  {l.fix ? (
                    <>
                      {"  "}
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={phase === "fixed" ? "ll" : "int"}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          className={phase === "fixed" ? "text-ok-dark" : "text-caramel"}
                        >
                          {phase === "fixed" ? "long long" : "int"}
                        </motion.span>
                      </AnimatePresence>
                      {" total = 0;"}
                    </>
                  ) : (
                    <span>{l.t}</span>
                  )}
                </div>
              ))}
            </pre>
            <div className="flex min-h-14 items-center gap-3 border-t border-crema/10 px-5 py-3 text-sm" aria-live="polite">
              {phase === "judging" && (
                <>
                  <span className="relative flex size-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-caramel opacity-70" />
                    <span className="relative inline-flex size-2.5 rounded-full bg-caramel" />
                  </span>
                  <span className="text-crema/80">
                    {d.diag.judging} <span className="font-semibold tabular-nums text-crema">{test}</span>
                  </span>
                  <span className="ms-auto flex gap-1" aria-hidden>
                    {Array.from({ length: 9 }).map((_, i) => (
                      <span key={i} className={cn("h-1.5 w-3 rounded-full transition-colors", i < test ? "bg-ok-dark" : "bg-crema/15")} />
                    ))}
                  </span>
                </>
              )}
              {phase === "verdict" && <VerdictBadge verdict="wrong_answer" failedTest={9} className="bg-bad-dark/15 text-bad-dark" />}
              {phase === "fixed" && <VerdictBadge verdict="accepted" className="bg-ok-dark/15 text-ok-dark" />}
            </div>
          </div>

          <AnimatePresence>
            {(phase === "verdict" || phase === "fixed") && (
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12 }}
                transition={{ type: "spring", stiffness: 260, damping: 24 }}
                className="relative z-10 -mt-6 ms-6 rounded-2xl bg-white p-5 shadow-[var(--shadow-lift)] sm:ms-auto sm:max-w-sm md:-me-6"
              >
                <p className="flex items-center gap-2 text-xs font-semibold text-info">
                  <Sparkles className="size-3.5" aria-hidden />
                  {d.diag.likely}
                </p>
                <p className="mt-1.5 text-lg font-bold">{diag.title}</p>
                <p className="mt-1 text-sm text-muted">{diag.why}</p>
                <p className="mt-3 rounded-xl bg-crema px-3 py-2 text-sm">
                  <span className="font-semibold">{d.diag.fixLabel}: </span>
                  {diag.fix}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
