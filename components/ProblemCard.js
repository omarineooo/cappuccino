import Link from 'next/link';
import { IconArrowRight, IconClock } from '@/components/Icons';
import { cn, ratingTone } from '@/utils/format';

export default function ProblemCard({ problem }) {
  return (
    <Link
      href={`/problems/${problem.id}`}
      className="group flex flex-col gap-4 border border-line/70 bg-surface p-5 transition-colors duration-150 hover:border-brand/60"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="font-mono text-[11px] font-semibold text-muted">{problem.id}</span>
          <h3 className="mt-1 truncate text-base font-bold leading-snug transition group-hover:text-brand">
            {problem.name}
          </h3>
        </div>
        <span
          className={cn(
            'shrink-0 border px-2.5 py-1 font-mono text-xs font-bold',
            ratingTone(problem.rating)
          )}
        >
          {problem.rating || '—'}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(problem.tags || []).slice(0, 4).map((tag) => (
          <span key={tag} className="tag">
            {tag}
          </span>
        ))}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-line/60 pt-3 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <IconClock className="h-3.5 w-3.5" />
          {problem.timeLimit || 1}s · {problem.memoryLimit || 256} MB
        </span>
        <span className="flex items-center gap-1 font-semibold text-brand opacity-0 transition group-hover:opacity-100">
          Solve
          <IconArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}
