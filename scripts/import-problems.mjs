#!/usr/bin/env node
/**
 * scripts/import-problems.mjs
 *
 * One-shot importer: pulls real Codeforces problems (statement, samples, hidden
 * tests) from the open-r1/codeforces dataset and writes them into Supabase
 * (public.problems + public.problem_tests).
 *
 *   node scripts/import-problems.mjs                 # everything that fits
 *   node scripts/import-problems.mjs --limit 50      # quick test
 *   node scripts/import-problems.mjs --dry-run       # fetch + map, write nothing
 *   node scripts/import-problems.mjs --max-bytes 200000000
 *   node scripts/import-problems.mjs --from-rating 1400          # resume upward
 *   node scripts/import-problems.mjs --max-test-bytes 2000000    # per-test cap
 *   node scripts/import-problems.mjs --clean-empty-tests         # repair stored rows
 *
 * Plain Node (18+), no dependencies: it talks to Supabase's REST API with fetch.
 *
 * Re-running is safe: problems are upserted by id and a problem's tests are
 * replaced as a unit.
 *
 * A test row is only stored when it has an expected output: a test with an empty
 * one can only ever "pass", because a program that prints nothing matches it.
 * --clean-empty-tests deletes the rows already stored that way.
 *
 * No single bad row can end a run. A test row bigger than --max-test-bytes
 * (default 1.5 MB) is dropped and logged; a problem whose tests keep failing is
 * recorded and skipped; a problem row that PostgREST rejects is skipped and
 * counted. The run always finishes with the list of problems that ended up with
 * no hidden tests, because those are the ones that will judge on samples only.
 *
 * Env (from the environment or .env.local):
 *   SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY   (server-only key; never commit it)
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------
const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const next = argv[i + 1];
  return next && !next.startsWith("--") ? next : true;
};
const has = (name) => argv.includes(`--${name}`);

const OPTIONS = {
  /** 0 = no cap. The real limit is --max-bytes. */
  limit: Number(flag("limit", 0)) || 0,
  /** Stop before this many bytes of payload have been written. */
  maxBytes: Number(flag("max-bytes", 350_000_000)),
  batch: Number(flag("batch", 20)) || 20,
  /** auto | dataset | codeforces */
  source: String(flag("source", "auto")),
  dryRun: has("dry-run"),
  /** Start the rating bands here, so a re-run skips what is already imported. */
  fromRating: Number(flag("from-rating", 0)) || 0,
  /** Write only the hidden tests, for problems already in the table. */
  testsOnly: has("tests-only"),
  /** Write titles/ratings only, when the dataset is unreachable. */
  metadataOnly: has("metadata-only"),
  /**
   * A single test row bigger than this is skipped instead of sent: one 6.6 MB
   * row timed out and took a whole run down with it.
   */
  maxTestBytes: Number(flag("max-test-bytes", 1_500_000)) || 1_500_000,
  /** Delete already-stored test rows whose expected output is empty. */
  cleanEmptyTests: has("clean-empty-tests"),
};

