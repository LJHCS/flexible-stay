import { createDashboardOverview } from "./dashboard-home.mapper";
import type {
  DashboardHomeSource,
  DashboardRoomDisplayStatus,
  DashboardSourceRoom,
} from "./dashboard-home.types";

export const DASHBOARD_HOME_AS_OF = "2026-07-30";

function activeRoom(
  id: string,
  status: DashboardRoomDisplayStatus,
): DashboardSourceRoom {
  return {
    id,
    status,
    lifecycleStatus: "active",
    salesEnabled: true,
  };
}

// 실제 API 연결 전에도 서버 집계 응답과 같은 숫자형 계약을 검증하기 위한 Mock 원천이다.
export const dashboardHomeSource = {
  buildingId: "building-jinsung",
  asOf: DASHBOARD_HOME_AS_OF,
  timezone: "Asia/Seoul",
  snapshotAt: "2026-07-30T09:30:00+09:00",
  generatedAt: "2026-07-30T09:30:01+09:00",
  dataVersion: "dashboard-home-mock-v4",
  rooms: [
    activeRoom("room-401", "occupied"),
    activeRoom("room-402", "move_in"),
    activeRoom("room-403", "available"),
    activeRoom("room-404", "active_hold"),
    activeRoom("room-301", "available"),
    activeRoom("room-302", "occupied"),
    activeRoom("room-303", "move_out"),
    activeRoom("room-304", "maintenance"),
    activeRoom("room-201", "available"),
    activeRoom("room-202", "occupied"),
    activeRoom("room-203", "blocked"),
    activeRoom("room-204", "available"),
  ],
  scheduleItems: [
    {
      id: "reservation-401",
      roomId: "room-401",
      kind: "reservation",
      startAt: "2026-07-10",
      endAt: "2026-08-15",
      reservationStatus: "checked_in",
    },
    {
      id: "reservation-402",
      roomId: "room-402",
      kind: "reservation",
      startAt: "2026-07-30",
      endAt: "2026-08-28",
      reservationStatus: "confirmed",
    },
    {
      id: "reservation-404",
      roomId: "room-404",
      kind: "reservation",
      startAt: "2026-08-04",
      endAt: "2026-08-20",
      reservationStatus: "confirmed",
    },
    {
      id: "hold-404",
      roomId: "room-404",
      kind: "hold",
      startAt: "2026-07-30",
      endAt: "2026-08-01",
    },
    {
      id: "reservation-301",
      roomId: "room-301",
      kind: "reservation",
      startAt: "2026-08-01",
      endAt: "2026-08-31",
      reservationStatus: "confirmed",
    },
    {
      id: "reservation-302",
      roomId: "room-302",
      kind: "reservation",
      startAt: "2026-07-12",
      endAt: "2026-08-10",
      reservationStatus: "checked_in",
    },
    {
      id: "reservation-303",
      roomId: "room-303",
      kind: "reservation",
      startAt: "2026-07-01",
      endAt: "2026-07-30",
      reservationStatus: "checked_in",
    },
    {
      id: "maintenance-304",
      roomId: "room-304",
      kind: "maintenance",
      startAt: "2026-07-28",
      endAt: "2026-08-03",
    },
    {
      id: "reservation-201",
      roomId: "room-201",
      kind: "reservation",
      startAt: "2026-08-06",
      endAt: "2026-09-05",
      reservationStatus: "confirmed",
    },
    {
      id: "reservation-202",
      roomId: "room-202",
      kind: "reservation",
      startAt: "2026-07-20",
      endAt: "2026-08-02",
      reservationStatus: "checked_in",
    },
    {
      id: "block-203",
      roomId: "room-203",
      kind: "block",
      startAt: "2026-07-27",
      endAt: "2026-08-06",
    },
  ],
} satisfies DashboardHomeSource;

export const dashboardHomeOverview = createDashboardOverview(
  dashboardHomeSource,
);
