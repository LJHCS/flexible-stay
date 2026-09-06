import assert from "node:assert/strict";
import test from "node:test";

import {
  ApiRateInventoryAdapter,
  normalizeRateInventory,
} from "../app/adapters/operator/api-rate-inventory-adapter.ts";
import { mockRateInventoryAdapter } from "../app/adapters/operator/mock-rate-inventory-adapter.ts";
import { seedMockOperatorDataForTests } from "../app/adapters/operator/mock-operator-adapter.ts";

seedMockOperatorDataForTests();

const options = {
  buildingId: "building-1",
  checkInDate: "2026-09-01",
  checkOutDate: "2026-09-04",
  guests: 2,
};

function ratePlan(overrides = {}) {
  return {
    id: "rate-1",
    room_type_id: "type-1",
    name: "Default",
    base_daily_rent: "65000.00",
    default_deposit: "500000.00",
    default_cleaning_fee: "80000.00",
    default_check_in_time: "15:00",
    default_check_out_time: "11:00",
    status: "ACTIVE",
    valid_from: null,
    valid_to: null,
    ...overrides,
  };
}

function quote(overrides = {}) {
  return {
    nights: 3,
    rent_amount: "195000.00",
    discount_amount: "10000.00",
    management_fee_amount: "3000.00",
    utility_amount: "9000.00",
    cleaning_fee_amount: "80000.00",
    additional_fee_amount: "5000.00",
    tax_amount: "1000.00",
    deposit_amount: "500000.00",
    accommodation_total_amount: "283000.00",
    total_charge_amount: "783000.00",
    currency: "KRW",
    ...overrides,
  };
}

function normalize(overrides = {}) {
  return normalizeRateInventory({
    building: { id: "building-1", name: "Seoul House", timezone: "Asia/Seoul" },
    roomTypes: [
      { id: "type-1", building_id: "building-1", name: "Studio", capacity: 2 },
      { id: "type-2", building_id: "building-1", name: "Loft", capacity: 4 },
    ],
    roomTypeDetails: [
      {
        id: "type-1",
        building_id: "building-1",
        name: "Studio",
        capacity: 2,
        rate_plans: [ratePlan()],
      },
      {
        id: "type-2",
        building_id: "building-1",
        name: "Loft",
        capacity: 4,
        rate_plans: [ratePlan({ id: "rate-2", room_type_id: "type-2" })],
      },
    ],
    rooms: [
      {
        id: "room-1",
        building_id: "building-1",
        room_type_id: "type-1",
        status: "AVAILABLE",
        is_published: true,
      },
      {
        id: "room-2",
        building_id: "building-1",
        room_type_id: "type-1",
        status: "AVAILABLE",
        is_published: true,
      },
      {
        id: "room-3",
        building_id: "building-1",
        room_type_id: "type-2",
        status: "AVAILABLE",
        is_published: true,
      },
      {
        id: "room-retired",
        building_id: "building-1",
        room_type_id: "type-1",
        status: "RETIRED",
        is_published: true,
      },
    ],
    roomOperations: {
      rooms: [
        {
          id: "room-1",
          building_id: "building-1",
          room_type_id: "type-1",
          asset_status: "AVAILABLE",
          sales_enabled: true,
        },
        {
          id: "room-2",
          building_id: "building-1",
          room_type_id: "type-1",
          asset_status: "MAINTENANCE",
          sales_enabled: true,
        },
        {
          id: "room-3",
          building_id: "building-1",
          room_type_id: "type-2",
          asset_status: "AVAILABLE",
          sales_enabled: true,
        },
        {
          id: "room-retired",
          building_id: "building-1",
          room_type_id: "type-1",
          asset_status: "RETIRED",
          sales_enabled: true,
        },
      ],
    },
    availability: {
      organization_id: "org-1",
      check_in_date: options.checkInDate,
      check_out_date: options.checkOutDate,
      guests: options.guests,
      results: [
        {
          building_id: "building-1",
          building_name: "Seoul House",
          room_type_id: "type-1",
          room_type_name: "Studio",
          capacity: 2,
          available_room_count: 1,
          rooms: [
            { room_id: "room-1", room_number: "101", floor: "1" },
          ],
          rate_plan_id: "rate-1",
          quote: quote(),
        },
      ],
    },
    options,
    ...overrides,
  });
}

