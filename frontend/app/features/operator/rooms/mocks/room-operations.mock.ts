import type {
  RoomCalendarItem,
  RoomOperationsRoom,
  RoomOperationalStatus,
  RoomReservationSummary,
  RoomStatusOption,
} from "../types";

export const ROOM_OPERATIONS_MOCK_AS_OF = "2026-07-30";
export const DEFAULT_ROOM_OPERATIONS_DATE = ROOM_OPERATIONS_MOCK_AS_OF;

type MockRoomOperationsRoom = Omit<
  RoomOperationsRoom,
  | "floor"
  | "buildingName"
  | "timezone"
  | "assetStatus"
  | "salesEnabled"
  | "isSellable"
> & { floor: number };

export const roomOperationsStatusOptions: RoomStatusOption[] = [
  { value: "available", label: "판매 가능" },
  { value: "active_hold", label: "활성 HOLD" },
  { value: "reserved", label: "예약 완료" },
  { value: "move_in", label: "입주 예정" },
  { value: "occupied", label: "재실 중" },
  { value: "move_out", label: "체크아웃 예정" },
  { value: "maintenance", label: "수리 중" },
  { value: "blocked", label: "판매 중지" },
];

export const roomOperationsRooms: MockRoomOperationsRoom[] = [
  {
    id: "room-401",
    buildingId: "building-jinsung",
    roomTypeId: "room-type-standard",
    roomNumber: "401",
    floor: 4,
    roomTypeName: "스탠다드",
    status: "occupied",
    currentReservation: {
      id: "reservation-401",
      guestName: "이서윤",
      startDate: "2026-07-10",
      endDate: "2026-08-15",
      status: "checked_in",
    },
    nextAction: "8월 15일 체크아웃",
    activity: ["7월 10일 체크인 완료", "입주 안내 확인 완료"],
  },
  {
    id: "room-402",
    buildingId: "building-jinsung",
    roomTypeId: "room-type-standard",
    roomNumber: "402",
    floor: 4,
    roomTypeName: "스탠다드",
    status: "move_in",
    nextReservation: {
      id: "reservation-402",
      guestName: "박민서",
      startDate: "2026-07-30",
      endDate: "2026-08-28",
      status: "confirmed",
    },
    nextAction: "오늘 15:00 체크인",
    activity: ["입주 안내 발송 완료", "객실 비밀번호 발급 대기"],
  },
  {
    id: "room-403",
    buildingId: "building-jinsung",
    roomTypeId: "room-compact",
    roomNumber: "403",
    floor: 4,
    roomTypeName: "컴팩트",
    status: "available",
    nextAction: "즉시 판매 가능",
    activity: ["7월 29일 체크아웃 완료", "객실 점검 완료"],
  },
  {
    id: "room-404",
    buildingId: "building-jinsung",
    roomTypeId: "room-corner",
    roomNumber: "404",
    floor: 4,
    roomTypeName: "코너",
    status: "available",
    nextReservation: {
      id: "reservation-404",
      guestName: "윤지호",
      startDate: "2026-08-04",
      endDate: "2026-08-20",
      status: "confirmed",
    },
    nextAction: "8월 4일 입주 예정",
    activity: ["객실 점검 완료", "즉시 판매 가능"],
  },
  {
    id: "room-301",
    buildingId: "building-jinsung",
    roomTypeId: "room-garden",
    roomNumber: "301",
    floor: 3,
    roomTypeName: "가든",
    status: "reserved",
    nextReservation: {
      id: "reservation-301",
      guestName: "최지호",
      startDate: "2026-08-01",
      endDate: "2026-08-31",
      status: "confirmed",
    },
    nextAction: "8월 1일 입주 준비",
    activity: ["예약 확인 완료", "입주 안내 발송 완료"],
  },
  {
    id: "room-302",
    buildingId: "building-jinsung",
    roomTypeId: "room-standard",
    roomNumber: "302",
    floor: 3,
    roomTypeName: "스탠다드",
    status: "occupied",
    currentReservation: {
      id: "reservation-302",
      guestName: "강하늘",
      startDate: "2026-07-12",
      endDate: "2026-08-10",
      status: "checked_in",
    },
    nextAction: "8월 10일 체크아웃",
    activity: ["7월 12일 체크인 완료", "시설 문의 1건 처리 완료"],
  },
  {
    id: "room-303",
    buildingId: "building-jinsung",
    roomTypeId: "room-compact",
    roomNumber: "303",
    floor: 3,
    roomTypeName: "컴팩트",
    status: "move_out",
    currentReservation: {
      id: "reservation-303",
      guestName: "한예린",
      startDate: "2026-07-01",
      endDate: "2026-07-30",
      status: "checking_out",
    },
    nextAction: "오늘 11:00 체크아웃",
    activity: ["퇴실 안내 발송 완료", "퇴실 확인 예정"],
  },
  {
    id: "room-304",
    buildingId: "building-jinsung",
    roomTypeId: "room-corner",
    roomNumber: "304",
    floor: 3,
    roomTypeName: "코너",
    status: "maintenance",
    nextAction: "8월 3일 수리 완료 예정",
    activity: ["냉방 장치 점검 요청", "외주 기사 방문 확정"],
  },
  {
    id: "room-201",
    buildingId: "building-jinsung",
    roomTypeId: "room-standard",
    roomNumber: "201",
    floor: 2,
    roomTypeName: "스탠다드",
    status: "available",
    nextReservation: {
      id: "reservation-201",
      guestName: "김도윤",
      startDate: "2026-08-06",
      endDate: "2026-09-05",
      status: "confirmed",
    },
    nextAction: "8월 6일 입주 예정",
    activity: ["객실 점검 완료", "사진 업데이트 완료"],
  },
  {
    id: "room-202",
    buildingId: "building-jinsung",
    roomTypeId: "room-garden",
    roomNumber: "202",
    floor: 2,
    roomTypeName: "가든",
    status: "occupied",
    currentReservation: {
      id: "reservation-202",
      guestName: "정가람",
      startDate: "2026-07-20",
      endDate: "2026-08-02",
      status: "checked_in",
    },
    nextAction: "8월 2일 체크아웃",
    activity: ["7월 20일 체크인 완료", "시설 문의 확인 완료"],
  },
  {
    id: "room-203",
    buildingId: "building-jinsung",
    roomTypeId: "room-compact",
    roomNumber: "203",
    floor: 2,
    roomTypeName: "컴팩트",
    status: "blocked",
    nextAction: "관리자 판매 중지",
    activity: ["7월 27일 판매 중지", "사유: 장기 내부 점검"],
  },
  {
    id: "room-204",
    buildingId: "building-jinsung",
    roomTypeId: "room-standard",
    roomNumber: "204",
    floor: 2,
    roomTypeName: "스탠다드",
    status: "available",
    nextAction: "즉시 판매 가능",
    activity: ["체크아웃 완료", "객실 점검 완료"],
  },
];

