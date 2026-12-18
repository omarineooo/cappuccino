import { ARCHIVE_MAX } from "@/lib/data/problems";

/**
 * Adaptive placement test.
 * Each round serves two problems around ratings (r, r+100); the level uses the
 * ratings actually served, since the archive does not have every rating.
 *  - Both solved  → move up 200 and play another round.
 *  - One solved   → level settles at the rating of the problem that was solved.
 *  - None solved  → level settles one step below the easier problem (never under 800).
 * The test stops after MAX_ROUNDS, at the top of the archive, or as soon as a
 * round is not fully solved.
 */

export const START_RATING = 800;
export const MAX_ROUNDS = 4;
export const RATING_FLOOR = 800;
/** Highest round rating: its harder problem is the top of the archive. */
export const RATING_CEILING = Math.max(RATING_FLOOR, ARCHIVE_MAX - 100);

export interface RoundResult {
  rating: number;
  /** Ratings of the two problems served this round. */
  ratings: [number, number];
  solved: [boolean, boolean];
}

export interface PlacementState {
  rounds: RoundResult[];
  currentRating: number;
  finished: boolean;
  level: number | null;
}

export function startPlacement(cfRating?: number | null): PlacementState {
  // A Codeforces rating, when linked, is a better starting point than zero.
  const start = cfRating
    ? Math.min(RATING_CEILING, Math.max(RATING_FLOOR, Math.round((cfRating - 200) / 100) * 100))
    : START_RATING;
  return { rounds: [], currentRating: start, finished: false, level: null };
}

/** True when solving both problems of this round leads to another round. */
export function canAdvance(state: PlacementState) {
  return state.rounds.length + 1 < MAX_ROUNDS && state.currentRating + 200 <= RATING_CEILING;
}

export function nextPlacement(
  state: PlacementState,
  solved: [boolean, boolean],
  ratings: [number, number],
): PlacementState {
  const r = state.currentRating;
  const rounds = [...state.rounds, { rating: r, ratings, solved }];
  const both = solved[0] && solved[1];

  if (both && canAdvance(state)) {
    return { rounds, currentRating: r + 200, finished: false, level: null };
  }

  let level: number;
  if (both) level = Math.max(...ratings) + 100;
  else if (solved[0] || solved[1]) level = solved[1] ? ratings[1] : ratings[0];
  else level = Math.max(RATING_FLOOR, Math.min(...ratings) - 100);

  return { rounds, currentRating: r, finished: true, level };
}
