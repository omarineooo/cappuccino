"use client";

import { AnimatePresence, motion } from "motion/react";
import { MessageCircle, Sparkles } from "lucide-react";
import type { Diagnosis, JudgeResult } from "@/lib/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { verdictStyle } from "@/components/ui/Verdict";
import { cn } from "@/lib/utils";
import { backendConfig } from "@/lib/services/config";
import type { StoredVerdict } from "@/lib/storage/drafts";
import { ChatMarkdown } from "@/components/barista/ChatMarkdown";
import { BaristaMark } from "@/components/barista/BaristaFab";

export type JudgeState =
  | { phase: "idle" }
  | { phase: "running"; test: number; total: number; mode: "samples" | "full" }
  | {
      phase: "done";
      result: JudgeResult;
      diagnosis?: Diagnosis;
      mode: "samples" | "full";
    };

/** Barista's streamed reason for a failed run. */
export type Explanation = { text: string; status: "loading" | "done" };

export function VerdictPanel({
  state,
  onAsk,
  lastResult,
  explain,
  onContinue,
}: {
  state: JudgeState;
  onAsk?: () => void;
  explain?: Explanation | null;
  /** Opens the chat with the explanation in it. */
  onContinue?: () => void;
  /** The verdict of the last run on this problem, kept across visits. Never shown as fresh. */
  lastResult?: StoredVerdict | null;
}) {
  const { d } = useI18n();

  return (
    <div className="min-h-[76px] border-t border-crema/10 bg-night-2 px-4 py-3 text-crema" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        {state.phase === "idle" && (
          <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="py-3 text-sm text-crema/50">
            {lastResult ? (
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{d.solve.lastRun}:</span>
                <span className="font-medium text-crema/70">{d.verdict[lastResult.verdict]}</span>
                {lastResult.failedTest && lastResult.verdict !== "accepted" && lastResult.verdict !== "compilation_error" ? (
                  <span>
                    {d.solve.on} {lastResult.failedTest}
                  </span>
                ) : null}
                <span dir="ltr" className="tabular-nums">
                  {d.solve.passed} {lastResult.passedTests}/{lastResult.totalTests} · {lastResult.timeMs} ms
                </span>
              </p>
            ) : (
              <p>{backendConfig.judge0 ? d.solve.readyJudge : d.solve.demoJudge}</p>
            )}
          </motion.div>
        )}

        {state.phase === "running" && (
          <motion.div key="run" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="py-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2">
                <span className="relative flex size-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-caramel opacity-70" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-caramel" />
                </span>
                {d.solve.judging}
              </span>
              <span className="tabular-nums text-crema/70" dir="ltr">
                {d.solve.test} {state.test}/{state.total}
              </span>
            </div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-crema/10">
              <motion.div
                className="h-full rounded-full bg-caramel"
                animate={{ width: `${(state.test / state.total) * 100}%` }}
                transition={{ ease: "easeOut", duration: 0.2 }}
              />
            </div>
          </motion.div>
        )}

        {state.phase === "done" && <Result key="done" state={state} onAsk={onAsk} explain={explain} onContinue={onContinue} />}
      </AnimatePresence>
    </div>
  );
}

function Result({
  state,
  onAsk,
  explain,
  onContinue,
}: {
  state: Extract<JudgeState, { phase: "done" }>;
  onAsk?: () => void;
  explain?: Explanation | null;
  onContinue?: () => void;
}) {
  const { d } = useI18n();
  const { result, diagnosis } = state;
  const s = verdictStyle[result.verdict];
  const ok = result.verdict === "accepted";
  const diag = diagnosis ? d.diag[diagnosis.kind] : null;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3 py-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <motion.span
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 420, damping: 18 }}
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold",
            ok
              ? "bg-ok-dark/15 text-ok-dark"
              : result.verdict === "time_limit" || result.verdict === "memory_limit"
                ? "bg-warn-dark/15 text-warn-dark"
                : result.verdict === "compilation_error"
                  ? "bg-info-dark/15 text-info-dark"
                  : "bg-bad-dark/15 text-bad-dark",
          )}
        >
          <s.Icon className="size-4" aria-hidden />
          <bdi>{d.verdict[result.verdict]}</bdi>
          {result.failedTest && !ok && result.verdict !== "compilation_error" ? (
            <span className="font-medium opacity-80">
              {d.solve.on} {result.failedTest}
            </span>
          ) : null}
        </motion.span>
        <span className="text-xs text-crema/55 tabular-nums" dir="ltr">
          {d.solve.passed} {result.passedTests}/{result.totalTests}
          {result.memoryKb > 0 && ` · ${result.timeMs} ms · ${Math.round(result.memoryKb / 1024)} MB`}
        </span>
      </div>

      {result.compileOutput && <pre className="code max-h-24 overflow-auto rounded-lg bg-night px-3 py-2 text-xs text-bad-dark">{result.compileOutput}</pre>}

      {diag && diagnosis && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="rounded-xl bg-night-3/60 p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-info-dark">
            <Sparkles className="size-3.5" aria-hidden />
            {diagnosis.confidence === "likely" ? d.diag.likely : d.diag.possible}
          </p>
          <p className="mt-1 font-bold">{diag.title}</p>
          <p className="mt-0.5 text-sm text-crema/70">{diag.why}</p>
          <p className="mt-2 text-sm">
            <span className="font-semibold text-caramel">{d.diag.fixLabel}: </span>
            {diag.fix}
          </p>
          {onAsk && !explain && (
            <button
              type="button"
              onClick={onAsk}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-crema px-3.5 py-1.5 text-sm font-semibold text-espresso transition-colors hover:bg-white"
            >
              <MessageCircle className="size-4" aria-hidden />
              {d.solve.askWhy}
            </button>
          )}
        </motion.div>
      )}

      {!ok && explain && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-xl bg-crema p-3.5 text-espresso"
          aria-live="polite"
          aria-busy={explain.status === "loading"}
        >
          <p className="flex items-center gap-2 text-xs font-bold text-mocha">
            <BaristaMark className="size-5" />
            {d.chat.explainTitle}
          </p>
          <div className="mt-1.5 max-h-56 overflow-y-auto text-sm leading-relaxed" dir="auto">
            {explain.text ? (
              <ChatMarkdown text={explain.text} />
            ) : (
              <span className="inline-flex items-center gap-2 text-muted">
                <span className="size-1.5 animate-ping rounded-full bg-mocha" />
                {d.chat.explaining}
              </span>
            )}
          </div>
          {onContinue && explain.status === "done" && (
            <button
              type="button"
              onClick={onContinue}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-espresso px-3.5 py-1.5 text-sm font-semibold text-crema transition-colors hover:bg-espresso-hover"
            >
              <MessageCircle className="size-4" aria-hidden />
              {d.chat.explainMore}
            </button>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}
