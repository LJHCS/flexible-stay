export type ConsumerBookingStatus =
  | "confirmed"
  | "staying"
  | "completed"
  | "cancelled";

export type ConsumerBooking = {
  id: string;
  publicToken: string;
  propertyName: string;
  roomTypeName: string;
  district: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  totalPrice: number;
  status: ConsumerBookingStatus;
  image: string;
};

export type ConsumerProfile = {
  name: string;
  email: string;
  phone: string;
  marketingConsent: boolean;
};
