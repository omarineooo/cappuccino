"use client";

import { Languages } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";

/** compact: the label hides on phones, leaving the icon (still named for screen readers). */
export function LocaleToggle({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { d, toggle, locale } = useI18n();
  return (
    <button
      type="button"
      onClick={toggle}
      lang={locale === "en" ? "ar" : "en"}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors",
        compact && "max-sm:w-9 max-sm:justify-center max-sm:px-0",
        className,
      )}
    >
      <Languages className="size-4" aria-hidden />
      <span className={compact ? "sr-only sm:not-sr-only" : undefined}>{d.nav.language}</span>
    </button>
  );
}
