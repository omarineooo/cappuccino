import { readEventStream } from "./sse";

/**
 * The one way a hint reaches the browser.
 *
 * The archive's `steps` column holds the hint, the idea and the approach for every
 * problem, and the database no longer lets a signed-in student select it: reading it
 * would be reading the solution before trying. POST /api/ai (action "hint") is the
 * door that stays open: the server reads the step, counts the level with open_hint()
 * first, and streams back only the one the student may see.
 */

type HintEvent = { type: "hint"; level: number; text: string } | { type: "error"; message: string };

/** Thrown with `status` set, so a caller can tell "no AI key" from "wrong problem". */
async function failure(response: Response): Promise<Error> {
  const data = (await response.json().catch(() => null)) as { message?: string } | null;
  const message = data?.message ?? `Hints are not reachable right now (HTTP ${response.status}).`;
  return Object.assign(new Error(message), { status: response.status });
}

export async function requestHint(problemId: string, level: 1 | 2 | 3): Promise<string> {
  const response = await fetch("/api/ai", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "hint", problemId, level }),
  });
  if (!response.ok) throw await failure(response);

  for await (const event of readEventStream<HintEvent>(response)) {
    if (event.type === "error") throw new Error(event.message);
    if (event.type === "hint") return event.text;
  }
  throw new Error("No hint came back. Try again.");
}
