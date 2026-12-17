'use client';

import dynamic from 'next/dynamic';
import { useCallback } from 'react';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { javascript } from '@codemirror/lang-javascript';
import { EditorView } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { LANGUAGES } from '@/constants/languages';
import { cn } from '@/utils/format';
import { IconCode, IconLoader, IconPlay } from '@/components/Icons';

const CodeMirror = dynamic(() => import('@uiw/react-codemirror'), {
  ssr: false,
  loading: () => <div className="skeleton h-[340px] w-full" />,
});

const EXTENSIONS = {
  cpp: [cpp()],
  python: [python()],
  javascript: [javascript()],
};

// Editor palette from the identity: espresso, cream and caramel
const editorTheme = EditorView.theme(
  {
    '&': { backgroundColor: 'transparent', color: '#F6E8D7' },
    '.cm-content': { caretColor: '#D9A066' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(217, 160, 102, 0.22)',
    },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#D9A066' },
    '.cm-selectionMatch': { backgroundColor: 'rgba(246, 232, 215, 0.10)' },
    '.cm-tooltip': { backgroundColor: '#34251E', border: '1px solid rgba(246,232,215,0.16)', borderRadius: '0' },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
      backgroundColor: 'rgba(217, 160, 102, 0.18)',
      color: '#F6E8D7',
    },
  },
  { dark: true }
);

const editorHighlight = HighlightStyle.define([
  { tag: tags.comment, color: '#8A7565', fontStyle: 'italic' },
  { tag: [tags.keyword, tags.controlKeyword, tags.moduleKeyword, tags.operatorKeyword], color: '#D9A066' },
  { tag: [tags.typeName, tags.className, tags.namespace], color: '#9FC0D9' },
  { tag: [tags.string, tags.special(tags.string)], color: '#9FBF87' },
  { tag: [tags.number, tags.bool, tags.null], color: '#E0B58C' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.propertyName], color: '#E8C79A' },
  { tag: [tags.operator, tags.punctuation, tags.bracket], color: '#C9B3A0' },
  { tag: [tags.variableName, tags.definition(tags.variableName)], color: '#F6E8D7' },
  { tag: tags.meta, color: '#A08C7B' },
]);

const THEME_EXTENSION = [editorTheme, syntaxHighlighting(editorHighlight)];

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
    <div className="border border-line/70 bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <IconCode className="h-4 w-4 text-brand2" />
          <span className="lbl text-muted">Code</span>
        </div>

        <div className="flex items-center gap-2">
          {LANGUAGES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onLanguageChange?.(item.id)}
              className={cn(
                'border px-3 py-1.5 text-[11px] font-semibold transition-colors duration-150',
                item.id === language
                  ? 'border-brand bg-brand text-page'
                  : 'border-line text-muted hover:border-brand hover:text-ink'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div dir="ltr" className="editor-shell border-0 border-t border-b" onKeyDown={handleKeyDown}>
        <CodeMirror
          value={value}
          height={height}
          extensions={[...(EXTENSIONS[language] || EXTENSIONS.cpp), ...THEME_EXTENSION]}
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

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <span className="text-[11px] text-muted">
          <kbd className="border border-line/70 px-1.5 py-0.5 font-mono text-[10px]">Ctrl</kbd>
          {' + '}
          <kbd className="border border-line/70 px-1.5 py-0.5 font-mono text-[10px]">Enter</kbd>
          {' '}to submit
        </span>

        <button type="button" onClick={onSubmit} disabled={submitting} className="btn-primary px-5 py-2.5 text-xs">
          {submitting ? (
            <>
              <IconLoader className="h-4 w-4 animate-spin" />
              Judging
            </>
          ) : (
            <>
              <IconPlay className="h-4 w-4" />
              Submit
            </>
          )}
        </button>
      </div>
    </div>
  );
}
