'use client';

import { useCallback, useState } from 'react';
import { runSubmission } from '@/services/judge';

export default function useSubmission() {
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const submit = useCallback(async ({ problem, code, language }) => {
    setSubmitting(true);
    setResult(null);
    try {
      const next = await runSubmission({ problem, code, language });
      setResult(next);
      return next;
    } finally {
      setSubmitting(false);
    }
  }, []);

  const reset = useCallback(() => setResult(null), []);

  return { submitting, result, submit, reset };
}
