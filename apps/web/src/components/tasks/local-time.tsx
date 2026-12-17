"use client";

import { useMounted, useNow } from "@/components/tasks/use-mounted";

const DATE_TIME: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
};

export function formatLocal(iso: string, options: Intl.DateTimeFormatOptions = DATE_TIME) {
  return new Intl.DateTimeFormat(undefined, options).format(new Date(iso));
}

/** A date and time in the viewer's own time zone. */
export function LocalTime({ iso, className = "" }: { iso: string; className?: string }) {
  const mounted = useMounted();
  return (
    <time dateTime={iso} className={className}>
      {mounted ? formatLocal(iso) : <span className="inline-block h-3 w-28 animate-pulse rounded bg-line align-middle" />}
    </time>
  );
}

function relative(ms: number) {
  const abs = Math.abs(ms);
  const minutes = Math.round(abs / 60_000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(abs / 3_600_000);
  if (hours < 48) return `${hours} h`;
  return `${Math.round(abs / 86_400_000)} days`;
}

/** Deadline with an "overdue / due in" hint. Closed tasks show the date only. */
export function DeadlineBadge({ iso, closed = false }: { iso: string; closed?: boolean }) {
  const now = useNow();
  if (now === null) return <span className="inline-block h-5 w-24 animate-pulse rounded-full bg-line" />;

  const diff = new Date(iso).getTime() - now;
  const tone = closed
    ? "bg-paper-deep text-mist"
    : diff < 0
      ? "bg-rose-50 text-rose-700"
      : diff < 24 * 3_600_000
        ? "bg-amber-50 text-amber-700"
        : "bg-paper-deep text-ink-soft";
  const hint = closed ? null : diff < 0 ? `Overdue ${relative(diff)}` : `Due in ${relative(diff)}`;

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="8" cy="8" r="6" />
        <path d="M8 4.5V8l2.5 1.5" strokeLinecap="round" />
      </svg>
      {hint ? `${hint} · ` : ""}
      {formatLocal(iso, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
    </span>
  );
}
