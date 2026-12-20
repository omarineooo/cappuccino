"use client";

import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import type { Problem, Submission, TopicId, UserProfile } from "@/lib/types";
import { PROBLEMS } from "@/lib/data/problems";
import { TOPICS } from "@/lib/data/topics";
import { dayKey } from "@/lib/utils";
import { createPersistentStore, useHydrated, useNowMinute } from "@/lib/persistent";
import { services } from "@/lib/services";
import { claimDrafts, clearDrafts } from "@/lib/storage/drafts";
import { LEVEL_MAX, levelGain, type LevelAward } from "@/lib/level";

/** Supabase user ids are uuids; demo ids are not, which tells a real session from a local one. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  /** Problems closed by the anti-cheat guard. They stay closed. */
  locks: { problemId: string; reason: string; at: string }[];
}

const EMPTY: PersistedState = { user: null, submissions: [], brewed: [], solvedDays: [], locks: [] };

const store = createPersistentStore<PersistedState>("cappuccino.state.v1", EMPTY, (raw) => ({ ...EMPTY, ...JSON.parse(raw) }));
const setState = store.set;
/** Grows with every sign-in and sign-out, so that an older answer can tell it is late. */
let accountTurn = 0;
/** Signed out in this tab, and nobody signed in since. The session can outlive the click by seconds. */
let leftHere = false;
export const signedOutHere = () => leftHere;

interface AppStoreValue extends PersistedState {
  ready: boolean;
  setUser: (u: UserProfile | null) => void;
  setLevel: (level: number) => void;
  /** Returns the level award when this is the first Accepted on the problem. */
  addSubmission: (s: Submission) => LevelAward | null;
  /** The level the server gave after the question on an Accepted. */
  applyAward: (award: LevelAward) => void;
  lockProblem: (problem: Problem, reason: string) => void;
  lockedIds: Set<string>;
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

  // When accounts are real, adopt the session that survived the reload and drop
  // a local user whose session is gone.
  useEffect(() => {
    if (!ready || !services.auth.isLive) return;
    let alive = true;
    const turn = accountTurn;
    services.auth
      .currentUser()
      .then((remote) => {
        // Signed in or out while this was on its way: that decision is the newer one.
        if (!alive || turn !== accountTurn) return;
        const current = store.read();
        if (remote) {
          claimDrafts(remote.id);
          if (current.user && UUID_RE.test(current.user.id) && current.user.id !== remote.id) {
            // Another account was used on this browser: none of its data carries over.
            setState({ ...EMPTY, user: remote });
          } else if (!current.user || current.user.id !== remote.id || current.user.level !== remote.level) {
            setState((s) => ({ ...s, user: { ...remote, level: remote.level ?? s.user?.level ?? null } }));
          }
        } else if (current.user && UUID_RE.test(current.user.id)) {
          setState(EMPTY);
        }
      })
      .catch(() => {
        /* offline: keep whatever is stored */
      });
    return () => {
      alive = false;
    };
  }, [ready]);

  // The account's history, Barista problems and closed problems follow it to every
  // browser. Runs after a reload and after signing in, and only adds what is missing.
  const account = state.user && UUID_RE.test(state.user.id) ? state.user.id : null;
  /**
   * The actions below belong to the account that was signed in when the page got them. A
   * judge run or a new problem can finish after that student signed out, and on a shared
   * computer it would land, code included, in the next student's history.
   */
  const stillHere = useCallback(() => {
    const id = store.read().user?.id;
    return (id && UUID_RE.test(id) ? id : null) === account;
  }, [account]);
  useEffect(() => {
    if (!ready || !account || !services.auth.isLive) return;
    void Promise.all([services.profile.load(), services.profile.loadBrewed(), services.profile.loadLocks()]).then(([data, brewed, locks]) => {
      setState((s) => {
        if (s.user?.id !== account || (data && data.profile.id !== account)) return s;
        const runs = new Set(s.submissions.map((x) => x.id));
        const problems = new Set(s.brewed.map((x) => x.id));
        const closed = new Set(s.locks.map((x) => x.problemId));
        const submissions = [...s.submissions, ...(data?.submissions ?? []).filter((x) => !runs.has(x.id))]
          .sort((x, y) => Date.parse(y.createdAt) - Date.parse(x.createdAt))
          .slice(0, 300);
        const days = submissions.filter((x) => x.result.verdict === "accepted").map((x) => dayKey(new Date(x.createdAt)));
        return {
          ...s,
          submissions,
          solvedDays: [...new Set([...s.solvedDays, ...days])],
          brewed: [...s.brewed, ...brewed.filter((x) => !problems.has(x.id))],
          locks: [...s.locks, ...locks.filter((id) => !closed.has(id)).map((problemId) => ({ problemId, reason: "server", at: "" }))],
        };
      });
    });
  }, [ready, account]);

