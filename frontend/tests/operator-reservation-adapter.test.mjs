import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (path) => readFileSync(join(root, path), "utf8");

test("operator reservation summaries preserve the complete backend snapshot", () => {
  const types = source("app/features/operator/reservations/types.ts");
  const api = source("app/adapters/operator/api-operator-adapter.ts");

  for (const status of ["CHECKED_IN", "CHECKED_OUT", "NO_SHOW"]) {
    assert.match(types, new RegExp(`"${status}"`));
  }
  for (const derivedStatus of [
    "CHECK_IN_DUE",
    "IN_HOUSE",
    "CHECK_OUT_DUE",
    "COMPLETED",
  ]) {
    assert.doesNotMatch(types, new RegExp(`"${derivedStatus}"`));
  }

  for (const field of [
    "organizationId",
    "roomId",
    "guestId",
    "ratePlanId",
    "roomScheduleBlockId",
    "source",
    "externalReservationId",
    "idempotencyKey",
    "checkedInAt",
    "checkedOutAt",
    "rentAmount",
    "discountAmount",
    "managementFeeAmount",
    "utilityAmount",
    "cleaningFeeAmount",
    "additionalFeeAmount",
    "taxAmount",
    "depositAmount",
    "accommodationTotalAmount",
    "totalChargeAmount",
    "currency",
    "bookedAt",
    "cancelledAt",
    "cancellationReason",
  ]) {
    assert.match(types, new RegExp(`\\b${field}\\b`));
    assert.match(api, new RegExp(`${field}:`));
  }
});

