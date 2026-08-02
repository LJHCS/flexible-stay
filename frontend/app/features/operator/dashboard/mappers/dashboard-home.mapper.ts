import type {
  DashboardActionItem,
  DashboardActivityPoint,
  DashboardConfirmedInventoryPoint,
  DashboardHomeSource,
  DashboardMetric,
  DashboardOverview,
  DashboardRoomDisplayStatus,
  DashboardRoomState,
  DashboardSourceScheduleItem,
} from "../types";
import { operatorRoutes } from "../../../../routes/operator-routes.ts";

const INVENTORY_WINDOW_DAYS = 30;
const ACTIVITY_WINDOW_DAYS = 7;

const INVENTORY_RESERVATION_STATUSES = new Set([
  "confirmed",
  "checked_in",
]);

const ACTIVITY_RESERVATION_STATUSES = new Set([
  "confirmed",
  "checked_in",
  "checked_out",
]);

const SALE_RESTRICTION_KINDS = new Set([
  "maintenance",
  "block",
]);

function parseISODate(value: string) {
  return new Date(`${value}T12:00:00Z`);
}

function toISODate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(value: string, amount: number) {
  const date = parseISODate(value);
  date.setUTCDate(date.getUTCDate() + amount);
  return toISODate(date);
}

function isActiveOnDate(item: DashboardSourceScheduleItem, date: string) {
  return item.startAt <= date && date < item.endAt;
}

function isInventoryReservation(item: DashboardSourceScheduleItem) {
  return (
    item.kind === "reservation" &&
    Boolean(
      item.reservationStatus &&
        INVENTORY_RESERVATION_STATUSES.has(item.reservationStatus),
    )
  );
}

function isActivityReservation(item: DashboardSourceScheduleItem) {
  return (
    item.kind === "reservation" &&
    Boolean(
      item.reservationStatus &&
        ACTIVITY_RESERVATION_STATUSES.has(item.reservationStatus),
    )
  );
}

function isIndependentSaleRestriction(item: DashboardSourceScheduleItem) {
  return (
    SALE_RESTRICTION_KINDS.has(item.kind) && !item.linkedReservationId
  );
}

function isManagedRoom(room: DashboardHomeSource["rooms"][number]) {
  return room.lifecycleStatus !== "retired";
}

function hasStaticSaleRestriction(
  room: DashboardHomeSource["rooms"][number],
) {
  return room.salesEnabled === false || room.lifecycleStatus === "out_of_service";
}

function roomHasConflict(
  items: DashboardSourceScheduleItem[],
  hasStaticRestriction = false,
) {
  const reservations = items.filter(isInventoryReservation);
  const holds = items.filter((item) => item.kind === "hold");
  const restrictions = items.filter(isIndependentSaleRestriction);
  const restrictionSourceCount =
    restrictions.length + Number(hasStaticRestriction);
  const activeSourceCount =
    Number(reservations.length > 0) +
    Number(holds.length > 0) +
    Number(restrictionSourceCount > 0);

  return (
    reservations.length > 1 ||
    holds.length > 1 ||
    restrictionSourceCount > 1 ||
    activeSourceCount > 1
  );
}

export function buildConfirmedInventoryPoints(
  source: DashboardHomeSource,
  days = INVENTORY_WINDOW_DAYS,
): DashboardConfirmedInventoryPoint[] {
  const managedRooms = source.rooms.filter(isManagedRoom);
  const itemsByRoom = new Map<string, DashboardSourceScheduleItem[]>();

  source.scheduleItems.forEach((item) => {
    const roomItems = itemsByRoom.get(item.roomId) ?? [];
    roomItems.push(item);
    itemsByRoom.set(item.roomId, roomItems);
  });

  return Array.from({ length: days }, (_, dayIndex) => {
    const date = addDays(source.asOf, dayIndex);
    let saleRestricted = 0;
    let confirmedOccupied = 0;
    let activeHolds = 0;
    let available = 0;
    let conflictCount = 0;

    managedRooms.forEach((room) => {
      const activeItems = (itemsByRoom.get(room.id) ?? []).filter((item) =>
        isActiveOnDate(item, date),
      );
      const hasRestriction =
        hasStaticSaleRestriction(room) ||
        activeItems.some(isIndependentSaleRestriction);
      const hasConfirmedReservation = activeItems.some(isInventoryReservation);
      const hasActiveHold = activeItems.some((item) => item.kind === "hold");

      if (roomHasConflict(activeItems, hasStaticSaleRestriction(room))) {
        conflictCount += 1;
      }

      // 같은 객실·날짜가 반드시 하나의 재고 상태에만 들어가도록 우선순위를 고정한다.
      if (hasRestriction) saleRestricted += 1;
      else if (hasConfirmedReservation) confirmedOccupied += 1;
      else if (hasActiveHold) activeHolds += 1;
      else available += 1;
    });

    return {
      date,
      saleRestricted,
      confirmedOccupied,
      activeHolds,
      available,
      conflictCount,
      totalInventoryRooms: managedRooms.length,
    };
  });
}

