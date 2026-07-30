export type DashboardMetricTrend = "up" | "down" | "neutral";

export type DashboardAlertTone = "critical" | "warning" | "info";

export type DashboardView = "rooms" | "calendar";

export type RoomOperationalStatus =
  | "available"
  | "reserved"
  | "move_in"
  | "occupied"
  | "move_out"
  | "cleaning"
  | "maintenance"
  | "blocked";

export type DashboardCalendarItemKind =
  | "reservation"
  | "cleaning"
  | "maintenance"
  | "block";

export interface DashboardMetric {
  label: string;
  value: string;
  detail: string;
  trend: DashboardMetricTrend;
}

export interface DashboardAlert {
  id: string;
  label: string;
  detail: string;
  count: number;
  tone: DashboardAlertTone;
  href?: string;
  filterStatus?: RoomOperationalStatus;
}

export interface DashboardTask {
  id: string;
  label: string;
  detail: string;
  count: number;
  status: RoomOperationalStatus;
}

export interface DashboardReservationSummary {
  id: string;
  guestName: string;
  startDate: string;
  endDate: string;
  status: "confirmed" | "checked_in" | "checking_out";
  paymentStatus: "paid" | "partial" | "overdue";
}

export interface DashboardRoom {
  id: string;
  buildingId: string;
  roomTypeId: string;
  roomNumber: string;
  floor: number;
  roomTypeName: string;
  status: RoomOperationalStatus;
  currentReservation?: DashboardReservationSummary;
  nextReservation?: DashboardReservationSummary;
  nextAction: string;
  activity: string[];
}

export interface DashboardCalendarItem {
  id: string;
  roomId: string;
  kind: DashboardCalendarItemKind;
  status: RoomOperationalStatus;
  startAt: string;
  endAt: string;
  label: string;
  startLabel?: string;
  endLabel?: string;
}

export interface DashboardStatusOption {
  value: RoomOperationalStatus;
  label: string;
}
