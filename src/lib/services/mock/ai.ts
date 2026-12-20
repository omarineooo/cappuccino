import type { AiService } from "../contracts";
import type { Problem, TopicId } from "@/lib/types";
import { sleep, uid } from "@/lib/utils";
import { requestHint } from "../hints";

/**
 * DEMO BARISTA — no model is called.
 * generateProblem() fills a template per topic.
 * chat() streams canned answers picked from the question.
 * Replace with a real implementation in ../ai.ts (server route + LLM API).
 */

const TEMPLATES: Partial<Record<TopicId, (r: number) => Omit<Problem, "id" | "source" | "rating" | "tags">>> = {
  greedy: (r) => ({
    title: "Morning Rush",
    timeLimitSec: 1,
    memoryLimitMb: 256,
    statement: `There are n customers and each one leaves after d_i minutes. Making one drink takes exactly 1 minute. Serve as many customers as possible before they leave.`,
    inputFormat: `First line n (1 ≤ n ≤ ${r >= 1200 ? "2·10^5" : "1000"}). Second line n integers d_i.`,
    outputFormat: "Print the maximum number of customers served.",
    samples: [{ input: "4\n1 1 2 3", output: "3" }],
    steps: {
      hint: "Who should you serve first: the patient customer or the one about to leave?",
      idea: "Sort by deadline and serve a customer if the current time is before their deadline.",
      approach: "Sort + one pass: O(n log n).",
    },
    pitfall: "edge",
  }),
  dp: () => ({
    title: "Loyalty Points",
    timeLimitSec: 1,
    memoryLimitMb: 256,
    statement:
      "Each day you can buy a drink worth p_i points, but you cannot buy on two consecutive days. Maximize the total points.",
    inputFormat: "First line n (1 ≤ n ≤ 2·10^5). Second line n integers p_i (≤ 10^9).",
    outputFormat: "Print the maximum total.",
    samples: [{ input: "5\n2 7 9 3 1", output: "12" }],
    steps: {
      hint: "For each day, you either buy or skip.",
      idea: "best[i] = max(best[i−1], best[i−2] + p_i).",
      approach: "O(n) with 64-bit totals.",
    },
    pitfall: "overflow",
  }),
  "binary-search": () => ({
    title: "Grinder Speed",
    timeLimitSec: 1,
    memoryLimitMb: 256,
    statement:
      "You have n bags of beans with sizes a_i and h hours. With speed k, a bag of size a takes ceil(a/k) hours. Find the smallest k that grinds everything in time.",
    inputFormat: "First line n and h. Second line n sizes (≤ 10^9).",
    outputFormat: "Print the smallest k.",
    samples: [{ input: "4 8\n3 6 7 11", output: "4" }],
    steps: {
      hint: "If speed k works, every faster speed works too.",
      idea: "Binary search on k from 1 to max(a_i).",
      approach: "O(n log max a). Sum the hours in 64-bit.",
    },
    pitfall: "overflow",
  }),
};

const fallback = TEMPLATES.greedy!;

export const mockAi: AiService = {
  async generateProblem({ topic, rating }, onStage) {
    for (let s = 0; s < 4; s++) {
      onStage?.(s);
      await sleep(700);
    }
    const make = TEMPLATES[topic] ?? fallback;
    return {
      id: uid("brew").replace("_", "-"), // the judge accepts "brew-" ids
      source: "barista",
      rating,
      tags: [topic],
      createdAt: new Date().toISOString(),
      ...make(rating),
    };
  },

  /**
   * No model is connected in this build, so Barista says exactly that instead of
   * inventing advice. The live implementation is ../ai.ts: setting AI_API_KEY
   * switches the switchboard over to it with no other change.
   */
  async *chat(ctx) {
    const answer =
      ctx.locale === "ar"
        ? "لسه مفيش موديل متوصل بالـ Barista، فمش هقدر أجاوبك على السؤال ده بجدية. اللي شغال دلوقتي وحقيقي: نص المسألة، الأمثلة، والمصحح. أول ما الموديل يتوصل هقدر أشوف كودك والمسألة وأساعدك خطوة بخطوة."
        : "Barista's model is not connected yet, so I can't answer this one for real. What is real right now: the statement, the samples and the judge. Once the model is connected I'll have your code and the problem in front of me and can help step by step.";

    await sleep(320);
    for (const word of answer.split(/(\s+)/)) {
      if (word.trim()) await sleep(18);
      yield word;
    }
  },
  async hint(problem, level) {
    const own = [problem.steps.hint, problem.steps.idea, problem.steps.approach][level - 1];
    if (own) {
      await sleep(300);
      return own;
    }
    // An archive problem from Supabase: the database no longer lets a browser select
    // `steps`, so the server sends the one hint the student may see (and counts it).
    return requestHint(problem.id, level);
  },

  async plan() {
    return null;
  },
};