  const setUser = useCallback((user: UserProfile | null) => {
    accountTurn += 1;
    if (user) leftHere = false;
    const before = store.read().user;
    if (user && UUID_RE.test(user.id)) claimDrafts(user.id);
    if (user && before && UUID_RE.test(before.id) && before.id !== user.id) {
      // Signed in over another account: its history, closed problems and drafts stay behind.
      setState({ ...EMPTY, user });
    } else setState((s) => ({ ...s, user }));
  }, []);
  const setLevel = useCallback((level: number) => {
    setState((s) => (s.user ? { ...s, user: { ...s.user, level, placedAt: new Date().toISOString() } } : s));
    // The level follows the account, not this browser.
    void services.profile.saveLevel(level).then((saved) => {
      if (saved != null && saved !== level && stillHere()) setState((s) => (s.user ? { ...s, user: { ...s.user, level: saved } } : s));
    });
  }, [stillHere]);
  const addSubmission = useCallback((sub: Submission): LevelAward | null => {
    if (!stillHere()) return null;
    const before = store.read();
    const accepted = sub.result.verdict === "accepted";
    // A problem counts once: a second Accepted moves nothing.
    const firstSolve =
      accepted && !before.submissions.some((s) => s.problemId === sub.problemId && s.result.verdict === "accepted");
    let award: LevelAward | null = null;
    // Points can come with a later Accepted, when the first one was not proven.
    if ((firstSolve || sub.result.award) && before.user?.level != null) {
      // The server's award wins when it judged and stored the run.
      award =
        sub.result.award ??
        (() => {
          const level = before.user!.level!;
          const gained = levelGain(level, sub.rating, sub.source === "barista");
          return { before: level, after: Math.min(LEVEL_MAX, level + gained), gained };
        })();
      if (award.gained <= 0) award = null;
    }

    setState((s) => {
      const solvedDays = accepted && !s.solvedDays.includes(dayKey()) ? [...s.solvedDays, dayKey()] : s.solvedDays;
      const user = award && s.user ? { ...s.user, level: award.after } : s.user;
      return { ...s, user, submissions: [sub, ...s.submissions].slice(0, 300), solvedDays };
    });
    // Local history stays the source for this browser; the copy in Supabase is
    // what the profile page reads on any device.
    // A run the server already stored (submissionId) is not written twice.
    if (!sub.result.submissionId) void services.profile.saveSubmission(sub);
    return award;
  }, [stillHere]);
  const lockProblem = useCallback((problem: Problem, reason: string) => {
    // Signing out leaves the page, and the guard reports that a moment later.
    if (!stillHere()) return;
    const current = store.read();
    if (current.locks.some((l) => l.problemId === problem.id)) return;
    const at = new Date().toISOString();
    // Counted as a failed attempt, so the history shows what happened.
    const failed: Submission = {
      id: `lock_${problem.id}_${Date.now()}`,
      problemId: problem.id,
      problemTitle: problem.title,
      source: problem.source,
      rating: problem.rating,
      language: "cpp",
      code: "",
      result: { verdict: "wrong_answer", passedTests: 0, totalTests: 0, timeMs: 0, memoryKb: 0 },
      createdAt: at,
    };
    setState((s) => ({
      ...s,
      locks: [...s.locks, { problemId: problem.id, reason, at }],
      submissions: [failed, ...s.submissions].slice(0, 300),
    }));
    void services.profile.lockProblem(problem.id, reason);
  }, [stillHere]);
  const addBrewed = useCallback((p: Problem) => {
    if (stillHere()) setState((s) => ({ ...s, brewed: [p, ...s.brewed] }));
  }, [stillHere]);
  const signOut = useCallback(() => {
    accountTurn += 1;
    leftHere = true;
    clearDrafts();
    setState(EMPTY);
  }, []);

  const answering = state.user?.id;
  const applyAward = useCallback(
    (award: LevelAward) => {
      // The answer can arrive after another student signed in here.
      setState((s) => (s.user && s.user.id === answering ? { ...s, user: { ...s.user, level: award.after } } : s));
    },
    [answering],
  );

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
      applyAward,
      lockProblem,
      lockedIds: new Set(state.locks.map((l) => l.problemId)),
      addBrewed,
      signOut,
      solvedIds,
      triedIds,
      streak: computeStreak(state.solvedDays, minute == null ? null : new Date(minute * 60_000)),
      todaySolved: today !== "" && state.solvedDays.includes(today),
      skills,
      findProblem: (id: string) => all.find((p) => p.id === id),
    };
  }, [state, ready, today, minute, setUser, setLevel, addSubmission, applyAward, lockProblem, addBrewed, signOut]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be used inside <AppStoreProvider>");
  return ctx;
}
