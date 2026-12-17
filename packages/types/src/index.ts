// Inquiry types shared between web (Next.js) and api (Express)

export type InquiryField =
  | "name"
  | "email"
  | "company"
  | "practice"
  | "message";

export type InquiryState = {
  status: "idle" | "success" | "error";
  message?: string;
  errors?: Partial<Record<InquiryField, string>>;
};

export const initialInquiryState: InquiryState = { status: "idle" };

// API request / response shapes
export type SubmitInquiryRequest = {
  name: string;
  email: string;
  company: string;
  practice: string;
  stage?: string;
  timeline?: string;
  message: string;
  /** Honeypot – must be absent/empty */
  company_url?: string;
};

export type SubmitInquiryResponse = {
  status: "success" | "error";
  message: string;
  errors?: Partial<Record<InquiryField, string>>;
};

// Admin: stored inquiries as returned by GET /api/v1/inquiries
export type InquiryRecord = {
  id: string;
  /** ISO timestamp of when the inquiry was stored. */
  at: string;
  name: string;
  email: string;
  company: string;
  practice: string;
  stage: string;
  timeline: string;
  message: string;
};

export type ListInquiriesResponse = {
  inquiries: InquiryRecord[];
};

// Business testimonials shown on the home page, managed from /admin/testimonials
export type TestimonialInput = {
  name: string;
  description: string;
  quote: string;
  /** https URL or a data:image/... URL from an upload. Empty shows initials. */
  logo: string;
  /** Lower numbers appear first. */
  sortOrder: number;
  published: boolean;
  highlight: boolean;
};

export type TestimonialRecord = TestimonialInput & {
  id: string;
  /** ISO timestamp. */
  createdAt: string;
  updatedAt: string;
};

export type TestimonialField = "name" | "description" | "quote" | "logo" | "sortOrder";

export type ListTestimonialsResponse = {
  testimonials: TestimonialRecord[];
};

export type SaveTestimonialResponse =
  | { status: "success"; testimonial: TestimonialRecord }
  | { status: "error"; message: string; errors?: Partial<Record<TestimonialField, string>> };

// Saved outreach subjects and messages, managed from /admin/mail-templates
export type MailTemplateInput = {
  /** Label shown in the outreach template selector. */
  name: string;
  subject: string;
  /** Plain text, same rules as the outreach message. */
  body: string;
  /** Inactive templates are hidden from the outreach selector. */
  active: boolean;
};

export type MailTemplateRecord = MailTemplateInput & {
  id: string;
  /** ISO timestamp. */
  createdAt: string;
  updatedAt: string;
};

export type MailTemplateField = "name" | "subject" | "body";

export type ListMailTemplatesResponse = {
  templates: MailTemplateRecord[];
};

export type SaveMailTemplateResponse =
  | { status: "success"; template: MailTemplateRecord }
  | { status: "error"; message: string; errors?: Partial<Record<MailTemplateField, string>> };

// Outreach mail sent from /admin/outreach (one message per recipient)
export type SendOutreachRequest = {
  /** Recipient email addresses; every one gets the same subject and body. */
  recipients: string[];
  /** Values for {{name}} placeholders in the subject/body: variables[name][i] belongs to recipients[i]. */
  variables?: Record<string, string[]>;
  subject: string;
  /** Plain text; {{name}} placeholders are replaced per recipient. */
  body: string;
  /** Sends one copy to MAIL_TEST_TO instead of the recipients. */
  test?: boolean;
  /** Admin username, stored on the batch record. */
  sentBy?: string;
};

export type OutreachResult = {
  email: string;
  status: "sent" | "failed";
  error?: string;
};

export type OutreachField = "recipients" | "variables" | "subject" | "body";

/** Who outreach mail goes out as; `configured: false` when the API cannot send outreach. */
export type OutreachSenderResponse =
  | { configured: true; from: string; replyTo: string }
  | { configured: false };

export type SendOutreachResponse =
  | { status: "success"; batchId: string; results: OutreachResult[]; sent: number; failed: number }
  | { status: "error"; message: string; errors?: Partial<Record<OutreachField, string>> };

