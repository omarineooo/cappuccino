"use client";

import { AuthError } from "./services/errors.ts";

/**
 * Cloudflare Turnstile: proof that a person, not a script, is signing in.
 *
 * Supabase checks the token itself ("Bot and Abuse Protection"), so a script that
 * skips this page and calls Supabase directly is refused too. Most students see
 * nothing; when Cloudflare is unsure, a small box appears at the bottom.
 *
 * Off until NEXT_PUBLIC_TURNSTILE_SITE_KEY is set. Order when switching it on:
 * docs/supabase-setup.md.
 */

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const LOAD_MS = 15_000;
/** Long enough to answer a visible challenge. */
const SOLVE_MS = 120_000;

interface Turnstile {
  render(box: HTMLElement, options: Record<string, unknown>): string | undefined;
  remove(id: string): void;
}

const api = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

let loading: Promise<Turnstile> | null = null;

function load(): Promise<Turnstile> {
  const ready = api();
  if (ready) return Promise.resolve(ready);
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      loading = null; // the next try starts over
      reject(new AuthError("captcha", "Turnstile did not load"));
    };
    const timer = setTimeout(fail, LOAD_MS);
    script.src = SCRIPT;
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      const loaded = api();
      if (!loaded) return fail();
      clearTimeout(timer);
      resolve(loaded);
    };
    document.head.append(script);
  });
  return loading;
}

/**
 * A fresh token for one call to Supabase: each works once. Undefined when
 * Turnstile is off. Throws AuthError("captcha") when there is no proof.
 */
export async function captchaToken(): Promise<string | undefined> {
  if (!SITE_KEY) return undefined;
  const turnstile = await load();
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;inset-inline:0;bottom:16px;z-index:1000;display:flex;justify-content:center;pointer-events:none";
  const widget = document.createElement("div");
  widget.style.pointerEvents = "auto";
  box.append(widget);
  document.body.append(box);

  let id: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = (why: string) => reject(new AuthError("captcha", why));
      timer = setTimeout(() => fail("no answer"), SOLVE_MS);
      id = turnstile.render(widget, {
        sitekey: SITE_KEY,
        appearance: "interaction-only",
        language: document.documentElement.lang || "auto",
        retry: "never",
        callback: resolve,
        "error-callback": (code: unknown) => {
          fail(`error ${String(code)}`);
          return true; // handled: nothing for the console
        },
        "timeout-callback": () => fail("challenge timed out"),
        "unsupported-callback": () => fail("browser not supported"),
      });
    });
  } finally {
    clearTimeout(timer);
    if (id) turnstile.remove(id);
    box.remove();
  }
}
