import type { TaskActivityRecord, TaskRecord, TeamMemberRecord } from "@statin/types";
import type { Metadata } from "next";
import { Suspense } from "react";
import { HistoryTimeline } from "@/components/tasks/history-timeline";
import { TaskManagerBar, TaskManagerSkeleton, TaskManagerUnavailable } from "@/components/tasks/task-manager-bar";
import { TaskBoard } from "@/components/tasks/task-board";
import { requireMember } from "@/lib/tasks/auth";
import { listActivity, listTasks, listTeam, TaskManagerUnavailableError } from "@/lib/tasks/api";

export const metadata: Metadata = { title: "History" };

export default function TaskManagerHistoryPage() {
  return (
    <Suspense fallback={<TaskManagerSkeleton label="Loading history" active="history" />}>
      <History />
    </Suspense>
  );
}

async function History() {
  const member = await requireMember();

  let closed: TaskRecord[];
  let team: TeamMemberRecord[];
  let activity: TaskActivityRecord[];
  try {
    [closed, team, activity] = await Promise.all([listTasks(member, "closed"), listTeam(member), listActivity(member)]);
  } catch (error) {
    if (!(error instanceof TaskManagerUnavailableError)) throw error;
    return (
      <>
        <TaskManagerBar member={member} active="history" />
        <TaskManagerUnavailable message={error.message} />
      </>
    );
  }

  return (
    <>
      <TaskManagerBar member={member} active="history" />
      <div className="mx-auto w-full max-w-[1320px] px-5 py-10 sm:px-8 md:py-14 lg:px-10">
        <p className="t-eyebrow text-cobalt">Task Manager</p>
        <h1 className="mt-3 text-4xl font-medium tracking-tight md:text-5xl">History</h1>
        <p className="mt-3 max-w-xl text-sm text-mist">
          Completed and cancelled tasks, and every update the team has made, so past work can be reviewed.
        </p>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <section aria-labelledby="closed-title" className="lg:col-span-7">
            <h2 id="closed-title" className="mb-4 text-lg font-medium">
              Completed &amp; cancelled
            </h2>
            <TaskBoard
              tasks={closed}
              members={team}
              currentMemberId={member.id}
              emptyTitle="No finished tasks yet"
              emptyText="Tasks move here once they are marked completed or cancelled."
            />
          </section>

          <section aria-labelledby="activity-title" className="lg:col-span-5">
            <h2 id="activity-title" className="mb-4 text-lg font-medium">
              Recent activity
            </h2>
            <div className="rounded-3xl border border-line bg-white p-6 sm:p-7">
              <HistoryTimeline entries={activity} task="link" />
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
