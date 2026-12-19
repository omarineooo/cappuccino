import type { CodeforcesService } from "./contracts";
import type { CodeforcesInfo } from "./protocol";
import { mockCodeforces } from "./mock";

/**
 * Real CodeforcesService: the browser asks our own /api/codeforces, which calls
 * codeforces.com/api/user.info from the server (no CORS, one cache, one UA).
 * Never throws: a failed lookup returns null so the sign-up form keeps working.
 */
export const codeforcesService: CodeforcesService = {
  async getRating(handle) {
    const clean = handle.trim();
    if (!clean) return null;

    try {
      const response = await fetch(`/api/codeforces?handle=${encodeURIComponent(clean)}`);
      if (response.status === 503) return mockCodeforces.getRating(clean);
      if (!response.ok) return null;
      const info = (await response.json()) as CodeforcesInfo;
      return typeof info.rating === "number" ? info.rating : null;
    } catch {
      return null;
    }
  },
};
