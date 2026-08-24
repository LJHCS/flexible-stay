import type { ConsumerBooking } from "~/features/consumer/account/types";

export interface ConsumerAccountAdapter {
  listBookings(): Promise<readonly ConsumerBooking[]>;
  getBooking(bookingId: string): Promise<ConsumerBooking | null>;
  cancelBooking(bookingId: string, reason: string): Promise<ConsumerBooking>;
}
