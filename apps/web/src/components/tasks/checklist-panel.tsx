"use client";

import type { ChecklistItem } from "@statin/types";
import { useOptimistic, useState, useTransition } from "react";
import { toggleChecklistItem } from "@/app/tasks/actions";

/** Tick items off on the task page. */
export function ChecklistPanel({ taskId, items }: { taskId: string; items: ChecklistItem[] }) {
  const [optimistic, apply] = useOptimistic(items, (current: ChecklistItem[], change: { id: string; done: boolean }) =>
    current.map((item) => (item.id === change.id ? { ...item, done: change.done } : item)),
  );
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const done = optimistic.filter((item) => item.done).length;

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper-deep">
          <div className="h-full rounded-full bg-emerald-500 transition-[width]" style={{ width: `${(done / optimistic.length) * 100}%` }} />
        </div>
        <span className="text-sm text-mist tabular-nums">
          {done}/{optimistic.length} done
        </span>
      </div>
      <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
        {optimistic.map((item) => (
          <li key={item.id}>
            <label className="flex cursor-pointer items-start gap-3 px-4 py-3 text-sm hover:bg-paper">
              <input
                type="checkbox"
                checked={item.done}
                onChange={(event) => {
                  const next = event.target.checked;
                  setError(null);
                  startTransition(async () => {
                    apply({ id: item.id, done: next });
                    const result = await toggleChecklistItem(taskId, item.id, next);
                    if (result.error) setError(result.error);
                  });
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
              />
              <span className={item.done ? "text-mist line-through" : "text-ink"}>{item.text}</span>
            </label>
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
