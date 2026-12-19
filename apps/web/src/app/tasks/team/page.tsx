import type { TaskBoardResponse, TeamMemberRecord } from "@statin/types";
import type { Metadata } from "next";
import { Suspense } from "react";
import { TasksHeader, TasksSkeleton, TasksUnavailable } from "@/components/tasks/tasks-header";
import { AddMemberForm, MemberRow } from "@/components/tasks/team-forms";
import { getBoard, listAllTeam, TaskManagerUnavailableError } from "@/lib/tasks/api";
import { requireTaskSession } from "@/lib/tasks/auth";
import { isClosedStatus } from "@/lib/tasks/status";

export const metadata: Metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <Suspense fallback={<TasksSkeleton title="Team" active="team" />}>
      <Team />
    </Suspense>
  );
}

async function Team() {
  const session = await requireTaskSession();

  let members: TeamMemberRecord[];
  let board: TaskBoardResponse;
  try {
    [members, board] = await Promise.all([listAllTeam(session), getBoard(session)]);
  } catch (error) {
    if (!(error instanceof TaskManagerUnavailableError)) throw error;
    return (
      <>
        <TasksHeader title="Team" active="team" />
        <TasksUnavailable message={error.message} />
      </>
    );
  }

  const openFor = (id: string) => board.tasks.filter((task) => task.assignee.id === id && !isClosedStatus(task.status)).length;
  const active = members.filter((member) => member.active).length;

  return (
    <>
      <TasksHeader title="Team" active="team" />
      <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 md:py-12">
        <h2 className="text-3xl font-medium tracking-tight">Team</h2>
        <p className="mt-2 text-sm text-mist">Everyone here gets a row on the task dashboard.</p>

        <section aria-labelledby="add-title" className="mt-8 rounded-3xl border border-line bg-white p-6 sm:p-7">
          <h3 id="add-title" className="text-base font-medium">
            Add a team member
          </h3>
          <div className="mt-4">
            <AddMemberForm />
          </div>
        </section>

        <section aria-labelledby="members-title" className="mt-8">
          <h3 id="members-title" className="mb-3 text-base font-medium">
            Members <span className="font-normal text-mist">· {active} on the board</span>
          </h3>
          {members.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-line bg-white px-6 py-14 text-center">
              <p className="text-lg font-medium">No team members yet</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-mist">Add the first one above and they appear on the dashboard.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-white">
              {members.map((member) => (
                <li key={member.id}>
                  <MemberRow member={member} openTasks={openFor(member.id)} />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-mist">Removing someone from the board keeps their past tasks. You can add them back any time.</p>
        </section>
      </div>
    </>
  );
}
