import type { JudgeService } from "../contracts";
import type { JudgeResult } from "@/lib/types";
import { sleep } from "@/lib/utils";

/**
 * DEMO JUDGE — does not run code.
 * It reads simple signals in the source so every verdict can be shown in the UI:
 *  - fewer than 25 meaningful characters   → Compilation error
 *  - "while(true)" / "for(;;)"             → Time limit exceeded
 *  - "/ 0" or "[-1]"                       → Runtime error
 *  - starter code untouched or "TODO"      → Wrong answer on test 1
 *  - problem.pitfall = overflow and no 64-bit type → Wrong answer on a later test
 *  - otherwise                             → Accepted
 * Replace with ../judge0.ts when the Judge0 server is ready.
 */

const TOTAL_TESTS = 24;

export const mockJudge: JudgeService = {
  async judge({ problem, code, language, mode }, onProgress) {
    const src = code.replace(/\s+/g, " ").trim();
    const total = mode === "samples" ? problem.samples.length : TOTAL_TESTS;
    const run = async (upTo: number) => {
      for (let i = 1; i <= upTo; i++) {
        onProgress?.(i, total);
        await sleep(mode === "samples" ? 260 : 90);
      }
    };
    const base = { totalTests: total, timeMs: 46, memoryKb: 3280 };

    await sleep(350); // queue + compile

    if (src.replace(/[^a-zA-Z0-9]/g, "").length < 25) {
      return { ...base, verdict: "compilation_error", passedTests: 0, compileOutput: "error: expected a complete program" } satisfies JudgeResult;
    }
    if (/while\s*\(\s*(true|1)\s*\)|for\s*\(\s*;\s*;\s*\)/.test(src)) {
      const at = Math.min(total, 6);
      await run(at);
      return { ...base, verdict: "time_limit", passedTests: at - 1, failedTest: at, timeMs: problem.timeLimitSec * 1000 + 1 };
    }
    if (/\/\s*0\b|\[\s*-1\s*\]/.test(src)) {
      await run(2);
      return { ...base, verdict: "runtime_error", passedTests: 1, failedTest: 2 };
    }
    if (/TODO/.test(src)) {
      await run(1);
      return { ...base, verdict: "wrong_answer", passedTests: 0, failedTest: 1 };
    }
    const has64 = language === "python" || /long long|int64|\blong\b|BigInt|uint64/.test(src);
    if (mode === "full" && problem.pitfall === "overflow" && !has64) {
      const at = Math.min(total, 9);
      await run(at);
      return { ...base, verdict: "wrong_answer", passedTests: at - 1, failedTest: at };
    }
    await run(total);
    return { ...base, verdict: "accepted", passedTests: total, timeMs: 31 + (src.length % 40) };
  },
};
