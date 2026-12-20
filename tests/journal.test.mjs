// node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";
import { STARTER } from "../src/components/solve/starter.ts";
import { answersMatch, applyOps, CHARS_PER_SECOND, containsAny, journalFault, newJournal, pickTraces, reopen } from "../src/lib/server/journal.ts";

const START = STARTER.python.length;
/** One edit per character, as an editor sends them. */
const typing = (text, at = START) => [...text].map((c, i) => [at + i, at + i, c]);
const SOLUTION = "n = int(input())\nprint(sum(int(x) for x in input().split()) * n + 12345 - 678 + 90 * n * n * n)\n".repeat(2);
const fresh = () => newJournal("python", 0);

test("code typed at human speed is proven", () => {
  let j = fresh();
  let now = 0;
  for (const op of typing(SOLUTION)) {
    now += 120;
    const r = applyOps(j, [op], now);
    assert.equal(r.wait, 0);
    j = r.journal;
  }
  assert.equal(journalFault(j, "python", STARTER.python + SOLUTION), null);
});

test("a pasted solution is never proven, whatever is done to it afterwards", () => {
  let j = applyOps(fresh(), [[START, START, SOLUTION]], 1e9).journal;
  assert.equal(journalFault(j, "python", STARTER.python + SOLUTION), "jump");
  // Delete it and undo.
  j = applyOps(j, [[START, START + SOLUTION.length, ""], [START, START, SOLUTION]], 2e9).journal;
  assert.equal(journalFault(j, "python", STARTER.python + SOLUTION), "jump");
  // Reset, then undo: the pasted text must not come back as "typed before".
  j = applyOps(j, [{ r: 1 }, [START, START, SOLUTION]], 3e9).journal;
  assert.equal(journalFault(j, "python", STARTER.python + SOLUTION), "jump");
  // Through another language and back.
  j = applyOps(j, [{ l: "cpp" }, { l: "python" }, [0, 0, ""]], 4e9).journal;
  assert.equal(journalFault(j, "python", j.texts.python), "jump");
  j = applyOps(j, [{ l: "cpp" }, { r: 1 }, { l: "python" }], 5e9).journal;
  assert.equal(journalFault(j, "python", j.texts.python), "jump");
});

test("a solution cut into small pieces has to wait like typing", () => {
  const pieces = [];
  for (let i = 0; i < SOLUTION.length; i += 40) pieces.push([START + i, START + i, SOLUTION.slice(i, i + 40)]);
  const r = applyOps(fresh(), pieces, 0);
  assert.ok(r.applied < pieces.length && r.wait > 0);
  assert.equal(journalFault(r.journal, "python", STARTER.python + SOLUTION), "mismatch");
  let { journal } = r;
  let done = r.applied;
  let now = 0;
  while (done < pieces.length) {
    now += 1000;
    const next = applyOps(journal, pieces.slice(done), now);
    journal = next.journal;
    done += next.applied;
  }
  const needed = (SOLUTION.replace(/\s/g, "").length - 30) / CHARS_PER_SECOND;
  assert.ok(now / 1000 >= needed, `${now / 1000}s for at least ${needed}s of typing`);
});

test("opening the page again gives no free typing", () => {
  let j = fresh();
  for (let i = 0; i < 50; i++) j = reopen(applyOps(j, typing("abcdefghij"), 0).journal, "python", i % 2 === 0);
  assert.ok(applyOps(j, typing("abcdefghij"), 0).wait > 0);
});

test("an old open page gives no unlimited typing", () => {
  const r = applyOps(fresh(), Array.from({ length: 20 }, () => [0, 0, "x".repeat(35)]), 1e12);
  assert.ok(r.wait > 0 && r.applied <= 9);
});

test("undo, moving and copying one's own lines is allowed", () => {
  const line = "total = sum(values[i] * weights[i] for i in range(n)) + sum(values[i] for i in range(n)) + offset\n";
  let j = fresh();
  let now = 0;
  for (const op of typing(line)) j = applyOps(j, [op], (now += 200)).journal;
  const text = STARTER.python + line;
  j = applyOps(j, [[START, text.length, ""]], now).journal; // delete the line
  j = applyOps(j, [[START, START, line]], now).journal; // undo
  j = applyOps(j, [[START, START, line]], now).journal; // copy the line down
  assert.equal(journalFault(j, "python", text + line), null);
});

