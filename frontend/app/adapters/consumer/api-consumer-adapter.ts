import type { BookingAdapter } from "./booking-adapter";
import type { AuthTokenProvider } from "~/adapters/operator/api-operator-adapter";
import {
  buildReservationRequestBody,
  normalizeAvailabilityItem,
  normalizeReservation,
  type AvailabilityItemApiResponse,
  type ReservationApiResponse,
} from "./api-consumer-contract";
import {
  createDefaultStayPeriod,
  type StayAdapter,
  type StaySearchCriteria,
} from "./stay-adapter";
import type {
  BookingConfirmation,
  BookingDraft,
} from "~/features/consumer/booking/types";
import type {
  Building,
  Stay,
} from "~/features/consumer/stays/types";

type AvailabilityApiResponse = {
  organization_id: string;
  check_in_date: string;
  check_out_date: string;
  guests: number;
  results: AvailabilityItemApiResponse[];
};

export class ApiConsumerAdapter implements StayAdapter, BookingAdapter {
  constructor(
    private readonly apiBaseUrl: string,
    private readonly organizationId: string,
    private readonly authTokenProvider?: AuthTokenProvider,
  ) {}

  async listStays(criteria: StaySearchCriteria = {}): Promise<readonly Stay[]> {
    if (!this.organizationId) {
      throw new Error("공개 예약 organization 설정이 필요합니다.");
    }

    const defaultPeriod = createDefaultStayPeriod();
    const checkIn = criteria.checkIn ?? defaultPeriod.checkIn;
    const checkOut = criteria.checkOut ?? defaultPeriod.checkOut;
    const guests = criteria.guests ?? 1;
    const response = await $fetch<AvailabilityApiResponse>(
      `${this.apiBaseUrl}/public/availability`,
      {
        query: {
          organization_id: this.organizationId,
          check_in_date: checkIn,
          check_out_date: checkOut,
          guests,
          building_id: criteria.buildingId,
          room_type_id: criteria.roomTypeId,
        },
      },
    );

    return response.results
      .map((item) => normalizeAvailabilityItem(item, checkIn))
      .filter(
        (stay) =>
          !criteria.availability ||
          criteria.availability === "all" ||
          stay.availability === criteria.availability,
      );
  }

  async getBuilding(buildingSlug: string): Promise<Building | null> {
    const stays = await this.listStays({ buildingId: buildingSlug });
    const first = stays[0];
    if (!first) return null;
    return {
      slug: first.buildingSlug,
      name: first.buildingName,
      district: first.district,
      tagline: first.tagline,
      story: "현재 공개 API에서는 위치·편의시설·상세 운영 정책을 제공하지 않습니다.",
      hero: first.image,
      images: first.gallery,
      nearby: [],
      amenities: [],
    };
  }

  async getStay(buildingSlug: string, roomTypeSlug: string): Promise<Stay | null> {
    const stays = await this.listStays({
      buildingId: buildingSlug,
      roomTypeId: roomTypeSlug,
    });
    return stays[0] ?? null;
  }

  async createBooking(draft: BookingDraft): Promise<BookingConfirmation> {
    if (!this.organizationId) {
      throw new Error("공개 예약 organization 설정이 필요합니다.");
    }
    if (!draft.ratePlanId) {
      throw new Error("예약 가능한 요금제가 없습니다.");
    }

    const response = await $fetch<ReservationApiResponse>(
      `${this.apiBaseUrl}/public/reservation-requests`,
      {
        method: "POST",
        credentials: "include",
        headers: this.authTokenProvider?.getAccessToken()
          ? { Authorization: `Bearer ${this.authTokenProvider.getAccessToken()}` }
          : undefined,
        body: buildReservationRequestBody(this.organizationId, draft),
      },
    );

    return normalizeReservation(response, draft);
  }
}
