import type {
  GetRateInventoryOptions,
  OperatorRateInventoryAdapter,
  RateInventoryCalendarDay,
  RateInventoryQuote,
  RateInventoryRatePlan,
  RateInventorySnapshot,
  UpsertRateCalendarDayInput,
} from "./rate-inventory-adapter";
import {
  unavailableReason,
  validateRateInventoryOptions,
} from "./rate-inventory-adapter.ts";
import type {
  AuthTokenProvider,
  OrganizationIdProvider,
} from "./api-operator-adapter";

type RateInventoryRequestOptions = {
  method?: "GET" | "POST" | "PUT";
  body?: Record<string, unknown>;
  query?: Record<string, string | number | boolean | undefined>;
};

type BuildingApiResponse = {
  id: string;
  name: string;
  timezone: string;
};

type RatePlanApiResponse = {
  id: string;
  room_type_id: string;
  name: string;
  base_daily_rent: string | number;
  default_deposit: string | number;
  default_cleaning_fee: string | number;
  default_check_in_time: string | null;
  default_check_out_time: string | null;
  status: string;
  valid_from: string | null;
  valid_to: string | null;
};

type RateCalendarDayApiResponse = {
  id: string;
  rate_plan_id: string;
  date: string;
  daily_rent_override: string | number | null;
  name: string | null;
  status: string;
};

type RoomTypeApiResponse = {
  id: string;
  building_id: string;
  name: string;
  capacity: number;
  rate_plans?: RatePlanApiResponse[];
};

type RoomApiResponse = {
  id: string;
  building_id: string;
  room_type_id: string;
  status: string;
  is_published: boolean;
};

type RoomOperationsApiRoom = {
  id: string;
  building_id: string;
  room_type_id: string;
  asset_status: string;
  sales_enabled: boolean;
};

type RoomOperationsApiResponse = {
  rooms: RoomOperationsApiRoom[];
};

type AvailabilityQuoteApiResponse = {
  nights: number;
  rent_amount: string | number;
  discount_amount: string | number;
  management_fee_amount: string | number;
  utility_amount: string | number;
  cleaning_fee_amount: string | number;
  additional_fee_amount: string | number;
  tax_amount: string | number;
  deposit_amount: string | number;
  accommodation_total_amount: string | number;
  total_charge_amount: string | number;
  currency: string;
};

type AvailabilityRoomApiResponse = {
  room_id: string;
  room_number: string;
  floor: string | null;
};

type AvailabilityItemApiResponse = {
  building_id: string;
  building_name: string;
  room_type_id: string;
  room_type_name: string;
  capacity: number;
  available_room_count: number;
  rooms: AvailabilityRoomApiResponse[];
  rate_plan_id: string | null;
  quote: AvailabilityQuoteApiResponse | null;
};

type AvailabilityApiResponse = {
  organization_id: string;
  check_in_date: string;
  check_out_date: string;
  guests: number;
  results: AvailabilityItemApiResponse[];
};

export type NormalizeRateInventoryInput = {
  building: BuildingApiResponse;
  roomTypes: RoomTypeApiResponse[];
  roomTypeDetails: RoomTypeApiResponse[];
  rooms: RoomApiResponse[];
  roomOperations: RoomOperationsApiResponse;
  availability: AvailabilityApiResponse;
  options: GetRateInventoryOptions;
};

const BOOKABLE_ROOM_STATUSES = new Set(["AVAILABLE", "ACTIVE", "PUBLISHED"]);
const ACTIVE_RATE_PLAN_STATUSES = new Set(["ACTIVE", "PUBLISHED"]);

function responseStatus(error: unknown) {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
  };
  return candidate.response?.status ?? candidate.statusCode ?? candidate.status;
}

function numberValue(value: string | number, field: string) {
  const normalized = Number(value);
  if (!Number.isFinite(normalized)) {
    throw new Error(`Rate inventory response contains an invalid ${field}.`);
  }
  return normalized;
}

function toRatePlan(ratePlan: RatePlanApiResponse): RateInventoryRatePlan {
  return {
    id: ratePlan.id,
    roomTypeId: ratePlan.room_type_id,
    name: ratePlan.name,
    baseDailyRent: numberValue(ratePlan.base_daily_rent, "base_daily_rent"),
    defaultDeposit: numberValue(ratePlan.default_deposit, "default_deposit"),
    defaultCleaningFee: numberValue(
      ratePlan.default_cleaning_fee,
      "default_cleaning_fee",
    ),
    defaultCheckInTime: ratePlan.default_check_in_time,
    defaultCheckOutTime: ratePlan.default_check_out_time,
    status: ratePlan.status,
    validFrom: ratePlan.valid_from,
    validTo: ratePlan.valid_to,
  };
}

