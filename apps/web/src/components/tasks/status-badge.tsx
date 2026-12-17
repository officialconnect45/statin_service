import type { TaskStatus } from "@statin/types";
import { STATUS_LABEL, STATUS_STYLE } from "@/lib/tasks/status";

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}