test("snake_case responses map to the operator rate inventory contract", () => {
  const snapshot = normalize();
  const studio = snapshot.items[0];

  assert.deepEqual(snapshot.building, {
    id: "building-1",
    name: "Seoul House",
    timezone: "Asia/Seoul",
  });
  assert.equal(studio.physicalRoomCount, 2);
  assert.equal(studio.salesEnabledRoomCount, 1);
  assert.equal(studio.availableRoomCount, 1);
  assert.deepEqual(studio.availableRooms, [
    { id: "room-1", roomNumber: "101", floor: "1" },
  ]);
  assert.equal(studio.ratePlanId, "rate-1");
  assert.equal(studio.baseDailyRent, 65000);
  assert.equal(studio.defaultRatePlan.defaultCleaningFee, 80000);
  assert.deepEqual(studio.quote, {
    nights: 3,
    rentAmount: 195000,
    discountAmount: 10000,
    managementFeeAmount: 3000,
    utilityAmount: 9000,
    cleaningFeeAmount: 80000,
    additionalFeeAmount: 5000,
    taxAmount: 1000,
    depositAmount: 500000,
    accommodationTotalAmount: 283000,
    totalChargeAmount: 783000,
    currency: "KRW",
  });
  assert.equal(studio.availabilityReason, null);
});

test("catalog room types omitted by availability are synthesized with zero inventory", () => {
  const snapshot = normalize();
  const loft = snapshot.items[1];

  assert.equal(loft.physicalRoomCount, 1);
  assert.equal(loft.salesEnabledRoomCount, 1);
  assert.equal(loft.availableRoomCount, 0);
  assert.equal(loft.ratePlanId, "rate-2");
  assert.equal(loft.quote, null);
  assert.deepEqual(loft.availabilityReason, {
    code: "NO_WHOLE_PERIOD_AVAILABILITY",
    message: "선택한 전체 기간 동안 연속으로 이용 가능한 객실이 없습니다.",
  });
});

test("capacity and missing active rate plan have explicit reasons", () => {
  const overCapacity = normalize({
    options: { ...options, guests: 3 },
    availability: {
      organization_id: "org-1",
      check_in_date: options.checkInDate,
      check_out_date: options.checkOutDate,
      guests: 3,
      results: [],
    },
  });
  assert.equal(
    overCapacity.items[0].availabilityReason.code,
    "GUEST_CAPACITY_EXCEEDED",
  );

  const noRatePlan = normalize({
    roomTypeDetails: [
      {
        id: "type-1",
        building_id: "building-1",
        name: "Studio",
        capacity: 2,
        rate_plans: [],
      },
    ],
    availability: {
      organization_id: "org-1",
      check_in_date: options.checkInDate,
      check_out_date: options.checkOutDate,
      guests: 2,
      results: [
        {
          building_id: "building-1",
          building_name: "Seoul House",
          room_type_id: "type-1",
          room_type_name: "Studio",
          capacity: 2,
          available_room_count: 1,
          rooms: [
            { room_id: "room-1", room_number: "101", floor: null },
          ],
          rate_plan_id: null,
          quote: null,
        },
      ],
    },
  });
  assert.equal(noRatePlan.items[0].availabilityReason.code, "NO_ACTIVE_RATE_PLAN");
});

test("API adapter composes catalog details, operations and public availability", async () => {
  const calls = [];
  const responses = new Map([
    [
      "/admin/organizations/org-1/buildings/building-1",
      { id: "building-1", name: "Seoul House", timezone: "Asia/Seoul" },
    ],
    [
      "/admin/organizations/org-1/buildings/building-1/room-types",
      [{ id: "type-1", building_id: "building-1", name: "Studio", capacity: 2 }],
    ],
    [
      "/admin/organizations/org-1/buildings/building-1/rooms",
      [
        {
          id: "room-1",
          building_id: "building-1",
          room_type_id: "type-1",
          status: "AVAILABLE",
          is_published: true,
        },
      ],
    ],
    [
      "/admin/organizations/org-1/room-operations",
      {
        rooms: [
          {
            id: "room-1",
            building_id: "building-1",
            room_type_id: "type-1",
            asset_status: "AVAILABLE",
            sales_enabled: true,
          },
        ],
      },
    ],
    [
      "/public/availability",
      {
        organization_id: "org-1",
        check_in_date: options.checkInDate,
        check_out_date: options.checkOutDate,
        guests: 2,
        results: [],
      },
    ],
    [
      "/admin/organizations/org-1/buildings/building-1/room-types/type-1",
      {
        id: "type-1",
        building_id: "building-1",
        name: "Studio",
        capacity: 2,
        rate_plans: [ratePlan()],
      },
    ],
  ]);
  const previousFetch = globalThis.$fetch;
  globalThis.$fetch = async (url, requestOptions = {}) => {
    const path = String(url).replace("http://api.test", "");
    calls.push({ path, query: requestOptions.query });
    if (!responses.has(path)) throw new Error(`Unexpected API call: ${path}`);
    return structuredClone(responses.get(path));
  };

  try {
    const adapter = new ApiRateInventoryAdapter("http://api.test", "org-1");
    const snapshot = await adapter.getRateInventory("workspace", options);

    assert.equal(snapshot.items[0].availableRoomCount, 0);
    assert.equal(snapshot.items[0].defaultRatePlan.id, "rate-1");
    assert.equal(calls.length, 6);
    assert.deepEqual(
      calls.find((call) => call.path === "/public/availability").query,
      {
        organization_id: "org-1",
        building_id: "building-1",
        check_in_date: "2026-09-01",
        check_out_date: "2026-09-04",
        guests: 2,
      },
    );
  } finally {
    globalThis.$fetch = previousFetch;
  }
});

