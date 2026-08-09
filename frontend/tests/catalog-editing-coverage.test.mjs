import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (path) => readFileSync(join(root, path), "utf8");

test("property registration offers a building-only API flow", () => {
  const contract = source("app/adapters/operator/property-adapter.ts");
  const setup = source(
    "app/features/operator/buildings/components/InitialInventorySetupView.vue",
  );

  assert.match(contract, /export type CreateOperatorPropertyInput/);
  assert.match(contract, /createProperty\(/);
  assert.match(setup, /type RegistrationMode = "building-only" \| "with-inventory"/);
  assert.match(setup, /\$operatorAdapter\.createProperty\(/);
  assert.match(setup, /buildingForm\.status = mode === "building-only" \? "DRAFT" : "ACTIVE"/);
  assert.match(setup, /status: buildingForm\.status/);
  assert.match(setup, /지점만 생성/);
  assert.match(setup, /객실까지 한 번에/);
});

test("room creation sends status and structured floor information", () => {
  const building = source(
    "app/pages/app/w/[workspaceSlug]/buildings/[buildingId].vue",
  );

  assert.match(building, /roomDraft\.status/);
  assert.match(building, /roomDraft\.floorInformationJson/);
  assert.match(building, /status: roomDraft\.status/);
  assert.match(building, /floorInformation,/);
  assert.match(building, /층별 정보 JSON/);
});

test("room detail edits every catalog field and states reservation limits", () => {
  const detail = source("app/pages/app/w/[workspaceSlug]/rooms/[roomId].vue");

  for (const field of [
    "roomTypeId",
    "roomNumber",
    "floor",
    "status",
    "isPublished",
    "floorInformation",
  ]) {
    assert.match(detail, new RegExp(`${field}[,:]`));
  }
  assert.match(detail, /\$operatorAdapter\.listRoomTypes\(/);
  assert.match(detail, /\$operatorAdapter\.listRooms\(/);
  assert.match(detail, /같은 지점에 이미 사용 중인 객실 번호/);
  assert.match(detail, /모든 미래 예약의 존재 여부를 확인하는 전용 API를 제공하지 않습니다/);
  assert.match(detail, /화면에 보이는 일정 범위 밖의 예약은 확인할 수 없으므로/);
});
