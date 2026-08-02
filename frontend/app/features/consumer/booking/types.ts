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
  guest: BookingGuest;
};

export type BookingConfirmation = {
  publicToken: string;
  submittedAt: string;
  status: "preview";
};
