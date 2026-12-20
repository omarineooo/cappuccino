"use client";

import { useEffect, useState } from "react";
import { Compass, X } from "lucide-react";
import type { PathState } from "@/lib/path";
import { pathService } from "@/lib/services/path";
import { createPersistentStore } from "@/lib/persistent";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { ButtonLink } from "@/components/ui/Button";
import { Fallback } from "@/components/ui/Fallback";

/** "Not now" is remembered per account; the page stays in the nav. */
const dismissals = new Map<string, ReturnType<typeof createPersistentStore<boolean>>>();
function dismissStore(userId: string) {
  let store = dismissals.get(userId);
  if (!store) {
    store = createPersistentStore<boolean>(`cappuccino.path.dismissed.${userId}`, false, (raw) => raw === "1", (v) => (v ? "1" : "0"));
    dismissals.set(userId, store);
  }
  return store;
}

function Card({ userId }: { userId: string }) {
  const { d, locale } = useI18n();
  const store = dismissStore(userId);
  const dismissed = store.useValue();
  const [state, setState] = useState<{ userId: string; value: PathState } | null>(null);

  useEffect(() => {
    let live = true;
    pathService.load().then(
      (value) => live && setState({ userId, value }),
      () => {}, // a side card: the dashboard works without it
    );
    return () => {
      live = false;
    };
  }, [userId]);

  // The effect's cleanup drops an answer for another account; this drops one that was kept.
  const path = state?.userId === userId ? state.value.path : undefined;
  if (path === undefined) return null;
  if (!path && dismissed) return null;
  const next = path?.skills.find((s) => s.id === path.next.skill);

  return (
    <section className="relative flex flex-wrap items-center gap-4 rounded-[24px] bg-crema-2 p-5 md:p-6" aria-labelledby="path-card">
      <Compass className="size-8 shrink-0 text-mocha" aria-hidden />
      <div className="min-w-0 flex-1">
        <h2 id="path-card" className="font-bold">
          {path ? path.title[locale] : d.nav.path}
        </h2>
        <p className="text-sm text-muted">
          {path ? (
            next && (
              <>
                {d.path.cardNext}: <b className="text-espresso">{next.name[locale]}</b>
              </>
            )
          ) : (
            d.path.cardInvite
          )}
        </p>
      </div>
      <ButtonLink href="/path" size="sm" variant={path ? "primary" : "ghost"}>
        {path ? d.path.cardOpen : d.path.chooseField}
      </ButtonLink>
      {!path && (
        <button
          type="button"
          onClick={() => store.set(true)}
          aria-label={d.path.dismiss}
          title={d.path.dismiss}
          className="-m-1 rounded-full p-1.5 text-muted hover:bg-crema hover:text-espresso"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </section>
  );
}

export function PathCard() {
  const { user } = useApp();
  if (!user) return null;
  return (
    <Fallback to={null}>
      <Card key={user.id} userId={user.id} />
    </Fallback>
  );
}
