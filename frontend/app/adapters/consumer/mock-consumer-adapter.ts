import type { BookingAdapter } from "./booking-adapter";
import type { StayAdapter, StaySearchCriteria } from "./stay-adapter";
import type {
  BookingConfirmation,
  BookingDraft,
} from "~/features/consumer/booking/types";
import {
  buildings,
  stays,
} from "~/features/consumer/stays/mocks/public-stays.mock";
import type { Building, Stay } from "~/features/consumer/stays/types";

export class MockConsumerAdapter implements StayAdapter, BookingAdapter {
  async listStays(criteria: StaySearchCriteria = {}): Promise<readonly Stay[]> {
    return stays.filter((stay) => {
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

      return matchesLocation && matchesGuests && matchesAvailability;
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

  async createBooking(_draft: BookingDraft): Promise<BookingConfirmation> {
    return {
      publicToken: `demo-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`,
      submittedAt: new Date().toISOString(),
      status: "preview",
    };
  }
}

export const mockConsumerAdapter = new MockConsumerAdapter();
