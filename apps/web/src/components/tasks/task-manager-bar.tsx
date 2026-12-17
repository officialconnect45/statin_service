import Link from "next/link";
import type { ReactNode } from "react";
import { switchPerson, taskManagerLogout } from "@/app/tasks/actions";
import { Avatar } from "@/components/tasks/avatar";
import { Logo } from "@/components/ui/logo";

const sections = [
  {
    id: "tasks",
    label: "Current tasks",
    href: "/tasks",
    icon: <path d="M3 4.5h10M3 8h10M3 11.5h6M12 10.5l1.2 1.2 2-2.4" />,
  },
  {
    id: "history",
    label: "History",
    href: "/tasks/history",
    icon: <path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9M2.5 2.5v2.5H5M8 5v3l2 1.5" />,
  },
  {
    id: "team",
    label: "Team",
    href: "/tasks/team",
    adminOnly: true,
    icon: <path d="M1.5 13c0-2 2-3.2 4.5-3.2S10.5 11 10.5 13M6 7.5a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4ZM10.5 3.3a2.2 2.2 0 0 1 0 4.2M12 9.9c1.5.4 2.5 1.4 2.5 3.1" />,
  },
] as const;

export type TaskManagerSection = (typeof sections)[number]["id"];

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-4 w-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

function Badge() {
  return (
    <span className="rounded-full border border-white/15 px-2.5 py-0.5 font-mono text-[10px] tracking-[0.16em] text-fog uppercase">
      Tasks
    </span>
  );
}

const pill =
  "rounded-full border border-white/15 px-3 py-1.5 text-xs text-fog transition-colors hover:border-white/40 hover:text-white";

function AccountActions({ admin }: { admin: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {admin ? null : (
        <form action={switchPerson}>
          <button type="submit" className={pill}>
            Switch person
          </button>
        </form>
      )}
      <form action={taskManagerLogout}>
        <button type="submit" className={pill}>
          Sign out
        </button>
      </form>
    </div>
  );
}

function Account({ name, username, admin }: { name: string; username: string; admin: boolean }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <Avatar name={name} seed={username} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-white">{name}</p>
          <p className="truncate text-xs text-fog">{admin ? "Super admin · full access" : "Signed in with the team login"}</p>
        </div>
      </div>
      <div className="mt-3">
        <AccountActions admin={admin} />
      </div>
    </div>
  );
}

/** Task Manager navigation; same shape as the admin bar (sidebar from lg, top bar below). */
export function TaskManagerBar({
  member,
  active,
}: {
  member?: { name: string; username: string; admin: boolean };
  active?: TaskManagerSection;
}) {
  const visible = sections.filter((section) => !("adminOnly" in section) || member?.admin);
  const links = (layout: "column" | "row") =>
    visible.map((section) => {
      const current = section.id === active;
      return (
        <Link
          key={section.id}
          href={section.href}
          aria-current={current ? "page" : undefined}
          className={
            layout === "column"
              ? `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                  current ? "bg-white/10 text-white" : "text-fog hover:bg-white/5 hover:text-white"
                }`
              : `shrink-0 rounded-full px-3 py-1.5 text-sm transition-colors ${
                  current ? "bg-white/10 text-white" : "text-fog hover:text-white"
                }`
          }
        >
          {layout === "column" ? <Icon>{section.icon}</Icon> : null}
          {section.label}
        </Link>
      );
    });

  const placeholder = <div aria-hidden="true" className="h-9 w-full animate-pulse rounded-full bg-white/10" />;

  return (
    <>
      <aside
        data-tasks-sidebar
        className="tone-dark fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-night-line bg-night text-white lg:flex"
      >
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-night-line px-5">
          <Logo />
          <Badge />
        </div>
        <nav aria-label="Task Manager sections" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
          {links("column")}
        </nav>
        <div className="shrink-0 border-t border-night-line p-4">
          {member ? <Account name={member.name} username={member.username} admin={member.admin} /> : placeholder}
        </div>
      </aside>

      <header className="tone-dark sticky top-0 z-40 border-b border-night-line bg-night text-white lg:hidden">
        <div className="flex h-16 items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-4">
            <Logo />
            <span className="hidden sm:inline">
              <Badge />
            </span>
          </div>
          {member ? <AccountActions admin={member.admin} /> : null}
        </div>
        <nav aria-label="Task Manager sections" className="flex gap-1 overflow-x-auto px-4 pb-3 sm:px-7">
          {links("row")}
        </nav>
      </header>
    </>
  );
}

export function TaskManagerUnavailable({ message }: { message: string }) {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-5 py-14 sm:px-8 lg:px-10">
      <div role="alert" className="rounded-3xl border border-danger/30 bg-white p-8">
        <p className="t-eyebrow text-danger">Tasks unavailable</p>
        <p className="mt-3 text-lg font-medium">{message}</p>
        <p className="mt-2 text-sm text-mist">
          Tasks are stored in MongoDB through the Statin API. Start it with{" "}
          <code className="font-mono">npm run dev:api</code> and reload this page.
        </p>
      </div>
    </div>
  );
}

export function TaskManagerSkeleton({ label, active }: { label: string; active?: TaskManagerSection }) {
  return (
    <>
      <TaskManagerBar active={active} />
      <div aria-busy="true" aria-label={label} className="mx-auto w-full max-w-[1320px] px-5 py-24 sm:px-8 lg:px-10">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-line" />
        <div className="mt-10 space-y-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-20 animate-pulse rounded-2xl bg-line" />
          ))}
        </div>
      </div>
    </>
  );
}
