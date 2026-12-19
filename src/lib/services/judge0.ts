import type { JudgeService } from "./contracts";
import type { JudgeResult } from "@/lib/types";
import type { JudgeRequestBody, JudgeStreamEvent } from "./protocol";
import { readEventStream } from "./sse";
import { mockJudge } from "./mock/judge";

/**
 * Real JudgeService: the browser posts to /api/judge, the server runs the code
 * on Judge0 and streams one progress event per test plus the final verdict.
 * No Judge0 URL or token ever reaches this file.
 */
export const judge0Judge: JudgeService = {
  async judge(req, onProgress) {
    const body: JudgeRequestBody = {
      problemId: req.problem.id,
      language: req.language,
      code: req.code,
      mode: req.mode,
      record: req.record,
      ...(req.problem.source === "barista"
        ? {
            custom: {
              title: req.problem.title,
              rating: req.problem.rating,
              samples: req.problem.samples,
              timeLimitSec: req.problem.timeLimitSec,
              memoryLimitMb: req.problem.memoryLimitMb,
            },
          }
        : {}),
    };

    const post = () =>
      fetch("/api/judge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });

    let response: Response;
    try {
      response = await post();
    } catch {
      response = await post(); // one retry: a dropped connection, not a bad submission
    }

    // The build says Judge0 is live but the server disagrees: keep the app usable.
    if (response.status === 503) return mockJudge.judge(req, onProgress);
    if (!response.ok) throw new Error(await failureMessage(response));

    let result: JudgeResult | undefined;
    for await (const event of readEventStream<JudgeStreamEvent>(response)) {
      if (event.type === "progress") onProgress?.(event.test, event.total);
      else if (event.type === "result") result = event.result;
      else if (event.type === "error") throw new Error(event.message);
    }

    if (!result) throw new Error("The judge closed the connection before sending a verdict.");
    return result;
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
  return `The judge answered HTTP ${response.status}.`;
}
