"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import { useNowMinute } from "@/lib/persistent";

/** Relative time. Renders nothing on the server so server and client HTML match. */
export function TimeAgo({ iso }: { iso: string }) {
  const { d } = useI18n();
  const minute = useNowMinute();
  if (minute == null) return null;
  const mins = Math.max(0, Math.round(minute - new Date(iso).getTime() / 60_000));
  const text =
    mins < 1 ? d.common.justNow : mins < 60 ? `${mins} ${d.common.minutesAgo}` : mins < 1440 ? `${Math.round(mins / 60)} ${d.common.hoursAgo}` : `${Math.round(mins / 1440)} ${d.common.daysAgo}`;
  return <time dateTime={iso}>{text}</time>;
}
