export type DashboardMetricTrend = "up" | "down" | "neutral";

export type DashboardIssueTone = "normal" | "warning" | "danger";

export interface DashboardMetric {
  label: string;
  value: string;
  detail: string;
  trend: DashboardMetricTrend;
}

export interface DashboardOccupancy {
  label: string;
  value: number;
  rooms: string;
}

export interface DashboardArrival {
  name: string;
  room: string;
  date: string;
  status: string;
}

export interface DashboardIssue {
  label: string;
  value: string;
  tone: DashboardIssueTone;
}
