// Needs Node 22.18+ (runs the .ts file directly).
import assert from "node:assert/strict";
import test from "node:test";
import { clientIp, ipKey, rateLimit, readJson } from "../src/lib/server/limits.ts";

test("rateLimit blocks past the limit and recovers after the window", () => {
  assert.equal(rateLimit("a", 2, 1000, 0), 0);
  assert.equal(rateLimit("a", 2, 1000, 10), 0);
  assert.equal(rateLimit("a", 2, 1000, 20), 1);
  assert.equal(rateLimit("b", 2, 1000, 20), 0, "keys are independent");
  assert.equal(rateLimit("a", 2, 1000, 1001), 0);
});

test("filling one key family does not reset another", () => {
  rateLimit("ai:user", 1, 1e9, 0);
  for (let i = 0; i < 20_050; i++) rateLimit(`cf:${i}`, 1, 1000, 0);
  assert.ok(rateLimit("ai:user", 1, 1e9, 1) > 0);
});

test("ipKey groups an IPv6 /64 and leaves IPv4 alone", () => {
  assert.equal(ipKey("203.0.113.9"), "203.0.113.9");
  assert.equal(ipKey("::ffff:203.0.113.9"), "203.0.113.9");
  assert.equal(ipKey("2001:db8::1"), ipKey("2001:0DB8:0:0:ffff::2"));
  assert.notEqual(ipKey("2001:db8:0:1::1"), ipKey("2001:db8:0:2::1"));
  assert.equal(ipKey(null), "unknown");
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
