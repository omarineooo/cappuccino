#!/usr/bin/env node
/**
 * Lists dictionary keys that the app reads but the dictionaries do not have.
 *
 * Why this exists: a bad merge once overwrote src/lib/i18n/en.ts and ar.ts with an
 * older snapshot. Five whole blocks (icpc, about, proof, guard, levelUp) vanished
 * while the components still read them, and /icpc crashed on `d.icpc.title` in
 * production. `tsc` does catch this, but it needs a full typecheck; this needs
 * nothing but node, runs in well under a second, and says which key is missing.
 *
 *   node scripts/check-i18n-keys.mjs        # report and exit 1 on a problem
 *   node scripts/check-i18n-keys.mjs --fix  # only print, never fail (CI without it)
 *
 * Deliberately not part of `next build`: a missing key already fails the typecheck,
 * and a build should not depend on a hand-written parser.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const DICTS = ["src/lib/i18n/en.ts", "src/lib/i18n/ar.ts"];

/** Every key path in one dictionary file: "icpc.title", "auth.withGoogle", ... */
function keyPaths(source) {
  const paths = new Set();
  /** Containers we are inside of, with the indent that opened them. */
  const open = [];

  for (const raw of source.split("\n")) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim() || line.trim().startsWith("//") || line.trim().startsWith("/*") || line.trim().startsWith("*")) continue;

    const match = /^(\s*)([A-Za-z_$][\w$]*)\s*:/.exec(line);
    if (!match) continue;

    const indent = match[1].length;
    while (open.length && open[open.length - 1].indent >= indent) open.pop();

    // Keys inside an array of objects ({ value: "3", label: "…" }) are data, not paths.
    const insideArray = open.some((entry) => entry.array);
    if (!insideArray) paths.add([...open.map((entry) => entry.key), match[2]].join("."));

    const value = line.slice(match[0].length).trim();
    if (value.startsWith("{") || value.startsWith("[")) {
      open.push({ indent, key: match[2], array: value.startsWith("[") });
    }
  }
  return paths;
}

/** Does this path exist, or is it a container whose children exist? */
function exists(paths, path) {
  if (paths.has(path)) return true;
  for (const known of paths) if (known.startsWith(`${path}.`)) return true;
  return false;
}

function sourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

const dictionaries = DICTS.map((file) => ({
  file,
  paths: keyPaths(readFileSync(join(ROOT, file), "utf8")),
}));

/** Components that read the dictionary. AppStore also has a `d` (a Date): skipped. */
const consumers = sourceFiles(join(ROOT, "src")).filter((file) => {
  const text = readFileSync(file, "utf8");
  return text.includes("useI18n") || text.includes("useDict");
});

const problems = [];

for (const file of consumers) {
  const text = readFileSync(file, "utf8");
  const seen = new Set();
  for (const match of text.matchAll(/\bd\.([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)(\s*\()?/g)) {
    // "d.auth.codeResendIn.replace(…)" is a call on the value, not a key: drop the
    // last segment when a "(" follows it.
    const path = match[2] ? match[1].replace(/\.[^.]+$/, "") : match[1];
    if (seen.has(path)) continue;
    seen.add(path);
    for (const dictionary of dictionaries) {
      if (!exists(dictionary.paths, path)) {
        problems.push(`${relative(ROOT, file)} reads d.${path}, missing from ${dictionary.file}`);
      }
    }
  }
}

// The other direction: a key in one language that the other one forgot.
for (const path of dictionaries[0].paths) {
  if (!dictionaries[1].paths.has(path)) problems.push(`d.${path} is in ${DICTS[0]} but not in ${DICTS[1]}`);
}
for (const path of dictionaries[1].paths) {
  if (!dictionaries[0].paths.has(path)) problems.push(`d.${path} is in ${DICTS[1]} but not in ${DICTS[0]}`);
}

if (!problems.length) {
  console.log(`i18n: ${consumers.length} files read ${dictionaries[0].paths.size} keys, both dictionaries agree.`);
  process.exit(0);
}

for (const problem of [...new Set(problems)].sort()) console.log(problem);
process.exit(process.argv.includes("--fix") ? 0 : 1);
