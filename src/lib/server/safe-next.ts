/**
 * Where to go after sign-in: a path on this site, or the dashboard.
 *
 * The value is parsed the way the redirect will parse it. Comparing prefixes is
 * not enough: the URL parser drops tabs and newlines and reads "\" as "/", so
 * "/<tab>/evil.com" starts with a single slash and still leaves the site.
 */
export function safeNext(value: string | null, fallback = "/dashboard"): string {
  const here = "http://here.invalid";
  if (!value || value.length > 2_000 || !value.startsWith("/")) return fallback;
  try {
    const url = new URL(value, here);
    if (url.origin !== here) return fallback;
    const path = `${url.pathname}${url.search}${url.hash}`;
    // "/.//evil.com" stays on this origin but leaves the path "//evil.com".
    return path.startsWith("//") ? fallback : path;
  } catch {
    return fallback;
  }
}

/** The cookie @supabase/ssr sets when a sign-in starts in this browser (newer versions add one per flow). */
export const isVerifierCookie = (name: string): boolean => /^sb-.+-auth-token(-.+)?-code-verifier(\.\d+)?$/.test(name);