test("operator-created reservations use the public REQUESTED contract", () => {
  const api = source("app/adapters/operator/api-operator-adapter.ts");
  const mock = source("app/adapters/operator/mock-operator-adapter.ts");
  const createView = source(
    "app/features/operator/reservations/components/ReservationCreateView.vue",
  );

  assert.match(api, /"\/public\/reservation-requests"/);
  for (const field of [
    "organization_id",
    "room_type_id",
    "check_in_date",
    "check_out_date",
    "guests",
    "guest",
    "rate_plan_id",
    "source",
    "external_reservation_id",
    "idempotency_key",
    "message",
  ]) {
    assert.match(api, new RegExp(`${field}:`));
  }
  assert.doesNotMatch(api, /id: `manual-/);
  assert.match(mock, /status: "REQUESTED"/);
  assert.match(mock, /reservation\.idempotencyKey === input\.idempotencyKey/);
  assert.match(createView, /v-model="form\.nationality"/);
  assert.match(createView, /v-model="form\.dateOfBirth"/);
  assert.match(createView, /v-model="form\.source"/);
  assert.match(createView, /v-model="form\.externalReservationId"/);
  assert.match(createView, /source:\s*form\.source\.trim\(\)/);
  assert.match(
    createView,
    /externalReservationId:\s*form\.externalReservationId\.trim\(\) \|\| null/,
  );
});

test("operator creation result fields remain visible through the list-backed detail view", () => {
  const createView = source(
    "app/features/operator/reservations/components/ReservationCreateView.vue",
  );
  const detailView = source(
    "app/pages/app/w/[workspaceSlug]/reservations/[reservationId].vue",
  );

  assert.match(createView, /created\.id/);
  for (const field of [
    "roomId",
    "guestId",
    "roomScheduleBlockId",
    "source",
    "externalReservationId",
    "bookedAt",
    "checkedInAt",
    "checkedOutAt",
    "totalChargeAmount",
  ]) {
    assert.match(detailView, new RegExp(`reservation\\.${field}`));
  }
});

test("reservation mutations reload the extended list representation", () => {
  const contract = source("app/adapters/operator/reservation-adapter.ts");
  const api = source("app/adapters/operator/api-operator-adapter.ts");

  assert.match(contract, /approveReservation\([\s\S]*?reason\?: string/);
  assert.match(contract, /rejectReservation\([\s\S]*?reason: string/);
  assert.match(contract, /cancelReservation\([\s\S]*?reason: string/);
  assert.match(contract, /checkInReservation\([\s\S]*?reason\?: string/);
  assert.match(contract, /checkOutReservation\([\s\S]*?reason\?: string/);
  assert.match(api, /\/approve`[\s\S]*?body: \{ reason: reason \?\? null \}/);
  assert.match(api, /\/reject`[\s\S]*?body: \{ reason \}/);
  assert.match(api, /\/cancel`[\s\S]*?body: \{ reason \}/);
  assert.match(api, /\/check-in`[\s\S]*?body: \{ reason: reason \?\? null \}/);
  assert.match(api, /\/check-out`[\s\S]*?body: \{ reason: reason \?\? null \}/);
  assert.match(
    api,
    /approveReservation\([\s\S]*?return this\.reloadReservation\(workspaceSlug, reservation\.id\)/,
  );
  assert.match(
    api,
    /rejectReservation\([\s\S]*?return this\.reloadReservation\(workspaceSlug, reservation\.id\)/,
  );
  assert.match(
    api,
    /cancelReservation\([\s\S]*?return this\.reloadReservation\(workspaceSlug, reservation\.id\)/,
  );
  assert.match(
    api,
    /checkInReservation\([\s\S]*?return this\.reloadReservation\(workspaceSlug, reservation\.id\)/,
  );
  assert.match(
    api,
    /checkOutReservation\([\s\S]*?return this\.reloadReservation\(workspaceSlug, reservation\.id\)/,
  );
  assert.match(api, /this\.getReservation\(workspaceSlug, reservationId\)/);
});

test("reservation status filtering and stale HOLD expiration use the backend contract", () => {
  const contract = source("app/adapters/operator/reservation-adapter.ts");
  const types = source("app/features/operator/reservations/types.ts");
  const api = source("app/adapters/operator/api-operator-adapter.ts");
  const mock = source("app/adapters/operator/mock-operator-adapter.ts");
  const listView = source(
    "app/features/operator/reservations/components/ReservationsView.vue",
  );

  assert.match(types, /OperatorReservationListStatus/);
  assert.match(types, /ExpireOperatorReservationHoldsResult/);
  assert.match(contract, /listReservations\([\s\S]*?status\?: OperatorReservationListStatus/);
  assert.match(contract, /expireHolds\([\s\S]*?ExpireOperatorReservationHoldsResult/);

  assert.match(api, /async listReservations\([\s\S]*?status/);
  assert.match(api, /reservation_status:/);
  assert.match(api, /async expireHolds\(/);
  assert.match(api, /\/reservations\/expire-holds/);
  assert.match(api, /expired_count/);
  assert.match(mock, /async expireHolds\(/);

  assert.match(listView, /listReservations\([\s\S]*?status/);
  assert.match(listView, /selectStatus\(option\.value\)/);
  assert.match(listView, /\$operatorAdapter\.expireHolds\(/);
  assert.match(listView, /holdExpirationState === 'confirming'/);
  assert.match(listView, /expiredHoldCount/);
  assert.match(listView, /holdExpirationError/);
});

test("approval actions require and submit an operator reason", () => {
  const listView = source(
    "app/features/operator/reservations/components/ReservationsView.vue",
  );
  const detailView = source(
    "app/pages/app/w/[workspaceSlug]/reservations/[reservationId].vue",
  );

  for (const view of [listView, detailView]) {
    assert.match(view, /approvalReason\.value\.trim\(\)/);
    assert.match(view, /approvalValidationError/);
    assert.match(view, /approveReservation\([\s\S]*?reason/);
    assert.match(view, /v-model="approvalReason"/);
  }
});

test("operator reservation screens use only the available API-backed contract", () => {
  const createView = source(
    "app/features/operator/reservations/components/ReservationCreateView.vue",
  );
  const listView = source(
    "app/features/operator/reservations/components/ReservationsView.vue",
  );
  const detailView = source(
    "app/pages/app/w/[workspaceSlug]/reservations/[reservationId].vue",
  );

  assert.match(createView, /\$rateInventoryAdapter\.getRateInventory/);
  assert.match(createView, /\$operatorAdapter\.createReservation/);
  assert.match(createView, /roomTypeId:/);
  assert.doesNotMatch(createView, /const roomOptions|id: `manual-/);

  assert.match(listView, /operatorRoutes\.reservationNew\(workspaceSlug\)/);
  assert.match(listView, /reservation\.status === 'CONFIRMED'/);
  assert.doesNotMatch(listView, /legacyReservations|reservation-operations\.mock/);

  assert.match(detailView, /\$operatorAdapter\.getReservation/);
  assert.match(detailView, /\$operatorAdapter\.cancelReservation/);
  assert.match(detailView, /\$operatorAdapter\.checkInReservation/);
  assert.match(detailView, /\$operatorAdapter\.checkOutReservation/);
  assert.match(detailView, /고객 연락처와 이메일을 제공하지 않아/);
  assert.match(detailView, /취소·체크인·체크아웃은 이 화면에서 처리합니다/);
  assert.doesNotMatch(detailView, /roomOperationsRooms|guest@example\.com|010-0000/);
});
