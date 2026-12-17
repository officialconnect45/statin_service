import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { TaskManagerLoginForm } from "@/components/tasks/login-form";
import { Logo } from "@/components/ui/logo";
import { getTaskManagerSession } from "@/lib/tasks/auth";
import { taskManagerConfigured } from "@/lib/tasks/session";

export const metadata: Metadata = { title: "Sign in" };

export default function TaskManagerLoginPage({ searchParams }: PageProps<"/tasks/login">) {
  return (
    <div className="tone-dark relative flex flex-1 items-center justify-center overflow-hidden bg-night px-5 py-16 text-white">
      <div aria-hidden="true" className="bg-grid mask-radial absolute inset-0" />
      <div className="relative w-full max-w-md">
        <Logo />
        <div className="mt-10 rounded-3xl border border-night-line bg-night-2 p-7 sm:p-9">
          <p className="t-eyebrow text-signal">Team</p>
          <h1 className="mt-4 text-3xl font-medium tracking-tight">Sign in to the Task Manager</h1>
          <p className="mt-3 text-sm text-fog">Use the team login your admin shared with you, or the admin login.</p>
          <Suspense fallback={<div className="mt-8 h-64" />}>
            <LoginGate searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

async function LoginGate({ searchParams }: { searchParams: PageProps<"/tasks/login">["searchParams"] }) {
  await connection();
  const { expired } = await searchParams;

  // After an expired session, show the form instead of bouncing back to /tasks.
  if (!expired) {
    const session = await getTaskManagerSession();
    if (session) redirect(session.kind === "team" ? "/tasks/who" : "/tasks");
  }

  if (!taskManagerConfigured()) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-white/20 p-5 text-sm leading-relaxed text-fog">
        <p className="font-medium text-white">The Task Manager is not set up yet.</p>
        <p className="mt-2">
          Set <code className="font-mono text-signal">API_BASE_URL</code> and{" "}
          <code className="font-mono text-signal">ADMIN_API_KEY</code> in the server&apos;s environment, then sign in
          with the admin login to add the team.
        </p>
      </div>
    );
  }

  return <TaskManagerLoginForm notice={expired ? "Your session ended. Sign in again." : undefined} />;
}
