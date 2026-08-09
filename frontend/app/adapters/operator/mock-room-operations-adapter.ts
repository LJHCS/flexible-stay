import {
  getRoomOperationsRooms,
  roomOperationsCalendarItems,
} from "~/features/operator/rooms/mocks/room-operations.mock";
import type { OperatorRoomOperationsAdapter } from "./room-operations-adapter";

export class MockRoomOperationsAdapter implements OperatorRoomOperationsAdapter {
  async getOperations(_workspaceSlug: string, options: Parameters<OperatorRoomOperationsAdapter["getOperations"]>[1]) {
    const rooms = getRoomOperationsRooms(options.selectedDate).map((room) => ({
      ...room,
      buildingName: "진성빌딩",
      floor: String(room.floor),
      timezone: "Asia/Seoul",
      assetStatus: "AVAILABLE",
      salesEnabled: true,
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
      calendarItems: roomOperationsCalendarItems.filter(
        (item) => item.startAt < options.toDate && item.endAt >= options.fromDate,
      ),
    };
  }
}

export const mockRoomOperationsAdapter = new MockRoomOperationsAdapter();
