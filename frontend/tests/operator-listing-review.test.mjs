import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (path) => readFileSync(join(root, path), "utf8");

test("operator listing review screens use the API-backed listing adapter", () => {
  const plugin = source("app/plugins/02.data-adapters.client.ts");
  const api = source("app/adapters/operator/api-listing-adapter.ts");
  const management = source(
    "app/features/operator/listings/components/ListingManagementView.vue",
  );
  const submit = source(
    "app/features/operator/listings/components/ListingSubmitView.vue",
  );

  assert.match(plugin, /listingAdapter:/);
  assert.match(plugin, /new ApiListingAdapter/);
  assert.match(api, /\/admin\/organizations\/\$\{organizationId\}\/listing-reviews/);
  assert.match(api, /body:\s*\{\s*room_type_id:\s*input\.roomTypeId\s*\}/);
  assert.match(management, /\$listingAdapter\.listListings\(workspaceSlug\.value\)/);
  assert.match(submit, /\$listingAdapter\.submitReview\(workspaceSlug\.value/);
  assert.doesNotMatch(management, /mockOperatorListings/);
  assert.doesNotMatch(submit, /mockOperatorListings|mockListingChecklist/);
});

test("ops listing review pages go through the ops adapter in API mode", () => {
  const plugin = source("app/plugins/02.data-adapters.client.ts");
  const api = source("app/adapters/ops/api-ops-adapter.ts");
  const index = source("app/pages/ops/listing-reviews/index.vue");
  const detail = source("app/pages/ops/listing-reviews/[requestId].vue");

  assert.match(plugin, /new ApiOpsAdapter\(apiBaseUrl, authTokenProvider\)/);
  assert.match(api, /\/ops\/listing-reviews/);
  assert.match(api, /\/ops\/listing-reviews\/\$\{encodeURIComponent\(requestId\)\}\/decision/);
  assert.match(index, /\$opsAdapter\.listListingReviews\(\)/);
  assert.match(detail, /\$opsAdapter\.getListingReview\(requestId\)/);
  assert.match(detail, /\$opsAdapter\.decideListingReview\(requestId/);
  assert.doesNotMatch(index, /mockOpsAdapter/);
  assert.doesNotMatch(detail, /mockOpsAdapter/);
});
