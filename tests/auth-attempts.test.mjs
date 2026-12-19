// node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";
import { authAttempt } from "../src/lib/server/auth-attempts.ts";

const from = (ip) => new Headers({ "x-forwarded-for": ip });
const REFUSED = { status: 403 };

test("refused sign-in checks stop at the limit, per address and per kind", () => {
  const bad = from("203.0.113.1");
  for (let i = 0; i < 20; i++) {
    const attempt = authAttempt(bad, "link");
    assert.equal(attempt.wait, 0);
    attempt.done(REFUSED);
  }
  assert.ok(authAttempt(bad, "link").wait > 0);
  assert.equal(authAttempt(bad, "code").wait, 0, "bad links do not block OAuth");
  assert.equal(authAttempt(from("203.0.113.2"), "link").wait, 0, "another address is free");
});

test("a whole lab signing in from one address is never limited", () => {
  for (let i = 0; i < 1000; i++) {
    const attempt = authAttempt(from("203.0.113.3"), "link");
    assert.equal(attempt.wait, 0);
    attempt.done(null);
  }
});

test("a Supabase outage does not count against anybody", () => {
  for (const status of [0, 429, 503]) {
    for (let i = 0; i < 50; i++) {
      const attempt = authAttempt(from("203.0.113.4"), "link");
      assert.equal(attempt.wait, 0);
      attempt.done({ status });
    }
  }
});

test("a parallel burst is counted before any answer arrives", () => {
  const passed = Array.from({ length: 200 }, () => authAttempt(from("203.0.113.5"), "link")).filter(({ wait }) => !wait);
  assert.equal(passed.length, 20);
});
