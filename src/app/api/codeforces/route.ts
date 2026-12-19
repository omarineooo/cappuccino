import { createHash } from "node:crypto";
import { jsonError } from "@/lib/server/sse";
import type { CodeforcesInfo } from "@/lib/services/protocol";

/**
 * GET /api/codeforces?handle=tourist
 *
 * Proxies Codeforces user.info from the server: the browser never calls
 * codeforces.com directly (no CORS, one cache, one User-Agent) and the optional
 * CODEFORCES_API_KEY / CODEFORCES_API_SECRET stay here.
 */


const HANDLE_RE = /^[A-Za-z0-9_.-]{1,24}$/;
const ENDPOINT = "https://codeforces.com/api/user.info";

interface CodeforcesUser {
  handle?: string;
  rating?: number;
  maxRating?: number;
  rank?: string;
}

/** Codeforces signs requests with sha256(rand + "/method?query" + "#secret"). */
function signedUrl(handle: string): string {
  const key = process.env.CODEFORCES_API_KEY?.trim();
  const secret = process.env.CODEFORCES_API_SECRET?.trim();

  if (!key || !secret) return `${ENDPOINT}?handles=${encodeURIComponent(handle)}`;

  const params = new URLSearchParams({
    apiKey: key,
    handles: handle,
    time: String(Math.floor(Date.now() / 1000)),
  });
  const query = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
    .join("&");

  const rand = Math.random().toString(36).slice(2, 8).padEnd(6, "0");
  const digest = createHash("sha256").update(`${rand}/user.info?${query}#${secret}`).digest("hex");
  return `${ENDPOINT}?${query}&apiSig=${rand}${digest}`;
}

export async function GET(request: Request) {
  const handle = new URL(request.url).searchParams.get("handle")?.trim() ?? "";
  if (!HANDLE_RE.test(handle)) return jsonError(400, "bad_request", "That is not a Codeforces handle.");

  let response: Response;
  try {
    response = await fetch(signedUrl(handle), {
      headers: { "User-Agent": "Cappuccino/0.1 (ICPC practice; contact: site owner)" },
      // Handles change rating at most once a week; ten minutes is plenty.
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return jsonError(502, "upstream", "Codeforces did not answer. Try again in a moment.");
  }

  if (response.status === 400) return jsonError(404, "not_found", "Codeforces does not know that handle.");
  if (!response.ok) return jsonError(502, "upstream", `Codeforces answered HTTP ${response.status}.`);

  const payload = (await response.json().catch(() => null)) as {
    status?: string;
    comment?: string;
    result?: CodeforcesUser[];
  } | null;

  if (!payload) return jsonError(502, "upstream", "Codeforces sent an unreadable answer.");
  if (payload.status !== "OK" || !payload.result?.length) {
    return jsonError(404, "not_found", payload.comment || "Codeforces does not know that handle.");
  }

  const user = payload.result[0];
  const info: CodeforcesInfo = {
    handle: user.handle ?? handle,
    rating: typeof user.rating === "number" ? user.rating : null,
    maxRating: typeof user.maxRating === "number" ? user.maxRating : null,
    rank: user.rank ?? null,
  };

  return Response.json(info, { headers: { "cache-control": "public, max-age=300, s-maxage=600" } });
}
