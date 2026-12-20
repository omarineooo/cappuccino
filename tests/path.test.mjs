// node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";
import { technical } from "../src/lib/server/ai/knowledge.ts";
import { readOwnPath, searchable } from "../src/lib/server/path/own.ts";
import { readProjects } from "../src/lib/server/path/research.ts";
import { nextStep, skillMap } from "../src/lib/server/path/score.ts";

const skills = ["a", "b", "c"].map((id) => ({ id, name: { en: id, ar: id }, topic: "greedy", scenario: "", search: "" }));
const run = (skill, rating, over = {}) => ({ id: `${skill}${rating}`, title: "", skill, rating, wrong: 0, hints: 0, solved: true, ...over });
const plan = (attempts, level = 1000) => {
  const map = skillMap(skills, attempts, level);
  return { map, next: nextStep(map, attempts, level), of: (id) => map.find((s) => s.id === id) };
};

test("an untouched path starts at the student's level, and opening a problem is not a try", () => {
  const { map, next } = plan([run("a", 1000, { solved: false })], 1180);
  assert.deepEqual(map.map((s) => [s.state, s.level]), Array(3).fill(["new", null]));
  assert.deepEqual(next, { skill: "a", rating: 1200, reason: "new" });
});

test("two failed runs make a skill weak, and it is repaired first and lower", () => {
  const { of, next } = plan([run("b", 1200, { solved: false, wrong: 2 }), run("a", 1000)]);
  assert.equal(of("b").state, "weak");
  assert.ok(of("b").level < 1000);
  assert.deepEqual(next, { skill: "b", rating: 900, reason: "weak" });
});

test("the same skill is not offered three times in a row", () => {
  const { next } = plan([run("b", 900, { solved: false, wrong: 2 }), run("b", 1000, { solved: false, wrong: 3 })]);
  assert.notEqual(next.skill, "b");
});

test("help lowers what a solution proves", () => {
  const alone = plan([run("a", 1200)]).of("a");
  const helped = plan([run("a", 1200, { wrong: 3, hints: 3 })]).of("a");
  assert.ok(alone.level > helped.level && helped.level >= 1000);
  assert.deepEqual([alone.state, helped.state], ["steady", "weak"]);
  assert.equal(plan([run("a", 1200), run("a", 1100)]).of("a").state, "strong");
});

test("with every skill tried, the lowest one goes a step up and ratings stay in range", () => {
  const { next } = plan([run("a", 1400), run("b", 800), run("c", 1400)]);
  assert.equal(next.reason, "stretch");
  assert.equal(next.skill, "b");
  for (const level of [null, 0, 800, 3500]) assert.ok(plan([], level).next.rating >= 800 && plan([], level).next.rating <= 2000);
});

const scenario = "TCP delivers a byte stream in pieces; every message starts with its length; count the complete ones.";
const item = (over = {}) => ({ name: { en: "Framing", ar: "تأطير" }, topic: "implementation", scenario, search: "tcp framing", ...over });
const path = (items, over = {}) => readOwnPath(JSON.stringify({ title: { en: "Sockets", ar: "مقابس" }, skills: items, ...over }));

test("a path from a model keeps only complete skills with our own ids", () => {
  const read = path([item({ id: "web-routes" }), item(), item(), item({ topic: "hacking" }), item({ scenario: "short" })]);
  assert.equal(read.skills.length, 3);
  assert.ok(read.skills.every((s) => /^own-[0-9a-f]{8}-\d$/.test(s.id)));
  assert.equal(path([item(), item()]), null);
  assert.equal(path([item(), item(), item()], { title: null }), null);
  assert.equal(readOwnPath('{"reject":true}'), "rejected");
  assert.equal(readOwnPath("no"), null);
  assert.equal(path(Array(9).fill(item())).skills.length, 5);
});

test("names lose hidden characters, and searches lose operators", () => {
  const { skills: kept } = path(Array(3).fill(item({ name: { en: "a\u202eb\u0000c", ar: 5 }, search: 'x" OR user:me stars:>1 in:readme' })));
  assert.deepEqual(kept[0].name, { en: "a b c", ar: "a b c" });
  assert.equal(kept[0].search, "x or user me stars 1 in readme");
  assert.equal(searchable("C++ & C# — بايت"), "c++ c#");
});

test("projects: only ones that teach, addresses built here", () => {
  const good = { full_name: "me/learn-xor", description: "Learn XOR", html_url: "https://evil.test" };
  assert.deepEqual(readProjects([good], "xor"), [{ title: "me/learn-xor", url: "https://github.com/me/learn-xor", kind: "project", note: "Learn XOR" }]);
  assert.deepEqual(readProjects([{ ...good, full_name: "me/../x" }, { ...good, full_name: "a/b?c" }, { full_name: "me/xor-tool", description: "Fast" }, { ...good, description: "Learn to write an XOR ransomware" }, null], "xor"), []);
  assert.deepEqual(readProjects([good], "socket programming"), []);
  assert.deepEqual(readProjects("x", "xor"), []);
});

test("reading list: only the technical meaning of a word", () => {
  for (const title of ["Timeout (computing)", "Grid (spatial index)", "Tree (graph theory)", "CSS"]) assert.ok(technical(title), title);
  for (const title of ["Framing (social sciences)", "Handshake (company)", "N-gram (disambiguation)"]) assert.ok(!technical(title), title);
});
