import type { PathLink } from "@/lib/path";
import { covers, web, words } from "../ai/knowledge.ts";
import { asObject } from "../ai/parse.ts";
import { envLimit, rateLimit } from "../limits.ts";

/**
 * Finds learning material for a skill: an article on Wikipedia and projects on GitHub.
 * The server searches, with words from the catalogue or checked ones, never a student's
 * sentence. Hosts are fixed, no page is opened, and a link is never a model's idea.
 */

const WAIT_MS = 5_000;
const DAY = 86_400_000;
/** Projects that teach say so; tools with many stars mostly do not. */
const TEACHES = /\b(learn\w*|tutorials?|courses?|teach\w*|educat\w*|exercises?|beginners?|from scratch|step[- ]by[- ]step|build your own|examples?|challenges?|workshop|playground|visuali[sz]\w*|explained|guide|labs?|practice|curated|awesome|ctf|toy|simple|tiny|minimal)\b/i;
const NOT_HERE = /\b(malware|stealer|ransomware|keylogger|botnet|phishing|crack(ed|s)?|cheats?|aimbot|ddos|rat|undetect\w*|bypass\w*|porn|nsfw|gambling|casino)\b/i;

const clean = (text: string, max: number) => text.replace(/[\p{Cc}\p{Cf}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);

async function projects(terms: string, signal: AbortSignal): Promise<PathLink[]> {
  const params = new URLSearchParams({ q: `${terms} tutorial OR ${terms} learn in:name,description,topics stars:>100 archived:false`, sort: "stars", per_page: "20" });
  const response = await fetch(`https://api.github.com/search/repositories?${params}`, {
    headers: { accept: "application/vnd.github+json", "user-agent": "icpc-practice-site" },
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(WAIT_MS)]),
  });
  if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
  const { items } = (await response.json()) as { items?: unknown };
  return readProjects(items, terms);
}

/** Exported for the tests. The address is built here, never taken from the answer. */
export function readProjects(items: unknown, terms: string): PathLink[] {
  const asked = new Set(words(terms));
  return (Array.isArray(items) ? items : [])
    .flatMap((item): PathLink[] => {
      const { full_name, description, topics } = asObject(item);
      if (typeof full_name !== "string" || !/^[\w.-]{1,40}\/[\w.-]{1,100}$/.test(full_name) || typeof description !== "string") return [];
      const about = `${full_name} ${description} ${Array.isArray(topics) ? topics.join(" ") : ""}`;
      return covers(`${full_name} ${description}`.replace(/[-_/]/g, " "), asked) && TEACHES.test(about) && !NOT_HERE.test(about.replace(/[-_/]/g, " ")) ? [{ title: full_name, url: `https://github.com/${full_name}`, kind: "project", note: clean(description.replace(/:[a-z_]+:/g, ""), 140) }] : [];
    })
    .slice(0, 3);
}

/** One answer a day per search, also when it is empty. A failed search is not kept. */
const remembered = new Map<string, { links: PathLink[]; until: number }>();

async function daily(key: string, asker: string, search: () => Promise<PathLink[]>): Promise<PathLink[]> {
  const hit = remembered.get(key);
  if (hit && hit.until > Date.now()) return hit.links;
  if (rateLimit(`pathweb:${asker}`, 30, DAY)) return [];
  // GitHub allows about ten searches a minute without a key, for the whole site together.
  const site = key.split("|")[0];
  if (rateLimit(`pathsite:${site}`, 8, 60_000) || rateLimit(`pathday:${site}`, envLimit("AI_WEB_DAILY_LIMIT", 500), DAY)) return [];
  try {
    const links = await search();
    if (remembered.size >= 500) remembered.delete(remembered.keys().next().value as string);
    remembered.set(key, { links, until: Date.now() + DAY });
    return links;
  } catch (error) {
    console.warn("[path] search:", (error as Error).message);
    return [];
  }
}

/**
 * `terms` names the skill (for an article), `about` the whole focus (for projects: few are
 * as narrow as one skill, and all its skills share one search). Never throws: without an
 * answer the student still gets the links we picked ourselves.
 */
export async function material(terms: string, about: string, asker: string, signal: AbortSignal): Promise<PathLink[]> {
  if (process.env.AI_WEB_SEARCH?.trim().toLowerCase() === "off") return [];
  const [articles, code] = await Promise.all([
    terms ? daily(`wikipedia|${terms}`, asker, async () => (await web(terms, signal, true)).slice(0, 2).map(({ title, url }): PathLink => ({ title, url, kind: "read" }))) : [],
    about ? daily(`github|${about}`, asker, () => projects(about, signal)) : [],
  ]);
  return [...articles, ...code];
}
