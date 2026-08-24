import type {
  AuthTokenProvider,
  OrganizationIdProvider,
} from "./api-operator-adapter";
import type {
  OperatorListingAdapter,
  SubmitListingReviewInput,
} from "./listing-adapter";
import type {
  ListingReviewStatus,
  OperatorListing,
} from "~/features/operator/listings/types";

type ListingCheckApiResponse = {
  id: string;
  label: string;
  passed: boolean;
};

type OperatorListingApiResponse = {
  id: string;
  review_id: string | null;
  organization_id: string;
  building_id: string;
  building_name: string;
  room_type_id: string;
  room_type_name: string;
  completeness: number;
  status: ListingReviewStatus;
  updated_at: string;
  review_note: string | null;
  checks: ListingCheckApiResponse[];
};

type ListingRequestOptions = {
  method?: "GET" | "POST";
  body?: Record<string, unknown>;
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

function normalizeListing(response: OperatorListingApiResponse): OperatorListing {
  return {
    id: response.room_type_id,
    reviewId: response.review_id ?? undefined,
    organizationId: response.organization_id,
    buildingId: response.building_id,
    roomTypeId: response.room_type_id,
    buildingName: response.building_name,
    roomTypeName: response.room_type_name,
    completeness: response.completeness,
    status: response.status,
    updatedAt: response.updated_at.slice(0, 10),
    reviewNote: response.review_note ?? undefined,
    checks: response.checks.map((check) => ({
      id: check.id,
      label: check.label,
      description: check.label,
      completed: check.passed,
    })),
  };
}

export class ApiListingAdapter implements OperatorListingAdapter {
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
    return organizationId;
  }

  private async request<T>(
    path: string,
    options: ListingRequestOptions = {},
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

  async listListings(workspaceSlug: string): Promise<readonly OperatorListing[]> {
    const organizationId = encodeURIComponent(this.resolveOrganizationId(workspaceSlug));
    const response = await this.request<OperatorListingApiResponse[]>(
      `/admin/organizations/${organizationId}/listing-reviews`,
    );
    return response.map(normalizeListing);
  }

  async submitReview(
    workspaceSlug: string,
    input: SubmitListingReviewInput,
  ): Promise<OperatorListing> {
    const organizationId = encodeURIComponent(this.resolveOrganizationId(workspaceSlug));
    const response = await this.request<OperatorListingApiResponse>(
      `/admin/organizations/${organizationId}/listing-reviews`,
      {
        method: "POST",
        body: { room_type_id: input.roomTypeId },
      },
    );
    return normalizeListing(response);
  }
}
