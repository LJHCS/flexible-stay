import assert from "node:assert/strict";
import test from "node:test";

import {
  buildActivityPoints,
  buildConfirmedInventoryPoints,
  createDashboardOverview,
} from "../app/features/operator/dashboard/mappers/dashboard-home.mapper.ts";
import {
  getRoomOperationsRooms,
  isRoomSellableAtDate,
  roomOperationsCalendarItems,
  roomOperationsRooms,
} from "../app/features/operator/rooms/mocks/room-operations.mock.ts";

const source = {
  buildingId: "building-test",
  asOf: "2026-07-30",
  timezone: "Asia/Seoul",
  snapshotAt: "2026-07-30T09:00:00+09:00",
  generatedAt: "2026-07-30T09:00:01+09:00",
  dataVersion: "test-v1",
  rooms: [
    { id: "restricted", status: "maintenance" },
    { id: "confirmed", status: "occupied" },
    { id: "hold", status: "active_hold" },
    { id: "checked-out", status: "available" },
    { id: "checkout-boundary", status: "move_out" },
    { id: "conflict", status: "occupied" },
  ],
  scheduleItems: [
    {
      id: "maintenance",
      roomId: "restricted",
      kind: "maintenance",
      startAt: "2026-07-29",
      endAt: "2026-08-02",
    },
    {
      id: "confirmed-reservation",
      roomId: "confirmed",
      kind: "reservation",
      startAt: "2026-07-29",
      endAt: "2026-08-03",
      reservationStatus: "confirmed",
    },
    {
      id: "linked-block",
      roomId: "confirmed",
      kind: "block",
      startAt: "2026-07-29",
      endAt: "2026-08-03",
      linkedReservationId: "confirmed-reservation",
    },
    {
      id: "active-hold",
      roomId: "hold",
      kind: "hold",
      startAt: "2026-07-30",
      endAt: "2026-08-01",
    },
    {
      id: "historical-reservation",
      roomId: "checked-out",
      kind: "reservation",
      startAt: "2026-07-30",
      endAt: "2026-08-01",
      reservationStatus: "checked_out",
    },
    {
      id: "ending-reservation",
      roomId: "checkout-boundary",
      kind: "reservation",
      startAt: "2026-07-01",
      endAt: "2026-07-30",
      reservationStatus: "checked_in",
    },
    {
      id: "conflicting-reservation",
      roomId: "conflict",
      kind: "reservation",
      startAt: "2026-07-28",
      endAt: "2026-08-05",
      reservationStatus: "checked_in",
    },
    {
      id: "conflicting-hold",
      roomId: "conflict",
      kind: "hold",
      startAt: "2026-07-30",
      endAt: "2026-08-01",
    },
  ],
};

test("30-day inventory is mutually exclusive and uses [start, end)", () => {
  const [today] = buildConfirmedInventoryPoints(source, 1);

  assert.deepEqual(today, {
    date: "2026-07-30",
    saleRestricted: 1,
    confirmedOccupied: 2,
    activeHolds: 1,
    available: 2,
    conflictCount: 1,
    totalInventoryRooms: 6,
  });
  assert.equal(
    today.saleRestricted +
      today.confirmedOccupied +
      today.activeHolds +
      today.available,
    today.totalInventoryRooms,
  );
});

test("activity includes completed reservations without adding them to inventory", () => {
  const [today] = buildActivityPoints(source, 1);
  const overview = createDashboardOverview(source);
  const availableMetric = overview.sections.metrics.data.find(
    (metric) => metric.key === "available_rooms",
  );
  const currentOccupancyMetric = overview.sections.metrics.data.find(
    (metric) => metric.key === "current_occupancy",
  );

  assert.deepEqual(today, {
    date: "2026-07-30",
    moveIns: 1,
    moveOuts: 1,
  });
  assert.equal(availableMetric.value, 2);
  assert.deepEqual(
    {
      value: currentOccupancyMetric.value,
      numerator: currentOccupancyMetric.numerator,
      denominator: currentOccupancyMetric.denominator,
      status: currentOccupancyMetric.drilldown.query.status,
    },
    {
      value: 40,
      numerator: 2,
      denominator: 5,
      status: "move_out,occupied",
    },
  );
});

test("room representative status follows block, reservation, HOLD priority", () => {
  assert.equal(
    getRoomOperationsRooms("2026-07-30").find(
      (room) => room.id === "room-404",
    ).status,
    "active_hold",
  );
  assert.equal(
    getRoomOperationsRooms("2026-07-30").find(
      (room) => room.id === "room-301",
    ).status,
    "available",
  );
  assert.equal(
    getRoomOperationsRooms("2026-08-02").find(
      (room) => room.id === "room-301",
    ).status,
    "reserved",
  );

  const overlappingHold = {
    id: "test-overlap-hold",
    roomId: "room-301",
    kind: "hold",
    status: "active_hold",
    startAt: "2026-08-01",
    endAt: "2026-08-03",
    label: "우선순위 테스트 HOLD",
  };
  roomOperationsCalendarItems.push(overlappingHold);
  try {
    assert.equal(
      getRoomOperationsRooms("2026-08-01").find(
        (room) => room.id === "room-301",
      ).status,
      "move_in",
    );
  } finally {
    roomOperationsCalendarItems.pop();
  }
});

test("the sellable drilldown reconciles with the dashboard inventory KPI", () => {
  const sellableRoomIds = roomOperationsRooms
    .filter((room) => isRoomSellableAtDate(room.id, "2026-07-30"))
    .map((room) => room.id);

  assert.equal(sellableRoomIds.length, 5);
  assert.ok(
    sellableRoomIds.includes("room-303"),
    "a checkout-boundary room must remain sellable for that inventory date",
  );
});

test("retired rooms are excluded and static sales restrictions reduce inventory", () => {
  const staticRoomSource = {
    ...source,
    rooms: [
      {
        id: "active",
        status: "available",
        lifecycleStatus: "active",
        salesEnabled: true,
      },
      {
        id: "disabled",
        status: "available",
        lifecycleStatus: "active",
        salesEnabled: false,
      },
      {
        id: "out-of-service",
        status: "available",
        lifecycleStatus: "out_of_service",
        salesEnabled: true,
      },
      {
        id: "retired",
        status: "blocked",
        lifecycleStatus: "retired",
        salesEnabled: false,
      },
    ],
    scheduleItems: [],
  };

  const [today] = buildConfirmedInventoryPoints(staticRoomSource, 1);
  const overview = createDashboardOverview(staticRoomSource);
  const states = Object.fromEntries(
    overview.sections.roomStateSummary.data.map((state) => [
      state.key,
      state.count,
    ]),
  );

  assert.deepEqual(today, {
    date: "2026-07-30",
    saleRestricted: 2,
    confirmedOccupied: 0,
    activeHolds: 0,
    available: 1,
    conflictCount: 0,
    totalInventoryRooms: 3,
  });
  assert.equal(states.available, 1);
  assert.equal(states.restricted, 2);
});
