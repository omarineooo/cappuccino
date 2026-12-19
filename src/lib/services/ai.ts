import type { AiService } from "./contracts";
import type { AiRequestBody, AiStreamEvent } from "./protocol";
import type { Problem } from "@/lib/types";
import { readEventStream } from "./sse";
import { mockAi } from "./mock/ai";

/**
 * Real AiService: the browser posts to /api/ai and reads the answer as a stream.
 * The model key stays on the server; this file only knows the route.
 */
export const aiService: AiService = {
  async generateProblem({ topic, rating }, onStage) {
    const response = await fetch("/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "generate", topic, rating } satisfies AiRequestBody),
    });

    // The build says the model is live but the server disagrees: keep the app usable.
    if (response.status === 503) return mockAi.generateProblem({ topic, rating }, onStage);
    if (!response.ok) throw new Error(await failureMessage(response));

    let problem: Problem | undefined;
    for await (const event of readEventStream<AiStreamEvent>(response)) {
      if (event.type === "stage") onStage?.(event.stage);
      else if (event.type === "problem") problem = event.problem;
      else if (event.type === "error") throw new Error(event.message);
    }

    if (!problem) throw new Error("Barista closed the connection before the problem was ready.");
    return problem;
  },

  async *chat(ctx, history) {
    const response = await fetch("/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "chat", context: ctx, messages: history } satisfies AiRequestBody),
    });

    if (response.status === 503) {
      yield* mockAi.chat(ctx, history);
      return;
    }
    if (!response.ok) throw new Error(await failureMessage(response));

    for await (const event of readEventStream<AiStreamEvent>(response)) {
      if (event.type === "delta") yield event.text;
      else if (event.type === "error") throw new Error(event.message);
    }
  },
};

async function failureMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string; message?: string };
    if (data.message) return data.message;
    if (data.error) return data.error;
  } catch {
    // not JSON
  }
  return `Barista answered HTTP ${response.status}.`;
}
