import type { TaskStatus } from "@statin/types";

// Mirrors TASK_STATUSES in packages/types (the web app imports only types from there).
export const TASK_STATUSES: readonly TaskStatus[] = ["pending", "in_progress", "on_hold", "in_review", "completed", "cancelled"];
const CLOSED: readonly TaskStatus[] = ["completed", "cancelled"];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  on_hold: "On hold",
  in_review: "In review",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** Badge colours per status. */
export const STATUS_STYLE: Record<TaskStatus, string> = {
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  in_progress: "bg-indigo-50 text-cobalt ring-indigo-200",
  on_hold: "bg-slate-100 text-slate-600 ring-slate-200",
  in_review: "bg-sky-50 text-sky-700 ring-sky-200",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-200",
};

export const STATUS_OPTIONS = TASK_STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] }));

export function isClosedStatus(status: TaskStatus) {
  return CLOSED.includes(status);
}

export function statusLabel(value: string | undefined) {
  return value && value in STATUS_LABEL ? STATUS_LABEL[value as TaskStatus] : value ?? "";
}