export function buildActivityPoints(
  source: DashboardHomeSource,
  days = ACTIVITY_WINDOW_DAYS,
): DashboardActivityPoint[] {
  const reservations = source.scheduleItems.filter(isActivityReservation);

  return Array.from({ length: days }, (_, dayIndex) => {
    const date = addDays(source.asOf, dayIndex);
    return {
      date,
      moveIns: reservations.filter((item) => item.startAt === date).length,
      moveOuts: reservations.filter((item) => item.endAt === date).length,
    };
  });
}

function buildMetrics(
  source: DashboardHomeSource,
  inventory: DashboardConfirmedInventoryPoint[],
  activity: DashboardActivityPoint[],
  workspaceSlug: string,
): DashboardMetric[] {
  const todayInventory = inventory[0];
  const managedRoomIds = new Set(
    source.rooms.filter(isManagedRoom).map((room) => room.id),
  );
  const currentOccupiedRoomIds = new Set(
    source.scheduleItems
      .filter(
        (item) =>
          item.kind === "reservation" &&
          item.reservationStatus === "checked_in" &&
          managedRoomIds.has(item.roomId),
      )
      .map((item) => item.roomId),
  );
  const currentOccupied = currentOccupiedRoomIds.size;
  const operatingRooms = todayInventory
    ? todayInventory.totalInventoryRooms - todayInventory.saleRestricted
    : managedRoomIds.size;
  const todayMoves = (activity[0]?.moveIns ?? 0) + (activity[0]?.moveOuts ?? 0);
  const confirmedRoomNights = inventory.reduce(
    (sum, point) => sum + point.confirmedOccupied,
    0,
  );
  const operatingRoomNights = inventory.reduce(
    (sum, point) =>
      sum + point.totalInventoryRooms - point.saleRestricted,
    0,
  );
  const occupancyRate = operatingRooms
    ? (currentOccupied / operatingRooms) * 100
    : 0;
  const averageOtbOccupancy = operatingRoomNights
    ? (confirmedRoomNights / operatingRoomNights) * 100
    : 0;

  return [
    {
      key: "current_occupancy",
      label: "현재 재실률",
      value: roundToOneDecimal(occupancyRate),
      unit: "percent",
      numerator: currentOccupied,
      denominator: operatingRooms,
      detail: `체크인 완료 ${currentOccupied}실 / 운영 가능 ${operatingRooms}실`,
      asOf: source.asOf,
      drilldown: {
        path: operatorRoutes.rooms(workspaceSlug),
        query: {
          view: "status",
          date: source.asOf,
          status: "move_out,occupied",
        },
      },
    },
    {
      key: "available_rooms",
      label: "오늘 판매 가능 객실",
      value: todayInventory?.available ?? 0,
      unit: "count",
      suffix: "실",
      detail: "퇴실일 재판매 가능 재고 포함",
      asOf: source.asOf,
      drilldown: {
        path: operatorRoutes.rooms(workspaceSlug),
        query: { view: "status", date: source.asOf, sellable: "true" },
      },
    },
    {
      key: "today_moves",
      label: "오늘 이동 건수",
      value: todayMoves,
      unit: "count",
      suffix: "건",
      detail: `입주 ${activity[0]?.moveIns ?? 0}건 · 퇴실 ${activity[0]?.moveOuts ?? 0}건`,
      asOf: source.asOf,
      drilldown: {
        path: operatorRoutes.reservations(workspaceSlug),
        query: { activity_date: source.asOf },
      },
    },
    {
      key: "average_otb_occupancy",
      label: "향후 30일 평균 확정 점유율",
      value: roundToOneDecimal(averageOtbOccupancy),
      unit: "percent",
      numerator: confirmedRoomNights,
      denominator: operatingRoomNights,
      detail: `확정 ${confirmedRoomNights}객실박 / 운영 가능 ${operatingRoomNights}객실박`,
      asOf: source.asOf,
      drilldown: {
        path: operatorRoutes.rooms(workspaceSlug),
        query: { view: "calendar", date: source.asOf, range: "month" },
      },
    },
  ];
}

function buildAlerts(
  source: DashboardHomeSource,
  inventory: DashboardConfirmedInventoryPoint[],
  workspaceSlug: string,
): DashboardActionItem[] {
  const currentConflictCount = inventory[0]?.conflictCount ?? 0;
  if (!currentConflictCount) return [];

  return [
    {
      id: "inventory-conflict",
      kind: "conflict",
      label: "재고 일정 충돌 확인",
      detail: "독립된 예약·HOLD·판매 제한 일정이 겹쳐 있습니다.",
      count: currentConflictCount,
      severity: "critical",
      drilldown: {
        path: operatorRoutes.rooms(workspaceSlug),
        query: { view: "calendar", date: source.asOf },
      },
    },
  ];
}

