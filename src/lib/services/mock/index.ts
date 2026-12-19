import type { AuthService, CodeforcesService, ProblemService, ProfileService } from "../contracts";
import { PROBLEMS } from "@/lib/data/problems";
import { sleep, uid } from "@/lib/utils";
import { AuthError } from "../errors";
import { USERNAME_RE } from "@/lib/username";

export { mockJudge } from "./judge";
export { mockAi } from "./ai";

/**
 * DEMO AUTH — accepts any valid-looking input, no email is sent.
 * Replace with Supabase Auth (already implemented in ../supabase/auth.ts and
 * picked automatically once the env vars are set).
 */
export const mockAuth: AuthService = {
  isLive: false,
  requiresEmailCode: false,

  async signIn(email) {
    await sleep(700);
    return { id: uid("user"), name: email.split("@")[0], email, level: null, joinedAt: new Date().toISOString() };
  },

  async signUp({ name, username, email, cfHandle }) {
    await sleep(900);
    return {
      status: "signed_in",
      user: {
        id: uid("user"),
        name,
        username: username || undefined,
        email,
        cfHandle,
        level: null,
        joinedAt: new Date().toISOString(),
      },
    };
  },

  async verifySignUpCode() {
    throw new AuthError("not_configured", "Demo mode has no email code");
  },

  async resendSignUpCode() {
    await sleep(300);
  },

  async isUsernameAvailable(username) {
    return USERNAME_RE.test(username.trim().toLowerCase());
  },

  async currentUser() {
    return null;
  },

  async changePassword() {
    throw new AuthError("not_configured", "Demo mode has no password to change");
  },

  async signOut() {
    await sleep(150);
  },
};

/** DEMO PROFILE — nothing is stored anywhere, the page falls back to local data. */
export const mockProfile: ProfileService = {
  async load() {
    return null;
  },
  async saveSubmission() {},
  async saveLevel() {},
  async updateName() {
    return false;
  },
  async saveCodeforces() {
    return false;
  },
};

/** DEMO PROBLEMS — filters the placeholder list. Replace with a Supabase query. */
export const mockProblems: ProblemService = {
  async list(q = {}) {
    return PROBLEMS.filter(
      (p) =>
        (q.minRating == null || p.rating >= q.minRating) &&
        (q.maxRating == null || p.rating <= q.maxRating) &&
        (!q.topics?.length || q.topics.some((t) => p.tags.includes(t))) &&
        (!q.search || p.title.toLowerCase().includes(q.search.toLowerCase())),
    ).sort((a, b) => a.rating - b.rating);
  },
  async get(id) {
    return PROBLEMS.find((p) => p.id === id);
  },
};

/**
 * DEMO CODEFORCES — a stable fake rating per handle.
 * Not used any more: the switchboard now calls the real public API through
 * /api/codeforces, which works with or without Supabase. Kept for offline demos.
 */
export const mockCodeforces: CodeforcesService = {
  async getRating(handle) {
    await sleep(600);
    if (!handle.trim()) return null;
    const n = [...handle].reduce((a, c) => a + c.charCodeAt(0), 0);
    return 800 + (n % 9) * 100;
  },
  async lookup(handle) {
    const rating = await this.getRating(handle);
    return rating == null ? null : { handle: handle.trim(), rating };
  },
  async resolve(handle) {
    const user = await this.lookup(handle);
    return user ? { status: "found", user } : { status: "not-found" };
  },
};
