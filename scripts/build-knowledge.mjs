#!/usr/bin/env node
/**
 * Loads the cp-algorithms articles into Qdrant, as Barista's reference shelf.
 *
 *   git clone --depth 1 https://github.com/cp-algorithms/cp-algorithms
 *   QDRANT_URL=… QDRANT_ADMIN_KEY=… node scripts/build-knowledge.mjs cp-algorithms/src
 *
 * Search is BM25, computed inside Qdrant (1.15.2+): no embedding service, no key
 * and no student text leaves the server. The text is CC BY-SA 4.0, so every piece
 * keeps its title and link, and the site shows them under the answer.
 *
 * Use the admin key here only. The site gets a read-only key (QDRANT_API_KEY).
 * Running it again builds a new collection and then switches the alias to it.
 */
import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";

const ALIAS = "knowledge";
const MAX_CHARS = 1_100;
const SKIP = /^(index|navigation|preview|tags|contrib|code_of_conduct)\.md$|^(index_body|overrides|stylesheets|javascript|schedules|editor)\//;

const root = process.argv[2];
const base = process.env.QDRANT_URL?.trim().replace(/\/+$/, "");
if (!root || !base) throw new Error("Usage: QDRANT_URL=… node scripts/build-knowledge.mjs <cp-algorithms/src>");
const headers = { "content-type": "application/json", ...(process.env.QDRANT_ADMIN_KEY ? { "api-key": process.env.QDRANT_ADMIN_KEY } : {}) };

async function qdrant(method, path, body) {
  const response = await fetch(`${base}${path}`, { method, headers, body: body && JSON.stringify(body) });
  if (!response.ok) throw new Error(`Qdrant ${method} ${path}: HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
  return (await response.json()).result;
}

/** One piece per heading, split at paragraphs when a section is long. Code blocks stay whole or are cut. */
function pieces(markdown) {
  const text = markdown
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/<[^>]+>/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)(\{[^}]*\})?/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\{[.#:][^}]*\}/g, "");
  const title = /^# (.+)$/m.exec(text)?.[1].trim();
  if (!title) return [];
  const out = [];
  for (const section of text.split(/^(?=#{2,3} )/m)) {
    const heading = /^#{2,3} (.+)$/m.exec(section)?.[1].trim() ?? "";
    if (/practice problems|references|see also/i.test(heading)) continue;
    let piece = "";
    const push = () => {
      const body = piece.trim();
      if (body.length > 80) out.push({ title, heading, text: body.slice(0, MAX_CHARS) });
      piece = "";
    };
    for (const paragraph of section.replace(/^#{1,3} .+$/m, "").split(/\n\s*\n/)) {
      if (piece && piece.length + paragraph.length > MAX_CHARS) push();
      piece += `${paragraph}\n\n`;
    }
    push();
  }
  return out;
}

const files = (await readdir(root, { recursive: true })).filter((f) => f.endsWith(".md") && !SKIP.test(f)).sort();
const points = [];
for (const file of files) {
  const path = relative(".", file).replace(/\.md$/, ".html");
  for (const piece of pieces(await readFile(join(root, file), "utf8"))) points.push({ ...piece, url: `https://cp-algorithms.com/${path}` });
}
if (points.length < 100) throw new Error(`Only ${points.length} pieces found in ${root}: is this cp-algorithms/src?`);

const name = `${ALIAS}-${Date.now()}`;
await qdrant("PUT", `/collections/${name}`, {
  sparse_vectors: { title: { modifier: "idf" }, text: { modifier: "idf" } },
  on_disk_payload: true,
});
const bm25 = (text) => ({ text, model: "qdrant/bm25" });
for (let i = 0; i < points.length; i += 100) {
  await qdrant("PUT", `/collections/${name}/points?wait=true`, {
    points: points.slice(i, i + 100).map((p, k) => ({
      id: i + k + 1,
      vector: { title: bm25(`${p.title} ${p.heading}`), text: bm25(p.text) },
      payload: p,
    })),
  });
}
const old = (await qdrant("GET", "/aliases")).aliases.find((a) => a.alias_name === ALIAS)?.collection_name;
await qdrant("POST", "/collections/aliases", {
  actions: [...(old ? [{ delete_alias: { alias_name: ALIAS } }] : []), { create_alias: { alias_name: ALIAS, collection_name: name } }],
});
if (old) await qdrant("DELETE", `/collections/${old}`);
console.log(`${points.length} pieces from ${files.length} articles are searchable as "${ALIAS}".`);
