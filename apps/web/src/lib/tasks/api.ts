import "server-only";
import type {
  ListTaskActivityResponse,
  ListTasksResponse,
  ListTeamMembersResponse,
  TaskActivityRecord,
  TaskRecord,
  TeamLoginSettings,
  TeamMemberRecord,
} from "@statin/types";
import { redirect } from "next/navigation";
import { adminApiHeaders, apiUrl } from "@/lib/api";
import type { TaskManagerSession } from "@/lib/tasks/auth";

export class TaskManagerUnavailableError extends Error {}

/** Headers for Task Manager API calls: the server key, the acting person, and the team credential. */
export function taskManagerHeaders(session: TaskManagerSession, json = false): HeadersInit {
  return {
    ...adminApiHeaders(),
    ...(session.id ? { "X-Task-Member": session.id } : {}),
    ...(session.credential ? { "X-Task-Credential": session.credential } : {}),
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

async function get<T>(member: TaskManagerSession, path: string): Promise<T | null> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      headers: taskManagerHeaders(member),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error(`[tasks] Could not reach the API (${path}):`, error);
    throw new TaskManagerUnavailableError("The API is not reachable. Check that it is running and API_BASE_URL is set.");
  }

  // Team login changed, or the member was deactivated: sign in again.
  if (response.status === 401) redirect("/tasks/login?expired=1");
  if (response.status === 403) redirect("/tasks");
  if (response.status === 404) return null;
  if (!response.ok) {
    console.error(`[tasks] API responded ${response.status} for ${path}`);
    throw new TaskManagerUnavailableError(
      response.status === 503 ? "The API rejected the server key. Check ADMIN_API_KEY in both apps." : "The API could not load tasks.",
    );
  }
  return (await response.json()) as T;
}

export async function listTeam(member: TaskManagerSession): Promise<TeamMemberRecord[]> {
  return (await get<ListTeamMembersResponse>(member, "/task-manager/members"))?.members ?? [];
}

/** Every member including inactive ones (admin only). */
export async function listAllTeam(session: TaskManagerSession): Promise<TeamMemberRecord[]> {
  return (await get<ListTeamMembersResponse>(session, "/task-manager/members/all"))?.members ?? [];
}

export async function getTeamLogin(session: TaskManagerSession): Promise<TeamLoginSettings> {
  return (await get<TeamLoginSettings>(session, "/task-manager/team-login")) ?? { configured: false, username: "" };
}

export async function listTasks(member: TaskManagerSession, scope: "open" | "closed"): Promise<TaskRecord[]> {
  return (await get<ListTasksResponse>(member, `/task-manager/tasks?scope=${scope}`))?.tasks ?? [];
}

export async function getTask(member: TaskManagerSession, id: string): Promise<TaskRecord | null> {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  return (await get<{ task: TaskRecord }>(member, `/task-manager/tasks/${id}`))?.task ?? null;
}

export async function listActivity(member: TaskManagerSession): Promise<TaskActivityRecord[]> {
  return (await get<ListTaskActivityResponse>(member, "/task-manager/activity"))?.activity ?? [];
}
