"use client";

import { useState } from "react";
import { ArrowUpRight, Check, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { services } from "@/lib/services";
import type { UserProfile } from "@/lib/types";
import { rankFor } from "@/lib/utils";

type Note = { kind: "error" | "ok" | "info"; text: string } | null;

/**
 * Codeforces card: link a handle, read its real rating from Codeforces, and
 * keep it on the account. Everything is checked against the public API before
 * anything is saved, so a typo never ends up on the profile.
 */
export function CodeforcesCard({ profile, onChange }: { profile: UserProfile; onChange: (patch: Partial<UserProfile>) => void }) {
  const { d } = useI18n();
  const saved = profile.cfHandle ?? "";
  const [editing, setEditing] = useState(!saved);
  const [value, setValue] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);

  const run = async (handle: string, mode: "link" | "refresh") => {
    const clean = handle.trim();
    if (!clean || busy) return;
    setBusy(true);
    setNote(null);
    try {
      const result = await services.codeforces.resolve(clean);
      if (result.status !== "found") {
        setNote({ kind: "error", text: result.status === "not-found" ? d.profile.cfNotFound : d.profile.cfNetwork });
        return;
      }
      const found = result.user;
      const stored = await services.profile.saveCodeforces(found.handle, found.rating);
      onChange({ cfHandle: found.handle, cfRating: found.rating });
      setValue(found.handle);
      setEditing(false);
      setNote(
        stored
          ? { kind: "ok", text: mode === "link" ? d.profile.cfSaved : d.profile.cfUpdated }
          : { kind: "info", text: d.profile.cfLocalOnly },
      );
    } catch {
      setNote({ kind: "error", text: d.profile.cfNetwork });
    } finally {
      setBusy(false);
    }
  };

  const rating = profile.cfRating ?? null;
  const rank = rating != null ? rankFor(rating) : null;

  return (
    <section className="flex flex-col rounded-[24px] bg-crema-2 p-6 md:col-span-5 md:p-8">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <span className="grid size-7 place-items-center rounded-md bg-espresso text-[11px] font-black text-crema" aria-hidden>
          CF
        </span>
        {d.profile.codeforces}
      </h2>

      {saved && !editing ? (
        <>
          <p className="mt-5 text-sm text-muted">{d.profile.cfHandle}</p>
          <p className="flex items-center gap-2 font-bold" dir="ltr">
            {saved}
            <button
              type="button"
              onClick={() => {
                setValue(saved);
                setEditing(true);
                setNote(null);
              }}
              className="text-xs font-semibold text-mocha hover:text-espresso"
            >
              {d.profile.cfChange}
            </button>
          </p>

          <p className="mt-4 text-sm text-muted">{d.profile.cfRating}</p>
          {rating != null && rank ? (
            <p className="display flex flex-wrap items-baseline gap-x-2 text-4xl tabular-nums" dir="ltr">
              <span style={{ color: rank.color }}>{rating}</span>
              <span className="text-base font-semibold text-muted">{d.ranks[rank.key]}</span>
            </p>
          ) : (
            <p className="text-sm">{d.profile.cfNoRating}</p>
          )}

          <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-6">
            <a
              href={`https://codeforces.com/profile/${encodeURIComponent(saved)}`}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-mocha hover:text-espresso"
            >
              {d.profile.cfLink}
              <ArrowUpRight className="size-4 rtl:-scale-x-100" aria-hidden />
            </a>
            <button
              type="button"
              onClick={() => run(saved, "refresh")}
              disabled={busy}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-mocha hover:text-espresso disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />}
              {d.profile.cfRefresh}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-5 text-sm text-muted">{saved ? d.profile.cfChange : d.profile.cfNone}</p>
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run(value, "link");
            }}
          >
            <input
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (note) setNote(null);
              }}
              placeholder={d.profile.handlePlaceholder}
              dir="ltr"
              spellCheck={false}
              autoComplete="off"
              aria-label={d.profile.linkHandle}
              className="h-11 min-w-0 flex-1 rounded-[var(--radius-btn)] bg-white px-4 text-sm shadow-[inset_0_0_0_1px_rgb(53_37_31/0.14)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-mocha)]"
            />
            <Button type="submit" variant="primary" disabled={!value.trim() || busy} aria-label={d.profile.linkHandle}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {busy ? d.profile.cfLinking : d.profile.cfLinkButton}
            </Button>
            {saved && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setEditing(false);
                  setValue(saved);
                  setNote(null);
                }}
              >
                {d.profile.cfCancel}
              </Button>
            )}
          </form>
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted">
            <ExternalLink className="size-3.5" aria-hidden />
            codeforces.com
          </p>
        </>
      )}

      {note && (
        <p
          role={note.kind === "error" ? "alert" : "status"}
          className={
            note.kind === "error"
              ? "mt-3 inline-flex items-start gap-1.5 text-sm font-semibold text-bad"
              : note.kind === "ok"
                ? "mt-3 inline-flex items-start gap-1.5 text-sm font-semibold text-ok"
                : "mt-3 inline-flex items-start gap-1.5 text-sm text-muted"
          }
        >
          {note.kind === "ok" && <Check className="mt-0.5 size-4 shrink-0" aria-hidden />}
          {note.text}
        </p>
      )}
    </section>
  );
}
