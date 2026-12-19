// node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";
import { outputMatches } from "../src/lib/server/judge0.ts";

test("outputMatches ignores trailing spaces, tabs and line-end differences", () => {
  assert.ok(outputMatches("5", "5"));
  assert.ok(outputMatches("5   \n", "5"));
  assert.ok(outputMatches("5\t\n", "5\n"));
  assert.ok(outputMatches("1 2 3   ", "1 2 3"));
  assert.ok(outputMatches("a  \nb\t\n", "a\nb"));
  assert.ok(outputMatches("hello\r\nworld", "hello\nworld"));
  // Leading and trailing blank lines are trimmed off the whole output.
  assert.ok(outputMatches("\n\n5\n\n", "5"));
});

test("outputMatches still distinguishes real differences", () => {
  assert.ok(!outputMatches("5", "6"));
  assert.ok(!outputMatches("1 2", "1  2"), "interior spaces matter");
  assert.ok(!outputMatches("a\nb", "a\nc"));
  assert.ok(!outputMatches("", "5"));
  assert.ok(!outputMatches("5", ""), "empty expected never matches");
});

test("outputMatches stays linear on a huge padded line (no quadratic backtracking)", () => {
  // A run of spaces/newlines that does not reach the true end is the worst case
  // for an anchored regex. One submission like this must not freeze the server.
  // (Trailing whitespace is tolerated, so these do compare equal — the point of
  //  the test is that the answer comes back fast, not in seconds.)
  const started = performance.now();
  assert.ok(outputMatches("X" + " ".repeat(400_000) + "\f", "X"));
  assert.ok(outputMatches("5" + "\n".repeat(400_000) + "\f", "5"));
  const ms = performance.now() - started;
  assert.ok(ms < 250, `normalizing 400k chars took ${ms.toFixed(0)}ms`);
});
