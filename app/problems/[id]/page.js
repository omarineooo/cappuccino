'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import ProblemStatement from '@/components/ProblemStatement';
import CodeEditor from '@/components/CodeEditor';
import VerdictBadge from '@/components/VerdictBadge';
import ExplanationPanel from '@/components/ExplanationPanel';
import useSubmission from '@/hooks/useSubmission';
import { fetchProblem } from '@/services/problems';
import { DEFAULT_LANGUAGE, getLanguage } from '@/constants/languages';
import { IconAlert, IconArrowLeft, IconChevronLeft, IconSparkles } from '@/components/Icons';
import { getVerdictMeta } from '@/utils/verdict';

function TestResult({ test }) {
  const meta = getVerdictMeta(test.verdict);
  return (
    <div className="rounded-xl border border-line/70 bg-panel/40 p-3">
      <div className="flex items-center justify-between text-[11px] font-bold">
        <span className="text-muted">Test {test.index}</span>
        <span className={meta.tone === 'good' ? 'text-good' : meta.tone === 'bad' ? 'text-bad' : 'text-gold'}>
          {meta.label}
        </span>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div>
          <p className="text-[10px] font-semibold text-muted">Input</p>
          <pre dir="ltr" className="mt-1 overflow-x-auto rounded-lg bg-page/60 p-2 text-left font-mono text-[11px] text-ink/80">
            {test.input}
          </pre>
        </div>
        <div>
          <p className="text-[10px] font-semibold text-muted">Expected</p>
          <pre dir="ltr" className="mt-1 overflow-x-auto rounded-lg bg-page/60 p-2 text-left font-mono text-[11px] text-ink/80">
            {test.expected}
          </pre>
        </div>
      </div>
      {test.stdout ? (
        <div className="mt-2">
          <p className="text-[10px] font-semibold text-muted">Your output</p>
          <pre dir="ltr" className="mt-1 overflow-x-auto rounded-lg bg-page/60 p-2 text-left font-mono text-[11px] text-ink/80">
            {test.stdout}
          </pre>
        </div>
      ) : null}
      {test.stderr ? (
        <div className="mt-2">
          <p className="text-[10px] font-semibold text-muted">Errors</p>
          <pre dir="ltr" className="mt-1 overflow-x-auto rounded-lg bg-bad/10 p-2 text-left font-mono text-[11px] text-bad">
            {test.stderr}
          </pre>
        </div>
      ) : null}
    </div>
  );
}

export default function ProblemPage() {
  const params = useParams();
  const id = decodeURIComponent(String(params?.id || ''));

  const [problem, setProblem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);
  const [code, setCode] = useState(getLanguage(DEFAULT_LANGUAGE).starter);

  const { submitting, result, submit } = useSubmission();

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchProblem(id)
      .then((data) => {
        if (!alive) return;
        setProblem(data);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setProblem(null);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  function changeLanguage(next) {
    setLanguage(next);
    setCode(getLanguage(next).starter);
  }

  const disabled = useMemo(() => !problem || submitting, [problem, submitting]);

  if (loading) {
    return (
      <div className="container-page py-10">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="card space-y-3 p-6">
            <div className="skeleton h-4 w-24" />
            <div className="skeleton h-6 w-2/3" />
            <div className="skeleton h-3 w-full" />
            <div className="skeleton h-3 w-5/6" />
            <div className="skeleton h-24 w-full" />
          </div>
          <div className="card space-y-3 p-6">
            <div className="skeleton h-9 w-full" />
            <div className="skeleton h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!problem) {
    return (
      <div className="container-page py-16">
        <div className="card mx-auto flex max-w-md flex-col items-center gap-3 p-10 text-center">
          <IconAlert className="h-6 w-6 text-bad" />
          <h1 className="text-base font-bold">Problem not found</h1>
          <p className="text-xs leading-relaxed text-muted">
            The id may be wrong, or the problem was removed. Go back to the list and pick another one.
          </p>
          <Link href="/problems" className="btn-ghost px-4 py-2 text-xs">
            <IconArrowLeft className="h-4 w-4" />
            All problems
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/problems"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-ink"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to problems
        </Link>
        <span className="font-mono text-[11px] text-muted">{problem.id}</span>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <div className="order-2 lg:order-1">
          <ProblemStatement problem={problem} />
        </div>

        <div className="order-1 space-y-5 lg:order-2 lg:sticky lg:top-20">
          {problem.tests?.length ? null : (
            <div className="flex items-start gap-2 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-xs leading-relaxed text-gold">
              <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>This problem has no saved tests, so automatic judging will not run on it.</span>
            </div>
          )}

          <CodeEditor
            value={code}
            onChange={setCode}
            language={language}
            onLanguageChange={changeLanguage}
            onSubmit={() => submit({ problem, code, language })}
            submitting={submitting}
          />

          {submitting ? <VerdictBadge pending /> : null}

          {result && !submitting ? (
            <div className="space-y-3">
              {result.notice ? (
                <div
                  className={
                    result.mode === 'demo'
                      ? 'flex items-start gap-2 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-xs leading-relaxed text-gold'
                      : 'flex items-start gap-2 rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-xs leading-relaxed text-bad'
                  }
                >
                  {result.mode === 'demo' ? (
                    <IconSparkles className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{result.notice}</span>
                </div>
              ) : null}

              <VerdictBadge
                verdict={result.verdict}
                passedCount={result.passedCount}
                totalCount={result.totalCount}
              />

              {result.tests?.length ? (
                <div className="card space-y-2 p-4">
                  <p className="text-[11px] font-bold text-muted">Test results</p>
                  {result.tests.map((test) => (
                    <TestResult key={test.index} test={test} />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <ExplanationPanel
            problem={problem}
            code={code}
            language={language}
            verdict={result?.verdict}
            disabled={!result}
          />
        </div>
      </div>
    </div>
  );
}
