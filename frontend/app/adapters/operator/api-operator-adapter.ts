import type { OperatorReservationAdapter } from "./reservation-adapter";
import type {
  CreateInitialInventoryInput,
  CreateInitialInventoryResult,
  OperatorPropertyAdapter,
  OperatorPropertySummary,
} from "./property-adapter";
import type {
  CreateOperatorReservationInput,
  OperatorReservationStatus,
  OperatorReservationSummary,
} from "~/features/operator/reservations/types";

type BuildingApiResponse = {
  id: string;
  name: string;
  neighborhood?: string | null;
  location?: { region?: string } | null;
  address: string;
  status: string;
};

type RoomApiResponse = {
  id: string;
  building_id: string;
  room_type_id: string;
  room_number: string;
  floor: string | null;
  status: string;
  is_published: boolean;
};

type InitialInventoryApiResponse = {
  building: BuildingApiResponse;
  room_types: Array<{ id: string; name: string }>;
  rooms: RoomApiResponse[];
  room_count: number;
};

type ReservationRequestApiResponse = {
  id: string;
  guest_name: string;
  room_number: string;
  room_type_name: string;
  check_in_date: string;
  check_out_date: string;
  status: OperatorReservationStatus;
};

export class ApiOperatorAdapter
  implements OperatorPropertyAdapter, OperatorReservationAdapter
{
  constructor(
    private readonly apiBaseUrl: string,
    private readonly organizationId: string,
  ) {}

  async listProperties(workspaceSlug: string): Promise<readonly OperatorPropertySummary[]> {
    if (!this.organizationId) return [];
    const buildings = await $fetch<BuildingApiResponse[]>(
      `${this.apiBaseUrl}/admin/organizations/${this.organizationId}/buildings`,
    );
    return Promise.all(
      buildings.map(async (building) => {
        const rooms = await $fetch<RoomApiResponse[]>(
          `${this.apiBaseUrl}/admin/organizations/${this.organizationId}/buildings/${building.id}/rooms`,
        );
        return this.toPropertySummary(workspaceSlug, building, rooms.length);
      }),
    );
  }

  async getProperty(
    workspaceSlug: string,
    propertyId: string,
  ): Promise<OperatorPropertySummary | null> {
    const properties = await this.listProperties(workspaceSlug);
    return properties.find((property) => property.id === propertyId) ?? null;
  }

  async createInitialInventory(
    input: CreateInitialInventoryInput,
  ): Promise<CreateInitialInventoryResult> {
    if (!this.organizationId) {
      throw new Error("Organization ID is required for API mode");
    }

    const response = await $fetch<InitialInventoryApiResponse>(
      `${this.apiBaseUrl}/admin/organizations/${this.organizationId}/catalog/initial-setup`,
      {
        method: "POST",
        body: {
          building: {
            name: input.building.name,
            region: input.building.region,
            address: input.building.address,
            timezone: input.building.timezone,
            status: "ACTIVE",
          },
          room_types: input.roomTypes.map((roomType) => ({
            name: roomType.name,
            capacity: roomType.capacity,
            area: roomType.area,
            room_info: {
              initial_registration: true,
              registered_room_count: roomType.rooms.length,
            },
            rate_plan:
              roomType.baseDailyRent && roomType.baseDailyRent > 0
                ? {
                    name: "Default",
                    base_daily_rent: roomType.baseDailyRent,
                    default_deposit: 0,
                    default_cleaning_fee: 0,
                    status: "ACTIVE",
                  }
                : null,
            rooms: roomType.rooms.map((room) => ({
              room_number: room.roomNumber,
              floor: room.floor || null,
              status: "AVAILABLE",
              is_published: room.isPublished,
            })),
          })),
        },
      },
    );

    return {
      building: this.toPropertySummary(
        input.workspaceSlug,
        response.building,
        response.room_count,
      ),
      roomTypeCount: response.room_types.length,
      roomCount: response.room_count,
    };
  }

  async listReservations(
    workspaceSlug: string,
  ): Promise<readonly OperatorReservationSummary[]> {
    if (!this.organizationId) return [];
    const reservations = await $fetch<ReservationRequestApiResponse[]>(
      `${this.apiBaseUrl}/admin/organizations/${this.organizationId}/reservation-requests`,
      {
        query: { reservation_status: "" },
      },
    );
    return reservations.map((reservation) =>
      this.toReservationSummary(workspaceSlug, reservation),
    );
  }

  async getReservation(
    workspaceSlug: string,
    reservationId: string,
  ): Promise<OperatorReservationSummary | null> {
    const reservations = await this.listReservations(workspaceSlug);
    return reservations.find((reservation) => reservation.id === reservationId) ?? null;
  }

  async createReservation(
    input: CreateOperatorReservationInput,
  ): Promise<OperatorReservationSummary> {
    return {
      ...input,
      id: `manual-${Date.now()}`,
      status: "CONFIRMED",
    };
  }

  async approveReservation(
    workspaceSlug: string,
    reservationId: string,
  ): Promise<OperatorReservationSummary> {
    const reservation = await $fetch<ReservationRequestApiResponse>(
      `${this.apiBaseUrl}/admin/organizations/${this.organizationId}/reservations/${reservationId}/approve`,
      {
        method: "POST",
        body: {},
      },
    );
    return this.toReservationSummary(workspaceSlug, reservation);
  }

  private toReservationSummary(
    workspaceSlug: string,
    reservation: ReservationRequestApiResponse,
  ): OperatorReservationSummary {
    return {
      id: reservation.id,
      workspaceSlug,
      guestName: reservation.guest_name,
      roomName: `${reservation.room_type_name} ${reservation.room_number}`,
      checkIn: reservation.check_in_date,
      checkOut: reservation.check_out_date,
      status: reservation.status,
    };
  }

  private toPropertyStatus(status: string): OperatorPropertySummary["status"] {
    if (status === "ACTIVE" || status === "DRAFT" || status === "PAUSED") {
      return status;
    }
    return "DRAFT";
  }

  private toPropertySummary(
    workspaceSlug: string,
    building: BuildingApiResponse,
    roomCount: number,
  ): OperatorPropertySummary {
    return {
      id: building.id,
      workspaceSlug,
      name: building.name,
      region: building.neighborhood ?? building.location?.region ?? "",
      address: building.address,
      roomCount,
      status: this.toPropertyStatus(building.status),
    };
  }
}
