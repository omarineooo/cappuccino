"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SendHorizontal, X } from "lucide-react";
import type { ChatMessage, JudgeResult, Language, Problem } from "@/lib/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { services } from "@/lib/services";
import { LogoMark } from "@/components/brand/Logo";
import { cn, uid } from "@/lib/utils";

/**
 * Barista chat about the current problem. Opens as a side sheet on desktop
 * and a bottom sheet on phones. Keeps the conversation while the page is open.
 */
export function ChatPanel({
  open,
  onClose,
  problem,
  code,
  language,
  result,
  seed,
}: {
  open: boolean;
  onClose: () => void;
  problem?: Problem;
  code?: string;
  language?: Language;
  result?: JudgeResult;
  /** A question to send as soon as the panel opens (e.g. "Why is it wrong?") */
  seed?: { id: number; text: string } | null;
}) {
  const { d, locale } = useI18n();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastSeed = useRef<number | null>(null);

  const send = useCallback(
    async (text: string) => {
      const q = text.trim();
      if (!q || streaming) return;
      const user: ChatMessage = { id: uid("m"), role: "user", content: q };
      const reply: ChatMessage = { id: uid("m"), role: "assistant", content: "" };
      const history = [...messages, user];
      setMessages([...history, reply]);
      setInput("");
      setStreaming(true);
      try {
        for await (const chunk of services.ai.chat({ problem, code, language, result, locale }, history)) {
          setMessages((ms) => ms.map((m) => (m.id === reply.id ? { ...m, content: m.content + chunk } : m)));
        }
      } catch (reason) {
        // Over the limit or busy: show the reason instead of an empty bubble.
        const why = reason instanceof Error ? reason.message : String(reason);
        setMessages((ms) => ms.map((m) => (m.id === reply.id ? { ...m, content: m.content ? `${m.content}\n\n${why}` : why } : m)));
      } finally {
        setStreaming(false);
      }
    },
    [messages, streaming, problem, code, language, result, locale],
  );

  useEffect(() => {
    if (open && seed && seed.id !== lastSeed.current) {
      lastSeed.current = seed.id;
      send(seed.text);
    }
  }, [open, seed, send]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 250);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-50 bg-night/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={d.chat.title}
            className="fixed inset-x-0 bottom-0 z-50 flex h-[82svh] flex-col rounded-t-[24px] bg-crema shadow-[var(--shadow-lift)] md:inset-y-3 md:end-3 md:start-auto md:h-auto md:w-[420px] md:rounded-[24px]"
            initial={{ y: "100%", x: 0 }}
            animate={{ y: 0, x: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
          >
            <header className="flex items-center justify-between border-b border-espresso/8 px-5 py-4">
              <span className="flex items-center gap-2.5 font-bold">
                <span className="flex size-9 items-center justify-center rounded-full bg-night">
                  <LogoMark className="h-4 w-auto text-crema" steam={false} />
                </span>
                {d.chat.title}
              </span>
              <button type="button" onClick={onClose} className="inline-flex size-9 items-center justify-center rounded-full hover:bg-crema-2" aria-label={d.nav.close}>
                <X className="size-5" />
              </button>
            </header>

            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {messages.length === 0 && <p className="rounded-2xl bg-crema-2 p-4 text-sm text-muted">{d.chat.empty}</p>}
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    "max-w-[88%] rounded-2xl px-4 py-2.5 text-[0.93rem] leading-relaxed whitespace-pre-wrap",
                    m.role === "user" ? "ms-auto rounded-ee-md bg-espresso text-crema" : "rounded-es-md bg-white text-espresso shadow-[var(--shadow-soft)]",
                  )}
                  dir="auto"
                >
                  {m.content || (
                    <span className="inline-flex gap-1 py-1" aria-label={d.common.loading}>
                      {[0, 1, 2].map((i) => (
                        <motion.span
                          key={i}
                          className="size-1.5 rounded-full bg-cappuccino"
                          animate={{ opacity: [0.3, 1, 0.3] }}
                          transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
                        />
                      ))}
                    </span>
                  )}
                </motion.div>
              ))}
            </div>

            <div className="border-t border-espresso/8 p-3">
              <div className="mb-2 flex flex-wrap gap-2">
                {d.chat.suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={streaming}
                    onClick={() => send(s)}
                    className="shrink-0 rounded-full bg-crema-2 px-3 py-1.5 text-xs font-medium text-espresso transition-colors hover:bg-caramel/50 disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
                className="flex items-end gap-2"
              >
                <label htmlFor="chat-input" className="sr-only">
                  {d.chat.placeholder}
                </label>
                <textarea
                  id="chat-input"
                  ref={inputRef}
                  rows={1}
                  value={input}
                  dir="auto"
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send(input);
                    }
                  }}
                  placeholder={d.chat.placeholder}
                  className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl bg-white px-4 py-2.5 text-[0.95rem] shadow-[inset_0_0_0_1px_rgb(53_37_31/0.14)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-mocha)]"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || streaming}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-espresso text-crema transition-[background-color,transform] hover:bg-espresso-hover active:scale-95 disabled:opacity-40"
                  aria-label={d.chat.send}
                >
                  <SendHorizontal className="size-5 rtl:-scale-x-100" />
                </button>
              </form>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
