import type {
  CreateOperatorReservationInput,
  OperatorReservationSummary,
} from "~/features/operator/reservations/types";

export interface OperatorReservationAdapter {
  listReservations(
    workspaceSlug: string,
  ): Promise<readonly OperatorReservationSummary[]>;
  getReservation(
    workspaceSlug: string,
    reservationId: string,
  ): Promise<OperatorReservationSummary | null>;
  createReservation(
    input: CreateOperatorReservationInput,
  ): Promise<OperatorReservationSummary>;
  approveReservation(
    workspaceSlug: string,
    reservationId: string,
  ): Promise<OperatorReservationSummary>;
}
