import type {
  CreateOperatorReservationInput,
  ExpireOperatorReservationHoldsResult,
  OperatorReservationListStatus,
  OperatorReservationSummary,
} from "~/features/operator/reservations/types";

export interface OperatorReservationAdapter {
  listReservations(
    workspaceSlug: string,
    status?: OperatorReservationListStatus,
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
    reason?: string,
  ): Promise<OperatorReservationSummary>;
  rejectReservation(
    workspaceSlug: string,
    reservationId: string,
    reason: string,
  ): Promise<OperatorReservationSummary>;
  expireHolds(
    workspaceSlug: string,
  ): Promise<ExpireOperatorReservationHoldsResult>;
}
