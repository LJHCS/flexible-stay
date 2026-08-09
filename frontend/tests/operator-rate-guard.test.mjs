import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = (path) => readFileSync(join(root, path), "utf8");

test("initial inventory always creates an explicit rate plan with usable stay times", () => {
  const view = source(
    "app/features/operator/buildings/components/InitialInventorySetupView.vue",
  );
  const adapter = source("app/adapters/operator/api-operator-adapter.ts");

  assert.match(view, /draft\.baseDailyRent === null/);
  assert.match(view, /1박 기준가를 입력해 주세요/);
  assert.match(adapter, /roomType\.baseDailyRent === null/);
  assert.match(adapter, /!Number\.isFinite\(Number\(roomType\.baseDailyRent\)\)/);
  assert.match(adapter, /rate_plan: this\.toRatePlanBody/);
  assert.match(view, /defaultCheckInTime: "15:00"/);
  assert.match(view, /defaultCheckOutTime: "11:00"/);
  assert.match(adapter, /defaultCheckInTime: roomType\.defaultCheckInTime/);
  assert.match(adapter, /defaultCheckOutTime: roomType\.defaultCheckOutTime/);
  assert.match(adapter, /region: input\.building\.region/);
});

test("operator room publication is guarded by an active rate plan", () => {
  const detail = source("app/pages/app/w/[workspaceSlug]/buildings/[buildingId].vue");
  const roomDetail = source("app/pages/app/w/[workspaceSlug]/rooms/[roomId].vue");

  assert.match(detail, /selectedRoomTypeHasActiveRate/);
  assert.match(detail, /\$operatorAdapter\.getRoomType\(/);
  assert.match(detail, /roomDraft\.isPublished && !selectedRoomTypeHasActiveRate\.value/);
  assert.match(detail, /:disabled="!selectedRoomTypeHasActiveRate"/);
  assert.match(detail, /ACTIVE RatePlan 필요/);
  assert.match(roomDetail, /roomTypeHasActiveRate/);
  assert.match(roomDetail, /\$operatorAdapter\.getRoomType\(/);
  assert.match(roomDetail, /inventoryForm\.isPublished && !roomTypeHasActiveRate\.value/);
  assert.match(roomDetail, /활성 RatePlan이 필요합니다/);
});

test("the rate-plan builder rejects overlapping active periods", () => {
  const builder = source(
    "app/features/operator/room-types/components/RoomTypeBuilder.vue",
  );

  assert.match(builder, /function overlapsActiveRatePlan\(\)/);
  assert.match(builder, /if \(overlapsActiveRatePlan\(\)\)/);
  assert.match(builder, /같은 기간에 운영 중인 요금제가 있습니다/);
  assert.match(builder, /기존 요금제는 읽기 전용/);
});

test("rate inventory is workspace-scoped and keeps unsupported mutations read-only", () => {
  const routes = source("app/routes/operator-routes.ts");
  const sidebar = source("app/components/operator/OperatorSidebar.vue");
  const view = source(
    "app/features/operator/rate-inventory/components/RateInventoryView.vue",
  );

  assert.match(routes, /rateInventory:[\s\S]*\/rate-inventory/);
  assert.match(sidebar, /operatorRoutes\.rateInventory/);
  assert.match(view, /Calendar override[\s\S]*수동 판매중지 Block/);
  assert.match(view, /기존 플랜[\s\S]*읽기 전용/);
  assert.match(view, /RatePlan 조회·추가/);
});
