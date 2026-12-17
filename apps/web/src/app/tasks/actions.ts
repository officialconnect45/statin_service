"use server";

import type {
  AdminAccountResponse,
  ListTeamMembersResponse,
  TaskField,
  TeamLoginField,
  TeamLoginResponse,
  TeamMemberField,
} from "@statin/types";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminConfig } from "@/lib/admin/config";
import { safeEqual, verifyPassword } from "@/lib/admin/password";
import { clearLoginFailures, loginBlockedFor, recordLoginFailure } from "@/lib/admin/rate-limit";
import { adminApiHeaders, apiUrl } from "@/lib/api";
import { requireMember, requireTaskAdmin, requireTeamSession, type TaskManagerSession } from "@/lib/tasks/auth";
import { taskManagerHeaders } from "@/lib/tasks/api";
import {
  adminFingerprint,
  clearTaskManagerCookie,
  createTaskManagerToken,
  setTaskManagerCookie,
  taskManagerConfigured,
} from "@/lib/tasks/session";

const ID = /^[a-f0-9]{24}$/i;
const FAILURE_DELAY_MS = 600;

// ── Sign in / out ────────────────────────────────────────────────────────────
export type TaskManagerLoginState = { error?: string };

async function clientKey() {
  const list = await headers();
  const ip = list.get("x-forwarded-for")?.split(",")[0]?.trim() || list.get("x-real-ip") || "local";
  // Separate bucket from the admin login.
  return `tasks:${ip}`;
}

