import type {
  RoomCalendarItem,
  RoomCalendarItemKind,
  RoomOperationBlockSummary,
  RoomOperationalStatus,
  RoomOperationsRoom,
  RoomReservationSummary,
} from "~/features/operator/rooms/types";
import type {
  CancelRoomScheduleBlockInput,
  CreateRoomScheduleBlockInput,
  GetRoomOperationsOptions,
  OperatorRoomOperationsAdapter,
  RoomOperationsSnapshot,
  RoomScheduleBlockMutationResult,
} from "./room-operations-adapter";
import type {
  AuthTokenProvider,
  OrganizationIdProvider,
} from "./api-operator-adapter";

type RoomOperationsApiReservation = {
  id: string;
  guest_name: string;
  status: string;
  start_at: string;
  end_at: string;
};

type RoomOperationsApiBlock = {
  id: string;
  block_type: string;
  status: string;
  start_at: string;
  end_at: string;
  expires_at: string | null;
  reason: string | null;
  reservation_id: string | null;
};

type RoomOperationsApiRoom = {
  id: string;
  building_id: string;
  building_name: string;
  room_type_id: string;
  room_number: string;
  floor: string | null;
  timezone: string;
  asset_status: string;
  sales_enabled: boolean;
  room_type_name: string;
  reservations: RoomOperationsApiReservation[];
  blocks: RoomOperationsApiBlock[];
};

type RoomOperationsApiResponse = {
  rooms: RoomOperationsApiRoom[];
};

type RoomOperationsRequestOptions = {
  method?: "GET" | "POST";
  body?: Record<string, unknown>;
  query?: Record<string, string | undefined>;
};

const ACTIVE_BLOCK_STATUSES = new Set(["ACTIVE", "HELD", "CONFIRMED"]);
const VISIBLE_RESERVATION_STATUSES = new Set([
  "CONFIRMED",
  "CHECKED_IN",
  "CHECKED_OUT",
]);

function responseStatus(error: unknown) {
  if (!error || typeof error !== "object") return undefined;
  const candidate = error as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
  };
  return candidate.response?.status ?? candidate.statusCode ?? candidate.status;
}

