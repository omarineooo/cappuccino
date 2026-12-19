"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { SolveProof } from "@/lib/types";

/** The question after Accepted: what does your own code print? The server keeps the time. */
export function ProofQuestion({ proof, onAnswer }: { proof: Extract<SolveProof, { status: "question" }>; onAnswer: (answers: string[]) => Promise<void> }) {
  const { d } = useI18n();
  const [answers, setAnswers] = useState<string[]>(() => proof.inputs.map(() => ""));
  const [left, setLeft] = useState(proof.seconds);
  const [sending, setSending] = useState(false);
  const done = useRef(false);

  const send = async () => {
    if (done.current) return;
    done.current = true;
    setSending(true);
    await onAnswer(answers);
  };
  const latest = useRef(send);
  useEffect(() => {
    latest.current = send;
  });

  useEffect(() => {
    const end = Date.now() + proof.seconds * 1000;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) {
        clearInterval(timer);
        void latest.current();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [proof]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-night/70 p-5 backdrop-blur-sm">
      <motion.form
        initial={{ y: 30, opacity: 0, scale: 0.96 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="proof-title"
        aria-describedby="proof-lead"
        className="m-auto w-full max-w-md rounded-[28px] bg-night p-7 text-crema shadow-[var(--shadow-lift)]"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <div className="flex items-center justify-between">
          <span className="flex size-12 items-center justify-center rounded-full bg-caramel/15 text-caramel">
            <ScanSearch className="size-6" aria-hidden />
          </span>
          <span className="rounded-full bg-crema/8 px-3 py-1.5 text-sm font-semibold tabular-nums" dir="ltr" role="timer" aria-label={d.proof.timeLeft}>
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </span>
        </div>
        <h2 id="proof-title" className="display mt-4 text-2xl">
          {d.proof.title}
        </h2>
        <p id="proof-lead" className="mt-2 text-sm text-crema/75">
          {d.proof.lead}
        </p>
        <div className="mt-5 space-y-4">
          {proof.inputs.map((input, i) => (
            <div key={i} className="rounded-2xl bg-night-2 p-3.5">
              <p className="text-xs font-semibold text-crema/60">{d.solve.input}</p>
              <pre className="code mt-1 overflow-x-auto whitespace-pre-wrap break-words text-sm" dir="ltr">
                {input}
              </pre>
              <label className="mt-3 block text-xs font-semibold text-crema/60" htmlFor={`proof-${i}`}>
                {d.proof.prints}
              </label>
              <input
                id={`proof-${i}`}
                dir="ltr"
                autoFocus={i === 0}
                autoComplete="off"
                spellCheck={false}
                maxLength={100}
                disabled={sending}
                value={answers[i]}
                onChange={(e) => setAnswers((all) => all.map((old, k) => (k === i ? e.target.value : old)))}
                className="code mt-1 h-10 w-full rounded-lg bg-night-3 px-3 text-sm text-crema outline-none focus-visible:ring-2 focus-visible:ring-caramel"
              />
            </div>
          ))}
        </div>
        <Button variant="cream" type="submit" className="mt-6 w-full" disabled={sending || answers.some((answer) => !answer.trim())}>
          {d.proof.send}
        </Button>
      </motion.form>
    </div>
  );
}
