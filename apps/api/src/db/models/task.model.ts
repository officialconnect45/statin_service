import { Schema, model, Document, Types } from "mongoose";

// Keep in sync with TASK_STATUSES in packages/types (the API only imports types from there).
export const TASK_STATUSES = ["pending", "in_progress", "on_hold", "in_review", "completed", "cancelled"] as const;
export const CLOSED_STATUSES = ["completed", "cancelled"] as const;
export type TaskStatusValue = (typeof TASK_STATUSES)[number];

export const HISTORY_ACTIONS = ["created", "status", "reassigned", "deadline", "edited", "note"] as const;

export interface ITaskHistory {
  at: Date;
  action: (typeof HISTORY_ACTIONS)[number];
  by: Types.ObjectId;
  /** Name at the time, so history stays readable if a member is renamed. */
  byName: string;
  from?: string;
  to?: string;
  note?: string;
}

export interface IChecklistItem {
  _id: Types.ObjectId;
  text: string;
  done: boolean;
}

export interface ITask extends Document {
  title: string;
  details: string;
  status: TaskStatusValue;
  assignee: Types.ObjectId;
  createdBy: Types.ObjectId;
  /** Recorded automatically when the task is created or reassigned. */
  assignedAt: Date;
  /** Optional. */
  deadline: Date | null;
  completedAt: Date | null;
  /** Sub-items ticked off while the task is in progress. */
  checklist: Types.DocumentArray<IChecklistItem & Types.Subdocument>;
  history: ITaskHistory[];
  createdAt: Date;
  updatedAt: Date;
}

const HistorySchema = new Schema<ITaskHistory>(
  {
    at:     { type: Date, required: true },
    action: { type: String, enum: HISTORY_ACTIONS, required: true },
    by:     { type: Schema.Types.ObjectId, ref: "TeamMember", required: true },
    byName: { type: String, required: true },
    from:   { type: String },
    to:     { type: String },
    note:   { type: String, maxlength: 1000 },
  },
  { _id: false },
);

const ChecklistSchema = new Schema<IChecklistItem>({
  text: { type: String, required: true, trim: true, maxlength: 200 },
  done: { type: Boolean, default: false },
});

const TaskSchema = new Schema<ITask>(
  {
    title:       { type: String, required: true, trim: true, maxlength: 140 },
    details:     { type: String, default: "", trim: true, maxlength: 4000 },
    status:      { type: String, enum: TASK_STATUSES, default: "pending" },
    assignee:    { type: Schema.Types.ObjectId, ref: "TeamMember", required: true },
    createdBy:   { type: Schema.Types.ObjectId, ref: "TeamMember", required: true },
    assignedAt:  { type: Date, required: true },
    deadline:    { type: Date, default: null },
    completedAt: { type: Date, default: null },
    checklist:   { type: [ChecklistSchema], default: [] },
    history:     { type: [HistorySchema], default: [] },
  },
  { timestamps: true, collection: "tasks" },
);

TaskSchema.index({ status: 1, deadline: 1 });
TaskSchema.index({ assignee: 1, status: 1 });

export const Task = model<ITask>("Task", TaskSchema);
