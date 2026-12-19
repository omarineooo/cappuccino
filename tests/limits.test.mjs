// Needs Node 22.18+ (runs the .ts file directly).
import assert from "node:assert/strict";
import test from "node:test";
import { clientIp, rateLimit, readJson } from "../src/lib/server/limits.ts";

test("rateLimit blocks past the limit and recovers after the window", () => {
  assert.equal(rateLimit("a", 2, 1000, 0), 0);
  assert.equal(rateLimit("a", 2, 1000, 10), 0);
  assert.equal(rateLimit("a", 2, 1000, 20), 1);
  assert.equal(rateLimit("b", 2, 1000, 20), 0, "keys are independent");
  assert.equal(rateLimit("a", 2, 1000, 1001), 0);
});

test("clientIp ignores what the client wrote and rejects non-addresses", () => {
  const ip = (value, hops) => clientIp(new Headers(value ? { "x-forwarded-for": value } : {}), hops);
  assert.equal(ip("1.1.1.1, 203.0.113.9", 1), "203.0.113.9");
  assert.equal(ip("9.9.9.9, 203.0.113.9, 10.0.0.1", 2), "203.0.113.9");
  assert.equal(ip("not-an-ip", 1), null);
  assert.equal(ip("", 1), null);
});

const post = (body, type = "application/json") =>
  new Request("http://x/", { method: "POST", body, headers: { "content-type": type } });

test("readJson enforces type, size and syntax", async () => {
  assert.deepEqual(await readJson(post('{"a":1}'), 100), { ok: true, value: { a: 1 } });
  assert.equal((await readJson(post("{}", "text/plain"), 100)).status, 415);
  assert.equal((await readJson(post(JSON.stringify("x".repeat(200))), 100)).status, 413);
  assert.equal((await readJson(post("{oops"), 100)).status, 400);
});
