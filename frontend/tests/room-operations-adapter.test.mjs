import assert from "node:assert/strict";
import test from "node:test";

import { normalizeRoomOperations } from "../app/adapters/operator/api-room-operations-adapter.ts";
import {
  mockOperatorAdapter,
  seedMockOperatorDataForTests,
} from "../app/adapters/operator/mock-operator-adapter.ts";
import { mockRoomOperationsAdapter } from "../app/adapters/operator/mock-room-operations-adapter.ts";
import { roomOperationsRooms } from "../app/features/operator/rooms/mocks/room-operations.mock.ts";

seedMockOperatorDataForTests();

function room(overrides = {}) {
  return {
    id: "room-1",
    building_id: "building-1",
    building_name: "서울 하우스",
    room_type_id: "type-1",
    room_number: "401",
    floor: "4",
    timezone: "Asia/Seoul",
    asset_status: "AVAILABLE",
    sales_enabled: true,
    room_type_name: "스탠다드",
    reservations: [],
    blocks: [],
    ...overrides,
  };
}

function reservation(overrides = {}) {
  return {
    id: "reservation-1",
    guest_name: "이서윤",
    status: "CONFIRMED",
    start_at: "2026-08-07T06:00:00+00:00",
    end_at: "2026-08-08T02:00:00+00:00",
    ...overrides,
  };
}

test("room operation dates are derived in each building timezone", () => {
  const snapshot = normalizeRoomOperations(
    { rooms: [room({ reservations: [reservation()] })] },
    "2026-08-08",
  );

  assert.equal(snapshot.rooms[0].status, "move_out");
  assert.equal(snapshot.rooms[0].isSellable, true);
  assert.deepEqual(snapshot.rooms[0].currentReservation, {
    id: "reservation-1",
    guestName: "이서윤",
    startDate: "2026-08-07",
    endDate: "2026-08-08",
    status: "confirmed",
  });
  assert.equal(snapshot.calendarItems[0].startAt, "2026-08-07");
  assert.equal(snapshot.calendarItems[0].endAt, "2026-08-08");
  assert.equal(snapshot.calendarItems[0].reservationId, "reservation-1");
  assert.equal(snapshot.calendarItems[0].backendStatus, "CONFIRMED");
});

test("future reservations remain next reservations without occupying today", () => {
  const snapshot = normalizeRoomOperations(
    {
      rooms: [
        room({
          reservations: [
            reservation({
              start_at: "2026-08-12T06:00:00+00:00",
              end_at: "2026-08-14T02:00:00+00:00",
            }),
          ],
        }),
      ],
    },
    "2026-08-08",
  );

  assert.equal(snapshot.rooms[0].status, "available");
  assert.equal(snapshot.rooms[0].isSellable, true);
  assert.equal(snapshot.rooms[0].currentReservation, undefined);
  assert.equal(snapshot.rooms[0].nextReservation.id, "reservation-1");
});

test("maintenance and sale restrictions override reservation display state", () => {
  const snapshot = normalizeRoomOperations(
    {
      rooms: [
        room({
          reservations: [reservation()],
          blocks: [
            {
              id: "maintenance-1",
              block_type: "MAINTENANCE",
              status: "ACTIVE",
              start_at: "2026-08-07T15:00:00+00:00",
              end_at: "2026-08-09T15:00:00+00:00",
              expires_at: null,
              reason: "에어컨 수리",
              reservation_id: null,
            },
          ],
        }),
        room({ id: "room-2", room_number: "402", sales_enabled: false }),
      ],
    },
    "2026-08-08",
  );

  assert.equal(snapshot.rooms[0].status, "maintenance");
  assert.equal(snapshot.rooms[0].isSellable, false);
  assert.equal(snapshot.rooms[0].blocks[0].blockType, "MAINTENANCE");
  assert.equal(snapshot.rooms[0].blocks[0].backendStatus, "ACTIVE");
  assert.equal(snapshot.rooms[0].blocks[0].reason, "에어컨 수리");
  assert.equal(snapshot.rooms[1].status, "blocked");
  assert.equal(snapshot.rooms[1].isSellable, false);
});

