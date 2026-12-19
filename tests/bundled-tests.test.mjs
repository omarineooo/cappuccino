import assert from "node:assert/strict";
import { test } from "node:test";
import { PROBLEMS } from "../src/lib/data/problems.ts";
import { bundledTests } from "../src/lib/server/bundled-tests.ts";

test("every bundled problem has hidden tests, and its printed samples are right", () => {
  for (const problem of PROBLEMS) {
    const tests = bundledTests(problem.id);
    assert.ok(tests.length >= 9, `${problem.id} has ${tests.length} tests`);
    for (const t of tests) {
      assert.ok(t.output.length > 0 && t.output.length < 1_000_000, problem.id);
      assert.ok(!/NaN|Infinity|undefined/.test(t.output), problem.id);
      if (t.check) assert.ok(t.check(t.output), `${problem.id}: ${t.input.slice(0, 40)}`);
    }
    for (const s of problem.samples) assert.equal(tests.find((t) => t.input === s.input)?.output, s.output, `${problem.id} sample`);
  }
  assert.deepEqual(bundledTests("constructor"), []);
});

test("a problem with many answers accepts any valid one", () => {
  const five = bundledTests("cf-1400-b").find((t) => t.input === "5");
  assert.ok(five.check("1 3 5 2 4"));
  for (const bad of ["", "1 2 3 4 5", "2 4 1 3", "2 4 1 3 3", "2 4 1 3 6", "NO SOLUTION"]) assert.ok(!five.check(bad), bad);
});
