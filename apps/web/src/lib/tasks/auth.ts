import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminConfig } from "@/lib/admin/config";
import { safeEqual } from "@/lib/admin/password";
import { adminFingerprint, TASK_MANAGER_COOKIE, verifyTaskManagerToken, type SessionKind } from "@/lib/tasks/session";

export type TaskManagerSession = {
  kind: SessionKind;
  /** Member id; empty until a team session picks a name. */
  id: string;
  name: string;
  username: string;
  admin: boolean;
  /** Team login credential sent to the API (team and member sessions). */
  credential: string;
};

/** A session that has a person attached: admin, or a member who picked their name. */
export type TaskManagerMember = TaskManagerSession & { kind: "admin" | "member" };

/** Reads the request cookie, so callers always render at request time. */
export async function getTaskManagerSession(): Promise<TaskManagerSession | null> {
  const token = (await cookies()).get(TASK_MANAGER_COOKIE)?.value;
  if (!token) return null;
  // Expiry is checked against the clock; wait for the real request.
  await io();
  const payload = verifyTaskManagerToken(token);
  if (!payload) return null;

  if (payload.kind === "admin") {
    // Admin access follows the /admin credentials: a new admin password ends this session.
    const config = getAdminConfig();
    if (!config || !safeEqual(payload.fp, adminFingerprint(config.passwordFingerprint))) return null;
  }
  // Team and member sessions are checked by the API against the current team login.

  return {
    kind: payload.kind,
    id: payload.sub,
    name: payload.name,
    username: payload.username,
    admin: payload.kind === "admin",
    credential: payload.kind === "admin" ? "" : payload.fp,
  };
}

/** Any signed-in session (used by the name picker). */
export async function requireTeamSession(): Promise<TaskManagerSession> {
  const session = await getTaskManagerSession();
  if (!session) redirect("/tasks/login");
  return session;
}

/** A person: admin, or a team member who has picked their name. */
export async function requireMember(): Promise<TaskManagerMember> {
  const session = await requireTeamSession();
  if (session.kind === "team") redirect("/tasks/who");
  return session as TaskManagerMember;
}

export async function requireTaskAdmin(): Promise<TaskManagerMember> {
  const member = await requireMember();
  if (!member.admin) redirect("/tasks");
  return member;
}
