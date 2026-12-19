import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

/** Codeforces rank names for a rating, used for labels and colors. */
export function rankFor(rating: number) {
  if (rating < 1200) return { key: "newbie", color: "#6b5a4e" } as const;
  if (rating < 1400) return { key: "pupil", color: "#2f6b45" } as const;
  if (rating < 1600) return { key: "specialist", color: "#2a7a73" } as const;
  if (rating < 1900) return { key: "expert", color: "#2f5d7c" } as const;
  if (rating < 2100) return { key: "candidate", color: "#6a3f8a" } as const;
  return { key: "master", color: "#8a5a12" } as const;
}

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

/** Arabic letters are not allowed in submitted code (product rule). */
export const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/**
 * Archive ids look like "465/A", so the slash has to be encoded or the router
 * reads it as another path segment. Plain ids ("cf-800-a") are unchanged.
 */
export function problemHref(id: string) {
  return `/problems/${encodeURIComponent(id)}`;
}

/** Route params arrive decoded; a stray "%" would throw, so decode defensively. */
export function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
