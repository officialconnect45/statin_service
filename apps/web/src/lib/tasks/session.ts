import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/*
 * Task Manager session. The team signs in with the /admin credentials; this
 * cookie is separate from the /admin one (its own name, scoped to /tasks, its
 * own signing key) so the two areas stay independent.
 *
 * TASKS_SESSION_SECRET (32+ chars) signs the cookie. Without it the key is
 * derived from ADMIN_API_KEY, which the Task Manager needs anyway.
 */

export const TASK_MANAGER_COOKIE = "statin_tasks";
const SESSION_SECONDS = 60 * 60 * 12;

export type TaskManagerSessionPayload = {
  /** Built-in Admin account id that tasks and history are recorded under. */
  sub: string;
  name: string;
  /** Fingerprint of the admin password: changing it signs everyone out of /tasks too. */
  fp: string;
  exp: number;
};

export function adminFingerprint(passwordFingerprint: string) {
  return createHash("sha256").update(`statin-tasks-admin:${passwordFingerprint}`).digest("base64url").slice(0, 22);
}

function secret(): string | null {
  const configured = process.env.TASKS_SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  const apiKey = process.env.ADMIN_API_KEY?.trim();
  if (!apiKey) return null;
  return createHash("sha256").update(`statin-tasks-session:${apiKey}`).digest("base64url");
}

export function taskManagerConfigured() {
  return Boolean(process.env.API_BASE_URL?.trim() && secret());
}

function sign(data: string, key: string) {
  return createHmac("sha256", key).update(data).digest("base64url");
}

export function createTaskManagerToken(session: Omit<TaskManagerSessionPayload, "exp">) {
  const key = secret();
  if (!key) throw new Error("The Task Manager is not configured.");
  const payload: TaskManagerSessionPayload = { ...session, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data, key)}`;
}

export function verifyTaskManagerToken(token: string): TaskManagerSessionPayload | null {
  const key = secret();
  const [data, signature] = token.split(".");
  if (!key || !data || !signature) return null;

  const expected = Buffer.from(sign(data, key));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as TaskManagerSessionPayload;
    if (!/^[a-f0-9]{24}$/i.test(payload.sub)) return null;
    if (typeof payload.fp !== "string" || !payload.fp) return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/tasks",
};

export async function setTaskManagerCookie(token: string) {
  (await cookies()).set(TASK_MANAGER_COOKIE, token, { ...cookieOptions, maxAge: SESSION_SECONDS });
}

export async function clearTaskManagerCookie() {
  (await cookies()).set(TASK_MANAGER_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}
