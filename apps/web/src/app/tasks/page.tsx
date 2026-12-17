import type { TaskRecord, TeamLoginSettings, TeamMemberRecord } from "@statin/types";
import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Avatar } from "@/components/tasks/avatar";
import { TaskManagerBar, TaskManagerSkeleton, TaskManagerUnavailable } from "@/components/tasks/task-manager-bar";
import { TaskBoard } from "@/components/tasks/task-board";
import { TaskForm } from "@/components/tasks/task-form";
import { requireMember } from "@/lib/tasks/auth";
import { getTeamLogin, listTasks, listTeam, TaskManagerUnavailableError } from "@/lib/tasks/api";

export const metadata: Metadata = { title: "Current tasks" };

export default function TaskManagerDashboardPage() {
  return (
    <Suspense fallback={<TaskManagerSkeleton label="Loading tasks" active="tasks" />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const member = await requireMember();

  let tasks: TaskRecord[];
  let team: TeamMemberRecord[];
  let login: TeamLoginSettings | null = null;
  try {
    [tasks, team, login] = await Promise.all([
      listTasks(member, "open"),
      listTeam(member),
      member.admin ? getTeamLogin(member) : Promise.resolve(null),
    ]);
  } catch (error) {
    if (!(error instanceof TaskManagerUnavailableError)) throw error;
    return (
      <>
        <TaskManagerBar member={member} active="tasks" />
        <TaskManagerUnavailable message={error.message} />
      </>
    );
  }

  // Admin is never an assignee, so show what they created instead.
  const mine = tasks.filter((task) => (member.admin ? task.createdBy.id : task.assignee.id) === member.id).length;
  const openBy = (id: string) => tasks.filter((task) => task.assignee.id === id).length;
  const firstName = member.admin ? "Admin" : member.name.split(/\s+/)[0];

  const stats = [
    { label: "Open tasks", value: tasks.length },
    { label: member.admin ? "Created by you" : "Assigned to you", value: mine },
    { label: "Team members", value: team.length },
  ];

  return (
    <>
      <TaskManagerBar member={member} active="tasks" />
      <div className="mx-auto w-full max-w-[1320px] px-5 py-10 sm:px-8 md:py-14 lg:px-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="t-eyebrow text-cobalt">Task Manager</p>
            <h1 className="mt-3 text-4xl font-medium tracking-tight md:text-5xl">Hi {firstName}</h1>
            <p className="mt-3 max-w-xl text-sm text-mist">
              Create tasks, assign them with a deadline, and keep every status change on record.
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-3">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-line bg-white px-4 py-3">
                <dt className="text-xs text-mist">{stat.label}</dt>
                <dd className="mt-1 text-2xl font-semibold tracking-tight">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {member.admin && (team.length === 0 || !login?.configured) ? (
          <div className="mt-8 flex flex-col gap-4 rounded-3xl border border-cobalt/30 bg-cobalt/5 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">Finish setting up your team</p>
              <p className="mt-1 text-sm text-ink-soft">
                {team.length === 0 ? "Add your team members" : "Team members are added"}
                {login?.configured ? "." : ", and set the one team login everyone will sign in with."}
              </p>
            </div>
            <Link
              href="/tasks/team"
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-cobalt px-5 text-sm font-medium text-white hover:bg-cobalt-hover"
            >
              Set up the team
            </Link>
          </div>
        ) : null}

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <section aria-labelledby="current-title" className="lg:col-span-8">
            <h2 id="current-title" className="mb-4 text-lg font-medium">
              Current tasks
            </h2>
            <TaskBoard
              tasks={tasks}
              members={team}
              currentMemberId={member.id}
              emptyTitle="No open tasks"
              emptyText="Create the first task with the form, and it shows up here until it is completed."
            />
          </section>

          <div className="space-y-6 lg:col-span-4">
            <section aria-labelledby="new-task-title" className="rounded-3xl border border-line bg-white p-6 sm:p-7">
              <h2 id="new-task-title" className="text-lg font-medium">
                New task
              </h2>
              <p className="mt-1 mb-6 text-sm text-mist">Assign it to anyone on the team.</p>
              {team.length === 0 ? (
                <p className="text-sm text-mist">
                  No team members yet.{" "}
                  {member.admin ? (
                    <Link href="/tasks/team" className="text-cobalt hover:underline">
                      Add them on the Team page
                    </Link>
                  ) : (
                    "Ask the admin to add the team."
                  )}
                </p>
              ) : (
                <TaskForm members={team} currentMemberId={member.id} />
              )}
            </section>

            <section aria-labelledby="team-title" className="rounded-3xl border border-line bg-white p-6 sm:p-7">
              <h2 id="team-title" className="text-lg font-medium">
                Team
              </h2>
              <ul className="mt-4 divide-y divide-line">
                {team.map((person) => (
                  <li key={person.id} className="flex items-center gap-3 py-3">
                    <Avatar name={person.name} seed={person.username} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {person.name}
                        {person.id === member.id ? <span className="font-normal text-mist"> (you)</span> : null}
                      </span>
                      <span className="block truncate text-xs text-mist">{person.title || `@${person.username}`}</span>
                    </span>
                    <span className="rounded-full bg-paper-deep px-2.5 py-0.5 text-xs text-ink-soft">
                      {openBy(person.id)} open
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
