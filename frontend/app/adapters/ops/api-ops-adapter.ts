import type { ManagedWorkspace } from "~/features/ops/workspace-management/types";
import type { SupportUser } from "~/features/ops/user-support/types";
import type { AuthTokenProvider } from "~/adapters/operator/api-operator-adapter";
import {
  type OpsAdapter,
} from "~/adapters/ops/mock-ops-adapter";
import type {
  ListingReviewDecision,
  ListingReviewRequest,
} from "~/features/ops/listing-review/types";

type OpsRequestOptions = {
  method?: "GET" | "POST";
  body?: Record<string, unknown>;
};

type ListingReviewApiResponse = {
  id: string;
  organization_id: string;
  workspace_id: string;
  workspace_name: string;
  building_id: string;
  room_type_id: string;
  listing_name: string;
  address: string;
  submitted_by: string;
  submitted_at: string;
  updated_at: string;
  status: ListingReviewRequest["status"];
  risk_level: ListingReviewRequest["riskLevel"];
  reviewer_note: string | null;
  checks: Array<{ id: string; label: string; passed: boolean }>;
};

const responseStatus = (error: unknown) => {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
  };
  return candidate.response?.status ?? candidate.statusCode ?? candidate.status;
};

function normalizeReview(response: ListingReviewApiResponse): ListingReviewRequest {
  return {
    id: response.id,
    workspaceId: response.workspace_id,
    workspaceName: response.workspace_name,
    listingName: response.listing_name,
    address: response.address,
    submittedBy: response.submitted_by,
    submittedAt: response.submitted_at,
    updatedAt: response.updated_at,
    status: response.status,
    riskLevel: response.risk_level,
    reviewerNote: response.reviewer_note ?? undefined,
    checks: response.checks.map((check) => ({
      id: check.id,
      label: check.label,
      passed: check.passed,
    })),
  };
}

export class ApiOpsAdapter implements OpsAdapter {
  constructor(
    private readonly apiBaseUrl: string,
    private readonly authTokenProvider?: AuthTokenProvider,
  ) {}

  summary() {
    return this.request<Awaited<ReturnType<OpsAdapter["summary"]>>>("/ops/summary");
  }

  listWorkspaces() {
    return this.request<ManagedWorkspace[]>("/ops/workspaces");
  }

  async getWorkspace(id: string) {
    const result = await this.request<ManagedWorkspace[]>("/ops/workspaces?workspace_id=" + encodeURIComponent(id));
    return result[0] ?? null;
  }

  listUsers() {
    return this.request<SupportUser[]>("/ops/users");
  }

  async getUser(id: string) {
    const result = await this.request<SupportUser[]>("/ops/users?user_id=" + encodeURIComponent(id));
    return result[0] ?? null;
  }

  private async request<T>(
    path: string,
    options: OpsRequestOptions = {},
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
      if (responseStatus(error) !== 401 || !this.authTokenProvider) throw error;
      const session = await this.authTokenProvider.refresh();
      if (!session || !this.authTokenProvider.getAccessToken()) throw error;
      return fetchOnce();
    }
  }

  async listListingReviews(): Promise<readonly ListingReviewRequest[]> {
    const response = await this.request<ListingReviewApiResponse[]>(
      "/ops/listing-reviews",
    );
    return response.map(normalizeReview);
  }

  async getListingReview(
    requestId: string,
  ): Promise<ListingReviewRequest | null> {
    try {
      const response = await this.request<ListingReviewApiResponse>(
        `/ops/listing-reviews/${encodeURIComponent(requestId)}`,
      );
      return normalizeReview(response);
    } catch (error) {
      if (responseStatus(error) === 404) return null;
      throw error;
    }
  }

  async decideListingReview(
    requestId: string,
    decision: ListingReviewDecision,
  ): Promise<ListingReviewRequest> {
    const response = await this.request<ListingReviewApiResponse>(
      `/ops/listing-reviews/${encodeURIComponent(requestId)}/decision`,
      {
        method: "POST",
        body: { status: decision.status, note: decision.note },
      },
    );
    return normalizeReview(response);
  }
}
