"use client";

import { useActionState } from "react";
import { taskManagerLogin, type TaskManagerLoginState } from "@/app/tasks/actions";

const initialState: TaskManagerLoginState = {};

const inputClass =
  "mt-2 w-full rounded-xl border border-white/15 bg-night px-3.5 py-3 text-sm text-white outline-none transition-colors placeholder:text-fog/60 focus:border-signal focus:ring-1 focus:ring-signal";

export function TaskManagerLoginForm({ notice }: { notice?: string }) {
  const [state, action, pending] = useActionState(taskManagerLogin, initialState);
  const error = state.error;

  return (
    <form action={action} className="mt-8 space-y-5">
      {notice && !error ? (
        <p role="status" className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-fog">
          {notice}
        </p>
      ) : null}
      <label className="block">
        <span className="text-sm font-medium">Username</span>
        <input name="username" type="text" required autoComplete="username" autoCapitalize="none" className={inputClass} />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Password</span>
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "tasks-login-error" : undefined}
          className={inputClass}
        />
      </label>
      {error ? (
        <p id="tasks-login-error" role="alert" className="text-sm text-red-300">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-12 w-full items-center justify-center rounded-full bg-cobalt text-sm font-medium text-white transition-colors hover:bg-cobalt-hover disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Signing in" : "Sign in"}
      </button>
    </form>
  );
}
