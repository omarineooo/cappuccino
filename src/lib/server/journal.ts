import { STARTER } from "../../components/solve/starter.ts";
import type { JournalOp } from "../solve-journal.ts";
import type { Language } from "../types.ts";

/**
 * Proof of work for a solve (tested in tests/journal.test.mjs).
 *
 * A browser cannot be trusted to report cheating, so nobody asks it to. Instead the
 * server rebuilds the code from the edits it receives, on its own clock, and points
 * are given only for code it saw being written. Switching the checks in the browser
 * off therefore removes the proof, not the obstacle.
 *
 * Typing faster than a person is never punished, it only has to wait: after a lost
 * connection the edits arrive late and all at once, and that is not cheating.
 */
export interface Journal {
  lang: Language;
  texts: Partial<Record<Language, string>>;
  /** Earlier versions of the current text: undo may bring back what was typed before. */
  past: string[];
  removing: boolean;
  /** Languages in which text appeared that nobody typed. Only a reset clears it. */
  broken: Language[];
  /** Characters that may be typed right now, refilled by time. */
  budget: number;
  at: number;
}

/** Fast typists reach about 9 characters a second, with completions a little more. */
export const CHARS_PER_SECOND = 12;
const FIRST_BUDGET = 30;
const MAX_BUDGET = 300;
/** One edit may insert a completion or a snippet (the longest has about 35), not a solution. */
export const MAX_INSERT = 40;
const MAX_TEXT = 64_000;
const MAX_STORED = 130_000;
/** Searching old text for a large insert is the slowest step, so it is rationed. */
const MAX_SEARCHES = 20;

export const isLanguage = (value: unknown): value is Language => typeof value === "string" && Object.hasOwn(STARTER, value);

export const newJournal = (lang: Language, now: number): Journal => ({ lang, texts: { [lang]: STARTER[lang] }, past: [], removing: false, broken: [], budget: FIRST_BUDGET, at: now });

/** The page was opened again. Time already used stays used, or reopening would be free typing. */
export function reopen(journal: Journal, lang: Language, fresh: boolean): Journal {
  const base = fresh ? { ...journal, texts: {}, broken: [] } : journal;
  return { ...base, lang, texts: { ...base.texts, [lang]: base.texts[lang] ?? STARTER[lang] }, past: [], removing: false };
}

const visible = (text: string) => text.replace(/\s+/g, "").length;

/**
 * Is `part` inside one of `texts`? Knuth-Morris-Pratt, so the time grows with the
 * lengths added, never multiplied. String.includes() is quadratic for text such as a
 * long run of spaces, and the student picks both strings: one request of such edits
 * held the single process, and with it the whole site, for almost two seconds.
 */
export function containsAny(texts: string[], part: string): boolean {
  const n = part.length;
  if (!n) return true;
  if (!texts.some((text) => text.length >= n)) return false;
  // back[i]: how much of the start of `part` also ends at i.
  const back = new Int32Array(n);
  for (let i = 1, k = 0; i < n; i++) {
    const c = part.charCodeAt(i);
    while (k > 0 && c !== part.charCodeAt(k)) k = back[k - 1];
    if (c === part.charCodeAt(k)) k += 1;
    back[i] = k;
  }
  return texts.some((text) => {
    for (let i = 0, k = 0; i < text.length && text.length - i >= n - k; i++) {
      const c = text.charCodeAt(i);
      while (k > 0 && c !== part.charCodeAt(k)) k = back[k - 1];
      if (c === part.charCodeAt(k)) k += 1;
      if (k === n) return true;
    }
    return false;
  });
}

/**
 * Applies edits in order and stops where the typing gets ahead of the clock.
 * `applied` edits are done; `wait` is how many seconds the next one needs.
 * Returns null when the edits do not fit the text: the browser and the server differ.
 */
