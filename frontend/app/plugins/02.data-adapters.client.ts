import { mockConsumerAdapter } from "~/adapters/consumer/mock-consumer-adapter";
import { mockOperatorAdapter } from "~/adapters/operator/mock-operator-adapter";
import { mockOpsAdapter } from "~/adapters/ops/mock-ops-adapter";

export default defineNuxtPlugin(() => ({
  provide: {
    consumerAdapter: mockConsumerAdapter,
    operatorAdapter: mockOperatorAdapter,
    opsAdapter: mockOpsAdapter,
  },
}));
