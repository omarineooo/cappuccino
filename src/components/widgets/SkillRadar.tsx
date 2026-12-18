"use client";

import { motion } from "motion/react";
import type { TopicId } from "@/lib/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** Radar chart of topic mastery (0–1). Pure SVG, animates in when drawn. */
export function SkillRadar({
  skills,
  size = 320,
  tone = "light",
}: {
  skills: { topic: TopicId; value: number }[];
  size?: number;
  tone?: "light" | "dark";
}) {
  const { d } = useI18n();
  const n = skills.length;
  const c = size / 2;
  const R = size / 2 - 66;
  const angle = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const pt = (i: number, v: number) => [c + Math.cos(angle(i)) * R * v, c + Math.sin(angle(i)) * R * v] as const;

  const shape = skills.map((s, i) => pt(i, Math.max(0.04, s.value)).join(",")).join(" ");
  const grid = tone === "dark" ? "rgb(245 239 230 / 0.12)" : "rgb(53 37 31 / 0.1)";
  const label = tone === "dark" ? "rgb(245 239 230 / 0.7)" : "#6b5a4e";

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="h-auto w-full max-w-[420px] overflow-visible" role="img" aria-label={d.progress.skillMap}>
      {[0.25, 0.5, 0.75, 1].map((r) => (
        <polygon
          key={r}
          points={skills.map((_, i) => pt(i, r).join(",")).join(" ")}
          fill="none"
          stroke={grid}
          strokeWidth={1}
        />
      ))}
      {skills.map((_, i) => {
        const [x, y] = pt(i, 1);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke={grid} strokeWidth={1} />;
      })}
      <motion.polygon
        points={shape}
        fill="rgb(213 170 131 / 0.35)"
        stroke="#b98a65"
        strokeWidth={2}
        strokeLinejoin="round"
        initial={{ scale: 0, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 1 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: `${c}px ${c}px`, transformBox: "view-box" }}
      />
      {skills.map((s, i) => {
        const [x, y] = pt(i, 1.17);
        const anchor = Math.abs(x - c) < 6 ? "middle" : x > c ? "start" : "end";
        return (
          <text key={s.topic} x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize={10.5} fill={label} fontWeight={500}>
            {d.topics[s.topic]}
          </text>
        );
      })}
    </svg>
  );
}
