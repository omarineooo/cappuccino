"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { Check, Lock } from "lucide-react";
import type { TopicId } from "@/lib/types";
import { TOPICS } from "@/lib/data/topics";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { services } from "@/lib/services";
import { createQueryCache } from "@/lib/query-cache";
import { cn, rankFor } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { BrewingCup } from "@/components/widgets/BrewingCup";
import { TimeAgo } from "@/components/ui/TimeAgo";

/**
 * The server's suggestion for this student, kept for five minutes: coming back to
 * the Barista page should not ask the plan endpoint again.
 */
const planCache = createQueryCache<{ topic: TopicId; rating: number } | null>(5 * 60_000, 8);

export function BaristaView() {
  const { d, dir } = useI18n();
  const params = useSearchParams();
  const { brewed, addBrewed, user, solvedIds } = useApp();
  const asked = TOPICS.find((t) => t.id === params.get("topic"))?.id;
  const [chosen, setTopic] = useState<TopicId | null>(asked ?? null);
  // The server's suggestion, used until the student picks something.
  const [next, setNext] = useState<{ topic: TopicId; rating: number } | null>(null);
  const topic = chosen ?? next?.topic ?? "greedy";
  // null until the user moves the slider: follows their level, which only exists after hydration
  const [picked, setPicked] = useState<number | null>(null);
  const rating = picked ?? (chosen === null && next ? next.rating : null) ?? Math.min(2000, Math.max(800, Math.round((user?.level ?? 1000) / 100) * 100));
  const [failed, setFailed] = useState(false);
  const [stage, setStage] = useState<number | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const stagesRef = useRef<HTMLDivElement>(null);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let live = true;
    const key = `plan:${userId}`;
    const hit = planCache.get(key);
    const suggestion =
      hit !== undefined
        ? Promise.resolve(hit)
        : services.ai.plan().then((plan) => {
            const fresh = plan?.next ?? null;
            planCache.set(key, fresh);
            return fresh;
          });
    suggestion.then(
      (value) => live && setNext(value),
      () => {}, // only a suggestion: the page works without it
    );
    return () => {
      live = false;
    };
  }, [userId]);

  const brew = async () => {
    setFailed(false);
    setStage(0);
    try {
      const p = await services.ai.generateProblem({ topic, rating }, setStage);
      addBrewed(p);
      setFresh(p.id);
    } catch {
      setFailed(true);
    } finally {
      setStage(null);
    }
  };

  const brewing = stage !== null;
  const rank = rankFor(rating);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12">
      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Brew panel */}
        <section className="grain relative overflow-hidden rounded-[28px] bg-night p-6 text-crema md:p-10" aria-labelledby="barista-title">
          <h1 id="barista-title" className="display text-[clamp(2.4rem,5vw,3.8rem)]">
            {d.barista.title}
          </h1>
          <p className="mt-2 text-crema/70">{d.barista.desc}</p>

          <fieldset className="mt-8" disabled={brewing}>
            <legend className="mb-3 text-sm font-semibold text-caramel">{d.barista.topic}</legend>
            <div className="flex flex-wrap gap-2">
              {TOPICS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={topic === t.id}
                  onClick={() => setTopic(t.id)}
                  className={cn(
                    "h-9 rounded-full px-3.5 text-sm font-medium transition-colors disabled:opacity-60",
                    topic === t.id ? "bg-crema text-espresso" : "bg-crema/8 text-crema/80 hover:bg-crema/15",
                  )}
                >
                  {d.topics[t.id]}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-8" disabled={brewing}>
            <legend className="mb-3 flex w-full items-center justify-between text-sm font-semibold text-caramel">
              <span>{d.barista.level}</span>
            </legend>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min={800}
                max={2000}
                step={100}
                value={rating}
                onChange={(e) => setPicked(Number(e.target.value))}
                aria-label={d.barista.level}
                aria-valuetext={`${rating}`}
                className="h-2 flex-1 cursor-pointer appearance-none rounded-full accent-caramel"
                style={{ background: `linear-gradient(to ${dir === "rtl" ? "left" : "right"}, #d5aa83 ${((rating - 800) / 1200) * 100}%, rgb(245 239 230 / 0.15) 0)` }}
              />
              <span className="w-16 text-end text-2xl font-extrabold tabular-nums text-caramel" dir="ltr">
                {rating}
              </span>
            </div>
            <p className="mt-2 text-sm text-crema/60">{d.ranks[rank.key]}</p>
          </fieldset>

          <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <Button variant="cream" size="lg" onClick={brew} disabled={brewing}>
              {brewing ? d.barista.brewing : d.barista.brew}
            </Button>
          </div>
          {failed && (
            <p role="alert" className="mt-4 text-sm font-medium text-bad-dark">
              {d.barista.failed}
            </p>
          )}

          <AnimatePresence>
            {brewing && (
              <m.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
                aria-live="polite"
                onAnimationComplete={(def) => {
                  if (def && typeof def === "object" && "height" in def && def.height === "auto")
                    stagesRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }}
                ref={stagesRef}
              >
                <div className="mt-6 grid items-center gap-4 sm:grid-cols-[140px_1fr]">
                  <BrewingCup intense className="mx-auto h-32 w-auto" />
                  <ol className="space-y-2">
                    {d.barista.stages.map((s, i) => (
                      <li key={s} className={cn("flex items-center gap-2.5 text-sm transition-colors", i <= (stage ?? 0) ? "text-crema" : "text-crema/35")}>
                        <span className={cn("flex size-5 items-center justify-center rounded-full", i < (stage ?? 0) ? "bg-ok-dark text-night" : i === stage ? "bg-caramel" : "bg-crema/10")}>
                          {i < (stage ?? 0) && <Check className="size-3" aria-hidden />}
                          {i === stage && <span className="size-1.5 animate-ping rounded-full bg-night" />}
                        </span>
                        {s}
                      </li>
                    ))}
                  </ol>
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </section>

        {/* My problems */}
        <section className="rounded-[28px] bg-white p-6 md:p-8" aria-labelledby="mine-title">
          <h2 id="mine-title" className="flex items-center gap-2 text-xl font-bold">
            {d.barista.mine}
            <span className="inline-flex items-center gap-1 rounded-full bg-crema-2 px-2 py-0.5 text-xs font-semibold text-muted">
              <Lock className="size-3" aria-hidden />
              {d.barista.private}
            </span>
          </h2>
          {brewed.length === 0 ? (
            <p className="mt-5 rounded-2xl bg-crema/60 p-5 text-sm text-muted">{d.barista.empty}</p>
          ) : (
            <ul className="mt-5 space-y-2">
              <AnimatePresence initial={false}>
                {brewed.map((p) => (
                  <m.li
                    key={p.id}
                    layout
                    initial={{ opacity: 0, y: -20, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 26 }}
                  >
                    <Link
                      href={`/barista/${p.id}`}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 transition-colors hover:bg-crema-2",
                        fresh === p.id ? "bg-caramel/30" : "bg-crema/60",
                      )}
                    >
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 font-semibold">
                          {solvedIds.has(p.id) && <Check className="size-4 text-ok" aria-label={d.problems.solved} />}
                          <span className="truncate">{p.title}</span>
                        </span>
                        <span className="flex gap-3 text-xs text-muted">
                          <span>{d.topics[p.tags[0]]}</span>
                          {p.createdAt && <TimeAgo iso={p.createdAt} />}
                        </span>
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="font-extrabold tabular-nums" style={{ color: rankFor(p.rating).color }} dir="ltr">
                          {p.rating}
                        </span>
                        <span className="rounded-full bg-espresso px-3 py-1 text-xs font-semibold text-crema">{d.barista.open}</span>
                      </span>
                    </Link>
                  </m.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
