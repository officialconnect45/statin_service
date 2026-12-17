import type { TeamMemberRecord } from "@statin/types";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { pickMember, taskManagerLogout } from "@/app/tasks/actions";
import { Avatar } from "@/components/tasks/avatar";
import { Logo } from "@/components/ui/logo";
import { listTeam, TaskManagerUnavailableError } from "@/lib/tasks/api";
import { requireTeamSession } from "@/lib/tasks/auth";

export const metadata: Metadata = { title: "Who are you?" };

/** After the shared team login, each person picks their own name. */
export default function WhoPage() {
  return (
    <div className="tone-dark relative flex flex-1 items-center justify-center overflow-hidden bg-night px-5 py-16 text-white">
      <div aria-hidden="true" className="bg-grid mask-radial absolute inset-0" />
      <div className="relative w-full max-w-xl">
        <Logo />
        <div className="mt-10 rounded-3xl border border-night-line bg-night-2 p-7 sm:p-9">
          <p className="t-eyebrow text-signal">Team</p>
          <h1 className="mt-4 text-3xl font-medium tracking-tight">Who are you?</h1>
          <p className="mt-3 text-sm text-fog">Pick your name so your updates are recorded under it.</p>
          <Suspense fallback={<div className="mt-8 h-48 animate-pulse rounded-2xl bg-white/5" />}>
            <Picker />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

async function Picker() {
  const session = await requireTeamSession();
  if (session.admin) redirect("/tasks");

  let team: TeamMemberRecord[];
  try {
    team = await listTeam({ ...session, id: "" });
  } catch (error) {
    if (!(error instanceof TaskManagerUnavailableError)) throw error;
    return <p className="mt-8 text-sm text-red-300">{error.message}</p>;
  }

  return (
    <>
      {team.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-white/20 p-5 text-sm text-fog">
          No team members yet. Ask the admin to add you on the Team page.
        </p>
      ) : (
        <form action={pickMember} className="mt-8 grid gap-3 sm:grid-cols-2">
          {team.map((member) => (
            <button
              key={member.id}
              type="submit"
              name="memberId"
              value={member.id}
              aria-current={member.id === session.id ? "true" : undefined}
              className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left transition-colors hover:border-signal hover:bg-white/[0.06] aria-[current=true]:border-signal"
            >
              <Avatar name={member.name} seed={member.username} />
              <span className="min-w-0">
                <span className="block truncate font-medium">{member.name}</span>
                <span className="block truncate text-xs text-fog">{member.title || "Team member"}</span>
              </span>
            </button>
          ))}
        </form>
      )}
      <form action={taskManagerLogout} className="mt-6">
        <button type="submit" className="text-sm text-fog underline-offset-4 hover:text-white hover:underline">
          Sign out
        </button>
      </form>
    </>
  );
}
