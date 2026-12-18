"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import { createPersistentStore } from "@/lib/persistent";
import en, { type Dict } from "./en";
import ar from "./ar";

export type Locale = "en" | "ar";
const dicts: Record<Locale, Dict> = { en, ar };

// The server always renders English; the saved choice applies right after hydration.
const localeStore = createPersistentStore<Locale>(
  "cappuccino.locale",
  "en",
  (raw) => (raw === "ar" ? "ar" : "en"),
  (v) => v,
);

interface I18nValue {
  locale: Locale;
  dir: "ltr" | "rtl";
  d: Dict;
  setLocale: (l: Locale) => void;
  toggle: () => void;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const locale = localeStore.useValue();

  // Sync the <html> element (an external system) with the chosen language
  useEffect(() => {
    const html = document.documentElement;
    html.lang = locale;
    html.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      dir: locale === "ar" ? "rtl" : "ltr",
      d: dicts[locale],
      setLocale: localeStore.set,
      toggle: () => localeStore.set(locale === "en" ? "ar" : "en"),
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
