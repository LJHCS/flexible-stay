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
    "app/adapters/consumer/account-adapter.ts",
    "app/adapters/consumer/api-consumer-adapter.ts",
    "app/adapters/consumer/api-account-adapter.ts",
    "app/adapters/consumer/mock-consumer-adapter.ts",
    "app/adapters/consumer/mock-account-adapter.ts",
    "app/adapters/operator/reservation-adapter.ts",
    "app/adapters/operator/property-adapter.ts",
    "app/adapters/operator/dashboard-adapter.ts",
    "app/adapters/operator/api-dashboard-adapter.ts",
    "app/adapters/operator/mock-dashboard-adapter.ts",
    "app/adapters/operator/room-operations-adapter.ts",
    "app/adapters/operator/api-room-operations-adapter.ts",
    "app/adapters/operator/mock-room-operations-adapter.ts",
    "app/adapters/operator/api-operator-adapter.ts",
    "app/adapters/operator/mock-operator-adapter.ts",
    "app/adapters/operator/listing-adapter.ts",
    "app/adapters/operator/api-listing-adapter.ts",
    "app/adapters/operator/mock-listing-adapter.ts",
    "app/adapters/operator/workspace-adapter.ts",
    "app/adapters/operator/api-workspace-adapter.ts",
    "app/adapters/operator/mock-workspace-adapter.ts",
    "app/adapters/ops/review-adapter.ts",
    "app/adapters/ops/api-ops-adapter.ts",
    "app/adapters/ops/mock-ops-adapter.ts",
    "app/plugins/02.data-adapters.client.ts",
  ];

  for (const path of required) {
    assert.equal(existsSync(join(root, path)), true, `${path} is missing`);
  }
});

