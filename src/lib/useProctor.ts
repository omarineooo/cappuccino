"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ProctorEvent } from "@/lib/types";

/**
 * Anti-cheat signals available to a web page during a test.
 * What a website CAN do: detect tab switches / window blur, block copy-paste
 * and the context menu, detect the PrintScreen key, request full screen.
 * What it CANNOT do: block OS screenshots or stop a phone from switching apps.
 * Those are only detected (when the page loses visibility) and reported.
 */
export function useProctor(active: boolean, onViolation?: (type: ProctorEvent["type"]) => void) {
  // Latest callback without re-subscribing every listener on each render.
  const violation = useRef(onViolation);
  useEffect(() => {
    violation.current = onViolation;
  }, [onViolation]);

  const [events, setEvents] = useState<ProctorEvent[]>([]);
  const [leaves, setLeaves] = useState(0);
  const [warning, setWarning] = useState(false);
  const away = useRef(false);

  const log = useCallback((type: ProctorEvent["type"]) => {
    setEvents((e) => [...e, { type, at: Date.now() }]);
  }, []);

  const leave = useCallback(
    (type: ProctorEvent["type"]) => {
      if (away.current) return; // one "leave" per trip away from the page
      away.current = true;
      log(type);
      violation.current?.(type);
      setLeaves((n) => n + 1);
    },
    [log],
  );

  const back = useCallback(() => {
    if (!away.current) return;
    away.current = false;
    setWarning(true);
  }, []);

  useEffect(() => {
    if (!active) return;

    const onVisibility = () => (document.visibilityState === "hidden" ? leave("tab_hidden") : back());
    const onBlur = () => leave("window_blur");
    const onFocus = () => back();
    const onClipboard = (e: ClipboardEvent) => {
      e.preventDefault();
      log(e.type as "copy" | "paste" | "cut");
      violation.current?.(e.type as "copy" | "paste" | "cut");
      setWarning(true);
    };
    const onContext = (e: MouseEvent) => {
      e.preventDefault();
      log("context_menu");
    };
    const onKey = (e: KeyboardEvent) => {
      // PrintScreen, and the Windows / macOS screenshot shortcuts when the browser receives them
      const shot = e.key === "PrintScreen" || (e.shiftKey && (e.metaKey || e.ctrlKey) && ["s", "S", "3", "4", "5"].includes(e.key));
      const devtools = e.key === "F12" || ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "I", "j", "J", "c", "C"].includes(e.key));
      if (shot || devtools) {
        e.preventDefault();
        log("screenshot_key");
        violation.current?.("screenshot_key");
        setWarning(true);
      }
    };
    const onFullscreen = () => {
      if (!document.fullscreenElement) log("fullscreen_exit");
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("copy", onClipboard);
    document.addEventListener("cut", onClipboard);
    document.addEventListener("paste", onClipboard);
    document.addEventListener("contextmenu", onContext);
    window.addEventListener("keyup", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("copy", onClipboard);
      document.removeEventListener("cut", onClipboard);
      document.removeEventListener("paste", onClipboard);
      document.removeEventListener("contextmenu", onContext);
      window.removeEventListener("keyup", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [active, leave, back, log]);

  const requestFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
    } catch {
      /* not supported (iOS Safari) or blocked: detection still works */
    }
  }, []);

  const exitFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
    } catch {
      /* ignore */
    }
  }, []);

  return { events, leaves, warning, dismissWarning: () => setWarning(false), log, requestFullscreen, exitFullscreen };
}
