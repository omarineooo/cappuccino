'use client';

import { useState } from 'react';
import { requestExplanation } from '@/services/judge';
import { IconAlert, IconChat, IconLoader, IconSparkles } from '@/components/Icons';

export default function ExplanationPanel({ problem, code, language, verdict, disabled }) {
  const [approach, setApproach] = useState('');
  const [state, setState] = useState({ status: 'idle', text: '', error: null });

  async function explain() {
    setState({ status: 'loading', text: '', error: null });
    const result = await requestExplanation({ problem, code, language, verdict, approach });
    if (!result.ok) {
      setState({ status: 'error', text: '', error: result.error });
      return;
    }
    setState({ status: 'done', text: result.explanation, error: null });
  }

  return (
    <div className="card p-5">
      <div className="flex items-center gap-2">
        <IconChat className="h-4 w-4 text-brand2" />
        <h2 className="text-sm font-bold">Why was my answer wrong?</h2>
      </div>

      <label htmlFor="approach" className="mt-4 block text-[11px] font-semibold text-muted">
        Before the explanation: how did you think about it? (optional)
      </label>
      <textarea
        id="approach"
        value={approach}
        onChange={(event) => setApproach(event.target.value)}
        rows={2}
        placeholder="e.g. I summed the numbers and compared them with the last one"
        className="input mt-2 resize-none text-xs leading-relaxed"
      />

      <button
        type="button"
        onClick={explain}
        disabled={disabled || state.status === 'loading'}
        className="btn-ghost mt-3 w-full px-4 py-2.5 text-xs"
      >
        {state.status === 'loading' ? (
          <>
            <IconLoader className="h-4 w-4 animate-spin" />
            Preparing the explanation
          </>
        ) : (
          <>
            <IconSparkles className="h-4 w-4 text-gold" />
            Explain in Arabic
          </>
        )}
      </button>

      {disabled ? (
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Submit your solution first, then ask for the explanation once the verdict is in.
        </p>
      ) : null}

      {state.status === 'error' ? (
        <div className="mt-4 flex items-start gap-2 border border-bad/30 bg-bad/10 px-4 py-3 text-xs leading-relaxed text-bad">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      ) : null}

      {state.status === 'done' ? (
        <div className="ar mt-4 whitespace-pre-line border border-line/70 bg-panel/40 px-4 py-4 text-sm leading-relaxed text-ink/90">
          {state.text}
        </div>
      ) : null}

      {state.status === 'idle' && !disabled ? (
        <p className="mt-3 text-xs leading-relaxed text-muted">
          The explanation tells you where the mistake is and the idea you missed, without handing
          you the whole solution.
        </p>
      ) : null}
    </div>
  );
}
