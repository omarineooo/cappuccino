import type { PathView, SkillState, SkillView } from "@/lib/path";
import type { Skill } from "./catalogue.ts";

/**
 * How well each skill goes, worked out from judged runs. No model has a say here: the
 * same runs always give the same map.
 */

/** One problem of the path, as the judge left it. */
export interface Attempt {
  id: string;
  title: string;
  rating: number;
  skill: string;
  wrong: number;
  hints: number;
  /** Accepted and shown to be the student's own work. */
  solved: boolean;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const hundreds = (n: number) => clamp(Math.round(n / 100) * 100, 800, 2000);
const tried = (a: Attempt) => a.solved || a.wrong > 0 || a.hints > 0;
/** Two wrong runs and no solution, or a solution that needed a lot of help. */
const struggled = (a: Attempt) => (a.solved ? a.wrong >= 3 || a.hints >= 2 : a.wrong >= 2);
const clean = (a: Attempt) => a.solved && a.wrong <= 1 && a.hints === 0;

/** Where a student starts in a skill nobody has seen them use. */
export const startLevel = (level: number | null) => clamp(level ?? 1000, 800, 1600);

/** Elo over this skill's problems, oldest first. Few problems, so each one moves it far. */
function estimate(runs: Attempt[], start: number): number {
  return Math.round(
    runs.reduce((now, a) => {
      const expected = 1 / (1 + 10 ** ((a.rating - now) / 400));
      const help = 0.1 * Math.min(a.wrong, 3) + [0, 0.1, 0.2, 0.35][clamp(a.hints, 0, 3)];
      const delta = a.solved ? Math.max(0, 160 * (1 - help - expected)) : a.wrong ? -80 * expected : 0;
      return clamp(now + delta, 800, 3500);
    }, start),
  );
}

/** `attempts`: newest first. */
export function skillMap(skills: Skill[], attempts: Attempt[], level: number | null): SkillView[] {
  return skills.map(({ id, name, topic }) => {
    const runs = attempts.filter((a) => a.skill === id && tried(a));
    let state: SkillState = "new";
    if (runs.length) state = struggled(runs[0]) ? "weak" : runs.length >= 2 && clean(runs[0]) && clean(runs[1]) ? "strong" : "steady";
    return {
      id,
      name,
      topic,
      state,
      level: runs.length ? estimate([...runs].reverse(), startLevel(level)) : null,
      tried: runs.length,
      solved: runs.filter((a) => a.solved).length,
      wrong: runs.reduce((sum, a) => sum + a.wrong, 0),
      hints: runs.reduce((sum, a) => sum + a.hints, 0),
    };
  });
}

/**
 * Repair first, then something new, then one step harder. Never the same skill three
 * times in a row while there is another: failing at one thing all evening teaches little.
 */
export function nextStep(map: SkillView[], attempts: Attempt[], level: number | null): PathView["next"] {
  const tired = attempts.length >= 2 && attempts[0].skill === attempts[1].skill && map.length > 1 ? attempts[0].skill : null;
  const open = map.filter((s) => s.id !== tired);
  const lowest = (list: SkillView[]) => [...list].sort((a, b) => (a.level ?? 0) - (b.level ?? 0))[0];
  const weak = lowest(open.filter((s) => s.state === "weak"));
  if (weak) return { skill: weak.id, rating: hundreds(weak.level! - 100), reason: "weak" };
  const fresh = open.find((s) => s.state === "new");
  if (fresh) return { skill: fresh.id, rating: hundreds(startLevel(level)), reason: "new" };
  const ready = lowest(open);
  return { skill: ready.id, rating: hundreds(ready.level! + 100), reason: "stretch" };
}
