import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { mockOperatorAdapter } from "../app/adapters/operator/mock-operator-adapter.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (path) => readFileSync(join(root, path), "utf8");

test("mock operator starts without properties for first-user onboarding", async () => {
  assert.deepEqual(await mockOperatorAdapter.listProperties("jinsung-stay"), []);
});

test("first and additional property entry points carry separate onboarding context", () => {
  const dashboard = source(
    "app/features/operator/dashboard/components/DashboardView.vue",
  );
  const sidebar = source("app/components/operator/OperatorSidebar.vue");
  const list = source(
    "app/features/operator/buildings/components/BuildingsView.vue",
  );

  assert.match(dashboard, /query: \{ source: 'first' \}/);
  assert.match(sidebar, /query: \{ source: 'additional' \}/);
  assert.match(list, /properties\.value\.length \? "additional" : "first"/);
});

test("property creation selects the new property and continues into setup", () => {
  const setup = source(
    "app/features/operator/buildings/components/InitialInventorySetupView.vue",
  );

  assert.match(setup, /ref<RegistrationMode>\("building-only"\)/);
  assert.match(setup, /status: "DRAFT" as OperatorPropertyStatus/);
  assert.match(setup, /upsertProperty\(createdResult\.value\.building\)/);
  assert.match(setup, /selectProperty\(createdResult\.value\.building\.id\)/);
  assert.match(setup, /setup: "1"/);
  assert.match(setup, /지점 만들고 설정 계속/);
});

test("property detail exposes a backend-backed setup center", () => {
  const detail = source(
    "app/pages/app/w/[workspaceSlug]/buildings/[buildingId].vue",
  );

  assert.match(detail, /지점 설정 센터/);
  assert.match(detail, /setupCompletedCount/);
  assert.match(detail, /propertyInformationComplete/);
  assert.match(detail, /roomTypes\.value\.length > 0/);
  assert.match(detail, /rooms\.value\.length > 0/);
  assert.match(detail, /hasActiveRatePlan/);
  assert.match(detail, /판매 준비 검수/);
  assert.match(detail, /<h2>지점 정보<\/h2>/);
});

test("property scope follows API properties and supports a newly created property", () => {
  const scope = source("app/composables/useOperatorPropertyScope.ts");
  const sidebar = source("app/components/operator/OperatorSidebar.vue");

  assert.match(scope, /function replaceProperties/);
  assert.match(scope, /function upsertProperty/);
  assert.doesNotMatch(scope, /building-jinsung/);
  assert.match(sidebar, /\$operatorAdapter\.listProperties\(slug\.value\)/);
  assert.match(sidebar, /replaceProperties\(loaded\)/);
});

test("sales products stay scoped to the property detail entry point", () => {
  const list = source("app/pages/app/w/[workspaceSlug]/room-types/index.vue");
  const create = source("app/pages/app/w/[workspaceSlug]/room-types/new.vue");

  assert.match(list, /const scopedBuildingId = computed/);
  assert.match(list, /buildings\.value = \[matchedBuilding\]/);
  assert.match(list, /:to="newRoomTypeRoute"/);
  assert.match(list, /v-if="scopedBuilding" class="fixed-building"/);
  assert.match(create, /const isBuildingScoped = computed/);
  assert.match(create, /form\.buildingId = matchedBuilding\.id/);
  assert.match(create, /지점 상세에서 선택한 소속 지점으로 고정됩니다/);
  assert.match(create, /:to="roomTypeListRoute"/);
});

test("property inventory exposes floor-based bulk room creation", () => {
  const detail = source(
    "app/pages/app/w/[workspaceSlug]/buildings/[buildingId].vue",
  );
  const bulkCreator = source(
    "app/features/operator/buildings/components/RoomBulkCreator.vue",
  );

  assert.match(detail, /<RoomBulkCreator/);
  assert.match(detail, /객실 일괄 생성/);
  assert.match(detail, /@created="addCreatedRooms"/);
  assert.match(bulkCreator, /층별 입력/);
  assert.match(bulkCreator, /객실 미리보기/);
  assert.match(bulkCreator, /numberMode: "AUTO"/);
  assert.match(bulkCreator, /301, 302, 305/);
  assert.match(bulkCreator, /applyToSelectedFloors/);
  assert.match(bulkCreator, /generated\.length > 1000/);
  assert.match(bulkCreator, /existingRoomNumbers\.value\.has/);
  assert.match(bulkCreator, /await \$operatorAdapter\.createRoom/);
});
