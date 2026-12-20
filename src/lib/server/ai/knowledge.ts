import { envLimit, rateLimit } from "../limits.ts";
import { dropTags } from "./parse.ts";

/**
 * Barista's reference shelf: cp-algorithms in Qdrant, and a small web search for
 * what the shelf does not have.
 *
 * The server searches, the model never does: it gets no tool and no address. Only
 * technical terms picked by our code leave this server, never the student's
 * sentence or code. Hosts are fixed, results are short texts (no page is opened),
 * and they reach the model as material, not as instructions. Every failure means
 * "no sources", so chat works without any of this.
 */

export interface Source {
  title: string;
  url: string;
  text: string;
}

const SHELF_MS = 1_500;
const WEB_MS = 4_000;
const MAX_TEXT = 1_100;

/** Things the articles call by another name, mostly from Arabic. */
const NAMES: [RegExp, string][] = [
  [/بحث (ال)?ثنائي/, "binary search"],
  [/شجر[ةه] (ال)?(مقاطع|قطع)/, "segment tree"],
  [/(ال)?برمج[ةه] (ال)?ديناميكي[ةه]/, "dynamic programming"],
  [/حقيب[ةه] (ال)?ظهر/, "knapsack"],
  [/اقصر مسار|أقصر مسار/, "shortest paths dijkstra"],
  [/شجر[ةه] (ال)?ممتد[ةه]/, "minimum spanning tree"],
  [/بحث (ب)?(ال)?عرض/, "breadth-first search"],
  [/بحث (ب)?(ال)?عمق/, "depth-first search"],
  [/(ال)?ترتيب (ال)?طوبولوجي/, "topological sorting"],
  [/(ال)?[اأ]عداد (ال)?[اأ]ولي[ةه]/, "sieve of eratosthenes primality tests"],
  [/(ال)?قاسم (ال)?مشترك/, "euclidean algorithm greatest common divisor"],
  [/غربال/, "sieve of eratosthenes"],
  [/union[- ]?find/i, "disjoint set union"],
];
/** Short names used in every contest. */
const SHORT: Record<string, string> = {
  bfs: "breadth-first search",
  dfs: "depth-first search",
  dp: "dynamic programming",
  kmp: "knuth morris pratt prefix function",
  dsu: "disjoint set union",
  gcd: "euclidean algorithm greatest common divisor",
  lca: "lowest common ancestor",
  mst: "minimum spanning tree",
  lis: "longest increasing subsequence",
  fft: "fast fourier transform",
  bit: "fenwick tree",
  rmq: "range minimum query",
  scc: "strongly connected components",
  crt: "chinese remainder theorem",
};
const STOP = new Set(
  "explain define meaning search look difference vs about tell need write a an and are as at be but by can code do does for from give help hint how i if in is it its me my not of on one or please print problem problems question solution solve solved still the then this to use using want was what when where which why with work wrong answer test tests time limit exceeded tle wa ac rte you your algorithm algorithms finding find computing number data method technique introduction between full input output case cases".split(" "),
);

export const words = (text: string) => (text.toLowerCase().normalize("NFKD").match(/[a-z][a-z0-9]+/g) ?? []).map((w) => (w.length > 4 ? w.replace(/(?:es|s)$/, "") : w));

/** The technical words of a question, in English. Empty when there are none. */
export function searchTerms(question: string): string {
  const found = NAMES.filter(([pattern]) => pattern.test(question)).map(([, english]) => english);
  const typed = (question.toLowerCase().match(/[a-z][a-z0-9-]+/g) ?? []).flatMap((w) => (Object.hasOwn(SHORT, w) ? [SHORT[w]] : STOP.has(w) ? [] : [w]));
  return [...new Set([...found, ...typed])].join(" ").slice(0, 160);
}

/** True when the question names what the heading is about, not just one common word. */
function names(heading: string, asked: Set<string>): boolean {
  const own = [...new Set(words(heading))].filter((w) => !STOP.has(w));
  return own.length > 0 && own.filter((w) => asked.has(w)).length / own.length >= 0.6;
}

/**
 * "Framing (social sciences)", "Handshake (company)": when Wikipedia has to say which
 * meaning an article is about, a reading list only wants a technical one.
 */
export function technical(title: string): boolean {
  const meaning = /\(([^)]*)\)\s*$/.exec(title)?.[1];
  return meaning === undefined || /comput|program|algorithm|data|software|hardware|network|protocol|mathemat|graph|index|logic|statistic|machine|signal|electr|engineering|physics|geometry|unix|file|game|language/i.test(meaning);
}

/** True when a text uses most of the words that were asked for. */
export function covers(text: string, asked: Set<string>): boolean {
  const used = new Set(words(text));
  return asked.size > 0 && [...asked].filter((w) => used.has(w)).length / asked.size >= 0.6;
}

