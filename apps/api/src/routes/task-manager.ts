import { randomBytes } from "node:crypto";
import type {
  AdminAccountResponse,
  ListTaskActivityResponse,
  ListTasksResponse,
  ListTeamMembersResponse,
  SaveTaskResponse,
  SaveTeamLoginResponse,
  SaveTeamMemberResponse,
  TaskActivityRecord,
  TaskField,
  TaskHistoryEntry,
  TaskRecord,
  TeamLoginField,
  TeamLoginResponse,
  TeamLoginSettings,
  TeamMemberField,
  TeamMemberRecord,
} from "@statin/types";
import type { NextFunction, Request, Response } from "express";
import { isValidObjectId, Types } from "mongoose";
import { CLOSED_STATUSES, Task, TASK_STATUSES, type ITaskHistory, type TaskStatusValue } from "../db/models/task.model.js";
import { TaskSetting } from "../db/models/task-setting.model.js";
import { TeamMember } from "../db/models/team-member.model.js";
import { DUMMY_HASH, hashPassword, safeEqual, verifyPassword } from "../lib/password.js";

/*
 * Task Manager (/tasks). Every route here sits behind requireAdminKey: only
 * the web server calls it, after checking the session cookie.
 *
 * Two ways in:
 *  - Admin: the superadmin signs in with the /admin credentials (checked by the
 *    web server) and acts as the built-in Admin account. Full access.
 *  - Team: everyone shares one username and password, set by the admin. After
 *    signing in, each person picks their own name, so history records who did
 *    what. Requests carry `X-Task-Credential`, which must match the current
 *    team login; changing the password signs everyone out.
 * The acting person is sent as `X-Task-Member: <id>` and re-checked here, so a
 * deactivated member loses access on their next request.
 */

type StoredMember = {
  _id: Types.ObjectId;
  name?: string;
  username?: string;
  title?: string;
  active?: boolean;
  role?: "member" | "admin";
};

type StoredTask = {
  _id: Types.ObjectId;
  title: string;
  details?: string;
  status: TaskStatusValue;
  assignee: StoredMember | Types.ObjectId | null;
  createdBy: StoredMember | Types.ObjectId | null;
  assignedAt: Date;
  deadline: Date;
  completedAt?: Date | null;
  updatedAt?: Date;
  history?: ITaskHistory[];
};

type Actor = { id: string; name: string; admin: boolean };

/** Username of the built-in admin account; "@" keeps it apart from generated usernames. */
const ADMIN_USERNAME = "@admin";
const MEMBERS_ONLY = { role: { $ne: "admin" as const } };
const MEMBER_FIELDS = "name username title role active";

const MAX_CLOSED = 300;
const MAX_ACTIVITY = 150;
const POPULATE = [
  { path: "assignee", select: MEMBER_FIELDS },
  { path: "createdBy", select: MEMBER_FIELDS },
];

function toMember(doc: StoredMember | Types.ObjectId | null | undefined): TeamMemberRecord {
  if (!doc || doc instanceof Types.ObjectId || !("name" in doc)) {
    return { id: doc ? String(doc) : "", name: "Former member", username: "", title: "", role: "member", active: false };
  }
  return {
    id: doc._id.toString(),
    name: doc.name ?? "",
    username: doc.username ?? "",
    title: doc.title ?? "",
    role: doc.role ?? "member",
    active: doc.active ?? true,
  };
}

function toHistory(entry: ITaskHistory): TaskHistoryEntry {
  return {
    at: new Date(entry.at).toISOString(),
    action: entry.action,
    byId: String(entry.by),
    byName: entry.byName,
    ...(entry.from !== undefined ? { from: entry.from } : {}),
    ...(entry.to !== undefined ? { to: entry.to } : {}),
    ...(entry.note ? { note: entry.note } : {}),
  };
}

