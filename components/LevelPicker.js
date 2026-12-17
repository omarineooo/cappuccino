'use client';

import { LEVELS } from '@/constants/levels';
import { cn } from '@/utils/format';
import { IconTarget } from '@/components/Icons';

export default function LevelPicker({ value, onChange }) {
  return (
    <div>
      <div className="flex items-center gap-2 text-xs font-semibold text-muted">
        <IconTarget className="h-4 w-4 text-brand" />
        المستوى
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {LEVELS.map((level) => {
          const active = level.id === value;
          return (
            <button
              key={level.id}
              type="button"
              onClick={() => onChange(level.id)}
              aria-pressed={active}
              className={cn('chip', active && 'chip-active')}
            >
              {level.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
