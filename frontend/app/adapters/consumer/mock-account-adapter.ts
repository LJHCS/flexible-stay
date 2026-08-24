import type { ConsumerAccountAdapter } from "./account-adapter";
import { consumerBookingsMock } from "~/features/consumer/account/mocks/account.mock";
import type { ConsumerBooking } from "~/features/consumer/account/types";

const cloneBooking = (booking: ConsumerBooking): ConsumerBooking => ({ ...booking });

class MockConsumerAccountAdapter implements ConsumerAccountAdapter {
  private bookings = consumerBookingsMock.map(cloneBooking);

  async listBookings(): Promise<readonly ConsumerBooking[]> {
    return this.bookings.map(cloneBooking);
  }

  async getBooking(bookingId: string): Promise<ConsumerBooking | null> {
    return this.bookings.find((booking) => booking.id === bookingId) ?? null;
  }

  async cancelBooking(
    bookingId: string,
    reason: string,
  ): Promise<ConsumerBooking> {
    const index = this.bookings.findIndex((booking) => booking.id === bookingId);
    const booking = this.bookings[index];
    if (!booking) throw new Error("예약을 찾을 수 없습니다.");
    if (!["requested", "confirmed"].includes(booking.status)) {
      throw new Error("현재 상태에서는 예약을 취소할 수 없습니다.");
    }
    const updated = {
      ...booking,
      status: "cancelled" as const,
      cancelledAt: new Date().toISOString(),
      cancellationReason: reason,
    };
    this.bookings.splice(index, 1, updated);
    return cloneBooking(updated);
  }
}

export const mockConsumerAccountAdapter = new MockConsumerAccountAdapter();
