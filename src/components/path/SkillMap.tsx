"use client";

import { useId } from "react";
import { motion } from "motion/react";
import type { SkillState, SkillView } from "@/lib/path";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";

/** How full the cup is, per state. The state is always written out too. */
const FILL: Record<SkillState, number> = { new: 0, weak: 0.3, steady: 0.65, strong: 1 };
const LIQUID: Record<SkillState, string> = { new: "#ece3d6", weak: "#b98a65", steady: "#8b5e3c", strong: "#35251f" };
export const BADGE: Record<SkillState, string> = {
  new: "bg-crema-2 text-muted",
  weak: "bg-warn/12 text-warn",
  steady: "bg-info/12 text-info",
  strong: "bg-ok/12 text-ok",
};

const CUP = "M22 38h66c0 30-14 50-33 50S22 68 22 38Z";

function Cup({ state }: { state: SkillState }) {
  const clip = useId();
  const h = 50 * FILL[state];
  return (
    <svg viewBox="0 0 120 110" className="h-20 w-auto" aria-hidden>
      <defs>
        <clipPath id={clip}>
          <path d={CUP} />
        </clipPath>
      </defs>
      {state === "strong" &&
        [44, 58, 72].map((x, i) => (
          <motion.path
            key={x}
            d={`M${x} 30c-6-6 6-9 0-17`}
            stroke="#b98a65"
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
            animate={{ opacity: [0, 1, 0], y: [4, 0, -6] }}
            transition={{ duration: 2.8, repeat: Infinity, delay: i * 0.6, ease: "easeInOut" }}
          />
        ))}
      <path d={CUP} fill="#f5efe6" />
      <g clipPath={`url(#${clip})`}>
        <motion.rect x={20} width={72} fill={LIQUID[state]} initial={{ y: 88, height: 0 }} animate={{ y: 88 - h, height: h }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} />
      </g>
      <path d={CUP} fill="none" stroke="#35251f" strokeWidth={5} strokeLinejoin="round" strokeDasharray={state === "new" ? "7 7" : undefined} />
      <path d="M88 46c14 0 14 22-4 22" fill="none" stroke="#35251f" strokeWidth={5} strokeLinecap="round" />
      <path d="M14 96h82" stroke="#35251f" strokeWidth={5} strokeLinecap="round" />
    </svg>
  );
}

export function SkillMap({ skills, nextId, openId, onOpen }: { skills: SkillView[]; nextId: string; openId: string | null; onOpen: (id: string) => void }) {
  const { d, locale } = useI18n();
  return (
    <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {skills.map((s) => {
        const open = openId === s.id;
        return (
          <li key={s.id} className="min-w-0">
            <button
              type="button"
              aria-expanded={open}
              aria-controls="skill-detail"
              onClick={() => onOpen(s.id)}
              className={cn(
                "flex h-full w-full min-w-0 flex-col items-center gap-2 rounded-2xl p-3 text-center transition-[background-color,box-shadow] focus-visible:outline-2",
                open ? "bg-white shadow-[inset_0_0_0_2px_var(--color-espresso)]" : "bg-crema/60 hover:bg-crema-2",
              )}
            >
              <Cup state={s.state} />
              <span className="w-full break-words text-sm font-semibold leading-snug">{s.name[locale]}</span>
              <span className="mt-auto flex flex-wrap items-center justify-center gap-1.5">
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", BADGE[s.state])}>{d.path.states[s.state]}</span>
                {s.id === nextId && <span className="rounded-full bg-espresso px-2.5 py-0.5 text-xs font-semibold text-crema">{d.path.nextTag}</span>}
              </span>
              <span className="text-xs tabular-nums text-muted" dir="ltr">
                {s.level ?? "—"}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
