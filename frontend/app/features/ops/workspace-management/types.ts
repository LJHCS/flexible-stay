import type { WorkspaceKind } from "~/types/workspace";

export type ManagedWorkspaceStatus =
  | "ACTIVE"
  | "ONBOARDING"
  | "PAUSED"
  | "REVIEW_REQUIRED";

export type ManagedWorkspace = {
  id: string;
  slug: string;
  name: string;
  kind: WorkspaceKind;
  status: ManagedWorkspaceStatus;
  ownerName: string;
  ownerEmail: string;
  listingCount: number;
  memberCount: number;
  createdAt: string;
  lastActivityAt: string;
};
