"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import type { PathProblem, SkillView } from "@/lib/path";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { rankFor } from "@/lib/utils";

/** The path's problems. One opens only when it is in the local `brewed` list (it syncs by itself). */
export function ProblemList({ problems, skills, have }: { problems: PathProblem[]; skills: SkillView[]; have: Set<string> }) {
  const { d, locale } = useI18n();
  return (
    <section className="rounded-[24px] bg-white p-6 md:p-8" aria-labelledby="path-problems">
      <h2 id="path-problems" className="text-xl font-bold">
        {d.path.problemsTitle}
      </h2>
      {problems.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-crema/60 p-5 text-sm text-muted">{d.path.problemsEmpty}</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {problems.map((p) => {
            const skill = skills.find((s) => s.id === p.skill)?.name[locale];
            const inner = (
              <>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-semibold">
                    {p.solved && (
                      <>
                        <Check className="size-4 shrink-0 text-ok" aria-hidden />
                        <span className="sr-only">{d.path.solved}:</span>
                      </>
                    )}
                    <span className="break-words">{p.title}</span>
                  </span>
                  <span className="block text-xs text-muted">{have.has(p.id) ? skill : [skill, d.path.notHere].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="font-extrabold tabular-nums" style={{ color: rankFor(p.rating).color }} dir="ltr">
                    {p.rating}
                  </span>
                  {have.has(p.id) && <span className="rounded-full bg-espresso px-3 py-1 text-xs font-semibold text-crema">{d.path.open}</span>}
                </span>
              </>
            );
            const box = "flex items-center justify-between gap-3 rounded-2xl bg-crema/60 px-4 py-3.5";
            return (
              <li key={p.id}>
                {have.has(p.id) ? (
                  <Link href={`/barista/${p.id}`} className={`${box} transition-colors hover:bg-crema-2`}>
                    {inner}
                  </Link>
                ) : (
                  <div className={`${box} opacity-80`}>{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
