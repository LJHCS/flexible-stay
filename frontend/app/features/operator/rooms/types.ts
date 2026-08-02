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
  status: "confirmed" | "checked_in" | "checking_out";
}

export interface RoomOperationsRoom {
  id: string;
  buildingId: string;
  roomTypeId: string;
  roomNumber: string;
  floor: number;
  roomTypeName: string;
  status: RoomOperationalStatus;
  currentReservation?: RoomReservationSummary;
  nextReservation?: RoomReservationSummary;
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
}

export interface RoomStatusOption {
  value: RoomOperationalStatus;
  label: string;
}

export interface RoomOperationsQueryState {
  view: RoomOperationsView;
  date: string;
  floor: number | null;
  roomTypeId: string;
  statuses: RoomOperationalStatus[];
  sellableOnly: boolean;
  query: string;
  sort: RoomOperationsSort;
  range: RoomCalendarRange;
}
