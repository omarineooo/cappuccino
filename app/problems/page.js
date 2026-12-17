'use client';

import { useState } from 'react';
import LevelPicker from '@/components/LevelPicker';
import TopicPicker from '@/components/TopicPicker';
import ProblemList from '@/components/ProblemList';
import useProblems from '@/hooks/useProblems';
import { DEFAULT_LEVEL } from '@/constants/levels';
import { DEFAULT_TOPIC } from '@/constants/topics';
import { IconRefresh, IconSparkles } from '@/components/Icons';

const SOURCE_LABEL = {
  local: 'مسائل الموقع · نص وتستات جاهزة',
  codeforces: 'مسائل مباشرة من Codeforces',
  mock: 'وضع تجريبي',
};

export default function ProblemsPage() {
  const [level, setLevel] = useState(DEFAULT_LEVEL);
  const [topic, setTopic] = useState(DEFAULT_TOPIC);
  const { problems, loading, notice, error, source, reload } = useProblems({
    level,
    topic,
    count: 5,
  });

  return (
    <div className="container-page py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-panel/60 px-3 py-1 text-[11px] font-semibold text-muted">
            <IconSparkles className="h-3 w-3 text-gold" />
            {SOURCE_LABEL[source] || 'بنجهّز المسائل'}
          </span>
          <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">اختار مستواك وابدأ</h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            بنجيبلك ٥ مسائل على مستواك، مرتبة من الأسهل للأصعب، ومفلترة على الموضوع اللي
            تختاره.
          </p>
        </div>

        <button type="button" onClick={reload} className="btn-ghost px-4 py-2 text-xs">
          <IconRefresh className="h-4 w-4" />
          مسائل تانية
        </button>
      </header>

      <div className="card mt-6 space-y-5 p-5 sm:p-6">
        <LevelPicker value={level} onChange={setLevel} />
        <div className="h-px bg-line/70" />
        <TopicPicker value={topic} onChange={setTopic} />
      </div>

      <div className="mt-6">
        <ProblemList
          problems={problems}
          loading={loading}
          error={error}
          notice={notice}
          onRetry={reload}
        />
      </div>
    </div>
  );
}
