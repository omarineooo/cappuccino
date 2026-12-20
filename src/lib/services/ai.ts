import type { AiService } from "./contracts";
import type { GenerateRequest } from "./contracts";
import type { Problem } from "@/lib/types";
import { readEventStream } from "./sse";
import { mockAi } from "./mock/ai";

/**
 * Real Barista: the browser posts to /api/ai/chat and the server talks to the
 * model, so the key stays server-side. Nothing else in the app changes when a
 * key is added: the switchboard picks this file as soon as AI_API_KEY is set.
 */

type AiEvent = { type: "text"; text: string } | { type: "error"; message: string };

export const liveAi: AiService = {
  generateProblem(req: GenerateRequest, onStage?: (stage: number) => void): Promise<Problem> {
    // Brewing a whole verified problem is a bigger job than a chat turn and is not
    // wired yet, so it keeps using the template generator. Chat is the real one.
    return mockAi.generateProblem(req, onStage);
  },

  async *chat(context, history, signal) {
    const response = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        problem: context.problem
          ? {
              id: context.problem.id,
              title: context.problem.title,
              rating: context.problem.rating,
              statement: context.problem.statement,
              inputFormat: context.problem.inputFormat,
              outputFormat: context.problem.outputFormat,
              samples: context.problem.samples,
            }
          : null,
        code: context.code ?? null,
        result: context.result ?? null,
        locale: context.locale,
        mode: context.mode ?? "chat",
        solved: Boolean(context.solved),
        messages: history.map((message) => ({ role: message.role, content: message.content })),
      }),
      signal,
    });

    if (!response.ok) {
      const message = await response
        .json()
        .then((data: { message?: string }) => data.message)
        .catch(() => null);
      throw new Error(message ?? `Barista is not reachable right now (HTTP ${response.status}).`);
    }

    for await (const event of readEventStream<AiEvent>(response)) {
      if (event.type === "text") yield event.text;
      else if (event.type === "error") throw new Error(event.message);
    }
  },
};
