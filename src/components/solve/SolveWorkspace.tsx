"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, MessageCircle, Play, RotateCcw, Send, TriangleAlert } from "lucide-react";
import type { JudgeResult, Language, Problem } from "@/lib/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { services } from "@/lib/services";
import { diagnose } from "@/lib/diagnosis";
import { ARABIC_RE, cn, uid } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { ProblemStatement } from "./ProblemStatement";
import { VerdictPanel, type JudgeState } from "./VerdictPanel";
import { ChatPanel } from "./ChatPanel";
import { clearCode, clearVerdict, readCode, readVerdict, writeCode, writeVerdict, type StoredVerdict } from "@/lib/storage/drafts";
import { LANGUAGES, STARTER } from "./starter";

const CodeEditor = dynamic(() => import("./CodeEditor"), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse bg-night" />,
});

export function SolveWorkspace({
  problem,
  mode = "practice",
  onJudged,
  onBlockedAction,
  backHref,
}: {
  problem: Problem;
  mode?: "practice" | "placement";
  onJudged?: (result: JudgeResult) => void;
  onBlockedAction?: (type: "copy" | "paste" | "cut") => void;
  backHref?: string;
}) {
  const { d } = useI18n();
  const { addSubmission } = useApp();
  const placement = mode === "placement";
  const [lang, setLang] = useState<Language>("cpp");
  // null = not loaded yet: the saved draft (or starter) is read on demand on the client
  const [code, setCode] = useState<string | null>(null);
  const [judge, setJudge] = useState<JudgeState>({ phase: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"statement" | "code">("statement");
  const [chatOpen, setChatOpen] = useState(false);
  const [seed, setSeed] = useState<{ id: number; text: string } | null>(null);
  const [lastResult, setLastResult] = useState<JudgeResult | undefined>(undefined);
  /** The verdict of the last run on this problem, read back from storage. */
  const [saved, setSaved] = useState<StoredVerdict | null>(null);

  // Read after mount: the server has no storage, so the first paint shows no verdict.
  useEffect(() => {
    setSaved(readVerdict(problem.id));
  }, [problem.id]);

  // The placement test always starts from clean starter code
  const loadDraft = (l: Language) => (!placement && readCode(problem.id, l)) || STARTER[l];
  const source = code ?? loadDraft(lang);

  const changeLang = (l: Language) => {
    setLang(l);
    setCode(null);
    setJudge({ phase: "idle" });
  };

  const onChange = useCallback(
    (v: string) => {
      setCode(v);
      setError(null);
      // A full disk must not break typing: writeCode swallows the failure.
      if (!placement) writeCode(problem.id, lang, v);
    },
    [problem.id, lang, placement],
  );

  const running = judge.phase === "running";

  const run = async (judgeMode: "samples" | "full") => {
    if (running) return;
    const code = source;
    if (ARABIC_RE.test(code)) {
      setError(d.solve.arabicBlocked);
      setTab("code");
      return;
    }
    setError(null);
    setTab("code");
    setJudge({ phase: "running", test: 0, total: judgeMode === "samples" ? problem.samples.length : 1, mode: judgeMode });
    let result: JudgeResult;
    try {
      result = await services.judge.judge({ problem, language: lang, code, mode: judgeMode, record: judgeMode === "full" && !placement }, (test, total) =>
        setJudge({ phase: "running", test, total, mode: judgeMode }),
      );
    } catch (failure) {
      // A refused submission, an exhausted judge quota or a judge fault: say it
      // and go back to idle instead of leaving "Judging" on screen forever.
      setJudge({ phase: "idle" });
      setError(failure instanceof Error && failure.message ? failure.message : d.solve.judgeFailed);
      return;
    }
    const diagnosis = diagnose(result, problem);
    setLastResult(result);
    setJudge({ phase: "done", result, diagnosis, mode: judgeMode });

    // Kept for the next visit, and shown there as the last run, never as fresh.
    const record: StoredVerdict = {
      verdict: result.verdict,
      passedTests: result.passedTests,
      totalTests: result.totalTests,
      failedTest: result.failedTest,
      timeMs: result.timeMs,
      memoryKb: result.memoryKb,
      language: lang,
      at: new Date().toISOString(),
    };
    writeVerdict(problem.id, record);
    setSaved(record);

    if (judgeMode === "full") {
      // Placement attempts measure the level; they are not practice, so they stay
      // out of history, stats, the skill map and the streak.
      if (!placement) {
        addSubmission({
          id: result.submissionId ?? uid("sub"),
          problemId: problem.id,
          problemTitle: problem.title,
          source: problem.source,
          rating: problem.rating,
          language: lang,
          code,
          result,
          diagnosis,
          createdAt: new Date().toISOString(),
        });
      }
      onJudged?.(result);
    }
  };

  const ask = () => {
    setSeed({ id: Date.now(), text: d.chat.suggestions[0] });
    setChatOpen(true);
  };

  /** The only thing that clears a saved draft: he asks for it. */
  const resetCode = () => {
    clearCode(problem.id, lang);
    clearVerdict(problem.id);
    setSaved(null);
    setLastResult(undefined);
    setJudge({ phase: "idle" });
    setError(null);
    setCode(STARTER[lang]);
  };

  return (
    <div className={cn("lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]", placement ? "lg:h-[calc(100svh-132px)]" : "lg:h-[calc(100svh-64px)]")}>
      {/* Mobile tabs */}
      <div className="sticky top-16 z-20 flex gap-1 border-b border-espresso/8 bg-crema/95 p-2 backdrop-blur lg:hidden" role="tablist">
        {(["statement", "code"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn("relative h-10 flex-1 rounded-full text-sm font-semibold transition-colors", tab === t ? "text-crema" : "text-muted")}
          >
            {tab === t && <motion.span layoutId={`solve-tab-${problem.id}`} className="absolute inset-0 rounded-full bg-espresso" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
            <span className="relative">{t === "statement" ? d.solve.statement : d.solve.editor}</span>
          </button>
        ))}
      </div>

      {/* Statement */}
      <section
        className={cn("overflow-y-auto px-5 py-6 sm:px-8 lg:block lg:py-8", tab === "statement" ? "block" : "hidden", placement && "proctored")}
        aria-label={d.solve.statement}
        onCopy={placement ? (e) => e.preventDefault() : undefined}
        onContextMenu={placement ? (e) => e.preventDefault() : undefined}
      >
        {backHref && (
          <Link href={backHref} className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-espresso">
            <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden />
            {backHref.startsWith("/barista") ? d.solve.backBarista : d.solve.back}
          </Link>
        )}
        <ProblemStatement problem={problem} showSteps={!placement} />
      </section>

      {/* Editor */}
      <section className={cn("flex-col bg-night lg:flex lg:min-h-0", tab === "code" ? "flex" : "hidden")} aria-label={d.solve.editor}>
        <div className="flex flex-wrap items-center gap-2 border-b border-crema/10 px-3 py-2.5">
          <label className="sr-only" htmlFor={`lang-${problem.id}`}>
            {d.solve.lang}
          </label>
          <select
            id={`lang-${problem.id}`}
            value={lang}
            onChange={(e) => changeLang(e.target.value as Language)}
            className="h-9 rounded-lg bg-night-3 px-3 text-sm font-medium text-crema outline-none focus-visible:ring-2 focus-visible:ring-caramel"
            disabled={running}
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={resetCode}
            className="inline-flex size-9 items-center justify-center rounded-lg text-crema/60 transition-colors hover:bg-crema/10 hover:text-crema"
            aria-label={d.solve.reset}
            title={d.solve.reset}
            disabled={running}
          >
            <RotateCcw className="size-4" />
          </button>
          {!placement && (
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-crema/75 transition-colors hover:bg-crema/10 hover:text-crema"
            >
              <MessageCircle className="size-4" aria-hidden />
              {d.solve.chat}
            </button>
          )}
          <div className="ms-auto flex gap-2">
            <Button variant="ghost-light" size="sm" onClick={() => run("samples")} disabled={running}>
              <Play className="size-3.5" aria-hidden />
              {d.solve.run}
            </Button>
            <Button variant="cream" size="sm" onClick={() => run("full")} disabled={running}>
              <Send className="size-3.5 rtl:-scale-x-100" aria-hidden />
              {d.solve.submit}
            </Button>
          </div>
        </div>

        <AnimatePresence>
          {error && (
            <motion.p
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="flex items-center gap-2 overflow-hidden bg-bad-dark/15 px-4 text-sm text-bad-dark"
              role="alert"
            >
              <TriangleAlert className="size-4 shrink-0" aria-hidden />
              <span className="py-2">{error}</span>
            </motion.p>
          )}
        </AnimatePresence>

        <div className="h-[58svh] min-h-0 overflow-hidden lg:h-auto lg:flex-1">
          <CodeEditor
            value={source}
            onChange={onChange}
            language={lang}
            blockPaste={placement}
            onBlockedAction={onBlockedAction}
            ariaLabel={d.solve.editor}
          />
        </div>

        <VerdictPanel state={judge} onAsk={placement ? undefined : ask} lastResult={saved} />
      </section>

      {/* Barista is reachable from anywhere on this page, not only from Discuss. */}
      {!placement && !chatOpen && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          className="fixed bottom-5 end-5 z-40 inline-flex items-center gap-2 rounded-full bg-espresso px-4 py-3 text-sm font-semibold text-crema shadow-[var(--shadow-lift)] transition-transform hover:scale-[1.03] active:scale-95 lg:bottom-6 lg:end-6"
          aria-label={d.solve.baristaOpen}
          title={d.solve.baristaOpen}
        >
          <MessageCircle className="size-5" aria-hidden />
          <span className="hidden sm:inline">{d.chat.title}</span>
        </button>
      )}

      {!placement && (
        <ChatPanel
          open={chatOpen}
          onClose={() => setChatOpen(false)}
          problem={problem}
          code={source}
          result={judge.phase === "done" ? judge.result : lastResult}
          seed={seed}
        />
      )}
    </div>
  );
}