function toRecord(doc: StoredTask): TaskRecord {
  return {
    id: doc._id.toString(),
    title: doc.title,
    details: doc.details ?? "",
    status: doc.status,
    assignee: toMember(doc.assignee),
    createdBy: toMember(doc.createdBy),
    assignedAt: new Date(doc.assignedAt).toISOString(),
    deadline: new Date(doc.deadline).toISOString(),
    completedAt: doc.completedAt ? new Date(doc.completedAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : "",
    // Newest first.
    history: (doc.history ?? []).map(toHistory).reverse(),
  };
}

function actorOf(res: Response): Actor {
  return res.locals.actor as Actor;
}

function isClosed(status: TaskStatusValue) {
  return (CLOSED_STATUSES as readonly string[]).includes(status);
}

function parseDate(value: unknown) {
  const date = new Date(String(value ?? ""));
  return Number.isNaN(date.getTime()) ? null : date;
}

// ── Access ───────────────────────────────────────────────────────────────────
type AccessLevel = "team" | "member" | "admin";

/**
 * "team":   signed in with the team login (no name picked yet is fine), or admin.
 * "member": a picked team member, or admin.
 * "admin":  admin only.
 */
export function requireTaskAccess(level: AccessLevel) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const id = req.get("x-task-member") ?? "";
    const credential = req.get("x-task-credential") ?? "";
    try {
      let actor: Actor | null = null;
      if (id) {
        if (!isValidObjectId(id)) return res.status(401).json({ error: "Sign in again." });
        const member = await TeamMember.findOne({ _id: id, active: true }).select("name role").lean<StoredMember>();
        if (!member) return res.status(401).json({ error: "This team member is no longer active. Sign in again." });
        actor = { id: member._id.toString(), name: member.name ?? "", admin: member.role === "admin" };
      }

      if (!actor?.admin) {
        const login = await TaskSetting.findOne({ key: "team-login" }).select("version").lean<{ version: string }>();
        if (!login || !credential || !safeEqual(credential, login.version)) {
          return res.status(401).json({ error: "The team login has changed. Sign in again." });
        }
      }

      if (level !== "team" && !actor) return res.status(401).json({ error: "Pick your name first." });
      if (level === "admin" && !actor?.admin) return res.status(403).json({ error: "Only the admin can do this." });

      res.locals.actor = actor;
      return next();
    } catch (err) {
      console.error("[tasks] Access check failed:", err);
      return res.status(500).json({ error: "Could not check your access." });
    }
  };
}

