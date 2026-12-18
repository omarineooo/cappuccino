"use client";

import { MotionConfig } from "motion/react";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { AppStoreProvider } from "@/lib/store/AppStore";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <AppStoreProvider>
        {/* "user" = follow the OS reduced-motion setting for every motion component */}
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </AppStoreProvider>
    </I18nProvider>
  );
}
