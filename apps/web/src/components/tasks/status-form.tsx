"use client";

import type { TaskStatus } from "@statin/types";
import { useActionState, useState } from "react";
import { updateTaskStatus, type TaskFormState } from "@/app/tasks/actions";
import { fieldClass } from "@/components/tasks/task-form";
import { BOARD_COLUMNS, boardColumn } from "@/lib/tasks/status";

const initialState: TaskFormState = {};

/** Change the status and/or leave a note. Both are recorded in the task history. */
export function StatusForm({ taskId, status }: { taskId: string; status: TaskStatus }) {
  const [formKey, setFormKey] = useState(0);
  const [state, action, pending] = useActionState(async (previous: TaskFormState, formData: FormData) => {
    const result = await updateTaskStatus(previous, formData);
    if (result.ok) setFormKey((key) => key + 1);
    return result;
  }, initialState);

  return (
    <form key={`${status}-${formKey}`} action={action} className="space-y-4">
      <input type="hidden" name="id" value={taskId} />
      <label className="block">
        <span className="text-sm font-medium">Status</span>
        <select name="status" defaultValue={boardColumn(status) ?? status} className={fieldClass}>
          {BOARD_COLUMNS.map((option) => (
            <option key={option.status} value={option.status}>
              {option.label}
              {option.status === boardColumn(status) ? " (current)" : ""}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="text-sm font-medium">
          Note <span className="font-normal text-mist">(optional)</span>
        </span>
        <textarea
          name="note"
          rows={3}
          maxLength={1000}
          placeholder="What changed, what's blocking, a link to the work…"
          className={`${fieldClass} resize-y`}
        />
      </label>
      {state.message ? (
        <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-emerald-700" : "text-danger"}`}>
          {state.errors?.status ?? state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 w-full items-center justify-center rounded-full bg-cobalt px-5 text-sm font-medium text-white transition-colors hover:bg-cobalt-hover disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Saving" : "Save"}
      </button>
    </form>
  );
}