// ---------------------------------------------------------------------------
// Env
// ---------------------------------------------------------------------------
function loadEnvFile(path) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return;
  }
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvFile(resolve(process.cwd(), ".env.local"));
loadEnvFile(resolve(process.cwd(), ".env"));

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!OPTIONS.dryRun) {
  const missing = [];
  if (!SUPABASE_URL) missing.push("SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)");
  if (!SERVICE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (missing.length) {
    console.error("Missing environment: " + missing.join(", "));
    console.error("Add them to .env.local in the project root, or export them in the shell.");
    console.error("SUPABASE_SERVICE_ROLE_KEY is the secret key from Project Settings -> API. Never commit it.");
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
const DATASETS = "https://datasets-server.huggingface.co";
const DATASET = "open-r1/codeforces";
// "default" is the full 10,024-row view. "verifiable" (8,760 rows) holds the
// same tests but only for problems whose checker could be verified.
let CONFIG = String(flag("config", "default"));
const SPLIT = "train";
const PAGE = 50;
const BYTES = (value) => Buffer.byteLength(JSON.stringify(value), "utf8");
/**
 * A lone surrogate cannot be encoded as UTF-8, so the bytes of such a test are
 * already lost. Sending it to the judge only produces a Wrong answer for a
 * correct program, so the row is dropped instead.
 */
const LONE_SURROGATE = /(?:[\uD800-\uDBFF](?![\uDC00-\uDFFF]))|(?:(?<![\uD800-\uDBFF])[\uDC00-\uDFFF])/;
const unencodable = (value) => LONE_SURROGATE.test(value ?? "");
const mb = (bytes) => (bytes >= 1_000_000 ? (bytes / 1_000_000).toFixed(1) + " MB" : Math.round(bytes / 1000) + " KB");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const HF_TIMEOUT = 45_000;      // a dataset page that has not answered in 45s is retried
const WRITE_TIMEOUT = 60_000;   // one Supabase write
/** One problem_tests request carries at most this many rows, or this many bytes. */
const CHUNK_ROWS = 50;
const CHUNK_BYTES = 1_000_000;
/** Problems are small next to their tests: 20 rows or 1 MB per request. */
const PROBLEM_CHUNK_ROWS = 20;
const PROBLEM_CHUNK_BYTES = 1_000_000;
const READ_TIMEOUT = 25_000;    // one Supabase read
const ATTEMPTS = 4;

/** True for failures worth trying again: timeouts, dropped connections, 429 and 5xx. */
function retryable(error) {
  const status = error?.status;
  if (status) return status === 429 || status >= 500;
  return true; // fetch abort, DNS, socket hang up: the request never landed
}

/**
 * Runs one network call with a hard timeout and up to ATTEMPTS tries, backing
 * off 1s, 2s, 4s. A stalled request fails fast instead of hanging the run.
 */
async function withRetry(label, run) {
  let lastError;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      return await run();
    } catch (error) {
      lastError = error;
      if (!retryable(error) || attempt === ATTEMPTS) break;
      const wait = 1000 * 2 ** (attempt - 1) + Math.floor(Math.random() * 400);
      console.log(`  ${label} failed (${String(error.message || error).slice(0, 90)}); retry ${attempt}/${ATTEMPTS - 1} in ${Math.round(wait / 1000)}s`);
      await sleep(wait);
    }
  }
  throw lastError;
}

async function getJson(url, timeout = HF_TIMEOUT) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  const text = await res.text();
  if (!res.ok) {
    const error = new Error(`${res.status} ${text.slice(0, 200)}`);
    error.status = res.status;
    throw error;
  }
  return JSON.parse(text);
}

// ---------------------------------------------------------------------------
// Codeforces tags -> the app's topic ids (src/lib/types.ts TopicId)
// Only unambiguous mappings; anything else is dropped.
// ---------------------------------------------------------------------------
const TAG_MAP = {
  implementation: "implementation",
  math: "math",
  greedy: "greedy",
  strings: "strings",
  sortings: "sorting",
  "binary search": "binary-search",
  "two pointers": "two-pointers",
  dp: "dp",
  graphs: "graphs",
  "number theory": "number-theory",
  "constructive algorithms": "constructive",
  "data structures": "data-structures",
  "dfs and similar": "graphs",
  trees: "graphs",
  "shortest paths": "graphs",
  dsu: "data-structures",
};

const mapTags = (tags) => [...new Set((tags || []).map((t) => TAG_MAP[t]).filter(Boolean))];

// ---------------------------------------------------------------------------
// Dataset reader
//
// The documented endpoint is /rows. On this dataset it currently fails with
// "Scan size limit exceeded" (the parquet files have no page index), so the
// script falls back to /filter on the same dataset, which pages the same rows
// and supports a WHERE clause. Which one answered is printed once, up front.
// ---------------------------------------------------------------------------
let readerMode = null; // "rows" | "filter"

async function probeReader() {
  if (OPTIONS.source === "codeforces") return "codeforces";

  const configs = CONFIG === "default" ? ["default"] : [CONFIG, "default"];
  let lastError = "";

  for (const config of configs) {
    CONFIG = config;
    try {
      const data = await withRetry("dataset probe", () =>
        getJson(`${DATASETS}/rows?dataset=${DATASET}&config=${CONFIG}&split=${SPLIT}&offset=0&length=1`),
      );
      if (data?.rows?.length) {
        readerMode = "rows";
        return "rows";
      }
      throw new Error("empty rows response");
    } catch (error) {
      lastError = String(error.message || error).split("\n")[0];
    }

    try {
      const data = await withRetry("filter probe", () =>
        getJson(
          `${DATASETS}/filter?dataset=${DATASET}&config=${CONFIG}&split=${SPLIT}&where=${encodeURIComponent(`"id"!=''`)}&offset=0&length=1`,
        ),
      );
      if (data?.rows?.length) {
        readerMode = "filter";
        if (config !== configs[0]) console.log(`Config ${configs[0]} was unusable; using ${config}.`);
        console.log(`Dataset rows API failed (${lastError.slice(0, 110)}); using the filter API on the same dataset.`);
        return "filter";
      }
      throw new Error("empty filter response");
    } catch (error) {
      lastError = `${String(error.message || error).slice(0, 90)}`;
    }
  }

  if (OPTIONS.source === "dataset") {
    console.error(`Dataset unreachable: ${lastError}`);
    process.exit(1);
  }
  console.log(`Dataset unreachable (${lastError.slice(0, 110)})`);
  return "codeforces";
}

