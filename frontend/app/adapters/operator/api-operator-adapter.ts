import type { OperatorReservationAdapter } from "./reservation-adapter";
import type {
  CreateInitialInventoryInput,
  CreateInitialInventoryResult,
  CreateOperatorPropertyInput,
  CreateOperatorRoomInput,
  CreateOperatorRatePlanInput,
  CreateOperatorRoomTypeInput,
  OperatorJsonList,
  OperatorJsonObject,
  OperatorPropertyAdapter,
  OperatorPropertyDetail,
  OperatorPropertyStatus,
  OperatorPropertySummary,
  OperatorRatePlan,
  OperatorRatePlanDraft,
  OperatorRoom,
  OperatorRoomType,
  OperatorRoomTypeDraft,
  OperatorStructuredValue,
  UpdateOperatorPropertyInput,
  UpdateOperatorRoomInput,
  UpdateOperatorRoomTypeInput,
} from "./property-adapter";
import type {
  CreateOperatorReservationInput,
  OperatorReservationListStatus,
  OperatorReservationStatus,
  OperatorReservationSummary,
} from "~/features/operator/reservations/types";
import type { IdentitySession } from "~/types/identity";

export type AuthTokenProvider = {
  getAccessToken: () => string | null;
  refresh: () => Promise<IdentitySession | null>;
};

type OperatorApiRequestOptions = {
  method?: "GET" | "POST" | "PATCH";
  body?: Record<string, unknown>;
  query?: Record<string, string | number | boolean | undefined>;
};

const getResponseStatus = (error: unknown) => {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
  };
  return candidate.response?.status ?? candidate.statusCode ?? candidate.status;
};

const hasOwn = <Key extends string>(value: object, key: Key) =>
  Object.prototype.hasOwnProperty.call(value, key);

const toJsonObject = (value: unknown): OperatorJsonObject | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as OperatorJsonObject)
    : null;

const toJsonList = (value: unknown): OperatorJsonList | null =>
  Array.isArray(value) ? (value as OperatorJsonList) : null;

const toStructuredValue = (value: unknown): OperatorStructuredValue | null =>
  Array.isArray(value)
    ? (value as OperatorJsonList)
    : toJsonObject(value);

export type OrganizationIdProvider = (workspaceSlug: string) => string | null;

