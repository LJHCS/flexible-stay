import {
  getRoomOperationsRooms,
  roomOperationsCalendarItems,
} from "../../features/operator/rooms/mocks/room-operations.mock.ts";
import type { RoomCalendarItem } from "~/features/operator/rooms/types";
import type {
  CancelRoomScheduleBlockInput,
  CreateRoomScheduleBlockInput,
  OperatorRoomOperationsAdapter,
  RoomScheduleBlockMutationResult,
} from "./room-operations-adapter";

type BlockCalendarItem = RoomCalendarItem & {
  kind: Exclude<RoomCalendarItem["kind"], "reservation">;
};

function isBlockCalendarItem(
  item: RoomCalendarItem,
): item is BlockCalendarItem {
  return item.kind !== "reservation";
}

function enrichCalendarItem(item: RoomCalendarItem): RoomCalendarItem {
  const room = getRoomOperationsRooms(item.startAt).find(
    (candidate) => candidate.id === item.roomId,
  );
  const reservationId =
    item.reservationId ??
    room?.currentReservation?.id ??
    room?.nextReservation?.id ??
    null;
  const backendStatus =
    item.backendStatus ??
    (item.kind === "hold"
      ? "HELD"
      : item.kind === "reservation"
        ? "CONFIRMED"
        : "ACTIVE");
  const blockType =
    item.blockType ??
    (item.kind === "hold"
      ? "RESERVATION_HOLD"
      : item.kind === "maintenance"
        ? "MAINTENANCE"
        : item.kind === "block"
          ? "OWNER_BLOCK"
          : undefined);

  return {
    ...item,
    backendStatus,
    sourceStartAt: item.sourceStartAt ?? `${item.startAt}T00:00:00+09:00`,
    sourceEndAt: item.sourceEndAt ?? `${item.endAt}T00:00:00+09:00`,
    reservationId,
    ...(blockType ? { blockType } : {}),
    expiresAt:
      item.expiresAt ??
      (item.kind === "hold" ? `${item.endAt}T00:00:00+09:00` : null),
    reason: item.reason ?? (item.kind === "reservation" ? null : item.label),
  };
}

function overlaps(leftStart: string, leftEnd: string, rightStart: string, rightEnd: string) {
  return leftStart < rightEnd && leftEnd > rightStart;
}

function mutationResult(
  item: RoomCalendarItem,
  status = item.backendStatus ?? "ACTIVE",
): RoomScheduleBlockMutationResult {
  return {
    id: item.id.replace(/^calendar-/, ""),
    blockType: item.blockType ?? (item.kind === "maintenance" ? "MAINTENANCE" : "OWNER_BLOCK"),
    status,
    startAt: item.sourceStartAt ?? `${item.startAt}T00:00:00+09:00`,
    endAt: item.sourceEndAt ?? `${item.endAt}T00:00:00+09:00`,
    expiresAt: item.expiresAt ?? null,
    reason: item.reason ?? item.label,
    reservationId: item.reservationId ?? null,
  };
}

export class MockRoomOperationsAdapter implements OperatorRoomOperationsAdapter {
  async getOperations(_workspaceSlug: string, options: Parameters<OperatorRoomOperationsAdapter["getOperations"]>[1]) {
    const calendarItems = roomOperationsCalendarItems
      .filter(
        (item) => item.startAt < options.toDate && item.endAt >= options.fromDate,
      )
      .map(enrichCalendarItem);
    const rooms = getRoomOperationsRooms(options.selectedDate).map((room) => ({
      ...room,
      buildingName: "진성빌딩",
      floor: String(room.floor),
      timezone: "Asia/Seoul",
      assetStatus: "AVAILABLE",
      salesEnabled: true,
      blocks: calendarItems
        .filter((item) => item.roomId === room.id)
        .filter(isBlockCalendarItem)
        .map((item) => ({
          id: item.id.replace(/^calendar-/, ""),
          roomId: room.id,
          blockType: item.blockType ?? "OWNER_BLOCK",
          backendStatus: item.backendStatus ?? "ACTIVE",
          sourceStartAt: item.sourceStartAt ?? `${item.startAt}T00:00:00+09:00`,
          sourceEndAt: item.sourceEndAt ?? `${item.endAt}T00:00:00+09:00`,
          startDate: item.startAt,
          endDate: item.endAt,
          expiresAt: item.expiresAt ?? null,
          reason: item.reason ?? item.label,
          reservationId: item.reservationId ?? null,
          kind: item.kind,
          isActive: ["ACTIVE", "HELD", "CONFIRMED"].includes(
            (item.backendStatus ?? "ACTIVE").toUpperCase(),
          ),
        })),
      isSellable: !roomOperationsCalendarItems.some(
        (item) =>
          item.roomId === room.id &&
          item.startAt <= options.selectedDate &&
          options.selectedDate < item.endAt,
      ),
    }));
    return {
      selectedDate: options.selectedDate,
      rooms,
      calendarItems,
    };
  }

  async createBlock(
    _workspaceSlug: string,
    input: CreateRoomScheduleBlockInput,
  ): Promise<RoomScheduleBlockMutationResult> {
    if (input.startDate >= input.endDate) {
      throw new Error("종료일은 시작일보다 늦어야 합니다.");
    }
    const hasOverlap = roomOperationsCalendarItems.some(
      (item) =>
        item.roomId === input.roomId &&
        item.kind !== "reservation" &&
        overlaps(item.startAt, item.endAt, input.startDate, input.endDate),
    );
    if (hasOverlap) {
      throw new Error("선택 기간에 이미 활성 일정 블록이 있습니다.");
    }
    const blockId = `manual-block-${Date.now()}`;
    const item: RoomCalendarItem = {
      id: `calendar-${blockId}`,
      roomId: input.roomId,
      kind: input.blockType === "MAINTENANCE" ? "maintenance" : "block",
      status: input.blockType === "MAINTENANCE" ? "maintenance" : "blocked",
      startAt: input.startDate,
      endAt: input.endDate,
      label: input.reason?.trim() || "판매 중지",
      backendStatus: "ACTIVE",
      sourceStartAt: `${input.startDate}T00:00:00+09:00`,
      sourceEndAt: `${input.endDate}T00:00:00+09:00`,
      blockType: input.blockType,
      expiresAt: null,
      reservationId: null,
      reason: input.reason ?? null,
    };
    roomOperationsCalendarItems.push(item);
    return mutationResult(item);
  }

  async cancelBlock(
    _workspaceSlug: string,
    input: CancelRoomScheduleBlockInput,
  ): Promise<RoomScheduleBlockMutationResult> {
    const index = roomOperationsCalendarItems.findIndex(
      (item) =>
        item.id === input.blockId ||
        item.id === `calendar-${input.blockId}` ||
        item.id.replace(/^calendar-/, "") === input.blockId,
    );
    const item = roomOperationsCalendarItems[index];
    if (!item || item.kind === "reservation" || item.reservationId) {
      throw new Error("해제할 수 있는 수동 블록을 찾을 수 없습니다.");
    }
    roomOperationsCalendarItems.splice(index, 1);
    return mutationResult(
      {
        ...item,
        backendStatus: "CANCELLED",
        reason: input.reason ?? item.reason ?? item.label,
      },
      "CANCELLED",
    );
  }
}

export const mockRoomOperationsAdapter = new MockRoomOperationsAdapter();
