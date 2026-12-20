// node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";
import { FIELDS } from "../src/lib/data/fields.ts";
import { CATALOGUE } from "../src/lib/server/path/catalogue.ts";

const TOPICS = ["implementation", "math", "greedy", "strings", "sorting", "binary-search", "two-pointers", "dp", "graphs", "number-theory", "constructive", "data-structures"];
const ID = /^[a-z0-9-]{3,40}$/;
const SEARCH = /^[a-z0-9 +#.-]{3,60}$/;
const keys = FIELDS.flatMap((f) => f.focuses.map((x) => `${f.id}/${x.id}`));
const skills = Object.entries(CATALOGUE).flatMap(([key, c]) => c.skills.map((s) => ({ key, ...s })));
const filled = (l) => typeof l?.en === "string" && l.en.trim() !== "" && typeof l?.ar === "string" && l.ar.trim() !== "";

test("fields: the eight fields, unique ids, the required focuses", () => {
  assert.deepEqual(FIELDS.map((f) => f.id), ["security", "ai", "web", "networks", "games", "data", "embedded", "systems"]);
  assert.equal(new Set(FIELDS.map((f) => f.id)).size, FIELDS.length);
  for (const f of FIELDS) {
    assert.match(f.id, /^[a-z0-9-]{2,40}$/);
    assert.ok(filled(f.name) && filled(f.line), f.id);
    assert.ok(f.focuses.length >= 3 && f.focuses.length <= 4, `${f.id} has ${f.focuses.length} focuses`);
    assert.equal(new Set(f.focuses.map((x) => x.id)).size, f.focuses.length, f.id);
    for (const x of f.focuses) {
      assert.match(x.id, /^[a-z0-9-]{3,40}$/);
      assert.ok(filled(x.name), `${f.id}/${x.id}`);
    }
  }
  const ids = (field) => FIELDS.find((f) => f.id === field).focuses.map((x) => x.id);
  for (const need of ["reverse-engineering", "cryptography", "web-security", "forensics"]) assert.ok(ids("security").includes(need), need);
  assert.ok(ids("networks").includes("socket-programming"));
});

test("every focus has content and every entry has a focus", () => {
  assert.deepEqual(Object.keys(CATALOGUE).sort(), [...keys].sort());
});

test("each focus: 5 skills, 3 or 4 links, at least 3 topics", () => {
  for (const [key, c] of Object.entries(CATALOGUE)) {
    assert.equal(c.skills.length, 5, key);
    assert.ok(c.links.length >= 3 && c.links.length <= 4, `${key} has ${c.links.length} links`);
    assert.ok(new Set(c.skills.map((s) => s.topic)).size >= 3, `${key} needs 3 different topics`);
    assert.ok(c.links.some((l) => l.kind === "practice" || l.kind === "project"), `${key} needs a practice or project link`);
  }
});

test("skills: unique ids of the allowed shape, valid topics, both languages", () => {
  const seen = new Set();
  for (const s of skills) {
    assert.match(s.id, ID, s.id);
    assert.ok(!s.id.startsWith("own-"), s.id);
    assert.ok(!seen.has(s.id), `duplicate skill id ${s.id}`);
    seen.add(s.id);
    assert.ok(TOPICS.includes(s.topic), `${s.id}: topic ${s.topic}`);
    assert.notEqual(s.topic, "constructive", `${s.id}: constructive has many right answers`);
    assert.ok(filled(s.name), s.id);
    const words = s.name.en.trim().split(/\s+/).length;
    assert.ok(words >= 2 && words <= 6, `${s.id}: name has ${words} words`);
  }
});

test("skills: scenario length and search terms", () => {
  for (const s of skills) {
    assert.ok(s.scenario.length >= 120 && s.scenario.length <= 450, `${s.id}: scenario is ${s.scenario.length} chars`);
    assert.match(s.search, SEARCH, s.id);
    const words = s.search.trim().split(/\s+/).length;
    assert.ok(words >= 1 && words <= 4, `${s.id}: search has ${words} words`);
  }
});

test("links: https, titled, known kind, short note", () => {
  for (const [key, c] of Object.entries(CATALOGUE)) {
    const urls = new Set();
    for (const l of c.links) {
      assert.ok(l.title.trim() !== "", key);
      assert.ok(["read", "practice", "project"].includes(l.kind), `${key}: ${l.kind}`);
      assert.doesNotThrow(() => new URL(l.url), l.url);
      assert.equal(new URL(l.url).protocol, "https:", `${key}: ${l.url} must be https`);
      assert.ok(!urls.has(l.url), `${key}: duplicate ${l.url}`);
      urls.add(l.url);
      if (l.note !== undefined) assert.ok(l.note.trim() !== "" && l.note.length <= 90, `${key}: note of ${l.title}`);
    }
  }
});