async function datasetPage(where, offset) {
  const params = `dataset=${DATASET}&config=${CONFIG}&split=${SPLIT}&offset=${offset}&length=${PAGE}`;
  const url =
    readerMode === "rows" ? `${DATASETS}/rows?${params}` : `${DATASETS}/filter?${params}&where=${encodeURIComponent(where)}`;
  const data = await withRetry(`dataset offset ${offset}`, () => getJson(url));
  return { rows: (data.rows || []).map((r) => r.row), total: data.num_rows_total ?? null };
}

/**
 * Ids already in public.problems, read once at the start so a re-run after a
 * crash continues instead of rewriting everything.
 */
async function loadExistingIds() {
  const ids = new Set();
  if (!SUPABASE_URL) return ids;
  for (let offset = 0; ; offset += 1000) {
    const rows = await withRetry("read problems", async () => {
      const res = await fetch(rest("problems", `?select=id&order=id&limit=1000&offset=${offset}`), {
        headers: authHeaders(),
        signal: AbortSignal.timeout(READ_TIMEOUT),
      });
      if (!res.ok) {
        const error = new Error(`problems: ${res.status} ${(await res.text()).slice(0, 200)}`);
        error.status = res.status;
        throw error;
      }
      return res.json();
    });
    for (const row of rows) if (row?.id) ids.add(row.id);
    if (rows.length < 1000) break;
  }
  return ids;
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

/**
 * The dataset's statements are plain text (Codeforces math is written $$$x$$$),
 * but a statement may still arrive as HTML. Tags are stripped, except images:
 * those become <img src="..." alt="..."> with an absolute URL, which is what
 * the statement renderer draws. Nothing else survives as markup.
 */
function htmlToText(html) {
  if (!html) return "";
  if (!/<[a-z!/][^>]*>/i.test(html)) return html.trim();

  const withImages = html.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] ?? "";
    const alt = /\balt\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1] ?? "";
    if (!src) return "";
    const url = src.startsWith("/") ? `https://codeforces.com${src}` : src;
    return `\n<img src="${url.replace(/"/g, "&quot;")}" alt="${alt.replace(/"/g, "&quot;")}">\n`;
  });

  const text = withImages
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "");

  return decodeEntities(text).replace(/\n{3,}/g, "\n\n").trim();
}