async function post<T>(path: string, body: unknown): Promise<{ status: number; data: T | null }> {
  const response = await fetch(apiUrl(path), {
    method: "POST",
    headers: { ...adminApiHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  return { status: response.status, data: (await response.json().catch(() => null)) as T | null };
}

/** Admin signs in with the /admin credentials; everyone else with the shared team login. */
export async function taskManagerLogin(_previous: TaskManagerLoginState, formData: FormData): Promise<TaskManagerLoginState> {
  if (!taskManagerConfigured()) {
    return { error: "The Task Manager is not set up yet. Set API_BASE_URL and ADMIN_API_KEY on the server." };
  }

  const key = await clientKey();
  const blockedMs = loginBlockedFor(key);
  if (blockedMs > 0) {
    const minutes = Math.ceil(blockedMs / 60000);
    return { error: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
  }

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const admin = getAdminConfig();
  const isAdmin =
    admin !== null &&
    safeEqual(username, admin.username) &&
    password.length > 0 &&
    password.length <= 256 &&
    ("hash" in admin.password ? await verifyPassword(password, admin.password.hash) : safeEqual(password, admin.password.plain));

  try {
    if (isAdmin && admin) {
      const { status, data } = await post<AdminAccountResponse>("/task-manager/admin", {});
      if (status >= 500 || !data || data.status !== "success") return { error: "Could not sign in right now. Try again in a moment." };
      clearLoginFailures(key);
      await setTaskManagerCookie(
        createTaskManagerToken({
          kind: "admin",
          sub: data.member.id,
          name: data.member.name,
          username: data.member.username,
          fp: adminFingerprint(admin.passwordFingerprint),
        }),
      );
    } else {
      const { status, data } = await post<TeamLoginResponse>("/task-manager/login", { username, password });
      if (status >= 500 || !data) return { error: "Could not sign in right now. Try again in a moment." };
      if (data.status !== "success") {
        recordLoginFailure(key);
        await new Promise((resolve) => setTimeout(resolve, FAILURE_DELAY_MS));
        return { error: "Incorrect username or password." };
      }
      clearLoginFailures(key);
      await setTaskManagerCookie(createTaskManagerToken({ kind: "team", sub: "", name: "", username: "", fp: data.credential }));
    }
  } catch (error) {
    console.error("[tasks] Login could not reach the API:", error);
    return { error: "The server is not reachable. Try again in a moment." };
  }

  redirect(isAdmin ? "/tasks" : "/tasks/who");
}

export async function taskManagerLogout() {
  await clearTaskManagerCookie();
  redirect("/tasks/login");
}

/** After the team login: "Who are you?" Ties the session to one team member. */
export async function pickMember(formData: FormData) {
  const session = await requireTeamSession();
  if (session.admin) redirect("/tasks");

  const id = String(formData.get("memberId") ?? "");
  if (!ID.test(id)) redirect("/tasks/who");

  // Only active members can be picked; the API checks the team credential too.
  const response = await fetch(apiUrl("/task-manager/members"), {
    headers: taskManagerHeaders({ ...session, id: "" }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 401) redirect("/tasks/login?expired=1");
  const data = (await response.json().catch(() => null)) as ListTeamMembersResponse | null;
  const member = data?.members.find((item) => item.id === id);
  if (!member) redirect("/tasks/who");

  await setTaskManagerCookie(
    createTaskManagerToken({ kind: "member", sub: member.id, name: member.name, username: member.username, fp: session.credential }),
  );
  redirect("/tasks");
}

/** "Not you?" Back to the name picker, still signed in with the team login. */
export async function switchPerson() {
  const session = await requireTeamSession();
  if (session.admin) redirect("/tasks");
  await setTaskManagerCookie(createTaskManagerToken({ kind: "team", sub: "", name: "", username: "", fp: session.credential }));
  redirect("/tasks/who");
}

// ── Saving through the API ───────────────────────────────────────────────────
type ApiResult<E extends string> =
  | { status: "success" }
  | { status: "error"; message: string; errors?: Partial<Record<E, string>> };

async function send<E extends string>(
  session: TaskManagerSession,
  path: string,
  method: "POST" | "PUT",
  body: unknown,
): Promise<{ ok: true } | { ok: false; message: string; errors?: Partial<Record<E, string>> }> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method,
      headers: taskManagerHeaders(session, true),
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error("[tasks] Save could not reach the API:", error);
    return { ok: false, message: "The server is not reachable. Try again in a moment." };
  }

  if (response.status === 401) redirect("/tasks/login?expired=1");

  const data = (await response.json().catch(() => null)) as ApiResult<E> | null;
  if (!response.ok || !data || data.status !== "success") {
    return {
      ok: false,
      message: data && data.status === "error" ? data.message : "Could not save.",
      errors: data && data.status === "error" ? data.errors : undefined,
    };
  }

  revalidatePath("/tasks", "layout");
  return { ok: true };
}

// ── Tasks ────────────────────────────────────────────────────────────────────
export type TaskFormState = {
  ok?: boolean;
  message?: string;
  errors?: Partial<Record<TaskField, string>>;
};

function taskInput(formData: FormData) {
  return {
    title: String(formData.get("title") ?? ""),
    details: String(formData.get("details") ?? ""),
    assigneeId: String(formData.get("assigneeId") ?? ""),
    // ISO string, converted from the member's local time in the browser.
    deadline: String(formData.get("deadline") ?? ""),
  };
}

async function saveTask(path: string, method: "POST" | "PUT", body: unknown, success: string): Promise<TaskFormState> {
  const result = await send<TaskField>(await requireMember(), path, method, body);
  return result.ok ? { ok: true, message: success } : { message: result.message, errors: result.errors };
}

export async function createTask(_previous: TaskFormState, formData: FormData): Promise<TaskFormState> {
  return saveTask("/task-manager/tasks", "POST", taskInput(formData), "Task created and assigned.");
}

export async function editTask(_previous: TaskFormState, formData: FormData): Promise<TaskFormState> {
  const id = String(formData.get("id") ?? "");
  if (!ID.test(id)) return { message: "Task not found." };
  return saveTask(`/task-manager/tasks/${id}`, "PUT", taskInput(formData), "Changes saved.");
}

export async function updateTaskStatus(_previous: TaskFormState, formData: FormData): Promise<TaskFormState> {
  const id = String(formData.get("id") ?? "");
  if (!ID.test(id)) return { message: "Task not found." };
  return saveTask(
    `/task-manager/tasks/${id}/status`,
    "PUT",
    { status: String(formData.get("status") ?? ""), note: String(formData.get("note") ?? "") },
    "Status updated.",
  );
}

// ── Team (admin) ─────────────────────────────────────────────────────────────
export type MemberFormState = {
  ok?: boolean;
  message?: string;
  errors?: Partial<Record<TeamMemberField, string>>;
};

export async function saveTeamMember(_previous: MemberFormState, formData: FormData): Promise<MemberFormState> {
  const admin = await requireTaskAdmin();
  const id = String(formData.get("id") ?? "");
  if (id && !ID.test(id)) return { message: "Team member not found." };

  const body = {
    name: String(formData.get("name") ?? ""),
    title: String(formData.get("title") ?? ""),
    active: id ? formData.get("active") === "on" : true,
  };
  const result = await send<TeamMemberField>(
    admin,
    id ? `/task-manager/members/${id}` : "/task-manager/members",
    id ? "PUT" : "POST",
    body,
  );
  if (!result.ok) return { message: result.message, errors: result.errors };
  return { ok: true, message: id ? "Saved." : `${body.name.trim()} added to the team.` };
}

/** One-click deactivate / reactivate from the team list. */
export async function setMemberActive(formData: FormData) {
  const admin = await requireTaskAdmin();
  const id = String(formData.get("id") ?? "");
  if (!ID.test(id)) return;
  await send<TeamMemberField>(admin, `/task-manager/members/${id}`, "PUT", {
    name: String(formData.get("name") ?? ""),
    title: String(formData.get("title") ?? ""),
    active: formData.get("active") === "true",
  });
}

export type TeamLoginFormState = {
  ok?: boolean;
  message?: string;
  errors?: Partial<Record<TeamLoginField, string>>;
};

export async function saveTeamLogin(_previous: TeamLoginFormState, formData: FormData): Promise<TeamLoginFormState> {
  const admin = await requireTaskAdmin();
  const result = await send<TeamLoginField>(admin, "/task-manager/team-login", "PUT", {
    username: String(formData.get("username") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!result.ok) return { message: result.message, errors: result.errors };
  return { ok: true, message: "Team login saved. Share it with the team; anyone signed in with the old one is signed out." };
}
