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

const isDev = process.env.NODE_ENV === "development";

const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "").origin;
  } catch {
    return "";
  }
})();

/** Cloudflare Turnstile loads a script and a frame. Allowed only when it is switched on. */
const turnstile = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ? " https://challenges.cloudflare.com" : "";

/**
 * Pages are prerendered, so a per-request nonce is not possible and Next's inline
 * bootstrap needs 'unsafe-inline'. The policy still stops foreign scripts, data
 * being sent to other hosts, framing, plugins and <base> tricks.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${turnstile}${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' blob: ${supabaseOrigin} ${supabaseOrigin.replace(/^http/, "ws")}${isDev ? " ws:" : ""}`.trim(),
  `frame-src 'self'${turnstile}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // HTTPS for every path in production, /api and static files included (the proxy
  // matcher skips those). The host ends TLS and reports the visitor's scheme in
  // x-forwarded-proto; 308 keeps the method, so a POST stays a POST.
  async redirects() {
    if (isDev) return [];
    return [
      {
        source: "/:path*",
        has: [
          { type: "header", key: "x-forwarded-proto", value: "http" },
          { type: "host", value: "(?<domain>.+)" },
        ],
        destination: "https://:domain/:path*",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Streams set their own value; nothing under /api may sit in a shared cache.
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  // Hide the dev-only "N" badge so it is not mistaken for part of the UI
  devIndicators: false,
  env: {
    NEXT_PUBLIC_JUDGE0_ENABLED: judgeEnabled(),
    NEXT_PUBLIC_AI_ENABLED: switched(
      ["AI_API_KEY", "AGNES_API_KEY", "NVIDIA_API_KEY", "OPENROUTER_API_KEY", "KILO_API_KEY", "COHERE_API_KEY"]
        .map((name) => process.env[name]?.trim())
        .find(Boolean),
    ),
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