test("mock adapters satisfy the operations required by their contracts", () => {
  const consumer = source("app/adapters/consumer/mock-consumer-adapter.ts");
  const consumerAccount = source("app/adapters/consumer/mock-account-adapter.ts");
  const operator = source("app/adapters/operator/mock-operator-adapter.ts");
  const rateInventory = source("app/adapters/operator/mock-rate-inventory-adapter.ts");
  const roomOperations = source("app/adapters/operator/mock-room-operations-adapter.ts");
  const workspace = source("app/adapters/operator/mock-workspace-adapter.ts");
  const dashboard = source("app/adapters/operator/mock-dashboard-adapter.ts");
  const ops = source("app/adapters/ops/mock-ops-adapter.ts");

  for (const method of ["listStays", "getBuilding", "getStay", "createBooking"]) {
    assert.match(consumer, new RegExp(`async ${method}\\(`));
  }
  for (const method of ["listBookings", "getBooking", "cancelBooking"]) {
    assert.match(consumerAccount, new RegExp(`async ${method}\\(`));
  }
  for (const method of [
    "listProperties",
    "getProperty",
    "updateProperty",
    "createInitialInventory",
    "listRoomTypes",
    "getRoomType",
    "createRoomType",
    "updateRoomType",
    "createRatePlan",
    "listRooms",
    "createRoom",
    "getRoom",
    "updateRoom",
    "listReservations",
    "getReservation",
    "createReservation",
    "approveReservation",
    "rejectReservation",
    "cancelReservation",
    "checkInReservation",
    "checkOutReservation",
  ]) {
    assert.match(operator, new RegExp(`async ${method}\\(`));
  }
  assert.match(rateInventory, /async upsertRateCalendarDay\(/);
  assert.match(roomOperations, /async createBlock\(/);
  assert.match(roomOperations, /async cancelBlock\(/);
  for (const method of [
    "getProfile",
    "updateProfile",
    "listMembers",
    "inviteMember",
    "getNotificationPreferences",
    "updateNotificationPreferences",
    "getBilling",
  ]) {
    assert.match(workspace, new RegExp(`async ${method}\\(`));
  }
  assert.match(dashboard, /async getOverview\(/);
  assert.match(ops, /listListingReviews/);
});

test("catalog screens use the real operator contract without mock fallbacks", () => {
  const adapter = source("app/adapters/operator/api-operator-adapter.ts");
  const buildings = source(
    "app/features/operator/buildings/components/BuildingsView.vue",
  );
  const buildingDetail = source(
    "app/pages/app/w/[workspaceSlug]/buildings/[buildingId].vue",
  );
  const roomTypeIndex = source(
    "app/pages/app/w/[workspaceSlug]/room-types/index.vue",
  );
  const roomTypeNew = source(
    "app/pages/app/w/[workspaceSlug]/room-types/new.vue",
  );
  const roomTypeBuilder = source(
    "app/features/operator/room-types/components/RoomTypeBuilder.vue",
  );

  assert.match(adapter, /method\?: "GET" \| "POST" \| "PATCH"/);
  assert.match(adapter, /async updateProperty\(/);
  assert.match(adapter, /async getRoomType\(/);
  assert.match(adapter, /async updateRoomType\(/);
  assert.match(adapter, /async getRoom\(/);
  assert.match(adapter, /async createRoom\(/);
  assert.match(adapter, /async updateRoom\(/);
  assert.match(adapter, /rate_plans\?: RatePlanApiResponse\[\]/);

  for (const view of [
    buildings,
    buildingDetail,
    roomTypeIndex,
    roomTypeNew,
    roomTypeBuilder,
  ]) {
    assert.doesNotMatch(view, /public-stays\.mock/);
  }
  assert.doesNotMatch(buildings, /fallbackProperties|샘플 데이터를 표시/);
  assert.match(buildingDetail, /\$operatorAdapter\.updateProperty\(/);
  assert.match(buildingDetail, /\$operatorAdapter\.createRoom\(/);
  assert.doesNotMatch(roomTypeIndex, /room-standard-seongsu|navigateTo\(/);
  assert.match(roomTypeIndex, /\$operatorAdapter\.listRoomTypes\(/);
  assert.match(roomTypeNew, /\$operatorAdapter\.createRoomType\(/);
  assert.match(roomTypeNew, /1박 기준가/);
  assert.match(roomTypeBuilder, /\$operatorAdapter\.updateRoomType\(/);
  assert.match(roomTypeBuilder, /\$operatorAdapter\.createRatePlan\(/);
  assert.match(roomTypeBuilder, /객실 override 없음/);
});

test("room operations screens use the live room ledger adapter", () => {
  const plugin = source("app/plugins/02.data-adapters.client.ts");
  const operations = source(
    "app/features/operator/rooms/components/RoomsView.vue",
  );
  const detail = source(
    "app/pages/app/w/[workspaceSlug]/rooms/[roomId].vue",
  );

  assert.match(plugin, /roomOperationsAdapter:/);
  assert.match(operations, /\$roomOperationsAdapter\.getOperations\(/);
  assert.match(detail, /\$roomOperationsAdapter\.getOperations\(/);
  assert.match(detail, /\$operatorAdapter\.updateRoom\(/);
  assert.doesNotMatch(operations, /room-operations\.mock/);
  assert.doesNotMatch(detail, /room-operations\.mock/);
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
  assert.match(plugin, /dashboardAdapter:/);
  assert.match(plugin, /workspaceAdapter:/);
});

test("dashboard API uses the organization overview endpoint and optional filters", () => {
  const dashboard = source("app/adapters/operator/api-dashboard-adapter.ts");

  assert.match(
    dashboard,
    /\/admin\/organizations\/\$\{organizationId\}\/dashboard\/overview/,
  );
  assert.match(dashboard, /building_id:\s*options\.buildingId/);
  assert.match(dashboard, /as_of:\s*options\.asOf/);
  assert.match(dashboard, /normalizeDashboardOverview\(response, workspaceSlug\)/);
});

test("operator dashboard loads through its adapter and reacts to workspace changes", () => {
  const view = source(
    "app/features/operator/dashboard/components/DashboardView.vue",
  );

  assert.doesNotMatch(view, /dashboard-home\.mock/);
  assert.match(view, /\$dashboardAdapter\.getOverview\(/);
  assert.match(view, /onMounted\(\(\)\s*=>/);
  assert.match(
    view,
    /watch\(\[workspaceSlug, selectedBuildingId, selectedAsOf\]/,
  );
  assert.match(view, /createErrorOverview\(/);
});

test("operator dashboard shows first-property onboarding only for an empty property list", () => {
  const view = source(
    "app/features/operator/dashboard/components/DashboardView.vue",
  );

  assert.match(view, /\$operatorAdapter\.listProperties\(workspaceSlug\.value\)/);
  assert.match(view, /v-else-if="!properties\.length"/);
  assert.match(view, /첫 지점을 등록하고/);
  assert.match(view, /운영 준비를 시작하세요/);
  assert.match(view, /지점 정보 입력하기/);
  assert.match(view, /operatorRoutes\.buildingNew\(workspaceSlug\)/);
  assert.match(view, /propertyLoadState === 'loading'/);
  assert.match(view, /propertyLoadState === 'error'/);
});
