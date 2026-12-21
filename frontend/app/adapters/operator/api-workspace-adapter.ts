import type {
  WorkspaceInvoice,
  WorkspaceSubscription,
} from "../../features/operator/billing/types";
import type { WorkspaceMember } from "../../features/operator/members/types";
import type {
  OperatorWorkspaceProfile,
  OperatingPolicy,
  WorkspaceNotificationPreference,
} from "../../features/operator/workspace/types";
import type {
  OperatorWorkspaceAdapter,
  UpdateWorkspaceProfileInput,
  WorkspaceBillingSnapshot,
} from "./workspace-adapter";
import type {
  AuthTokenProvider,
  OrganizationIdProvider,
} from "./api-operator-adapter";

type WorkspaceRequestOptions = {
  method?: "GET" | "POST" | "PATCH";
  body?: Record<string, unknown>;
};

type WorkspaceProfileApiResponse = {
  name: string;
  slug: string;
  kind: OperatorWorkspaceProfile["kind"];
  status: OperatorWorkspaceProfile["status"];
  business_number: string;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
};

type WorkspaceMemberApiResponse = {
  id: string;
  name: string;
  email: string;
  role: WorkspaceMember["role"];
  status: WorkspaceMember["status"];
  last_active_at: string | null;
};

type WorkspaceNotificationApiResponse = {
  id: WorkspaceNotificationPreference["id"];
  label: string;
  description: string;
  email: boolean;
  sms: boolean;
};

type WorkspaceBillingApiResponse = {
  subscription: {
    plan_name: string;
    status: WorkspaceSubscription["status"];
    monthly_price: number;
    included_rooms: number;
    active_rooms: number;
    renews_at: string;
  };
  invoices: Array<{
    id: string;
    issued_at: string;
    amount: number;
    status: WorkspaceInvoice["status"];
  }>;
};

function getResponseStatus(error: unknown) {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
  };
  return candidate.response?.status ?? candidate.statusCode ?? candidate.status;
}

function toProfile(response: WorkspaceProfileApiResponse): OperatorWorkspaceProfile {
  return {
    name: response.name,
    slug: response.slug,
    kind: response.kind,
    status: response.status,
    businessNumber: response.business_number,
    contactName: response.contact_name,
    contactPhone: response.contact_phone,
    contactEmail: response.contact_email,
  };
}

function toMember(response: WorkspaceMemberApiResponse): WorkspaceMember {
  return {
    id: response.id,
    name: response.name,
    email: response.email,
    role: response.role,
    status: response.status,
    lastActiveAt: response.last_active_at,
  };
}

function toPreference(
  response: WorkspaceNotificationApiResponse,
): WorkspaceNotificationPreference {
  return {
    id: response.id,
    label: response.label,
    description: response.description,
    email: response.email,
    sms: response.sms,
  };
}

function toBilling(response: WorkspaceBillingApiResponse): WorkspaceBillingSnapshot {
  return {
    subscription: {
      planName: response.subscription.plan_name,
      status: response.subscription.status,
      monthlyPrice: response.subscription.monthly_price,
      includedRooms: response.subscription.included_rooms,
      activeRooms: response.subscription.active_rooms,
      renewsAt: response.subscription.renews_at,
    },
    invoices: response.invoices.map((invoice) => ({
      id: invoice.id,
      issuedAt: invoice.issued_at,
      amount: invoice.amount,
      status: invoice.status,
    })),
  };
}

export class ApiWorkspaceAdapter implements OperatorWorkspaceAdapter {
  constructor(
    private readonly apiBaseUrl: string,
    private readonly organizationId: string,
    private readonly authTokenProvider?: AuthTokenProvider,
    private readonly organizationIdProvider?: OrganizationIdProvider,
  ) {}

  private resolveOrganizationId(workspaceSlug: string) {
    const organizationId = this.organizationIdProvider
      ? this.organizationIdProvider(workspaceSlug)
      : this.organizationId || null;
    if (!organizationId) {
      throw new Error("현재 워크스페이스에 접근할 권한이 없습니다.");
    }
    return encodeURIComponent(organizationId);
  }

