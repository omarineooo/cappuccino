import assert from "node:assert/strict";
import test from "node:test";
import { isVerifierCookie, safeNext } from "../src/lib/server/safe-next.ts";

test("sign-in never sends anybody to another site", () => {
  for (const evil of ["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "/.//evil.com", "/..//evil.com", "https://evil.com", "javascript:alert(1)", "evil", "", null]) {
    assert.equal(safeNext(evil), "/dashboard", JSON.stringify(evil));
  }
  assert.equal(safeNext("/problems/cf-800-a?tab=1#x"), "/problems/cf-800-a?tab=1#x");
  assert.equal(safeNext("/a\r\nset-cookie: x=1"), "/aset-cookie:%20x=1");
});

test("an emailed token is accepted only where a sign-in was started", () => {
  for (const name of ["sb-abc-auth-token-code-verifier", "sb-abc-auth-token-code-verifier.0", "sb-abc-auth-token-flow-4aeb-code-verifier"]) {
    assert.ok(isVerifierCookie(name), name);
  }
  for (const name of ["sb-abc-auth-token", "sb-abc-auth-token.0", "code-verifier", "x-sb-abc-auth-token-code-verifier"]) {
    assert.ok(!isVerifierCookie(name), name);
  }
});
