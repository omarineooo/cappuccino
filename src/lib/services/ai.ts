import type { AiService } from "./contracts";
import type { AiRequestBody, AiStreamEvent } from "./protocol";
import { readEventStream } from "./sse";
import { requestHint } from "./hints";
import { mockAi } from "./mock/ai";

/**
 * Real Barista. Chat goes to /api/ai/chat; brewing, hints and the practice plan go
 * to /api/ai. The server talks to the models, so no key reaches this file. The
 * switchboard picks it as soon as the server has an AI key.
 */

type AiEvent = { type: "text"; text: string } | { type: "error"; message: string };

async function* call(body: AiRequestBody): AsyncGenerator<AiStreamEvent> {
  const response = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { message?: string } | null;
    throw Object.assign(new Error(data?.message ?? `Barista is not reachable right now (HTTP ${response.status}).`), { status: response.status });
  }
  for await (const event of readEventStream<AiStreamEvent>(response)) {
    if (event.type === "error") throw new Error(event.message);
    yield event;
  }
}

export const liveAi: AiService = {
  async generateProblem(req, onStage) {
    try {
      for await (const event of call({ action: "generate", topic: req.topic, rating: req.rating, ...(req.skill ? { skill: req.skill } : {}) })) {
        if (event.type === "stage") onStage?.(event.stage);
        else if (event.type === "problem") return event.problem;
      }
    } catch (error) {
      // No accounts on the server (the offline demo): the template generator still works.
      if ((error as { status?: number }).status === 503) return mockAi.generateProblem(req, onStage);
      throw error;
    }
    throw new Error("Barista closed the connection before the problem was ready.");
  },

  async hint(problem, level) {
    try {
      // The server holds the steps and counts the level (open_hint) before it answers.
      return await requestHint(problem.id, level);
    } catch (error) {
      // 400: not a problem the server knows (a Barista brew still in this browser).
      // 503: no AI key. Both leave the bundled demo problems, which carry their own
      // steps, working exactly as before.
      const own = [problem.steps.hint, problem.steps.idea, problem.steps.approach][level - 1];
      if (own && [400, 503].includes((error as { status?: number }).status ?? 0)) return own;
      throw error;
    }
  },

  async plan() {
    for await (const event of call({ action: "plan" })) if (event.type === "plan") return { ratings: event.ratings, next: event.next };
    return null;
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
        language: context.language ?? null,
        result: context.result ?? null,
        locale: context.locale,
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