test("edits that do not fit, and strange input, are refused", () => {
  for (const op of [[5, 2, "x"], [-1, 0, "x"], [0, 1e9, ""], [0, 0, 5], ["0", 0, "x"], { l: "brainfuck" }, { l: "__proto__" }, {}, null, "x", [0, 0, "x".repeat(65_000)]]) {
    assert.equal(applyOps(fresh(), [op], 0), null, JSON.stringify(op)?.slice(0, 40));
  }
  assert.equal(journalFault(null, "cpp", "x"), "none");
});

test("the heaviest batch is handled quickly", () => {
  let j = newJournal("cpp", 0);
  j.texts.cpp = "a".repeat(60_000);
  j.past = ["a".repeat(60_000), "a".repeat(60_000)];
  const started = performance.now();
  applyOps(j, Array.from({ length: 500 }, () => [0, 100, "a".repeat(99) + "b"]), 0);
  j = { ...j, broken: [] };
  applyOps(j, Array.from({ length: 500 }, () => [0, 100, "a".repeat(100)]), 0);
  assert.ok(performance.now() - started < 500, `${performance.now() - started}ms`);
});

test("the search finds what includes() finds", () => {
  const pick = (n, letters) => Array.from({ length: n }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
  for (let i = 0; i < 20_000; i++) {
    const letters = i % 2 ? "ab" : "a b\n";
    const texts = Array.from({ length: 1 + (i % 3) }, () => pick(Math.floor(Math.random() * 30), letters));
    const part = pick(Math.floor(Math.random() * 8), letters);
    assert.equal(containsAny(texts, part), texts.some((text) => text.includes(part)), JSON.stringify([texts, part]));
  }
});

test("no edits can make the search slow", () => {
  const typed = "x".repeat(41);
  const a = (n, c = " ") => c.repeat(n);
  // A long run before the only match, and the same for other repeating texts.
  const shapes = [1000, 3000, 7000, 14_000].flatMap((k) => [
    [a(63_900 - 41 - 2 * k) + a(k) + typed + a(k), a(k) + typed + a(k)],
    [a(63_000, "a"), a(k, "a") + "b" + a(k, "a")],
    [a(31_000, "ab"), "b" + a(k, "ab")],
    [a(21_000, "aab"), a(k, "aab") + "aaa"],
  ]);
  for (const [text, part] of shapes) {
    const j = { ...newJournal("cpp", 0), texts: { cpp: text }, past: [text, text] };
    const started = performance.now();
    for (let i = 0; i < 20; i++) applyOps(j, [[text.length - part.length, text.length, part]], 0);
    const took = performance.now() - started;
    assert.ok(took < 400, `${took}ms for ${part.length}`);
  }
});

test("questions use small inputs that the page does not print", () => {
  const runs = [{ input: "1 2", output: "3\n" }, { input: "2 3\n", output: "5" }, { input: "9".repeat(80), output: "1" }, { input: "7", output: "" }, { input: "1000000000000000000", output: "5" }, { input: "8 8", output: "16" }, { input: "4 4", output: "8" }, { input: "6 6", output: "12" }];
  for (let i = 0; i < 50; i++) {
    const picked = pickTraces(runs, ["1 2\n"], Math.random);
    assert.equal(new Set(picked.map((t) => t.input)).size, 3);
    assert.ok(picked.every((t) => ["2 3", "8 8", "4 4", "6 6"].includes(t.input)));
  }
  assert.deepEqual(pickTraces([], [], Math.random), []);
  const guessable = Array.from({ length: 9 }, (_, i) => ({ input: String(i), output: i % 2 ? "YES" : "NO" }));
  assert.equal(pickTraces(guessable, [], Math.random).length, 5);
});

test("every answer has to be right", () => {
  assert.ok(answersMatch(["YES", "1 2"], [" yes ", "1\n2"]));
  for (const given of [["YES"], ["YES", "1 3"], ["YES", "1 2", ""], "YES", null, [true, "1 2"], []]) assert.ok(!answersMatch(["YES", "1 2"], given));
});
