/**
 * The models behind Barista. Every provider speaks the OpenAI chat format, and
 * the next one takes over when one is down, slow or over its limit.
 *
 * Addresses are fixed here: nothing a browser sends picks a provider, a model or
 * a URL. A provider without a key is skipped. Relative .ts imports only in this
 * folder, so scripts/build-problems.mjs can load it without a bundler.
 */

export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface Provider {
  name: string;
  key: string;
  url: string;
  model: string;
  /** Multiplies the caller's patience for the first token: 1 = normal. */
  patience: number;
  /** Extra settings when the caller wants thinking, and when not: a model that thinks
   *  within a short answer limit never reaches the answer. */
  thinking?: Record<string, unknown>;
  direct?: Record<string, unknown>;
}

const KNOWN: Record<string, Omit<Provider, "name" | "key">> = {
  agnes: {
    url: "https://apihub.agnes-ai.com/v1",
    model: "agnes-3.0-flash",
    patience: 1,
    thinking: { chat_template_kwargs: { enable_thinking: true } },
  },
  // Often accepts a request and then never answers, so it gets little time.
  nvidia: { url: "https://integrate.api.nvidia.com/v1", model: "stepfun-ai/step-5-preview", patience: 0.4 },
  openrouter: { url: "https://openrouter.ai/api/v1", model: "prime-intellect/intellect-4:free", patience: 0.7 },
  kilo: { url: "https://api.kilo.ai/api/gateway", model: "prime-intellect/intellect-4:free", patience: 0.7 },
  // Trial keys allow 1,000 calls a month: last for chat, first for reviewing.
  cohere: { url: "https://api.cohere.ai/compatibility/v1", model: "command-a-plus-05-2026", patience: 1, direct: { model: "command-a-03-2025" } },
};

const DEFAULT_ORDER = ["agnes", "nvidia", "openrouter", "kilo", "cohere"];

/** Providers with a key, in order. AI_PROVIDERS="nvidia,agnes" changes the order. */
export function providers(env: Record<string, string | undefined> = process.env): Provider[] {
  const list: Provider[] = [];
  // The original single-provider settings still work and come first.
  const key = env.AI_API_KEY?.trim();
  if (key) {
    list.push({
      name: "custom",
      key,
      url: (env.AI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, ""),
      model: env.AI_MODEL?.trim() || "gpt-4o-mini",
      patience: 1,
    });
  }
  const order = env.AI_PROVIDERS?.split(",").map((s) => s.trim().toLowerCase()).filter((s) => Object.hasOwn(KNOWN, s));
  for (const name of new Set(order?.length ? order : DEFAULT_ORDER)) {
    const own = env[`${name.toUpperCase()}_API_KEY`]?.trim();
    if (own) list.push({ ...KNOWN[name], name, key: own, model: env[`${name.toUpperCase()}_MODEL`]?.trim() || KNOWN[name].model });
  }
  return list;
}

export const aiConfigured = () => providers().length > 0;

/** Thrown when no provider gave an answer. `tokens` is what the tries cost. */
export class AiError extends Error {
  tokens: number;
  constructor(message: string, tokens: number) {
    super(message);
    this.tokens = tokens;
  }
}

/** Generous on purpose: Arabic and code take more tokens per byte than English. */
export const estimateTokens = (text: string) => Math.ceil(Buffer.byteLength(text) / 3);

/** Providers that failed lately, and until when to leave them alone. */
const resting = new Map<string, number>();

interface Usage {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number };
}

export interface AskOptions {
  maxTokens: number;
  temperature?: number;
  /** How long to wait for the first token, and for the whole answer. */
  firstMs?: number;
  totalMs?: number;
  /** Called with each piece. Once it was called, no other provider takes over. */
  onText?: (text: string) => void;
  signal?: AbortSignal;
  /** Tried before the others, e.g. so that a reviewer is not the author. */
  prefer?: string;
  /** Short and optional: two providers at most, and a failure does not bench them. */
  sideJob?: boolean;
  /** Let the model reason first. Slower, for programs and reviews, not for chat. */
  think?: boolean;
}

export interface Answer {
  text: string;
  tokens: number;
  provider: string;
}

