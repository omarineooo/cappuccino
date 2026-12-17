'use client';

import ProblemCard from '@/components/ProblemCard';
import { IconAlert, IconArrowRight, IconRefresh, IconSparkles } from '@/components/Icons';

function SkeletonCard() {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="w-full space-y-2">
          <div className="skeleton h-3 w-10" />
          <div className="skeleton h-4 w-2/3" />
        </div>
        <div className="skeleton h-7 w-14" />
      </div>
      <div className="mt-4 flex gap-2">
        <div className="skeleton h-5 w-16" />
        <div className="skeleton h-5 w-12" />
      </div>
    </div>
  );
}

export default function ProblemList({ problems, loading, error, notice, onRetry }) {
  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <SkeletonCard key={index} />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="card flex flex-col items-center gap-3 p-10 text-center">
        <IconAlert className="h-6 w-6 text-bad" />
        <p className="text-sm font-semibold">{error}</p>
        <button type="button" onClick={onRetry} className="btn-ghost px-4 py-2 text-xs">
          <IconRefresh className="h-4 w-4" />
          Try again
        </button>
      </div>
    );
  }

  if (!problems || problems.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 p-12 text-center">
        <IconSparkles className="h-6 w-6 text-gold" />
        <p className="text-sm font-semibold">No problems match that set</p>
        <p className="max-w-sm text-xs leading-relaxed text-muted">
          Try a wider level or another topic. Higher levels and advanced topics load from
          Codeforces once the API is connected.
        </p>
        <button type="button" onClick={onRetry} className="btn-ghost px-4 py-2 text-xs">
          <IconRefresh className="h-4 w-4" />
          Refresh
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {notice ? (
        <div className="flex items-start gap-2 border border-gold/30 bg-gold/10 px-4 py-3 text-xs leading-relaxed text-gold">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {problems.map((problem) => (
          <ProblemCard key={problem.id} problem={problem} />
        ))}
      </div>

      <div className="flex items-center justify-between border border-line/70 bg-panel/40 px-4 py-3 text-xs text-muted">
        <span>
          {problems.length} problems · easiest first
        </span>
        <span className="flex items-center gap-1 font-semibold text-brand">
          Pick one and start
          <IconArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </div>
  );
}