type BuildingApiResponse = {
  id: string;
  organization_id: string;
  name: string;
  address: string;
  timezone: string;
  overview: string | null;
  overview_image: string | null;
  neighborhood: string | null;
  location: Record<string, unknown> | null;
  infra: Array<Record<string, unknown>> | null;
  spots: Array<Record<string, unknown>> | null;
  status: string;
  accommodation_policy: Record<string, unknown> | null;
  precautions: string | null;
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

type RoomTypeApiResponse = {
  id: string;
  building_id: string;
  name: string;
  capacity: number;
  parking: string | null;
  direction: string | null;
  area: string | number | null;
  furniture: Array<Record<string, unknown>> | null;
  facility: Array<Record<string, unknown>> | null;
  floor_plan: Record<string, unknown> | Array<Record<string, unknown>> | null;
  room_info: Record<string, unknown> | null;
  rate_plans?: RatePlanApiResponse[];
};

type RoomApiResponse = {
  id: string;
  building_id: string;
  room_type_id: string;
  room_number: string;
  floor: string | null;
  status: string;
  is_published: boolean;
  floor_information?: Record<string, unknown> | null;
  timezone?: string;
};

type InitialInventoryApiResponse = {
  building: BuildingApiResponse;
  room_types: RoomTypeApiResponse[];
  rooms: RoomApiResponse[];
  room_count: number;
};

type ReservationApiResponse = {
  id: string;
  organization_id: string;
  room_id: string;
  guest_id: string;
  rate_plan_id: string;
  room_schedule_block_id: string | null;
  source: string;
  external_reservation_id: string | null;
  idempotency_key: string | null;
  checked_in_at: string | null;
  checked_out_at: string | null;
  status: OperatorReservationStatus;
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
  booked_at: string;
  cancelled_at: string | null;
  cancellation_reason: string | null;
};

type ReservationRequestApiResponse = ReservationApiResponse & {
  guest_name: string;
  room_number: string;
  room_type_name: string;
  check_in_date: string;
  check_out_date: string;
};

export class ApiOperatorAdapter
  implements OperatorPropertyAdapter, OperatorReservationAdapter
{
  constructor(
    private readonly apiBaseUrl: string,
    private readonly organizationId: string,
    private readonly authTokenProvider?: AuthTokenProvider,
    private readonly organizationIdProvider?: OrganizationIdProvider,
  ) {}

  private resolveOrganizationId(workspaceSlug: string) {
    const organizationId = this.organizationIdProvider
      ? this.organizationIdProvider(workspaceSlug)
      : this.organizationId || null;
    if (!organizationId) {
      throw new Error("현재 워크스페이스에 접근할 권한이 없습니다.");
    }
    return encodeURIComponent(organizationId);
  }

  operations<T>(slug: string, path: string, options: OperatorApiRequestOptions) {
    const org = this.resolveOrganizationId(slug);
    return this.request<T>(`/admin/organizations/${org}/operations${path}`, options);
  }

  private async request<T>(
    path: string,
    options: OperatorApiRequestOptions = {},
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
      if (getResponseStatus(error) !== 401 || !this.authTokenProvider) {
        throw error;
      }
      const session = await this.authTokenProvider.refresh();
      if (!session || !this.authTokenProvider.getAccessToken()) throw error;
      return fetchOnce();
    }
  }

  async listProperties(
    workspaceSlug: string,
  ): Promise<readonly OperatorPropertySummary[]> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const buildings = await this.request<BuildingApiResponse[]>(
      `/admin/organizations/${organizationId}/buildings`,
    );
    return Promise.all(
      buildings.map(async (building) => {
        const rooms = await this.request<RoomApiResponse[]>(
          `/admin/organizations/${organizationId}/buildings/${encodeURIComponent(building.id)}/rooms`,
        );
        return this.toPropertySummary(workspaceSlug, building, rooms.length);
      }),
    );
  }

  async getProperty(
    workspaceSlug: string,
    propertyId: string,
  ): Promise<OperatorPropertyDetail | null> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const encodedPropertyId = encodeURIComponent(propertyId);
    try {
      const building = await this.request<BuildingApiResponse>(
        `/admin/organizations/${organizationId}/buildings/${encodedPropertyId}`,
      );
      const rooms = await this.request<RoomApiResponse[]>(
        `/admin/organizations/${organizationId}/buildings/${encodedPropertyId}/rooms`,
      );
      return this.toPropertyDetail(workspaceSlug, building, rooms.length);
    } catch (error) {
      if (getResponseStatus(error) === 404) return null;
      throw error;
    }
  }

  async updateProperty(
    input: UpdateOperatorPropertyInput,
  ): Promise<OperatorPropertyDetail> {
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);
    const propertyId = encodeURIComponent(input.propertyId);
    const building = await this.request<BuildingApiResponse>(
      `/admin/organizations/${organizationId}/buildings/${propertyId}`,
      { method: "PATCH", body: this.toBuildingPatch(input.patch) },
    );
    const rooms = await this.request<RoomApiResponse[]>(
      `/admin/organizations/${organizationId}/buildings/${propertyId}/rooms`,
    );
    return this.toPropertyDetail(input.workspaceSlug, building, rooms.length);
  }

  async createProperty(
    input: CreateOperatorPropertyInput,
  ): Promise<OperatorPropertyDetail> {
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);
    const building = await this.request<BuildingApiResponse>(
      `/admin/organizations/${organizationId}/buildings`,
      {
        method: "POST",
        body: {
          name: input.property.name,
          address: input.property.address,
          timezone: input.property.timezone,
          overview: input.property.overview,
          overview_image: input.property.overviewImage,
          neighborhood: input.property.neighborhood,
          location: input.property.location,
          infra: input.property.infra,
          spots: input.property.spots,
          status: input.property.status,
          accommodation_policy: input.property.accommodationPolicy,
          precautions: input.property.precautions,
        },
      },
    );
    return this.toPropertyDetail(input.workspaceSlug, building, 0);
  }

  async createInitialInventory(
    input: CreateInitialInventoryInput,
  ): Promise<CreateInitialInventoryResult> {
    if (
      input.roomTypes.some(
        (roomType) =>
          roomType.baseDailyRent === null ||
          !Number.isFinite(Number(roomType.baseDailyRent)) ||
          Number(roomType.baseDailyRent) < 0,
      )
    ) {
      throw new Error("모든 객실 타입에 유효한 1박 기준가가 필요합니다.");
    }
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);
    const response = await this.request<InitialInventoryApiResponse>(
      "id" in input.building
        ? `/admin/organizations/${organizationId}/buildings/${encodeURIComponent(input.building.id)}/inventory`
        : `/admin/organizations/${organizationId}/catalog/initial-setup`,
      {
        method: "POST",
        body: {
          building: "id" in input.building ? undefined : {
            name: input.building.name,
            region: input.building.region,
            address: input.building.address,
            timezone: input.building.timezone,
            overview: input.building.overview,
            status: input.building.status,
            precautions: input.building.precautions,
          },
          room_types: input.roomTypes.map((roomType) => ({
            name: roomType.name,
            capacity: roomType.capacity,
            parking: roomType.parking,
            direction: roomType.direction,
            area: roomType.area,
            furniture: roomType.furniture,
            facility: roomType.facility,
            floor_plan: roomType.floorPlan,
            room_info: {
              ...(roomType.roomInfo ?? {}),
              initial_registration: !("id" in input.building),
              registered_room_count: roomType.rooms.length,
            },
            rate_plan: this.toRatePlanBody({
              name: roomType.ratePlanName,
              baseDailyRent: Number(roomType.baseDailyRent),
              defaultDeposit: roomType.defaultDeposit,
              defaultCleaningFee: roomType.defaultCleaningFee,
              defaultCheckInTime: roomType.defaultCheckInTime,
              defaultCheckOutTime: roomType.defaultCheckOutTime,
              status: roomType.ratePlanStatus,
              validFrom: roomType.validFrom,
              validTo: roomType.validTo,
              stayRules: roomType.stayRules,
            }),
            rooms: roomType.rooms.map((room) => ({
              room_number: room.roomNumber,
              floor: room.floor || null,
              status: room.status,
              is_published: room.isPublished,
              floor_information: room.floorInformation,
            })),
          })),
        },
      },
    );

    return {
      building: this.toPropertySummary(
        input.workspaceSlug,
        response.building,
        response.room_count,
      ),
      roomTypeCount: response.room_types.length,
      roomCount: response.room_count,
    };
  }

  async listRoomTypes(
    workspaceSlug: string,
    buildingId: string,
  ): Promise<readonly OperatorRoomType[]> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<RoomTypeApiResponse[]>(
      `/admin/organizations/${organizationId}/buildings/${encodeURIComponent(buildingId)}/room-types`,
    );
    return response.map((roomType) => this.toRoomType(roomType));
  }

  async getRoomType(
    workspaceSlug: string,
    buildingId: string,
    roomTypeId: string,
  ): Promise<OperatorRoomType | null> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    try {
      const response = await this.request<RoomTypeApiResponse>(
        `/admin/organizations/${organizationId}/buildings/${encodeURIComponent(buildingId)}/room-types/${encodeURIComponent(roomTypeId)}`,
      );
      return this.toRoomType(response);
    } catch (error) {
      if (getResponseStatus(error) === 404) return null;
      throw error;
    }
  }

  async createRoomType(
    input: CreateOperatorRoomTypeInput,
  ): Promise<OperatorRoomType> {
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);
    const buildingId = encodeURIComponent(input.buildingId);
    const response = await this.request<RoomTypeApiResponse>(
      `/admin/organizations/${organizationId}/buildings/${buildingId}/room-types`,
      {
        method: "POST",
        body: {
          ...this.toRoomTypeBody(input.roomType),
          rate_plan: input.ratePlan
            ? this.toRatePlanBody(input.ratePlan)
            : null,
        },
      },
    );
    return (
      (await this.getRoomType(input.workspaceSlug, input.buildingId, response.id)) ??
      this.toRoomType(response)
    );
  }

  async updateRoomType(
    input: UpdateOperatorRoomTypeInput,
  ): Promise<OperatorRoomType> {
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);
    const response = await this.request<RoomTypeApiResponse>(
      `/admin/organizations/${organizationId}/buildings/${encodeURIComponent(input.buildingId)}/room-types/${encodeURIComponent(input.roomTypeId)}`,
      { method: "PATCH", body: this.toRoomTypePatch(input.patch) },
    );
    return this.toRoomType(response);
  }

  async createRatePlan(
    input: CreateOperatorRatePlanInput,
  ): Promise<OperatorRatePlan> {
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);
    const response = await this.request<RatePlanApiResponse>(
      `/admin/organizations/${organizationId}/room-types/${encodeURIComponent(input.roomTypeId)}/rate-plans`,
      { method: "POST", body: this.toRatePlanBody(input.ratePlan) },
    );
    return this.toRatePlan(response);
  }

  async listRooms(
    workspaceSlug: string,
    buildingId: string,
  ): Promise<readonly OperatorRoom[]> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<RoomApiResponse[]>(
      `/admin/organizations/${organizationId}/buildings/${encodeURIComponent(buildingId)}/rooms`,
    );
    return response.map((room) => this.toRoom(room));
  }

  async createRoom(input: CreateOperatorRoomInput): Promise<OperatorRoom> {
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);
    const response = await this.request<RoomApiResponse>(
      `/admin/organizations/${organizationId}/buildings/${encodeURIComponent(input.buildingId)}/rooms`,
      {
        method: "POST",
        body: {
          room_type_id: input.room.roomTypeId,
          room_number: input.room.roomNumber,
          floor: input.room.floor,
          status: input.room.status,
          is_published: input.room.isPublished,
          floor_information: input.room.floorInformation,
        },
      },
    );
    return this.toRoom(response);
  }

  async getRoom(
    workspaceSlug: string,
    buildingId: string,
    roomId: string,
  ): Promise<OperatorRoom | null> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    try {
      const response = await this.request<RoomApiResponse>(
        `/admin/organizations/${organizationId}/buildings/${encodeURIComponent(buildingId)}/rooms/${encodeURIComponent(roomId)}`,
      );
      return this.toRoom(response);
    } catch (error) {
      if (getResponseStatus(error) === 404) return null;
      throw error;
    }
  }

  async updateRoom(input: UpdateOperatorRoomInput): Promise<OperatorRoom> {
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);
    const response = await this.request<RoomApiResponse>(
      `/admin/organizations/${organizationId}/buildings/${encodeURIComponent(input.buildingId)}/rooms/${encodeURIComponent(input.roomId)}`,
      { method: "PATCH", body: this.toRoomPatch(input.patch) },
    );
    return this.toRoom(response);
  }

  async listReservations(
    workspaceSlug: string,
    status: OperatorReservationListStatus = "ALL",
  ): Promise<readonly OperatorReservationSummary[]> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const reservations = await this.request<ReservationRequestApiResponse[]>(
      `/admin/organizations/${organizationId}/reservation-requests`,
      { query: { reservation_status: status === "ALL" ? "" : status } },
    );
    return reservations.map((reservation) =>
      this.toReservationSummary(workspaceSlug, reservation),
    );
  }

  async getReservation(
    workspaceSlug: string,
    reservationId: string,
  ): Promise<OperatorReservationSummary | null> {
    const reservations = await this.listReservations(workspaceSlug);
    return reservations.find((reservation) => reservation.id === reservationId) ?? null;
  }

  async createReservation(
    input: CreateOperatorReservationInput,
  ): Promise<OperatorReservationSummary> {
    const organizationId = this.resolveOrganizationId(input.workspaceSlug);
    const reservation = await this.request<ReservationApiResponse>(
      "/public/reservation-requests",
      {
        method: "POST",
        body: {
          organization_id: decodeURIComponent(organizationId),
          room_type_id: input.roomTypeId,
          check_in_date: input.checkIn,
          check_out_date: input.checkOut,
          guests: input.guests,
          guest: {
            name: input.guest.name,
            email: input.guest.email ?? null,
            phone: input.guest.phone ?? null,
            nationality: input.guest.nationality ?? null,
            date_of_birth: input.guest.dateOfBirth ?? null,
          },
          rate_plan_id: input.ratePlanId ?? null,
          source: input.source ?? "FLEXIBLE_STAY_MARKETPLACE",
          external_reservation_id: input.externalReservationId ?? null,
          idempotency_key: input.idempotencyKey ?? null,
          message: input.message ?? null,
        },
      },
    );
    return this.reloadReservation(input.workspaceSlug, reservation.id);
  }

  async approveReservation(
    workspaceSlug: string,
    reservationId: string,
    reason?: string,
  ): Promise<OperatorReservationSummary> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const reservation = await this.request<ReservationApiResponse>(
      `/admin/organizations/${organizationId}/reservations/${encodeURIComponent(reservationId)}/approve`,
      { method: "POST", body: { reason: reason ?? null } },
    );
    return this.reloadReservation(workspaceSlug, reservation.id);
  }

  async rejectReservation(
    workspaceSlug: string,
    reservationId: string,
    reason: string,
  ): Promise<OperatorReservationSummary> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const reservation = await this.request<ReservationApiResponse>(
      `/admin/organizations/${organizationId}/reservations/${encodeURIComponent(reservationId)}/reject`,
      { method: "POST", body: { reason } },
    );
    return this.reloadReservation(workspaceSlug, reservation.id);
  }

  async cancelReservation(
    workspaceSlug: string,
    reservationId: string,
    reason: string,
  ): Promise<OperatorReservationSummary> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const reservation = await this.request<ReservationApiResponse>(
      `/admin/organizations/${organizationId}/reservations/${encodeURIComponent(reservationId)}/cancel`,
      { method: "POST", body: { reason } },
    );
    return this.reloadReservation(workspaceSlug, reservation.id);
  }

  async checkInReservation(
    workspaceSlug: string,
    reservationId: string,
    reason?: string,
  ): Promise<OperatorReservationSummary> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const reservation = await this.request<ReservationApiResponse>(
      `/admin/organizations/${organizationId}/reservations/${encodeURIComponent(reservationId)}/check-in`,
      { method: "POST", body: { reason: reason ?? null } },
    );
    return this.reloadReservation(workspaceSlug, reservation.id);
  }

  async checkOutReservation(
    workspaceSlug: string,
    reservationId: string,
    reason?: string,
  ): Promise<OperatorReservationSummary> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const reservation = await this.request<ReservationApiResponse>(
      `/admin/organizations/${organizationId}/reservations/${encodeURIComponent(reservationId)}/check-out`,
      { method: "POST", body: { reason: reason ?? null } },
    );
    return this.reloadReservation(workspaceSlug, reservation.id);
  }

  async expireHolds(workspaceSlug: string) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<{ expired_count: number }>(
      `/admin/organizations/${organizationId}/reservations/expire-holds`,
      { method: "POST" },
    );
    return { expiredCount: response.expired_count };
  }

  private async reloadReservation(
    workspaceSlug: string,
    reservationId: string,
  ): Promise<OperatorReservationSummary> {
    const reservation = await this.getReservation(workspaceSlug, reservationId);
    if (!reservation) {
      throw new Error("예약 변경은 완료됐지만 최신 예약 정보를 다시 불러오지 못했습니다.");
    }
    return reservation;
  }

  private toReservationSummary(
    workspaceSlug: string,
    reservation: ReservationRequestApiResponse,
  ): OperatorReservationSummary {
    return {
      id: reservation.id,
      workspaceSlug,
      organizationId: reservation.organization_id,
      roomId: reservation.room_id,
      guestId: reservation.guest_id,
      ratePlanId: reservation.rate_plan_id,
      roomScheduleBlockId: reservation.room_schedule_block_id,
      source: reservation.source,
      externalReservationId: reservation.external_reservation_id,
      idempotencyKey: reservation.idempotency_key,
      guestName: reservation.guest_name,
      roomNumber: reservation.room_number,
      roomTypeName: reservation.room_type_name,
      roomName: `${reservation.room_type_name} ${reservation.room_number}`,
      checkIn: reservation.check_in_date,
      checkOut: reservation.check_out_date,
      checkedInAt: reservation.checked_in_at,
      checkedOutAt: reservation.checked_out_at,
      status: reservation.status,
      rentAmount: Number(reservation.rent_amount),
      discountAmount: Number(reservation.discount_amount),
      managementFeeAmount: Number(reservation.management_fee_amount),
      utilityAmount: Number(reservation.utility_amount),
      cleaningFeeAmount: Number(reservation.cleaning_fee_amount),
      additionalFeeAmount: Number(reservation.additional_fee_amount),
      taxAmount: Number(reservation.tax_amount),
      depositAmount: Number(reservation.deposit_amount),
      accommodationTotalAmount: Number(reservation.accommodation_total_amount),
      totalChargeAmount: Number(reservation.total_charge_amount),
      currency: reservation.currency,
      bookedAt: reservation.booked_at,
      cancelledAt: reservation.cancelled_at,
      cancellationReason: reservation.cancellation_reason,
    };
  }

  private toPropertyStatus(status: string): OperatorPropertyStatus {
    if (status === "ACTIVE" || status === "DRAFT" || status === "PAUSED") {
      return status;
    }
    return "DRAFT";
  }

  private toPropertySummary(
    workspaceSlug: string,
    building: BuildingApiResponse,
    roomCount: number,
  ): OperatorPropertySummary {
    const location = toJsonObject(building.location);
    return {
      id: building.id,
      workspaceSlug,
      name: building.name,
      region:
        building.neighborhood ??
        (typeof location?.region === "string" ? location.region : ""),
      address: building.address,
      roomCount,
      status: this.toPropertyStatus(building.status),
    };
  }

  private toPropertyDetail(
    workspaceSlug: string,
    building: BuildingApiResponse,
    roomCount: number,
  ): OperatorPropertyDetail {
    return {
      ...this.toPropertySummary(workspaceSlug, building, roomCount),
      timezone: building.timezone || "Asia/Seoul",
      overview: building.overview ?? "",
      overviewImage: building.overview_image ?? "",
      neighborhood: building.neighborhood ?? "",
      location: toJsonObject(building.location),
      infra: toJsonList(building.infra),
      spots: toJsonList(building.spots),
      accommodationPolicy: toJsonObject(building.accommodation_policy),
      precautions: building.precautions ?? "",
    };
  }

  private toRatePlan(ratePlan: RatePlanApiResponse): OperatorRatePlan {
    return {
      id: ratePlan.id,
      roomTypeId: ratePlan.room_type_id,
      name: ratePlan.name,
      baseDailyRent: Number(ratePlan.base_daily_rent),
      defaultDeposit: Number(ratePlan.default_deposit),
      defaultCleaningFee: Number(ratePlan.default_cleaning_fee),
      defaultCheckInTime: ratePlan.default_check_in_time,
      defaultCheckOutTime: ratePlan.default_check_out_time,
      status: ratePlan.status,
      validFrom: ratePlan.valid_from,
      validTo: ratePlan.valid_to,
    };
  }

  private toRoomType(roomType: RoomTypeApiResponse): OperatorRoomType {
    return {
      id: roomType.id,
      buildingId: roomType.building_id,
      name: roomType.name,
      capacity: roomType.capacity,
      parking: roomType.parking ?? "",
      direction: roomType.direction ?? "",
      area: roomType.area === null ? null : Number(roomType.area),
      furniture: toJsonList(roomType.furniture),
      facility: toJsonList(roomType.facility),
      floorPlan: toStructuredValue(roomType.floor_plan),
      roomInfo: toJsonObject(roomType.room_info),
      ratePlans: (roomType.rate_plans ?? []).map((ratePlan) =>
        this.toRatePlan(ratePlan),
      ),
    };
  }

  private toRoom(room: RoomApiResponse): OperatorRoom {
    return {
      id: room.id,
      buildingId: room.building_id,
      roomTypeId: room.room_type_id,
      roomNumber: room.room_number,
      floor: room.floor ?? "",
      status: room.status,
      isPublished: room.is_published,
      floorInformation: toJsonObject(room.floor_information),
    };
  }

  private toBuildingPatch(
    patch: UpdateOperatorPropertyInput["patch"],
  ): Record<string, unknown> {
    const body: Record<string, unknown> = {};
    if (hasOwn(patch, "name")) body.name = patch.name;
    if (hasOwn(patch, "address")) body.address = patch.address;
    if (hasOwn(patch, "timezone")) body.timezone = patch.timezone;
    if (hasOwn(patch, "overview")) body.overview = patch.overview;
    if (hasOwn(patch, "overviewImage")) body.overview_image = patch.overviewImage;
    if (hasOwn(patch, "neighborhood")) body.neighborhood = patch.neighborhood;
    if (hasOwn(patch, "location")) body.location = patch.location;
    if (hasOwn(patch, "infra")) body.infra = patch.infra;
    if (hasOwn(patch, "spots")) body.spots = patch.spots;
    if (hasOwn(patch, "status")) body.status = patch.status;
    if (hasOwn(patch, "accommodationPolicy")) {
      body.accommodation_policy = patch.accommodationPolicy;
    }
    if (hasOwn(patch, "precautions")) body.precautions = patch.precautions;
    return body;
  }

  private toRoomTypeBody(roomType: OperatorRoomTypeDraft): Record<string, unknown> {
    return {
      name: roomType.name,
      capacity: roomType.capacity,
      parking: roomType.parking,
      direction: roomType.direction,
      area: roomType.area,
      furniture: roomType.furniture,
      facility: roomType.facility,
      floor_plan: roomType.floorPlan,
      room_info: roomType.roomInfo,
    };
  }

  private toRoomTypePatch(
    patch: UpdateOperatorRoomTypeInput["patch"],
  ): Record<string, unknown> {
    const body: Record<string, unknown> = {};
    if (hasOwn(patch, "name")) body.name = patch.name;
    if (hasOwn(patch, "capacity")) body.capacity = patch.capacity;
    if (hasOwn(patch, "parking")) body.parking = patch.parking;
    if (hasOwn(patch, "direction")) body.direction = patch.direction;
    if (hasOwn(patch, "area")) body.area = patch.area;
    if (hasOwn(patch, "furniture")) body.furniture = patch.furniture;
    if (hasOwn(patch, "facility")) body.facility = patch.facility;
    if (hasOwn(patch, "floorPlan")) body.floor_plan = patch.floorPlan;
    if (hasOwn(patch, "roomInfo")) body.room_info = patch.roomInfo;
    return body;
  }

  private toRatePlanBody(ratePlan: OperatorRatePlanDraft): Record<string, unknown> {
    return {
      name: ratePlan.name,
      base_daily_rent: ratePlan.baseDailyRent,
      default_deposit: ratePlan.defaultDeposit,
      default_cleaning_fee: ratePlan.defaultCleaningFee,
      default_check_in_time: ratePlan.defaultCheckInTime,
      default_check_out_time: ratePlan.defaultCheckOutTime,
      status: ratePlan.status,
      valid_from: ratePlan.validFrom,
      valid_to: ratePlan.validTo,
      stay_rules: ratePlan.stayRules.map((rule) => ({
        name: rule.name,
        min_stay_days: rule.minStayDays,
        discount_rate: rule.discountRate,
        deposit_override: rule.depositOverride,
        cleaning_fee_override: rule.cleaningFeeOverride,
        check_in_time_override: rule.checkInTimeOverride,
        check_out_time_override: rule.checkOutTimeOverride,
        status: rule.status,
      })),
    };
  }

  private toRoomPatch(
    patch: UpdateOperatorRoomInput["patch"],
  ): Record<string, unknown> {
    const body: Record<string, unknown> = {};
    if (hasOwn(patch, "roomTypeId")) body.room_type_id = patch.roomTypeId;
    if (hasOwn(patch, "roomNumber")) body.room_number = patch.roomNumber;
    if (hasOwn(patch, "floor")) body.floor = patch.floor;
    if (hasOwn(patch, "status")) body.status = patch.status;
    if (hasOwn(patch, "isPublished")) body.is_published = patch.isPublished;
    if (hasOwn(patch, "floorInformation")) {
      body.floor_information = patch.floorInformation;
    }
    return body;
  }
}
