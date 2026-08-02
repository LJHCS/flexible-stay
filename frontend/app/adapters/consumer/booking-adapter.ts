import type {
  BookingConfirmation,
  BookingDraft,
} from "~/features/consumer/booking/types";

export interface BookingAdapter {
  createBooking(draft: BookingDraft): Promise<BookingConfirmation>;
}
