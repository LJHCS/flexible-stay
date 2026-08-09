import type { BookingAdapter } from "./booking-adapter";
import {
  countStayNights,
  type StayAdapter,
  type StaySearchCriteria,
} from "./stay-adapter";
import type {
  BookingConfirmation,
  BookingDraft,
} from "~/features/consumer/booking/types";
import {
  buildings,
  stays,
} from "~/features/consumer/stays/mocks/public-stays.mock";
import type { Building, Stay, StayQuote } from "~/features/consumer/stays/types";

const quoteForNights = (quote: StayQuote, nights: number): StayQuote => {
  const rentAmount = Math.round((quote.rentAmount / quote.nights) * nights);
  const accommodationTotalAmount =
    rentAmount -
    quote.discountAmount +
    quote.managementFeeAmount +
    quote.utilityAmount +
    quote.cleaningFeeAmount +
    quote.additionalFeeAmount +
    quote.taxAmount;

  return {
    ...quote,
    nights,
    rentAmount,
    accommodationTotalAmount,
    totalChargeAmount: accommodationTotalAmount + quote.depositAmount,
  };
};

export class MockConsumerAdapter implements StayAdapter, BookingAdapter {
  async listStays(criteria: StaySearchCriteria = {}): Promise<readonly Stay[]> {
    const nights =
      criteria.checkIn && criteria.checkOut
        ? countStayNights(criteria.checkIn, criteria.checkOut)
        : null;

    return stays.map((stay) =>
      nights && stay.quote
        ? { ...stay, quote: quoteForNights(stay.quote, nights) }
        : stay,
    ).filter((stay) => {
      const matchesBuilding =
        !criteria.buildingId || stay.buildingSlug === criteria.buildingId;
      const matchesRoomType =
        !criteria.roomTypeId || stay.roomTypeSlug === criteria.roomTypeId;
      const matchesLocation =
        !criteria.location ||
        criteria.location === "서울 전체" ||
        stay.district.includes(criteria.location) ||
        stay.buildingName.includes(criteria.location);
      const matchesGuests = !criteria.guests || stay.capacity >= criteria.guests;
      const matchesAvailability =
        !criteria.availability ||
        criteria.availability === "all" ||
        stay.availability === criteria.availability;

      return (
        matchesBuilding &&
        matchesRoomType &&
        matchesLocation &&
        matchesGuests &&
        matchesAvailability
      );
    });
  }

  async getBuilding(buildingSlug: string): Promise<Building | null> {
    return buildings.find((building) => building.slug === buildingSlug) ?? null;
  }

  async getStay(
    buildingSlug: string,
    roomTypeSlug: string,
  ): Promise<Stay | null> {
    return (
      stays.find(
        (stay) =>
          stay.buildingSlug === buildingSlug &&
          stay.roomTypeSlug === roomTypeSlug,
      ) ?? null
    );
  }

  async createBooking(draft: BookingDraft): Promise<BookingConfirmation> {
    const stay = stays.find(
      (candidate) =>
        candidate.buildingSlug === draft.buildingSlug &&
        candidate.roomTypeSlug === draft.roomTypeSlug &&
        candidate.ratePlanId === draft.ratePlanId,
    );
    if (!stay?.quote || !stay.ratePlanId) {
      throw new Error("예약 가능한 요금제가 없습니다.");
    }

    const reference = globalThis.crypto?.randomUUID?.() ?? String(Date.now());
    return {
      reservationId: `demo-${reference}`,
      organizationId: "demo-organization",
      roomId: `demo-room-${stay.roomTypeSlug}`,
      guestId: `demo-guest-${reference}`,
      ratePlanId: stay.ratePlanId,
      roomScheduleBlockId: `demo-block-${reference}`,
      source: draft.source || "FLEXIBLE_STAY_MARKETPLACE",
      externalReservationId: draft.externalReservationId || null,
      idempotencyKey: draft.idempotencyKey,
      submittedAt: new Date().toISOString(),
      checkedInAt: null,
      checkedOutAt: null,
      cancelledAt: null,
      cancellationReason: null,
      status: "REQUESTED",
      quote: quoteForNights(
        stay.quote,
        countStayNights(draft.checkIn, draft.checkOut),
      ),
    };
  }
}

export const mockConsumerAdapter = new MockConsumerAdapter();
