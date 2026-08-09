export type OperatorReservationStatus =
  | "REQUESTED"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "CHECKED_OUT"
  | "NO_SHOW"
  | "CANCELLED"
  | "REJECTED"
  | "EXPIRED";

export type OperatorReservationListStatus =
  | "ALL"
  | OperatorReservationStatus;

export type ExpireOperatorReservationHoldsResult = {
  expiredCount: number;
};

export type OperatorReservationSummary = {
  id: string;
  workspaceSlug: string;
  organizationId: string;
  roomId: string;
  guestId: string;
  ratePlanId: string;
  roomScheduleBlockId: string | null;
  source: string;
  externalReservationId: string | null;
  idempotencyKey: string | null;
  guestName: string;
  roomNumber: string;
  roomTypeName: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  status: OperatorReservationStatus;
  rentAmount: number;
  discountAmount: number;
  managementFeeAmount: number;
  utilityAmount: number;
  cleaningFeeAmount: number;
  additionalFeeAmount: number;
  taxAmount: number;
  depositAmount: number;
  accommodationTotalAmount: number;
  totalChargeAmount: number;
  currency: string;
  bookedAt: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
};

export type CreateOperatorReservationInput = {
  workspaceSlug: string;
  roomTypeId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  guest: {
    name: string;
    email?: string | null;
    phone?: string | null;
    nationality?: string | null;
    dateOfBirth?: string | null;
  };
  ratePlanId?: string | null;
  source?: string;
  externalReservationId?: string | null;
  idempotencyKey?: string | null;
  message?: string | null;
};
