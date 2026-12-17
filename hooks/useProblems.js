'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchProblems } from '@/services/problems';

export default function useProblems({ level, topic, count = 5 }) {
  const [state, setState] = useState({
    problems: [],
    loading: true,
    source: null,
    notice: null,
    error: null,
  });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    setState((current) => ({ ...current, loading: true, error: null }));

    fetchProblems({ level, topic, count })
      .then((result) => {
        if (!alive) return;
        setState({
          problems: result.problems,
          loading: false,
          source: result.source,
          notice: result.notice,
          error: result.error,
        });
      })
      .catch(() => {
        if (!alive) return;
        setState((current) => ({
          ...current,
          loading: false,
          error: 'حصلت مشكلة في تحميل المسائل.',
        }));
      });

    return () => {
      alive = false;
    };
  }, [level, topic, count, nonce]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  return { ...state, reload };
}
