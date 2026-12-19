"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { cn } from "@/lib/utils";

/** Transparent over the dark hero, solid Crema after it. */
export function LandingNav() {
  const { d } = useI18n();
  const { user } = useApp();
  const [overHero, setOverHero] = useState(true);
  const [poured, setPoured] = useState(false);
  const onDark = overHero && !poured;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const end = document.getElementById("hero-end");
      setOverHero(end ? end.getBoundingClientRect().top > 64 : false);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    const onPour = (e: Event) => setPoured((e as CustomEvent<boolean>).detail);
    check();
    window.addEventListener("hero:pour", onPour);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("hero:pour", onPour);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const links = [
    { href: "/problems", label: d.nav.problems },
    { href: "/barista", label: d.nav.barista },
    { href: "/icpc", label: d.nav.icpc },
    { href: "/about", label: d.nav.about },
  ];

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,color,box-shadow] duration-300",
        onDark ? "bg-transparent text-crema" : "bg-crema/90 text-espresso shadow-[0_1px_0_rgb(53_37_31/0.08)] backdrop-blur-md",
      )}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-3 focus:rounded-md focus:bg-caramel focus:px-3 focus:py-2 focus:text-espresso">
        {d.nav.skip}
      </a>
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8" aria-label={d.nav.mainNav}>
        <Link href="/" aria-label={d.nav.home}>
          <Logo tone={onDark ? "light" : "dark"} />
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-medium transition-colors",
                onDark ? "hover:bg-crema/10" : "hover:bg-crema-2",
              )}
            >
              {l.label}
            </Link>
          ))}
          <LocaleToggle className={onDark ? "hover:bg-crema/10" : "hover:bg-crema-2"} />
          <span className={cn("mx-2 h-5 w-px", onDark ? "bg-crema/20" : "bg-espresso/15")} aria-hidden />
          {user ? (
            <ButtonLink href="/dashboard" variant={onDark ? "cream" : "primary"} size="sm">
              {d.nav.dashboard}
            </ButtonLink>
          ) : (
            <>
              <Link href="/auth" className={cn("rounded-full px-4 py-2 text-sm font-medium", onDark ? "hover:bg-crema/10" : "hover:bg-crema-2")}>
                {d.nav.signIn}
              </Link>
              <ButtonLink href="/auth?mode=signup" variant={onDark ? "cream" : "primary"} size="sm">
                {d.nav.start}
              </ButtonLink>
            </>
          )}
        </div>

        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-full md:hidden"
          aria-label={open ? d.nav.close : d.nav.menu}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="mx-3 mt-1 rounded-2xl bg-crema p-3 text-espresso shadow-[var(--shadow-lift)] md:hidden"
          >
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-xl px-4 py-3 text-base font-medium hover:bg-crema-2">
                {l.label}
              </Link>
            ))}
            <LocaleToggle className="w-full justify-start rounded-xl px-4 py-3 text-base hover:bg-crema-2 h-auto" />
            <div className="mt-2 grid grid-cols-2 gap-2">
              {user ? (
                <ButtonLink href="/dashboard" className="col-span-2" onClick={() => setOpen(false)}>
                  {d.nav.dashboard}
                </ButtonLink>
              ) : (
                <>
                  <ButtonLink href="/auth" variant="ghost" onClick={() => setOpen(false)}>
                    {d.nav.signIn}
                  </ButtonLink>
                  <ButtonLink href="/auth?mode=signup" onClick={() => setOpen(false)}>
                    {d.nav.start}
                  </ButtonLink>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
