'use client';

import { useState } from 'react';
import { IconCheck, IconClock, IconCopy, IconExternal } from '@/components/Icons';
import { cn, ratingTone } from '@/utils/format';

function CopyButton({ value, label }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1 rounded-md border border-line/70 bg-panel/60 px-2 py-1 text-[10px] font-semibold text-muted transition hover:text-ink"
      aria-label={`انسخ ${label}`}
    >
      {copied ? <IconCheck className="h-3 w-3 text-good" /> : <IconCopy className="h-3 w-3" />}
      {copied ? 'اتنسخ' : 'نسخ'}
    </button>
  );
}

function Block({ title, children }) {
  return (
    <section className="mt-5">
      <h3 className="text-xs font-bold uppercase tracking-wide text-muted">{title}</h3>
      <div dir="auto" className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink/90">
        {children}
      </div>
    </section>
  );
}

export default function ProblemStatement({ problem }) {
  if (!problem) return null;

  return (
    <article className="card p-5 sm:p-7">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 pb-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-muted">{problem.id}</span>
            <span
              className={cn(
                'rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold',
                ratingTone(problem.rating)
              )}
            >
              {problem.rating || '—'}
            </span>
          </div>
          <h1 className="mt-1.5 text-xl font-extrabold leading-snug sm:text-2xl">
            {problem.name}
          </h1>
        </div>

        {problem.url ? (
          <a
            href={problem.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel/50 px-2.5 py-1.5 text-[11px] font-semibold text-muted transition hover:text-ink"
          >
            <IconExternal className="h-3.5 w-3.5" />
            على Codeforces
          </a>
        ) : null}
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <IconClock className="h-3.5 w-3.5" />
          {problem.timeLimit || 1} ثانية
        </span>
        <span>{problem.memoryLimit || 256} ميجابايت</span>
        <div className="flex flex-wrap gap-1.5">
          {(problem.tags || []).map((tag) => (
            <span key={tag} className="tag">
              {tag}
            </span>
          ))}
        </div>
      </div>

      {problem.statement ? (
        <>
          <Block title="المسألة">{problem.statement}</Block>
          {problem.inputFormat ? <Block title="الإدخال">{problem.inputFormat}</Block> : null}
          {problem.outputFormat ? <Block title="الإخراج">{problem.outputFormat}</Block> : null}
        </>
      ) : (
        <div className="mt-5 rounded-xl border border-gold/30 bg-gold/10 p-4 text-xs leading-relaxed text-gold">
          المسألة دي جاية من Codeforces من غير نص محفوظ. افتحها على Codeforces تقراها، أو
          استورد نصوص المسائل بـ
          <span className="mx-1 rounded bg-panel/70 px-1.5 py-0.5 font-mono text-[10px]">
            npm run import -- --with-samples
          </span>
          .
        </div>
      )}

      {problem.samples?.length ? (
        <section className="mt-6">
          <h3 className="text-xs font-bold uppercase tracking-wide text-muted">أمثلة</h3>
          <div className="mt-3 space-y-3">
            {problem.samples.map((sample, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-line/70 bg-panel/40">
                  <div className="flex items-center justify-between border-b border-line/70 px-3 py-1.5">
                    <span className="text-[10px] font-bold text-muted">Input {index + 1}</span>
                    <CopyButton value={sample.input} label="الإدخال" />
                  </div>
                  <pre dir="ltr" className="overflow-x-auto px-3 py-2 text-left font-mono text-[12px] leading-relaxed text-ink/90">
                    {sample.input}
                  </pre>
                </div>
                <div className="rounded-xl border border-line/70 bg-panel/40">
                  <div className="flex items-center justify-between border-b border-line/70 px-3 py-1.5">
                    <span className="text-[10px] font-bold text-muted">Output {index + 1}</span>
                    <CopyButton value={sample.output} label="الإخراج" />
                  </div>
                  <pre dir="ltr" className="overflow-x-auto px-3 py-2 text-left font-mono text-[12px] leading-relaxed text-ink/90">
                    {sample.output}
                  </pre>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
