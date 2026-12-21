import type {
  BookingConfirmation,
  BookingDraft,
} from "~/features/consumer/booking/types";
import type {
  Stay,
  StayAvailability,
  StayQuote,
  StayUnavailableReason,
} from "~/features/consumer/stays/types";

export type MoneyBreakdownApiResponse = {
  nights: number;
  rent_amount: string;
  discount_amount: string;
  management_fee_amount: string;
  utility_amount: string;
  cleaning_fee_amount: string;
  additional_fee_amount: string;
  tax_amount: string;
  deposit_amount: string;
  accommodation_total_amount: string;
  total_charge_amount: string;
  currency: string;
};

export type ReservationApiResponse = {
  id: string;
  organization_id: string;
  room_id: string;
  guest_id: string;
  rate_plan_id: string;
  room_schedule_block_id: string | null;
  source: string;
  external_reservation_id: string | null;
  idempotency_key: string | null;
  checked_in_at: string | null;
  checked_out_at: string | null;
  status: string;
  rent_amount: string;
  discount_amount: string;
  management_fee_amount: string;
  utility_amount: string;
  cleaning_fee_amount: string;
  additional_fee_amount: string;
  tax_amount: string;
  deposit_amount: string;
  accommodation_total_amount: string;
  total_charge_amount: string;
  currency: string;
  booked_at: string;
  cancelled_at: string | null;
  cancellation_reason: string | null;
};

export type AvailabilityRoomApiResponse = {
  room_id: string;
  room_number: string;
  floor: string | null;
};

export type AvailabilityItemApiResponse = {
  neighborhood?: string | null;
  overview?: string | null;
  overview_image?: string | null;
  area?: number | null;
  check_in_time?: string | null;
  check_out_time?: string | null;
  building_id: string;
  building_name: string;
  room_type_id: string;
  room_type_name: string;
  capacity: number;
  available_room_count: number;
  rooms: AvailabilityRoomApiResponse[];
  rate_plan_id: string | null;
  quote: MoneyBreakdownApiResponse | null;
};

const parseAmount = (value: string, field: string): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new TypeError(`Invalid money value for ${field}.`);
  }
  return parsed;
};

const countNights = (checkIn: string, checkOut: string): number => {
  const checkInAt = Date.parse(`${checkIn}T00:00:00Z`);
  const checkOutAt = Date.parse(`${checkOut}T00:00:00Z`);
  const nights = (checkOutAt - checkInAt) / 86_400_000;
  if (!Number.isInteger(nights) || nights <= 0) {
    throw new RangeError("Check-out must be after check-in.");
  }
  return nights;
};

export const normalizeMoneyBreakdown = (
  value: MoneyBreakdownApiResponse,
): StayQuote => ({
  nights: value.nights,
  rentAmount: parseAmount(value.rent_amount, "rent_amount"),
  discountAmount: parseAmount(value.discount_amount, "discount_amount"),
  managementFeeAmount: parseAmount(
    value.management_fee_amount,
    "management_fee_amount",
  ),
  utilityAmount: parseAmount(value.utility_amount, "utility_amount"),
  cleaningFeeAmount: parseAmount(
    value.cleaning_fee_amount,
    "cleaning_fee_amount",
  ),
  additionalFeeAmount: parseAmount(
    value.additional_fee_amount,
    "additional_fee_amount",
  ),
  taxAmount: parseAmount(value.tax_amount, "tax_amount"),
  depositAmount: parseAmount(value.deposit_amount, "deposit_amount"),
  accommodationTotalAmount: parseAmount(
    value.accommodation_total_amount,
    "accommodation_total_amount",
  ),
  totalChargeAmount: parseAmount(
    value.total_charge_amount,
    "total_charge_amount",
  ),
  currency: value.currency,
});

export const normalizeAvailabilityItem = (
  item: AvailabilityItemApiResponse,
  checkIn: string,
): Stay => {
  if (item.available_room_count !== item.rooms.length) {
    throw new TypeError(
      `Availability room count mismatch for room type ${item.room_type_id}.`,
    );
  }
  const unavailableReason: StayUnavailableReason | null =
    item.available_room_count <= 0
      ? "sold_out"
      : !item.rate_plan_id || !item.quote
        ? "quote_unavailable"
        : null;
  const availability: StayAvailability = unavailableReason
    ? "closed"
    : item.available_room_count <= 2
      ? "low"
      : "available";

  const image = item.overview_image?.startsWith("https://") ? item.overview_image : "/og.png";
  return {
    id: `${item.building_id}:${item.room_type_id}`,
    buildingSlug: item.building_id,
    buildingName: item.building_name,
    district: item.neighborhood || item.building_name,
    roomTypeSlug: item.room_type_id,
    roomTypeName: item.room_type_name,
    tagline: item.overview || item.building_name,
    checkInTime: item.check_in_time ?? undefined,
    checkOutTime: item.check_out_time ?? undefined,
    capacity: item.capacity,
    area: item.area ?? null,
    bath: null,
    station: null,
    availableRoomCount: item.available_room_count,
    ratePlanId: unavailableReason ? null : item.rate_plan_id,
    quote:
      unavailableReason || !item.quote
        ? null
        : normalizeMoneyBreakdown(item.quote),
    availableFrom: checkIn,
    availability,
    unavailableReason,
    image,
    gallery: [image],
    features: [`예약 가능 객실 ${item.available_room_count}실`],
  };
};

export const buildReservationRequestBody = (
  organizationId: string,
  draft: BookingDraft,
) => ({
  organization_id: organizationId,
  room_type_id: draft.roomTypeSlug,
  check_in_date: draft.checkIn,
  check_out_date: draft.checkOut,
  guests: draft.guests,
  guest: {
    name: draft.guest.name,
    email: draft.guest.email,
    phone: draft.guest.phone,
    nationality: draft.guest.nationality?.trim() || null,
    date_of_birth: draft.guest.dateOfBirth || null,
  },
  rate_plan_id: draft.ratePlanId,
  source: draft.source?.trim() || "FLEXIBLE_STAY_MARKETPLACE",
  external_reservation_id: draft.externalReservationId?.trim() || null,
  idempotency_key: draft.idempotencyKey,
  message: draft.guest.message?.trim() || null,
});

export const normalizeReservation = (
  response: ReservationApiResponse,
  draft: BookingDraft,
): BookingConfirmation => ({
  reservationId: response.id,
  organizationId: response.organization_id,
  roomId: response.room_id,
  guestId: response.guest_id,
  ratePlanId: response.rate_plan_id,
  roomScheduleBlockId: response.room_schedule_block_id,
  source: response.source,
  externalReservationId: response.external_reservation_id,
  idempotencyKey: response.idempotency_key,
  submittedAt: response.booked_at,
  checkedInAt: response.checked_in_at,
  checkedOutAt: response.checked_out_at,
  cancelledAt: response.cancelled_at,
  cancellationReason: response.cancellation_reason,
  status: response.status,
  quote: normalizeMoneyBreakdown({
    nights: countNights(draft.checkIn, draft.checkOut),
    rent_amount: response.rent_amount,
    discount_amount: response.discount_amount,
    management_fee_amount: response.management_fee_amount,
    utility_amount: response.utility_amount,
    cleaning_fee_amount: response.cleaning_fee_amount,
    additional_fee_amount: response.additional_fee_amount,
    tax_amount: response.tax_amount,
    deposit_amount: response.deposit_amount,
    accommodation_total_amount: response.accommodation_total_amount,
    total_charge_amount: response.total_charge_amount,
    currency: response.currency,
  }),
});
