"use client";

import { useSyncExternalStore } from "react";

/**
 * A tiny localStorage-backed store for useSyncExternalStore.
 * The server (and the hydration pass) always sees `initial`,
 * then the client switches to the saved value without an extra effect.
 */
export function createPersistentStore<T>(key: string, initial: T, parse: (raw: string) => T = JSON.parse, serialize: (v: T) => string = JSON.stringify) {
  let cache: T | undefined;
  const listeners = new Set<() => void>();

  const read = (): T => {
    if (cache !== undefined) return cache;
    try {
      const raw = window.localStorage.getItem(key);
      cache = raw == null ? initial : parse(raw);
    } catch {
      cache = initial;
    }
    return cache;
  };

  const set = (next: T | ((prev: T) => T)) => {
    const value = typeof next === "function" ? (next as (p: T) => T)(read()) : next;
    cache = value;
    try {
      window.localStorage.setItem(key, serialize(value));
    } catch {
      /* storage full or blocked: keep the in-memory value */
    }
    listeners.forEach((l) => l());
  };

  const subscribe = (l: () => void) => {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        cache = undefined;
        l();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  };

  const useValue = () => useSyncExternalStore(subscribe, read, () => initial);

  return { useValue, set, read };
}

const noop = () => () => {};
/** False on the server and during hydration, true afterwards. */
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/** Current minute, refreshed every minute; null on the server. */
const minuteListeners = new Set<() => void>();
let minuteTimer: ReturnType<typeof setInterval> | null = null;
let minuteNow = 0;
export function useNowMinute() {
  return useSyncExternalStore(
    (l) => {
      minuteListeners.add(l);
      if (!minuteTimer) {
        minuteTimer = setInterval(() => {
          minuteNow = Date.now();
          minuteListeners.forEach((fn) => fn());
        }, 60_000);
      }
      return () => {
        minuteListeners.delete(l);
        if (!minuteListeners.size && minuteTimer) {
          clearInterval(minuteTimer);
          minuteTimer = null;
        }
      };
    },
    () => {
      if (!minuteNow) minuteNow = Date.now();
      return Math.floor(minuteNow / 60_000);
    },
    () => null,
  );
}
