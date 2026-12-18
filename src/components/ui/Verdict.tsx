"use client";

import { CheckCircle2, CircleAlert, Clock, Cpu, FileWarning, XCircle } from "lucide-react";
import type { Verdict } from "@/lib/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";

export const verdictStyle: Record<Verdict, { color: string; bg: string; Icon: typeof CheckCircle2 }> = {
  accepted: { color: "text-ok", bg: "bg-ok/10", Icon: CheckCircle2 },
  wrong_answer: { color: "text-bad", bg: "bg-bad/10", Icon: XCircle },
  time_limit: { color: "text-warn", bg: "bg-warn/10", Icon: Clock },
  memory_limit: { color: "text-warn", bg: "bg-warn/10", Icon: Cpu },
  runtime_error: { color: "text-bad", bg: "bg-bad/10", Icon: CircleAlert },
  compilation_error: { color: "text-info", bg: "bg-info/10", Icon: FileWarning },
};

export function VerdictBadge({ verdict, className, failedTest }: { verdict: Verdict; className?: string; failedTest?: number }) {
  const { d } = useI18n();
  const s = verdictStyle[verdict];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", s.color, s.bg, className)}>
      <s.Icon className="size-3.5" aria-hidden />
      <span>
        <bdi>{d.verdict[verdict]}</bdi>
        {failedTest && verdict !== "accepted" && verdict !== "compilation_error" ? ` ${d.solve.on} ${failedTest}` : ""}
      </span>
    </span>
  );
}
