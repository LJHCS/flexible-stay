import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (path) => readFileSync(join(root, path), "utf8");

function walk(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

test("Nuxt is the only frontend application boundary", () => {
  const packageJson = JSON.parse(source("package.json"));
  const nuxtConfig = source("nuxt.config.ts");

  assert.equal(packageJson.dependencies.next, undefined);
  assert.match(packageJson.dependencies.nuxt, /^\^4\./);
  assert.equal(existsSync(join(root, "server")), false);
  assert.match(nuxtConfig, /pages:\s*\{\s*pattern:\s*["']\*\*\/\*\.vue["']/);
});

test("consumer, operator, ops, and compatibility routes all exist", () => {
  const required = [
    "app/pages/index.vue",
    "app/pages/login.vue",
    "app/pages/signup.vue",
    "app/pages/account/index.vue",
    "app/pages/account/bookings/index.vue",
    "app/pages/account/bookings/[bookingId].vue",
    "app/pages/account/profile.vue",
    "app/pages/host/index.vue",
    "app/pages/app/index.vue",
    "app/pages/app/login.vue",
    "app/pages/app/signup.vue",
    "app/pages/app/onboarding.vue",
    "app/pages/app/workspaces.vue",
    "app/pages/app/w/[workspaceSlug]/dashboard/index.vue",
    "app/pages/app/w/[workspaceSlug]/reservations/index.vue",
    "app/pages/app/w/[workspaceSlug]/reservations/new.vue",
    "app/pages/app/w/[workspaceSlug]/reservations/[reservationId].vue",
    "app/pages/app/w/[workspaceSlug]/buildings/index.vue",
    "app/pages/app/w/[workspaceSlug]/buildings/new.vue",
    "app/pages/app/w/[workspaceSlug]/buildings/[buildingId].vue",
    "app/pages/app/w/[workspaceSlug]/room-types/index.vue",
    "app/pages/app/w/[workspaceSlug]/room-types/new.vue",
    "app/pages/app/w/[workspaceSlug]/room-types/[roomTypeId].vue",
    "app/pages/app/w/[workspaceSlug]/rooms/index.vue",
    "app/pages/app/w/[workspaceSlug]/rooms/[roomId].vue",
    "app/pages/app/w/[workspaceSlug]/listings/index.vue",
    "app/pages/app/w/[workspaceSlug]/listings/submit.vue",
    "app/pages/app/w/[workspaceSlug]/members/index.vue",
    "app/pages/app/w/[workspaceSlug]/settings/index.vue",
    "app/pages/app/w/[workspaceSlug]/settings/notifications.vue",
    "app/pages/app/w/[workspaceSlug]/billing.vue",
    "app/pages/ops/login.vue",
    "app/pages/ops/dashboard.vue",
    "app/pages/ops/workspaces/index.vue",
    "app/pages/ops/workspaces/[workspaceId].vue",
    "app/pages/ops/users/index.vue",
    "app/pages/ops/users/[userId].vue",
    "app/pages/ops/listing-reviews/index.vue",
    "app/pages/ops/listing-reviews/[requestId].vue",
    "app/pages/admin/index.vue",
    "app/pages/admin/[...path].vue",
  ];

  for (const path of required) {
    assert.equal(existsSync(join(root, path)), true, `${path} is missing`);
  }
});

test("page wrappers delegate operating logic to feature components", () => {
  const dashboard = source(
    "app/pages/app/w/[workspaceSlug]/dashboard/index.vue",
  );
  const reservations = source(
    "app/pages/app/w/[workspaceSlug]/reservations/index.vue",
  );
  const rooms = source("app/pages/app/w/[workspaceSlug]/rooms/index.vue");

  for (const page of [dashboard, reservations, rooms]) {
    assert.match(page, /layout:\s*["']operator["']/);
    assert.match(page, /operator-auth/);
    assert.match(page, /workspace-context/);
    assert.match(page, /~\/features\/operator\//);
  }
  assert.match(dashboard, /<DashboardView/);
  assert.match(reservations, /<ReservationsView/);
  assert.match(rooms, /<RoomsView/);
});

test("operator inventory chart exposes the agreed flow and composition views", () => {
  const chart = source(
    "app/features/operator/dashboard/components/ConfirmedInventoryChart.vue",
  );

  assert.match(chart, /30일 흐름/);
  assert.match(chart, /선택일 구성/);
  assert.match(chart, /role="tablist"/);
  assert.match(chart, /role="tabpanel"/);
  assert.match(chart, /viewMode\.value = "composition"/);
  assert.match(chart, /sellable:\s*"true"/);
  assert.match(chart, /선택 날짜 예약 달력 보기/);
  assert.match(chart, /class="inventory-view-stage"/);
  assert.match(chart, /class="flow-panel inventory-view-panel"/);
  assert.match(chart, /class="composition-panel inventory-view-panel"/);
  assert.match(chart, /:inert="viewMode !== 'flow'"/);
  assert.match(chart, /:inert="viewMode !== 'composition'"/);
  assert.match(chart, /focus\(\{ preventScroll: true \}\)/);
  assert.match(chart, /overflow-anchor:\s*none/);
  assert.match(chart, /<details class="data-details">/);
  assert.doesNotMatch(chart, /v-show="viewMode ===/);
  assert.doesNotMatch(chart, /<details v-if="viewMode === 'flow'"/);
});

test("legacy admin implementation is removed and only redirects remain", () => {
  const removed = [
    "app/components/AdminSidebar.vue",
    "app/layouts/admin.vue",
    "app/middleware/admin.ts",
    "app/types/auth.ts",
    "app/data/mock-data.ts",
  ];

  for (const path of removed) {
    assert.equal(existsSync(join(root, path)), false, `${path} must be removed`);
  }

  assert.match(source("app/pages/admin/index.vue"), /operatorRoutes\.base/);
  assert.match(source("app/pages/admin/[...path].vue"), /workspaceRoot/);
});

test("the mock frontend never creates or persists a JWT", () => {
  const appSources = walk(join(root, "app"))
    .filter((path) => /\.(?:ts|vue)$/.test(path))
    .map((path) => readFileSync(path, "utf8"))
    .join("\n");

  assert.doesNotMatch(appSources, /\bjwt\.sign\s*\(/i);
  assert.doesNotMatch(appSources, /from\s+["'](?:jsonwebtoken|jose)["']/i);
  assert.doesNotMatch(appSources, /localStorage\.setItem\([^)]*(?:token|jwt)/i);
});
