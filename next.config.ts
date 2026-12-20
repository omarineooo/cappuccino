import type { NextConfig } from "next";

/**
 * The switchboard (src/lib/services/index.ts) runs in the browser, but the keys
 * that turn a backend on are server-only. These three public booleans are
 * derived from them at build time, so the browser learns "is Judge0 on?" and
 * never sees JUDGE0_URL, JUDGE0_RAPIDAPI_KEY, AI_API_KEY or the Codeforces secret.
 */
const switched = (value: string | undefined) => {
  const flag = value?.trim();
  if (!flag) return "false";
  return flag === "0" || flag.toLowerCase() === "false" ? "false" : "true";
};

/**
 * Judge0 is on by default: with nothing configured the server submits to the
 * public Judge0 CE instance (https://ce.judge0.com), so the demo judges for real.
 * JUDGE0_URL / JUDGE0_RAPIDAPI_KEY point it somewhere else; JUDGE0_URL=off, or
 * NEXT_PUBLIC_JUDGE0_ENABLED=0, switches back to the mock judge.
 */
const judgeEnabled = () => {
  const off = (value: string | undefined) => {
    const flag = value?.trim().toLowerCase();
    return flag === "0" || flag === "false" || flag === "off" || flag === "none" || flag === "mock";
  };
  if (off(process.env.JUDGE0_URL) || off(process.env.NEXT_PUBLIC_JUDGE0_ENABLED)) return "false";
  return "true";
};

const nextConfig: NextConfig = {
  // Hide the dev-only "N" badge so it is not mistaken for part of the UI
  devIndicators: false,
  env: {
    NEXT_PUBLIC_JUDGE0_ENABLED: judgeEnabled(),
    NEXT_PUBLIC_AI_ENABLED: switched(process.env.AI_API_KEY),
    NEXT_PUBLIC_CODEFORCES_ENABLED: switched(process.env.CODEFORCES_API_KEY ?? process.env.NEXT_PUBLIC_CODEFORCES_ENABLED),
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
