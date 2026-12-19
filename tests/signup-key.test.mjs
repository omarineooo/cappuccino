// node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";
import { justConfirmed, passwordIsOurs } from "../src/lib/signup-key.ts";

test("a password is ours only when this browser made the first sign-up", () => {
  assert.ok(passwordIsOurs({ signup_key: "k" }, "k"));
  assert.ok(!passwordIsOurs({ signup_key: "stranger" }, "k"));
  assert.ok(!passwordIsOurs({}, "k"));
  assert.ok(!passwordIsOurs(undefined, undefined), "no key on either side proves nothing");
  assert.ok(!passwordIsOurs({ signup_key: "" }, ""));
});

test("only a fresh confirmation counts, so an old account keeps its password", () => {
  const now = Date.parse("2026-12-19T12:00:00Z");
  assert.ok(justConfirmed("2026-12-19T11:59:30Z", now));
  assert.ok(!justConfirmed("2026-12-19T11:00:00Z", now));
  assert.ok(!justConfirmed(undefined, now));
});
