import type { AiService } from "../contracts";
import type { Problem, TopicId } from "@/lib/types";
import { sleep, uid } from "@/lib/utils";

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
      id: uid("brew"),
      source: "barista",
      rating,
      tags: [topic],
      createdAt: new Date().toISOString(),
      ...make(rating),
    };
  },

  async *chat(ctx, history) {
    const last = history[history.length - 1]?.content.toLowerCase() ?? "";
    const ar = ctx.locale === "ar";
    let answer: string;

    if (/learn|study|master|اتعلم|أتعلم|اذاكر|أذاكر|أتقن|اتقن/.test(last)) {
      answer = ar
        ? "عشان تتقن الجزء ده: ابدأ بمسألتين سهلين من نفس الموضوع، وبعدين جرّب تكتب الحل من غير ما تبص على الشرح، وراجع الحالات الحدّية (أصغر وأكبر قيمة) قبل ما تبعت. ولو حابب أولّدلك مسألة تدريب في Barista قولّي."
        : "To master this: solve two easier problems on the same topic, then rewrite the solution without looking at the idea, and always test the smallest and largest inputs before submitting. Want me to brew a practice problem in Barista?";
    } else if (/hint|تلميح|ساعدني/.test(last)) {
      answer = ctx.problem?.steps.hint ?? (ar ? "ابدأ بأصغر حالة ممكنة وجرّبها بإيدك." : "Start with the smallest possible input and solve it by hand.");
    } else if (ctx.result && ctx.result.verdict !== "accepted") {
      const t = ctx.result.failedTest;
      answer = ar
        ? `الحل وقف عند الاختبار ${t ?? 1}. ده معناه إن الفكرة غالبًا صح للحالات البسيطة، بس فيه حالة مش متغطية. راجع حدود المدخلات في المسألة، وجرّب أكبر قيمة ممكنة على الورق. لو فيه مجموع أو ضرب، اتأكد إنك مستخدم long long.`
        : `Your solution stopped at test ${t ?? 1}. The idea likely works for small cases, but one case is not covered. Re-read the input limits and try the largest values on paper. If you add or multiply large numbers, use long long.`;
    } else {
      answer = ar
        ? "سؤال كويس. قسّم المسألة لخطوات: اقرا المدخلات، حدد اللي محتاج تحسبه، وبعدين فكّر في أبسط طريقة صح قبل الأسرع."
        : "Good question. Break it down: read the input, name what you need to compute, then find the simplest correct method before the fastest one.";
    }

    await sleep(380);
    const words = answer.split(/(\s+)/);
    for (const w of words) {
      await sleep(w.trim() ? 28 : 0);
      yield w;
    }
  },
};