function toRateCalendarDay(
  calendarDay: RateCalendarDayApiResponse,
): RateInventoryCalendarDay {
  return {
    id: calendarDay.id,
    ratePlanId: calendarDay.rate_plan_id,
    date: calendarDay.date,
    dailyRentOverride:
      calendarDay.daily_rent_override === null
        ? null
        : numberValue(calendarDay.daily_rent_override, "daily_rent_override"),
    name: calendarDay.name,
    status: calendarDay.status,
  };
}

function toQuote(quote: AvailabilityQuoteApiResponse): RateInventoryQuote {
  return {
    nights: quote.nights,
    rentAmount: numberValue(quote.rent_amount, "rent_amount"),
    discountAmount: numberValue(quote.discount_amount, "discount_amount"),
    managementFeeAmount: numberValue(
      quote.management_fee_amount,
      "management_fee_amount",
    ),
    utilityAmount: numberValue(quote.utility_amount, "utility_amount"),
    cleaningFeeAmount: numberValue(
      quote.cleaning_fee_amount,
      "cleaning_fee_amount",
    ),
    additionalFeeAmount: numberValue(
      quote.additional_fee_amount,
      "additional_fee_amount",
    ),
    taxAmount: numberValue(quote.tax_amount, "tax_amount"),
    depositAmount: numberValue(quote.deposit_amount, "deposit_amount"),
    accommodationTotalAmount: numberValue(
      quote.accommodation_total_amount,
      "accommodation_total_amount",
    ),
    totalChargeAmount: numberValue(
      quote.total_charge_amount,
      "total_charge_amount",
    ),
    currency: quote.currency,
  };
}

function isApplicableRatePlan(
  ratePlan: RatePlanApiResponse,
  options: GetRateInventoryOptions,
) {
  return (
    ACTIVE_RATE_PLAN_STATUSES.has(ratePlan.status.toUpperCase()) &&
    (!ratePlan.valid_from || ratePlan.valid_from <= options.checkInDate) &&
    (!ratePlan.valid_to || ratePlan.valid_to >= options.checkOutDate)
  );
}

function selectRatePlan(
  ratePlans: RatePlanApiResponse[],
  ratePlanId: string | null | undefined,
  options: GetRateInventoryOptions,
) {
  if (ratePlanId) {
    const exact = ratePlans.find((ratePlan) => ratePlan.id === ratePlanId);
    if (exact) return exact;
  }
  return ratePlans.find((ratePlan) => isApplicableRatePlan(ratePlan, options)) ?? null;
}

function isSalesEnabledRoom(
  room: RoomApiResponse,
  operation: RoomOperationsApiRoom | undefined,
) {
  const status = (operation?.asset_status ?? room.status).toUpperCase();
  const salesEnabled = operation?.sales_enabled ?? room.is_published;
  return salesEnabled && BOOKABLE_ROOM_STATUSES.has(status);
}

function isManagedPhysicalRoom(
  room: RoomApiResponse,
  operation: RoomOperationsApiRoom | undefined,
) {
  return (operation?.asset_status ?? room.status).toUpperCase() !== "RETIRED";
}

/**
 * Joins the backend's snake_case catalog, room-operations and public availability
 * payloads. Room types are the canonical base because availability intentionally
 * omits room types whose whole-period available count is zero.
 */
export function normalizeRateInventory(
  input: NormalizeRateInventoryInput,
): RateInventorySnapshot {
  validateRateInventoryOptions(input.options);

  const detailsById = new Map(
    input.roomTypeDetails.map((roomType) => [roomType.id, roomType]),
  );
  const operationByRoomId = new Map(
    input.roomOperations.rooms.map((room) => [room.id, room]),
  );
  const availabilityByRoomTypeId = new Map(
    input.availability.results
      .filter((item) => item.building_id === input.building.id)
      .map((item) => [item.room_type_id, item]),
  );

  return {
    building: {
      id: input.building.id,
      name: input.building.name,
      timezone: input.building.timezone,
    },
    checkInDate: input.options.checkInDate,
    checkOutDate: input.options.checkOutDate,
    guests: input.options.guests,
    items: input.roomTypes
      .filter((roomType) => roomType.building_id === input.building.id)
      .map((roomType) => {
        const detail = detailsById.get(roomType.id) ?? roomType;
        const availability = availabilityByRoomTypeId.get(roomType.id);
        const ratePlan = selectRatePlan(
          detail.rate_plans ?? [],
          availability?.rate_plan_id,
          input.options,
        );
        const defaultRatePlan = ratePlan ? toRatePlan(ratePlan) : null;
        const catalogRooms = input.rooms.filter(
          (room) =>
            room.building_id === input.building.id &&
            room.room_type_id === roomType.id,
        );
        const physicalRooms = catalogRooms.filter((room) =>
          isManagedPhysicalRoom(room, operationByRoomId.get(room.id)),
        );
        const physicalRoomCount = physicalRooms.length;
        const salesEnabledRoomCount = physicalRooms.filter((room) =>
          isSalesEnabledRoom(room, operationByRoomId.get(room.id)),
        ).length;
        const availableRoomCount = availability?.available_room_count ?? 0;
        const availableRooms = Array.isArray(availability?.rooms)
          ? availability.rooms.map((room) => ({
              id: room.room_id,
              roomNumber: room.room_number,
              floor: room.floor?.trim() || null,
            }))
          : [];
        const quote = availability?.quote ? toQuote(availability.quote) : null;

        return {
          roomTypeId: roomType.id,
          roomTypeName: roomType.name,
          capacity: roomType.capacity,
          ratePlanId: availability?.rate_plan_id ?? defaultRatePlan?.id ?? null,
          baseDailyRent: defaultRatePlan?.baseDailyRent ?? null,
          defaultRatePlan,
          physicalRoomCount,
          salesEnabledRoomCount,
          availableRoomCount,
          availableRooms,
          quote,
          availabilityReason: unavailableReason({
            physicalRoomCount,
            salesEnabledRoomCount,
            capacity: roomType.capacity,
            guests: input.options.guests,
            availableRoomCount,
            hasQuote: Boolean(quote && defaultRatePlan),
          }),
        };
      }),
  };
}

