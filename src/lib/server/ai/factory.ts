import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SampleTest } from "@/lib/types";
import { inParallel, outputMatches, runCode, type Judge0Submission } from "../judge0.ts";
import { asInt, asObject, asText, dropTags, fenced, looksLikeCode, parseJsonObject } from "./parse.ts";
import { AiError, ask, type AiMessage, type AskOptions } from "./providers.ts";
import { reviewProblem, writeProblem, writeSolution } from "./skills.ts";

/**
 * Writes a Barista problem and proves it before a student can see it.
 *
 * The model proposes, our code decides: two programs written from the statement
 * alone (by different models when there are two) must agree on every small input,
 * the fast one must survive the large ones, and every expected output comes from a
 * run in the sandbox, never from the model's text.
 */

const SMALL = 8;
const LARGE = 3;
const TIME_LIMIT = 2;
const MEMORY_LIMIT = 256;
const MAX_TEST_CHARS = 450_000;
/** Runs at the same time, so that students' submissions keep most of the judge. */
const WIDTH = 3;

const SETTINGS = ["a coffee shop", "a night train", "a robot arm", "a library", "a desert caravan", "a football academy", "a radio station", "a fish market", "a solar farm", "a chess club", "a delivery drone", "a museum", "a water network", "a game level", "a printing press", "a bakery"];

/** The real task a problem is written from. */
export interface Scenario {
  id: string;
  scenario: string;
}

export interface BuiltProblem {
  id: string;
  /** The skill of a learning path it trains. */
  skill?: string;
  title: string;
  rating: number;
  topic: string;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  samples: SampleTest[];
  timeLimitSec: number;
  memoryLimitMb: number;
  steps: { hint: string; idea: string; approach: string };
  tests: SampleTest[];
  solutions: { fast: string; slow: string };
}

export type BuildOutcome = { tokens: number } & ({ problem: BuiltProblem } | { problem: null; reason: string });

/** Tries until one problem passes, the time is up or `tokens` are spent. */
export async function buildProblem(
  topic: string,
  rating: number,
  options: { signal?: AbortSignal; onStage?: (stage: number) => void; deadline: number; tokens: number },
  skill?: Scenario,
): Promise<BuildOutcome> {
  let spent = 0;
  while (true) {
    const started = Date.now();
    let outcome: BuildOutcome;
    try {
      outcome = await tryProblem(topic, rating, options, skill);
    } catch (error) {
      if (error instanceof AiError) throw new AiError(error.message, error.tokens + spent);
      throw error;
    }
    spent += outcome.tokens;
    const took = Date.now() - started;
    // Another try only when it can finish: as long as this one took, and as many tokens.
    const again = Date.now() + Math.max(took, 45_000) < options.deadline && spent + Math.max(outcome.tokens, 8_000) < options.tokens;
    if (outcome.problem || !again || options.signal?.aborted) return { ...outcome, tokens: spent };
    console.warn(`[ai] draft dropped: ${outcome.reason}`);
  }
}

