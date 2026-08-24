import type { AuthTokenProvider } from "~/adapters/operator/api-operator-adapter";
import type { ConsumerAccountAdapter } from "./account-adapter";
import type {
  ConsumerBooking,
  ConsumerBookingStatus,
} from "~/features/consumer/account/types";

type ConsumerBookingApiResponse = {
  id: string;
  public_token: string;
  building_id: string;
  building_name: string;
  room_type_id: string;
  room_type_name: string;
  district: string;
  check_in_date: string;
  check_out_date: string;
  guests: number;
  total_charge_amount: string | number;
  accommodation_total_amount: string | number;
  deposit_amount: string | number;
  currency: string;
  status: string;
  image: string | null;
  booked_at: string;
  cancelled_at: string | null;
  cancellation_reason: string | null;
};

type AccountRequestOptions = {
  method?: "GET" | "POST";
  body?: Record<string, unknown>;
};

const responseStatus = (error: unknown) => {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
  };
  return candidate.response?.status ?? candidate.statusCode ?? candidate.status;
};

function normalizeStatus(status: string): ConsumerBookingStatus {
  switch (status) {
    case "REQUESTED":
      return "requested";
    case "CONFIRMED":
      return "confirmed";
    case "CHECKED_IN":
      return "staying";
    case "CHECKED_OUT":
      return "completed";
    case "CANCELLED":
    case "REJECTED":
    case "EXPIRED":
    case "NO_SHOW":
      return "cancelled";
    default:
      return "requested";
  }
}

function normalizeBooking(response: ConsumerBookingApiResponse): ConsumerBooking {
  return {
    id: response.id,
    publicToken: response.public_token,
    propertyName: response.building_name,
    roomTypeName: response.room_type_name,
    district: response.district,
    checkIn: response.check_in_date,
    checkOut: response.check_out_date,
    guests: response.guests,
    totalPrice: Number(response.total_charge_amount),
    accommodationTotal: Number(response.accommodation_total_amount),
    depositAmount: Number(response.deposit_amount),
    currency: response.currency,
    status: normalizeStatus(response.status),
    rawStatus: response.status,
    image: response.image || "/og.png",
    bookedAt: response.booked_at,
    cancelledAt: response.cancelled_at,
    cancellationReason: response.cancellation_reason,
  };
}

export class ApiConsumerAccountAdapter implements ConsumerAccountAdapter {
  constructor(
    private readonly apiBaseUrl: string,
    private readonly authTokenProvider?: AuthTokenProvider,
  ) {}

  private async request<T>(
    path: string,
    options: AccountRequestOptions = {},
  ): Promise<T> {
    const fetchOnce = () => {
      const accessToken = this.authTokenProvider?.getAccessToken();
      return $fetch<T>(`${this.apiBaseUrl}${path}`, {
        ...options,
        credentials: "include",
        headers: accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : undefined,
      });
    };

    try {
      return await fetchOnce();
    } catch (error) {
      if (responseStatus(error) !== 401 || !this.authTokenProvider) throw error;
      const session = await this.authTokenProvider.refresh();
      if (!session || !this.authTokenProvider.getAccessToken()) throw error;
      return fetchOnce();
    }
  }

  async listBookings(): Promise<readonly ConsumerBooking[]> {
    const response = await this.request<ConsumerBookingApiResponse[]>(
      "/consumer/bookings",
    );
    return response.map(normalizeBooking);
  }

  async getBooking(bookingId: string): Promise<ConsumerBooking | null> {
    try {
      const response = await this.request<ConsumerBookingApiResponse>(
        `/consumer/bookings/${encodeURIComponent(bookingId)}`,
      );
      return normalizeBooking(response);
    } catch (error) {
      if (responseStatus(error) === 404) return null;
      throw error;
    }
  }

  async cancelBooking(
    bookingId: string,
    reason: string,
  ): Promise<ConsumerBooking> {
    const response = await this.request<ConsumerBookingApiResponse>(
      `/consumer/bookings/${encodeURIComponent(bookingId)}/cancel`,
      {
        method: "POST",
        body: { reason },
      },
    );
    return normalizeBooking(response);
  }
}
