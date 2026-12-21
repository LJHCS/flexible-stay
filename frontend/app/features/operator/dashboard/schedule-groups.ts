import type { OperatorRoom } from "../../../adapters/operator/property-adapter";
import { operatorRoutes } from "../../../routes/operator-routes.ts";
import type { OperatorReservationSummary } from "../reservations/types";
import type { OperationTask } from "../operations/types";

export type DashboardScheduleKind = "arrival" | "departure" | "cleaning";
export type DashboardScheduleLoadState = "loading" | "ready" | "error";

export interface DashboardScheduleRow {
  id: string;
  timeLabel: string;
  roomLabel: string;
  statusLabel: string;
  statusTone: "pending" | "complete" | "in-progress";
  note: string;
  to?: string;
}

export interface DashboardScheduleGroup {
  id: DashboardScheduleKind;
  label: string;
  count: number | null;
  rows: DashboardScheduleRow[];
  unavailable: boolean;
  unavailableMessage?: string;
  unresolvedCount: number;
}

type ScheduleReservation = Pick<
  OperatorReservationSummary,
  "id" | "workspaceSlug" | "roomId" | "checkIn" | "checkOut" | "status"
>;
type ScheduleRoom = Pick<OperatorRoom, "id" | "buildingId" | "roomNumber">;

export interface BuildDashboardScheduleGroupsInput {
  workspaceSlug: string;
  asOf: string;
  reservations: readonly ScheduleReservation[];
  rooms: readonly ScheduleRoom[];
  tasks?: readonly OperationTask[] | null;
  buildingId?: string;
  previewLimit?: number;
}

const ACTIVE_SCHEDULE_STATUSES = new Set([
  "CONFIRMED",
  "CHECKED_IN",
  "CHECKED_OUT",
]);

function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function roomLabel(room: ScheduleRoom): string {
  const number = room.roomNumber.trim();
  if (!number) return "객실명 확인 필요";
  return number.endsWith("호") ? number : `${number}호`;
}

function makeRow(
  reservation: ScheduleReservation,
  room: ScheduleRoom,
  kind: "arrival" | "departure",
  workspaceSlug: string,
): DashboardScheduleRow {
  const isComplete = kind === "arrival"
    ? reservation.status === "CHECKED_IN" || reservation.status === "CHECKED_OUT"
    : reservation.status === "CHECKED_OUT";
  const action = kind === "arrival" ? "입실" : "퇴실";

  return {
    id: reservation.id,
    // 예약 계약에는 예정 시각이 없으므로 실제 처리 시각을 예정 시각으로 바꾸지 않습니다.
    timeLabel: "미정",
    roomLabel: roomLabel(room),
    statusLabel: isComplete ? "완료" : "예정",
    statusTone: isComplete ? "complete" : "pending",
    note: isComplete ? `${action} 처리 완료` : `${action} 예정`,
    to: operatorRoutes.reservation(workspaceSlug, reservation.id),
  };
}

export function buildDashboardScheduleGroups(
  input: BuildDashboardScheduleGroupsInput,
): DashboardScheduleGroup[] {
  const groups: DashboardScheduleGroup[] = [
    { id: "arrival", label: "입실", count: 0, rows: [], unavailable: false, unresolvedCount: 0 },
    { id: "departure", label: "퇴실", count: 0, rows: [], unavailable: false, unresolvedCount: 0 },
    {
      id: "cleaning",
      label: "청소",
      count: null,
      rows: [],
      unavailable: !input.tasks,
      unavailableMessage: input.tasks === null
        ? "청소 일정을 불러오지 못했습니다. 자금 현황에서 새로고침해 주세요."
        : "청소 일정을 불러오는 중입니다.",
      unresolvedCount: 0,
    },
  ];

  if (!isISODate(input.asOf)) {
    return groups.map((group) => ({
      ...group,
      count: null,
      unavailable: true,
      unavailableMessage: "일정 기준일을 확인해 주세요.",
    }));
  }

  const roomsById = new Map(input.rooms.map((room) => [room.id, room]));
  const buildingId = input.buildingId?.trim();
  const previewLimit = Number.isFinite(input.previewLimit)
    ? Math.max(1, Math.min(10, Math.trunc(input.previewLimit!)))
    : 3;

  for (const reservation of input.reservations) {
    if (
      reservation.workspaceSlug !== input.workspaceSlug ||
      !ACTIVE_SCHEDULE_STATUSES.has(reservation.status)
    ) continue;

    const room = roomsById.get(reservation.roomId);
    for (const group of groups) {
      if (group.id === "cleaning") continue;
      const eventDate = group.id === "arrival" ? reservation.checkIn : reservation.checkOut;
      if (eventDate !== input.asOf) continue;

      if (!room) {
        // 객실 연결이 없으면 어느 지점의 예약인지 추측하지 않습니다.
        if (!buildingId) group.unresolvedCount += 1;
        continue;
      }
      if (buildingId && room.buildingId !== buildingId) continue;
      group.rows.push(makeRow(reservation, room, group.id, input.workspaceSlug));
    }
  }

  for (const task of input.tasks ?? []) {
    if (task.category !== "청소" || task.dueDate !== input.asOf) continue;
    if (buildingId && task.buildingId !== buildingId) continue;
    groups[2]!.rows.push({
      id: task.id,
      timeLabel: "미정",
      roomLabel: task.room || task.buildingName,
      statusLabel: { open: "접수", progress: "진행 중", waiting: "대기", done: "완료" }[task.status],
      statusTone: task.status === "done" ? "complete" : task.status === "progress" ? "in-progress" : "pending",
      note: [task.title, task.assignee].filter(Boolean).join(" · "),
      to: operatorRoutes.exceptions(input.workspaceSlug) + "?task_id=" + encodeURIComponent(task.id),
    });
  }

  for (const group of groups) {
    if (group.unavailable) continue;
    group.rows.sort((left, right) =>
      left.roomLabel.localeCompare(right.roomLabel, "ko-KR", { numeric: true }) ||
      left.id.localeCompare(right.id),
    );
    group.count = group.rows.length;
    group.rows = group.rows.slice(0, previewLimit);
  }

  return groups;
}

export function getScheduleCountLabel(
  group: DashboardScheduleGroup,
  status: DashboardScheduleLoadState,
): string {
  return status === "ready" && group.count !== null ? String(group.count) : "—";
}
