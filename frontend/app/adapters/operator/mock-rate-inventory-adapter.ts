import { mockOperatorAdapter } from "./mock-operator-adapter.ts";
import {
  roomOperationsCalendarItems,
} from "../../features/operator/rooms/mocks/room-operations.mock.ts";
import type { OperatorRatePlan, OperatorRoom } from "./property-adapter";
import type {
  GetRateInventoryOptions,
  OperatorRateInventoryAdapter,
  RateInventoryQuote,
  RateInventoryRatePlan,
} from "./rate-inventory-adapter";
import {
  rateInventoryNights,
  unavailableReason,
  validateRateInventoryOptions,
} from "./rate-inventory-adapter.ts";

const BOOKABLE_ROOM_STATUSES = new Set(["AVAILABLE", "ACTIVE", "PUBLISHED"]);
const ACTIVE_RATE_PLAN_STATUSES = new Set(["ACTIVE", "PUBLISHED"]);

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
  const rentAmount = ratePlan.baseDailyRent * nights;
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
}

export const mockRateInventoryAdapter = new MockRateInventoryAdapter();