export const roomOperationsCalendarItems: RoomCalendarItem[] = [
  {
    id: "calendar-401",
    roomId: "room-401",
    kind: "reservation",
    status: "occupied",
    startAt: "2026-07-10",
    endAt: "2026-08-15",
    label: "이서윤 · 재실",
    startLabel: "입주일 · 이서윤",
    endLabel: "퇴소일 · 이서윤",
  },
  {
    id: "calendar-402",
    roomId: "room-402",
    kind: "reservation",
    status: "move_in",
    startAt: "2026-07-30",
    endAt: "2026-08-28",
    label: "박민서 · 오늘 입주",
    startLabel: "입주일 · 박민서",
    endLabel: "퇴소일 · 박민서",
  },
  {
    id: "calendar-404",
    roomId: "room-404",
    kind: "reservation",
    status: "reserved",
    startAt: "2026-08-04",
    endAt: "2026-08-20",
    label: "윤지호 · 예약",
    startLabel: "입주일 · 윤지호",
    endLabel: "퇴소일 · 윤지호",
  },
  {
    id: "calendar-hold-404",
    roomId: "room-404",
    kind: "hold",
    status: "active_hold",
    startAt: "2026-07-30",
    endAt: "2026-08-01",
    label: "견적 응답 대기 HOLD",
  },
  {
    id: "calendar-301",
    roomId: "room-301",
    kind: "reservation",
    status: "reserved",
    startAt: "2026-08-01",
    endAt: "2026-08-31",
    label: "최지호 · 예약",
    startLabel: "입주일 · 최지호",
    endLabel: "퇴소일 · 최지호",
  },
  {
    id: "calendar-302",
    roomId: "room-302",
    kind: "reservation",
    status: "occupied",
    startAt: "2026-07-12",
    endAt: "2026-08-10",
    label: "강하늘 · 재실",
    startLabel: "입주일 · 강하늘",
    endLabel: "퇴소일 · 강하늘",
  },
  {
    id: "calendar-303",
    roomId: "room-303",
    kind: "reservation",
    status: "move_out",
    startAt: "2026-07-01",
    endAt: "2026-07-30",
    label: "한예린 · 오늘 퇴실",
    startLabel: "입주일 · 한예린",
    endLabel: "퇴소일 · 한예린",
  },
  {
    id: "calendar-304",
    roomId: "room-304",
    kind: "maintenance",
    status: "maintenance",
    startAt: "2026-07-28",
    endAt: "2026-08-03",
    label: "냉방 장치 수리",
  },
  {
    id: "calendar-201",
    roomId: "room-201",
    kind: "reservation",
    status: "reserved",
    startAt: "2026-08-06",
    endAt: "2026-09-05",
    label: "김도윤 · 예약",
    startLabel: "입주일 · 김도윤",
    endLabel: "퇴소일 · 김도윤",
  },
  {
    id: "calendar-202",
    roomId: "room-202",
    kind: "reservation",
    status: "occupied",
    startAt: "2026-07-20",
    endAt: "2026-08-02",
    label: "정가람 · 재실",
    startLabel: "입주일 · 정가람",
    endLabel: "퇴소일 · 정가람",
  },
  {
    id: "calendar-203",
    roomId: "room-203",
    kind: "block",
    status: "blocked",
    startAt: "2026-07-27",
    endAt: "2026-08-06",
    label: "판매 중지",
  },
];

