'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ThemeToggle from '@/components/ThemeToggle';
import { cn } from '@/utils/format';

const LINKS = [
  { href: '/problems', label: 'Problems' },
  { href: '/#how', label: 'How it works' },
  { href: '/login', label: 'Account' },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-page/95 backdrop-blur">
      <nav className="container-page flex h-[74px] items-center justify-between gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-[14px]">
          <img
            src="/logo-mark.png"
            alt=""
            width="38"
            height="40"
            className="block h-10 w-[38px] shrink-0 object-contain"
          />
          <span className="flex flex-col justify-center leading-none">
            <span className="display text-[16px] leading-none tracking-[0.16em] text-ink">
              JudgeCraft
            </span>
            <span className="lbl mt-[7px] text-[9px] text-muted">ICPC Trainer</span>
          </span>
        </Link>

        <div className="hidden items-center gap-7 sm:flex">
          {LINKS.map((link) => {
            const active = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'lbl border-b border-transparent pb-1 text-[11px] transition-colors duration-150 hover:border-brand2 hover:text-brand2',
                  active ? 'border-brand2 text-ink' : 'text-muted'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/login" className="btn-ghost hidden px-4 py-2.5 text-xs sm:inline-flex">
            Sign in
          </Link>
          <Link href="/problems" className="btn-primary px-5 py-2.5 text-xs">
            Start practicing
          </Link>
        </div>
      </nav>
    </header>
  );
}