// ── Sign in ──────────────────────────────────────────────────────────────────
/** The shared team login. Returns the credential the session must carry. */
export async function teamLogin(req: Request, res: Response<TeamLoginResponse>) {
  const username = String(req.body?.username ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  const failure = { status: "error" as const, message: "Incorrect username or password." };

  if (!username || username.length > 64 || !password || password.length > 256) {
    return res.status(401).json(failure);
  }

  try {
    const login = await TaskSetting.findOne({ key: "team-login" }).lean<{ username: string; passwordHash: string; version: string }>();
    // Always run scrypt so timing does not reveal whether the username matched.
    const passwordOk = await verifyPassword(password, login?.passwordHash ?? DUMMY_HASH);
    if (!login || !passwordOk || !safeEqual(username, login.username)) return res.status(401).json(failure);
    return res.json({ status: "success", credential: login.version });
  } catch (err) {
    console.error("[tasks] Team login failed:", err);
    return res.status(500).json({ status: "error", message: "Could not sign in right now." });
  }
}

/**
 * The superadmin signs in with the /admin credentials, which the web server
 * checks. This returns (creating on first use) the built-in Admin account so
 * tasks and history can record who did what.
 */
export async function taskManagerAdminAccount(_req: Request, res: Response<AdminAccountResponse>) {
  try {
    const member = await TeamMember.findOneAndUpdate(
      { username: ADMIN_USERNAME },
      {
        $setOnInsert: { username: ADMIN_USERNAME, name: "Admin", title: "Super admin", role: "admin" },
        $set: { active: true },
      },
      { upsert: true, returnDocument: "after" },
    )
      .select(MEMBER_FIELDS)
      .lean<StoredMember>();
    return res.json({ status: "success", member: toMember(member) });
  } catch (err) {
    console.error("[tasks] Admin account failed:", err);
    return res.status(500).json({ status: "error", message: "Could not sign in right now." });
  }
}

// ── Team login settings (admin) ──────────────────────────────────────────────
export async function getTeamLogin(_req: Request, res: Response<TeamLoginSettings | { error: string }>) {
  try {
    const login = await TaskSetting.findOne({ key: "team-login" }).select("username").lean<{ username: string }>();
    return res.json({ configured: Boolean(login), username: login?.username ?? "" });
  } catch (err) {
    console.error("[tasks] Failed to load team login:", err);
    return res.status(500).json({ error: "Could not load the team login." });
  }
}

export async function saveTeamLogin(req: Request, res: Response<SaveTeamLoginResponse>) {
  const username = String(req.body?.username ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  const errors: Partial<Record<TeamLoginField, string>> = {};
  if (!/^[a-z0-9._-]{3,64}$/.test(username)) {
    errors.username = "Use 3 to 64 characters: letters, numbers, dot, dash, or underscore.";
  }
  if (password.length < 8 || password.length > 256) errors.password = "Use at least 8 characters.";
  if (Object.keys(errors).length > 0) {
    return res.status(422).json({ status: "error", message: "Check the highlighted fields.", errors });
  }

  try {
    await TaskSetting.findOneAndUpdate(
      { key: "team-login" },
      { key: "team-login", username, passwordHash: await hashPassword(password), version: randomBytes(18).toString("base64url") },
      { upsert: true, runValidators: true },
    );
    return res.json({ status: "success", settings: { configured: true, username } });
  } catch (err) {
    console.error("[tasks] Failed to save team login:", err);
    return res.status(500).json({ status: "error", message: "Could not save the team login." });
  }
}

// ── Team members ─────────────────────────────────────────────────────────────
/** Active members (name picker, assignee lists, team panel). */
export async function listTeamMembers(_req: Request, res: Response<ListTeamMembersResponse | { error: string }>) {
  try {
    const docs = await TeamMember.find({ active: true, ...MEMBERS_ONLY }).select(MEMBER_FIELDS).sort({ name: 1 }).lean<StoredMember[]>();
    return res.json({ members: docs.map(toMember) });
  } catch (err) {
    console.error("[tasks] Failed to list members:", err);
    return res.status(500).json({ error: "Could not load the team." });
  }
}

/** Every member, including inactive ones (admin team page). */
export async function listAllTeamMembers(_req: Request, res: Response<ListTeamMembersResponse | { error: string }>) {
  try {
    const docs = await TeamMember.find({ ...MEMBERS_ONLY }).select(MEMBER_FIELDS).sort({ active: -1, name: 1 }).lean<StoredMember[]>();
    return res.json({ members: docs.map(toMember) });
  } catch (err) {
    console.error("[tasks] Failed to list members:", err);
    return res.status(500).json({ error: "Could not load the team." });
  }
}

function parseMember(body: Record<string, unknown>) {
  const name = String(body.name ?? "").trim().replace(/\s+/g, " ");
  const title = String(body.title ?? "").trim();
  const active = body.active !== false;
  const errors: Partial<Record<TeamMemberField, string>> = {};
  if (name.length < 2 || name.length > 80) errors.name = "Enter a name between 2 and 80 characters.";
  if (title.length > 80) errors.title = "Keep the role under 80 characters.";
  return { name, title, active, errors };
}

/** A unique, readable username from the name, e.g. "rahul-v" or "rahul-v-2". */
async function uniqueUsername(name: string) {
  const base =
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "member";
  for (let n = 1; n < 1000; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    if (!(await TeamMember.exists({ username: candidate }))) return candidate;
  }
  return `${base}-${randomBytes(3).toString("hex")}`;
}

export async function createTeamMember(req: Request, res: Response<SaveTeamMemberResponse>) {
  const { name, title, errors } = parseMember(req.body ?? {});
  if (Object.keys(errors).length > 0) {
    return res.status(422).json({ status: "error", message: "Check the highlighted fields.", errors });
  }
  try {
    const doc = await TeamMember.create({ name, title, username: await uniqueUsername(name), role: "member", active: true });
    return res.status(201).json({ status: "success", member: toMember(doc.toObject()) });
  } catch (err) {
    console.error("[tasks] Create member failed:", err);
    return res.status(500).json({ status: "error", message: "Could not add the team member." });
  }
}

export async function updateTeamMember(req: Request<{ id: string }>, res: Response<SaveTeamMemberResponse>) {
  if (!isValidObjectId(req.params.id)) return res.status(404).json({ status: "error", message: "Team member not found." });
  const { name, title, active, errors } = parseMember(req.body ?? {});
  if (Object.keys(errors).length > 0) {
    return res.status(422).json({ status: "error", message: "Check the highlighted fields.", errors });
  }
  try {
    const doc = await TeamMember.findOneAndUpdate(
      { _id: req.params.id, ...MEMBERS_ONLY },
      { name, title, active },
      { returnDocument: "after", runValidators: true },
    )
      .select(MEMBER_FIELDS)
      .lean<StoredMember>();
    if (!doc) return res.status(404).json({ status: "error", message: "Team member not found." });
    return res.json({ status: "success", member: toMember(doc) });
  } catch (err) {
    console.error("[tasks] Update member failed:", err);
    return res.status(500).json({ status: "error", message: "Could not save the team member." });
  }
}

// ── Tasks ────────────────────────────────────────────────────────────────────
export async function listTasks(req: Request, res: Response<ListTasksResponse | { error: string }>) {
  const scope = req.query.scope === "closed" ? "closed" : "open";
  try {
    const query =
      scope === "open"
        ? Task.find({ status: { $nin: CLOSED_STATUSES } }).sort({ deadline: 1 })
        : Task.find({ status: { $in: CLOSED_STATUSES } }).sort({ completedAt: -1, updatedAt: -1 }).limit(MAX_CLOSED);
    const docs = await query.populate(POPULATE).lean<StoredTask[]>();
    res.set("Cache-Control", "no-store");
    return res.json({ tasks: docs.map(toRecord) });
  } catch (err) {
    console.error("[tasks] Failed to list tasks:", err);
    return res.status(500).json({ error: "Could not load tasks." });
  }
}

export async function getTask(req: Request<{ id: string }>, res: Response<{ task: TaskRecord } | { error: string }>) {
  if (!isValidObjectId(req.params.id)) return res.status(404).json({ error: "Task not found." });
  try {
    const doc = await Task.findById(req.params.id).populate(POPULATE).lean<StoredTask>();
    if (!doc) return res.status(404).json({ error: "Task not found." });
    res.set("Cache-Control", "no-store");
    return res.json({ task: toRecord(doc) });
  } catch (err) {
    console.error("[tasks] Failed to load task:", err);
    return res.status(500).json({ error: "Could not load the task." });
  }
}

type Errors = Partial<Record<TaskField, string>>;

async function validateTaskBody(body: Record<string, unknown>, { requireFuture }: { requireFuture: boolean }) {
  const title = String(body.title ?? "").trim();
  const details = String(body.details ?? "").trim();
  const assigneeId = String(body.assigneeId ?? "");
  const deadline = parseDate(body.deadline);
  const errors: Errors = {};

  if (title.length < 3 || title.length > 140) errors.title = "Enter a title between 3 and 140 characters.";
  if (details.length > 4000) errors.details = "Keep the details under 4,000 characters.";
  if (!deadline) errors.deadline = "Pick a deadline date and time.";
  // A minute of slack for the time it takes to submit the form.
  else if (requireFuture && deadline.getTime() < Date.now() - 60_000) errors.deadline = "The deadline is in the past.";

  let assignee: StoredMember | null = null;
  if (!isValidObjectId(assigneeId)) errors.assigneeId = "Choose who the task is for.";
  else {
    assignee = await TeamMember.findOne({ _id: assigneeId, active: true, ...MEMBERS_ONLY }).select("name").lean<StoredMember>();
    if (!assignee) errors.assigneeId = "Choose an active team member.";
  }

  return { title, details, deadline, assignee, errors };
}

export async function createTask(req: Request, res: Response<SaveTaskResponse>) {
  const actor = actorOf(res);
  try {
    const { title, details, deadline, assignee, errors } = await validateTaskBody(req.body ?? {}, { requireFuture: true });
    if (Object.keys(errors).length > 0 || !deadline || !assignee) {
      return res.status(422).json({ status: "error", message: "Check the highlighted fields.", errors });
    }

    const now = new Date();
    const doc = await Task.create({
      title,
      details,
      status: "pending",
      assignee: assignee._id,
      createdBy: actor.id,
      assignedAt: now,
      deadline,
      history: [{ at: now, action: "created", by: actor.id, byName: actor.name, to: assignee.name }],
    });
    const saved = await Task.findById(doc._id).populate(POPULATE).lean<StoredTask>();
    return res.status(201).json({ status: "success", task: toRecord(saved!) });
  } catch (err) {
    console.error("[tasks] Create failed:", err);
    return res.status(500).json({ status: "error", message: "Could not create the task." });
  }
}

/** Status change and/or a note. Only the assignee or the person who created the task. */
export async function updateTaskStatus(req: Request<{ id: string }>, res: Response<SaveTaskResponse>) {
  const actor = actorOf(res);
  if (!isValidObjectId(req.params.id)) return res.status(404).json({ status: "error", message: "Task not found." });

  const status = String(req.body?.status ?? "") as TaskStatusValue;
  const note = String(req.body?.note ?? "").trim();
  if (!TASK_STATUSES.includes(status)) {
    return res.status(422).json({ status: "error", message: "Choose a status.", errors: { status: "Choose a status." } });
  }
  if (note.length > 1000) {
    return res.status(422).json({ status: "error", message: "Keep the note under 1,000 characters.", errors: { note: "Keep the note under 1,000 characters." } });
  }

  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ status: "error", message: "Task not found." });
    if (!actor.admin && String(task.assignee) !== actor.id && String(task.createdBy) !== actor.id) {
      return res.status(403).json({ status: "error", message: "Only the assignee, the person who created this task, or an admin can update it." });
    }
    if (task.status === status && !note) {
      return res.status(422).json({ status: "error", message: "Pick a new status or add a note.", errors: { status: "Pick a new status or add a note." } });
    }

    const now = new Date();
    if (task.status !== status) {
      task.history.push({ at: now, action: "status", by: new Types.ObjectId(actor.id), byName: actor.name, from: task.status, to: status, ...(note ? { note } : {}) });
      task.completedAt = status === "completed" ? now : isClosed(status) ? task.completedAt ?? now : null;
      task.status = status;
    } else {
      task.history.push({ at: now, action: "note", by: new Types.ObjectId(actor.id), byName: actor.name, note });
    }
    await task.save();

    const saved = await Task.findById(task._id).populate(POPULATE).lean<StoredTask>();
    return res.json({ status: "success", task: toRecord(saved!) });
  } catch (err) {
    console.error("[tasks] Status update failed:", err);
    return res.status(500).json({ status: "error", message: "Could not update the task." });
  }
}

