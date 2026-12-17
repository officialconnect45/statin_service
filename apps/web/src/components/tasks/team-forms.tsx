"use client";

import type { TeamMemberRecord } from "@statin/types";
import { useActionState, useState } from "react";
import {
  saveTeamLogin,
  saveTeamMember,
  setMemberActive,
  type MemberFormState,
  type TeamLoginFormState,
} from "@/app/tasks/actions";
import { Avatar } from "@/components/tasks/avatar";
import { fieldClass } from "@/components/tasks/task-form";

const button =
  "inline-flex h-11 items-center justify-center rounded-full bg-cobalt px-5 text-sm font-medium text-white transition-colors hover:bg-cobalt-hover disabled:cursor-wait disabled:opacity-70";

function Message({ state }: { state: { ok?: boolean; message?: string } }) {
  return state.message ? (
    <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-emerald-700" : "text-danger"}`}>
      {state.message}
    </p>
  ) : null;
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1.5 text-sm text-danger">{message}</p> : null;
}

/** Add a team member: just a name and a role. */
export function AddMemberForm() {
  const [formKey, setFormKey] = useState(0);
  const [state, action, pending] = useActionState(async (previous: MemberFormState, formData: FormData) => {
    const result = await saveTeamMember(previous, formData);
    if (result.ok) setFormKey((key) => key + 1);
    return result;
  }, {});

  return (
    <form key={formKey} action={action} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start" noValidate>
      <label className="block">
        <span className="text-sm font-medium">Name</span>
        <input name="name" required maxLength={80} placeholder="e.g. Priya Sharma" aria-invalid={state.errors?.name ? true : undefined} className={fieldClass} />
        <FieldError message={state.errors?.name} />
      </label>
      <label className="block">
        <span className="text-sm font-medium">
          Role <span className="font-normal text-mist">(optional)</span>
        </span>
        <input name="title" maxLength={80} placeholder="e.g. Frontend developer" aria-invalid={state.errors?.title ? true : undefined} className={fieldClass} />
        <FieldError message={state.errors?.title} />
      </label>
      <div className="sm:pt-7">
        <button type="submit" disabled={pending} className={`${button} w-full sm:w-auto`}>
          {pending ? "Adding" : "Add member"}
        </button>
      </div>
      <div className="sm:col-span-3">
        <Message state={state} />
      </div>
    </form>
  );
}

/** One row on the team list: view, edit name/role inline, deactivate or reactivate. */
export function MemberRow({ member, openTasks }: { member: TeamMemberRecord; openTasks: number }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(async (previous: MemberFormState, formData: FormData) => {
    const result = await saveTeamMember(previous, formData);
    if (result.ok) setEditing(false);
    return result;
  }, {});

  if (editing) {
    return (
      <form action={action} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start sm:px-6" noValidate>
        <input type="hidden" name="id" value={member.id} />
        {/* Editing keeps the current active state. */}
        {member.active ? <input type="hidden" name="active" value="on" /> : null}
        <label className="block">
          <span className="sr-only">Name</span>
          <input name="name" defaultValue={member.name} required maxLength={80} aria-invalid={state.errors?.name ? true : undefined} className={`${fieldClass} mt-0`} />
          <FieldError message={state.errors?.name} />
        </label>
        <label className="block">
          <span className="sr-only">Role</span>
          <input name="title" defaultValue={member.title} maxLength={80} placeholder="Role" className={`${fieldClass} mt-0`} />
          <FieldError message={state.errors?.title} />
        </label>
        <div className="flex gap-2">
          <button type="submit" disabled={pending} className={button}>
            {pending ? "Saving" : "Save"}
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="inline-flex h-11 items-center rounded-full border border-line px-4 text-sm text-ink-soft hover:border-ink/40"
          >
            Cancel
          </button>
        </div>
        {state.message && !state.ok ? (
          <div className="sm:col-span-3">
            <Message state={state} />
          </div>
        ) : null}
      </form>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6 ${member.active ? "" : "opacity-60"}`}>
      <Avatar name={member.name} seed={member.username} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          {member.name}
          {member.active ? null : <span className="ml-2 rounded-full bg-paper-deep px-2 py-0.5 text-xs font-normal text-mist">Inactive</span>}
        </p>
        <p className="truncate text-sm text-mist">{member.title || "No role set"}</p>
      </div>
      <span className="rounded-full bg-paper-deep px-2.5 py-0.5 text-xs text-ink-soft">{openTasks} open</span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="rounded-full border border-line px-3 py-1.5 text-sm text-ink-soft transition-colors hover:border-cobalt hover:text-cobalt"
        >
          Edit
        </button>
        <form action={setMemberActive}>
          <input type="hidden" name="id" value={member.id} />
          <input type="hidden" name="name" value={member.name} />
          <input type="hidden" name="title" value={member.title} />
          <input type="hidden" name="active" value={member.active ? "false" : "true"} />
          <button
            type="submit"
            className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
              member.active ? "border-line text-ink-soft hover:border-danger hover:text-danger" : "border-cobalt text-cobalt hover:bg-cobalt hover:text-white"
            }`}
          >
            {member.active ? "Deactivate" : "Reactivate"}
          </button>
        </form>
      </div>
    </div>
  );
}

/** The one username and password the whole team signs in with. */
export function TeamLoginForm({ configured, username }: { configured: boolean; username: string }) {
  const [state, action, pending] = useActionState(async (previous: TeamLoginFormState, formData: FormData) => {
    return saveTeamLogin(previous, formData);
  }, {});

  return (
    <form action={action} className="space-y-4" noValidate>
      <label className="block">
        <span className="text-sm font-medium">Team username</span>
        <input
          name="username"
          required
          defaultValue={username || "team"}
          autoComplete="off"
          autoCapitalize="none"
          aria-invalid={state.errors?.username ? true : undefined}
          className={fieldClass}
        />
        <FieldError message={state.errors?.username} />
      </label>
      <label className="block">
        <span className="text-sm font-medium">{configured ? "New team password" : "Team password"}</span>
        <input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          aria-invalid={state.errors?.password ? true : undefined}
          className={fieldClass}
        />
        <FieldError message={state.errors?.password} />
        {!state.errors?.password ? (
          <p className="mt-1.5 text-xs text-mist">
            At least 8 characters. {configured ? "Saving a new password signs everyone out." : ""}
          </p>
        ) : null}
      </label>
      <Message state={state} />
      <button type="submit" disabled={pending} className={`${button} w-full`}>
        {pending ? "Saving" : configured ? "Update team login" : "Set team login"}
      </button>
    </form>
  );
}
