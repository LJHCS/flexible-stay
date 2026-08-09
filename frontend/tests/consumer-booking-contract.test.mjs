import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  buildReservationRequestBody,
  normalizeAvailabilityItem,
  normalizeMoneyBreakdown,
  normalizeReservation,
} from "../app/adapters/consumer/api-consumer-contract.ts";
import {
  countStayNights,
  createDefaultStayPeriod,
} from "../app/adapters/consumer/stay-adapter.ts";
import {
  fingerprintBookingRequest,
  getOrCreateBookingIdempotencyKey,
} from "../app/features/consumer/booking/idempotency.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (path) => readFileSync(join(root, path), "utf8");

const apiQuote = {
  nights: 9,
  rent_amount: "900000.00",
  discount_amount: "90000.00",
  management_fee_amount: "30000.00",
  utility_amount: "45000.00",
  cleaning_fee_amount: "70000.00",
  additional_fee_amount: "10000.00",
  tax_amount: "5000.00",
  deposit_amount: "500000.00",
  accommodation_total_amount: "970000.00",
  total_charge_amount: "1470000.00",
  currency: "KRW",
};

const draft = {
  buildingSlug: "building-1",
  roomTypeSlug: "room-type-1",
  checkIn: "2026-09-01",
  checkOut: "2026-09-10",
  guests: 2,
  ratePlanId: "rate-plan-1",
  idempotencyKey: "booking-form-1",
  guest: {
    name: "홍길동",
    email: "guest@example.com",
    phone: "010-1234-5678",
    message: "늦은 입주 예정",
  },
};

test("full server money breakdown is preserved as one selected-period quote", () => {
  assert.deepEqual(normalizeMoneyBreakdown(apiQuote), {
    nights: 9,
    rentAmount: 900000,
    discountAmount: 90000,
    managementFeeAmount: 30000,
    utilityAmount: 45000,
    cleaningFeeAmount: 70000,
    additionalFeeAmount: 10000,
    taxAmount: 5000,
    depositAmount: 500000,
    accommodationTotalAmount: 970000,
    totalChargeAmount: 1470000,
    currency: "KRW",
  });
});

test("availability without a quote or rate plan is closed instead of becoming zero-price", () => {
  const unavailable = normalizeAvailabilityItem(
    {
      building_id: "building-1",
      building_name: "성수점",
      room_type_id: "room-type-1",
      room_type_name: "스튜디오",
      capacity: 2,
      available_room_count: 3,
      rate_plan_id: null,
      quote: null,
    },
    "2026-09-01",
  );

  assert.equal(unavailable.availability, "closed");
  assert.equal(unavailable.unavailableReason, "quote_unavailable");
  assert.equal(unavailable.ratePlanId, null);
  assert.equal(unavailable.quote, null);
  assert.equal(unavailable.area, null);
  assert.equal(unavailable.bath, null);
  assert.equal(unavailable.station, null);
});

test("reservation request keeps rate plan and the form idempotency key unchanged", () => {
  const first = buildReservationRequestBody("organization-1", draft);
  const retry = buildReservationRequestBody("organization-1", draft);

  assert.equal(first.rate_plan_id, "rate-plan-1");
  assert.equal(first.idempotency_key, "booking-form-1");
  assert.equal(retry.idempotency_key, first.idempotency_key);
  assert.deepEqual(first.guest, {
    name: "홍길동",
    email: "guest@example.com",
    phone: "010-1234-5678",
  });
  assert.equal(first.message, "늦은 입주 예정");
});

