import type { BookingAdapter } from "./booking-adapter";
import type { StayAdapter, StaySearchCriteria } from "./stay-adapter";
import type {
  BookingConfirmation,
  BookingDraft,
} from "~/features/consumer/booking/types";
import type { Building, Stay, StayAvailability } from "~/features/consumer/stays/types";

type AvailabilityApiResponse = {
  organization_id: string;
  check_in_date: string;
  check_out_date: string;
  guests: number;
  results: Array<{
    building_id: string;
    building_name: string;
    room_type_id: string;
    room_type_name: string;
    capacity: number;
    available_room_count: number;
    rate_plan_id: string | null;
    quote: {
      rent_amount: string;
      total_charge_amount: string;
    } | null;
  }>;
};

type ReservationApiResponse = {
  id: string;
  status: string;
  booked_at: string;
};

const defaultImage = "/og.png";

export class ApiConsumerAdapter implements StayAdapter, BookingAdapter {
  constructor(
    private readonly apiBaseUrl: string,
    private readonly organizationId: string,
  ) {}

  async listStays(criteria: StaySearchCriteria = {}): Promise<readonly Stay[]> {
    if (!this.organizationId) return [];

    const checkIn = criteria.checkIn ?? "2026-08-03";
    const checkOut = criteria.checkOut ?? "2026-10-03";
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
      .map((item) => this.toStay(item, checkIn))
      .filter((stay) => {
        if (!criteria.location || criteria.location === "서울 전체") return true;
        return (
          stay.district.includes(criteria.location) ||
          stay.buildingName.includes(criteria.location)
        );
      })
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
      story: "Flexible Stay 운영 건물입니다.",
      hero: first.image,
      images: first.gallery,
      nearby: [],
      amenities: first.features,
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
    const response = await $fetch<ReservationApiResponse>(
      `${this.apiBaseUrl}/public/reservation-requests`,
      {
        method: "POST",
        body: {
          organization_id: this.organizationId,
          room_type_id: draft.roomTypeSlug,
          check_in_date: draft.checkIn,
          check_out_date: draft.checkOut,
          guests: draft.guests,
          guest: draft.guest,
          idempotency_key: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`,
          message: draft.guest.message,
        },
      },
    );

    return {
      publicToken: response.id,
      submittedAt: response.booked_at,
      status: "preview",
    };
  }

  private toStay(
    item: AvailabilityApiResponse["results"][number],
    checkIn: string,
  ): Stay {
    const availability: StayAvailability =
      item.available_room_count <= 0
        ? "closed"
        : item.available_room_count <= 2
          ? "low"
          : "available";
    const rent = Number(item.quote?.rent_amount ?? 0);
    const total = Number(item.quote?.total_charge_amount ?? rent);

    return {
      id: `${item.building_id}:${item.room_type_id}`,
      buildingSlug: item.building_id,
      buildingName: item.building_name,
      district: "Flexible Stay",
      roomTypeSlug: item.room_type_id,
      roomTypeName: item.room_type_name,
      tagline: "선택한 일정에 예약 가능한 객실 타입입니다.",
      capacity: item.capacity,
      area: 0,
      bath: "전용 욕실",
      station: "",
      price: rent,
      totalPrice: total,
      availableFrom: checkIn,
      availability,
      image: defaultImage,
      gallery: [defaultImage],
      features: [`예약 가능 객실 ${item.available_room_count}실`],
    };
  }
}
