'use client';

import dynamic from 'next/dynamic';
import { useCallback } from 'react';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import { LANGUAGES } from '@/constants/languages';
import { cn } from '@/utils/format';
import { IconCode, IconLoader, IconPlay } from '@/components/Icons';

const CodeMirror = dynamic(() => import('@uiw/react-codemirror'), {
  ssr: false,
  loading: () => <div className="skeleton h-[340px] w-full rounded-none" />,
});

const EXTENSIONS = {
  cpp: [cpp()],
  python: [python()],
  javascript: [javascript()],
};

export default function CodeEditor({
  value,
  onChange,
  language,
  onLanguageChange,
  onSubmit,
  submitting = false,
  height = '340px',
}) {
  const handleKeyDown = useCallback(
    (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        onSubmit?.();
      }
    },
    [onSubmit]
  );

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-muted">
          <IconCode className="h-4 w-4 text-brand" />
          الكود
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-line/70 bg-panel/40 p-1">
          {LANGUAGES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onLanguageChange?.(item.id)}
              className={cn(
                'rounded-md px-2.5 py-1 text-[11px] font-bold transition',
                item.id === language ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div dir="ltr" className="bg-[#0d0f17]" onKeyDown={handleKeyDown}>
        <CodeMirror
          value={value}
          height={height}
          theme={oneDark}
          extensions={EXTENSIONS[language] || EXTENSIONS.cpp}
          onChange={(next) => onChange?.(next)}
          basicSetup={{
            lineNumbers: true,
            foldGutter: false,
            highlightActiveLine: true,
            autocompletion: true,
            bracketMatching: true,
            closeBrackets: true,
          }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/70 px-4 py-3">
        <span className="text-[11px] text-muted">
          <kbd className="rounded border border-line/70 bg-panel/60 px-1.5 py-0.5 font-mono text-[10px]">
            Ctrl
          </kbd>{' '}
          +{' '}
          <kbd className="rounded border border-line/70 bg-panel/60 px-1.5 py-0.5 font-mono text-[10px]">
            Enter
          </kbd>{' '}
          للبعت
        </span>

        <button
          type="button"
          onClick={onSubmit}
          disabled={submitting}
          className="btn-primary px-4 py-2 text-xs"
        >
          {submitting ? (
            <>
              <IconLoader className="h-4 w-4 animate-spin" />
              جاري الحكم
            </>
          ) : (
            <>
              <IconPlay className="h-4 w-4" />
              ابعت الحل
            </>
          )}
        </button>
      </div>
    </div>
  );
}
