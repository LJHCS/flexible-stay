import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("room status rack keeps cards compact and delegates detail to the drawer", async () => {
  const [card, board, roomsView] = await Promise.all([
    read("../app/features/operator/rooms/components/RoomStatusCard.vue"),
    read("../app/features/operator/rooms/components/RoomStatusBoard.vue"),
    read("../app/features/operator/rooms/components/RoomsView.vue"),
  ]);

  assert.match(card, /room\.roomNumber/);
  assert.match(card, /room\.roomTypeName/);
  assert.match(card, /guestName/);
  assert.doesNotMatch(card, /이용 기간|다음 업무|formatDateRange/);
  assert.doesNotMatch(card, /CalendarDays|UserRound|ChevronRight/);
  assert.match(board, /repeat\(6, minmax\(0, 1fr\)\)/);
  assert.match(roomsView, /@select="openRoom"/);
  assert.match(roomsView, /<RoomDetailDrawer/);
});
