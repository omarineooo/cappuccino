'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ThemeToggle from '@/components/ThemeToggle';
import { Logo } from '@/components/Icons';
import { cn } from '@/utils/format';

const LINKS = [
  { href: '/', label: 'الرئيسية' },
  { href: '/problems', label: 'المسائل' },
  { href: '/login', label: 'حسابي' },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-page/80 backdrop-blur-xl">
      <nav className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo />
          <span className="flex flex-col leading-none">
            <span className="text-sm font-extrabold tracking-tight">JudgeCraft</span>
            <span className="mt-1 text-[10px] font-medium text-muted">مدرّب ICPC</span>
          </span>
        </Link>

        <div className="flex items-center gap-1 rounded-xl border border-line/70 bg-panel/40 p-1">
          {LINKS.map((link) => {
            const active = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm',
                  active
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-muted hover:text-ink'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/problems" className="hidden btn-primary px-4 py-2 text-xs sm:inline-flex">
            ابدأ التمرين
          </Link>
        </div>
      </nav>
    </header>
  );
}