/** Rating bands, easiest first, so a budget cut leaves the useful problems in. */
function ratingBands() {
  const bands = [];
  for (let rating = 800; rating < 3600; rating += 200) {
    if (OPTIONS.fromRating && rating + 200 <= OPTIONS.fromRating) continue;
    bands.push({ label: `${rating}-${rating + 199}`, where: `"rating">=${rating} AND "rating"<${rating + 200}` });
  }
  bands.push({ label: "unrated", where: `"rating" IS NULL` });
  return bands;
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------
function mapDatasetRow(row) {
  const tests = Array.isArray(row.official_tests) ? row.official_tests : [];
  const statement = htmlToText(typeof row.description === "string" ? row.description : "");

  if (!statement) return { skip: "no statement" };
  if ((row.input_mode || "stdio") !== "stdio") return { skip: "interactive" };
  if (!tests.length) return { skip: "no tests" };

  const contestId = Number(row.contest_id);
  const id = row.id || `${contestId}/${row.index}`;

  const problem = {
    id,
    source: "codeforces",
    title: row.title,
    rating: row.rating ?? null,
    tags: mapTags(row.tags),
    time_limit_sec: row.time_limit ? Math.round(Number(row.time_limit)) : null,
    memory_limit_mb: row.memory_limit ? Math.round(Number(row.memory_limit)) : null,
    statement,
    input_format: htmlToText(row.input_format || ""),
    output_format: htmlToText(row.output_format || ""),
    samples: Array.isArray(row.examples) ? row.examples : [],
    note: row.note ? htmlToText(row.note) : null,
    // The UI reveals hint -> idea -> approach. The dataset has one editorial,
    // and turning it into graded hints would mean inventing them, so the steps
    // stay empty until something real fills them.
    steps: { hint: "", idea: "", approach: "" },
    origin: { contestId: Number.isFinite(contestId) ? contestId : null, index: row.index || null },
  };

  // The statement's samples live in problems.samples; these are the hidden
  // tests the judge runs. Which of them happen to repeat a sample is not
  // recorded, because the dataset does not say.
  //
  // A row over the per-test cap is dropped here, before anything is sent: one
  // oversized row makes PostgREST time out, and it is the row, not the run,
  // that should give way.
  const testRows = [];
  const oversized = [];
  let emptyOutput = 0;
  let invalidText = 0;
  tests.forEach((test, i) => {
    const row = {
      problem_id: id,
      position: i + 1,
      input: test?.input ?? "",
      output: test?.output ?? "",
    };
    // A test with no expected output can only ever pass: a program that prints
    // nothing matches it, so it would hand out verdicts nobody earned.
    if (!row.output.trim()) {
      emptyOutput += 1;
      return;
    }
    if (unencodable(row.input) || unencodable(row.output)) {
      invalidText += 1;
      return;
    }
    const size = BYTES(row);
    if (size > OPTIONS.maxTestBytes) {
      oversized.push({ position: i + 1, bytes: size });
      return;
    }
    testRows.push(row);
  });

  return { problem, tests: testRows, oversized, emptyOutput, invalidText };
}

function mapCodeforcesRow(row) {
  const contestId = Number(row.contestId);
  return {
    problem: {
      id: `${contestId}/${row.index}`,
      source: "codeforces",
      title: row.name,
      rating: row.rating ?? null,
      tags: mapTags(row.tags),
      time_limit_sec: row.timeLimit ? Math.round(row.timeLimit / 1000) : null,
      memory_limit_mb: row.memoryLimit ?? null,
      statement: "",
      input_format: "",
      output_format: "",
      samples: [],
      note: null,
      steps: { hint: "", idea: "", approach: "" },
      origin: { contestId: Number.isFinite(contestId) ? contestId : null, index: row.index ?? null },
    },
    tests: [],
  };
}

// ---------------------------------------------------------------------------
// Supabase writer (PostgREST)
// ---------------------------------------------------------------------------
const rest = (table, query = "") => `${SUPABASE_URL}/rest/v1/${table}${query}`;
const authHeaders = () => ({ apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` });

function describe(error) {
  return String(error?.message || error).slice(0, 160);
}

/** Splits rows so no single request is too big: rows first, then bytes. */
function chunkRows(rows, maxRows = CHUNK_ROWS, maxBytes = CHUNK_BYTES) {
  const chunks = [];
  let current = [];
  let bytes = 0;
  for (const row of rows) {
    const size = BYTES(row);
    if (current.length && (current.length >= maxRows || bytes + size > maxBytes)) {
      chunks.push(current);
      current = [];
      bytes = 0;
    }
    current.push(row);
    bytes += size;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

async function post(table, query, body, prefer) {
  const rows = Array.isArray(body) ? body.length : 1;
  const size = BYTES(body);
  try {
    await withRetry(`write ${table} (${rows} rows, ${Math.round(size / 1000)} KB)`, async () => {
    const res = await fetch(rest(table, query), {
      method: "POST",
      headers: {
        ...authHeaders(),
        "content-type": "application/json",
        prefer: prefer || "return=minimal",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(WRITE_TIMEOUT),
    });
    if (!res.ok) {
      const text = await res.text();
      const error = new Error(`${table}: ${res.status} ${text.slice(0, 300)}`);
      error.status = res.status;
      throw error;
    }
  });
  } catch (error) {
    // Say what was being sent, so a timeout reads as a size problem or a network one.
    const detail = describe(error);
    throw new Error(detail.startsWith(`${table}:`) ? detail : `${table}: ${rows} rows, ${Math.round(size / 1000)} KB — ${detail}`);
  }
}

async function deleteTestsFor(ids) {
  const list = ids.map((id) => `"${String(id).replace(/"/g, '\\"')}"`).join(",");
  await withRetry("delete problem_tests", async () => {
    const res = await fetch(rest("problem_tests", `?problem_id=in.(${list})`), {
      method: "DELETE",
      headers: authHeaders(),
      signal: AbortSignal.timeout(WRITE_TIMEOUT),
    });
    if (!res.ok) {
      const error = new Error(`problem_tests delete: ${res.status} ${(await res.text()).slice(0, 200)}`);
      error.status = res.status;
      throw error;
    }
  });
}

/**
 * Upsert problems, then replace their tests.
 *
 * Nothing in here may end the run. One rejected statement or one timed-out
 * tests write is recorded in `report` and skipped: losing a single problem is
 * recoverable with another run, losing the whole import is not.
 */
async function writeBatch(problems, tests, report) {
  const writtenProblems = await writeProblems(problems, report);
  const failed = new Set(report.problemsFailed.map((entry) => entry.id));
  const writtenTests = await writeTests(
    tests.filter((row) => !failed.has(row.problem_id)),
    report,
  );
  return { writtenProblems, writtenTests };
}

