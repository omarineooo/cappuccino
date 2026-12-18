"use client";

import { use } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useApp } from "@/lib/store/AppStore";
import { SolveWorkspace } from "@/components/solve/SolveWorkspace";
import { ButtonLink } from "@/components/ui/Button";
import { PageLoader } from "@/components/ui/PageLoader";

export function BaristaSolve({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { d } = useI18n();
  const { brewed, ready } = useApp();
  const problem = brewed.find((p) => p.id === id);

  if (!ready) return <PageLoader />;
  if (!problem)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center">
        <p className="text-lg font-semibold">{d.solve.notFound}</p>
        <ButtonLink href="/barista">{d.barista.title}</ButtonLink>
      </div>
    );
  return <SolveWorkspace problem={problem} backHref="/barista" />;
}
