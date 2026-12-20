"use client";

import { m } from "motion/react";

/**
 * Re-mounts on every navigation inside the app: a short, calm page entrance.
 * Kept at 130 ms on purpose: the animation must not delay the page it introduces.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.13, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </m.div>
  );
}
