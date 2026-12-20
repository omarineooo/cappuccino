/**
 * The models Barista may call, in the order they are tried.
 *
 * AI_BASE_URL + AI_MODEL + AI_API_KEY is the first choice. AI_API_KEY may hold
 * several keys separated by commas (for example two accounts on the same
 * provider): each becomes its own attempt. AI_FALLBACKS adds more providers:
 *
 *   AI_FALLBACKS=https://host/v1|model-id|key1,key2;https://other/v1|model|key
 *
 * Every entry must speak the OpenAI chat-completions API. Server only: none of
 * these values reach the browser.
 */
export interface AiProvider {
  base: string;
  model: string;
  key: string;
  /** Host only, for logs: never log the key. */
  label: string;
}

const DEFAULT_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_MODEL = "gpt-4o-mini";

function expand(base: string, model: string, keys: string): AiProvider[] {
  const cleanBase = base.trim().replace(/\/+$/, "");
  let host = cleanBase;
  try {
    host = new URL(cleanBase).host;
  } catch {
    return [];
  }
  return keys
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .map((key, i) => ({
      base: cleanBase,
      model: model.trim(),
      key,
      label: `${host}/${model.trim()}#${i + 1}`,
    }));
}

export function aiProviders(): AiProvider[] {
  const list: AiProvider[] = [];
  const key = process.env.AI_API_KEY?.trim();
  if (key) {
    list.push(...expand(process.env.AI_BASE_URL?.trim() || DEFAULT_BASE_URL, process.env.AI_MODEL?.trim() || DEFAULT_MODEL, key));
  }
  for (const entry of (process.env.AI_FALLBACKS ?? "").split(";")) {
    const [base, model, keys] = entry.split("|");
    if (base?.trim() && model?.trim() && keys?.trim()) list.push(...expand(base, model, keys));
  }
  return list;
}
