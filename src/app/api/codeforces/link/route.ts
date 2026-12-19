import { GET as lookupHandle } from "../handle/route";
import { requireUser, tooMany } from "@/lib/server/guard";
import { rateLimit, readJson } from "@/lib/server/limits";
import { jsonError } from "@/lib/server/sse";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * POST /api/codeforces/link  { handle }
 *
 * Links a Codeforces handle to the signed-in account. The rating is looked up
 * here, on the server, and written with the service role: the browser can no
 * longer state its own rating (it decides where the placement test starts).
 *
 * An empty handle unlinks.
 */

const HANDLE_RE = /^[A-Za-z0-9_.-]{1,32}$/;

export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;

  const wait = rateLimit(`cflink:${user.id}`, 6, 60_000);
  if (wait) return tooMany(wait);

  const read = await readJson(request, 1_000);
  if (!read.ok) return jsonError(read.status, read.status === 413 ? "too_large" : "bad_request", read.message);
  const handle = String((read.value as { handle?: unknown } | null)?.handle ?? "").trim();

  const admin = createAdminClient();
  if (!admin) return jsonError(503, "not_configured", "Accounts are not fully configured on the server.");

  if (!handle) {
    const { error } = await admin.from("profiles").update({ cf_handle: null, cf_rating: null }).eq("id", user.id);
    return error ? jsonError(503, "not_configured", "Could not save.") : Response.json({ ok: true, handle: null, rating: null });
  }
  if (!HANDLE_RE.test(handle)) return jsonError(400, "bad_request", "That is not a Codeforces handle.");

  const lookup = await lookupHandle(
    new Request(`http://local/api/codeforces/handle?handle=${encodeURIComponent(handle)}`, { headers: request.headers }),
  );
  const found = (await lookup.json().catch(() => null)) as { found?: boolean; handle?: string; rating?: number | null } | null;
  if (!found?.found) return jsonError(lookup.status === 429 ? 429 : 400, lookup.status === 429 ? "rate_limited" : "bad_request", "Handle not found on Codeforces.");

  const { error } = await admin
    .from("profiles")
    .update({ cf_handle: found.handle ?? handle, cf_rating: typeof found.rating === "number" ? found.rating : null })
    .eq("id", user.id);
  if (error) return jsonError(503, "not_configured", "Could not save.");
  return Response.json({ ok: true, handle: found.handle ?? handle, rating: found.rating ?? null });
}
