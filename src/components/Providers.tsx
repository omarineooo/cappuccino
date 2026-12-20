"use client";

import { Suspense } from "react";
import { LazyMotion, MotionConfig, domMax } from "motion/react";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { AppStoreProvider } from "@/lib/store/AppStore";
import { FloatingBarista } from "@/components/barista/BaristaFab";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <AppStoreProvider>
        {/*
          "user" = follow the OS reduced-motion setting for every motion component.

          LazyMotion loads the feature set once for the whole tree and lets the
          components that only need a subset import `m` instead of the full
          `motion` component. domMax is the full set: layout animations
          (layoutId on the tabs) and drag are in use here.
        */}
        <LazyMotion features={domMax}>
          <MotionConfig reducedMotion="user">
            {children}
            {/* Reads the path, which on dynamic routes is only known at request time. */}
            <Suspense fallback={null}>
              <FloatingBarista />
            </Suspense>
          </MotionConfig>
        </LazyMotion>
      </AppStoreProvider>
    </I18nProvider>
  );
}
