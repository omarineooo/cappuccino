"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import type { Problem, Submission, TopicId, UserProfile } from "@/lib/types";
import { PROBLEMS } from "@/lib/data/problems";
import { TOPICS } from "@/lib/data/topics";
import { dayKey } from "@/lib/utils";
import { createPersistentStore, useHydrated, useNowMinute } from "@/lib/persistent";

/**
 * Client-side app state, persisted in localStorage.
 * When Supabase is connected, these actions become calls to the database
 * and this provider only caches the results.
 */

interface PersistedState {
  user: UserProfile | null;
  submissions: Submission[];
  brewed: Problem[];
  solvedDays: string[];
}

const EMPTY: PersistedState = { user: null, submissions: [], brewed: [], solvedDays: [] };

const store = createPersistentStore<PersistedState>("cappuccino.state.v1", EMPTY, (raw) => ({ ...EMPTY, ...JSON.parse(raw) }));
const setState = store.set;

interface AppStoreValue extends PersistedState {
  ready: boolean;
  setUser: (u: UserProfile | null) => void;
  setLevel: (level: number) => void;
  addSubmission: (s: Submission) => void;
  addBrewed: (p: Problem) => void;
  signOut: () => void;
  // derived
  solvedIds: Set<string>;
  triedIds: Set<string>;
  streak: number;
  todaySolved: boolean;
  skills: { topic: TopicId; value: number }[];
  findProblem: (id: string) => Problem | undefined;
}

const Ctx = createContext<AppStoreValue | null>(null);

/** `now` is null on the server and during hydration: no clock read while prerendering. */
function computeStreak(days: string[], now: Date | null) {
  if (!now) return 0;
  const set = new Set(days);
  let streak = 0;
  const d = new Date(now);
  // Today may still be empty without breaking yesterday's streak.
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (set.has(dayKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const state = store.useValue();
  const ready = useHydrated();
  const minute = useNowMinute();
  const today = minute == null ? "" : dayKey(new Date(minute * 60_000));

  const setUser = useCallback((user: UserProfile | null) => setState((s) => ({ ...s, user })), []);
  const setLevel = useCallback(
    (level: number) =>
      setState((s) => (s.user ? { ...s, user: { ...s.user, level, placedAt: new Date().toISOString() } } : s)),
    [],
  );
  const addSubmission = useCallback(
    (sub: Submission) =>
      setState((s) => {
        const solvedDays =
          sub.result.verdict === "accepted" && !s.solvedDays.includes(dayKey())
            ? [...s.solvedDays, dayKey()]
            : s.solvedDays;
        return { ...s, submissions: [sub, ...s.submissions].slice(0, 300), solvedDays };
      }),
    [],
  );
  const addBrewed = useCallback((p: Problem) => setState((s) => ({ ...s, brewed: [p, ...s.brewed] })), []);
  const signOut = useCallback(() => setState(EMPTY), []);

  const value = useMemo<AppStoreValue>(() => {
    const solvedIds = new Set(state.submissions.filter((s) => s.result.verdict === "accepted").map((s) => s.problemId));
    const triedIds = new Set(state.submissions.map((s) => s.problemId));
    const all = [...PROBLEMS, ...state.brewed];

    // Skill = solved share of attempted problems per topic, plus a small bonus for volume.
    const skills = TOPICS.map(({ id }) => {
      const tried = all.filter((p) => p.tags.includes(id) && triedIds.has(p.id));
      const solved = tried.filter((p) => solvedIds.has(p.id)).length;
      const value = tried.length ? Math.min(1, solved / tried.length * 0.75 + Math.min(solved, 5) * 0.05) : 0;
      return { topic: id, value };
    });

    return {
      ...state,
      ready,
      setUser,
      setLevel,
      addSubmission,
      addBrewed,
      signOut,
      solvedIds,
      triedIds,
      streak: computeStreak(state.solvedDays, minute == null ? null : new Date(minute * 60_000)),
      todaySolved: today !== "" && state.solvedDays.includes(today),
      skills,
      findProblem: (id: string) => all.find((p) => p.id === id),
    };
  }, [state, ready, today, minute, setUser, setLevel, addSubmission, addBrewed, signOut]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used inside <AppStoreProvider>");
  return ctx;
}
