export type GetRateInventoryOptions = {
  buildingId: string;
  checkInDate: string;
  checkOutDate: string;
  guests: number;
};

export type RateInventoryBuilding = {
  id: string;
  name: string;
  timezone: string;
};

export type RateInventoryRatePlan = {
  id: string;
  roomTypeId: string;
  name: string;
  baseDailyRent: number;
  defaultDeposit: number;
  defaultCleaningFee: number;
  defaultCheckInTime: string | null;
  defaultCheckOutTime: string | null;
  status: string;
  validFrom: string | null;
  validTo: string | null;
};

export type RateInventoryQuote = {
  nights: number;
  rentAmount: number;
  discountAmount: number;
  managementFeeAmount: number;
  utilityAmount: number;
  cleaningFeeAmount: number;
  additionalFeeAmount: number;
  taxAmount: number;
  depositAmount: number;
  accommodationTotalAmount: number;
  totalChargeAmount: number;
  currency: string;
};

export type RateInventoryAvailabilityReasonCode =
  | "NO_PHYSICAL_ROOMS"
  | "NO_SALES_ENABLED_ROOMS"
  | "GUEST_CAPACITY_EXCEEDED"
  | "NO_WHOLE_PERIOD_AVAILABILITY"
  | "NO_ACTIVE_RATE_PLAN";

export type RateInventoryAvailabilityReason = {
  code: RateInventoryAvailabilityReasonCode;
  message: string;
};

/**
 * Operator-only projection of the physical rooms returned by public availability.
 * Consumer surfaces must use availableRoomCount and must not render these IDs or
 * room numbers.
 */
export type RateInventoryAvailableRoom = {
  id: string;
  roomNumber: string;
  floor: string | null;
};

export type RateInventoryItem = {
  roomTypeId: string;
  roomTypeName: string;
  capacity: number;
  ratePlanId: string | null;
  baseDailyRent: number | null;
  defaultRatePlan: RateInventoryRatePlan | null;
  physicalRoomCount: number;
  salesEnabledRoomCount: number;
  /** Number of rooms available for the entire [checkInDate, checkOutDate) range. */
  availableRoomCount: number;
  /** Exact physical rooms returned by the backend for operator drill-down. */
  availableRooms: readonly RateInventoryAvailableRoom[];
  quote: RateInventoryQuote | null;
  /** Null only when at least one room is available and the backend returned a quote. */
  availabilityReason: RateInventoryAvailabilityReason | null;
};

export type RateInventorySnapshot = {
  building: RateInventoryBuilding;
  checkInDate: string;
  checkOutDate: string;
  guests: number;
  items: readonly RateInventoryItem[];
};

export type RateInventoryCalendarDay = {
  id: string;
  ratePlanId: string;
  date: string;
  dailyRentOverride: number | null;
  name: string | null;
  status: string;
};

export type UpsertRateCalendarDayInput = {
  workspaceSlug: string;
  ratePlanId: string;
  date: string;
  dailyRentOverride: number | null;
  name?: string | null;
  status?: string;
};

export interface OperatorRateInventoryAdapter {
  getRateInventory(
    workspaceSlug: string,
    options: GetRateInventoryOptions,
  ): Promise<RateInventorySnapshot>;
  upsertRateCalendarDay(
    input: UpsertRateCalendarDayInput,
  ): Promise<RateInventoryCalendarDay>;
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isIsoDate(value: string) {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateRateInventoryOptions(options: GetRateInventoryOptions) {
  if (!options.buildingId.trim()) {
    throw new Error("buildingId is required.");
  }
  if (!isIsoDate(options.checkInDate) || !isIsoDate(options.checkOutDate)) {
    throw new Error("checkInDate and checkOutDate must be valid YYYY-MM-DD dates.");
  }
  if (options.checkInDate >= options.checkOutDate) {
    throw new Error("checkOutDate must be later than checkInDate.");
  }
  if (!Number.isInteger(options.guests) || options.guests < 1) {
    throw new Error("guests must be a positive integer.");
  }
}

export function rateInventoryNights(checkInDate: string, checkOutDate: string) {
  return Math.round(
    (Date.parse(`${checkOutDate}T00:00:00Z`) -
      Date.parse(`${checkInDate}T00:00:00Z`)) /
      86_400_000,
  );
}

export function unavailableReason(input: {
  physicalRoomCount: number;
  salesEnabledRoomCount: number;
  capacity: number;
  guests: number;
  availableRoomCount: number;
  hasQuote: boolean;
}): RateInventoryAvailabilityReason | null {
  if (input.physicalRoomCount === 0) {
    return {
      code: "NO_PHYSICAL_ROOMS",
      message: "등록된 실물 객실이 없습니다.",
    };
  }
  if (input.salesEnabledRoomCount === 0) {
    return {
      code: "NO_SALES_ENABLED_ROOMS",
      message: "현재 판매 가능한 상태의 객실이 없습니다.",
    };
  }
  if (input.capacity < input.guests) {
    return {
      code: "GUEST_CAPACITY_EXCEEDED",
      message: "선택한 인원이 객실 타입의 수용 인원을 초과합니다.",
    };
  }
  if (input.availableRoomCount === 0) {
    return {
      code: "NO_WHOLE_PERIOD_AVAILABILITY",
      message: "선택한 전체 기간 동안 연속으로 이용 가능한 객실이 없습니다.",
    };
  }
  if (!input.hasQuote) {
    return {
      code: "NO_ACTIVE_RATE_PLAN",
      message: "선택한 기간에 적용할 활성 요금제가 없습니다.",
    };
  }
  return null;
}
