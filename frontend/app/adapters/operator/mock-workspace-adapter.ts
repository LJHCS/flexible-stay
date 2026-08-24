import {
  mockWorkspaceInvoices,
  mockWorkspaceSubscription,
} from "../../features/operator/billing/mocks/billing.mock";
import type { WorkspaceMember } from "../../features/operator/members/types";
import { mockWorkspaceMembers } from "../../features/operator/members/mocks/members.mock";
import {
  mockNotificationPreferences,
  mockWorkspaceProfile,
} from "../../features/operator/workspace/mocks/workspace.mock";
import type {
  OperatorWorkspaceProfile,
  WorkspaceNotificationPreference,
} from "../../features/operator/workspace/types";
import type {
  OperatorWorkspaceAdapter,
  UpdateWorkspaceProfileInput,
} from "./workspace-adapter";

const profileState: OperatorWorkspaceProfile = { ...mockWorkspaceProfile };
const memberState: WorkspaceMember[] = mockWorkspaceMembers.map((member) => ({
  ...member,
}));
let notificationState: WorkspaceNotificationPreference[] =
  mockNotificationPreferences.map((preference) => ({ ...preference }));

export class MockWorkspaceAdapter implements OperatorWorkspaceAdapter {
  async getProfile(workspaceSlug: string) {
    return { ...profileState, slug: workspaceSlug || profileState.slug };
  }

  async updateProfile(input: UpdateWorkspaceProfileInput) {
    Object.assign(profileState, input.patch, { slug: input.workspaceSlug });
    return { ...profileState };
  }

  async listMembers(_workspaceSlug: string) {
    return memberState.map((member) => ({ ...member }));
  }

  async inviteMember(
    _workspaceSlug: string,
    input: { email: string; role: Exclude<WorkspaceMember["role"], "OWNER"> },
  ) {
    const email = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("올바른 이메일 주소를 입력해 주세요.");
    }
    if (memberState.some((member) => member.email.toLowerCase() === email)) {
      throw new Error("이미 멤버이거나 초대된 이메일입니다.");
    }
    const member: WorkspaceMember = {
      id: `member-${Date.now()}`,
      name: "초대 대기",
      email,
      role: input.role,
      status: "INVITED",
      lastActiveAt: null,
    };
    memberState.push(member);
    return { ...member };
  }

  async getNotificationPreferences(_workspaceSlug: string) {
    return notificationState.map((preference) => ({ ...preference }));
  }

  async updateNotificationPreferences(
    _workspaceSlug: string,
    preferences: readonly WorkspaceNotificationPreference[],
  ) {
    notificationState = preferences.map((preference) => ({ ...preference }));
    return notificationState.map((preference) => ({ ...preference }));
  }

  async getBilling(_workspaceSlug: string) {
    return {
      subscription: { ...mockWorkspaceSubscription },
      invoices: mockWorkspaceInvoices.map((invoice) => ({ ...invoice })),
    };
  }
}

export const mockWorkspaceAdapter = new MockWorkspaceAdapter();