async function writeProblems(problems, report) {
  if (!problems.length) return 0;
  let written = 0;

  for (const chunk of chunkRows(problems, PROBLEM_CHUNK_ROWS, PROBLEM_CHUNK_BYTES)) {
    try {
      await post("problems", "?on_conflict=id", chunk, "resolution=merge-duplicates,return=minimal");
      written += chunk.length;
      continue;
    } catch (error) {
      if (chunk.length === 1) {
        skipProblem(chunk[0], error, report);
        continue;
      }
      // One bad row must not take its neighbours with it: retry them one by one.
      console.log(`  problems write of ${chunk.length} rows failed (${describe(error)}); writing them one by one`);
    }

    for (const row of chunk) {
      try {
        await post("problems", "?on_conflict=id", row, "resolution=merge-duplicates,return=minimal");
        written += 1;
      } catch (error) {
        skipProblem(row, error, report);
      }
    }
  }

  return written;
}

function skipProblem(row, error, report) {
  const reason = describe(error);
  report.problemsFailed.push({ id: row.id, reason });
  console.log(`  skipped problem ${row.id}: ${reason}`);
}

async function writeTests(tests, report) {
  if (!tests.length) return 0;

  // Grouped by problem, so a failure costs one problem's tests and nothing else.
  const byProblem = new Map();
  for (const row of tests) {
    const list = byProblem.get(row.problem_id);
    if (list) list.push(row);
    else byProblem.set(row.problem_id, [row]);
  }

  let written = 0;
  for (const [id, rows] of byProblem) {
    try {
      for (const chunk of chunkRows(rows)) {
        await postTests(chunk);
        written += chunk.length;
      }
    } catch (error) {
      // A half-written test set is worse than none: the judge would silently run
      // fewer tests. Clear whatever landed and record the problem instead.
      try {
        await deleteTestsFor([id]);
      } catch {
        // best effort: the row count is reported either way
      }
      report.noTests.push({ id, reason: `tests write failed: ${describe(error)}` });
      console.log(`  skipped tests for ${id}: ${describe(error)}`);
    }
  }

  return written;
}

/** One tests chunk, falling back to delete+insert when there is no unique index. */
async function postTests(chunk) {
  try {
    await post("problem_tests", "?on_conflict=problem_id,position", chunk, "resolution=merge-duplicates,return=minimal");
  } catch (error) {
    if (!/unique|exclusion|constraint/i.test(String(error.message))) throw error;
    // No unique index on (problem_id, position): replace the whole set instead.
    await deleteTestsFor([...new Set(chunk.map((t) => t.problem_id))]);
    await post("problem_tests", "", chunk);
  }
}

/** Reads the batch back and says loudly when the rows did not land. */
async function verifyTests(problemIds, sent) {
  try {
    const list = problemIds.map((id) => `"${String(id).replace(/"/g, '\\"')}"`).join(",");
    const res = await fetch(rest("problem_tests", `?select=problem_id&problem_id=in.(${list})`), {
      headers: authHeaders(),
      signal: AbortSignal.timeout(READ_TIMEOUT),
    });
    if (!res.ok) {
      console.log(`  tests check: could not read back (${res.status} ${(await res.text()).slice(0, 120)})`);
      return;
    }
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      console.log(`  tests check: ${rows.length} rows readable for the first batch`);
      return;
    }
    console.log("");
    console.log(`  WARNING: ${sent} test rows were accepted for ${problemIds.length} problems, but reading them back returned none.`);
    console.log("  The table is public.problem_tests; check that it exists in the same schema and that RLS has no restrictive policy.");
    console.log("");
  } catch (error) {
    console.log(`  tests check failed: ${describe(error)}`);
  }
}

/** One entry per problem, first reason wins. */
function dedupeById(entries) {
  const seen = new Set();
  const out = [];
  for (const entry of entries) {
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push(entry);
  }
  return out;
}

/**
 * Deletes stored test rows whose expected output is empty.
 *
 * They poison a problem silently: any program that prints nothing is Accepted
 * on them. Rows are found by reading id, problem_id and output in pages and
 * deleting exactly the ids that are blank, so no good row is touched.
 */
