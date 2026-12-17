'use client';

import {
  IconAlert,
  IconCheck,
  IconClock,
  IconLoader,
  IconSparkles,
  IconX,
} from '@/components/Icons';
import { cn } from '@/utils/format';
import { getVerdictMeta } from '@/utils/verdict';

const TONES = {
  good: 'border-good/40 bg-good/10 text-good',
  bad: 'border-bad/40 bg-bad/10 text-bad',
  warn: 'border-gold/40 bg-gold/10 text-gold',
  muted: 'border-line bg-panel/60 text-muted',
};

const ICONS = {
  accepted: IconCheck,
  wrong_answer: IconX,
  tle: IconClock,
  compilation_error: IconAlert,
  runtime_error: IconAlert,
  demo: IconSparkles,
  pending: IconLoader,
};

export default function VerdictBadge({ verdict, label, time, memory, passedCount, totalCount, pending }) {
  if (!verdict && !pending) return null;

  const meta = getVerdictMeta(pending ? 'pending' : verdict);
  const Icon = ICONS[pending ? 'pending' : verdict] || IconSparkles;
  const tone = TONES[meta.tone] || TONES.muted;

  return (
    <div className={cn('flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3', tone)}>
      <span className="flex items-center gap-2 text-sm font-bold">
        <Icon className={cn('h-4 w-4', pending && 'animate-spin')} />
        {label || meta.labelAr} · {meta.label}
      </span>

      {typeof passedCount === 'number' && typeof totalCount === 'number' ? (
        <span className="font-mono text-xs opacity-80">
          {passedCount}/{totalCount} tests
        </span>
      ) : null}

      {time ? <span className="font-mono text-xs opacity-80">{time}s</span> : null}
      {memory ? <span className="font-mono text-xs opacity-80">{memory} KB</span> : null}
    </div>
  );
}
