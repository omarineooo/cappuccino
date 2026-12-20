"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { Check, Eye, Maximize, ShieldAlert, X } from "lucide-react";
import type { JudgeResult } from "@/lib/types";
import { placementPair } from "@/lib/data/problems";
import { MAX_ROUNDS, canAdvance, nextPlacement, startPlacement, type PlacementState } from "@/lib/placement";
import { useProctor } from "@/lib/useProctor";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { cn, rankFor, uid } from "@/lib/utils";
import { Logo } from "@/components/brand/Logo";
import { Button, ButtonLink } from "@/components/ui/Button";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { TodaysCup } from "@/components/widgets/TodaysCup";
import { SolveWorkspace } from "@/components/solve/SolveWorkspace";

type Phase = "intro" | "test" | "result";
const FLAG_AFTER = 3;

export function PlacementView() {
  const { d } = useI18n();
  const router = useRouter();
  const { user, setUser, setLevel } = useApp();
  const [phase, setPhase] = useState<Phase>("intro");
  const [state, setState] = useState<PlacementState>(() => startPlacement(null));
  const [solved, setSolved] = useState<[boolean | null, boolean | null]>([null, null]);
  const [active, setActive] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  /** Set when the guard closed a round, so the result says why it ended. */
  const [guardClosed, setGuardClosed] = useState(false);
  // Strict: the first violation closes this round's open problems as wrong.
  const failRoundRef = useRef<() => void>(() => {});
  const proctor = useProctor(phase === "test", () => failRoundRef.current());
  const flagged = proctor.leaves >= FLAG_AFTER;

  const pair = useMemo(() => placementPair(state.currentRating), [state.currentRating]);

  const begin = async () => {
    if (!user) setUser({ id: uid("guest"), name: "", email: "", level: null, joinedAt: new Date().toISOString() });
    setState(startPlacement(user?.cfRating ?? null));
    setSolved([null, null]);
    setActive(0);
    setGuardClosed(false);
    setPhase("test");
    await proctor.requestFullscreen();
  };

  const onJudged = (idx: 0 | 1) => (r: JudgeResult) => {
    setSolved((s) => {
      const next = [...s] as typeof s;
      next[idx] = (next[idx] ?? false) || r.verdict === "accepted";
      return next;
    });
  };

  const nextRound = () => {
    const result = nextPlacement(state, [!!solved[0], !!solved[1]], [pair[0].rating, pair[1].rating]);
    if (result.finished) {
      setState(result);
      setLevel(result.level!);
      setPhase("result");
      proctor.exitFullscreen();
      return;
    }
    setBanner(d.placement.roundUp);
    setTimeout(() => setBanner(null), 2200);
    setState(result);
    setSolved([null, null]);
    setActive(0);
  };

  const failRound = () => {
    setGuardClosed(true);
    const result = nextPlacement(state, [solved[0] === true, solved[1] === true], [pair[0].rating, pair[1].rating]);
    setState(result);
    setSolved([null, null]);
    setActive(0);
    if (result.finished) {
      setLevel(result.level!);
      setPhase("result");
      proctor.exitFullscreen();
    }
  };
  useEffect(() => {
    failRoundRef.current = failRound;
  });

  // The account's level is the server's decision; this page only shows it.
  const savedLevel = user?.level ?? state.level;

  // A guest who finishes keeps the level in their local profile
  useEffect(() => {
    if (phase === "result" && state.level != null && user && user.level == null) setLevel(state.level);
  }, [phase, state.level, user, setLevel]);

  return (
    <div className="flex min-h-[100svh] flex-col bg-crema">
      <header className="sticky top-0 z-40 border-b border-espresso/8 bg-crema/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:px-6">
          {phase === "test" ? (
            <Logo className="pointer-events-none" />
          ) : (
            <Link href="/" aria-label={d.nav.home}>
              <Logo />
            </Link>
          )}
          {phase === "test" && (
            <span className="ms-2 hidden text-sm font-semibold text-muted sm:inline">
              {d.placement.round} {state.rounds.length + 1} {d.placement.of} {MAX_ROUNDS}
            </span>
          )}
          <div className="ms-auto flex items-center gap-2">
            {phase === "test" && (
              <>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold",
                    flagged ? "bg-bad/10 text-bad" : proctor.leaves ? "bg-warn/10 text-warn" : "bg-crema-2 text-muted",
                  )}
                  title={d.placement.violations}
                >
                  <Eye className="size-4" aria-hidden />
                  <span className="sr-only">{d.placement.violations}: </span>
                  <span className="tabular-nums">{proctor.leaves}</span>
                </span>
                <button
                  type="button"
                  onClick={proctor.requestFullscreen}
                  className="hidden size-9 items-center justify-center rounded-full text-muted hover:bg-crema-2 hover:text-espresso md:inline-flex"
                  aria-label={d.placement.fullscreen}
                  title={d.placement.fullscreen}
                >
                  <Maximize className="size-4" />
                </button>
              </>
            )}
            {phase !== "test" && <LocaleToggle className="hover:bg-crema-2" />}
          </div>
        </div>
      </header>

      <AnimatePresence mode="wait">
        {phase === "intro" && (
          <motion.main
            key="intro"
            id="main"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-5 py-12 md:grid-cols-[1.1fr_0.9fr] md:py-20"
          >
            <div>
              <h1 className="display text-[clamp(2.6rem,6vw,4.8rem)]">{d.placement.introTitle}</h1>
              <p className="mt-4 max-w-[40ch] text-lg text-muted">{d.placement.introDesc}</p>
              <ol className="mt-8 space-y-3">
                {d.placement.rules.map((r, i) => (
                  <motion.li
                    key={r}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 + i * 0.08 }}
                    className="flex items-start gap-3"
                  >
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-espresso text-xs font-bold text-crema">{i + 1}</span>
                    <span>{r}</span>
                  </motion.li>
                ))}
              </ol>
              <p className="mt-6 flex max-w-[52ch] items-start gap-2 rounded-2xl bg-crema-2 p-4 text-sm text-muted">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-mocha" aria-hidden />
                {d.placement.honest}
              </p>
              <Button size="lg" className="mt-8" onClick={begin}>
                {d.placement.start}
              </Button>
            </div>
            <RoundLadder />
          </motion.main>
        )}

        {phase === "test" && (
          <motion.main
            key={`test-${state.currentRating}`}
            id="main"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-1 flex-col"
          >
            {/* Round bar */}
            <div className="flex flex-wrap items-center gap-2 border-b border-espresso/8 bg-white/60 px-4 py-2.5 sm:px-6">
              {pair.map((p, i) => (
                <button
                  key={p.id + i}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-pressed={active === i}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
                    active === i ? "bg-espresso text-crema" : "bg-white text-espresso shadow-[inset_0_0_0_1px_rgb(53_37_31/0.12)] hover:bg-crema-2",
                  )}
                >
                  {d.placement.problem} {i + 1}
                  <span className="tabular-nums opacity-70" dir="ltr">
                    {p.rating}
                  </span>
                  <StatusDot value={solved[i]} onDark={active === i} />
                </button>
              ))}
              <AnimatePresence>
                {banner && (
                  <motion.span initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-full bg-ok/10 px-3 py-1.5 text-sm font-semibold text-ok">
                    {banner}
                  </motion.span>
                )}
              </AnimatePresence>
              <Button size="sm" className="ms-auto" onClick={nextRound}>
                {solved[0] && solved[1] && canAdvance(state) ? d.placement.nextRound : d.placement.finish}
              </Button>
            </div>

            {pair.map((p, i) => (
              <div key={`${p.id}-${state.currentRating}-${i}`} className={active === i ? "block" : "hidden"}>
                <SolveWorkspace problem={p} mode="placement" onJudged={onJudged(i as 0 | 1)} />
              </div>
            ))}
          </motion.main>
        )}

        {phase === "result" && savedLevel != null && (
          <motion.main
            key="result"
            id="main"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-5 py-16 text-center"
          >
            {guardClosed && (
              <p role="alert" className="mb-8 flex max-w-md items-start gap-2 rounded-2xl bg-bad/10 px-4 py-3 text-start text-sm text-bad">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  <b className="block">{d.placement.warnTitle}</b>
                  {d.placement.warnDesc}
                </span>
              </p>
            )}
            <TodaysCup filled className="h-36 w-auto" />
            <p className="mt-6 font-semibold text-mocha">{d.placement.resultTitle}</p>
            <LevelReveal level={savedLevel} />
            <p className="mt-2 text-xl font-semibold">{d.ranks[rankFor(savedLevel).key]}</p>
            <p className="mt-3 text-muted">{d.placement.resultDesc}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2" dir="ltr">
              {state.rounds.map((r) => (
                <span key={r.rating} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold shadow-[var(--shadow-soft)]">
                  {r.rating}
                  {r.solved.map((s, i) => (s ? <Check key={i} className="size-3.5 text-ok" /> : <X key={i} className="size-3.5 text-bad" />))}
                </span>
              ))}
            </div>
            {flagged && <p className="mt-4 rounded-full bg-bad/10 px-4 py-2 text-sm font-semibold text-bad">{d.placement.flagged}</p>}
            <div className="mt-8 flex flex-col items-center gap-3">
              <Button size="lg" onClick={() => router.push("/dashboard")}>
                {d.placement.toDashboard}
              </Button>
              <ButtonLink href="/path" variant="ghost" size="sm">
                {d.path.chooseField}
              </ButtonLink>
              <p className="max-w-[40ch] text-sm text-muted">{d.path.optional}</p>
            </div>
          </motion.main>
        )}
      </AnimatePresence>

      {/* Left-the-test warning */}
      <AnimatePresence>
        {phase === "test" && proctor.warning && (
          <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-night/60 p-5 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="warn-title"
              aria-describedby="warn-desc"
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              className="w-full max-w-sm rounded-[24px] bg-crema p-6 text-center shadow-[var(--shadow-lift)]"
            >
              <span className={cn("mx-auto flex size-12 items-center justify-center rounded-full", flagged ? "bg-bad/10 text-bad" : "bg-warn/10 text-warn")}>
                <ShieldAlert className="size-6" aria-hidden />
              </span>
              <h2 id="warn-title" className="mt-4 text-xl font-bold">
                {d.placement.warnTitle}
              </h2>
              <p id="warn-desc" className="mt-2 text-sm text-muted">
                {flagged ? d.placement.flagged : d.placement.warnDesc}
              </p>
              <p className="mt-3 text-sm font-semibold tabular-nums">
                {d.placement.violations}: {proctor.leaves}/{FLAG_AFTER}
              </p>
              <Button
                className="mt-5 w-full"
                autoFocus
                onClick={() => {
                  proctor.dismissWarning();
                  proctor.requestFullscreen();
                }}
              >
                {d.placement.warnBack}
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatusDot({ value, onDark }: { value: boolean | null; onDark: boolean }) {
  if (value === null) return <span className="size-2 rounded-full bg-current opacity-30" aria-hidden />;
  return value ? (
    <Check className={cn("size-4", onDark ? "text-ok-dark" : "text-ok")} aria-hidden />
  ) : (
    <X className={cn("size-4", onDark ? "text-bad-dark" : "text-bad")} aria-hidden />
  );
}

function LevelReveal({ level }: { level: number }) {
  const mv = useMotionValue(800);
  const text = useTransform(mv, (v) => Math.round(v).toString());
  useEffect(() => {
    const c = animate(mv, level, { duration: 1.6, delay: 0.3, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [level, mv]);
  return (
    <motion.p className="display mt-1 text-[clamp(4.5rem,14vw,8rem)] tabular-nums" style={{ color: rankFor(level).color }} dir="ltr">
      {text}
    </motion.p>
  );
}

/** Visual of the adaptive ladder on the intro screen. */
function RoundLadder() {
  const steps = [800, 1000, 1200, 1400];
  return (
    <div className="relative mx-auto w-full max-w-sm" aria-hidden dir="ltr">
      <div className="space-y-3">
        {[...steps].reverse().map((r, i) => (
          <motion.div
            key={r}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + (steps.length - i) * 0.12, type: "spring", stiffness: 200, damping: 22 }}
            className="flex items-center gap-3"
          >
            <span className="w-14 text-end font-extrabold tabular-nums" style={{ color: rankFor(r).color }}>
              {r}
            </span>
            <span className="flex flex-1 gap-2">
              {[0, 1].map((k) => (
                <span
                  key={k}
                  className={cn("h-12 flex-1 rounded-xl", i === 3 ? "bg-espresso" : i === 2 ? "bg-mocha" : "bg-white shadow-[inset_0_0_0_1px_rgb(53_37_31/0.1)]")}
                />
              ))}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
