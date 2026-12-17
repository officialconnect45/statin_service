import type { TaskRecord, TeamLoginSettings, TeamMemberRecord } from "@statin/types";
import type { Metadata } from "next";
import { Suspense } from "react";
import { TaskManagerBar, TaskManagerSkeleton, TaskManagerUnavailable } from "@/components/tasks/task-manager-bar";
import { AddMemberForm, MemberRow, TeamLoginForm } from "@/components/tasks/team-forms";
import { getTeamLogin, listAllTeam, listTasks, TaskManagerUnavailableError } from "@/lib/tasks/api";
import { requireTaskAdmin } from "@/lib/tasks/auth";

export const metadata: Metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <Suspense fallback={<TaskManagerSkeleton label="Loading team" active="team" />}>
      <Team />
    </Suspense>
  );
}

async function Team() {
  const admin = await requireTaskAdmin();

  let members: TeamMemberRecord[];
  let login: TeamLoginSettings;
  let open: TaskRecord[];
  try {
    [members, login, open] = await Promise.all([listAllTeam(admin), getTeamLogin(admin), listTasks(admin, "open")]);
  } catch (error) {
    if (!(error instanceof TaskManagerUnavailableError)) throw error;
    return (
      <>
        <TaskManagerBar member={admin} active="team" />
        <TaskManagerUnavailable message={error.message} />
      </>
    );
  }

  const openFor = (id: string) => open.filter((task) => task.assignee.id === id).length;
  const active = members.filter((member) => member.active).length;

  return (
    <>
      <TaskManagerBar member={admin} active="team" />
      <div className="mx-auto w-full max-w-[1320px] px-5 py-10 sm:px-8 md:py-14 lg:px-10">
        <p className="t-eyebrow text-cobalt">Task Manager</p>
        <h1 className="mt-3 text-4xl font-medium tracking-tight md:text-5xl">Team</h1>
        <p className="mt-3 max-w-xl text-sm text-mist">
          Add the people you assign work to. Everyone signs in with the one team login below, then picks their name.
        </p>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <section aria-labelledby="add-title" className="rounded-3xl border border-line bg-white p-6 sm:p-7">
              <h2 id="add-title" className="text-lg font-medium">
                Add a team member
              </h2>
              <div className="mt-5">
                <AddMemberForm />
              </div>
            </section>

            <section aria-labelledby="members-title">
              <h2 id="members-title" className="mb-4 text-lg font-medium">
                Members <span className="font-normal text-mist">· {active} active</span>
              </h2>
              {members.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-line bg-white px-6 py-14 text-center">
                  <p className="text-lg font-medium">No team members yet</p>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-mist">Add the first one above. They can be assigned tasks right away.</p>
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
              <p className="mt-3 text-xs text-mist">
                Deactivated members keep their task history but can&apos;t sign in or be assigned new tasks.
              </p>
            </section>
          </div>

          <section aria-labelledby="login-title" className="h-fit rounded-3xl border border-line bg-white p-6 sm:p-7 lg:col-span-4">
            <h2 id="login-title" className="text-lg font-medium">
              Team login
            </h2>
            <p className="mt-1 mb-5 text-sm text-mist">
              {login.configured ? (
                <>
                  The team signs in at <span className="font-mono text-ink">/tasks/login</span> as{" "}
                  <span className="font-mono text-ink">{login.username}</span>.
                </>
              ) : (
                "Not set yet. Choose a username and password to share with the whole team."
              )}
            </p>
            <TeamLoginForm configured={login.configured} username={login.username} />
          </section>
        </div>
      </div>
    </>
  );
}
