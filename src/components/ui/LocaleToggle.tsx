"use client";

import { Languages } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";

export function LocaleToggle({ className }: { className?: string }) {
  const { d, toggle, locale } = useI18n();
  return (
    <button
      type="button"
      onClick={toggle}
      lang={locale === "en" ? "ar" : "en"}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors",
        className,
      )}
    >
      <Languages className="size-4" aria-hidden />
      {d.nav.language}
    </button>
  );
}
