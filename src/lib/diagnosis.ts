import type { Diagnosis, JudgeResult, Problem } from "@/lib/types";

/**
 * Turns a judge verdict into the most likely kind of mistake.
 * The judge never shows hidden test content, so this is a heuristic.
 * When the AI service is connected, it refines this using the user's code.
 */
export function diagnose(result: JudgeResult, problem?: Pick<Problem, "pitfall">): Diagnosis | undefined {
  switch (result.verdict) {
    case "accepted":
      return undefined;
    case "compilation_error":
      return { kind: "syntax", confidence: "likely" };
    case "time_limit":
    case "memory_limit":
      return { kind: "complexity", confidence: "likely" };
    case "runtime_error":
      return { kind: "bounds", confidence: "likely" };
    case "wrong_answer": {
      const failed = result.failedTest ?? 1;
      if (failed <= 1) return { kind: "understanding", confidence: "likely" };
      if (problem?.pitfall === "overflow") return { kind: "overflow", confidence: "likely" };
      return { kind: "edge_cases", confidence: "possible" };
    }
  }
}
