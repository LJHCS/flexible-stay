import { ApiConsumerAdapter } from "~/adapters/consumer/api-consumer-adapter";
import { mockConsumerAdapter } from "~/adapters/consumer/mock-consumer-adapter";
import { ApiOperatorAdapter } from "~/adapters/operator/api-operator-adapter";
import { mockOperatorAdapter } from "~/adapters/operator/mock-operator-adapter";
import { mockOpsAdapter } from "~/adapters/ops/mock-ops-adapter";

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig();
  const dataMode = String(config.public.dataMode);
  const apiBaseUrl = String(config.public.apiBaseUrl).replace(/\/$/, "");
  const organizationId = String(config.public.organizationId || "");

  return {
    provide: {
      consumerAdapter:
        dataMode === "api"
          ? new ApiConsumerAdapter(apiBaseUrl, organizationId)
          : mockConsumerAdapter,
      operatorAdapter:
        dataMode === "api"
          ? new ApiOperatorAdapter(apiBaseUrl, organizationId)
          : mockOperatorAdapter,
      opsAdapter: mockOpsAdapter,
    },
  };
});