export function applyOps(before: Journal, ops: JournalOp[], now: number): { journal: Journal; applied: number; wait: number } | null {
  const j: Journal = { ...before, texts: { ...before.texts }, past: [...before.past], broken: [...before.broken] };
  j.budget = Math.min(MAX_BUDGET, j.budget + (Math.max(0, now - j.at) / 1000) * CHARS_PER_SECOND);
  j.at = Math.max(now, j.at);
  let searches = 0;
  let applied = 0;

  for (const op of ops) {
    if (!Array.isArray(op)) {
      if (!op || typeof op !== "object") return null;
      if ("l" in op && isLanguage(op.l)) j.lang = op.l;
      else if ("r" in op) {
        j.texts[j.lang] = STARTER[j.lang];
        j.broken = j.broken.filter((lang) => lang !== j.lang);
      } else return null;
      j.texts[j.lang] ??= STARTER[j.lang];
      // Text of another language or from before a reset must not come back for free.
      j.past = [];
      j.removing = false;
      applied += 1;
      continue;
    }

    const [from, to, insert] = op;
    const text = j.texts[j.lang] ?? STARTER[j.lang];
    if (!Number.isInteger(from) || !Number.isInteger(to) || typeof insert !== "string" || from < 0 || to < from || to > text.length) return null;
    if (text.length - (to - from) + insert.length > MAX_TEXT) return null;

    const size = visible(insert);
    if (size > 0 && !j.broken.includes(j.lang)) {
      let typed = true;
      if (size > MAX_INSERT) {
        // Undo, moving a line or copying one's own code: the text was typed once already.
        typed = !(searches++ < MAX_SEARCHES && containsAny([text, ...j.past], insert));
        if (typed) j.broken.push(j.lang);
      }
      if (typed && size <= MAX_INSERT) {
        if (size > j.budget) return { journal: trim(j), applied, wait: Math.ceil((size - j.budget) / CHARS_PER_SECOND) };
        j.budget -= size;
      }
    }

    if (to > from) {
      if (!j.removing) j.past = [...j.past.slice(-1), text];
      j.removing = true;
    } else j.removing = false;
    j.texts[j.lang] = text.slice(0, from) + insert + text.slice(to);
    applied += 1;
  }
  return { journal: trim(j), applied, wait: 0 };
}

/** Keeps a stored row small: the current language always stays. */
function trim(j: Journal): Journal {
  const total = () => Object.values(j.texts).reduce((sum, text) => sum + text.length, 0);
  for (const lang of Object.keys(j.texts) as Language[]) {
    if (total() <= MAX_STORED) break;
    if (lang !== j.lang) delete j.texts[lang];
  }
  return j;
}

export type JournalFault = "none" | "jump" | "mismatch";

/** Was exactly this code written here? Null when it was. */
export function journalFault(journal: Journal | null, lang: Language, code: string): JournalFault | null {
  if (!journal) return "none";
  if (journal.texts[lang] !== code) return "mismatch";
  return journal.broken.includes(lang) ? "jump" : null;
}

// --- the question after Accepted ---------------------------------------------

export interface Trace {
  input: string;
  output: string;
}

export const QUESTIONS_PER_PROBLEM = 3;
export const QUESTION_SECONDS = 180;
const INPUTS_PER_QUESTION = 3;
/** YES or NO is easy to guess three times in a row. */
const INPUTS_WHEN_GUESSABLE = 5;

export const normalizeAnswer = (text: string) => text.trim().split(/\s+/).join(" ").toLowerCase();

/**
 * Small inputs whose answer can be worked out by hand. The answers are what the
 * student's own program printed while it was judged, so no model has to be trusted.
 */
export function pickTraces(runs: Trace[], samples: string[], random: () => number): Trace[] {
  const printed = new Set(samples.map(normalizeAnswer));
  const small = new Map<string, Trace>();
  for (const { input, output } of runs) {
    const key = normalizeAnswer(input);
    const shown = output.trim();
    // Nobody works out a square root of 10^18 in their head.
    if (/\d{4}/.test(key)) continue;
    if (!key || input.trim().length > 60 || input.trim().split("\n").length > 6 || !shown || shown.length > 40 || printed.has(key)) continue;
    small.set(key, { input: input.trim(), output: shown });
  }
  const pool = [...small.values()];
  const wanted = new Set(pool.map((trace) => normalizeAnswer(trace.output))).size <= 2 ? INPUTS_WHEN_GUESSABLE : INPUTS_PER_QUESTION;
  const picked: Trace[] = [];
  while (pool.length && picked.length < wanted) picked.push(...pool.splice(Math.floor(random() * pool.length), 1));
  return picked;
}

export const answersMatch = (expected: string[], given: unknown): boolean =>
  Array.isArray(given) && given.length === expected.length && expected.every((answer, i) => typeof given[i] === "string" && given[i].length <= 200 && normalizeAnswer(given[i]) === normalizeAnswer(answer));
