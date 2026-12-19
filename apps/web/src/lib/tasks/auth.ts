import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminConfig } from "@/lib/admin/config";
import { safeEqual } from "@/lib/admin/password";
import { adminFingerprint, TASK_MANAGER_COOKIE, verifyTaskManagerToken } from "@/lib/tasks/session";

/** The signed-in team, acting as the built-in Admin account. */
export type TaskManagerSession = { id: string; name: string };

/** Reads the request cookie, so callers always render at request time. */
export async function getTaskManagerSession(): Promise<TaskManagerSession | null> {
  const token = (await cookies()).get(TASK_MANAGER_COOKIE)?.value;
  if (!token) return null;
  // Expiry is checked against the clock; wait for the real request.
  await io();
  const payload = verifyTaskManagerToken(token);
  if (!payload) return null;

  // Access follows the /admin credentials: a new admin password ends this session.
  const config = getAdminConfig();
  if (!config || !safeEqual(payload.fp, adminFingerprint(config.passwordFingerprint))) return null;

  return { id: payload.sub, name: payload.name };
}

export async function requireTaskSession(): Promise<TaskManagerSession> {
  const session = await getTaskManagerSession();
  if (!session) redirect("/tasks/login");
  return session;
}
