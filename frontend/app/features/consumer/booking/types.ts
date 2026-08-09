import type { Stay, StayQuote } from "~/features/consumer/stays/types";

export type BookingGuest = {
  name: string;
  email: string;
  phone: string;
  nationality?: string;
  dateOfBirth?: string;
  message?: string;
};

export type BookingDraft = {
  buildingSlug: string;
  roomTypeSlug: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  ratePlanId: string;
  source: string;
  externalReservationId?: string;
  idempotencyKey: string;
  guest: BookingGuest;
};

export type BookingConfirmation = {
  reservationId: string;
  organizationId: string;
  roomId: string;
  guestId: string;
  ratePlanId: string;
  roomScheduleBlockId: string | null;
  source: string;
  externalReservationId: string | null;
  idempotencyKey: string | null;
  submittedAt: string;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  status: string;
  quote: StayQuote;
};

export type BookingReceipt = {
  confirmation: BookingConfirmation;
  stay: Stay;
  checkIn: string;
  checkOut: string;
  guests: number;
};
