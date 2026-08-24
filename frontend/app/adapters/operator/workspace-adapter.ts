import type {
  WorkspaceInvoice,
  WorkspaceSubscription,
} from "../../features/operator/billing/types";
import type {
  InviteWorkspaceMemberInput,
  WorkspaceMember,
} from "../../features/operator/members/types";
import type {
  OperatorWorkspaceProfile,
  WorkspaceNotificationPreference,
} from "../../features/operator/workspace/types";

export type UpdateWorkspaceProfileInput = {
  workspaceSlug: string;
  patch: Omit<OperatorWorkspaceProfile, "slug">;
};

export type WorkspaceBillingSnapshot = {
  subscription: WorkspaceSubscription;
  invoices: WorkspaceInvoice[];
};

export interface OperatorWorkspaceAdapter {
  getProfile(workspaceSlug: string): Promise<OperatorWorkspaceProfile>;
  updateProfile(
    input: UpdateWorkspaceProfileInput,
  ): Promise<OperatorWorkspaceProfile>;
  listMembers(workspaceSlug: string): Promise<readonly WorkspaceMember[]>;
  inviteMember(
    workspaceSlug: string,
    input: InviteWorkspaceMemberInput,
  ): Promise<WorkspaceMember>;
  getNotificationPreferences(
    workspaceSlug: string,
  ): Promise<readonly WorkspaceNotificationPreference[]>;
  updateNotificationPreferences(
    workspaceSlug: string,
    preferences: readonly WorkspaceNotificationPreference[],
  ): Promise<readonly WorkspaceNotificationPreference[]>;
  getBilling(workspaceSlug: string): Promise<WorkspaceBillingSnapshot>;
}
