"use client";

import { Suspense } from "react";
import { MotionConfig } from "motion/react";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { AppStoreProvider } from "@/lib/store/AppStore";
import { FloatingBarista } from "@/components/barista/BaristaFab";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <AppStoreProvider>
        {/* "user" = follow the OS reduced-motion setting for every motion component */}
        <MotionConfig reducedMotion="user">
          {children}
          {/* Reads the path, which on dynamic routes is only known at request time. */}
          <Suspense fallback={null}>
            <FloatingBarista />
          </Suspense>
        </MotionConfig>
      </AppStoreProvider>
    </I18nProvider>
  );
}
