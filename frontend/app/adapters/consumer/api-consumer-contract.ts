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
  rate_plan_id: string;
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
};

export type AvailabilityItemApiResponse = {
  building_id: string;
  building_name: string;
  room_type_id: string;
  room_type_name: string;
  capacity: number;
  available_room_count: number;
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

  return {
    id: `${item.building_id}:${item.room_type_id}`,
    buildingSlug: item.building_id,
    buildingName: item.building_name,
    district: "위치 정보 미제공",
    roomTypeSlug: item.room_type_id,
    roomTypeName: item.room_type_name,
    tagline: "공개 API가 제공한 기간별 재고와 서버 견적입니다.",
    capacity: item.capacity,
    area: null,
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
    image: "/og.png",
    gallery: ["/og.png"],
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
  },
  rate_plan_id: draft.ratePlanId,
  idempotency_key: draft.idempotencyKey,
  message: draft.guest.message,
});

export const normalizeReservation = (
  response: ReservationApiResponse,
  draft: BookingDraft,
): BookingConfirmation => ({
  reservationId: response.id,
  ratePlanId: response.rate_plan_id,
  submittedAt: response.booked_at,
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
