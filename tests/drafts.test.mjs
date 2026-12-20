// node --test tests/
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { claimDrafts, clearDrafts, readCode, readVerdict, writeCode, writeVerdict } from "../src/lib/storage/drafts.ts";

class FakeStorage {
  getItem(key) {
    return Object.hasOwn(this, key) ? this[key] : null;
  }
  setItem(key, value) {
    this[key] = String(value);
  }
  removeItem(key) {
    delete this[key];
  }
}

const verdict = { verdict: "accepted", passedTests: 1, totalTests: 1, timeMs: 1, memoryKb: 1, language: "cpp", at: "2026-12-19" };

beforeEach(() => {
  globalThis.window = { localStorage: new FakeStorage() };
});

test("signing out leaves no code, verdict or open-solve marker, and keeps settings", () => {
  claimDrafts("a");
  writeCode("p", "cpp", "secret");
  writeVerdict("p", verdict);
  window.localStorage.setItem("cappuccino.draft.p.cpp", "old secret");
  window.localStorage.setItem("cappuccino.solving", "{}");
  window.localStorage.setItem("cappuccino.locale", "ar");
  clearDrafts();
  assert.deepEqual(Object.keys(window.localStorage), ["cappuccino.locale"]);
});

test("another account never inherits drafts, even when the first session only expired", () => {
  claimDrafts("a");
  writeCode("p", "cpp", "secret");
  writeVerdict("p", verdict);
  claimDrafts("b");
  assert.equal(readCode("p", "cpp"), null);
  assert.equal(readVerdict("p"), null);
});

test("the same account keeps its drafts", () => {
  claimDrafts("a");
  writeCode("p", "cpp", "mine");
  claimDrafts("a");
  assert.equal(readCode("p", "cpp"), "mine");
});
