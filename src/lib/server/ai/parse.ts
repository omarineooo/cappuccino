/** Readers for what a model returns. Everything here treats the text as untrusted. */

export type Raw = Record<string, unknown>;

export const asObject = (value: unknown): Raw => (value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : {});

export const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}\n… (truncated)` : text);

export function asText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  return text ? clip(text, max) : undefined;
}

export function asInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function parseJsonObject(text: string): Raw | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  const body = text.slice(start, end + 1);
  // Second try: models often put a real line break, or a lone backslash, inside a string.
  const mended = body.replace(/"(?:[^"\\]|\\[\s\S])*"/g, (s) => s.replace(/\r?\n/g, "\\n").replace(/\t/g, "\\t").replace(/\\(?!["\\/bfnrtu])/g, "\\\\"));
  // Third: one closing brace too many.
  for (const json of [body, mended, mended.replace(/\}\s*\}$/, "}")]) {
    try {
      return asObject(JSON.parse(json));
    } catch {
      // the next try, or null
    }
  }
  return null;
}

/** The content of the first fenced block with one of these language tags. */
export function fenced(text: string, ...tags: string[]): string | undefined {
  const match = new RegExp("```(?:" + tags.join("|") + ")[^\\n]*\\n([\\s\\S]*?)```", "i").exec(text);
  return match?.[1].trim() || undefined;
}

/** True when a hint gives the program away. */
export const looksLikeCode = (text: string) => /```|#include|int main|public static|def \w+\(|for ?\(|while ?\(|std::|;\s*\n/.test(text);

/**
 * Removes our own tags from text we did not write, so that it cannot end its block
 * early. The mark left behind matters: deleting the tag would let the halves around
 * it join into a new one ("</con</context>text>").
 */
export const dropTags = (text: string, ...tags: string[]) => text.replace(new RegExp(`<\\s*/?\\s*(?:${tags.join("|")})\\s*>`, "gi"), "[tag]");
