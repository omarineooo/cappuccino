import type { AuthService, CodeforcesService, ProblemService } from "../contracts";
import { PROBLEMS } from "@/lib/data/problems";
import { sleep, uid } from "@/lib/utils";

export { mockJudge } from "./judge";
export { mockAi } from "./ai";

/** DEMO AUTH — accepts any valid-looking input. Replace with Supabase Auth. */
export const mockAuth: AuthService = {
  async signIn(email) {
    await sleep(700);
    return { id: uid("user"), name: email.split("@")[0], email, level: null, joinedAt: new Date().toISOString() };
  },
  async signUp({ name, email, cfHandle }) {
    await sleep(900);
    return { id: uid("user"), name, email, cfHandle, level: null, joinedAt: new Date().toISOString() };
  },
  async signOut() {
    await sleep(150);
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

/** DEMO CODEFORCES — returns a stable fake rating per handle. */
export const mockCodeforces: CodeforcesService = {
  async getRating(handle) {
    await sleep(600);
    if (!handle.trim()) return null;
    const n = [...handle].reduce((a, c) => a + c.charCodeAt(0), 0);
    return 800 + (n % 9) * 100;
  },
};
