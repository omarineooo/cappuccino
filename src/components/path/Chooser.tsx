"use client";

import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { CUSTOM_MAX, CUSTOM_MIN, type PathState } from "@/lib/path";
import { FIELDS } from "@/lib/data/fields";
import { pathService } from "@/lib/services/path";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { BrewingCup } from "@/components/widgets/BrewingCup";

interface Props {
  customLeft: number;
  userId: string | null;
  same: (id: string | null) => boolean;
  onChosen: (state: PathState) => void;
  /** Set when the student already has a path and is changing it. */
  onKeep?: () => void;
}

export function Chooser({ customLeft, userId, same, onChosen, onKeep }: Props) {
  const { d, locale } = useI18n();
  const [fieldId, setFieldId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const field = FIELDS.find((f) => f.id === fieldId);
  const own = text.trim();
  const ownOk = own.length >= CUSTOM_MIN && own.length <= CUSTOM_MAX;
  const ready = !!field && (focusId !== null || (customLeft > 0 && ownOk));

  const submit = async () => {
    if (!field || !ready || busy) return;
    const was = userId;
    setError(null);
    setBusy(true);
    try {
      const state = focusId !== null ? await pathService.choose(field.id, focusId) : await pathService.chooseOwn(field.id, own);
      if (same(was)) onChosen(state);
    } catch (e) {
      if (!same(was)) return;
      const { status, message } = e as { status?: number; message?: string };
      setError(status && status >= 400 && status < 500 && message ? message : d.path.failedChoose);
    } finally {
      if (same(was)) setBusy(false);
    }
  };

  if (busy && field && focusId === null) {
    return (
      <section className="grain relative mx-auto max-w-2xl overflow-hidden rounded-[28px] bg-night p-8 text-center text-crema md:p-12" role="status" aria-live="polite">
        <BrewingCup intense className="mx-auto h-36 w-auto" />
        <h2 className="display mt-4 text-3xl">{d.path.researching}</h2>
        <p className="mt-1 font-semibold text-caramel">{own}</p>
        <p className="mx-auto mt-3 max-w-[46ch] text-crema/75">{d.path.researchingDesc}</p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl" aria-labelledby="chooser-title">
      <p className="text-sm font-semibold text-mocha">{field ? d.path.stepFocus : d.path.stepField}</p>
      <h2 id="chooser-title" className="display mt-1 text-[clamp(1.8rem,4vw,2.6rem)]">
        {field ? d.path.focusTitle : d.path.fieldTitle}
      </h2>

      {!field ? (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => setFieldId(f.id)}
                className="flex h-full w-full flex-col items-start rounded-[20px] bg-white p-5 text-start shadow-[inset_0_0_0_1px_rgb(53_37_31/0.12)] transition-[background-color,box-shadow] hover:bg-crema-2 hover:shadow-[inset_0_0_0_2px_var(--color-mocha)]"
              >
                <span className="text-lg font-bold">{f.name[locale]}</span>
                <span className="mt-1 text-sm text-muted">{f.line[locale]}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4">
          <p className="text-muted">
            <b className="text-espresso">{field.name[locale]}</b> · {d.path.focusDesc}
          </p>
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={d.path.focusTitle}>
            {field.focuses.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={focusId === f.id}
                onClick={() => {
                  setFocusId(focusId === f.id ? null : f.id);
                  setText("");
                }}
                className={cn(
                  "h-10 rounded-full px-4 text-sm font-semibold transition-colors",
                  focusId === f.id ? "bg-espresso text-crema" : "bg-white text-espresso shadow-[inset_0_0_0_1px_rgb(53_37_31/0.14)] hover:bg-crema-2",
                )}
              >
                {f.name[locale]}
              </button>
            ))}
          </div>

          <Field
            className="mt-6"
            label={d.path.ownLabel}
            value={text}
            maxLength={CUSTOM_MAX}
            disabled={customLeft <= 0}
            onChange={(e) => {
              setText(e.target.value);
              setFocusId(null);
            }}
            hint={
              customLeft > 0
                ? `${d.path.ownHint.replace("{min}", String(CUSTOM_MIN)).replace("{max}", String(CUSTOM_MAX))} ${d.path.customLeft.replace("{n}", String(customLeft))}`
                : d.path.customNone
            }
            inputClassName="disabled:cursor-not-allowed disabled:opacity-60"
          />

          {error && (
            <p role="alert" className="mt-4 text-sm font-medium text-bad">
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button variant="ghost" onClick={() => {
                setFieldId(null);
                setFocusId(null);
                setText("");
                setError(null);
              }} className="gap-1.5">
              <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden />
              {d.path.back}
            </Button>
            <Button onClick={submit} disabled={!ready || busy}>
              {d.path.map}
            </Button>
          </div>
        </div>
      )}

      <div className="mt-8">
        {onKeep ? (
          <Button variant="ghost" size="sm" onClick={onKeep}>
            {d.path.keep}
          </Button>
        ) : (
          <ButtonLink href="/dashboard" variant="ghost" size="sm">
            {d.path.skip}
          </ButtonLink>
        )}
      </div>
    </section>
  );
}
