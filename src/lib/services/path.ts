import type { PathLink, PathState } from "@/lib/path";

/** Browser side of /api/path. Every call throws an Error with a message fit to show. */

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch("/api/path", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = (await response.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!response.ok || !data) throw Object.assign(new Error(data?.message ?? "Something went wrong. Try again."), { status: response.status });
  return data;
}

export const pathService = {
  load: () => call<PathState>({ action: "load" }),
  /** A focus from the catalogue. */
  choose: (field: string, focus: string) => call<PathState>({ action: "choose", field, focus }),
  /** The student's own words. Takes up to a minute and uses the one-time research budget. */
  chooseOwn: (field: string, text: string) => call<PathState>({ action: "custom", field, text }),
  /** Learning material for one skill. */
  links: (skill: string) => call<{ links: PathLink[] }>({ action: "links", skill }).then((r) => r.links),
  /** What the failed runs say, in words. Costs tokens: only when the student asks. */
  coach: (skill: string, locale: "en" | "ar") => call<{ note: string }>({ action: "coach", skill, locale }).then((r) => r.note),
};
