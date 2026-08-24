import { ApiConsumerAdapter } from "~/adapters/consumer/api-consumer-adapter";
import { ApiConsumerAccountAdapter } from "~/adapters/consumer/api-account-adapter";
import { mockConsumerAdapter } from "~/adapters/consumer/mock-consumer-adapter";
import { mockConsumerAccountAdapter } from "~/adapters/consumer/mock-account-adapter";
import { ApiListingAdapter } from "~/adapters/operator/api-listing-adapter";
import {
  ApiOperatorAdapter,
  type AuthTokenProvider,
} from "~/adapters/operator/api-operator-adapter";
import { ApiDashboardAdapter } from "~/adapters/operator/api-dashboard-adapter";
import { ApiExceptionAdapter } from "~/adapters/operator/api-exception-adapter";
import { ApiRateInventoryAdapter } from "~/adapters/operator/api-rate-inventory-adapter";
import { ApiRoomOperationsAdapter } from "~/adapters/operator/api-room-operations-adapter";
import { ApiWorkspaceAdapter } from "~/adapters/operator/api-workspace-adapter";
import { mockDashboardAdapter } from "~/adapters/operator/mock-dashboard-adapter";
import { mockExceptionAdapter } from "~/adapters/operator/mock-exception-adapter";
import { mockListingAdapter } from "~/adapters/operator/mock-listing-adapter";
import { mockOperatorAdapter } from "~/adapters/operator/mock-operator-adapter";
import { mockRateInventoryAdapter } from "~/adapters/operator/mock-rate-inventory-adapter";
import { mockRoomOperationsAdapter } from "~/adapters/operator/mock-room-operations-adapter";
import { mockWorkspaceAdapter } from "~/adapters/operator/mock-workspace-adapter";
import { ApiOpsAdapter } from "~/adapters/ops/api-ops-adapter";
import { mockOpsAdapter } from "~/adapters/ops/mock-ops-adapter";
import type { IdentityAdapter, IdentityViewState } from "~/types/identity";

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig();
  const dataMode = String(config.public.dataMode);
  const apiBaseUrl = String(config.public.apiBaseUrl).replace(/\/$/, "");
  const organizationId = String(config.public.organizationId || "");
  const identityState = useState<IdentityViewState>("identity", () => ({
    status: "idle",
    session: null,
    error: null,
  }));
  const identityAdapter: IdentityAdapter =
    nuxtApp.$identityAdapter ?? nuxtApp.$authAdapter;
  const authTokenProvider: AuthTokenProvider = {
    getAccessToken: (): string | null => identityAdapter.getAccessToken(),
    refresh: async () => {
      try {
        const session = await identityAdapter.refresh();
        identityState.value.session = session;
        identityState.value.status = session ? "authenticated" : "anonymous";
        identityState.value.error = null;
        return session;
      } catch (error) {
        identityState.value.session = null;
        identityState.value.status = "error";
        identityState.value.error =
          error instanceof Error
            ? error.message
            : "로그인 세션을 갱신하지 못했습니다.";
        throw error;
      }
    },
  };
  const resolveOrganizationId = (workspaceSlug: string) => {
    const memberships = identityState.value?.session?.workspaceMemberships ?? [];
    const membership = memberships.find(
      (candidate) => candidate.workspace.slug === workspaceSlug,
    );
    if (membership) return membership.workspace.id;

    // 로컬 초기 설정처럼 아직 멤버십이 없는 경우에만 명시적 설정값을 사용합니다.
    return memberships.length === 0 && organizationId ? organizationId : null;
  };

  return {
    provide: {
      consumerAdapter:
        dataMode === "api"
          ? new ApiConsumerAdapter(apiBaseUrl, organizationId, authTokenProvider)
          : mockConsumerAdapter,
      consumerAccountAdapter:
        dataMode === "api"
          ? new ApiConsumerAccountAdapter(apiBaseUrl, authTokenProvider)
          : mockConsumerAccountAdapter,
      operatorAdapter:
        dataMode === "api"
          ? new ApiOperatorAdapter(
              apiBaseUrl,
              organizationId,
              authTokenProvider,
              resolveOrganizationId,
            )
          : mockOperatorAdapter,
      dashboardAdapter:
        dataMode === "api"
          ? new ApiDashboardAdapter(
              apiBaseUrl,
              organizationId,
              authTokenProvider,
              resolveOrganizationId,
            )
          : mockDashboardAdapter,
      exceptionAdapter:
        dataMode === "api"
          ? new ApiExceptionAdapter(
              apiBaseUrl,
              organizationId,
              authTokenProvider,
              resolveOrganizationId,
            )
          : mockExceptionAdapter,
      rateInventoryAdapter:
        dataMode === "api"
          ? new ApiRateInventoryAdapter(
              apiBaseUrl,
              organizationId,
              authTokenProvider,
              resolveOrganizationId,
            )
          : mockRateInventoryAdapter,
      roomOperationsAdapter:
        dataMode === "api"
          ? new ApiRoomOperationsAdapter(
              apiBaseUrl,
              organizationId,
              authTokenProvider,
              resolveOrganizationId,
            )
          : mockRoomOperationsAdapter,
      listingAdapter:
        dataMode === "api"
          ? new ApiListingAdapter(
              apiBaseUrl,
              organizationId,
              authTokenProvider,
              resolveOrganizationId,
            )
          : mockListingAdapter,
      workspaceAdapter:
        dataMode === "api"
          ? new ApiWorkspaceAdapter(
              apiBaseUrl,
              organizationId,
              authTokenProvider,
              resolveOrganizationId,
            )
          : mockWorkspaceAdapter,
      opsAdapter:
        dataMode === "api"
          ? new ApiOpsAdapter(apiBaseUrl, authTokenProvider)
          : mockOpsAdapter,
    },
  };
});