function buildTodayTasks(
  source: DashboardHomeSource,
  activity: DashboardActivityPoint[],
  workspaceSlug: string,
): DashboardActionItem[] {
  const today = activity[0] ?? {
    date: source.asOf,
    moveIns: 0,
    moveOuts: 0,
  };
  const operationalBlocks = source.scheduleItems.filter(
    (item) => item.kind === "maintenance" || item.kind === "block",
  );
  const starts = operationalBlocks.filter(
    (item) => item.startAt === source.asOf,
  ).length;
  const ends = operationalBlocks.filter(
    (item) => item.endAt === source.asOf,
  ).length;

  return [
    {
      id: "today-arrivals",
      kind: "arrival",
      label: "오늘 입주",
      detail: "입주 준비와 확인이 필요한 예약",
      count: today.moveIns,
      severity: "info",
      dueAt: source.asOf,
      drilldown: {
        path: operatorRoutes.reservations(workspaceSlug),
        query: { arrival_date: source.asOf },
      },
    },
    {
      id: "today-departures",
      kind: "departure",
      label: "오늘 퇴실",
      detail: "퇴실 처리와 객실 확인이 필요한 예약",
      count: today.moveOuts,
      severity: "info",
      dueAt: source.asOf,
      drilldown: {
        path: operatorRoutes.reservations(workspaceSlug),
        query: { departure_date: source.asOf },
      },
    },
    {
      id: "today-block-starts",
      kind: "block_start",
      label: "오늘 시작하는 판매 제한",
      detail: "정비·관리자 Block 시작 일정",
      count: starts,
      severity: starts ? "warning" : "info",
      dueAt: source.asOf,
      drilldown: {
        path: operatorRoutes.rooms(workspaceSlug),
        query: {
          view: "calendar",
          date: source.asOf,
          status: "blocked,maintenance",
        },
      },
    },
    {
      id: "today-block-ends",
      kind: "block_end",
      label: "오늘 종료하는 판매 제한",
      detail: "판매 재개 확인이 필요한 일정",
      count: ends,
      severity: ends ? "warning" : "info",
      dueAt: source.asOf,
      drilldown: {
        path: operatorRoutes.rooms(workspaceSlug),
        query: {
          view: "calendar",
          date: source.asOf,
        },
      },
    },
  ];
}

function countStatuses(
  source: DashboardHomeSource,
  statuses: DashboardRoomDisplayStatus[],
) {
  return source.rooms.filter((room) => {
    if (!isManagedRoom(room)) return false;
    const displayStatus = hasStaticSaleRestriction(room)
      ? room.status === "maintenance"
        ? "maintenance"
        : "blocked"
      : room.status;
    return statuses.includes(displayStatus);
  }).length;
}

function buildRoomStateSummary(
  source: DashboardHomeSource,
  workspaceSlug: string,
): DashboardRoomState[] {
  const makeState = (
    key: string,
    label: string,
    tone: DashboardRoomState["tone"],
    statuses: DashboardRoomDisplayStatus[],
  ): DashboardRoomState => ({
    key,
    label,
    tone,
    count: countStatuses(source, statuses),
    drilldown: {
      path: operatorRoutes.rooms(workspaceSlug),
      query: {
        view: "status",
        date: source.asOf,
        status: [...statuses].sort().join(","),
      },
    },
  });

  return [
    makeState("available", "판매 가능", "available", ["available"]),
    makeState("active_hold", "활성 HOLD", "hold", ["active_hold"]),
    makeState("occupied", "재실 중", "occupied", ["occupied"]),
    makeState("arrival", "예약·입주 예정", "arrival", [
      "reserved",
      "move_in",
    ]),
    makeState("departure", "퇴실 예정", "departure", ["move_out"]),
    makeState("restricted", "정비·판매 중지", "restricted", [
      "maintenance",
      "blocked",
    ]),
  ];
}

function roundToOneDecimal(value: number) {
  return Math.round(value * 10) / 10;
}

export function createDashboardOverview(
  source: DashboardHomeSource,
  workspaceSlug = "default",
): DashboardOverview {
  const confirmedInventory = buildConfirmedInventoryPoints(source);
  const activity = buildActivityPoints(source);

  return {
    buildingId: source.buildingId,
    asOf: source.asOf,
    timezone: source.timezone,
    snapshotAt: source.snapshotAt,
    generatedAt: source.generatedAt,
    dataVersion: source.dataVersion,
    sections: {
      alerts: {
        status: "ok",
        data: buildAlerts(source, confirmedInventory, workspaceSlug),
      },
      todayTasks: {
        status: "ok",
        data: buildTodayTasks(source, activity, workspaceSlug),
      },
      metrics: {
        status: "ok",
        data: buildMetrics(
          source,
          confirmedInventory,
          activity,
          workspaceSlug,
        ),
      },
      confirmedInventory: { status: "ok", data: confirmedInventory },
      activity: { status: "ok", data: activity },
      roomStateSummary: {
        status: "ok",
        data: buildRoomStateSummary(source, workspaceSlug),
      },
    },
  };
}