  private async request<T>(
    path: string,
    options: WorkspaceRequestOptions = {},
  ): Promise<T> {
    const fetchOnce = () => {
      const accessToken = this.authTokenProvider?.getAccessToken();
      return $fetch<T>(`${this.apiBaseUrl}${path}`, {
        ...options,
        credentials: "include",
        headers: accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : undefined,
      });
    };

    try {
      return await fetchOnce();
    } catch (error) {
      if (getResponseStatus(error) !== 401 || !this.authTokenProvider) {
        throw error;
      }
      const session = await this.authTokenProvider.refresh();
      if (!session || !this.authTokenProvider.getAccessToken()) throw error;
      return fetchOnce();
    }
  }

  createFirstWorkspace(input: Pick<OperatorWorkspaceProfile, "name" | "kind"> & {
    buildingName: string; address: string;
  }) {
    return this.request<{slug: string; buildingId: string}>("/admin/workspaces/first", {
      method: "POST", body: { ...input },
    });
  }

  getPolicy(slug: string) {
    return this.request<OperatingPolicy>(
      `/admin/organizations/${this.resolveOrganizationId(slug)}/workspace/policy`,
    );
  }

  savePolicy(slug: string, policy: OperatingPolicy) {
    return this.request<OperatingPolicy>(
      `/admin/organizations/${this.resolveOrganizationId(slug)}/workspace/policy`,
      { method: "PATCH", body: { ...policy } },
    );
  }

  async getProfile(workspaceSlug: string) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<WorkspaceProfileApiResponse>(
      `/admin/organizations/${organizationId}/workspace/profile`,
    );
    return toProfile(response);
  }

  async updateProfile(input: UpdateWorkspaceProfileInput) {
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);
    const response = await this.request<WorkspaceProfileApiResponse>(
      `/admin/organizations/${organizationId}/workspace/profile`,
      {
        method: "PATCH",
        body: {
          name: input.patch.name,
          kind: input.patch.kind,
          status: input.patch.status,
          business_number: input.patch.businessNumber,
          contact_name: input.patch.contactName,
          contact_phone: input.patch.contactPhone,
          contact_email: input.patch.contactEmail,
        },
      },
    );
    return toProfile(response);
  }

  async listMembers(workspaceSlug: string) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<WorkspaceMemberApiResponse[]>(
      `/admin/organizations/${organizationId}/workspace/members`,
    );
    return response.map(toMember);
  }

  async inviteMember(
    workspaceSlug: string,
    input: { email: string; role: Exclude<WorkspaceMember["role"], "OWNER"> },
  ) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<WorkspaceMemberApiResponse>(
      `/admin/organizations/${organizationId}/workspace/members/invitations`,
      {
        method: "POST",
        body: {
          email: input.email,
          role: input.role,
        },
      },
    );
    return toMember(response);
  }

  async getNotificationPreferences(workspaceSlug: string) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<WorkspaceNotificationApiResponse[]>(
      `/admin/organizations/${organizationId}/workspace/notifications`,
    );
    return response.map(toPreference);
  }

  async updateNotificationPreferences(
    workspaceSlug: string,
    preferences: readonly WorkspaceNotificationPreference[],
  ) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<WorkspaceNotificationApiResponse[]>(
      `/admin/organizations/${organizationId}/workspace/notifications`,
      {
        method: "PATCH",
        body: {
          preferences: preferences.map((preference) => ({
            id: preference.id,
            label: preference.label,
            description: preference.description,
            email: preference.email,
            sms: preference.sms,
          })),
        },
      },
    );
    return response.map(toPreference);
  }

  async getBilling(workspaceSlug: string) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<WorkspaceBillingApiResponse>(
      `/admin/organizations/${organizationId}/workspace/billing`,
    );
    return toBilling(response);
  }
}