// Sent mail history (/admin/emails): every stored send, newest first.
// A bulk send is one record with many recipients; a single email is a record with one.
export type SentEmailKind = "outreach" | "test" | "system";

export type SentEmailRecipient = {
  email: string;
  status: "pending" | "sent" | "failed";
  error?: string;
  /** ISO time the SMTP relay accepted it. */
  sentAt?: string;
};

export type SentEmailRecord = {
  id: string;
  at: string;
  kind: SentEmailKind;
  subject: string;
  body: string;
  from: string;
  sentBy: string;
  sent: number;
  failed: number;
  pending: number;
  recipients: SentEmailRecipient[];
};

export type ListSentEmailsResponse = { emails: SentEmailRecord[] };

// ── Task Manager (/tasks) ──────────────────────────────────────────────────
// Team members sign in at /tasks; tasks live in MongoDB (statin_build → tasks).

export const TASK_STATUSES = ["pending", "in_progress", "on_hold", "in_review", "completed", "cancelled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Statuses that count as finished; everything else is current work. */
export const CLOSED_TASK_STATUSES: readonly TaskStatus[] = ["completed", "cancelled"];

export type TeamMemberRecord = {
  id: string;
  name: string;
  /** Generated from the name; used as a stable seed for the avatar colour. */
  username: string;
  /** Role shown next to the name, e.g. "Frontend developer". */
  title: string;
  /** "admin" is the superadmin signing in with the /admin credentials: full access, not assignable. */
  role: "member" | "admin";
  /** Inactive members are hidden from pickers and cannot be assigned new tasks. */
  active: boolean;
};

/** Name and role, set by the admin on /tasks/team. */
export type TeamMemberInput = { name: string; title: string; active: boolean };
export type TeamMemberField = "name" | "title";

export type SaveTeamMemberResponse =
  | { status: "success"; member: TeamMemberRecord }
  | { status: "error"; message: string; errors?: Partial<Record<TeamMemberField, string>> };

/** The one username and password every team member signs in with. */
export type TeamLoginSettings = { configured: boolean; username: string };
export type TeamLoginField = "username" | "password";

export type SaveTeamLoginResponse =
  | { status: "success"; settings: TeamLoginSettings }
  | { status: "error"; message: string; errors?: Partial<Record<TeamLoginField, string>> };

export type TaskHistoryAction = "created" | "status" | "reassigned" | "deadline" | "edited" | "note";

export type TaskHistoryEntry = {
  /** ISO timestamp. */
  at: string;
  action: TaskHistoryAction;
  byId: string;
  byName: string;
  /** Previous value (status key, member name, or ISO deadline). */
  from?: string;
  to?: string;
  note?: string;
};

export type TaskRecord = {
  id: string;
  title: string;
  details: string;
  status: TaskStatus;
  assignee: TeamMemberRecord;
  createdBy: TeamMemberRecord;
  /** ISO timestamps. */
  assignedAt: string;
  deadline: string;
  completedAt: string | null;
  updatedAt: string;
  history: TaskHistoryEntry[];
};

export type TaskInput = {
  title: string;
  details: string;
  assigneeId: string;
  /** ISO timestamp. */
  deadline: string;
};

export type TaskField = keyof TaskInput | "status" | "note";

export type TaskActivityRecord = TaskHistoryEntry & { taskId: string; taskTitle: string };

/**
 * Shared team login. `credential` identifies the current team password; it is
 * kept in the session and checked on every request, so changing the password
 * signs everyone out.
 */
export type TeamLoginResponse = { status: "success"; credential: string } | { status: "error"; message: string };

/** The built-in Admin account (superadmin signing in with the /admin credentials). */
export type AdminAccountResponse = { status: "success"; member: TeamMemberRecord } | { status: "error"; message: string };

export type ListTeamMembersResponse = { members: TeamMemberRecord[] };
export type ListTasksResponse = { tasks: TaskRecord[] };
export type ListTaskActivityResponse = { activity: TaskActivityRecord[] };

export type SaveTaskResponse =
  | { status: "success"; task: TaskRecord }
  | { status: "error"; message: string; errors?: Partial<Record<TaskField, string>> };
