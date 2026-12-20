"use client";

import { getSupabase } from "@/lib/supabase/client";
import type { Problem, Submission } from "@/lib/types";
import type { ProfileData, ProfileService } from "../contracts";
import { mapProblemRow, type ProblemRow } from "./problem-row";
import { mapLoginRow, mapProfileRow, mapSubmissionRow, mapUserFallback, type LoginEventRow, type ProfileRow, type SubmissionRow } from "./map";

/**
 * Reads the signed-in user's own data. Row Level Security means these queries
 * can only ever return that user's rows, so no filtering is trusted to the client.
 * Every method is best effort: without a session or a backend it does nothing.
 */

async function currentUserId(): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  try {
    const { data } = await sb.auth.getSession();
    return data.session?.user.id ?? null;
  } catch {
    return null;
  }
}

export const supabaseProfile: ProfileService = {
  async load(): Promise<ProfileData | null> {
    const sb = getSupabase();
    if (!sb) return null;

    try {
      const { data: sessionData } = await sb.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) return null;

      const [profileRes, submissionsRes, loginsRes] = await Promise.all([
        sb.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        sb
          .from("submissions")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(100),
        sb
          .from("login_events")
          .select("id, occurred_at, method, device, ip")
          .eq("user_id", user.id)
          .order("occurred_at", { ascending: false })
          .limit(10),
      ]);

      const profileRow = (profileRes.data as ProfileRow | null) ?? null;

      return {
        profile: profileRow ? { ...mapProfileRow(profileRow), email: profileRow.email ?? user.email ?? "" } : mapUserFallback(user),
        submissions: ((submissionsRes.data ?? []) as SubmissionRow[]).map(mapSubmissionRow),
        logins: ((loginsRes.data ?? []) as LoginEventRow[]).map(mapLoginRow),
      };
    } catch {
      return null;
    }
  },

  async saveSubmission(sub: Submission): Promise<void> {
    const sb = getSupabase();
    if (!sb) return;
    const userId = await currentUserId();
    if (!userId) return;

    try {
      await sb.from("submissions").upsert(
        {
          id: sub.id,
          user_id: userId,
          problem_id: sub.problemId,
          problem_title: sub.problemTitle,
          source: sub.source,
          rating: sub.rating,
          language: sub.language,
          verdict: sub.result.verdict,
          passed_tests: sub.result.passedTests,
          total_tests: sub.result.totalTests,
          failed_test: sub.result.failedTest ?? null,
          time_ms: sub.result.timeMs,
          memory_kb: sub.result.memoryKb,
          code: sub.code,
          created_at: sub.createdAt,
        },
        { onConflict: "user_id,id", ignoreDuplicates: true },
      );
    } catch {
      /* the local history is still complete */
    }
  },

  async saveLevel(level: number): Promise<number | null> {
    const sb = getSupabase();
    if (!sb || !(await currentUserId())) return null;
    try {
      // Once per account: later moves come from the server on a first Accepted.
      const { data } = await sb.rpc("set_placement_level", { p_level: Math.round(level) });
      return typeof data === "number" ? data : null;
    } catch {
      return null; // best effort
    }
  },

  /** Renames the account. Also mirrors the name into the auth metadata. */
  async updateName(name: string): Promise<boolean> {
    const sb = getSupabase();
    if (!sb) return false;
    const userId = await currentUserId();
    if (!userId) return false;

    try {
      const { error } = await sb.from("profiles").update({ name }).eq("id", userId);
      if (error) return false;
      await sb.auth.updateUser({ data: { name } });
      return true;
    } catch {
      return false;
    }
  },

  /**
   * False when nothing was written, so the page can say the link is local only.
   * The server looks the rating up itself: a browser never states its own rating.
   */
  async saveCodeforces(handle: string): Promise<boolean> {
    if (!getSupabase()) return false;
    try {
      const response = await fetch("/api/codeforces/link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ handle }),
      });
      return response.ok;
    } catch {
      return false;
    }
  },

  async lockProblem(problemId: string, reason: string): Promise<void> {
    const sb = getSupabase();
    if (!sb) return;
    const userId = await currentUserId();
    if (!userId) return;
    try {
      await sb.from("problem_locks").insert({ user_id: userId, problem_id: problemId.slice(0, 64), reason: reason.slice(0, 40) });
    } catch {
      /* the local lock still holds on this browser */
    }
  },

  async loadLocks(): Promise<string[]> {
    const sb = getSupabase();
    if (!sb) return [];
    try {
      const { data } = await sb.from("problem_locks").select("problem_id");
      return (data ?? []).map((row: { problem_id: string }) => row.problem_id);
    } catch {
      return [];
    }
  },

  async loadBrewed(): Promise<Problem[]> {
    const sb = getSupabase();
    if (!sb) return [];
    try {
      // The policy on problems shows a Barista problem to its owner only.
      const { data } = await sb
        .from("problems")
        // No steps: the column is revoked for signed-in students (supabase/schema.sql).
        // A brew's hints come from POST /api/ai like every other problem's.
        .select("id, source, title, rating, tags, time_limit_sec, memory_limit_mb, statement, input_format, output_format, samples, note, origin, created_at")
        .eq("source", "barista")
        .order("created_at", { ascending: false })
        .limit(50);
      return ((data ?? []) as ProblemRow[]).map(mapProblemRow);
    } catch {
      return [];
    }
  },
};
