export const DEFAULT_OPERATOR_WORKSPACE_SLUG = "jinsung-stay" as const;

export type WorkspaceKind = "PERSONAL" | "BUSINESS";
export type WorkspaceStatus = "ACTIVE" | "PAUSED" | "ONBOARDING";
export type WorkspaceRole = "OWNER" | "ADMIN" | "MANAGER" | "STAFF" | "VIEWER";

export type Workspace = {
  id: string;
  slug: string;
  name: string;
  kind: WorkspaceKind;
  status: WorkspaceStatus;
};

export type WorkspaceMembership = {
  workspace: Workspace;
  role: WorkspaceRole;
  joinedAt: string;
};

export type CreateWorkspaceInput = {
  name: string;
  kind: WorkspaceKind;
};

export const canManageWorkspace = (role: WorkspaceRole) =>
  role === "OWNER" || role === "ADMIN" || role === "MANAGER";
