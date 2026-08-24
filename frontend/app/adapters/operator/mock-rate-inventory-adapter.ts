import { mockOperatorAdapter } from "./mock-operator-adapter.ts";
import {
  roomOperationsCalendarItems,
} from "../../features/operator/rooms/mocks/room-operations.mock.ts";
import type { OperatorRatePlan, OperatorRoom } from "./property-adapter";
import type {
  GetRateInventoryOptions,
  OperatorRateInventoryAdapter,
  RateInventoryCalendarDay,
  RateInventoryQuote,
  RateInventoryRatePlan,
  UpsertRateCalendarDayInput,
} from "./rate-inventory-adapter";
import {
  rateInventoryNights,
  unavailableReason,
  validateRateInventoryOptions,
} from "./rate-inventory-adapter.ts";

const BOOKABLE_ROOM_STATUSES = new Set(["AVAILABLE", "ACTIVE", "PUBLISHED"]);
const ACTIVE_RATE_PLAN_STATUSES = new Set(["ACTIVE", "PUBLISHED"]);
const calendarDayOverrides = new Map<string, RateInventoryCalendarDay>();

function calendarDayKey(ratePlanId: string, date: string) {
  return `${ratePlanId}:${date}`;
}

function stayDates(options: GetRateInventoryOptions) {
  const dates: string[] = [];
  const cursor = new Date(`${options.checkInDate}T00:00:00Z`);
  const end = new Date(`${options.checkOutDate}T00:00:00Z`);
  while (cursor < end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

function applicableRatePlan(
  ratePlan: OperatorRatePlan,
  options: GetRateInventoryOptions,
) {
  return (
    ACTIVE_RATE_PLAN_STATUSES.has(ratePlan.status.toUpperCase()) &&
    (!ratePlan.validFrom || ratePlan.validFrom <= options.checkInDate) &&
    (!ratePlan.validTo || ratePlan.validTo >= options.checkOutDate)
  );
}

function toRatePlan(ratePlan: OperatorRatePlan): RateInventoryRatePlan {
  return {
    id: ratePlan.id,
    roomTypeId: ratePlan.roomTypeId,
    name: ratePlan.name,
    baseDailyRent: ratePlan.baseDailyRent,
    defaultDeposit: ratePlan.defaultDeposit,
    defaultCleaningFee: ratePlan.defaultCleaningFee,
    defaultCheckInTime: ratePlan.defaultCheckInTime,
    defaultCheckOutTime: ratePlan.defaultCheckOutTime,
    status: ratePlan.status,
    validFrom: ratePlan.validFrom,
    validTo: ratePlan.validTo,
  };
}

function isSalesEnabled(room: OperatorRoom) {
  return room.isPublished && BOOKABLE_ROOM_STATUSES.has(room.status.toUpperCase());
}

function isManagedPhysicalRoom(room: OperatorRoom) {
  return room.status.toUpperCase() !== "RETIRED";
}

function isAvailableForWholePeriod(
  room: OperatorRoom,
  options: GetRateInventoryOptions,
) {
  if (!isSalesEnabled(room)) return false;
  return !roomOperationsCalendarItems.some(
    (item) =>
      item.roomId === room.id &&
      item.startAt < options.checkOutDate &&
      item.endAt > options.checkInDate,
  );
}

function quoteFor(
  ratePlan: OperatorRatePlan,
  options: GetRateInventoryOptions,
): RateInventoryQuote {
  const nights = rateInventoryNights(options.checkInDate, options.checkOutDate);
  const rentAmount = stayDates(options).reduce((sum, date) => {
    const override = calendarDayOverrides.get(calendarDayKey(ratePlan.id, date));
    return sum + (override?.dailyRentOverride ?? ratePlan.baseDailyRent);
  }, 0);
  const accommodationTotalAmount = rentAmount + ratePlan.defaultCleaningFee;
  return {
    nights,
    rentAmount,
    discountAmount: 0,
    managementFeeAmount: 0,
    utilityAmount: 0,
    cleaningFeeAmount: ratePlan.defaultCleaningFee,
    additionalFeeAmount: 0,
    taxAmount: 0,
    depositAmount: ratePlan.defaultDeposit,
    accommodationTotalAmount,
    totalChargeAmount: accommodationTotalAmount + ratePlan.defaultDeposit,
    currency: "KRW",
  };
}

export class MockRateInventoryAdapter implements OperatorRateInventoryAdapter {
  async getRateInventory(
    workspaceSlug: string,
    options: GetRateInventoryOptions,
  ) {
    validateRateInventoryOptions(options);
    const [building, roomTypes, rooms] = await Promise.all([
      mockOperatorAdapter.getProperty(workspaceSlug, options.buildingId),
      mockOperatorAdapter.listRoomTypes(workspaceSlug, options.buildingId),
      mockOperatorAdapter.listRooms(workspaceSlug, options.buildingId),
    ]);
    if (!building) throw new Error("Building not found.");

    return {
      building: {
        id: building.id,
        name: building.name,
        timezone: building.timezone,
      },
      checkInDate: options.checkInDate,
      checkOutDate: options.checkOutDate,
      guests: options.guests,
      items: roomTypes.map((roomType) => {
        const catalogRooms = rooms.filter(
          (room) => room.roomTypeId === roomType.id,
        );
        const physicalRooms = catalogRooms.filter(isManagedPhysicalRoom);
        const salesEnabledRoomCount = physicalRooms.filter(isSalesEnabled).length;
        const capacityEligible = roomType.capacity >= options.guests;
        const availablePhysicalRooms = capacityEligible
          ? physicalRooms.filter((room) =>
              isAvailableForWholePeriod(room, options),
            )
          : [];
        const availableRoomCount = availablePhysicalRooms.length;
        const rawRatePlan =
          roomType.ratePlans.find((ratePlan) =>
            applicableRatePlan(ratePlan, options),
          ) ?? null;
        const defaultRatePlan = rawRatePlan ? toRatePlan(rawRatePlan) : null;
        const quote =
          rawRatePlan && capacityEligible && availableRoomCount > 0
            ? quoteFor(rawRatePlan, options)
            : null;

        return {
          roomTypeId: roomType.id,
          roomTypeName: roomType.name,
          capacity: roomType.capacity,
          ratePlanId: defaultRatePlan?.id ?? null,
          baseDailyRent: defaultRatePlan?.baseDailyRent ?? null,
          defaultRatePlan,
          physicalRoomCount: physicalRooms.length,
          salesEnabledRoomCount,
          availableRoomCount,
          availableRooms: availablePhysicalRooms.map((room) => ({
            id: room.id,
            roomNumber: room.roomNumber,
            floor: room.floor?.trim() || null,
          })),
          quote,
          availabilityReason: unavailableReason({
            physicalRoomCount: physicalRooms.length,
            salesEnabledRoomCount,
            capacity: roomType.capacity,
            guests: options.guests,
            availableRoomCount,
            hasQuote: Boolean(quote && defaultRatePlan),
          }),
        };
      }),
    };
  }

  async upsertRateCalendarDay(
    input: UpsertRateCalendarDayInput,
  ): Promise<RateInventoryCalendarDay> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      throw new Error("date must be a valid YYYY-MM-DD date.");
    }
    const key = calendarDayKey(input.ratePlanId, input.date);
    const existing = calendarDayOverrides.get(key);
    const calendarDay: RateInventoryCalendarDay = {
      id: existing?.id ?? `calendar-day-${Date.now()}`,
      ratePlanId: input.ratePlanId,
      date: input.date,
      dailyRentOverride: input.dailyRentOverride,
      name: input.name ?? null,
      status: input.status ?? "ACTIVE",
    };
    calendarDayOverrides.set(key, calendarDay);
    return { ...calendarDay };
  }
}

export const mockRateInventoryAdapter = new MockRateInventoryAdapter();