/** One try. Never throws for a bad problem: it says why it was dropped. */
async function tryProblem(
  topic: string,
  rating: number,
  options: { signal?: AbortSignal; onStage?: (stage: number) => void; deadline: number },
  skill?: Scenario,
): Promise<BuildOutcome> {
  let tokens = 0;
  const drop = (reason: string): BuildOutcome => ({ problem: null, reason, tokens });
  // Rules in the system role, the job in a short user message: with everything in one
  // message the model often thinks out loud instead of answering.
  const model = async (rules: string, job: string, extra: Partial<AskOptions>) => {
    const messages: AiMessage[] = [
      { role: "system", content: rules },
      { role: "user", content: job },
    ];
    try {
      const left = options.deadline - Date.now();
      const answer = await ask(messages, { maxTokens: 10_000, think: true, firstMs: 45_000, totalMs: Math.max(1000, Math.min(90_000, left)), signal: options.signal, ...extra });
      tokens += answer.tokens;
      return answer;
    } catch (error) {
      // The caller settles the bill, so the error carries everything spent so far.
      if (error instanceof AiError) throw new AiError(error.message, error.tokens + tokens);
      throw error;
    }
  };

  options.onStage?.(0);
  const draft = (
    await model(
      writeProblem(topic, rating, skill ? null : SETTINGS[Math.floor(Math.random() * SETTINGS.length)]),
      `${skill ? `<scenario>\n${dropTags(skill.scenario, "scenario")}\n</scenario>\n\n` : ""}Write the two blocks now.`,
      { temperature: 0.7 },
    )
  ).text;
  // Some answers drop the fence around the JSON: then it is what comes before the program.
  const raw = parseJsonObject(fenced(draft, "json") ?? draft.split(/```(?:python|py)\b/i)[0]) ?? {};
  const generator = fenced(draft, "python", "py");
  const steps = asObject(raw.steps);
  const title = asText(raw.title, 120);
  const statement = asText(raw.statement, 2400);
  const inputFormat = asText(raw.inputFormat, 800);
  const outputFormat = asText(raw.outputFormat, 600);
  const hint = asText(steps.hint, 400);
  const idea = asText(steps.idea, 600);
  const approach = asText(steps.approach, 600);
  const sampleInputs = (Array.isArray(raw.samples) ? raw.samples : [])
    .map((s) => (typeof s === "string" ? s : asObject(s).input)) // some models send {"input": …}
    .filter((s): s is string => typeof s === "string" && s.trim().length > 0 && s.length <= 2000)
    .slice(0, 2);
  const parts = { title, statement, inputFormat, outputFormat, hint, idea, approach, sample: sampleInputs[0], generator };
  if (!title || !statement || !inputFormat || !outputFormat || !hint || !idea || !approach || !sampleInputs.length || !generator) {
    return drop(`draft without ${Object.entries(parts).filter(([, part]) => !part).map(([name]) => name).join(", ")}`);
  }
  if (generator.length > 20_000) return drop("generator too long");
  if ([hint, idea, approach].some(looksLikeCode)) return drop("hints contain code");

  options.onStage?.(1);
  const text = `${title}\n\n${statement}\n\nInput\n${inputFormat}\n\nOutput\n${outputFormat}\n\nSample inputs\n${sampleInputs.join("\n---\n")}`;
  const problem = `<problem>\n${text}\n</problem>`;
  // Written from the statement alone: if it is unclear, the two programs disagree.
  const written = await Promise.allSettled([
    model(writeSolution("fast"), problem, { temperature: 0.1 }),
    model(writeSolution("slow"), problem, { temperature: 0.1, prefer: "cohere" }),
  ]);
  const failed = written.find((w) => w.status === "rejected");
  if (failed) throw failed.reason instanceof AiError ? new AiError(failed.reason.message, tokens) : failed.reason;
  const [fast, slow] = written.map((w) => fenced((w as PromiseFulfilledResult<{ text: string }>).value.text, "cpp", "c\\+\\+"));
  if (!fast || !slow) return drop("no solution, the statement may be ambiguous");
  if (fast.length > 64_000 || slow.length > 64_000) return drop("solution too long");

  options.onStage?.(2);
  const ran = (run: Judge0Submission | null): run is Judge0Submission => run?.status?.id === 3 || run?.status?.id === 4;
  const cpp = (code: string, stdin: string, timeLimitSec: number) => runCode({ code, language: "cpp", stdin, timeLimitSec, memoryLimitMb: MEMORY_LIMIT }, options.deadline);

  // Cheapest check first: both programs on the first sample.
  const seeds = [...Array.from({ length: SMALL }, (_, i) => `small ${i + 1}`), ...Array.from({ length: LARGE }, (_, i) => `large ${i + 1}`)];
  const made = await inParallel(seeds, WIDTH, (seed) => runCode({ code: generator, language: "python", stdin: seed, timeLimitSec: 5, memoryLimitMb: 256 }, options.deadline));
  const crashed = made.findIndex((run) => !ran(run));
  if (crashed !== -1) return drop(`generator crashed: ${made[crashed]?.status?.description ?? "refused"}`);
  const inputs = made.map((run) => run?.stdout ?? "");
  if (inputs.some((input) => !input.trim() || input.length > MAX_TEST_CHARS)) return drop("generator made an empty or huge input");
  const small = [...sampleInputs, ...new Set(inputs.slice(0, SMALL))];
  const large = [...new Set(inputs.slice(SMALL))];
  if (small.length < sampleInputs.length + 4) return drop("generator repeats itself");
  if (options.signal?.aborted) throw new AiError("cancelled", tokens);

  const pairs: { input: string; output: string }[] = [];
  const both = await inParallel(small, WIDTH, async (input) => ({ input, fast: await cpp(fast, input, TIME_LIMIT), slow: await cpp(slow, input, 5) }));
  for (const pair of both) {
    if (!ran(pair.fast) || !ran(pair.slow)) return drop("a solution crashed or timed out on a small input");
    if (!pair.fast.stdout?.trim() || !outputMatches(pair.fast.stdout, pair.slow.stdout ?? "")) return drop("the two solutions disagree");
    pairs.push({ input: pair.input, output: pair.fast.stdout });
  }
  // The same answer everywhere means the tests prove nothing.
  if (new Set(pairs.map((p) => p.output.trim())).size < 3) return drop("the tests all have the same answer");

  const proven: { input: string; output: string }[] = [];
  // Half the limit, so that a correct Java or slower C++ solution still fits.
  const big = await inParallel(large, WIDTH, async (input) => ({ input, run: await cpp(fast, input, TIME_LIMIT) }));
  for (const { input, run } of big) {
    if (!ran(run) || !run.stdout?.trim() || run.stdout.length > MAX_TEST_CHARS || Number(run.time ?? 9) > TIME_LIMIT / 2) return drop("too slow or failed on a large input");
    proven.push({ input, output: run.stdout });
  }

  const review = parseJsonObject((await model(reviewProblem(rating), `${problem}\n<code>\n${fast}\n</code>`, { temperature: 0, maxTokens: 6000, prefer: "cohere" })).text);
  if (review?.accept !== true) {
    const issues = Array.isArray(review?.issues) ? review.issues.filter((i) => typeof i === "string").join("; ") : "unreadable review";
    return drop(`reviewer: ${issues.slice(0, 300)}`);
  }

  const tested = [...pairs, ...proven];
  // Points follow the rating, so it is the reviewer's: a student can ask for 2400, or steer
  // a scenario, and still get something easy.
  const reviewed = Math.round(asInt(review.rating, 800, 800, rating + 200) / 100) * 100;
  return {
    tokens,
    problem: {
      id: `brew-${randomUUID().replaceAll("-", "").slice(0, 20)}`,
      title,
      ...(skill ? { skill: skill.id } : {}),
      rating: reviewed,
      topic,
      statement,
      inputFormat,
      outputFormat,
      samples: tested.slice(0, sampleInputs.length),
      timeLimitSec: TIME_LIMIT,
      memoryLimitMb: MEMORY_LIMIT,
      steps: { hint, idea, approach },
      tests: tested,
      solutions: { fast, slow },
    },
  };
}

/** Stores a proven problem. With no owner it goes to the stock nobody can see. */
export async function storeProblem(db: SupabaseClient, problem: BuiltProblem, owner: string | null): Promise<void> {
  const check = (step: string, error: { message: string } | null) => {
    if (error) throw new Error(`Problem not stored (${step}): ${error.message}`);
  };
  check(
    "problem",
    (
      await db.from("problems").insert({
        id: problem.id,
        source: "barista",
        title: problem.title,
        rating: problem.rating,
        tags: [problem.topic],
        ...(problem.skill ? { skill: problem.skill } : {}),
        time_limit_sec: problem.timeLimitSec,
        memory_limit_mb: problem.memoryLimitMb,
        statement: problem.statement,
        input_format: problem.inputFormat,
        output_format: problem.outputFormat,
        samples: problem.samples,
        // Marks it taken until its tests are in; released below.
        owned_at: new Date().toISOString(),
        owner,
      })
    ).error,
  );
  try {
    check("tests", (await db.from("problem_tests").insert(problem.tests.map((t, i) => ({ problem_id: problem.id, position: i + 1, ...t })))).error);
    check("solutions", (await db.from("problem_solutions").insert({ problem_id: problem.id, steps: problem.steps, solutions: problem.solutions })).error);
    if (!owner) check("release", (await db.from("problems").update({ owned_at: null }).eq("id", problem.id)).error);
  } catch (error) {
    await db.from("problems").delete().eq("id", problem.id);
    throw error;
  }
}
