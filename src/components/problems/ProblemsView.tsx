"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { CheckCircle2, CircleDot, Loader2, Search, X } from "lucide-react";
import type { Problem, TopicId } from "@/lib/types";
import { PROBLEMS } from "@/lib/data/problems";
import { TOPICS } from "@/lib/data/topics";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { services } from "@/lib/services";
import { createQueryCache, queryKey } from "@/lib/query-cache";
import { cn, problemHref, rankFor } from "@/lib/utils";

type Status = "all" | "solved" | "tried" | "todo";
/** How many rows are rendered at once; the rest wait behind "show more". */
const PAGE = 60;

/**
 * The first page of a query, kept for five minutes: leaving the archive and coming
 * back is the most common navigation here, and it should not re-run list() and
 * count() on the database.
 */
const listCache = createQueryCache<{ rows: Problem[]; total: number | null }>(5 * 60_000);

const BANDS = [
  { id: "all", min: 0, max: 9999, label: "" },
  { id: "800", min: 800, max: 1000, label: "800–1000" },
  { id: "1100", min: 1100, max: 1300, label: "1100–1300" },
  { id: "1400", min: 1400, max: 1600, label: "1400–1600" },
  { id: "1700", min: 1700, max: 9999, label: "1700+" },
] as const;

export function ProblemsView() {
  const { d } = useI18n();
  const { solvedIds, triedIds, user } = useApp();
  const [q, setQ] = useState("");
  const [topics, setTopics] = useState<TopicId[]>([]);
  const [band, setBand] = useState<(typeof BANDS)[number]["id"] | "mine">("all");
  const [status, setStatus] = useState<Status>("all");

  const level = user?.level ?? null;

  // The archive comes from the service (Supabase when it is connected, the
  // bundled 19 otherwise). PROBLEMS only seeds the first paint and the demo.
  const [items, setItems] = useState<Problem[]>(PROBLEMS);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const range = useMemo(() => {
    if (band === "mine") return level != null ? { minRating: level - 100, maxRating: level + 300 } : {};
    const b = BANDS.find((x) => x.id === band);
    return b ? { minRating: b.min, maxRating: b.max } : {};
  }, [band, level]);

  useEffect(() => {
    let alive = true;
    // Typing waits a moment; a filter change goes straight out.
    const timer = setTimeout(async () => {
      const query = {
        ...range,
        topics: topics.length ? topics : undefined,
        search: q.trim() || undefined,
        status,
        limit: PAGE,
        offset: 0,
      };
      const key = queryKey(query);
      const hit = listCache.get(key);
      if (hit) {
        if (!alive) return;
        setItems(hit.rows);
        setTotal(hit.total);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [rows, count] = await Promise.all([
          services.problems.list(query),
          services.problems.count ? services.problems.count(query).catch(() => null) : Promise.resolve(null),
        ]);
        if (!alive) return;
        listCache.set(key, { rows, total: count });
        setItems(rows);
        setTotal(count);
      } catch {
        if (alive) setItems(PROBLEMS);
      } finally {
        if (alive) setLoading(false);
      }
    }, q ? 250 : 0);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [range, topics, q, status]);

  /** Status depends on this browser's history, so it is applied here. */
  const list = useMemo(() => {
    return items
      .filter((p) => {
        const solved = solvedIds.has(p.id);
        const tried = triedIds.has(p.id);
        if (status === "solved" && !solved) return false;
        if (status === "tried" && (!tried || solved)) return false;
        if (status === "todo" && tried) return false;
        return true;
      })
      .sort((a, b2) => a.rating - b2.rating);
  }, [items, status, solvedIds, triedIds]);

  /** One more page from the service, appended and de-duplicated by id. */
  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const query = {
        ...range,
        topics: topics.length ? topics : undefined,
        search: q.trim() || undefined,
        status,
        limit: PAGE,
        offset: items.length,
      };
      const rows = await services.problems.list(query);
      setItems((current) => {
        const seen = new Set(current.map((p) => p.id));
        return [...current, ...rows.filter((p) => !seen.has(p.id))];
      });
    } catch {
      /* keep what is on screen; the button stays for another try */
    } finally {
      setLoadingMore(false);
    }
  };

  const hasMore = total != null && items.length < total;

  const toggleTopic = (t: TopicId) => setTopics((ts) => (ts.includes(t) ? ts.filter((x) => x !== t) : [...ts, t]));
  const filtered = q || topics.length || band !== "all" || status !== "all";
  const clear = () => {
    setQ("");
    setTopics([]);
    setBand("all");
    setStatus("all");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[clamp(2.2rem,5vw,3.6rem)]">{d.problems.title}</h1>
          <p className="mt-2 text-muted">{d.problems.desc}</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <label htmlFor="problem-search" className="sr-only">
            {d.problems.search}
          </label>
          <input
            id="problem-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={d.problems.search}
            className="h-11 w-full rounded-full bg-white ps-10 pe-4 text-sm shadow-[inset_0_0_0_1px_rgb(53_37_31/0.14)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-mocha)]"
          />
        </div>
      </header>

      {/* Filters */}
      <div className="mt-8 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="me-1 text-sm font-semibold">{d.problems.rating}</span>
          {level != null && (
            <Chip active={band === "mine"} onClick={() => setBand(band === "mine" ? "all" : "mine")}>
              {d.problems.atLevel}
            </Chip>
          )}
          {BANDS.map((b) => (
            <Chip key={b.id} active={band === b.id} onClick={() => setBand(b.id)}>
              <span dir="ltr">{b.id === "all" ? d.problems.all : b.label}</span>
            </Chip>
          ))}
        </div>
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <span className="me-1 shrink-0 text-sm font-semibold">{d.problems.topics}</span>
          {TOPICS.map((t) => (
            <Chip key={t.id} active={topics.includes(t.id)} onClick={() => toggleTopic(t.id)} className="shrink-0">
              {d.topics[t.id]}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="me-1 text-sm font-semibold">{d.problems.status}</span>
          {(["all", "solved", "tried", "todo"] as Status[]).map((s) => (
            <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
              {d.problems[s]}
            </Chip>
          ))}
          <span className="ms-auto text-sm text-muted tabular-nums" aria-live="polite">
            {status === "all" ? (total ?? list.length) : list.length} {d.problems.count}
          </span>
        </div>
      </div>

      {/* List */}
      <ul className="mt-6 overflow-hidden rounded-[22px] bg-white shadow-[inset_0_0_0_1px_rgb(53_37_31/0.06)]">
        <AnimatePresence initial={false} mode="popLayout">
          {list.map((p, i) => {
            const solved = solvedIds.has(p.id);
            const tried = triedIds.has(p.id);
            const rank = rankFor(p.rating);
            return (
              <m.li
                key={p.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.025 } }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                className="border-b border-espresso/6 last:border-0"
              >
                <Link
                  href={problemHref(p.id)}
                  className="group flex items-center gap-4 px-4 py-4 transition-colors hover:bg-crema/60 sm:px-6"
                >
                  <span className="w-5 shrink-0" aria-hidden>
                    {solved ? <CheckCircle2 className="size-5 text-ok" /> : tried ? <CircleDot className="size-5 text-warn" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold transition-colors group-hover:text-mocha">{p.title}</span>
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {p.tags.map((t) => (
                        <span key={t} className="rounded-full bg-crema-2 px-2 py-0.5 text-xs text-muted">
                          {d.topics[t]}
                        </span>
                      ))}
                    </span>
                  </span>
                  <span className="sr-only">{solved ? d.problems.solved : tried ? d.problems.tried : d.problems.todo}</span>
                  <span className="flex shrink-0 flex-col items-end">
                    <span className="text-lg font-extrabold tabular-nums" style={{ color: rank.color }} dir="ltr">
                      {p.rating}
                    </span>
                    <span className="hidden text-xs text-muted sm:block">{d.ranks[rank.key]}</span>
                  </span>
                </Link>
              </m.li>
            );
          })}
        </AnimatePresence>
        {hasMore && (
          <li className="border-t border-espresso/6 px-4 py-3 text-center sm:px-6">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="inline-flex items-center gap-2 rounded-full bg-crema-2 px-4 py-2 text-sm font-semibold hover:bg-caramel/40 disabled:opacity-60"
            >
              {loadingMore && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {d.problems.showMore} ({(total ?? 0) - items.length})
            </button>
          </li>
        )}
        {!loading && list.length === 0 && (
          <li className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="text-muted">{d.problems.empty}</p>
            {filtered && (
              <button type="button" onClick={clear} className="inline-flex items-center gap-1.5 rounded-full bg-crema-2 px-4 py-2 text-sm font-semibold hover:bg-caramel/40">
                <X className="size-4" aria-hidden />
                {d.problems.clear}
              </button>
            )}
          </li>
        )}
      </ul>
    </div>
  );
}

function Chip({ active, onClick, children, className }: { active: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-9 rounded-full px-3.5 text-sm font-medium transition-[background-color,color,box-shadow] duration-200",
        active ? "bg-espresso text-crema" : "bg-white text-espresso shadow-[inset_0_0_0_1px_rgb(53_37_31/0.12)] hover:bg-crema-2",
        className,
      )}
    >
      {children}
    </button>
  );
}