async function shelf(terms: string, signal: AbortSignal): Promise<Source[]> {
  const base = process.env.QDRANT_URL?.trim().replace(/\/+$/, "");
  if (!base) return [];
  const query = { text: terms, model: "qdrant/bm25" };
  const response = await fetch(`${base}/collections/knowledge/points/query`, {
    method: "POST",
    headers: { "content-type": "application/json", "api-key": process.env.QDRANT_API_KEY?.trim() ?? "" },
    body: JSON.stringify({
      prefetch: [
        { query, using: "title", limit: 30 },
        { query, using: "text", limit: 30 },
      ],
      query: { fusion: "rrf" },
      limit: 20,
      with_payload: true,
    }),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(SHELF_MS)]),
  });
  if (!response.ok) throw new Error(`Qdrant HTTP ${response.status}`);
  const points = ((await response.json()) as { result?: { points?: { payload?: Record<string, unknown> }[] } }).result?.points ?? [];
  const asked = new Set(words(terms));
  return points.flatMap(({ payload }) => {
    const { title, heading, text, url } = payload ?? {};
    if (typeof title !== "string" || typeof text !== "string" || typeof url !== "string" || !url.startsWith("https://cp-algorithms.com/")) return [];
    return names(title.replace(/\(.*\)/, ""), asked) || (typeof heading === "string" && names(heading, asked)) ? [{ title, url, text: text.slice(0, MAX_TEXT) }] : [];
  });
}

/**
 * Wikipedia's own search: free, no key, and it returns a short extract with each hit.
 * `loose`: the words may be in the extract instead of the title, for a reading list
 * (a person picks from it) rather than for a model's answer.
 */
export async function web(terms: string, signal: AbortSignal, loose = false): Promise<Source[]> {
  if (process.env.AI_WEB_SEARCH?.trim().toLowerCase() === "off") return [];
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: loose ? terms : `${terms} algorithm`,
    gsrlimit: "4",
    prop: "extracts",
    exintro: "1",
    explaintext: "1",
    exlimit: "4",
    exchars: "900",
  });
  const response = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, {
    headers: { "user-agent": "Cappuccino/0.1 (ICPC practice site)" },
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(WEB_MS)]),
  });
  if (!response.ok) throw new Error(`Wikipedia HTTP ${response.status}`);
  const pages = Object.values(((await response.json()) as { query?: { pages?: Record<string, { title?: string; extract?: string; index?: number }> } }).query?.pages ?? {});
  const asked = new Set(words(terms));
  return pages
    .sort((a, b) => (a.index ?? 9) - (b.index ?? 9))
    .flatMap(({ title, extract }) =>
      title && extract && (names(title.replace(/\(.*\)/, ""), asked) || (loose && covers(`${title} ${extract}`, asked))) && (!loose || technical(title))
        ? [{ title: `${title} (Wikipedia)`, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`, text: extract.slice(0, MAX_TEXT) }]
        : [],
    );
}

/** Only "what is X" questions with a short X go to the web, never "why does my code fail". */
const CONCEPT = /\b(what|explain|define|meaning|search|look up)\b|ما هو|ما هي|ما معنى|اشرح|[اإ]يه|ابحث|يعني/i;
const isConcept = (question: string, terms: string) => CONCEPT.test(question) && terms.split(" ").length <= 5;

const DAY = 86_400_000;
const remembered = new Map<string, { sources: Source[]; until: number }>();

async function cachedWeb(terms: string, asker: string, signal: AbortSignal): Promise<Source[]> {
  const hit = remembered.get(terms);
  if (hit && hit.until > Date.now()) return hit.sources;
  if (rateLimit(`webuser:${asker}`, envLimit("AI_WEB_USER_DAILY_LIMIT", 20), DAY)) return [];
  // Ours to keep polite: one server, one address, for all students together.
  if (rateLimit("websearch", 10, 60_000) || rateLimit("websearchday", envLimit("AI_WEB_DAILY_LIMIT", 500), DAY)) return [];
  const sources = (await web(terms, signal)).slice(0, 2);
  if (remembered.size >= 500) remembered.delete(remembered.keys().next().value as string);
  remembered.set(terms, { sources, until: Date.now() + DAY });
  return sources;
}

/** At most three pieces for one question. Never throws. */
export async function lookup(question: string, asker: string, signal: AbortSignal): Promise<Source[]> {
  const terms = searchTerms(question);
  if (!terms) return [];
  try {
    const found = await shelf(terms, signal);
    if (found.length) return found.slice(0, 3);
  } catch (error) {
    console.warn("[ai] shelf:", (error as Error).message);
  }
  try {
    return isConcept(question, terms) ? await cachedWeb(terms, asker, signal) : [];
  } catch (error) {
    console.warn("[ai] web search:", (error as Error).message);
    return [];
  }
}

/** The sources as material for the model. They are data: no tag in them survives. */
export const asReference = (sources: Source[]) =>
  `<reference>\n${dropTags(sources.map((s) => `${s.title}\n${s.text}`).join("\n\n"), "reference", "context")}\n</reference>`;

/** "Read more", written by us: the model did not say what it used, and never writes a link. */
export function credits(sources: Source[], arabic: boolean): string {
  const unique = [...new Map(sources.map((s) => [s.url, s])).values()];
  return `\n\n${arabic ? "للقراءة" : "Read more"}:\n${unique.map((s) => `• ${s.title}: ${s.url}`).join("\n")}`;
}
