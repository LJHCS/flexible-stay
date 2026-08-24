export type ConsumerBookingStatus =
  | "requested"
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
  accommodationTotal?: number;
  depositAmount?: number;
  currency?: string;
  status: ConsumerBookingStatus;
  rawStatus?: string;
  image: string;
  bookedAt?: string;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
};
