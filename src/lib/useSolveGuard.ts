"use client";

import { useEffect, useRef } from "react";

/**
 * Anti-cheat guard for a practice problem. Once armed, the first violation
 * closes the problem. What it catches:
 *
 *  - leaving the tab or the window (switching tabs, apps, Alt+Tab, opening another
 *    window, the OS screenshot tool taking focus)
 *  - copy, cut, paste and drag-and-drop anywhere on the page
 *  - screenshot keys (PrintScreen, Cmd+Shift+3/4/5, Win+Shift+S takes focus) and printing
 *  - developer tools shortcuts (F12, Ctrl+Shift+I/J/C, Ctrl+U)
 *  - reloading or closing the tab: a marker survives in localStorage and the
 *    next page load finds it
 *  - navigating away inside the site
 *
 * A web page cannot block a phone's screenshot buttons or see every capture
 * tool; those are reported honestly as limits, not claimed.
 */

export type Violation = "tab" | "focus" | "copy" | "paste" | "drop" | "screenshot" | "devtools" | "reload" | "leave";

const MARK = "cappuccino.solving";
/** One id per document: a marker from another id means the page was reloaded or reopened. */
const LOAD_ID = typeof window === "undefined" ? "" : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

interface Mark {
  problemId: string;
  loadId: string;
}

function readMark(): Mark | null {
  try {
    const raw = window.localStorage.getItem(MARK);
    return raw ? (JSON.parse(raw) as Mark) : null;
  } catch {
    return null;
  }
}

function writeMark(mark: Mark | null) {
  try {
    if (mark) window.localStorage.setItem(MARK, JSON.stringify(mark));
    else window.localStorage.removeItem(MARK);
  } catch {
    /* storage blocked: the in-page checks still run */
  }
}

/**
 * A problem left mid-solve by a reload or a closed tab, from an earlier page
 * load. Returns its id once and clears the marker.
 */
export function takeAbandonedSolve(): string | null {
  const mark = readMark();
  if (!mark || mark.loadId === LOAD_ID) return null;
  writeMark(null);
  return mark.problemId;
}

/** Pending "left the page" lock, so React's dev double-mount cannot trigger it. */
let pendingLeave: ReturnType<typeof setTimeout> | null = null;

export function useSolveGuard(problemId: string, armed: boolean, onViolation: (v: Violation) => void) {
  const report = useRef(onViolation);
  /** Set by release(): the guard was switched off on purpose (solved), not left. */
  const released = useRef(false);
  useEffect(() => {
    report.current = onViolation;
  }, [onViolation]);

  useEffect(() => {
    if (!armed) return;
    released.current = false;
    if (pendingLeave) {
      clearTimeout(pendingLeave);
      pendingLeave = null;
    }
    writeMark({ problemId, loadId: LOAD_ID });

    let fired = false;
    // After signing out, report.current already belongs to the next account.
    const reportAsStarted = report.current;
    const fire = (v: Violation) => {
      if (fired || released.current) return;
      fired = true;
      writeMark(null);
      report.current(v);
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") fire("tab");
    };
    const onBlur = () => fire("focus");
    const block = (v: Violation) => (e: Event) => {
      e.preventDefault();
      fire(v);
    };
    const onCopy = block("copy");
    const onCut = block("copy");
    const onPaste = block("paste");
    const onDrop = block("drop");
    const onContext = (e: Event) => e.preventDefault();
    const onPrint = () => fire("screenshot");
    // Fires before the page hides, so a reload or a closed tab is named as such.
    const onUnload = () => fire("reload");
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (key === "printscreen" || (e.metaKey && e.shiftKey && ["3", "4", "5", "s"].includes(key)) || (mod && key === "p")) {
        e.preventDefault();
        fire("screenshot");
      } else if (key === "f12" || (mod && e.shiftKey && ["i", "j", "c"].includes(key)) || (mod && key === "u")) {
        e.preventDefault();
        fire("devtools");
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("copy", onCopy, true);
    document.addEventListener("cut", onCut, true);
    document.addEventListener("paste", onPaste, true);
    document.addEventListener("drop", onDrop, true);
    document.addEventListener("contextmenu", onContext, true);
    window.addEventListener("beforeprint", onPrint);
    window.addEventListener("beforeunload", onUnload);
    // keyup too: PrintScreen often reports only on release
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("copy", onCopy, true);
      document.removeEventListener("cut", onCut, true);
      document.removeEventListener("paste", onPaste, true);
      document.removeEventListener("drop", onDrop, true);
      document.removeEventListener("contextmenu", onContext, true);
      window.removeEventListener("beforeprint", onPrint);
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
      if (fired || released.current) return;
      // Unmounted while armed: the student navigated away. Deferred, so a
      // development double-mount (which re-arms at once) cancels it.
      pendingLeave = setTimeout(() => {
        pendingLeave = null;
        writeMark(null);
        reportAsStarted("leave");
      }, 120);
    };
  }, [armed, problemId]);

  /** Call before disarming on purpose (e.g. after an Accepted). */
  return () => {
    released.current = true;
    writeMark(null);
  };
}

