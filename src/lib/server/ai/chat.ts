import { TOPICS } from "@/lib/data/topics";
import { DEFAULT_LANGUAGE_IDS } from "../judge0.ts";
import type { Language } from "@/lib/types";
import { asInt, asObject, asText, type Raw } from "./parse.ts";
import type { AiMessage } from "./providers.ts";
import { tutor } from "./skills.ts";

const TOPIC_IDS = new Set<string>(TOPICS.map((t) => t.id));
const VERDICTS = new Set(["accepted", "wrong_answer", "time_limit", "memory_limit", "runtime_error", "compilation_error"]);

/**
 * Builds the conversation from known fields only: every one is type-checked and
 * clipped. "system" is ours alone. What the browser says about the page is a user
 * message, because a student can write anything there. Null without a question.
 */
export interface Chat {
  /** Our instructions, and the page when there is one. */
  opening: AiMessage[];
  turns: AiMessage[];
  /** What the student wrote last, for the filter and the search. */
  asked: string;
}

export function chatMessages(body: Raw): Chat | null {
  const problem = asObject(body.problem);
  const result = asObject(body.result);
  const sample = asObject(Array.isArray(problem.samples) ? problem.samples[0] : undefined);
  const tags = (Array.isArray(problem.tags) ? problem.tags : []).filter((tag) => TOPIC_IDS.has(String(tag))).slice(0, 12);
  const facts: string[] = [];

  const title = asText(problem.title, 200);
  if (title) {
    facts.push(`Problem: ${title} (rating ${asInt(problem.rating, 0, 0, 4000)}${tags.length ? `, tags: ${tags.join(", ")}` : ""}).`);
    facts.push(`Statement: ${asText(problem.statement, 2500) ?? ""}`);
    const input = asText(problem.inputFormat, 500);
    const output = asText(problem.outputFormat, 400);
    if (input) facts.push(`Input: ${input}`);
    if (output) facts.push(`Output: ${output}`);
    const given = asText(sample.input, 400);
    const expected = asText(sample.output, 400);
    if (expected) facts.push(`First sample input: ${given ?? ""} → expected output: ${expected}`);
  }
  const code = asText(body.code, 3500);
  if (code) facts.push(`The student's current code:\n\`\`\`\n${code}\n\`\`\``);
  const verdict = VERDICTS.has(String(result.verdict)) ? String(result.verdict) : undefined;
  if (verdict) {
    const failed = asInt(result.failedTest, 0, 0, 100_000);
    facts.push(
      `Last run: ${verdict}, ${asInt(result.passedTests, 0, 0, 100_000)}/${asInt(result.totalTests, 0, 0, 100_000)} tests passed${failed ? `, stopped at test ${failed}` : ""}.`,
    );
    const compiler = asText(result.compileOutput, 600);
    if (compiler) facts.push(`Compiler said: ${compiler}`);
  }

  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .slice(-12)
    .map(asObject)
    .flatMap((m): AiMessage[] => {
      const content = asText(m.content, 2000);
      return content && (m.role === "user" || m.role === "assistant") ? [{ role: m.role, content }] : [];
    });
  if (!messages.some((m) => m.role === "user")) return null;

  const language = typeof body.language === "string" && Object.hasOwn(DEFAULT_LANGUAGE_IDS, body.language) ? (body.language as Language) : undefined;
  const opening: AiMessage[] = [
    { role: "system", content: tutor({ verdict, language, locale: body.locale === "ar" ? "ar" : "en", hasProblem: facts.length > 0 }) },
    ...(facts.length ? [{ role: "user" as const, content: `<context>\n${facts.join("\n").replace(/<\s*\/?\s*context\s*>/gi, "")}\n</context>` }] : []),
  ];
  // The last three turns, so that a request split over two messages is seen whole.
  const asked = messages.filter((m) => m.role === "user").slice(-3).map((m) => m.content).join("\n").slice(-3000);
  return { opening, turns: messages, asked };
}
