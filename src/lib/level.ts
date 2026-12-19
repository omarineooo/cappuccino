/**
 * How a level moves. Mirrors public.level_gain() in supabase/schema.sql, so the
 * offline demo and the real database agree.
 *
 * Only the first Accepted on a problem counts. A problem harder than your level
 * moves you more; one far below it barely moves you. Barista problems count half.
 */
export const LEVEL_MIN = 800;
export const LEVEL_MAX = 3500;

export function levelGain(level: number, rating: number, barista = false): number {
  const base = rating < level - 300 ? 2 : Math.max(5, Math.min(60, Math.round(15 + (rating - level) * 0.15)));
  return Math.floor(base / (barista ? 2 : 1));
}

export interface LevelAward {
  before: number;
  after: number;
  gained: number;
}
