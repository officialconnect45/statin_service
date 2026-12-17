import { Schema, model, Document } from "mongoose";

// ── Team members who can sign in to the Task Manager (/tasks) ─────────────
// Added by the admin on /tasks/team. Everyone signs in with the shared team
// login (task_settings) and then picks their own name.
export interface ITeamMember extends Document {
  name: string;
  /** Generated from the name (unique); a stable seed for avatars. */
  username: string;
  /** Job title shown next to the name. */
  title: string;
  /** Inactive members cannot sign in or be assigned new tasks. */
  active: boolean;
  /** "admin" is the built-in account the superadmin signs in as; it cannot be assigned tasks. */
  role: "member" | "admin";
  createdAt: Date;
  updatedAt: Date;
}

const TeamMemberSchema = new Schema<ITeamMember>(
  {
    name:         { type: String, required: true, trim: true, maxlength: 80 },
    username:     { type: String, required: true, trim: true, lowercase: true, maxlength: 64, unique: true },
    title:        { type: String, default: "", trim: true, maxlength: 80 },
    active:       { type: Boolean, default: true },
    role:         { type: String, enum: ["member", "admin"], default: "member" },
  },
  { timestamps: true, collection: "team_members" },
);

export const TeamMember = model<ITeamMember>("TeamMember", TeamMemberSchema);
