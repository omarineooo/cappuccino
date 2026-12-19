import type { CodeforcesLookup, CodeforcesService } from "./contracts";

/**
 * Real Codeforces lookups, through our own /api/codeforces route.
 * The route does the call server-side: no CORS surprises, one place for the
 * rate limit, and a timeout so a slow Codeforces never freezes the form.
 */
export const liveCodeforces: CodeforcesService = {
  async resolve(handle): Promise<CodeforcesLookup> {
    const clean = handle.trim();
    if (!clean) return { status: "not-found" };

    try {
      const res = await fetch(`/api/codeforces/handle?handle=${encodeURIComponent(clean)}`, {
        headers: { accept: "application/json" },
      });
      const data = (await res.json().catch(() => null)) as
        | { found?: boolean; reason?: string; handle?: string; rating?: number | null }
        | null;

      if (data?.found) {
        return { status: "found", user: { handle: data.handle ?? clean, rating: data.rating ?? null } };
      }
      // "invalid" means the handle has characters Codeforces never allows.
      if (data?.reason === "not-found" || data?.reason === "invalid") return { status: "not-found" };
      return { status: "error" };
    } catch {
      return { status: "error" };
    }
  },

  async lookup(handle) {
    const result = await this.resolve(handle);
    return result.status === "found" ? result.user : null;
  },

  async getRating(handle) {
    const user = await this.lookup(handle);
    return user?.rating ?? null;
  },
};
