"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { LevelAward } from "@/lib/level";
import { rankFor } from "@/lib/utils";

/**
 * Shown after the first Accepted on a problem: the level counts up from its old
 * value, coffee beans burst from the number, and the rank updates when it changes.
 */

const BEANS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + (i % 3) * 0.2;
  const distance = 120 + ((i * 37) % 90);
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance * 0.8, r: (i * 53) % 360, delay: (i % 6) * 0.03 };
});

function Bean({ x, y, r, delay }: { x: number; y: number; r: number; delay: number }) {
  return (
    <motion.svg
      viewBox="0 0 20 28"
      className="absolute left-1/2 top-1/2 size-4 text-caramel"
      initial={{ x: "-50%", y: "-50%", scale: 0, opacity: 1, rotate: 0 }}
      animate={{ x: `calc(-50% + ${x}px)`, y: `calc(-50% + ${y}px)`, scale: [0, 1.15, 0.9], opacity: [1, 1, 0], rotate: r }}
      transition={{ duration: 1.3, delay: 0.35 + delay, ease: [0.16, 1, 0.3, 1] }}
      aria-hidden
    >
      <ellipse cx="10" cy="14" rx="9" ry="13" fill="currentColor" />
      <path d="M10 2c-4 6 4 18 0 24" stroke="#35251f" strokeWidth="1.6" fill="none" />
    </motion.svg>
  );
}

export function LevelUp({ award, onClose, nextHref }: { award: LevelAward | null; onClose: () => void; nextHref?: string }) {
  const { d } = useI18n();
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(award?.before ?? 0);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!award) return;
    closeRef.current?.focus();
    if (reduced) return;
    const controls = animate(award.before, award.after, {
      duration: 1.4,
      delay: 0.35,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [award, reduced]);

  useEffect(() => {
    if (!award) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [award, onClose]);

  const before = award ? rankFor(award.before) : null;
  const after = award ? rankFor(award.after) : null;
  const promoted = before && after && before.key !== after.key;

  return (
    <AnimatePresence>
      {award && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-night/70 p-5 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="levelup-title"
            className="relative w-full max-w-sm overflow-hidden rounded-[28px] bg-night px-7 pb-7 pt-10 text-center text-crema shadow-[var(--shadow-lift)]"
            initial={{ y: 40, scale: 0.92, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 20, scale: 0.96, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_50%_30%,rgb(213_170_131/0.28),transparent_70%)]" aria-hidden />
            <p className="relative text-sm font-semibold text-ok-dark">{d.levelUp.first}</p>
            <h2 id="levelup-title" className="display relative mt-1 text-3xl">
              {d.levelUp.title}
            </h2>

            <div className="relative mx-auto mt-6 flex h-36 items-center justify-center">
              {!reduced && BEANS.map((b, i) => <Bean key={i} {...b} />)}
              <motion.span
                className="display text-7xl tabular-nums"
                dir="ltr"
                initial={{ scale: 0.7 }}
                animate={{ scale: [0.7, 1.08, 1] }}
                transition={{ duration: 0.9, delay: 0.3 }}
              >
                {reduced ? award.after : shown}
              </motion.span>
            </div>

            <p className="relative text-lg font-semibold text-caramel" dir="ltr">
              +{award.gained} <span className="text-sm font-medium text-crema/70">{d.levelUp.gained}</span>
            </p>

            {after && (
              <p className="relative mt-3 text-sm text-crema/70">
                {d.levelUp.rank}:{" "}
                <motion.span
                  className="font-semibold"
                  style={{ color: promoted ? "#d5aa83" : undefined }}
                  initial={promoted ? { opacity: 0, y: 8 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 1.6 }}
                >
                  {d.ranks[after.key]}
                </motion.span>
              </p>
            )}

            <div className="relative mt-7 flex flex-col gap-2">
              {nextHref && (
                <Link
                  href={nextHref}
                  className="inline-flex h-12 items-center justify-center rounded-full bg-crema px-6 font-semibold text-espresso transition-transform hover:scale-[1.02] active:scale-95"
                >
                  {d.levelUp.next}
                </Link>
              )}
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                className="inline-flex h-12 items-center justify-center rounded-full px-6 font-semibold text-crema/80 transition-colors hover:bg-crema/10 hover:text-crema"
              >
                {d.levelUp.close}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
