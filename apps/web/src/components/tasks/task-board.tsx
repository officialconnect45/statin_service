"use client";

import type { TaskRecord, TeamMemberRecord } from "@statin/types";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/tasks/avatar";
import { DeadlineBadge, LocalTime } from "@/components/tasks/local-time";
import { StatusBadge } from "@/components/tasks/status-badge";
import { useNow } from "@/components/tasks/use-mounted";
import { isClosedStatus } from "@/lib/tasks/status";

type Filter = { kind: "all" } | { kind: "mine" } | { kind: "created" } | { kind: "overdue" } | { kind: "member"; id: string };

/** Current (or past) tasks with quick filters. Filtering happens in the browser. */
export function TaskBoard({
  tasks,
  members,
  currentMemberId,
  emptyTitle,
  emptyText,
  showFilters = true,
}: {
  tasks: TaskRecord[];
  members: TeamMemberRecord[];
  currentMemberId: string;
  emptyTitle: string;
  emptyText: string;
  showFilters?: boolean;
}) {
  const [filter, setFilter] = useState<Filter>({ kind: "all" });
  const now = useNow();
  const mounted = now !== null;

  const overdue = (task: TaskRecord) => now !== null && !isClosedStatus(task.status) && new Date(task.deadline).getTime() < now;

  const visible = tasks.filter((task) => {
    switch (filter.kind) {
      case "mine":
        return task.assignee.id === currentMemberId;
      case "created":
        return task.createdBy.id === currentMemberId;
      case "overdue":
        return overdue(task);
      case "member":
        return task.assignee.id === filter.id;
      default:
        return true;
    }
  });

  const tabs: { label: string; filter: Filter; count: number }[] = [
    { label: "All", filter: { kind: "all" }, count: tasks.length },
    { label: "Assigned to me", filter: { kind: "mine" }, count: tasks.filter((t) => t.assignee.id === currentMemberId).length },
    { label: "Created by me", filter: { kind: "created" }, count: tasks.filter((t) => t.createdBy.id === currentMemberId).length },
    ...(mounted && tasks.some((t) => !isClosedStatus(t.status)) ? [{ label: "Overdue", filter: { kind: "overdue" } as Filter, count: tasks.filter(overdue).length }] : []),
  ];
  const same = (a: Filter, b: Filter) => a.kind === b.kind && (a.kind !== "member" || (b.kind === "member" && a.id === b.id));

  return (
    <div>
      {showFilters ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="group" aria-label="Filter tasks" className="flex flex-wrap gap-2">
            {tabs.map((tab) => {
              const current = same(tab.filter, filter);
              return (
                <button
                  key={tab.label}
                  type="button"
                  aria-pressed={current}
                  onClick={() => setFilter(tab.filter)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                    current ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-soft hover:border-ink/40"
                  }`}
                >
                  {tab.label} <span className={current ? "text-white/70" : "text-mist"}>{tab.count}</span>
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-sm text-mist">
            Assignee
            <select
              value={filter.kind === "member" ? filter.id : ""}
              onChange={(event) => setFilter(event.target.value ? { kind: "member", id: event.target.value } : { kind: "all" })}
              className="rounded-full border border-line bg-white px-3 py-1.5 text-sm text-ink outline-none focus:border-cobalt"
            >
              <option value="">Everyone</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}

      {visible.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-line bg-white px-6 py-14 text-center">
          <p className="text-lg font-medium">{tasks.length === 0 ? emptyTitle : "Nothing matches this filter"}</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-mist">{tasks.length === 0 ? emptyText : "Try another filter."}</p>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-3xl border border-line bg-white">
          {visible.map((task) => {
            const closed = isClosedStatus(task.status);
            return (
              <li key={task.id}>
                <Link
                  href={`/tasks/${task.id}`}
                  className={`flex flex-col gap-3 px-5 py-5 transition-colors hover:bg-paper sm:flex-row sm:items-center sm:gap-5 sm:px-6 ${
                    overdue(task) ? "border-l-4 border-l-rose-400" : ""
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={task.status} />
                      <span className="font-medium text-ink">{task.title}</span>
                    </span>
                    {task.details ? <span className="mt-1 line-clamp-1 block text-sm text-ink-soft">{task.details}</span> : null}
                    <span className="mt-2 block text-xs text-mist">
                      Assigned <LocalTime iso={task.assignedAt} /> by {task.createdBy.id === currentMemberId ? "you" : task.createdBy.name}
                      {closed && task.completedAt ? (
                        <>
                          {" · "}
                          {task.status === "completed" ? "completed" : "closed"} <LocalTime iso={task.completedAt} />
                        </>
                      ) : null}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-wrap items-center gap-3 sm:flex-col sm:items-end">
                    <span className="flex items-center gap-2 text-sm">
                      <Avatar name={task.assignee.name} seed={task.assignee.username} size="sm" />
                      <span className={task.assignee.id === currentMemberId ? "font-medium text-cobalt" : "text-ink"}>
                        {task.assignee.id === currentMemberId ? "You" : task.assignee.name}
                      </span>
                    </span>
                    <DeadlineBadge iso={task.deadline} closed={closed} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
