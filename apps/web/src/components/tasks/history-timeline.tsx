import type { TaskHistoryEntry } from "@statin/types";
import Link from "next/link";
import { LocalTime } from "@/components/tasks/local-time";
import { statusLabel } from "@/lib/tasks/status";

function Describe({ entry }: { entry: TaskHistoryEntry }) {
  const who = <span className="font-medium text-ink">{entry.byName}</span>;
  switch (entry.action) {
    case "created":
      return <>{who} created the task and assigned it to <span className="font-medium text-ink">{entry.to}</span></>;
    case "status":
      return (
        <>
          {who} changed status from <span className="font-medium text-ink">{statusLabel(entry.from)}</span> to{" "}
          <span className="font-medium text-ink">{statusLabel(entry.to)}</span>
        </>
      );
    case "reassigned":
      return (
        <>
          {who} reassigned it from <span className="font-medium text-ink">{entry.from}</span> to{" "}
          <span className="font-medium text-ink">{entry.to}</span>
        </>
      );
    case "deadline":
      return (
        <>
          {who} moved the deadline from {entry.from ? <LocalTime iso={entry.from} /> : "—"} to{" "}
          {entry.to ? <LocalTime iso={entry.to} className="font-medium text-ink" /> : "—"}
        </>
      );
    case "edited":
      return <>{who} edited the title or details</>;
    case "note":
      return <>{who} added a note</>;
  }
}

const DOT: Record<TaskHistoryEntry["action"], string> = {
  created: "bg-cobalt",
  status: "bg-violet-500",
  reassigned: "bg-sky-500",
  deadline: "bg-amber-500",
  edited: "bg-slate-400",
  note: "bg-emerald-500",
};

/** Newest first. Pass `task` on activity feeds to link each entry to its task. */
export function HistoryTimeline({
  entries,
  task,
}: {
  entries: (TaskHistoryEntry & { taskId?: string; taskTitle?: string })[];
  task?: "link";
}) {
  if (entries.length === 0) return <p className="text-sm text-mist">No updates yet.</p>;

  return (
    <ol className="relative space-y-6 border-l border-line pl-6">
      {entries.map((entry, index) => (
        <li key={`${entry.at}-${index}`} className="relative">
          <span aria-hidden="true" className={`absolute top-1.5 -left-[29px] h-2.5 w-2.5 rounded-full ring-4 ring-white ${DOT[entry.action]}`} />
          <p className="text-sm text-ink-soft">
            <Describe entry={entry} />
            {task === "link" && entry.taskId ? (
              <>
                {" on "}
                <Link href={`/tasks/${entry.taskId}`} className="font-medium text-cobalt hover:underline">
                  {entry.taskTitle}
                </Link>
              </>
            ) : null}
          </p>
          {entry.note ? (
            <p className="mt-2 rounded-2xl bg-paper px-4 py-3 text-sm whitespace-pre-line text-ink">{entry.note}</p>
          ) : null}
          <p className="mt-1.5 text-xs text-mist">
            <LocalTime iso={entry.at} />
          </p>
        </li>
      ))}
    </ol>
  );
}
