import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar } from "@/components/tasks/avatar";
import { HistoryTimeline } from "@/components/tasks/history-timeline";
import { DeadlineBadge, LocalTime } from "@/components/tasks/local-time";
import { TaskManagerBar, TaskManagerSkeleton, TaskManagerUnavailable } from "@/components/tasks/task-manager-bar";
import { StatusBadge } from "@/components/tasks/status-badge";
import { StatusForm } from "@/components/tasks/status-form";
import { TaskForm } from "@/components/tasks/task-form";
import { requireMember } from "@/lib/tasks/auth";
import { getTask, listTeam, TaskManagerUnavailableError } from "@/lib/tasks/api";
import { isClosedStatus } from "@/lib/tasks/status";

export const metadata: Metadata = { title: "Task" };

export default function TaskPage({ params }: PageProps<"/tasks/[id]">) {
  return (
    <Suspense fallback={<TaskManagerSkeleton label="Loading task" active="tasks" />}>
      <TaskDetail params={params} />
    </Suspense>
  );
}

async function TaskDetail({ params }: { params: PageProps<"/tasks/[id]">["params"] }) {
  const member = await requireMember();
  const { id } = await params;

  let task;
  let team;
  try {
    [task, team] = await Promise.all([getTask(member, id), listTeam(member)]);
  } catch (error) {
    if (!(error instanceof TaskManagerUnavailableError)) throw error;
    return (
      <>
        <TaskManagerBar member={member} active="tasks" />
        <TaskManagerUnavailable message={error.message} />
      </>
    );
  }
  if (!task) notFound();

  const closed = isClosedStatus(task.status);
  const canUpdate = member.admin || task.assignee.id === member.id || task.createdBy.id === member.id;
  const canEdit = member.admin || task.createdBy.id === member.id;
  // Keep the current assignee selectable even if they were disabled since.
  const assignable = team.some((person) => person.id === task.assignee.id) ? team : [task.assignee, ...team];

  const facts = [
    { label: "Assignee", value: <Person name={task.assignee.name} seed={task.assignee.username} you={task.assignee.id === member.id} /> },
    { label: "Assigned by", value: <Person name={task.createdBy.name} seed={task.createdBy.username} you={task.createdBy.id === member.id} /> },
    { label: "Assigned on", value: <LocalTime iso={task.assignedAt} /> },
    { label: "Deadline", value: <DeadlineBadge iso={task.deadline} closed={closed} /> },
    ...(task.completedAt
      ? [{ label: task.status === "completed" ? "Completed on" : "Closed on", value: <LocalTime iso={task.completedAt} /> }]
      : []),
  ];

  return (
    <>
      <TaskManagerBar member={member} active={closed ? "history" : "tasks"} />
      <div className="mx-auto w-full max-w-[1320px] px-5 py-10 sm:px-8 md:py-14 lg:px-10">
        <Link href={closed ? "/tasks/history" : "/tasks"} className="text-sm text-mist hover:text-ink">
          ← {closed ? "History" : "Current tasks"}
        </Link>

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <article className="rounded-3xl border border-line bg-white p-6 sm:p-8">
              <StatusBadge status={task.status} />
              <h1 className="mt-4 text-3xl font-medium tracking-tight text-balance md:text-4xl">{task.title}</h1>
              {task.details ? (
                <p className="mt-5 text-base leading-relaxed whitespace-pre-line text-ink-soft">{task.details}</p>
              ) : (
                <p className="mt-5 text-sm text-mist">No details added.</p>
              )}
              <dl className="mt-8 grid gap-5 border-t border-line pt-6 sm:grid-cols-2">
                {facts.map((fact) => (
                  <div key={fact.label}>
                    <dt className="text-xs text-mist">{fact.label}</dt>
                    <dd className="mt-1.5 text-sm">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </article>

            <section aria-labelledby="history-title" className="rounded-3xl border border-line bg-white p-6 sm:p-8">
              <h2 id="history-title" className="text-lg font-medium">
                History
              </h2>
              <p className="mt-1 mb-6 text-sm text-mist">Every status change and update, newest first.</p>
              <HistoryTimeline entries={task.history} />
            </section>
          </div>

          <div className="space-y-6 lg:col-span-4">
            <section aria-labelledby="update-title" className="rounded-3xl border border-line bg-white p-6 sm:p-7">
              <h2 id="update-title" className="text-lg font-medium">
                Update status
              </h2>
              {canUpdate ? (
                <div className="mt-5">
                  <StatusForm taskId={task.id} status={task.status} />
                </div>
              ) : (
                <p className="mt-2 text-sm text-mist">
                  Only {task.assignee.name} or {task.createdBy.name} can update this task.
                </p>
              )}
            </section>

            {canEdit ? (
              <details className="group rounded-3xl border border-line bg-white p-6 sm:p-7">
                <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-medium">
                  Edit task
                  <span aria-hidden="true" className="text-mist transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-1 mb-6 text-sm text-mist">Reassign, change the deadline, or fix the wording.</p>
                <TaskForm
                  members={assignable}
                  currentMemberId={member.id}
                  initial={{
                    id: task.id,
                    title: task.title,
                    details: task.details,
                    assigneeId: task.assignee.id,
                    deadline: task.deadline,
                  }}
                />
              </details>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

function Person({ name, seed, you }: { name: string; seed: string; you: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Avatar name={name} seed={seed} size="sm" />
      <span className="font-medium">{name}</span>
      {you ? <span className="text-mist">(you)</span> : null}
    </span>
  );
}
