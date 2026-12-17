'use client';

import useTheme from '@/hooks/useTheme';
import { IconMoon, IconSun } from '@/components/Icons';

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'بدّل للوضع الفاتح' : 'بدّل للوضع الغامق'}
      title={isDark ? 'الوضع الفاتح' : 'الوضع الغامق'}
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-panel/50 text-muted transition hover:border-brand/50 hover:text-ink"
    >
      {isDark ? <IconSun className="h-[18px] w-[18px]" /> : <IconMoon className="h-[18px] w-[18px]" />}
    </button>
  );
}
