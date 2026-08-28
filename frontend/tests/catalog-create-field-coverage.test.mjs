import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (path) => readFileSync(join(root, path), "utf8");

test("rate plan create maps every stay rule field to the backend body", () => {
  const contract = source("app/adapters/operator/property-adapter.ts");
  const adapter = source("app/adapters/operator/api-operator-adapter.ts");

  assert.match(contract, /export type OperatorStayRuleDraft/);
  assert.match(contract, /stayRules: OperatorStayRuleDraft\[\]/);
  for (const field of [
    "min_stay_days",
    "discount_rate",
    "deposit_override",
    "cleaning_fee_override",
    "check_in_time_override",
    "check_out_time_override",
  ]) {
    assert.match(adapter, new RegExp(`${field}:`));
  }
  assert.match(adapter, /stay_rules: ratePlan\.stayRules\.map/);
});

test("all rate plan creation surfaces expose stay rules and the read limitation", () => {
  const editor = source(
    "app/features/operator/room-types/components/StayRuleEditor.vue",
  );
  const newRoomType = source("app/pages/app/w/[workspaceSlug]/room-types/new.vue");
  const builder = source(
    "app/features/operator/room-types/components/RoomTypeBuilder.vue",
  );
  const initialSetup = source(
    "app/features/operator/buildings/components/InitialInventorySetupView.vue",
  );

  assert.match(editor, /RatePlan 조회 응답은 stay_rules를 반환하지 않습니다/);
  for (const view of [newRoomType, builder, initialSetup]) {
    assert.match(view, /<StayRuleEditor v-model=/);
    assert.match(view, /stayRules:/);
    assert.match(view, /normalizeStayRules/);
  }
  assert.match(builder, /조회 API에는 stay_rules가 없어 저장값을 다시 표시하거나 검증할 수 없습니다/);
});

test("stay rule discount rate uses the backend percentage unit", () => {
  const editor = source(
    "app/features/operator/room-types/components/StayRuleEditor.vue",
  );
  const validationViews = [
    source("app/pages/app/w/[workspaceSlug]/room-types/new.vue"),
    source("app/features/operator/room-types/components/RoomTypeBuilder.vue"),
    source(
      "app/features/operator/buildings/components/InitialInventorySetupView.vue",
    ),
  ];

  assert.match(editor, /할인율 \(%\)/);
  assert.match(editor, /max="100"/);
  assert.match(editor, /placeholder="예: 10"/);
  assert.doesNotMatch(editor, /max="1"/);
  for (const view of validationViews) {
    assert.match(view, /Number\(rule\.discountRate\) > 100/);
    assert.match(view, /할인율은 0% 이상 100% 이하여야 합니다/);
  }
});

test("stay rules offer night and month units without operational overrides", () => {
  const editor = source(
    "app/features/operator/room-types/components/StayRuleEditor.vue",
  );
  const validationViews = [
    source("app/pages/app/w/[workspaceSlug]/room-types/new.vue"),
    source("app/features/operator/room-types/components/RoomTypeBuilder.vue"),
    source(
      "app/features/operator/buildings/components/InitialInventorySetupView.vue",
    ),
  ];

  assert.match(editor, /박 단위/);
  assert.match(editor, /개월 단위/);
  assert.match(editor, /monthPresets = \[1, 3, 6, 12\]/);
  assert.match(editor, /value \* 30/);
  assert.match(editor, /박으로 계산되어 저장됩니다/);
  assert.doesNotMatch(editor, /체크인 override/);
  assert.doesNotMatch(editor, /체크아웃 override/);
  assert.doesNotMatch(editor, /<span>상태<\/span>/);
  for (const view of validationViews) {
    assert.match(view, /checkInTimeOverride: null/);
    assert.match(view, /checkOutTimeOverride: null/);
    assert.match(view, /status: "ACTIVE"/);
  }
});

test("building-only and initial setup send every field accepted by their schemas", () => {
  const setup = source(
    "app/features/operator/buildings/components/InitialInventorySetupView.vue",
  );
  const adapter = source("app/adapters/operator/api-operator-adapter.ts");

  for (const field of [
    "overviewImage",
    "locationJson",
    "infraJson",
    "spotsJson",
    "accommodationPolicyJson",
    "precautions",
  ]) {
    assert.match(setup, new RegExp(`buildingForm\\.${field}`));
  }
  for (const apiField of [
    "overview_image",
    "neighborhood",
    "location",
    "infra",
    "spots",
    "accommodation_policy",
    "precautions",
  ]) {
    assert.match(adapter, new RegExp(`${apiField}: input\\.property`));
  }
  assert.match(setup, /초기 일괄 등록 API는 대표 이미지·위치·인프라·명소·숙소 정책을 받지 않습니다/);
});

test("initial inventory exposes full room type, rate plan, and room inputs", () => {
  const setup = source(
    "app/features/operator/buildings/components/InitialInventorySetupView.vue",
  );
  const adapter = source("app/adapters/operator/api-operator-adapter.ts");

  for (const field of [
    "parking",
    "direction",
    "furnitureJson",
    "facilityJson",
    "floorPlanJson",
    "roomInfoJson",
    "ratePlanName",
    "defaultDeposit",
    "defaultCleaningFee",
    "defaultCheckInTime",
    "defaultCheckOutTime",
    "ratePlanStatus",
    "validFrom",
    "validTo",
    "roomStatus",
    "floorInformationJson",
    "isPublished",
  ]) {
    assert.match(setup, new RegExp(`roomType\\.${field}|draft\\.${field}`));
  }
  for (const apiField of [
    "floor_plan",
    "room_info",
    "rate_plan",
    "room_number",
    "is_published",
    "floor_information",
  ]) {
    assert.match(adapter, new RegExp(`${apiField}:`));
  }
});
