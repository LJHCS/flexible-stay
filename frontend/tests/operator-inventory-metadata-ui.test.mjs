import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = (path) => readFileSync(join(root, path), "utf8");

test("operator rate inventory exposes physical room drill-down and both mismatch directions", () => {
  const view = source(
    "app/features/operator/rate-inventory/components/RateInventoryView.vue",
  );

  assert.match(
    view,
    /item\.availableRoomCount > 0 \|\| item\.availableRooms\.length > 0/,
  );
  assert.match(
    view,
    /item\.availableRooms\.length !== item\.availableRoomCount/,
  );
  assert.match(view, /operatorRoutes\.room\(workspaceSlug, room\.id\)/);
});

test("room detail drawer renders retained backend block metadata and reservation links", () => {
  const drawer = source(
    "app/features/operator/rooms/components/RoomDetailDrawer.vue",
  );

  assert.match(drawer, /calendarItem\.backendStatus/);
  assert.match(drawer, /calendarItem\.blockType/);
  assert.match(drawer, /calendarItem\.expiresAt/);
  assert.match(drawer, /blockItems/);
  assert.match(drawer, /\$roomOperationsAdapter\.createBlock/);
  assert.match(drawer, /\$roomOperationsAdapter\.cancelBlock/);
  assert.match(drawer, /수동 판매 제한/);
  assert.match(drawer, /블록 해제/);
  assert.match(
    drawer,
    /operatorRoutes\.reservation\(workspaceSlug, block\.reservationId\)/,
  );
});
