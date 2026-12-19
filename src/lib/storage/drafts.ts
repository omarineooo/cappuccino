import type { Language, Verdict } from "@/lib/types";

/**
 * What survives a page reload, kept in localStorage and nowhere else.
 *
 * Two things per problem: the code he last wrote, per language, and the verdict
 * of his last run. Storage is a convenience, so every call is wrapped: a full
 * disk, a private window or a disabled cookie must never break the page.
 */

const CODE_PREFIX = "cappuccino:code:";
const VERDICT_PREFIX = "cappuccino:verdict:";
/** The key the first version used. Read once, then moved to the new shape. */
const LEGACY_PREFIX = "cappuccino.draft.";

export interface StoredVerdict {
  verdict: Verdict;
  passedTests: number;
  totalTests: number;
  failedTest?: number;
  timeMs: number;
  memoryKb: number;
  language: Language;
  /** ISO time of the run, so the UI can say how old it is. */
  at: string;
}

const store = (): Storage | null => {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    // Safari in private mode throws on access, not only on write.
    return null;
  }
};

const codeKey = (problemId: string, language: Language) => `${CODE_PREFIX}${problemId}:${language}`;
const verdictKey = (problemId: string) => `${VERDICT_PREFIX}${problemId}`;

function read(key: string): string | null {
  try {
    return store()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** False when the write did not happen, so a caller can tell the user once if it matters. */
function write(key: string, value: string): boolean {
  try {
    const s = store();
    if (!s) return false;
    s.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function remove(key: string): void {
  try {
    store()?.removeItem(key);
  } catch {
    // nothing to do: the draft simply stays
  }
}

export function readCode(problemId: string, language: Language): string | null {
  const current = read(codeKey(problemId, language));
  if (current !== null) return current;

  // Move a draft written before the key changed, instead of losing it.
  const legacy = read(`${LEGACY_PREFIX}${problemId}.${language}`);
  if (legacy !== null) {
    write(codeKey(problemId, language), legacy);
    remove(`${LEGACY_PREFIX}${problemId}.${language}`);
    return legacy;
  }
  return null;
}

export function writeCode(problemId: string, language: Language, code: string): boolean {
  return write(codeKey(problemId, language), code);
}

export function clearCode(problemId: string, language: Language): void {
  remove(codeKey(problemId, language));
  remove(`${LEGACY_PREFIX}${problemId}.${language}`);
}

/** The last verdict for a problem, or null when there is none worth showing. */
export function readVerdict(problemId: string): StoredVerdict | null {
  const raw = read(verdictKey(problemId));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredVerdict;
    if (!parsed || typeof parsed.verdict !== "string" || typeof parsed.at !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeVerdict(problemId: string, verdict: StoredVerdict): void {
  write(verdictKey(problemId), JSON.stringify(verdict));
}

export function clearVerdict(problemId: string): void {
  remove(verdictKey(problemId));
}

/** Whose drafts are on this browser. Kept after the session ends, so it can be compared at the next sign-in. */
const OWNER_KEY = "cappuccino:owner";
/** The anti-cheat marker (useSolveGuard): it would close the problem for the next account. */
const SOLVING_KEY = "cappuccino.solving";

/** Removes everything one account left here: code, verdicts, the open-solve marker. */
export function clearDrafts(): void {
  try {
    const s = store();
    if (!s) return;
    Object.keys(s)
      .filter((key) => [CODE_PREFIX, VERDICT_PREFIX, LEGACY_PREFIX].some((prefix) => key.startsWith(prefix)) || key === SOLVING_KEY || key === OWNER_KEY)
      .forEach((key) => s.removeItem(key));
  } catch {
    // storage blocked: nothing was saved either
  }
}

/**
 * Call when an account is known. Drafts of anybody else are removed first, also
 * when that account never signed out (its session expired). The same student
 * coming back keeps their code.
 */
export function claimDrafts(userId: string): void {
  if (read(OWNER_KEY) === userId) return;
  clearDrafts();
  write(OWNER_KEY, userId);
}
