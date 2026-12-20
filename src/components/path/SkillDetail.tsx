"use client";

import { useState } from "react";
import { ExternalLink, X } from "lucide-react";
import type { PathLink, SkillView } from "@/lib/path";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { BADGE } from "./SkillMap";

const KINDS: PathLink["kind"][] = ["read", "practice", "project"];

function host(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

interface Props {
  skill: SkillView;
  links: PathLink[] | undefined;
  note: string | undefined;
  canBrew: boolean;
  brewing: boolean;
  onBrew: () => void;
  onLinks: () => Promise<void>;
  onCoach: () => Promise<void>;
  onClose: () => void;
}

/** Everything about one skill. Server text (names, notes, titles) is rendered as plain text only. */
export function SkillDetail({ skill, links, note, canBrew, brewing, onBrew, onLinks, onCoach, onClose }: Props) {
  const { d, locale } = useI18n();
  const [busy, setBusy] = useState<"links" | "coach" | null>(null);
  const [failed, setFailed] = useState<"links" | "coach" | null>(null);

  const run = async (what: "links" | "coach", fn: () => Promise<void>) => {
    if (busy) return;
    setFailed(null);
    setBusy(what);
    try {
      await fn();
    } catch {
      setFailed(what);
    } finally {
      setBusy(null);
    }
  };

  const stats = [
    [d.path.level, skill.level ?? "—"],
    [d.path.tried, skill.tried],
    [d.path.solved, skill.solved],
    [d.path.wrong, skill.wrong],
    [d.path.hints, skill.hints],
  ] as const;

  return (
    <section id="skill-detail" aria-labelledby="skill-detail-title" className="mt-4 rounded-2xl bg-white p-5 shadow-[inset_0_0_0_1px_rgb(53_37_31/0.1)] md:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="skill-detail-title" className="break-words text-lg font-bold">
            {skill.name[locale]}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", BADGE[skill.state])}>{d.path.states[skill.state]}</span>
            {d.path.stateHelp[skill.state]}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label={d.path.close} className="-m-1 shrink-0 rounded-full p-1.5 text-muted hover:bg-crema-2 hover:text-espresso">
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-xl bg-crema/60 px-3 py-2">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-lg font-extrabold tabular-nums" dir="ltr">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={onBrew} disabled={brewing || !canBrew}>
          {d.path.brewFor}
        </Button>
        {!links && (
          <Button size="sm" variant="ghost" onClick={() => run("links", onLinks)} disabled={busy !== null}>
            {busy === "links" ? d.path.linksLoading : d.path.linksShow}
          </Button>
        )}
        {skill.tried > 0 && !note && (
          <Button size="sm" variant="ghost" onClick={() => run("coach", onCoach)} disabled={busy !== null}>
            {busy === "coach" ? d.path.coachLoading : d.path.coach}
          </Button>
        )}
      </div>

      <div aria-live="polite">
        {failed && (
          <p role="alert" className="mt-3 text-sm font-medium text-bad">
            {failed === "links" ? d.path.linksFailed : d.path.coachFailed}
          </p>
        )}
        {busy && <p className="mt-3 text-sm text-muted">{busy === "links" ? d.path.linksLoading : d.path.coachLoading}</p>}
      </div>

      {note && (
        <div className="mt-4 rounded-2xl bg-crema/60 p-4">
          <h4 className="text-sm font-semibold text-mocha">{d.path.coachTitle}</h4>
          <p className="mt-1 whitespace-pre-line break-words text-sm">{note}</p>
        </div>
      )}

      {links && (
        <div className="mt-4">
          <h4 className="text-sm font-semibold text-mocha">{d.path.linksTitle}</h4>
          {links.length === 0 ? (
            <p className="mt-2 text-sm text-muted">{d.path.linksEmpty}</p>
          ) : (
            KINDS.map((kind) => {
              const group = links.filter((l) => l.kind === kind);
              if (!group.length) return null;
              return (
                <div key={kind} className="mt-3">
                  <h5 className="text-xs font-bold uppercase tracking-wide text-muted">{d.path.kinds[kind]}</h5>
                  <ul className="mt-1.5 space-y-1.5">
                    {group.map((l, i) => (
                      <li key={`${l.url}-${i}`} className="rounded-xl bg-crema/60 px-3 py-2 text-sm">
                        {l.url.startsWith("https://") ? (
                          <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex max-w-full items-center gap-1.5 font-semibold text-mocha underline-offset-2 hover:text-espresso hover:underline">
                            <span className="break-words">{l.title}</span>
                            <ExternalLink className="size-3.5 shrink-0 rtl:-scale-x-100" aria-hidden />
                            <span className="sr-only">({d.path.newTab})</span>
                          </a>
                        ) : (
                          <span className="font-semibold break-words">{l.title}</span>
                        )}
                        {l.url.startsWith("https://") && host(l.url) && (
                          <span className="ms-2 text-xs text-muted" dir="ltr">
                            {host(l.url)}
                          </span>
                        )}
                        {l.note && <p className="mt-0.5 break-words text-muted">{l.note}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
