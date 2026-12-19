"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { Logo } from "@/components/brand/Logo";

export function Footer() {
  const { d } = useI18n();
  return (
    <footer className="bg-crema">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.6fr_auto_auto] md:gap-16">
        <div>
          <Logo />
          <p className="mt-4 max-w-[42ch] text-muted">{d.footer.about}</p>
          <p className="mt-6 max-w-[52ch] text-xs text-muted">
            {d.footer.credit}{" "}
            <a className="underline decoration-cappuccino underline-offset-2 hover:text-espresso" href="https://huggingface.co/datasets/open-r1/codeforces" target="_blank" rel="noreferrer" dir="ltr">
              open-r1/codeforces
            </a>
            .
          </p>
        </div>
        <nav aria-label={d.footer.product}>
          <p className="text-sm font-semibold">{d.footer.product}</p>
          <ul className="mt-3 space-y-2 text-muted">
            <li><Link className="hover:text-espresso" href="/problems">{d.nav.problems}</Link></li>
            <li><Link className="hover:text-espresso" href="/barista">{d.nav.barista}</Link></li>
            <li><Link className="hover:text-espresso" href="/placement">{d.placement.title}</Link></li>
            <li><Link className="hover:text-espresso" href="/dashboard">{d.nav.dashboard}</Link></li>
          </ul>
        </nav>
        <nav aria-label={d.footer.company}>
          <p className="text-sm font-semibold">{d.footer.company}</p>
          <ul className="mt-3 space-y-2 text-muted">
            <li><Link className="hover:text-espresso" href="/about">{d.nav.about}</Link></li>
            <li><Link className="hover:text-espresso" href="/icpc">{d.nav.icpc}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-espresso/8">
        <p className="mx-auto max-w-7xl px-5 py-5 text-xs text-muted sm:px-8">© 2026 Cappuccino</p>
      </div>
    </footer>
  );
}