export class ApiRateInventoryAdapter implements OperatorRateInventoryAdapter {
  private readonly apiBaseUrl: string;
  private readonly organizationId: string;
  private readonly authTokenProvider?: AuthTokenProvider;
  private readonly organizationIdProvider?: OrganizationIdProvider;

  constructor(
    apiBaseUrl: string,
    organizationId: string,
    authTokenProvider?: AuthTokenProvider,
    organizationIdProvider?: OrganizationIdProvider,
  ) {
    this.apiBaseUrl = apiBaseUrl;
    this.organizationId = organizationId;
    this.authTokenProvider = authTokenProvider;
    this.organizationIdProvider = organizationIdProvider;
  }

  private resolveOrganizationId(workspaceSlug: string) {
    const organizationId = this.organizationIdProvider
      ? this.organizationIdProvider(workspaceSlug)
      : this.organizationId || null;
    if (!organizationId) {
      throw new Error("The current workspace does not have an organization ID.");
    }
    return organizationId;
  }

  private async request<T>(
    path: string,
    options: RateInventoryRequestOptions = {},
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

  async getRateInventory(
    workspaceSlug: string,
    options: GetRateInventoryOptions,
  ) {
    validateRateInventoryOptions(options);
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const encodedOrganizationId = encodeURIComponent(organizationId);
    const encodedBuildingId = encodeURIComponent(options.buildingId);
    const catalogPath =
      `/admin/organizations/${encodedOrganizationId}/buildings/${encodedBuildingId}`;

    const [building, roomTypes, rooms, roomOperations, availability] =
      await Promise.all([
        this.request<BuildingApiResponse>(catalogPath),
        this.request<RoomTypeApiResponse[]>(`${catalogPath}/room-types`),
        this.request<RoomApiResponse[]>(`${catalogPath}/rooms`),
        this.request<RoomOperationsApiResponse>(
          `/admin/organizations/${encodedOrganizationId}/room-operations`,
          {
            query: {
              building_id: options.buildingId,
              from_date: options.checkInDate,
              to_date: options.checkOutDate,
            },
          },
        ),
        this.request<AvailabilityApiResponse>("/public/availability", {
          query: {
            organization_id: organizationId,
            building_id: options.buildingId,
            check_in_date: options.checkInDate,
            check_out_date: options.checkOutDate,
            guests: options.guests,
          },
        }),
      ]);

    const roomTypeDetails = await Promise.all(
      roomTypes.map((roomType) =>
        this.request<RoomTypeApiResponse>(
          `${catalogPath}/room-types/${encodeURIComponent(roomType.id)}`,
        ),
      ),
    );

    return normalizeRateInventory({
      building,
      roomTypes,
      roomTypeDetails,
      rooms,
      roomOperations,
      availability,
      options,
    });
  }

  async upsertRateCalendarDay(
    input: UpsertRateCalendarDayInput,
  ): Promise<RateInventoryCalendarDay> {
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);
    const response = await this.request<RateCalendarDayApiResponse>(
      `/admin/organizations/${organizationId}/rate-plans/${encodeURIComponent(input.ratePlanId)}/calendar-days/${encodeURIComponent(input.date)}`,
      {
        method: "PUT",
        body: {
          daily_rent_override: input.dailyRentOverride,
          name: input.name ?? null,
          status: input.status ?? "ACTIVE",
        },
      },
    );
    return toRateCalendarDay(response);
  }
}