test("active reservation HOLD is shown once and blocks sellability", () => {
  const snapshot = normalizeRoomOperations(
    {
      rooms: [
        room({
          reservations: [reservation({ status: "REQUESTED" })],
          blocks: [
            {
              id: "hold-1",
              block_type: "RESERVATION_HOLD",
              status: "HELD",
              start_at: "2026-08-07T15:00:00+00:00",
              end_at: "2026-08-09T15:00:00+00:00",
              expires_at: "2099-01-01T00:00:00+00:00",
              reason: null,
              reservation_id: "reservation-1",
            },
          ],
        }),
      ],
    },
    "2026-08-08",
  );

  assert.equal(snapshot.rooms[0].status, "active_hold");
  assert.equal(snapshot.rooms[0].isSellable, false);
  assert.equal(snapshot.calendarItems.length, 1);
  assert.equal(snapshot.calendarItems[0].kind, "hold");
  assert.equal(snapshot.calendarItems[0].reservationId, "reservation-1");
  assert.equal(snapshot.calendarItems[0].expiresAt, "2099-01-01T00:00:00+00:00");
  assert.equal(snapshot.calendarItems[0].backendStatus, "HELD");
});

test("inactive blocks remain available as metadata without occupying inventory", () => {
  const snapshot = normalizeRoomOperations(
    {
      rooms: [
        room({
          blocks: [
            {
              id: "old-block",
              block_type: "OWNER_BLOCK",
              status: "CANCELLED",
              start_at: "2026-08-07T15:00:00+00:00",
              end_at: "2026-08-09T15:00:00+00:00",
              expires_at: null,
              reason: "판매 재개",
              reservation_id: "reservation-1",
            },
          ],
        }),
      ],
    },
    "2026-08-08",
  );

  assert.equal(snapshot.rooms[0].status, "available");
  assert.equal(snapshot.calendarItems.length, 0);
  assert.deepEqual(snapshot.rooms[0].blocks[0], {
    id: "old-block",
    roomId: "room-1",
    blockType: "OWNER_BLOCK",
    backendStatus: "CANCELLED",
    sourceStartAt: "2026-08-07T15:00:00+00:00",
    sourceEndAt: "2026-08-09T15:00:00+00:00",
    startDate: "2026-08-08",
    endDate: "2026-08-10",
    expiresAt: null,
    reason: "판매 재개",
    reservationId: "reservation-1",
    kind: "block",
    isActive: false,
  });
});

test("mock room operations preserve block metadata consistently", async () => {
  const snapshot = await mockRoomOperationsAdapter.getOperations("jinsung-stay", {
    selectedDate: "2026-07-31",
    fromDate: "2026-07-27",
    toDate: "2026-08-04",
  });
  const holdRoom = snapshot.rooms.find((item) => item.id === "room-404");
  const maintenanceRoom = snapshot.rooms.find((item) => item.id === "room-304");
  const hold = holdRoom?.blocks?.find((item) => item.kind === "hold");
  const maintenance = maintenanceRoom?.blocks?.find(
    (item) => item.kind === "maintenance",
  );

  assert.ok(hold);
  assert.equal(hold.backendStatus, "HELD");
  assert.equal(hold.blockType, "RESERVATION_HOLD");
  assert.ok(hold.expiresAt);
  assert.ok(hold.sourceStartAt.includes("T"));
  assert.equal(
    snapshot.calendarItems.find((item) => item.id === "calendar-hold-404")
      ?.expiresAt,
    hold.expiresAt,
  );

  assert.ok(maintenance);
  assert.equal(maintenance.backendStatus, "ACTIVE");
  assert.equal(maintenance.blockType, "MAINTENANCE");
  assert.ok(maintenance.reason);
  assert.equal(maintenance.reservationId, null);
});

test("shared mock room and room type identifiers match the catalog", async () => {
  const workspaceSlug = "jinsung-stay";
  const buildingId = "building-jinsung";
  const [catalogRooms, catalogRoomTypes] = await Promise.all([
    mockOperatorAdapter.listRooms(workspaceSlug, buildingId),
    mockOperatorAdapter.listRoomTypes(workspaceSlug, buildingId),
  ]);
  const operationRoomById = new Map(
    roomOperationsRooms.map((operationRoom) => [operationRoom.id, operationRoom]),
  );
  const catalogRoomTypeIds = new Set(
    catalogRoomTypes.map((roomType) => roomType.id),
  );

  assert.ok(catalogRooms.length > 0);
  for (const catalogRoom of catalogRooms) {
    const operationRoom = operationRoomById.get(catalogRoom.id);
    assert.ok(operationRoom, `${catalogRoom.id} is missing from room operations`);
    assert.equal(operationRoom.buildingId, catalogRoom.buildingId);
    assert.equal(operationRoom.roomTypeId, catalogRoom.roomTypeId);
    assert.equal(catalogRoomTypeIds.has(operationRoom.roomTypeId), true);
  }
});