test("mock adapter uses strict whole-period overlap and validates input", async () => {
  const snapshot = await mockRateInventoryAdapter.getRateInventory("jinsung-stay", {
    buildingId: "building-jinsung",
    checkInDate: "2026-09-10",
    checkOutDate: "2026-09-13",
    guests: 2,
  });

  assert.equal(snapshot.items[0].physicalRoomCount, 2);
  assert.equal(snapshot.items[0].salesEnabledRoomCount, 2);
  assert.equal(snapshot.items[0].availableRoomCount, 2);
  assert.equal(snapshot.items[0].availableRooms.length, 2);
  assert.ok(snapshot.items[0].availableRooms.every((room) => room.id));
  assert.equal(snapshot.items[0].quote.nights, 3);
  assert.equal(snapshot.items[0].availabilityReason, null);

  const overCapacity = await mockRateInventoryAdapter.getRateInventory(
    "jinsung-stay",
    {
      buildingId: "building-jinsung",
      checkInDate: "2026-09-10",
      checkOutDate: "2026-09-13",
      guests: 99,
    },
  );
  assert.equal(overCapacity.items[0].availableRoomCount, 0);
  assert.equal(overCapacity.items[0].quote, null);
  assert.equal(
    overCapacity.items[0].availabilityReason.code,
    "GUEST_CAPACITY_EXCEEDED",
  );

  await assert.rejects(
    () =>
      mockRateInventoryAdapter.getRateInventory("jinsung-stay", {
        buildingId: "building-jinsung",
        checkInDate: "2026-09-13",
        checkOutDate: "2026-09-13",
        guests: 2,
      }),
    /later than/,
  );
});

test("availability room details are retained even when backend count differs", () => {
  const snapshot = normalize({
    availability: {
      organization_id: "org-1",
      check_in_date: options.checkInDate,
      check_out_date: options.checkOutDate,
      guests: 2,
      results: [
        {
          building_id: "building-1",
          building_name: "Seoul House",
          room_type_id: "type-1",
          room_type_name: "Studio",
          capacity: 2,
          available_room_count: 2,
          rooms: [
            { room_id: "room-1", room_number: "101", floor: "1" },
          ],
          rate_plan_id: "rate-1",
          quote: quote(),
        },
      ],
    },
  });

  assert.equal(snapshot.items[0].availableRoomCount, 2);
  assert.deepEqual(snapshot.items[0].availableRooms, [
    { id: "room-1", roomNumber: "101", floor: "1" },
  ]);

  const reverseMismatch = normalize({
    availability: {
      organization_id: "org-1",
      check_in_date: options.checkInDate,
      check_out_date: options.checkOutDate,
      guests: 2,
      results: [
        {
          building_id: "building-1",
          building_name: "Seoul House",
          room_type_id: "type-1",
          room_type_name: "Studio",
          capacity: 2,
          available_room_count: 0,
          rooms: [
            { room_id: "room-1", room_number: "101", floor: "1" },
          ],
          rate_plan_id: "rate-1",
          quote: null,
        },
      ],
    },
  });

  assert.equal(reverseMismatch.items[0].availableRoomCount, 0);
  assert.equal(reverseMismatch.items[0].availableRooms.length, 1);
});
