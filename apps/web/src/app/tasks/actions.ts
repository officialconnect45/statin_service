"use server";

import type { AdminAccountResponse, BoardStatus, TaskField, TeamMemberField } from "@statin/types";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminConfig } from "@/lib/admin/config";
import { safeEqual, verifyPassword } from "@/lib/admin/password";
import { clearLoginFailures, loginBlockedFor, recordLoginFailure } from "@/lib/admin/rate-limit";
import { adminApiHeaders, apiUrl } from "@/lib/api";
import { taskManagerHeaders } from "@/lib/tasks/api";
import { requireTaskSession } from "@/lib/tasks/auth";
import {
  adminFingerprint,
  clearTaskManagerCookie,
  createTaskManagerToken,
  setTaskManagerCookie,
  taskManagerConfigured,
} from "@/lib/tasks/session";

const ID = /^[a-f0-9]{24}$/i;
const FAILURE_DELAY_MS = 600;

// ── Sign in / out (the /admin credentials) ───────────────────────────────────
export type TaskManagerLoginState = { error?: string };

async function clientKey() {
  const list = await headers();
  const ip = list.get("x-forwarded-for")?.split(",")[0]?.trim() || list.get("x-real-ip") || "local";
  // Separate bucket from the /admin login.
  return `tasks:${ip}`;
}

export async function taskManagerLogin(_previous: TaskManagerLoginState, formData: FormData): Promise<TaskManagerLoginState> {
  const admin = getAdminConfig();
  if (!taskManagerConfigured() || !admin) {
    return { error: "The Task Manager is not set up yet. Set the admin login, API_BASE_URL and ADMIN_API_KEY on the server." };
  }

  const key = await clientKey();
  const blockedMs = loginBlockedFor(key);
  if (blockedMs > 0) {
    const minutes = Math.ceil(blockedMs / 60000);
    return { error: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
  }

  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  // Always run the password check so timing does not reveal a wrong username.
  const passwordOk =
    password.length > 0 &&
    password.length <= 256 &&
    ("hash" in admin.password ? await verifyPassword(password, admin.password.hash) : safeEqual(password, admin.password.plain));
  if (!passwordOk || !safeEqual(username, admin.username)) {
    recordLoginFailure(key);
    await new Promise((resolve) => setTimeout(resolve, FAILURE_DELAY_MS));
    return { error: "Incorrect username or password." };
  }

  try {
    const response = await fetch(apiUrl("/task-manager/admin"), {
      method: "POST",
      headers: { ...adminApiHeaders(), "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await response.json().catch(() => null)) as AdminAccountResponse | null;
    if (!response.ok || !data || data.status !== "success") return { error: "Could not sign in right now. Try again in a moment." };

    clearLoginFailures(key);
    await setTaskManagerCookie(
      createTaskManagerToken({ sub: data.member.id, name: data.member.name, fp: adminFingerprint(admin.passwordFingerprint) }),
    );
  } catch (error) {
    console.error("[tasks] Login could not reach the API:", error);
    return { error: "The server is not reachable. Try again in a moment." };
  }

  redirect("/tasks");
}

export async function taskManagerLogout() {
  await clearTaskManagerCookie();
  redirect("/tasks/login");
}

// ── Saving through the API ───────────────────────────────────────────────────
type SaveResult<E extends string> = { ok: true } | { ok: false; message: string; errors?: Partial<Record<E, string>> };

async function send<E extends string>(path: string, method: "POST" | "PUT" | "DELETE", body?: unknown): Promise<SaveResult<E>> {
  const session = await requireTaskSession();
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method,
      headers: taskManagerHeaders(session, body !== undefined),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error("[tasks] Save could not reach the API:", error);
    return { ok: false, message: "The server is not reachable. Try again in a moment." };
  }

  if (response.status === 401) redirect("/tasks/login?expired=1");

  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { message?: string; error?: string; errors?: Partial<Record<E, string>> } | null;
    return { ok: false, message: data?.message ?? data?.error ?? "Could not save.", errors: data?.errors };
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
    // ISO string converted from local time in the browser, or "" for none.
    deadline: String(formData.get("deadline") ?? ""),
    // One checklist item per line.
    checklist: String(formData.get("checklist") ?? "")
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*(?:[-*•]|\[\s?[xX]?\s?\])\s*/, "").trim())
      .filter(Boolean),
  };
}

export async function createTask(_previous: TaskFormState, formData: FormData): Promise<TaskFormState> {
  const result = await send<TaskField>("/task-manager/tasks", "POST", taskInput(formData));
  return result.ok ? { ok: true, message: "Task added to To do." } : { message: result.message, errors: result.errors };
}

export async function editTask(_previous: TaskFormState, formData: FormData): Promise<TaskFormState> {
  const id = String(formData.get("id") ?? "");
  if (!ID.test(id)) return { message: "Task not found." };
  const result = await send<TaskField>(`/task-manager/tasks/${id}`, "PUT", taskInput(formData));
  return result.ok ? { ok: true, message: "Changes saved." } : { message: result.message, errors: result.errors };
}

export async function updateTaskStatus(_previous: TaskFormState, formData: FormData): Promise<TaskFormState> {
  const id = String(formData.get("id") ?? "");
  if (!ID.test(id)) return { message: "Task not found." };
  const result = await send<TaskField>(`/task-manager/tasks/${id}/status`, "PUT", {
    status: String(formData.get("status") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  return result.ok ? { ok: true, message: "Status updated." } : { message: result.message, errors: result.errors };
}

/** Board drag and drop: a column and/or another member's row. */
export async function moveTask(id: string, status: BoardStatus, assigneeId: string): Promise<{ error?: string }> {
  if (!ID.test(id) || !ID.test(assigneeId)) return { error: "Task not found." };
  const result = await send(`/task-manager/tasks/${id}/move`, "PUT", { status, assigneeId });
  return result.ok ? {} : { error: result.message };
}

export async function toggleChecklistItem(id: string, itemId: string, done: boolean): Promise<{ error?: string }> {
  if (!ID.test(id) || !ID.test(itemId)) return { error: "Checklist item not found." };
  const result = await send(`/task-manager/tasks/${id}/checklist/${itemId}`, "PUT", { done });
  return result.ok ? {} : { error: result.message };
}

export async function deleteTask(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!ID.test(id)) return;
  const result = await send(`/task-manager/tasks/${id}`, "DELETE");
  if (result.ok) redirect("/tasks");
}

// ── Team ─────────────────────────────────────────────────────────────────────
export type MemberFormState = {
  ok?: boolean;
  message?: string;
  errors?: Partial<Record<TeamMemberField, string>>;
};

export async function saveTeamMember(_previous: MemberFormState, formData: FormData): Promise<MemberFormState> {
  const id = String(formData.get("id") ?? "");
  if (id && !ID.test(id)) return { message: "Team member not found." };

  const body = {
    name: String(formData.get("name") ?? ""),
    title: String(formData.get("title") ?? ""),
    active: id ? formData.get("active") === "on" : true,
  };
  const result = await send<TeamMemberField>(id ? `/task-manager/members/${id}` : "/task-manager/members", id ? "PUT" : "POST", body);
  if (!result.ok) return { message: result.message, errors: result.errors };
  return { ok: true, message: id ? "Saved." : `${body.name.trim()} added to the team.` };
}

/** One-click remove / restore from the team list. */
export async function setMemberActive(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!ID.test(id)) return;
  await send(`/task-manager/members/${id}`, "PUT", {
    name: String(formData.get("name") ?? ""),
    title: String(formData.get("title") ?? ""),
    active: formData.get("active") === "true",
  });
}
