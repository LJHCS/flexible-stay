import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (path) => readFileSync(join(root, path), "utf8");

test("data access is isolated behind portal adapter contracts", () => {
  const required = [
    "app/adapters/consumer/stay-adapter.ts",
    "app/adapters/consumer/booking-adapter.ts",
    "app/adapters/consumer/api-consumer-adapter.ts",
    "app/adapters/consumer/mock-consumer-adapter.ts",
    "app/adapters/operator/reservation-adapter.ts",
    "app/adapters/operator/property-adapter.ts",
    "app/adapters/operator/api-operator-adapter.ts",
    "app/adapters/operator/mock-operator-adapter.ts",
    "app/adapters/ops/review-adapter.ts",
    "app/adapters/ops/mock-ops-adapter.ts",
    "app/plugins/02.data-adapters.client.ts",
  ];

  for (const path of required) {
    assert.equal(existsSync(join(root, path)), true, `${path} is missing`);
  }
});

test("mock adapters satisfy the operations required by their contracts", () => {
  const consumer = source("app/adapters/consumer/mock-consumer-adapter.ts");
  const operator = source("app/adapters/operator/mock-operator-adapter.ts");
  const ops = source("app/adapters/ops/mock-ops-adapter.ts");

  for (const method of ["listStays", "getBuilding", "getStay", "createBooking"]) {
    assert.match(consumer, new RegExp(`async ${method}\\(`));
  }
  for (const method of [
    "listProperties",
    "getProperty",
    "createInitialInventory",
    "listReservations",
    "getReservation",
    "createReservation",
    "approveReservation",
  ]) {
    assert.match(operator, new RegExp(`async ${method}\\(`));
  }
  assert.match(ops, /listListingReviews/);
});

test("operator API requests use bearer auth, refresh once, and resolve workspace ids", () => {
  const operator = source("app/adapters/operator/api-operator-adapter.ts");
  const plugin = source("app/plugins/02.data-adapters.client.ts");

  assert.match(operator, /Authorization:\s*`Bearer \$\{accessToken\}`/);
  assert.match(operator, /getResponseStatus\(error\)\s*!==\s*401/);
  assert.match(operator, /authTokenProvider\.refresh\(\)/);
  assert.match(operator, /organizationIdProvider\(workspaceSlug\)/);
  assert.match(plugin, /candidate\.workspace\.slug\s*===\s*workspaceSlug/);
  assert.match(plugin, /membership\.workspace\.id/);
  assert.match(plugin, /memberships\.length\s*===\s*0\s*&&\s*organizationId/);
});
