export type RoomOperationsView = "status" | "calendar";

export type RoomOperationsSort = "room_number" | "floor" | "status";

export type RoomCalendarRange = "14d" | "month" | "60d";

export type RoomOperationalStatus =
  | "available"
  | "active_hold"
  | "reserved"
  | "move_in"
  | "occupied"
  | "move_out"
  | "maintenance"
  | "blocked";

export type RoomCalendarItemKind =
  | "reservation"
  | "hold"
  | "maintenance"
  | "block";

export interface RoomReservationSummary {
  id: string;
  guestName: string;
  startDate: string;
  endDate: string;
  status:
    | "requested"
    | "confirmed"
    | "checked_in"
    | "checking_out"
    | "checked_out"
    | "cancelled"
    | "no_show"
    | "unknown";
}

export interface RoomOperationBlockSummary {
  id: string;
  roomId: string;
  blockType: string;
  backendStatus: string;
  sourceStartAt: string;
  sourceEndAt: string;
  startDate: string;
  endDate: string;
  expiresAt: string | null;
  reason: string | null;
  reservationId: string | null;
  kind: Exclude<RoomCalendarItemKind, "reservation"> | null;
  isActive: boolean;
}

export interface RoomOperationsRoom {
  id: string;
  buildingId: string;
  buildingName: string;
  roomTypeId: string;
  roomNumber: string;
  floor: string;
  roomTypeName: string;
  timezone: string;
  assetStatus: string;
  salesEnabled: boolean;
  isSellable: boolean;
  status: RoomOperationalStatus;
  currentReservation?: RoomReservationSummary;
  nextReservation?: RoomReservationSummary;
  /** Complete block metadata returned by room-operations, including inactive blocks. */
  blocks?: readonly RoomOperationBlockSummary[];
  nextAction: string;
  activity: string[];
}

export interface RoomCalendarItem {
  id: string;
  roomId: string;
  kind: RoomCalendarItemKind;
  status: RoomOperationalStatus;
  startAt: string;
  endAt: string;
  label: string;
  startLabel?: string;
  endLabel?: string;
  /** Exact backend metadata retained for operator drill-down. */
  backendStatus?: string;
  sourceStartAt?: string;
  sourceEndAt?: string;
  blockType?: string;
  expiresAt?: string | null;
  reservationId?: string | null;
  reason?: string | null;
}

export interface RoomStatusOption {
  value: RoomOperationalStatus;
  label: string;
}

export interface RoomOperationsQueryState {
  view: RoomOperationsView;
  date: string;
  buildingId: string;
  floor: string | null;
  roomTypeId: string;
  statuses: RoomOperationalStatus[];
  sellableOnly: boolean;
  query: string;
  sort: RoomOperationsSort;
  range: RoomCalendarRange;
}
