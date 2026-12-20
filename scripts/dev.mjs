/**
 * `npm run dev`: starts `next dev`, then opens every main page once in the
 * background so each one is compiled before anybody clicks a link to it.
 *
 * Why: on this machine Windows Smart App Control blocks Next's native compiler,
 * so Next falls back to the WebAssembly build with webpack, and a page compiled
 * on its first visit took 4 to 8 seconds. Warmed up, a click only renders.
 * Production (`npm run preview`) needs none of this.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");

// The pages people move between first; a sample problem stands for /problems/[id].
const ROUTES = ["/", "/about", "/icpc", "/auth", "/problems", "/dashboard", "/barista", "/placement", "/history", "/profile", "/path", "/problems/cf-800-a"];

const child = spawn(process.execPath, [nextBin, "dev", "--webpack", ...process.argv.slice(2)], {
  stdio: ["inherit", "pipe", "inherit"],
  env: process.env,
});

let warmed = false;
child.stdout.on("data", (chunk) => {
  process.stdout.write(chunk);
  const text = chunk.toString();
  const local = text.match(/Local:\s+(http:\/\/[^\s]+)/);
  if (local && !warmed) {
    warmed = true;
    warm(local[1].replace(/\/$/, ""));
  }
});

async function warm(base) {
  const started = Date.now();
  for (const route of ROUTES) {
    try {
      // One at a time: parallel compiles on the wasm compiler only slow each other down.
      // As a segment request with a session-shaped cookie name: the login wall lets
      // that through without asking Supabase, so protected pages compile too. It
      // carries no real session, so the page itself shows nothing private.
      await fetch(base + route, {
        redirect: "manual",
        headers: { rsc: "1", cookie: "sb-warmup-auth-token=1" },
        signal: AbortSignal.timeout(120_000),
      });
    } catch {
      // The server stopped or the page failed: its own log says why. Keep going.
    }
  }
  console.log(`[dev] ${ROUTES.length} pages ready in ${((Date.now() - started) / 1000).toFixed(1)}s`);
}

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
