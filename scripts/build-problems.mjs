#!/usr/bin/env node
/**
 * Fills the stock of Barista problems, so that a student gets a checked one at once.
 *
 *   node --env-file=.env.local scripts/build-problems.mjs --count 20
 *   node --env-file=.env.local scripts/build-problems.mjs --topic dp --rating 1400
 *   node --env-file=.env.local scripts/build-problems.mjs --skill security/reverse-engineering --count 5
 *     (a focus of the learning paths, or one skill id)
 *   add --dry to see the problems without storing them
 *
 * Runs the same pipeline as the site (src/lib/server/ai/factory.ts): nothing is
 * stored unless two programs agree and a second model accepts the statement.
 * Stock problems have no owner, so nobody can read them before they are handed out.
 *
 * Needs Node 22.18+, an AI key, Judge0 and, without --dry, SUPABASE_SERVICE_ROLE_KEY.
 */
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { buildProblem, storeProblem } from "../src/lib/server/ai/factory.ts";
import { CATALOGUE } from "../src/lib/server/path/catalogue.ts";
import { providers } from "../src/lib/server/ai/providers.ts";
import { judge0Endpoint } from "../src/lib/server/judge0-endpoint.ts";

const TOPICS = ["greedy", "sorting", "implementation", "math", "two-pointers", "strings", "binary-search", "dp", "number-theory", "graphs"];
const RATINGS = [800, 900, 1000, 1100, 1200, 1300, 1400, 1500];

const { values } = parseArgs({
  options: { count: { type: "string", default: "10" }, topic: { type: "string" }, rating: { type: "string" }, skill: { type: "string" }, dry: { type: "boolean", default: false } },
});
const count = Math.min(200, Math.max(1, Number(values.count) || 1));
if (values.topic && !TOPICS.includes(values.topic)) throw new Error(`Unknown topic. Use one of: ${TOPICS.join(", ")}`);
const skills = values.skill ? (CATALOGUE[values.skill]?.skills ?? Object.values(CATALOGUE).flatMap((c) => c.skills).filter((s) => s.id === values.skill)) : [];
if (values.skill && !skills.length) throw new Error("Unknown skill or focus: see src/lib/server/path/catalogue.ts");
if (!providers().length) throw new Error("No AI key is set.");
if (judge0Endpoint()?.mode !== "self-hosted") throw new Error("Set JUDGE0_URL to your own Judge0: this makes hundreds of runs.");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
if (!values.dry && (!url || !key)) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required. Or use --dry.");
const db = values.dry ? null : createClient(url, key, { auth: { persistSession: false } });

let stored = 0;
let tokens = 0;
for (let i = 0, failures = 0; stored < count && failures < count * 3; i++) {
  const skill = skills.length ? skills[i % skills.length] : undefined;
  const topic = skill?.topic ?? values.topic ?? TOPICS[i % TOPICS.length];
  const rating = Number(values.rating) || RATINGS[Math.floor(i / (skills.length || TOPICS.length)) % RATINGS.length];
  const started = Date.now();
  try {
    const outcome = await buildProblem(topic, rating, { deadline: Date.now() + 300_000, tokens: 40_000 }, skill);
    tokens += outcome.tokens;
    const took = `${Math.round((Date.now() - started) / 1000)} s, ${outcome.tokens} tokens`;
    if (!outcome.problem) {
      failures += 1;
      console.log(`dropped  ${topic} ${rating}: ${outcome.reason} (${took})`);
      continue;
    }
    const { problem } = outcome;
    if (db) await storeProblem(db, problem, null);
    else console.log(`\n${problem.statement}\n\nInput: ${problem.inputFormat}\nOutput: ${problem.outputFormat}\n${JSON.stringify(problem.samples)}\n`);
    stored += 1;
    console.log(`${db ? "stored " : "passed "}  ${problem.title} [${topic} ${problem.rating}] ${problem.tests.length} tests (${took})`);
  } catch (error) {
    failures += 1;
    console.log(`failed   ${topic} ${rating}: ${error.message}`);
    await new Promise((resolve) => setTimeout(resolve, 20_000)); // providers may be resting
  }
}
console.log(`${stored} of ${count} ready, ${tokens} tokens.`);
