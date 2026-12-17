import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Tasks", template: "%s · Statin tasks" },
  robots: { index: false, follow: false },
};

export default function TaskManagerLayout({ children }: LayoutProps<"/tasks">) {
  return (
    <main id="main" className="flex min-h-svh flex-1 flex-col bg-paper lg:has-[[data-tasks-sidebar]:not([style*=none])]:pl-60">
      {children}
    </main>
  );
}
