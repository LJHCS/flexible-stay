export type DashboardMetricUnit = "count" | "percent" | "room_night";

export type DashboardActionSeverity = "info" | "warning" | "critical";

export type DashboardActionKind =
  | "conflict"
  | "arrival"
  | "departure"
  | "block_start"
  | "block_end";

export type DashboardRoomDisplayStatus =
  | "available"
  | "active_hold"
  | "reserved"
  | "move_in"
  | "occupied"
  | "move_out"
  | "maintenance"
  | "blocked";

export type DashboardRoomStateTone =
  | "available"
  | "hold"
  | "occupied"
  | "arrival"
  | "departure"
  | "restricted";

export interface DashboardDrilldown {
  path: "/admin/reservations" | "/admin/rooms";
  query: Record<string, string>;
}

export interface DashboardMetric {
  key:
    | "current_occupancy"
    | "available_rooms"
    | "today_moves"
    | "average_otb_occupancy";
  label: string;
  value: number;
  unit: DashboardMetricUnit;
  suffix?: "실" | "건" | "객실박";
  numerator?: number;
  denominator?: number;
  detail: string;
  asOf: string;
  drilldown: DashboardDrilldown;
}

export interface DashboardConfirmedInventoryPoint {
  date: string;
  saleRestricted: number;
  confirmedOccupied: number;
  activeHolds: number;
  available: number;
  conflictCount: number;
  totalInventoryRooms: number;
}

export interface DashboardActivityPoint {
  date: string;
  moveIns: number;
  moveOuts: number;
}

export interface DashboardActionItem {
  id: string;
  kind: DashboardActionKind;
  label: string;
  detail: string;
  count: number;
  severity: DashboardActionSeverity;
  dueAt?: string;
  drilldown: DashboardDrilldown;
}

export interface DashboardRoomState {
  key: string;
  label: string;
  count: number;
  tone: DashboardRoomStateTone;
  drilldown: DashboardDrilldown;
}

export type DashboardSection<T> =
  | { status: "loading" }
  | { status: "ok"; data: T }
  | { status: "error"; errorCode: string; message: string };

export interface DashboardOverview {
  buildingId: string;
  asOf: string;
  timezone: string;
  snapshotAt: string;
  generatedAt: string;
  dataVersion: string;
  sections: {
    alerts: DashboardSection<DashboardActionItem[]>;
    todayTasks: DashboardSection<DashboardActionItem[]>;
    metrics: DashboardSection<DashboardMetric[]>;
    confirmedInventory: DashboardSection<
      DashboardConfirmedInventoryPoint[]
    >;
    activity: DashboardSection<DashboardActivityPoint[]>;
    roomStateSummary: DashboardSection<DashboardRoomState[]>;
  };
}

export type DashboardSourceReservationStatus =
  | "confirmed"
  | "checked_in"
  | "checked_out";

export type DashboardSourceScheduleKind =
  | "reservation"
  | "hold"
  | "maintenance"
  | "block";

export interface DashboardSourceRoom {
  id: string;
  status: DashboardRoomDisplayStatus;
  lifecycleStatus: "active" | "out_of_service" | "retired";
  salesEnabled: boolean;
}

export interface DashboardSourceScheduleItem {
  id: string;
  roomId: string;
  kind: DashboardSourceScheduleKind;
  startAt: string;
  endAt: string;
  reservationStatus?: DashboardSourceReservationStatus;
  linkedReservationId?: string;
}

export interface DashboardHomeSource {
  buildingId: string;
  asOf: string;
  timezone: string;
  snapshotAt: string;
  generatedAt: string;
  dataVersion: string;
  rooms: DashboardSourceRoom[];
  scheduleItems: DashboardSourceScheduleItem[];
}
