export type OperatorReservationStatus =
  | "REQUESTED"
  | "CONFIRMED"
  | "CHECK_IN_DUE"
  | "IN_HOUSE"
  | "CHECK_OUT_DUE"
  | "COMPLETED"
  | "CANCELLED"
  | "REJECTED"
  | "EXPIRED";

export type OperatorReservationSummary = {
  id: string;
  workspaceSlug: string;
  guestName: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  status: OperatorReservationStatus;
};

export type CreateOperatorReservationInput = Omit<
  OperatorReservationSummary,
  "id" | "status"
>;