function requiredString(value: unknown, field: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Room operations response is missing ${field}.`);
  }
  return value;
}

function localDate(value: string, timezone: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Room operations response contains an invalid datetime.");
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function formatShortDate(value: string) {
  const [, month, day] = value.split("-");
  return `${Number(month)}월 ${Number(day)}일`;
}

function formatLocalDateTime(value: string, timezone: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "만료 시간 확인 필요";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: timezone,
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function isActiveRange(startDate: string, endDate: string, date: string) {
  return startDate <= date && date < endDate;
}

function reservationStatus(status: string): RoomReservationSummary["status"] {
  const normalized = status.toUpperCase();
  if (normalized === "REQUESTED") return "requested";
  if (normalized === "CONFIRMED") return "confirmed";
  if (normalized === "CHECKED_IN") return "checked_in";
  if (normalized === "CHECKED_OUT") return "checked_out";
  if (normalized === "CANCELLED") return "cancelled";
  if (normalized === "NO_SHOW") return "no_show";
  return "unknown";
}

function blockKind(
  blockType: string,
): Exclude<RoomCalendarItemKind, "reservation"> | null {
  const normalized = blockType.toUpperCase();
  if (normalized === "RESERVATION_CONFIRMED") return null;
  if (normalized === "RESERVATION_HOLD") return "hold";
  if (normalized.includes("MAINTENANCE") || normalized.includes("REPAIR")) {
    return "maintenance";
  }
  return "block";
}

function blockStatus(kind: RoomCalendarItemKind): RoomOperationalStatus {
  if (kind === "hold") return "active_hold";
  if (kind === "maintenance") return "maintenance";
  return "blocked";
}

function activeBlock(block: RoomOperationsApiBlock) {
  if (!ACTIVE_BLOCK_STATUSES.has(block.status.toUpperCase())) return false;
  if (block.block_type.toUpperCase() !== "RESERVATION_HOLD") return true;
  return !block.expires_at || new Date(block.expires_at).getTime() > Date.now();
}

function toReservationSummary(
  reservation: RoomOperationsApiReservation,
  timezone: string,
): RoomReservationSummary {
  return {
    id: reservation.id,
    guestName: reservation.guest_name || "고객 정보 없음",
    startDate: localDate(reservation.start_at, timezone),
    endDate: localDate(reservation.end_at, timezone),
    status: reservationStatus(reservation.status),
  };
}

function reservationCalendarItem(
  roomId: string,
  reservation: RoomOperationsApiReservation,
  timezone: string,
): RoomCalendarItem | null {
  const canonicalStatus = reservation.status.toUpperCase();
  if (!VISIBLE_RESERVATION_STATUSES.has(canonicalStatus)) return null;
  const summary = toReservationSummary(reservation, timezone);
  const status: RoomOperationalStatus =
    canonicalStatus === "CHECKED_IN" ? "occupied" : "reserved";
  return {
    id: `reservation-${reservation.id}`,
    roomId,
    kind: "reservation",
    status,
    startAt: summary.startDate,
    endAt: summary.endDate,
    label: `${summary.guestName} · ${status === "occupied" ? "재실" : "예약"}`,
    startLabel: `입실 · ${summary.guestName}`,
    endLabel: `퇴실 · ${summary.guestName}`,
    backendStatus: canonicalStatus,
    sourceStartAt: reservation.start_at,
    sourceEndAt: reservation.end_at,
    reservationId: reservation.id,
  };
}

function normalizeBlock(
  roomId: string,
  block: RoomOperationsApiBlock,
  timezone: string,
): RoomOperationBlockSummary {
  const kind = blockKind(block.block_type);
  return {
    id: block.id,
    roomId,
    blockType: block.block_type,
    backendStatus: block.status,
    sourceStartAt: block.start_at,
    sourceEndAt: block.end_at,
    startDate: localDate(block.start_at, timezone),
    endDate: localDate(block.end_at, timezone),
    expiresAt: block.expires_at,
    reason: block.reason,
    reservationId: block.reservation_id,
    kind,
    isActive: activeBlock(block),
  };
}

function normalizeMutationBlock(
  block: RoomOperationsApiBlock,
): RoomScheduleBlockMutationResult {
  return {
    id: block.id,
    blockType: block.block_type,
    status: block.status,
    startAt: block.start_at,
    endAt: block.end_at,
    expiresAt: block.expires_at,
    reason: block.reason,
    reservationId: block.reservation_id,
  };
}

function blockCalendarItem(block: RoomOperationBlockSummary): RoomCalendarItem | null {
  if (!block.isActive || !block.kind) return null;
  return {
    id: `block-${block.id}`,
    roomId: block.roomId,
    kind: block.kind,
    status: blockStatus(block.kind),
    startAt: block.startDate,
    endAt: block.endDate,
    label:
      block.reason?.trim() ||
      (block.kind === "hold"
        ? "예약 HOLD"
        : block.kind === "maintenance"
          ? "정비 일정"
          : "판매 중지"),
    backendStatus: block.backendStatus,
    sourceStartAt: block.sourceStartAt,
    sourceEndAt: block.sourceEndAt,
    blockType: block.blockType,
    expiresAt: block.expiresAt,
    reservationId: block.reservationId,
    reason: block.reason,
  };
}

function assetRestrictionStatus(room: RoomOperationsApiRoom) {
  const status = room.asset_status.toUpperCase();
  if (status.includes("MAINTENANCE") || status.includes("REPAIR")) {
    return "maintenance" as const;
  }
  if (!room.sales_enabled || !["ACTIVE", "AVAILABLE"].includes(status)) {
    return "blocked" as const;
  }
  return null;
}

function deriveRoomStatus(
  room: RoomOperationsApiRoom,
  selectedDate: string,
  reservations: RoomReservationSummary[],
  calendarItems: RoomCalendarItem[],
): RoomOperationalStatus {
  const assetRestriction = assetRestrictionStatus(room);
  if (assetRestriction) return assetRestriction;

  const activeOperations = calendarItems.filter(
    (item) =>
      item.kind !== "reservation" &&
      isActiveRange(item.startAt, item.endAt, selectedDate),
  );
  if (activeOperations.some((item) => item.status === "blocked")) {
    return "blocked";
  }
  if (activeOperations.some((item) => item.status === "maintenance")) {
    return "maintenance";
  }

  const departure = reservations.find(
    (reservation) => reservation.endDate === selectedDate,
  );
  if (departure) return "move_out";

  const activeReservation = reservations.find((reservation) =>
    isActiveRange(reservation.startDate, reservation.endDate, selectedDate),
  );
  if (activeReservation) {
    if (activeReservation.startDate === selectedDate) return "move_in";
    return activeReservation.status === "checked_in" ? "occupied" : "reserved";
  }

  const activeHold = activeOperations.find((item) => item.kind === "hold");
  return activeHold ? "active_hold" : "available";
}

function nextAction(
  status: RoomOperationalStatus,
  selectedDate: string,
  currentReservation: RoomReservationSummary | undefined,
  nextReservation: RoomReservationSummary | undefined,
  activeOperation: RoomCalendarItem | undefined,
  timezone: string,
) {
  if (activeOperation) {
    if (activeOperation.kind === "hold" && activeOperation.expiresAt) {
      return `HOLD · ${formatLocalDateTime(activeOperation.expiresAt, timezone)} 만료`;
    }
    return `${activeOperation.label} · ${formatShortDate(activeOperation.endAt)} 종료 예정`;
  }
  if (status === "move_in") return `${formatShortDate(selectedDate)} 입실 예정`;
  if (status === "move_out") return `${formatShortDate(selectedDate)} 퇴실 예정`;
  if (currentReservation) {
    return `${formatShortDate(currentReservation.endDate)} 퇴실 예정`;
  }
  if (nextReservation) {
    return `${formatShortDate(nextReservation.startDate)} 입실 예정`;
  }
  return status === "blocked" ? "판매 설정 확인 필요" : "즉시 판매 가능";
}

function normalizeRoom(
  room: RoomOperationsApiRoom,
  selectedDate: string,
): { room: RoomOperationsRoom; calendarItems: RoomCalendarItem[] } {
  const timezone = requiredString(room.timezone, "rooms[].timezone");
  const reservations = room.reservations
    .filter((reservation) =>
      VISIBLE_RESERVATION_STATUSES.has(reservation.status.toUpperCase()),
    )
    .map((reservation) => toReservationSummary(reservation, timezone))
    .sort((left, right) => left.startDate.localeCompare(right.startDate));
  const blocks = room.blocks.map((block) => normalizeBlock(room.id, block, timezone));
  const calendarItems = [
    ...room.reservations.map((reservation) =>
      reservationCalendarItem(room.id, reservation, timezone),
    ),
    ...blocks.map(blockCalendarItem),
  ].filter((item): item is RoomCalendarItem => Boolean(item));
  const status = deriveRoomStatus(room, selectedDate, reservations, calendarItems);
  const currentReservation = reservations.find(
    (reservation) =>
      isActiveRange(reservation.startDate, reservation.endDate, selectedDate) ||
      reservation.endDate === selectedDate,
  );
  const nextReservation = reservations.find(
    (reservation) => reservation.startDate > selectedDate,
  );
  const activeOperation = calendarItems.find(
    (item) =>
      item.kind !== "reservation" &&
      item.status === status &&
      isActiveRange(item.startAt, item.endAt, selectedDate),
  );
  const isSellable =
    !assetRestrictionStatus(room) &&
    !calendarItems.some((item) =>
      isActiveRange(item.startAt, item.endAt, selectedDate),
    );
  const activity = calendarItems
    .slice()
    .sort((left, right) => right.startAt.localeCompare(left.startAt))
    .slice(0, 3)
    .map(
      (item) =>
        `${item.label} · ${formatShortDate(item.startAt)}–${formatShortDate(item.endAt)}`,
    );

  return {
    room: {
      id: room.id,
      buildingId: room.building_id,
      buildingName: requiredString(room.building_name, "rooms[].building_name"),
      roomTypeId: room.room_type_id,
      roomNumber: room.room_number,
      floor: room.floor?.trim() || "미지정",
      roomTypeName: room.room_type_name,
      timezone,
      assetStatus: room.asset_status,
      salesEnabled: room.sales_enabled,
      isSellable,
      status,
      ...(currentReservation ? { currentReservation } : {}),
      ...(nextReservation ? { nextReservation } : {}),
      blocks,
      nextAction: nextAction(
        status,
        selectedDate,
        currentReservation,
        nextReservation,
        activeOperation,
        timezone,
      ),
      activity: activity.length
        ? activity
        : [`자산 상태 ${room.asset_status} · 연결된 일정 없음`],
    },
    calendarItems,
  };
}

export function normalizeRoomOperations(
  response: RoomOperationsApiResponse,
  selectedDate: string,
): RoomOperationsSnapshot {
  if (!response || !Array.isArray(response.rooms)) {
    throw new Error("객실 운영 응답 형식이 올바르지 않습니다.");
  }
  const normalized = response.rooms.map((room) => normalizeRoom(room, selectedDate));
  return {
    selectedDate,
    rooms: normalized.map((item) => item.room),
    calendarItems: normalized.flatMap((item) => item.calendarItems),
  };
}

export class ApiRoomOperationsAdapter implements OperatorRoomOperationsAdapter {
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
      throw new Error("현재 워크스페이스에 접근할 권한이 없습니다.");
    }
    return encodeURIComponent(organizationId);
  }

  private async request<T>(path: string, options: RoomOperationsRequestOptions) {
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

  async getOperations(
    workspaceSlug: string,
    options: GetRoomOperationsOptions,
  ) {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<RoomOperationsApiResponse>(
      `/admin/organizations/${organizationId}/room-operations`,
      {
        query: {
          building_id: options.buildingId,
          from_date: options.fromDate,
          to_date: options.toDate,
        },
      },
    );
    return normalizeRoomOperations(response, options.selectedDate);
  }

  async createBlock(
    workspaceSlug: string,
    input: CreateRoomScheduleBlockInput,
  ): Promise<RoomScheduleBlockMutationResult> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<RoomOperationsApiBlock>(
      `/admin/organizations/${organizationId}/room-operations/blocks`,
      {
        method: "POST",
        body: {
          room_id: input.roomId,
          start_date: input.startDate,
          end_date: input.endDate,
          block_type: input.blockType,
          reason: input.reason ?? null,
        },
      },
    );
    return normalizeMutationBlock(response);
  }

  async cancelBlock(
    workspaceSlug: string,
    input: CancelRoomScheduleBlockInput,
  ): Promise<RoomScheduleBlockMutationResult> {
    const organizationId = this.resolveOrganizationId(workspaceSlug);
    const response = await this.request<RoomOperationsApiBlock>(
      `/admin/organizations/${organizationId}/room-operations/blocks/${encodeURIComponent(input.blockId)}/cancel`,
      {
        method: "POST",
        body: {
          reason: input.reason ?? "Cancelled by operator",
        },
      },
    );
    return normalizeMutationBlock(response);
  }
}