const saleRestrictionPriority: RoomOperationalStatus[] = [
  "blocked",
  "maintenance",
];

const secondaryOperationPriority: RoomOperationalStatus[] = ["active_hold"];

function isActiveRange(item: RoomCalendarItem, date: string) {
  if (item.startAt === item.endAt) return item.startAt === date;
  return item.startAt <= date && date < item.endAt;
}

export function isRoomSellableAtDate(roomId: string, date: string) {
  return !roomOperationsCalendarItems.some(
    (item) =>
      item.roomId === roomId &&
      isActiveRange(item, date) &&
      ["reservation", "hold", "maintenance", "block"].includes(item.kind),
  );
}

function formatShortDate(value: string) {
  const [, month, day] = value.split("-");
  return `${Number(month)}월 ${Number(day)}일`;
}

function roomReservations(room: MockRoomOperationsRoom) {
  return [room.currentReservation, room.nextReservation].filter(
    (reservation): reservation is RoomReservationSummary => Boolean(reservation),
  );
}

function representativeStatus(
  room: MockRoomOperationsRoom,
  date: string,
  items: RoomCalendarItem[],
): RoomOperationalStatus {
  const activeSaleRestriction = saleRestrictionPriority.find((status) =>
    items.some(
      (item) =>
        item.roomId === room.id &&
        item.status === status &&
        item.kind !== "reservation" &&
        isActiveRange(item, date),
    ),
  );

  if (activeSaleRestriction) return activeSaleRestriction;

  const reservation = items.find(
    (item) =>
      item.roomId === room.id &&
      item.kind === "reservation" &&
      item.startAt <= date &&
      date <= item.endAt,
  );

  if (reservation) {
    if (reservation.endAt === date) return "move_out";
    if (reservation.startAt === date) return "move_in";
    return reservation.status === "reserved" || reservation.status === "move_in"
      ? "reserved"
      : "occupied";
  }

  const activeSecondaryOperation = secondaryOperationPriority.find((status) =>
    items.some(
      (item) =>
        item.roomId === room.id &&
        item.status === status &&
        item.kind !== "reservation" &&
        isActiveRange(item, date),
    ),
  );

  return activeSecondaryOperation ?? "available";
}

function actionForDate(
  room: MockRoomOperationsRoom,
  date: string,
  status: RoomOperationalStatus,
  items: RoomCalendarItem[],
  currentReservation?: RoomReservationSummary,
  nextReservation?: RoomReservationSummary,
) {
  const operationStatuses: RoomOperationalStatus[] = [
    "blocked",
    "maintenance",
    "active_hold",
  ];
  const activeOperation = operationStatuses.includes(status)
    ? items.find(
        (item) =>
          item.roomId === room.id &&
          item.kind !== "reservation" &&
          item.status === status &&
          isActiveRange(item, date),
      )
    : undefined;

  if (activeOperation) {
    if (status === "blocked") return activeOperation.label;
    return `${activeOperation.label} · ${formatShortDate(activeOperation.endAt)} 종료 예정`;
  }

  if (status === "move_in") return `${formatShortDate(date)} 입주 예정`;
  if (status === "move_out") return `${formatShortDate(date)} 체크아웃 예정`;
  if (status === "occupied" && currentReservation) {
    return `${formatShortDate(currentReservation.endDate)} 체크아웃`;
  }
  if (status === "reserved" && currentReservation) {
    return `예약 확정 · ${formatShortDate(currentReservation.endDate)} 퇴실 예정`;
  }
  if (nextReservation) {
    return `${formatShortDate(nextReservation.startDate)} 입주 예정`;
  }
  return "즉시 판매 가능";
}

export function getRoomOperationsRooms(date: string): MockRoomOperationsRoom[] {
  return roomOperationsRooms.map((room) => {
    const reservations = roomReservations(room);
    const currentReservation = reservations.find(
      (reservation) =>
        reservation.startDate <= date && date <= reservation.endDate,
    );
    const nextReservation = reservations
      .filter((reservation) => reservation.startDate > date)
      .sort((reservationA, reservationB) =>
        reservationA.startDate.localeCompare(reservationB.startDate),
      )[0];
    const status = representativeStatus(
      room,
      date,
      roomOperationsCalendarItems,
    );
    const {
      currentReservation: _currentReservation,
      nextReservation: _nextReservation,
      ...baseRoom
    } = room;

    return {
      ...baseRoom,
      status,
      nextAction: actionForDate(
        room,
        date,
        status,
        roomOperationsCalendarItems,
        currentReservation,
        nextReservation,
      ),
      ...(currentReservation ? { currentReservation } : {}),
      ...(nextReservation ? { nextReservation } : {}),
    };
  });
}
