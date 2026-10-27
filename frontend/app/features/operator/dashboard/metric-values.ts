import type { DashboardOverview } from "./types";

const countLabel = (value: number | undefined) =>
  value !== undefined && Number.isFinite(value) && value >= 0
    ? String(value)
    : "—";

/** 한 구역의 조회 실패가 다른 구역의 정상 집계를 가리지 않도록 각각 판정합니다. */
export function getDashboardMetricValues(overview: DashboardOverview) {
  const { todayTasks, metrics, alerts } = overview.sections;
  const tasks = todayTasks.status === "ok" ? todayTasks.data : [];
  const occupancy = metrics.status === "ok"
    ? metrics.data.find((metric) => metric.key === "current_occupancy")?.value
    : undefined;
  const alertCount = alerts.status === "ok"
    ? alerts.data.reduce((sum, item) => sum + item.count, 0)
    : undefined;

  return {
    arrivals: countLabel(tasks.find((item) => item.kind === "arrival")?.count),
    departures: countLabel(tasks.find((item) => item.kind === "departure")?.count),
    occupancy: occupancy !== undefined && Number.isFinite(occupancy)
      ? `${Math.round(occupancy)}%`
      : "—",
    alerts: countLabel(alertCount),
  };
}
