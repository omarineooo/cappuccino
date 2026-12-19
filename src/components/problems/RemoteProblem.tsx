"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { SolveWorkspace } from "@/components/solve/SolveWorkspace";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { services } from "@/lib/services";
import type { Problem } from "@/lib/types";

type State = { phase: "loading" } | { phase: "ready"; problem: Problem } | { phase: "missing" };

/**
 * A problem that is not in the bundled 19: it comes from the archive in
 * Supabase through the service layer. The page is prerendered for the bundled
 * problems, so this only runs for imported ids.
 */
export function RemoteProblem({ id }: { id: string }) {
  const { d } = useI18n();
  const [state, setState] = useState<State>({ phase: "loading" });

  useEffect(() => {
    let alive = true;
    services.problems
      .get(id)
      .then((problem) => {
        if (alive) setState(problem ? { phase: "ready", problem } : { phase: "missing" });
      })
      .catch(() => {
        if (alive) setState({ phase: "missing" });
      });
    return () => {
      alive = false;
    };
  }, [id]);

  if (state.phase === "loading") {
    return (
      <div className="mx-auto flex min-h-[60svh] max-w-5xl items-center justify-center gap-2 px-4 text-muted">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        <span className="text-sm">{d.common.loading}</span>
      </div>
    );
  }

  if (state.phase === "missing") {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-4 px-4 py-16 sm:px-6">
        <h1 className="display text-[clamp(1.9rem,4.5vw,2.8rem)]">{d.solve.notFound}</h1>
        <p className="text-muted" dir="ltr">
          {id}
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/problems">{d.solve.back}</ButtonLink>
          <Link href="/" className="inline-flex h-11 items-center px-2 text-sm font-semibold text-mocha hover:text-espresso">
            {d.common.notFoundCta}
          </Link>
        </div>
      </div>
    );
  }

  return <SolveWorkspace problem={state.problem} backHref="/problems" />;
}
