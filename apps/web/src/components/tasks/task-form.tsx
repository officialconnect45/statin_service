"use client";

import type { TeamMemberRecord } from "@statin/types";
import { useActionState, useState } from "react";
import { createTask, editTask, type TaskFormState } from "@/app/tasks/actions";
import { useMounted } from "@/components/tasks/use-mounted";

const initialState: TaskFormState = {};

export const fieldClass =
  "mt-2 w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm outline-none transition-colors placeholder:text-mist/70 focus:border-cobalt focus:ring-1 focus:ring-cobalt aria-invalid:border-danger";

const pad = (value: number) => String(value).padStart(2, "0");

/** Date → value for <input type="datetime-local"> in the browser's time zone. */
function toLocalInput(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function at(daysFromToday: number, hour: number, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function nextWeekday(weekday: number, hour: number) {
  const today = new Date().getDay();
  const days = ((weekday - today + 7) % 7) || 7;
  return at(days, hour);
}

/** One-click deadlines; the field stays editable for any exact time. */
function quickPicks() {
  const now = new Date();
  const todayEvening = at(0, 18);
  return [
    ...(todayEvening.getTime() - now.getTime() > 30 * 60_000 ? [{ label: "Today 6 PM", date: todayEvening }] : []),
    { label: "Tomorrow 6 PM", date: at(1, 18) },
    { label: "In 3 days", date: at(3, 18) },
    { label: "Next Monday", date: nextWeekday(1, 10) },
    { label: "In 1 week", date: at(7, 18) },
  ];
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="mt-1.5 text-sm text-danger">
      {message}
    </p>
  ) : null;
}

type Initial = { id: string; title: string; details: string; assigneeId: string; deadline: string };

/**
 * Create a task (no `initial`) or edit one. The deadline is picked in the
 * member's local time and sent as an ISO timestamp.
 */
export function TaskForm({
  members,
  initial,
  currentMemberId,
}: {
  members: TeamMemberRecord[];
  initial?: Initial;
  currentMemberId: string;
}) {
  const editing = Boolean(initial);
  const mounted = useMounted();
  const [deadline, setDeadline] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);

  const [state, action, pending] = useActionState(async (previous: TaskFormState, formData: FormData) => {
    const result = await (editing ? editTask : createTask)(previous, formData);
    if (result.ok && !editing) {
      // Fresh form for the next task.
      setDeadline("");
      setFormKey((key) => key + 1);
    }
    return result;
  }, initialState);

  // The initial edit value depends on the browser's time zone, so it is only known after mount.
  const deadlineValue = deadline ?? (mounted && initial ? toLocalInput(new Date(initial.deadline)) : "");
  const deadlineIso = deadlineValue ? new Date(deadlineValue).toISOString() : "";
  const errors = state.errors ?? {};
  const picks = mounted ? quickPicks() : [];

  return (
    <form key={formKey} action={action} className="space-y-5" noValidate>
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="deadline" value={deadlineIso} />

      <label className="block">
        <span className="text-sm font-medium">Task title</span>
        <input
          name="title"
          required
          maxLength={140}
          defaultValue={initial?.title}
          placeholder="e.g. Design the pricing page"
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? "task-title-error" : undefined}
          className={fieldClass}
        />
        <FieldError id="task-title-error" message={errors.title} />
      </label>

      <label className="block">
        <span className="text-sm font-medium">
          Task details <span className="font-normal text-mist">(optional)</span>
        </span>
        <textarea
          name="details"
          rows={4}
          maxLength={4000}
          defaultValue={initial?.details}
          placeholder="What needs to be done, links, acceptance criteria…"
          aria-invalid={errors.details ? true : undefined}
          className={`${fieldClass} resize-y`}
        />
        <FieldError id="task-details-error" message={errors.details} />
      </label>

      <label className="block">
        <span className="text-sm font-medium">Assign to</span>
        <select
          name="assigneeId"
          required
          defaultValue={initial?.assigneeId ?? ""}
          aria-invalid={errors.assigneeId ? true : undefined}
          aria-describedby={errors.assigneeId ? "task-assignee-error" : undefined}
          className={fieldClass}
        >
          <option value="" disabled>
            Choose a team member
          </option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
              {member.id === currentMemberId ? " (me)" : ""}
              {member.title ? ` · ${member.title}` : ""}
            </option>
          ))}
        </select>
        <FieldError id="task-assignee-error" message={errors.assigneeId} />
      </label>

      <fieldset>
        <legend className="text-sm font-medium">Deadline</legend>
        {picks.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {picks.map((pick) => {
              const value = toLocalInput(pick.date);
              const selected = value === deadlineValue;
              return (
                <button
                  key={pick.label}
                  type="button"
                  onClick={() => setDeadline(value)}
                  aria-pressed={selected}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selected ? "border-cobalt bg-cobalt text-white" : "border-line bg-white text-ink-soft hover:border-cobalt hover:text-cobalt"
                  }`}
                >
                  {pick.label}
                </button>
              );
            })}
          </div>
        ) : null}
        <label className="mt-1 block">
          <span className="sr-only">Deadline date and time</span>
          <input
            type="datetime-local"
            required
            value={deadlineValue}
            min={mounted && !editing ? toLocalInput(new Date()) : undefined}
            onChange={(event) => setDeadline(event.target.value)}
            aria-invalid={errors.deadline ? true : undefined}
            aria-describedby={errors.deadline ? "task-deadline-error" : "task-deadline-hint"}
            className={fieldClass}
          />
        </label>
        {errors.deadline ? (
          <FieldError id="task-deadline-error" message={errors.deadline} />
        ) : (
          <p id="task-deadline-hint" className="mt-1.5 text-xs text-mist">
            Your local time. The assigned date and time are recorded automatically.
          </p>
        )}
      </fieldset>

      {state.message ? (
        <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-emerald-700" : "text-danger"}`}>
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 w-full items-center justify-center rounded-full bg-cobalt px-5 text-sm font-medium text-white transition-colors hover:bg-cobalt-hover disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Saving" : editing ? "Save changes" : "Create & assign task"}
      </button>
    </form>
  );
}
