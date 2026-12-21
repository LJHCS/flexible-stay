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
  const defaults = source("app/features/operator/workspace/types.ts");
  assert.match(defaults, /checkInTime: "15:00"/);
  assert.match(defaults, /checkOutTime: "11:00"/);
  assert.match(view, /defaultCheckInTime: policyDefaults.value.checkInTime/);
  assert.match(view, /defaultCheckOutTime: policyDefaults.value.checkOutTime/);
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
  assert.match(detail, /:disabled="!selectedRoomTypeHasActiveRate \|\| roomDraft\.status !== 'AVAILABLE'"/);
  assert.match(detail, /판매하려면 요금을 먼저 활성화하세요/);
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

test("rate inventory is workspace-scoped and saves calendar overrides", () => {
  const routes = source("app/routes/operator-routes.ts");
  const sidebar = source("app/components/operator/OperatorHeader.vue");
  const view = source(
    "app/features/operator/rate-inventory/components/RateInventoryView.vue",
  );
  const contract = source("app/adapters/operator/rate-inventory-adapter.ts");
  const api = source("app/adapters/operator/api-rate-inventory-adapter.ts");
  const mock = source("app/adapters/operator/mock-rate-inventory-adapter.ts");

  assert.match(routes, /rateInventory:[\s\S]*\/rate-inventory/);
  assert.match(sidebar, /operatorRoutes\.rateInventory/);
  assert.match(view, /\$rateInventoryAdapter\.upsertRateCalendarDay\(/);
  assert.match(view, /날짜 예외 저장/);
  assert.match(contract, /upsertRateCalendarDay\(/);
  assert.match(api, /\/rate-plans\/\$\{encodeURIComponent\(input\.ratePlanId\)\}\/calendar-days/);
  assert.match(mock, /calendarDayOverrides/);
  assert.match(view, /RatePlan 조회와 신규 생성은 객실 타입에서 진행합니다/);
  assert.match(view, /RatePlan 조회·추가/);
});