/** Title, details, assignee, deadline. Only the person who created the task. */
export async function editTask(req: Request<{ id: string }>, res: Response<SaveTaskResponse>) {
  const actor = actorOf(res);
  if (!isValidObjectId(req.params.id)) return res.status(404).json({ status: "error", message: "Task not found." });

  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ status: "error", message: "Task not found." });
    if (!actor.admin && String(task.createdBy) !== actor.id) {
      return res.status(403).json({ status: "error", message: "Only the person who created this task or an admin can edit it." });
    }

    const { title, details, deadline, assignee, errors } = await validateTaskBody(req.body ?? {}, { requireFuture: false });
    if (Object.keys(errors).length > 0 || !deadline || !assignee) {
      return res.status(422).json({ status: "error", message: "Check the highlighted fields.", errors });
    }

    const now = new Date();
    const by = new Types.ObjectId(actor.id);
    const changes: ITaskHistory[] = [];

    if (String(task.assignee) !== assignee._id.toString()) {
      const previous = await TeamMember.findById(task.assignee).select("name").lean<StoredMember>();
      changes.push({ at: now, action: "reassigned", by, byName: actor.name, from: previous?.name ?? "Former member", to: assignee.name ?? "" });
      task.assignee = assignee._id;
      task.assignedAt = now;
    }
    if (task.deadline.getTime() !== deadline.getTime()) {
      changes.push({ at: now, action: "deadline", by, byName: actor.name, from: task.deadline.toISOString(), to: deadline.toISOString() });
      task.deadline = deadline;
    }
    if (task.title !== title || (task.details ?? "") !== details) {
      changes.push({ at: now, action: "edited", by, byName: actor.name });
      task.title = title;
      task.details = details;
    }

    if (changes.length === 0) {
      return res.status(422).json({ status: "error", message: "Nothing changed." });
    }
    task.history.push(...changes);
    await task.save();

    const saved = await Task.findById(task._id).populate(POPULATE).lean<StoredTask>();
    return res.json({ status: "success", task: toRecord(saved!) });
  } catch (err) {
    console.error("[tasks] Edit failed:", err);
    return res.status(500).json({ status: "error", message: "Could not save the task." });
  }
}

// ── Activity: every history entry across tasks, newest first ─────────────────
export async function listTaskActivity(_req: Request, res: Response<ListTaskActivityResponse | { error: string }>) {
  try {
    const rows = await Task.aggregate<{ _id: Types.ObjectId; title: string; history: ITaskHistory }>([
      { $project: { title: 1, history: 1 } },
      { $unwind: "$history" },
      { $sort: { "history.at": -1 } },
      { $limit: MAX_ACTIVITY },
    ]);
    const activity: TaskActivityRecord[] = rows.map((row) => ({
      ...toHistory(row.history),
      taskId: row._id.toString(),
      taskTitle: row.title,
    }));
    res.set("Cache-Control", "no-store");
    return res.json({ activity });
  } catch (err) {
    console.error("[tasks] Failed to list activity:", err);
    return res.status(500).json({ error: "Could not load activity." });
  }
}