test("reservation response preserves server status and monetary snapshot", () => {
  const confirmation = normalizeReservation(
    {
      id: "reservation-1",
      rate_plan_id: "rate-plan-1",
      status: "REQUESTED",
      booked_at: "2026-08-09T02:00:00Z",
      ...apiQuote,
    },
    draft,
  );

  assert.equal(confirmation.reservationId, "reservation-1");
  assert.equal(confirmation.ratePlanId, "rate-plan-1");
  assert.equal(confirmation.status, "REQUESTED");
  assert.equal(confirmation.quote.nights, 9);
  assert.equal(confirmation.quote.accommodationTotalAmount, 970000);
  assert.equal(confirmation.quote.depositAmount, 500000);
  assert.equal(confirmation.quote.totalChargeAmount, 1470000);
});

test("default dates advance from the Seoul calendar day around KST midnight", () => {
  const period = createDefaultStayPeriod(new Date("2026-08-08T16:00:00Z"));
  assert.deepEqual(period, {
    checkIn: "2026-08-10",
    checkOut: "2026-09-09",
  });
  assert.equal(countStayNights(period.checkIn, period.checkOut), 30);
});

test("booking retries reuse a session key only for the same request fingerprint", async () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const { idempotencyKey: _ignored, ...request } = draft;
  const fingerprint = await fingerprintBookingRequest(request);
  const first = getOrCreateBookingIdempotencyKey(
    fingerprint,
    storage,
    () => "stable-key",
  );
  const retry = getOrCreateBookingIdempotencyKey(
    fingerprint,
    storage,
    () => "unexpected-key",
  );
  const changedFingerprint = await fingerprintBookingRequest({
    ...request,
    checkOut: "2026-09-11",
  });
  const changed = getOrCreateBookingIdempotencyKey(
    changedFingerprint,
    storage,
    () => "changed-key",
  );

  assert.equal(first, "stable-key");
  assert.equal(retry, "stable-key");
  assert.equal(changed, "changed-key");
});

test("consumer booking screens do not restore fake monthly or timer semantics", () => {
  const detail = source(
    "app/pages/stays/[buildingSlug]/rooms/[roomTypeSlug].vue",
  );
  const booking = source("app/pages/book/[buildingId]/[roomTypeId].vue");
  const confirmation = source(
    "app/pages/booking/[publicToken]/confirmation.vue",
  );
  const list = source("app/pages/stays/index.vue");
  const search = source(
    "app/features/consumer/stays/components/StaySearch.vue",
  );
  const contract = source("app/adapters/consumer/api-consumer-contract.ts");
  const apiAdapter = source("app/adapters/consumer/api-consumer-adapter.ts");
  const mockAdapter = source("app/adapters/consumer/mock-consumer-adapter.ts");

  for (const view of [detail, booking]) {
    assert.doesNotMatch(view, /stay\.price|stay\.totalPrice|\*\s*2/);
    assert.doesNotMatch(view, /월 이용료|2개월 예시|15\s*\*\s*60/);
    assert.match(view, /StayQuoteBreakdown/);
  }
  assert.doesNotMatch(list, /public-stays\.mock/);
  assert.match(booking, /ratePlanId:\s*selectedStay\.ratePlanId/);
  assert.match(booking, /idempotencyKey/);
  assert.doesNotMatch(confirmation, /`FS-/);
  assert.match(confirmation, /reservationId\.value/);
  assert.match(confirmation, /status === "EXPIRED"/);
  assert.match(list, /loadSequence/);
  assert.match(detail, /loadSequence/);
  assert.match(booking, /loadSequence/);
  assert.match(search, /supportsLocationSearch/);
  assert.doesNotMatch(contract, /district: "Flexible Stay"/);
  assert.match(apiAdapter, /throw new Error\("공개 예약 organization 설정이 필요합니다\."\)/);
  assert.doesNotMatch(apiAdapter, /if \(!this\.organizationId\) return \[\]/);
  assert.match(mockAdapter, /stay\.buildingSlug === criteria\.buildingId/);
  assert.match(mockAdapter, /stay\.roomTypeSlug === criteria\.roomTypeId/);
  assert.match(detail, /v-if="!isApiDataMode"/);
  assert.match(detail, /임의 정보로 채우지 않습니다/);
});
