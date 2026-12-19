import type { TaskBoardResponse } from "@statin/types";
import type { Metadata } from "next";
import { Suspense } from "react";
import { TaskBoard } from "@/components/tasks/board";
import { TasksHeader, TasksSkeleton, TasksUnavailable } from "@/components/tasks/tasks-header";
import { getBoard, TaskManagerUnavailableError } from "@/lib/tasks/api";
import { requireTaskSession } from "@/lib/tasks/auth";

export const metadata: Metadata = { title: "Task dashboard" };

export default function TaskDashboardPage() {
  return (
    <Suspense fallback={<TasksSkeleton title="Task dashboard" active="board" />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const session = await requireTaskSession();

  let board: TaskBoardResponse;
  try {
    board = await getBoard(session);
  } catch (error) {
    if (!(error instanceof TaskManagerUnavailableError)) throw error;
    return (
      <>
        <TasksHeader title="Task dashboard" active="board" />
        <TasksUnavailable message={error.message} />
      </>
    );
  }

  return (
    <>
      <TasksHeader title="Task dashboard" active="board" />
      <TaskBoard tasks={board.tasks} members={board.members} completedThisWeek={board.completedThisWeek} />
    </>
  );
}
