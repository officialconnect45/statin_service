import { Schema, model, Document } from "mongoose";

// ── Task Manager settings (one document per key) ─────────────────────────────
// "team-login": the username and password every team member signs in with,
// set by the admin on /tasks/team.
export interface ITaskSetting extends Document {
  key: "team-login";
  username: string;
  /** scrypt:<N>:<r>:<p>:<salt>:<hash>, same format as the admin password. */
  passwordHash: string;
  /** Random value replaced on every password change; sessions carry it, so a change signs everyone out. */
  version: string;
  createdAt: Date;
  updatedAt: Date;
}

const TaskSettingSchema = new Schema<ITaskSetting>(
  {
    key:          { type: String, enum: ["team-login"], required: true, unique: true },
    username:     { type: String, required: true, trim: true, lowercase: true, maxlength: 64 },
    passwordHash: { type: String, required: true },
    version:      { type: String, required: true },
  },
  { timestamps: true, collection: "task_settings" },
);

export const TaskSetting = model<ITaskSetting>("TaskSetting", TaskSettingSchema);
