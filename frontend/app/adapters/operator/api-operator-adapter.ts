import type { OperatorReservationAdapter } from "./reservation-adapter";
import type {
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
  address: string;
  status: string;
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
    return buildings.map((building) => ({
      id: building.id,
      workspaceSlug,
      name: building.name,
      address: building.address,
      roomCount: 0,
      status: this.toPropertyStatus(building.status),
    }));
  }

  async getProperty(
    workspaceSlug: string,
    propertyId: string,
  ): Promise<OperatorPropertySummary | null> {
    const properties = await this.listProperties(workspaceSlug);
    return properties.find((property) => property.id === propertyId) ?? null;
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
}
