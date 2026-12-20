"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { m } from "motion/react";
import { BookOpen, Compass, Flame, History, LayoutDashboard, LogOut, Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { ButtonLink } from "@/components/ui/Button";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { services } from "@/lib/services";
import { RequireUser, signingOut } from "@/components/auth/RequireUser";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { d } = useI18n();
  const { user, streak, todaySolved, signOut } = useApp();
  const pathname = usePathname();
  const router = useRouter();

  const nav = [
    { href: "/dashboard", label: d.nav.dashboard, Icon: LayoutDashboard },
    { href: "/problems", label: d.nav.problems, Icon: BookOpen },
    { href: "/path", label: d.nav.path, Icon: Compass },
    { href: "/barista", label: d.nav.barista, Icon: Sparkles },
    { href: "/history", label: d.nav.history, Icon: History },
  ];
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <div className="flex min-h-[100svh] flex-col">
      <header className="sticky top-0 z-40 border-b border-espresso/8 bg-crema/85 backdrop-blur-md">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-3 focus:rounded-md focus:bg-caramel focus:px-3 focus:py-2">
          {d.nav.skip}
        </a>
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-4 sm:px-6">
          <Link href="/" aria-label={d.nav.home} className="shrink-0">
            <Logo />
          </Link>

          <nav className="ms-4 hidden items-center gap-1 lg:flex" aria-label={d.nav.appNav}>
            {nav.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(href) ? "page" : undefined}
                className={cn(
                  "relative rounded-full px-4 py-2 text-sm font-medium transition-colors",
                  isActive(href) ? "text-crema" : "text-muted hover:bg-crema-2 hover:text-espresso",
                )}
              >
                {isActive(href) && (
                  <m.span
                    layoutId="nav-pill"
                    className="absolute inset-0 -z-0 rounded-full bg-espresso"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="relative">{label}</span>
              </Link>
            ))}
          </nav>

          <div className="ms-auto flex items-center gap-1.5">
            {user && (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold",
                  todaySolved ? "bg-caramel/40 text-espresso" : "bg-crema-2 text-muted",
                )}
                title={`${streak} ${d.nav.streak}`}
              >
                <Flame className={cn("size-4", todaySolved ? "text-mocha" : "text-cappuccino")} aria-hidden />
                <span className="tabular-nums">{streak}</span>
                <span className="sr-only">{d.nav.streak}</span>
              </span>
            )}
            {user && (
              <Link
                href="/profile"
                aria-label={d.profile.title}
                title={d.profile.title}
                aria-current={isActive("/profile") ? "page" : undefined}
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full bg-espresso text-sm font-bold text-crema transition-colors hover:bg-espresso-hover",
                  isActive("/profile") && "ring-2 ring-caramel ring-offset-2 ring-offset-crema",
                )}
              >
                {(user.username || user.name || user.email || "?").trim().charAt(0).toUpperCase()}
              </Link>
            )}
            <LocaleToggle compact className="hover:bg-crema-2" />
            {user ? (
              <button
                type="button"
                onClick={() => {
                  // Home, not the sign-in page the login wall would pick.
                  signingOut();
                  void services.auth.signOut();
                  signOut();
                  router.push("/");
                }}
                className="inline-flex size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-crema-2 hover:text-espresso"
                aria-label={d.nav.signOut}
                title={d.nav.signOut}
              >
                <LogOut className="size-4" />
              </button>
            ) : (
              <ButtonLink href="/auth" size="sm">
                {d.nav.signIn}
              </ButtonLink>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="flex-1 pb-24 lg:pb-0">
        <RequireUser>{children}</RequireUser>
      </main>

      {/* Mobile tab bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-espresso/8 bg-crema/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        aria-label={d.nav.appNav}
      >
        <ul className="grid grid-cols-5">
          {nav.map(({ href, label, Icon }) => (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-current={isActive(href) ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 px-0.5 py-2.5 text-center text-[10px] font-medium leading-tight transition-colors min-[360px]:text-[11px]",
                  isActive(href) ? "text-espresso" : "text-muted",
                )}
              >
                <span className={cn("rounded-full px-3.5 py-1 transition-colors", isActive(href) && "bg-caramel/45")}>
                  <Icon className="size-5" aria-hidden />
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
