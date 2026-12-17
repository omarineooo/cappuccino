'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'icpc-theme';

export default function useTheme() {
  const [theme, setTheme] = useState('dark');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let saved = 'dark';
    try {
      saved = window.localStorage.getItem(STORAGE_KEY) || 'dark';
    } catch {
      saved = 'dark';
    }
    setTheme(saved === 'light' ? 'light' : 'dark');
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // مش مشكلة
    }
  }, [theme, ready]);

  const toggle = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }, []);

  return { theme, toggle, ready };
}