async function cleanEmptyTests() {
  console.log("Looking for stored test rows that cannot be judged (empty output, or bytes that are not UTF-8)...");

  const bad = [];
  let scanned = 0;
  for (let offset = 0; ; offset += 1000) {
    const rows = await withRetry("read problem_tests", async () => {
      const res = await fetch(rest("problem_tests", `?select=id,problem_id,input,output&order=id&limit=1000&offset=${offset}`), {
        headers: authHeaders(),
        signal: AbortSignal.timeout(READ_TIMEOUT),
      });
      if (!res.ok) {
        const error = new Error(`problem_tests: ${res.status} ${(await res.text()).slice(0, 200)}`);
        error.status = res.status;
        throw error;
      }
      return res.json();
    });

    if (!Array.isArray(rows) || !rows.length) break;
    scanned += rows.length;
    for (const row of rows) {
      const blank = !String(row.output ?? "").trim();
      if (blank || unencodable(row.input) || unencodable(row.output)) {
        bad.push({ id: row.id, problemId: row.problem_id, why: blank ? "empty output" : "unencodable" });
      }
    }
    if (rows.length < 1000) break;
  }

  const problems = new Set(bad.map((row) => row.problemId));
  const blanks = bad.filter((row) => row.why === "empty output").length;
  console.log(
    `Scanned ${scanned} rows: ${bad.length} cannot be used (${blanks} with an empty expected output, ` +
      `${bad.length - blanks} that cannot be encoded as UTF-8), across ${problems.size} problems.`,
  );
  if (!bad.length) return;

  let deleted = 0;
  for (let i = 0; i < bad.length; i += 100) {
    const ids = bad.slice(i, i + 100).map((row) => row.id);
    await withRetry("delete empty-output tests", async () => {
      const res = await fetch(rest("problem_tests", `?id=in.(${ids.join(",")})`), {
        method: "DELETE",
        headers: authHeaders(),
        signal: AbortSignal.timeout(WRITE_TIMEOUT),
      });
      if (!res.ok) {
        const error = new Error(`delete problem_tests: ${res.status} ${(await res.text()).slice(0, 200)}`);
        error.status = res.status;
        throw error;
      }
    });
    deleted += ids.length;
    console.log(`  deleted ${deleted}/${bad.length}`);
  }

  console.log("");
  console.log(`Deleted ${deleted} unusable rows, across ${problems.size} problems.`);
  console.log("A problem that lost all of its tests now judges on its statement samples only.");
  console.log("To refill those, re-run: node scripts/import-problems.mjs --tests-only --from-rating 800");
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const started = Date.now();

  // A repair run: touch only the stored rows, never the dataset.
  if (OPTIONS.cleanEmptyTests) {
    await cleanEmptyTests();
    return;
  }

  const mode = await probeReader();

  let testsVerified = false;
  const totals = {
    imported: 0,
    already: 0,
    tests: 0,
    bytes: 0,
    skipped: { "no statement": 0, "no tests": 0, interactive: 0 },
    batches: 0,
  };
  const failedPages = [];
  /**
   * What did not land, kept for the closing summary. `noTests` is the important
   * one: those problems are in the table but will judge on samples only.
   */
  const report = {
    oversized: 0,
    emptyOutput: 0,
    invalidText: 0,
    noTests: [],
    problemsFailed: [],
  };
  const existing = await loadExistingIds();
  const skippedTotal = () => Object.values(totals.skipped).reduce((a, b) => a + b, 0);
  const problems = [];
  const tests = [];
  let stopped = null;
  let lastBand = "";

  const flush = async () => {
    if (!problems.length && !tests.length) return;
    const bytes = problems.reduce((sum, p) => sum + BYTES(p), 0) + tests.reduce((sum, t) => sum + BYTES(t), 0);
    let written = { writtenProblems: 0, writtenTests: 0 };
    if (!OPTIONS.dryRun) {
      const problemIds = problems.map((p) => p.id);
      // Counts are what actually landed, not what was queued.
      written = await writeBatch(problems, tests, report);
      totals.imported += written.writtenProblems;
      totals.tests += written.writtenTests;
      // Once per run, read the rows back: an empty table is the one failure that
      // looks like success, because PostgREST answers 201 either way.
      if (!testsVerified && tests.length && problemIds.length) {
        testsVerified = true;
        await verifyTests(problemIds, tests.length);
      }
    } else {
      written.writtenProblems = problems.length;
      written.writtenTests = tests.length;
      totals.imported += problems.length;
      totals.tests += tests.length;
    }
    totals.bytes += bytes;
    totals.batches += 1;
    console.log(
      `[batch ${totals.batches}] ${written.writtenProblems} problems · ${totals.imported} total · ${totals.tests} tests · ` +
        `~${mb(totals.bytes)} · skipped ${skippedTotal()}${lastBand ? ` · rating ${lastBand}` : ""}`,
    );
    problems.length = 0;
    tests.length = 0;
  };

  const noteDropped = (mapped) => {
    if (mapped.emptyOutput) report.emptyOutput += mapped.emptyOutput;
    if (mapped.invalidText) report.invalidText += mapped.invalidText;
    if (!mapped.oversized?.length) return;
    report.oversized += mapped.oversized.length;
    for (const item of mapped.oversized) {
      console.log(
        `  dropped test ${item.position} of ${mapped.problem.id}: ${mb(item.bytes)} is over the ` +
          `${mb(OPTIONS.maxTestBytes)} per-test cap`,
      );
    }
  };

  /** Why a problem ended up with no hidden tests, in the summary's words. */
  const noTestsReason = (mapped) => {
    const parts = [];
    if (mapped.emptyOutput) parts.push(`${mapped.emptyOutput} with empty output`);
    if (mapped.invalidText) parts.push(`${mapped.invalidText} that cannot be encoded as UTF-8`);
    if (mapped.oversized?.length) parts.push(`${mapped.oversized.length} over the size cap`);
    return parts.length ? `no usable tests (${parts.join(", ")})` : "no tests in the dataset";
  };

  const consider = async (mapped) => {
    if (!mapped.skip && existing.has(mapped.problem.id)) {
      totals.already += 1;
      if (!OPTIONS.testsOnly) return true;
      // --tests-only: the problem is already there, only its tests are missing.
      noteDropped(mapped);
      if (!mapped.tests.length) {
        report.noTests.push({ id: mapped.problem.id, reason: noTestsReason(mapped) });
        return true;
      }
      const testBytes = mapped.tests.reduce((sum, t) => sum + BYTES(t), 0);
      if (totals.bytes + testBytes > OPTIONS.maxBytes) {
        stopped = { reason: "budget", band: lastBand, id: mapped.problem.id, detail: "tests would pass the budget" };
        return false;
      }
      existing.add(mapped.problem.id);
      tests.push(...mapped.tests);
      if (tests.length >= OPTIONS.batch * 40) await flush();
      return true;
    }
    if (mapped.skip) {
      totals.skipped[mapped.skip] = (totals.skipped[mapped.skip] || 0) + 1;
      return;
    }
    noteDropped(mapped);
    const bytes = BYTES(mapped.problem) + mapped.tests.reduce((sum, t) => sum + BYTES(t), 0);
    // Leave room for the whole batch inside the budget, never split a problem.
    if (totals.bytes + bytes > OPTIONS.maxBytes) {
      stopped = {
        reason: "budget",
        band: lastBand,
        id: mapped.problem.id,
        detail:
          `the next problem (${mapped.problem.id}) needs ${mb(bytes)} and only ` +
          `${mb(Math.max(0, OPTIONS.maxBytes - totals.bytes))} of the ${mb(OPTIONS.maxBytes)} budget is left`,
      };
      return false;
    }
    if (OPTIONS.limit && totals.imported + problems.length >= OPTIONS.limit) {
      stopped = { reason: "limit", band: lastBand, detail: `--limit ${OPTIONS.limit}` };
      return false;
    }
    existing.add(mapped.problem.id);
    problems.push(mapped.problem);
    tests.push(...mapped.tests);
    if (!mapped.tests.length) {
      report.noTests.push({ id: mapped.problem.id, reason: noTestsReason(mapped) });
    }
    if (problems.length >= OPTIONS.batch) await flush();
    return true;
  };

  if (mode === "rows" || mode === "filter") {
    console.log(`Source: Hugging Face dataset ${DATASET}, config ${CONFIG} (${mode === "rows" ? "rows" : "filter"} API)`);
    if (OPTIONS.maxBytes) console.log(`Budget: ~${mb(OPTIONS.maxBytes)} of payload (Supabase free tier is 500 MB)`);
    console.log("");

    const bands = mode === "filter" ? ratingBands() : [{ label: "all", where: "" }];
    outer: for (const band of bands) {
      lastBand = band.label;
      let offset = 0;
      for (;;) {
        let page;
        try {
          page = await datasetPage(band.where || `"id"!=''`, offset);
        } catch (error) {
          // One bad page must not end the run: note it and move to the next band.
          failedPages.push({ band: band.label, where: band.where || `"id"!=''`, offset, error: String(error.message || error).slice(0, 120) });
          console.log(`  page at ${band.label} offset ${offset} failed after retries; skipping it`);
          break;
        }
        if (!page.rows.length) break;
        for (const row of page.rows) {
          const keepGoing = await consider(mapDatasetRow(row));
          if (keepGoing === false) break outer;
        }
        offset += page.rows.length;
        if (page.rows.length < PAGE) break;
        if (page.total != null && offset >= page.total) break;
      }
    }
  } else {
    // Metadata-only fallback: titles, ratings, tags and limits.
    console.log("Source: Codeforces problemset API (metadata only: no statements, no tests)");
    const data = await withRetry("codeforces problemset", () => getJson("https://codeforces.com/api/problemset.problems"));
    if (data.status !== "OK") throw new Error(`Codeforces API answered ${data.status}`);
    const list = [...data.result.problems].sort((a, b) => (a.rating ?? 9999) - (b.rating ?? 9999));
    console.log(`Found ${list.length} problems.\n`);

    if (!OPTIONS.metadataOnly) {
      console.log("Nothing imported: the rule is that a problem without a statement or tests is skipped.");
      console.log("These rows would be titles and ratings only. Re-run with --metadata-only to write them anyway,");
      console.log("or re-run later when the dataset is reachable for full problems.");
      console.log(`Skipped ${list.length} (no statement, no tests).`);
      return;
    }

    for (const row of list) {
      const keepGoing = await consider(mapCodeforcesRow(row));
      if (keepGoing === false) break;
    }
  }

  await flush();

  // Second chance for the pages that failed: try each offset once more now that
  // the network may have recovered. Skipped when the budget already stopped us.
  if (failedPages.length && !stopped) {
    console.log("");
    console.log(`Retrying ${failedPages.length} page(s) that failed earlier...`);
    for (const page of failedPages) {
      try {
        const retried = await datasetPage(page.where, page.offset);
        let kept = true;
        for (const row of retried.rows) {
          kept = await consider(mapDatasetRow(row));
          if (kept === false) break;
        }
        await flush();
        page.recovered = true;
        console.log(`  rating ${page.band}, offset ${page.offset}: recovered ${retried.rows.length} rows`);
      } catch (error) {
        page.error = String(error.message || error).slice(0, 120);
        console.log(`  rating ${page.band}, offset ${page.offset}: still failing (${page.error})`);
      }
    }
  }

  const reasons = Object.entries(totals.skipped)
    .filter(([, n]) => n > 0)
    .map(([reason, n]) => `${reason} ${n}`)
    .join(", ");
  console.log("");
  console.log(`Imported ${totals.imported} problems and ${totals.tests} tests in ${totals.batches} batches.`);
  if (totals.already) console.log(`Skipped ${totals.already} already in the table.`);
  const stillFailing = failedPages.filter((page) => !page.recovered);
  if (stillFailing.length) {
    console.log(`Pages that could not be fetched: ${stillFailing.length}`);
    for (const page of stillFailing.slice(0, 10)) console.log(`  rating ${page.band}, offset ${page.offset}: ${page.error}`);
    console.log("Re-run the script to retry them; the problems already imported are skipped.");
  }
  console.log(`Estimated payload written: ~${mb(totals.bytes)}${OPTIONS.dryRun ? " (dry run, nothing written)" : ""}.`);
  console.log(reasons ? `Skipped ${skippedTotal()}: ${reasons}.` : "Skipped 0.");

  // What did not land. A problem without hidden tests still works, it just
  // judges on its statement samples, so it has to be named, not hidden.
  if (report.emptyOutput) {
    console.log(`Test rows dropped for empty output: ${report.emptyOutput} (a test with no expected output can only ever pass).`);
  }
  if (report.invalidText) {
    console.log(`Test rows dropped as unencodable: ${report.invalidText} (a lone surrogate cannot be sent as UTF-8).`);
  }
  if (report.oversized) {
    console.log(`Test rows dropped for size: ${report.oversized} (cap ${mb(OPTIONS.maxTestBytes)} per row, --max-test-bytes).`);
  }
  if (report.problemsFailed.length) {
    console.log(`Problems not written at all: ${report.problemsFailed.length}`);
    for (const entry of report.problemsFailed.slice(0, 20)) console.log(`  ${entry.id}: ${entry.reason}`);
    if (report.problemsFailed.length > 20) console.log(`  ...and ${report.problemsFailed.length - 20} more`);
  }
  const noTests = dedupeById(report.noTests);
  if (noTests.length) {
    console.log("");
    console.log(`Problems stored without hidden tests: ${noTests.length}. These judge on their samples only.`);
    const shown = noTests.slice(0, 40);
    console.log("  " + shown.map((entry) => entry.id).join(", ") + (noTests.length > shown.length ? ", ..." : ""));
    if (noTests.length > shown.length) {
      const file = resolve(process.cwd(), "import-no-tests.txt");
      try {
        writeFileSync(file, noTests.map((entry) => `${entry.id}\t${entry.reason}`).join("\n") + "\n");
        console.log(`  Full list (id and reason) written to ${file}`);
      } catch (error) {
        console.log(`  Could not write the full list: ${describe(error)}`);
      }
    }
    console.log("  To retry them later: re-run with --tests-only (unusable rows are skipped again).");
  }
  if (stopped?.reason === "budget") {
    console.log("");
    console.log(`Stopped in the ${stopped.band} rating band: ${stopped.detail}.`);
    console.log("Problems are imported easiest first, so nothing harder than that band was written.");
    console.log("Raise --max-bytes to keep going, or delete some rows and re-run with a higher budget.");
  } else if (stopped?.reason === "limit") {
    console.log(`Stopped at --limit ${OPTIONS.limit}.`);
  }
  console.log(`Done in ${Math.round((Date.now() - started) / 1000)}s.`);
}

main().catch((error) => {
  console.error("");
  console.error("Import failed:", error.message);
  if (/relation .* does not exist|schema cache/i.test(String(error.message))) {
    console.error("Run supabase/schema.sql in the Supabase SQL editor first: public.problems and public.problem_tests must exist.");
  }
  process.exit(1);
});
