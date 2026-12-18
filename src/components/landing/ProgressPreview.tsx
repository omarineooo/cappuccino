"use client";

import { useRef } from "react";
import { Flame } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useInView } from "@/lib/hooks";
import { SkillRadar } from "@/components/widgets/SkillRadar";
import { TodaysCup } from "@/components/widgets/TodaysCup";
import type { TopicId } from "@/lib/types";

// Illustration values for the landing page only
const SAMPLE: { topic: TopicId; value: number }[] = [
  { topic: "implementation", value: 0.9 },
  { topic: "math", value: 0.72 },
  { topic: "greedy", value: 0.64 },
  { topic: "strings", value: 0.58 },
  { topic: "binary-search", value: 0.36 },
  { topic: "dp", value: 0.22 },
  { topic: "graphs", value: 0.3 },
  { topic: "data-structures", value: 0.46 },
];

export function ProgressPreview() {
  const { d } = useI18n();
  const cupRef = useRef<HTMLDivElement>(null);
  const cupIn = useInView(cupRef, "-25% 0px");

  return (
    <section className="bg-crema pb-24 md:pb-36" aria-labelledby="progress-title">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-10 md:mb-14">
          <h2 id="progress-title" className="display text-[clamp(2.2rem,5vw,4rem)]">
            {d.progress.title}
          </h2>
          <p className="mt-4 text-lg text-muted">{d.progress.desc}</p>
        </div>
        <div className="grid gap-5 md:grid-cols-[1.3fr_0.7fr]">
          <div className="flex flex-col items-center rounded-[28px] bg-white p-6 md:p-10">
            <p className="self-start font-semibold">{d.progress.skillMap}</p>
            <div className="w-full px-6 py-4 sm:px-14">
              <SkillRadar skills={SAMPLE} />
            </div>
          </div>
          <div ref={cupRef} className="flex flex-col justify-between gap-6 rounded-[28px] bg-crema-2 p-6 md:p-10">
            <p className="font-semibold">{d.progress.todaysCup}</p>
            <TodaysCup filled={cupIn} className="mx-auto h-40 w-auto md:h-52" />
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted">{cupIn ? d.progress.cupDone : d.progress.cupEmpty}</p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-bold">
                <Flame className="size-4 text-mocha" aria-hidden />
                <span className="tabular-nums">12</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
