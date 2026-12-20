"use client";

import type { PathView, SkillView } from "@/lib/path";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { Button } from "@/components/ui/Button";

export function NextPanel({ path, skill, left, perDay, brewing, onBrew }: { path: PathView; skill: SkillView; left: number; perDay: number; brewing: boolean; onBrew: () => void }) {
  const { d, locale } = useI18n();
  const none = left <= 0;
  return (
    <section className="grain relative overflow-hidden rounded-[28px] bg-night p-6 text-crema md:p-8" aria-labelledby="path-next">
      <h2 id="path-next" className="text-sm font-semibold text-caramel">
        {d.path.next}
      </h2>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <p className="display break-words text-[clamp(1.8rem,4vw,2.8rem)]">{skill.name[locale]}</p>
          <p className="mt-2 max-w-[52ch] text-crema/75">{d.path.reasons[path.next.reason]}</p>
          <p className="mt-3 text-sm text-crema/75">
            {d.path.rating}:{" "}
            <b className="text-lg font-extrabold tabular-nums text-caramel" dir="ltr">
              {path.next.rating}
            </b>
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <Button variant="cream" size="lg" onClick={onBrew} disabled={brewing || none}>
            {brewing ? d.path.brewing : d.path.brew}
          </Button>
          <p className={none ? "text-sm font-medium text-warn-dark" : "text-sm text-crema/70"}>
            {(none ? d.path.noLeft : d.path.left).replace("{left}", String(left)).replace("{perDay}", String(perDay))}
          </p>
        </div>
      </div>
    </section>
  );
}
