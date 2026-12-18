"use client";

import { motion } from "motion/react";
import { useId } from "react";

/**
 * "Today's cup": the daily streak. The cup fills when a problem is solved today.
 * Steam only rises from a full cup.
 */
export function TodaysCup({ filled, className }: { filled: boolean; className?: string }) {
  const clip = useId();
  return (
    <svg viewBox="0 0 120 110" className={className} aria-hidden>
      <defs>
        <clipPath id={clip}>
          <path d="M22 38h66c0 30-14 50-33 50S22 68 22 38Z" />
        </clipPath>
      </defs>
      {/* steam */}
      {filled &&
        [44, 58, 72].map((x, i) => (
          <motion.path
            key={x}
            d={`M${x} 30c-6-6 6-9 0-17`}
            stroke="#d5aa83"
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0], y: [4, 0, -6] }}
            transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.5, ease: "easeInOut" }}
          />
        ))}
      {/* cup interior */}
      <path d="M22 38h66c0 30-14 50-33 50S22 68 22 38Z" fill="#ece3d6" />
      <g clipPath={`url(#${clip})`}>
        <motion.rect
          x={20}
          width={72}
          height={60}
          fill="#8b5e3c"
          initial={{ y: 90 }}
          animate={{ y: filled ? 38 : 82 }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.ellipse
          cx={55}
          rx={33}
          ry={4}
          fill="#d5aa83"
          initial={{ cy: 90 }}
          animate={{ cy: filled ? 40 : 84, opacity: filled ? 1 : 0.6 }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        />
      </g>
      <path d="M22 38h66c0 30-14 50-33 50S22 68 22 38Z" fill="none" stroke="#35251f" strokeWidth={5} strokeLinejoin="round" />
      <path d="M88 46c14 0 14 22-4 22" fill="none" stroke="#35251f" strokeWidth={5} strokeLinecap="round" />
      <path d="M14 96h82" stroke="#35251f" strokeWidth={5} strokeLinecap="round" />
    </svg>
  );
}
