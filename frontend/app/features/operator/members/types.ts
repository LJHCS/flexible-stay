import type { WorkspaceRole } from "~/types/workspace";

export type WorkspaceMemberStatus = "ACTIVE" | "INVITED" | "SUSPENDED";

export interface WorkspaceMember {
  id: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  status: WorkspaceMemberStatus;
  lastActiveAt: string | null;
}

export interface InviteWorkspaceMemberInput {
  email: string;
  role: Exclude<WorkspaceRole, "OWNER">;
}

