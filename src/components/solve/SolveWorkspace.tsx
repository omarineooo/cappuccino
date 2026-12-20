"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Lock, MessageCircle, Play, RotateCcw, Send, ShieldCheck, TriangleAlert } from "lucide-react";
import type { ChatMessage, JudgeResult, Language, Problem, SolveProof } from "@/lib/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { useHydrated } from "@/lib/persistent";
import { services } from "@/lib/services";
import { backendConfig } from "@/lib/services/config";
import { diagnose } from "@/lib/diagnosis";
import { ARABIC_RE, cn, uid } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { ProblemStatement } from "./ProblemStatement";
import { VerdictPanel, type Explanation, type JudgeState } from "./VerdictPanel";
import { ChatPanel } from "./ChatPanel";
import { clearCode, clearVerdict, readCode, readVerdict, writeCode, writeVerdict, type StoredVerdict } from "@/lib/storage/drafts";
import { LANGUAGES, STARTER } from "./starter";
import { LevelUp } from "./LevelUp";
import { BaristaFab } from "@/components/barista/BaristaFab";
import { takeAbandonedSolve, useSolveGuard, type Violation } from "@/lib/useSolveGuard";
import { answerProof, useSolveJournal } from "@/lib/useSolveJournal";
import { ProofQuestion } from "./ProofQuestion";
import type { LevelAward } from "@/lib/level";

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
  const { d, locale } = useI18n();
  const { addSubmission, lockProblem, lockedIds, solvedIds, locks, findProblem, applyAward } = useApp();
  const placement = mode === "placement";

  const [lang, setLang] = useState<Language>("cpp");
  // null = not loaded yet: the saved draft (or starter) is read on demand on the client
  const [code, setCode] = useState<string | null>(null);
  const [judge, setJudge] = useState<JudgeState>({ phase: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"statement" | "code">("statement");
  const [chatOpen, setChatOpen] = useState(false);
  const [seed, setSeed] = useState<{ id: number; text: string } | null>(null);
  const [prefill, setPrefill] = useState<{ id: number; messages: ChatMessage[] } | null>(null);
  const prefillCount = useRef(0);
  const [lastResult, setLastResult] = useState<JudgeResult | undefined>(undefined);
  /** Barista's short "why it failed", streamed under a failed verdict. */
  const [explain, setExplain] = useState<Explanation | null>(null);
  const explainAbort = useRef<AbortController | null>(null);
  useEffect(() => () => explainAbort.current?.abort(), []);
  /** The verdict of the last run on this problem: a fresh run, or the stored one. */
  const [savedOverride, setSaved] = useState<StoredVerdict | null | undefined>(undefined);
  // Read only once hydrated: the server has no storage, so the first paint shows no verdict.
  const hydrated = useHydrated();
  const saved = savedOverride !== undefined ? savedOverride : hydrated ? readVerdict(problem.id) : null;
  const [award, setAward] = useState<LevelAward | null>(null);
  const [started, setStarted] = useState(false);
  const locked = !placement && lockedIds.has(problem.id);
  // A problem solved before is free practice; everything else is proctored.
  const proctored = !placement && !solvedIds.has(problem.id);
  const armed = proctored && started && !locked;
  const [question, setQuestion] = useState<Extract<SolveProof, { status: "question" }> | null>(null);
  /** Why an Accepted gave no points, or that the question was missed. */
  const [notice, setNotice] = useState<string | null>(null);
  // The placement test starts from clean code, so its journal does too.
  const journal = useSolveJournal(problem.id, lang, services.auth.isLive && !locked && (placement || started || !proctored), placement);

  const onViolation = useCallback(
    (v: Violation) => {
      lockProblem(problem, v);
      setChatOpen(false);
    },
    [lockProblem, problem],
  );
  const releaseGuard = useSolveGuard(problem.id, armed, onViolation);

  // A reload or a closed tab in the middle of a solve closes that problem.
  useEffect(() => {
    if (placement) return;
    const abandoned = takeAbandonedSolve();
    if (!abandoned) return;
    const target =
      abandoned === problem.id
        ? problem
        : (findProblem(abandoned) ?? { ...problem, id: abandoned, title: abandoned, rating: 0, source: "codeforces" as const });
    lockProblem(target, "reload");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per page load
  }, []);

  // The placement test always starts from clean starter code
  const loadDraft = (l: Language) => (!placement && readCode(problem.id, l)) || STARTER[l];
  const source = code ?? loadDraft(lang);

  const changeLang = (l: Language) => {
    setLang(l);
    setCode(null);
    journal.record([{ l }]);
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

  const [syncing, setSyncing] = useState(false);
  const running = syncing || judge.phase === "running";

  const run = async (judgeMode: "samples" | "full") => {
    if (running) return;
    const code = source;
    if (ARABIC_RE.test(code)) {
      setError(d.solve.arabicBlocked);
      setTab("code");
      return;
    }
    setError(null);
    setNotice(null);
    if (judgeMode === "full") {
      setSyncing(true);
      const wait = await journal.settle();
      setSyncing(false);
      if (wait > 0) {
        setNotice(d.proof.wait.replace("{n}", String(wait)));
        return;
      }
    }
    setTab("code");
    explainAbort.current?.abort();
    setExplain(null);
    setJudge({ phase: "running", test: 0, total: judgeMode === "samples" ? problem.samples.length : 1, mode: judgeMode });
    let result: JudgeResult;
    let proof: SolveProof | undefined;
    try {
      ({ proof, ...result } = await services.judge.judge({ problem, language: lang, code, mode: judgeMode, record: judgeMode === "full" && !placement }, (test, total) =>
        setJudge({ phase: "running", test, total, mode: judgeMode }),
      ));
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
    if (!placement && result.verdict !== "accepted" && backendConfig.ai) void explainFailure(code, result);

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
      // Solved: the guard switches off on purpose, not because the page was left.
      if (result.verdict === "accepted") releaseGuard();
      // Placement attempts measure the level; they are not practice, so they stay
      // out of history, stats, the skill map and the streak.
      if (!placement) {
        const gained = addSubmission({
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
        if (gained) setAward(gained);
        if (proof?.status === "question") setQuestion(proof);
        else if (proof) setNotice(d.proof.reasons[proof.reason]);
      }
      onJudged?.(result);
    }
  };

  /** Streams Barista's reason for a failed run. Hints only, never the solution. */
  const explainFailure = async (code: string, result: JudgeResult) => {
    const controller = new AbortController();
    explainAbort.current = controller;
    setExplain({ text: "", status: "loading" });
    let text = "";
    try {
      for await (const chunk of services.ai.chat(
        { problem, code, language: lang, result, locale },
        [{ id: uid("m"), role: "user", content: d.chat.explainPrompt }],
        controller.signal,
      )) {
        text += chunk;
        setExplain({ text, status: "loading" });
      }
      setExplain({ text, status: "done" });
    } catch {
      if (!controller.signal.aborted) setExplain(text ? { text, status: "done" } : null);
    }
  };

  /** Opens the chat with Barista's explanation already in it, to ask follow-ups. */
  const continueExplain = () => {
    if (!explain?.text) return ask();
    prefillCount.current += 1;
    setPrefill({
      id: prefillCount.current,
      messages: [
        { id: uid("m"), role: "user", content: d.chat.explainPrompt },
        { id: uid("m"), role: "assistant", content: explain.text },
      ],
    });
    setChatOpen(true);
  };

  const ask = () => {
    setSeed({ id: Date.now(), text: d.chat.suggestions[0] });
    setChatOpen(true);
  };

  const answer = async (answers: string[]) => {
    if (!question) return;
    const reply = await answerProof(problem.id, question, answers);
    setQuestion(null);
    if (reply?.correct) {
      if (reply.award?.gained) {
        applyAward(reply.award);
        setAward(reply.award);
      }
    } else setNotice(!reply ? d.proof.lost : reply.left > 0 ? d.proof.wrong.replace("{n}", String(reply.left)) : d.proof.reasons.questions);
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
    journal.reset(lang);
  };

  if (locked) {
    const reason = locks.find((l) => l.problemId === problem.id)?.reason ?? "server";
    return (
      <div className="flex min-h-[70svh] items-center justify-center px-5 py-16">
        <motion.div
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 220, damping: 24 }}
          className="w-full max-w-md rounded-[28px] bg-night p-8 text-center text-crema shadow-[var(--shadow-lift)]"
          role="alert"
        >
          <motion.span
            className="mx-auto flex size-16 items-center justify-center rounded-full bg-bad-dark/15 text-bad-dark"
            initial={{ rotate: -12, scale: 0.6 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.1 }}
          >
            <Lock className="size-7" aria-hidden />
          </motion.span>
          <h1 className="display mt-5 text-3xl">{d.guard.lockedTitle}</h1>
          <p className="mt-3 text-crema/75">{d.guard.lockedDesc}</p>
          <p className="mt-5 inline-flex rounded-full bg-crema/8 px-4 py-2 text-sm">
            <span className="text-crema/60">{d.guard.reason}:</span>&nbsp;
            <span className="font-semibold">{d.guard.reasons[reason as keyof typeof d.guard.reasons] ?? d.guard.reasons.server}</span>
          </p>
          <div className="mt-7">
            <Link
              href={backHref ?? "/problems"}
              className="inline-flex h-12 items-center justify-center rounded-full bg-crema px-6 font-semibold text-espresso transition-transform hover:scale-[1.02] active:scale-95"
            >
              {d.guard.pick}
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className={cn("relative lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]", placement ? "lg:h-[calc(100svh-132px)]" : "lg:h-[calc(100svh-64px)]")}>
      {proctored && !started && (
        <div className="absolute inset-0 z-30 flex items-start justify-center bg-crema/70 px-5 pt-[12svh] backdrop-blur-md lg:items-center lg:pt-0">
          <motion.div
            initial={{ y: 24, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 240, damping: 24 }}
            className="w-full max-w-md rounded-[28px] bg-night p-7 text-crema shadow-[var(--shadow-lift)]"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`guard-${problem.id}`}
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-caramel/15 text-caramel">
              <ShieldCheck className="size-6" aria-hidden />
            </span>
            <h2 id={`guard-${problem.id}`} className="display mt-4 text-2xl">
              {problem.title}
            </h2>
            <p className="mt-1 text-sm font-semibold text-caramel">{d.guard.title}</p>
            <p className="mt-4 text-sm text-crema/75">{d.proof.rule}</p>
            <p className="mt-3 text-sm text-crema/75">{d.guard.lead}</p>
            <ul className="mt-3 space-y-2 text-sm">
              {d.guard.rules.map((rule) => (
                <li key={rule} className="flex items-start gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-bad-dark" aria-hidden />
                  {rule}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button variant="cream" onClick={() => setStarted(true)} autoFocus>
                {d.guard.start}
              </Button>
              {backHref && (
                <Link href={backHref} className="text-sm font-medium text-crema/70 transition-colors hover:text-crema">
                  {backHref.startsWith("/barista") ? d.solve.backBarista : d.solve.back}
                </Link>
              )}
            </div>
          </motion.div>
        </div>
      )}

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
        className={cn("overflow-y-auto px-5 py-6 sm:px-8 lg:block lg:py-8", tab === "statement" ? "block" : "hidden", (placement || armed) && "proctored")}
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
          {armed && (
            <motion.span
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="inline-flex items-center gap-2 rounded-full bg-bad-dark/12 px-3 py-1.5 text-xs font-semibold text-bad-dark"
              role="status"
              title={d.guard.active}
            >
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-bad-dark opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-bad-dark" />
              </span>
              <span className="hidden xl:inline">{d.guard.active}</span>
            </motion.span>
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
            blockPaste={placement || armed}
            onBlockedAction={onBlockedAction}
            onEdits={journal.record}
            ariaLabel={d.solve.editor}
          />
        </div>

        {notice && (
          <p className="flex items-center gap-2 bg-caramel/15 px-4 py-2 text-sm text-caramel" role="status">
            <ShieldCheck className="size-4 shrink-0" aria-hidden />
            {notice}
          </p>
        )}

        <VerdictPanel state={judge} onAsk={placement ? undefined : ask} lastResult={saved} explain={explain} onContinue={placement ? undefined : continueExplain} />
      </section>

      {/* Phones only: on wide screens the editor toolbar has its own Barista button,
          and a floating one would cover the verdict panel. */}
      {!placement && !chatOpen && <BaristaFab onClick={() => setChatOpen(true)} className="bottom-[5.25rem] lg:hidden" />}

      {question && <ProofQuestion key={question.id} proof={question} onAnswer={answer} />}
      <LevelUp award={award} onClose={() => setAward(null)} nextHref={backHref ?? "/problems"} />

      {!placement && (
        <ChatPanel
          open={chatOpen}
          onClose={() => setChatOpen(false)}
          problem={problem}
          code={source}
          language={lang}
          result={judge.phase === "done" ? judge.result : lastResult}
          seed={seed}
          prefill={prefill}
        />
      )}
    </div>
  );
}
