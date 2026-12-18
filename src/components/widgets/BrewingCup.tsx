"use client";

import { motion } from "motion/react";

/** The Barista cup: code glyphs rise from it like steam. Used on the landing and while generating. */
export function BrewingCup({ className, intense = false }: { className?: string; intense?: boolean }) {
  const glyphs = ["{", "}", "<", ">", ";", "=", "(", ")", "[", "]"];
  const count = intense ? 10 : 7;
  return (
    <div className={className} aria-hidden style={{ position: "relative", aspectRatio: "1 / 1" }}>
      <svg viewBox="0 0 160 160" className="absolute inset-0 h-full w-full">
        <path d="M34 82h80c0 34-18 52-40 52S34 116 34 82Z" fill="#f5efe6" />
        <ellipse cx="74" cy="82" rx="40" ry="7" fill="#d5aa83" />
        <path d="M114 90c18 0 18 26-4 26" fill="none" stroke="#f5efe6" strokeWidth="7" strokeLinecap="round" />
        <path d="M22 144h104" stroke="#f5efe6" strokeOpacity=".35" strokeWidth="5" strokeLinecap="round" />
      </svg>
      {Array.from({ length: count }).map((_, i) => (
        <motion.span
          key={i}
          className="code absolute text-caramel"
          style={{ left: `${36 + ((i * 37) % 30)}%`, top: "44%", fontSize: intense ? 18 : 15, fontWeight: 600 }}
          animate={{ y: [0, -70, -110], opacity: [0, 1, 0], x: [0, i % 2 ? 8 : -8, 0], rotate: [0, i % 2 ? 12 : -12] }}
          transition={{ duration: intense ? 2 : 3.2, repeat: Infinity, delay: i * (intense ? 0.22 : 0.45), ease: "easeOut" }}
        >
          {glyphs[i % glyphs.length]}
        </motion.span>
      ))}
    </div>
  );
}
