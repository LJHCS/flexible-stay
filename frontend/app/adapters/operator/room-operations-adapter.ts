import type {
  RoomCalendarItem,
  RoomOperationsRoom,
  RoomStatusOption,
} from "~/features/operator/rooms/types";

export type GetRoomOperationsOptions = {
  selectedDate: string;
  fromDate: string;
  toDate: string;
  buildingId?: string;
};

export type RoomOperationsSnapshot = {
  selectedDate: string;
  rooms: readonly RoomOperationsRoom[];
  calendarItems: readonly RoomCalendarItem[];
};

export type CreateRoomScheduleBlockInput = {
  roomId: string;
  startDate: string;
  endDate: string;
  blockType: "OWNER_BLOCK" | "MAINTENANCE";
  reason?: string | null;
};

export type CancelRoomScheduleBlockInput = {
  blockId: string;
  reason?: string | null;
};

export type RoomScheduleBlockMutationResult = {
  id: string;
  blockType: string;
  status: string;
  startAt: string;
  endAt: string;
  expiresAt: string | null;
  reason: string | null;
  reservationId: string | null;
};

export interface OperatorRoomOperationsAdapter {
  getOperations(
    workspaceSlug: string,
    options: GetRoomOperationsOptions,
  ): Promise<RoomOperationsSnapshot>;
  createBlock(
    workspaceSlug: string,
    input: CreateRoomScheduleBlockInput,
  ): Promise<RoomScheduleBlockMutationResult>;
  cancelBlock(
    workspaceSlug: string,
    input: CancelRoomScheduleBlockInput,
  ): Promise<RoomScheduleBlockMutationResult>;
}

export const roomOperationsStatusOptions: readonly RoomStatusOption[] = [
  { value: "available", label: "판매 가능" },
  { value: "active_hold", label: "활성 HOLD" },
  { value: "reserved", label: "예약 확정" },
  { value: "move_in", label: "입실 예정" },
  { value: "occupied", label: "재실 중" },
  { value: "move_out", label: "퇴실 예정" },
  { value: "maintenance", label: "정비 중" },
  { value: "blocked", label: "판매 중지" },
];

export function getTodayInTimeZone(timezone = "Asia/Seoul") {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function formatRoomFloor(floor: string) {
  return floor === "미지정" ? "층 미지정" : `${floor}층`;
}
