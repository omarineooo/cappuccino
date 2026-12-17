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
  local: 'Site problems · statement and tests ready',
  codeforces: 'Live problems from Codeforces',
  mock: 'Demo mode',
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
          <span className="inline-flex items-center gap-2 border border-line px-3 py-1.5 text-[11px] font-semibold text-muted">
            <IconSparkles className="h-3 w-3 text-gold" />
            {SOURCE_LABEL[source] || 'Loading the set'}
          </span>
          <h1 className="mt-4 text-2xl font-semibold sm:text-[1.9rem]">Pick your level and start</h1>
          <p className="reading mt-3 max-w-xl text-[0.95rem]">
            Five problems at your level, easiest first, filtered to the topic you choose.
          </p>
        </div>

        <button type="button" onClick={reload} className="btn-ghost px-4 py-2 text-xs">
          <IconRefresh className="h-4 w-4" />
          Another set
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
