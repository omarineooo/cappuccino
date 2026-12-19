"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Lock } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { cn, problemHref, rankFor } from "@/lib/utils";
import { VerdictBadge } from "@/components/ui/Verdict";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { ButtonLink } from "@/components/ui/Button";
import { LANGUAGES } from "@/components/solve/starter";

type Filter = "all" | "accepted" | "failed";

export function HistoryView() {
  const { d } = useI18n();
  const { submissions, ready } = useApp();
  const [filter, setFilter] = useState<Filter>("all");

  const list = submissions.filter((s) =>
    filter === "all" ? true : filter === "accepted" ? s.result.verdict === "accepted" : s.result.verdict !== "accepted",
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[clamp(2.2rem,5vw,3.6rem)]">{d.history.title}</h1>
          <p className="mt-2 text-muted">{d.history.desc}</p>
        </div>
        <div className="relative grid grid-cols-3 rounded-full bg-crema-2 p-1" role="tablist" aria-label={d.history.verdict}>
          {(["all", "accepted", "failed"] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={cn("relative h-9 rounded-full px-4 text-sm font-semibold", filter === f ? "text-crema" : "text-muted hover:text-espresso")}
            >
              {filter === f && <motion.span layoutId="hist-tab" className="absolute inset-0 rounded-full bg-espresso" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              <span className="relative">{d.history[f]}</span>
            </button>
          ))}
        </div>
      </div>

      {ready && list.length === 0 ? (
        <div className="mt-8 flex flex-col items-start gap-4 rounded-[22px] bg-white p-8">
          <p className="text-muted">{d.history.empty}</p>
          <ButtonLink href="/problems">{d.tracks.cf.cta}</ButtonLink>
        </div>
      ) : (
        <ul className="mt-8 overflow-hidden rounded-[22px] bg-white">
          <AnimatePresence initial={false} mode="popLayout">
            {list.map((s) => (
              <motion.li
                key={s.id}
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="border-b border-espresso/6 last:border-0"
              >
                <Link
                  href={s.source === "barista" ? `/barista/${s.problemId}` : problemHref(s.problemId)}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-crema/60 sm:flex-nowrap"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-semibold">
                      {s.source === "barista" && <Lock className="size-3.5 text-mocha" aria-label="Barista" />}
                      <span className="truncate">{s.problemTitle}</span>
                    </span>
                    <span className="text-xs text-muted">
                      <span className="font-bold" style={{ color: rankFor(s.rating).color }} dir="ltr">
                        {s.rating}
                      </span>{" "}
                      {LANGUAGES.find((l) => l.id === s.language)?.label}
                    </span>
                  </span>
                  <VerdictBadge verdict={s.result.verdict} failedTest={s.result.failedTest} />
                  <span className="w-24 text-end text-sm text-muted">
                    <TimeAgo iso={s.createdAt} />
                  </span>
                </Link>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
