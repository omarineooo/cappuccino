"use client";

import { useCallback, useEffect, useRef } from "react";
import { MAX_OPS, type JournalOp, type SolveRequestBody } from "@/lib/solve-journal";
import type { Language, SolveProof } from "@/lib/types";
import type { LevelAward } from "@/lib/level";

/**
 * Sends the edits of one problem to the server, which rebuilds the code from them.
 * Losing this file's work loses the points, nothing else: solving and judging go on.
 */

const EVERY_MS = 15_000;

async function call<T>(body: SolveRequestBody): Promise<{ status: number; data: T | null }> {
  try {
    const response = await fetch("/api/solve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { status: response.status, data: response.ok ? ((await response.json()) as T) : null };
  } catch {
    return { status: 0, data: null };
  }
}

export interface Answered {
  correct: boolean;
  left: number;
  award?: LevelAward;
}

/** Null when the answer did not reach the server. */
export const answerProof = async (problemId: string, proof: Extract<SolveProof, { status: "question" }>, answers: string[]): Promise<Answered | null> =>
  (await call<Answered>({ action: "answer", problemId, id: proof.id, answers })).data;

export function useSolveJournal(problemId: string, language: Language, active: boolean, fresh: boolean) {
  const queue = useRef<JournalOp[]>([]);
  /** How many edits the server has: the number of the first one in the queue. */
  const sent = useRef(0);
  const sid = useRef<string | null>(null);
  const busy = useRef<Promise<number> | null>(null);
  const starting = useRef<Promise<void> | null>(null);
  const startLanguage = useRef(language);
  useEffect(() => {
    if (!active) startLanguage.current = language;
  }, [active, language]);

  /** Sends what is waiting. Returns how many seconds the server wants before the rest. */
  const flush = useCallback((): Promise<number> => {
    busy.current ??= (async () => {
      while (sid.current && queue.current.length) {
        const ops = queue.current.slice(0, MAX_OPS);
        const { status, data } = await call<{ seq: number; wait: number }>({ action: "type", problemId, sid: sid.current, seq: sent.current, ops });
        // Refused for good (another window took over): stop asking. Anything else is tried again later.
        if (status === 409 || status === 400) sid.current = null;
        if (!data) return 0;
        queue.current.splice(0, data.seq - sent.current);
        sent.current = data.seq;
        if (data.wait > 0) return data.wait;
      }
      return 0;
    })().finally(() => {
      busy.current = null;
    });
    return busy.current;
  }, [problemId]);

  /** Bumped by every start, so that an older one still waiting gives up. */
  const turn = useRef(0);
  const start = useCallback(
    async (clean: boolean) => {
      const mine = ++turn.current;
      queue.current = [];
      sent.current = 0;
      sid.current = null;
      for (let tries = 0; mine === turn.current && tries < 4; tries++) {
        const { status, data } = await call<{ sid: string }>({ action: "start", problemId, language: startLanguage.current, fresh: clean });
        if (mine !== turn.current) return;
        if (data) {
          sid.current = data.sid;
          return;
        }
        if (status === 400 || status === 401 || status === 403 || status === 503) return;
        await new Promise((resolve) => setTimeout(resolve, 2000 * (tries + 1)));
      }
    },
    [problemId],
  );

  useEffect(() => {
    if (!active) return;
    starting.current = start(fresh);
    const timer = setInterval(() => void flush(), EVERY_MS);
    return () => {
      clearInterval(timer);
      void flush();
      turn.current += 1;
    };
  }, [active, fresh, start, flush]);

  const record = useCallback(
    (ops: JournalOp[]) => {
      if (active) queue.current.push(...ops);
    },
    [active],
  );

  /** The code went back to the starter. A session that was lost begins again here. */
  const reset = useCallback(
    (lang: Language) => {
      if (!active) return;
      if (sid.current) queue.current.push({ r: 1 });
      else {
        startLanguage.current = lang;
        starting.current = start(true);
      }
    },
    [active, start],
  );

  /** Before a submit: everything typed so far has to be there. */
  const settle = useCallback(async (): Promise<number> => {
    await Promise.race([starting.current, new Promise((resolve) => setTimeout(resolve, 5000))]);
    await busy.current;
    const wait = await flush();
    if (wait === 0 || wait > 5) return wait;
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
    return flush();
  }, [flush]);

  return { record, reset, settle };
}
