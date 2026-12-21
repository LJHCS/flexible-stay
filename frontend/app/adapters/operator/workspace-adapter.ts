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
  OperatingPolicy,
  WorkspaceNotificationPreference,
} from "../../features/operator/workspace/types";

export type UpdateWorkspaceProfileInput = {
  workspaceSlug: string;
  patch: Partial<Omit<OperatorWorkspaceProfile, "slug">>;
};

export type WorkspaceBillingSnapshot = {
  subscription: WorkspaceSubscription;
  invoices: WorkspaceInvoice[];
};

export interface OperatorWorkspaceAdapter {
  createFirstWorkspace?(input: Pick<OperatorWorkspaceProfile, "name" | "kind"> & {
    buildingName: string; address: string;
  }): Promise<{ slug: string; buildingId: string }>;
  getPolicy?(slug: string): Promise<OperatingPolicy>;
  savePolicy?(slug: string, policy: OperatingPolicy): Promise<OperatingPolicy>;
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
