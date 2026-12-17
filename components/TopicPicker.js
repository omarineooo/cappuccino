'use client';

import { TOPICS } from '@/constants/topics';
import { cn } from '@/utils/format';
import { IconFilter } from '@/components/Icons';

export default function TopicPicker({ value, onChange }) {
  return (
    <div>
      <div className="flex items-center gap-2 text-xs font-semibold text-muted">
        <IconFilter className="h-4 w-4 text-brand2" />
        الموضوع
      </div>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
        {TOPICS.map((topic) => {
          const active = topic.id === value;
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => onChange(topic.id)}
              aria-pressed={active}
              className={cn('chip shrink-0', active && 'chip-active')}
            >
              {topic.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
