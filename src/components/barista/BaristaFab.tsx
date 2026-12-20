"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";
import { useHydrated } from "@/lib/persistent";

// The chat sheet loads only when someone opens it.
const ChatPanel = dynamic(() => import("@/components/solve/ChatPanel").then((m) => m.ChatPanel), { ssr: false });

/** A cup with rising steam: Barista's mark. The steam loops while motion is allowed. */
export function BaristaMark({ animate = false, className = "size-7" }: { animate?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      {[10, 15, 20].map((x, i) => (
        <motion.path
          key={x}
          d={`M${x} 11c-1.6-1.8 1.6-3.2 0-5.4`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          className="text-caramel"
          initial={{ opacity: 0.2, y: 2 }}
          animate={animate ? { opacity: [0, 0.9, 0], y: [3, -1, -4] } : { opacity: 0.7, y: 0 }}
          transition={
            animate
              ? {
                  duration: 2.4,
                  repeat: Infinity,
                  delay: i * 0.45,
                  ease: "easeOut",
                }
              : undefined
          }
        />
      ))}
      <path d="M5 14h20v4.5a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8V14Z" fill="currentColor" />
      <path d="M25 16h1.5a3.2 3.2 0 0 1 0 6.4H24.6" fill="none" stroke="currentColor" strokeWidth="2" />
      <ellipse cx="15" cy="14.2" rx="9.2" ry="1.6" className="fill-caramel" />
    </svg>
  );
}

const fabClass =
  "group fixed end-4 z-40 inline-flex items-center gap-2 rounded-full bg-espresso py-2.5 ps-2.5 pe-4 text-sm font-semibold text-crema shadow-[var(--shadow-lift)] outline-offset-4 transition-[transform,background-color] duration-300 hover:bg-espresso-hover active:scale-95 lg:bottom-6 lg:end-6";
/** Above the app's mobile tab bar, or near the edge on pages without one. */
const ABOVE_TABS = "bottom-[5.25rem]";
const AT_EDGE = "bottom-5";

function FabBody({ label }: { label: string }) {
  const reduced = useReducedMotion();
  return (
    <>
      <span className="relative flex size-9 items-center justify-center rounded-full bg-night text-crema transition-transform duration-500 group-hover:-rotate-12">
        <BaristaMark animate={!reduced} />
        <span className="absolute -end-0.5 -top-0.5 size-2.5 rounded-full border-2 border-espresso bg-ok-dark" aria-hidden />
      </span>
      <span>{label}</span>
    </>
  );
}

const enter = {
  initial: { y: 24, opacity: 0, scale: 0.9 },
  animate: { y: 0, opacity: 1, scale: 1 },
  transition: {
    type: "spring" as const,
    stiffness: 260,
    damping: 22,
    delay: 0.4,
  },
};

/** The floating Barista button on a solve page: opens the chat about this problem. */
export function BaristaFab({ onClick, className }: { onClick: () => void; className?: string }) {
  const { d } = useI18n();
  return (
    <motion.button
      type="button"
      onClick={onClick}
      className={cn(fabClass, className ?? ABOVE_TABS)}
      aria-label={d.solve.baristaOpen}
      {...enter}
      whileHover={{ y: -3 }}
    >
      <FabBody label={d.chat.title} />
    </motion.button>
  );
}

/**
 * Where the site-wide button stays hidden: solve pages have their own (which
 * knows the problem), and the placement test and sign-in have none.
 */
const HIDDEN = [/^\/auth/, /^\/placement/, /^\/barista\/.+/, /^\/problems\/.+/];

/** Pages inside the app shell, which shows a tab bar on phones. */
const OWN_TABS = [/^\/dashboard/, /^\/problems/, /^\/history/, /^\/profile/, /^\/barista/];

/** The floating Barista button everywhere else: opens a general ICPC chat. */
export function FloatingBarista() {
  const { d } = useI18n();
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  // Mounted on first open, then kept so the conversation and the exit animation survive.
  const [used, setUsed] = useState(false);
  // Drawn after hydration: it sits outside the page's own tree and its label
  // follows the saved language, which the server cannot know.
  const hydrated = useHydrated();
  if (!hydrated) return null;
  if (HIDDEN.some((re) => re.test(pathname))) return null;
  return (
    <>
      {!open && (
        <motion.button
          type="button"
          onClick={() => {
            setUsed(true);
            setOpen(true);
          }}
          className={cn(fabClass, OWN_TABS.some((re) => re.test(pathname)) ? ABOVE_TABS : AT_EDGE)}
          aria-label={d.solve.baristaOpen}
          aria-haspopup="dialog"
          {...enter}
          whileHover={{ y: -3 }}
        >
          <FabBody label={d.chat.title} />
        </motion.button>
      )}
      {used && <ChatPanel open={open} onClose={() => setOpen(false)} />}
    </>
  );
}
