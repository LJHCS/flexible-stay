import {
  getRoomOperationsRooms,
  roomOperationsCalendarItems,
} from "../../features/operator/rooms/mocks/room-operations.mock.ts";
import type { RoomCalendarItem } from "~/features/operator/rooms/types";
import type { OperatorRoomOperationsAdapter } from "./room-operations-adapter";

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
}

export const mockRoomOperationsAdapter = new MockRoomOperationsAdapter();
