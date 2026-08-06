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
import type { IdentitySession } from "~/types/identity";

export type AuthTokenProvider = {
  getAccessToken: () => string | null;
  refresh: () => Promise<IdentitySession | null>;
};

type OperatorApiRequestOptions = {
  method?: "GET" | "POST";
  body?: Record<string, unknown>;
  query?: Record<string, string | number | boolean | undefined>;
};

const getResponseStatus = (error: unknown) => {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
  };
  return candidate.response?.status ?? candidate.statusCode ?? candidate.status;
};

export type OrganizationIdProvider = (
  workspaceSlug: string,
) => string | null;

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
    private readonly authTokenProvider?: AuthTokenProvider,
    private readonly organizationIdProvider?: OrganizationIdProvider,
  ) {}

  private resolveOrganizationId(workspaceSlug: string) {
    const organizationId = this.organizationIdProvider
      ? this.organizationIdProvider(workspaceSlug)
      : this.organizationId || null;
    if (!organizationId) {
      throw new Error("현재 워크스페이스에 접근할 권한이 없습니다.");
    }
    return encodeURIComponent(organizationId);
  }

  private async request<T>(
    path: string,
    options: OperatorApiRequestOptions = {},
  ): Promise<T> {
    const fetchOnce = () => {
      const accessToken = this.authTokenProvider?.getAccessToken();
      return $fetch<T>(`${this.apiBaseUrl}${path}`, {
        ...options,
        credentials: "include",
        headers: accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : undefined,
      });
    };

    try {
      return await fetchOnce();
    } catch (error) {
      if (getResponseStatus(error) !== 401 || !this.authTokenProvider) {
        throw error;
      }
      const session = await this.authTokenProvider.refresh();
      if (!session || !this.authTokenProvider.getAccessToken()) throw error;
      return fetchOnce();
    }
  }

  async listProperties(workspaceSlug: string): Promise<readonly OperatorPropertySummary[]> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const buildings = await this.request<BuildingApiResponse[]>(
      `/admin/organizations/${organizationId}/buildings`,
    );
    return Promise.all(
      buildings.map(async (building) => {
        const rooms = await this.request<RoomApiResponse[]>(
          `/admin/organizations/${organizationId}/buildings/${building.id}/rooms`,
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
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);

    const response = await this.request<InitialInventoryApiResponse>(
      `/admin/organizations/${organizationId}/catalog/initial-setup`,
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
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const reservations = await this.request<ReservationRequestApiResponse[]>(
      `/admin/organizations/${organizationId}/reservation-requests`,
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
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const reservation = await this.request<ReservationRequestApiResponse>(
      `/admin/organizations/${organizationId}/reservations/${reservationId}/approve`,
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
