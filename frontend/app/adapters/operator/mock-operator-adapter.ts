import type {
  CreateInitialInventoryInput,
  CreateInitialInventoryResult,
  OperatorPropertyAdapter,
  OperatorPropertySummary,
} from "./property-adapter";
import type { OperatorReservationAdapter } from "./reservation-adapter";
import type {
  CreateOperatorReservationInput,
  OperatorReservationSummary,
} from "~/features/operator/reservations/types";

const properties: OperatorPropertySummary[] = [
  {
    id: "building-jinsung",
    workspaceSlug: "jinsung-stay",
    name: "진성빌딩",
    region: "서울 성동구 성수동",
    address: "서울특별시 성동구 성수동",
    roomCount: 18,
    status: "ACTIVE",
  },
];

const reservations: OperatorReservationSummary[] = [
  {
    id: "reservation-401",
    workspaceSlug: "jinsung-stay",
    guestName: "이서윤",
    roomName: "진성빌딩 · 401호",
    checkIn: "2026-07-10",
    checkOut: "2026-08-15",
    status: "IN_HOUSE",
  },
];

export class MockOperatorAdapter
  implements OperatorPropertyAdapter, OperatorReservationAdapter
{
  async listProperties(workspaceSlug: string) {
    return properties.filter(
      (property) => property.workspaceSlug === workspaceSlug,
    );
  }

  async getProperty(workspaceSlug: string, propertyId: string) {
    return (
      properties.find(
        (property) =>
          property.workspaceSlug === workspaceSlug && property.id === propertyId,
      ) ?? null
    );
  }

  async createInitialInventory(
    input: CreateInitialInventoryInput,
  ): Promise<CreateInitialInventoryResult> {
    const roomCount = input.roomTypes.reduce(
      (sum, roomType) => sum + roomType.rooms.length,
      0,
    );
    const property: OperatorPropertySummary = {
      id: `building-${Date.now()}`,
      workspaceSlug: input.workspaceSlug,
      name: input.building.name,
      region: input.building.region,
      address: input.building.address,
      roomCount,
      status: "ACTIVE",
    };
    properties.unshift(property);
    return {
      building: property,
      roomTypeCount: input.roomTypes.length,
      roomCount,
    };
  }

  async listReservations(workspaceSlug: string) {
    return reservations.filter(
      (reservation) => reservation.workspaceSlug === workspaceSlug,
    );
  }

  async getReservation(workspaceSlug: string, reservationId: string) {
    return (
      reservations.find(
        (reservation) =>
          reservation.workspaceSlug === workspaceSlug &&
          reservation.id === reservationId,
      ) ?? null
    );
  }

  async createReservation(input: CreateOperatorReservationInput) {
    const reservation: OperatorReservationSummary = {
      ...input,
      id: `reservation-${Date.now()}`,
      status: "CONFIRMED",
    };
    reservations.push(reservation);
    return reservation;
  }

  async approveReservation(workspaceSlug: string, reservationId: string) {
    const reservation = reservations.find(
      (item) => item.workspaceSlug === workspaceSlug && item.id === reservationId,
    );
    if (!reservation) {
      throw new Error("Reservation not found");
    }
    reservation.status = "CONFIRMED";
    return reservation;
  }
}

export const mockOperatorAdapter = new MockOperatorAdapter();
