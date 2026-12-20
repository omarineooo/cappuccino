// node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";
import { detailsToClaim, justConfirmed, packSignupForm, passwordIsOurs } from "../src/lib/signup-key.ts";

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

test("details are claimed only by the student who typed them, on a stranger's sign-up", () => {
  const now = Date.parse("2026-12-19T12:00:00Z");
  const form = { email: "a@x.test", username: "sara_1", name: "سارة; =\"%" };
  const cookie = packSignupForm(form);
  const user = { email: "A@x.test", email_confirmed_at: "2026-12-19T11:59:50Z", user_metadata: { signup_key: "stranger" } };
  assert.doesNotMatch(cookie, /[;\s"]/, "safe inside a cookie");
  assert.deepEqual(detailsToClaim(user, "mine", cookie, now), form);
  assert.deepEqual(detailsToClaim(user, "mine", decodeURIComponent(cookie), now), form, "already decoded");
  assert.equal(detailsToClaim({ ...user, user_metadata: { signup_key: "mine" } }, "mine", cookie, now), null, "ordinary sign-up");
  assert.equal(detailsToClaim({ ...user, email: "b@x.test" }, "mine", cookie, now), null, "another student on the same computer");
  assert.equal(detailsToClaim({ ...user, email_confirmed_at: "2026-12-01T00:00:00Z" }, "mine", cookie, now), null, "old account");
  for (const bad of [undefined, "", "%", "[]", "[1,2,3]", "{}"]) assert.equal(detailsToClaim(user, "mine", bad, now), null);
});
