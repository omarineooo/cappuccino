/**
 * Windows Smart App Control blocks the unsigned native SWC binary
 * (@next/swc-win32-x64-msvc). Next.js then falls back to the WebAssembly build,
 * but on Windows it only finds it inside node_modules/next/wasm/.
 * This script copies the installed @next/swc-wasm-nodejs package there.
 * Runs automatically after `npm install` (postinstall). Safe to run many times.
 */
import { cpSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

try {
  const source = path.dirname(require.resolve("@next/swc-wasm-nodejs/package.json"));
  const nextDir = path.dirname(require.resolve("next/package.json"));
  const target = path.join(nextDir, "wasm", "@next", "swc-wasm-nodejs");
  if (!existsSync(path.join(target, "wasm.js"))) {
    cpSync(source, target, { recursive: true });
    console.log("[setup-swc-wasm] copied SWC wasm build to", target);
  }
} catch (err) {
  console.warn("[setup-swc-wasm] skipped:", err instanceof Error ? err.message : err);
}

/**
 * Next 16.5 passes `color: true|false` to the code-frame helper, which the
 * native binary accepts but the WASM build rejects ("expected enum
 * CodeFrameColorMode"). That turns every dev warning that shows a code frame
 * into an "InvariantError" and hides the real message. Retry without the
 * color option (and with a default width when stdout is not a terminal)
 * when the WASM build refuses them. Dev tooling only.
 */
try {
  const nextDir = path.dirname(require.resolve("next/package.json"));
  const file = path.join(nextDir, "dist", "shared", "lib", "errors", "code-frame.js");
  const { readFileSync, writeFileSync } = await import("node:fs");
  const src = readFileSync(file, "utf8");
  const marker = "/* cappuccino: wasm color fallback */";
  const original = "return (0, _swc.getBindingsSync)().codeFrameColumns(file, location, options);";
  if (!src.includes(marker) && src.includes(original)) {
    writeFileSync(
      file,
      src.replace(
        original,
        `${marker}
    try {
        return (0, _swc.getBindingsSync)().codeFrameColumns(file, location, options);
    } catch (err) {
        if (!/CodeFrameColorMode|usize/.test(String(err))) throw err;
        const { color, maxWidth, ...rest } = options;
        return (0, _swc.getBindingsSync)().codeFrameColumns(file, location, { ...rest, maxWidth: maxWidth ?? 120 });
    }`,
      ),
    );
    console.log("[setup-swc-wasm] patched code-frame color fallback");
  }
} catch (err) {
  console.warn("[setup-swc-wasm] code-frame patch skipped:", err instanceof Error ? err.message : err);
}
