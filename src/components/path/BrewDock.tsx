"use client";

import { Check, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";
import { BrewingCup } from "@/components/widgets/BrewingCup";

/** Pinned status of a problem being brewed (1 to 2 minutes), or why it failed. */
export function BrewDock({ stage, failed, onClose }: { stage: number | null; failed: boolean; onClose: () => void }) {
  const { d } = useI18n();
  if (stage === null && !failed) return null;
  return (
    <div className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-[24px] bg-night p-5 text-crema shadow-[var(--shadow-lift)] lg:bottom-6">
      {stage !== null ? (
        <div role="status" aria-live="polite">
          <p className="font-semibold text-caramel">{d.path.brewingNow}</p>
          <p className="mt-0.5 text-sm text-crema/70">{d.path.slow}</p>
          <div className="mt-3 grid items-center gap-3 sm:grid-cols-[96px_1fr]">
            <div className="overflow-hidden">
              <BrewingCup intense className="mx-auto h-24 w-auto" />
            </div>
            <ol className="space-y-1.5">
              {d.barista.stages.map((s, i) => (
                <li key={s} className={cn("flex items-center gap-2.5 text-sm", i <= stage ? "text-crema" : "text-crema/50")}>
                  <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full", i < stage ? "bg-ok-dark text-night" : i === stage ? "bg-caramel" : "bg-crema/10")}>
                    {i < stage && <Check className="size-3" aria-hidden />}
                    {i === stage && <span className="size-1.5 animate-ping rounded-full bg-night motion-reduce:animate-none" />}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <p role="alert" className="text-sm font-medium text-bad-dark">
            {d.barista.failed}
          </p>
          <button type="button" onClick={onClose} aria-label={d.path.close} className="-m-1 rounded-full p-1 text-crema/70 hover:bg-crema/10 hover:text-crema">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