async function askOne(provider: Provider, messages: AiMessage[], options: AskOptions, streamed: { any: boolean }): Promise<Answer> {
  const stop = new AbortController();
  const onAbort = () => stop.abort(new Error("cancelled"));
  if (options.signal?.aborted) onAbort();
  options.signal?.addEventListener("abort", onAbort, { once: true });
  const first = setTimeout(() => stop.abort(new Error("no first token")), (options.firstMs ?? 20_000) * provider.patience);
  const total = setTimeout(() => stop.abort(new Error("too slow")), options.totalMs ?? 60_000);

  let text = "";
  let usage: Usage | undefined;
  const cost = () => {
    const ours = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
    // Cached tokens are the provider's own hidden prompt (Agnes adds about 4,100),
    // but also our text when it is sent again: that part is charged every time.
    const prompt = usage?.prompt_tokens ?? 0;
    const input = Math.max(prompt - (usage?.prompt_tokens_details?.cached_tokens ?? 0), Math.min(prompt, ours));
    return input + (usage?.completion_tokens ?? 0) || ours + estimateTokens(text);
  };
  try {
    const response = await fetch(`${provider.url}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${provider.key}` },
      body: JSON.stringify({
        model: provider.model,
        messages,
        temperature: options.temperature ?? 0.4,
        max_tokens: options.maxTokens,
        stream: true,
        stream_options: { include_usage: true },
        ...(options.think ? provider.thinking : provider.direct),
      }),
      redirect: "error", // a redirect would carry the key somewhere else
      signal: stop.signal,
    });
    if (!response.ok || !response.body) {
      throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      if (buffer.length > 1_000_000) throw new Error("oversized frame");
      for (let cut = buffer.indexOf("\n"); cut !== -1; cut = buffer.indexOf("\n")) {
        const line = buffer.slice(0, cut).trim();
        buffer = buffer.slice(cut + 1);
        if (!line.startsWith("data:")) continue;
        let chunk: { choices?: { delta?: { content?: string | null; reasoning_content?: string | null } }[]; usage?: Usage | null };
        try {
          chunk = JSON.parse(line.slice(5));
        } catch {
          continue; // "[DONE]" or a keep-alive
        }
        if (chunk.usage) usage = chunk.usage;
        const delta = chunk.choices?.[0]?.delta;
        if (delta?.reasoning_content) clearTimeout(first); // alive, but not an answer
        const piece = delta?.content;
        if (!piece) continue;
        clearTimeout(first);
        text += piece;
        // Do not trust the provider to respect max_tokens.
        if (text.length > options.maxTokens * 8) throw new Error("answer too long");
        if (options.onText) {
          streamed.any = true;
          options.onText(piece);
        }
      }
    }
    if (!text.trim()) throw new Error("empty answer");
    return { text, tokens: cost(), provider: provider.name };
  } catch (error) {
    const reason = stop.signal.aborted ? stop.signal.reason : error;
    // Nothing came back, not even a bill: nothing was spent.
    const spent = text || usage ? cost() : 0;
    throw Object.assign(reason instanceof Error ? reason : new Error(String(reason)), { spent });
  } finally {
    clearTimeout(first);
    clearTimeout(total);
    stop.abort();
    options.signal?.removeEventListener("abort", onAbort);
  }
}

/** One answer from the first provider that can give it. */
export async function ask(messages: AiMessage[], options: AskOptions): Promise<Answer> {
  const all = providers();
  const order = [...all].sort((a, b) => Number(b.name === options.prefer) - Number(a.name === options.prefer));
  const awake = order.filter((p) => (resting.get(p.name) ?? 0) <= Date.now());
  const streamed = { any: false };
  let spent = 0;
  let failures = 0;

  // Everybody resting: try anyway rather than refuse.
  const queue = (awake.length ? awake : order).map((provider) => ({ provider, think: options.think }));
  for (const { provider, think } of queue) {
    try {
      const answer = await askOne(provider, messages, { ...options, think }, streamed);
      resting.delete(provider.name);
      return { ...answer, tokens: answer.tokens + spent };
    } catch (error) {
      const failure = error as Error & { status?: number; spent?: number };
      spent += failure.spent ?? 0;
      if (options.signal?.aborted) throw new AiError("cancelled", spent);
      // The name and a status only: an upstream body can quote the key or the prompt.
      console.warn(`[ai] ${provider.name}: ${failure.status ? `HTTP ${failure.status}` : failure.message}`);
      if (options.sideJob) {
        if (++failures === 2) break;
        continue;
      }
      // A bad answer says nothing about the next one; only a bad connection does.
      if (failure.status === undefined && /^(empty answer|answer too long)$/.test(failure.message)) {
        // It thought until its tokens ran out: once more, straight to the answer.
        if (think && failure.message === "empty answer") queue.splice(queue.findIndex((q) => q.provider === provider) + 1, 0, { provider, think: false });
        continue;
      }
      resting.set(provider.name, Date.now() + (failure.status === 429 ? 60_000 : failure.message === "fetch failed" ? 15_000 : 300_000));
      if (streamed.any) break;
    }
  }
  throw new AiError("No AI provider answered.", spent);
}
