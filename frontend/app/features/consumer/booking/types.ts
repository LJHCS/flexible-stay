import type { Stay, StayQuote } from "~/features/consumer/stays/types";

export type BookingGuest = {
  name: string;
  email: string;
  phone: string;
  message?: string;
};

export type BookingDraft = {
  buildingSlug: string;
  roomTypeSlug: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  ratePlanId: string;
  idempotencyKey: string;
  guest: BookingGuest;
};

export type BookingConfirmation = {
  reservationId: string;
  ratePlanId: string;
  submittedAt: string;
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
