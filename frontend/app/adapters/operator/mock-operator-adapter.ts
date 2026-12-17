import type {
  CreateInitialInventoryInput,
  CreateInitialInventoryResult,
  CreateOperatorPropertyInput,
  CreateOperatorRoomInput,
  CreateOperatorRatePlanInput,
  CreateOperatorRoomTypeInput,
  OperatorPropertyAdapter,
  OperatorPropertyDetail,
  OperatorPropertySummary,
  OperatorRatePlan,
  OperatorRoom,
  OperatorRoomType,
  UpdateOperatorPropertyInput,
  UpdateOperatorRoomInput,
  UpdateOperatorRoomTypeInput,
} from "./property-adapter";
import type { OperatorReservationAdapter } from "./reservation-adapter";
import type {
  CreateOperatorReservationInput,
  OperatorReservationListStatus,
  OperatorReservationSummary,
} from "~/features/operator/reservations/types";

const propertyFixtures: OperatorPropertyDetail[] = [
  {
    id: "building-jinsung",
    workspaceSlug: "jinsung-stay",
    name: "진성빌딩",
    region: "서울 성동구 성수동",
    neighborhood: "서울 성동구 성수동",
    address: "서울특별시 성동구 성수이로 00",
    roomCount: 2,
    status: "ACTIVE",
    timezone: "Asia/Seoul",
    overview: "업무와 생활을 함께 이어가기 좋은 도심형 장기 숙소입니다.",
    overviewImage: "",
    location: { region: "서울 성동구 성수동" },
    infra: [{ name: "공용 라운지" }, { name: "세탁실" }],
    spots: [{ name: "성수역", walking_minutes: 8 }],
    accommodationPolicy: { minimum_stay_days: 7 },
    precautions: "공용공간 이용 시간을 지켜 주세요.",
  },
];

const roomTypeFixtures: OperatorRoomType[] = [
  {
    id: "room-type-standard",
    buildingId: "building-jinsung",
    name: "스탠다드 스튜디오",
    capacity: 2,
    parking: "사전 문의",
    direction: "남향",
    area: 22.5,
    furniture: [{ name: "퀸 침대" }, { name: "책상" }],
    facility: [{ name: "전용 욕실" }, { name: "미니 주방" }],
    floorPlan: null,
    roomInfo: { bath_type: "PRIVATE" },
    ratePlans: [
      {
        id: "rate-plan-standard",
        roomTypeId: "room-type-standard",
        name: "기본 일 요금",
        baseDailyRent: 65000,
        defaultDeposit: 500000,
        defaultCleaningFee: 80000,
        defaultCheckInTime: "15:00",
        defaultCheckOutTime: "11:00",
        status: "ACTIVE",
        validFrom: null,
        validTo: null,
      },
    ],
  },
];

const roomFixtures: OperatorRoom[] = [
  {
    id: "room-401",
    buildingId: "building-jinsung",
    roomTypeId: "room-type-standard",
    roomNumber: "401",
    floor: "4",
    status: "AVAILABLE",
    isPublished: true,
    floorInformation: null,
  },
  {
    id: "room-402",
    buildingId: "building-jinsung",
    roomTypeId: "room-type-standard",
    roomNumber: "402",
    floor: "4",
    status: "AVAILABLE",
    isPublished: true,
    floorInformation: null,
  },
];

const reservationFixtures: OperatorReservationSummary[] = [
  {
    id: "reservation-401",
    workspaceSlug: "jinsung-stay",
    organizationId: "organization-jinsung",
    roomId: "room-401",
    guestId: "guest-401",
    ratePlanId: "rate-plan-standard",
    roomScheduleBlockId: "schedule-block-401",
    source: "FLEXIBLE_STAY_MARKETPLACE",
    externalReservationId: null,
    idempotencyKey: null,
    guestName: "이서준",
    roomNumber: "401",
    roomTypeName: "스탠다드 스튜디오",
    roomName: "진성빌딩 · 401호",
    checkIn: "2026-07-10",
    checkOut: "2026-08-15",
    checkedInAt: "2026-07-10T06:00:00.000Z",
    checkedOutAt: null,
    status: "CHECKED_IN",
    rentAmount: 2_340_000,
    discountAmount: 0,
    managementFeeAmount: 0,
    utilityAmount: 0,
    cleaningFeeAmount: 80_000,
    additionalFeeAmount: 0,
    taxAmount: 0,
    depositAmount: 500_000,
    accommodationTotalAmount: 2_420_000,
    totalChargeAmount: 2_920_000,
    currency: "KRW",
    bookedAt: "2026-06-20T02:00:00.000Z",
    cancelledAt: null,
    cancellationReason: null,
  },
];

// 실제 신규 관리자와 동일하게 mock 앱은 빈 운영 데이터로 시작한다.
// 기존 샘플 데이터는 화면 기본값으로 노출하지 않고 자동 테스트에서만 명시적으로 주입한다.
const properties: OperatorPropertyDetail[] = [];
const roomTypes: OperatorRoomType[] = [];
const rooms: OperatorRoom[] = [];
const reservations: OperatorReservationSummary[] = [];

export function seedMockOperatorDataForTests() {
  properties.splice(0, properties.length, ...structuredClone(propertyFixtures));
  roomTypes.splice(0, roomTypes.length, ...structuredClone(roomTypeFixtures));
  rooms.splice(0, rooms.length, ...structuredClone(roomFixtures));
  reservations.splice(
    0,
    reservations.length,
    ...structuredClone(reservationFixtures),
  );
}

const copyPropertySummary = (
  property: OperatorPropertyDetail,
): OperatorPropertySummary => ({
  id: property.id,
  workspaceSlug: property.workspaceSlug,
  name: property.name,
  region: property.region,
  address: property.address,
  roomCount: rooms.filter((room) => room.buildingId === property.id).length,
  status: property.status,
});

const findProperty = (workspaceSlug: string, propertyId: string) =>
  properties.find(
    (property) =>
      property.workspaceSlug === workspaceSlug && property.id === propertyId,
  );

export class MockOperatorAdapter
  implements OperatorPropertyAdapter, OperatorReservationAdapter
{
  async listProperties(workspaceSlug: string) {
    return properties
      .filter((property) => property.workspaceSlug === workspaceSlug)
      .map(copyPropertySummary);
  }

  async getProperty(workspaceSlug: string, propertyId: string) {
    const property = findProperty(workspaceSlug, propertyId);
    return property
      ? {
          ...property,
          roomCount: rooms.filter((room) => room.buildingId === property.id).length,
        }
      : null;
  }

  async updateProperty(
    input: UpdateOperatorPropertyInput,
  ): Promise<OperatorPropertyDetail> {
    const property = findProperty(input.workspaceSlug, input.propertyId);
    if (!property) throw new Error("지점을 찾을 수 없습니다.");
    Object.assign(property, input.patch);
    if (Object.prototype.hasOwnProperty.call(input.patch, "neighborhood")) {
      property.region = input.patch.neighborhood ?? "";
    }
    property.roomCount = rooms.filter((room) => room.buildingId === property.id).length;
    return { ...property };
  }

  async createProperty(
    input: CreateOperatorPropertyInput,
  ): Promise<OperatorPropertyDetail> {
    const timestamp = Date.now();
    const property: OperatorPropertyDetail = {
      id: `building-${timestamp}`,
      workspaceSlug: input.workspaceSlug,
      name: input.property.name,
      region: input.property.neighborhood ?? "",
      neighborhood: input.property.neighborhood ?? "",
      address: input.property.address,
      roomCount: 0,
      status: input.property.status,
      timezone: input.property.timezone,
      overview: "",
      overviewImage: "",
      location: input.property.neighborhood
        ? { region: input.property.neighborhood }
        : null,
      infra: null,
      spots: null,
      accommodationPolicy: null,
      precautions: "",
    };
    properties.unshift(property);
    return { ...property };
  }

  async createInitialInventory(
    input: CreateInitialInventoryInput,
  ): Promise<CreateInitialInventoryResult> {
    if (
      input.roomTypes.some(
        (roomType) =>
          roomType.baseDailyRent === null ||
          !Number.isFinite(Number(roomType.baseDailyRent)) ||
          Number(roomType.baseDailyRent) < 0,
      )
    ) {
      throw new Error("모든 객실 타입에 유효한 1박 기준가가 필요합니다.");
    }
    const timestamp = crypto.randomUUID();
    let property: OperatorPropertyDetail;
    if ("id" in input.building) {
      const existing = findProperty(input.workspaceSlug, input.building.id);
      if (!existing) throw new Error("지점을 찾을 수 없습니다.");
      const seen = new Set(rooms.filter(r => r.buildingId === existing.id)
        .map(r => r.roomNumber.trim().toUpperCase()));
      for (const type of input.roomTypes) {
        for (const room of type.rooms) {
          const key = room.roomNumber.trim().toUpperCase();
          if (!key || seen.has(key)) throw new Error("중복된 객실 번호를 확인해 주세요.");
          seen.add(key);
        }
      }
      property = existing;
    } else {
      property = {
        id: `building-${timestamp}`,
        workspaceSlug: input.workspaceSlug,
        name: input.building.name,
        region: input.building.region,
        neighborhood: input.building.region,
        address: input.building.address,
        roomCount: 0,
        status: "ACTIVE",
        timezone: input.building.timezone,
        overview: "",
        overviewImage: "",
        location: { region: input.building.region },
        infra: null,
        spots: null,
        accommodationPolicy: null,
        precautions: "",
      };
    }
    const propertyId = property.id;
    input.roomTypes.forEach((draft, roomTypeIndex) => {
      const roomTypeId = `room-type-${timestamp}-${roomTypeIndex}`;
      const ratePlans: OperatorRatePlan[] = [
        {
          id: `rate-plan-${timestamp}-${roomTypeIndex}`,
          roomTypeId,
          name: draft.ratePlanName,
          baseDailyRent: Number(draft.baseDailyRent),
          defaultDeposit: draft.defaultDeposit,
          defaultCleaningFee: draft.defaultCleaningFee,
          defaultCheckInTime: draft.defaultCheckInTime,
          defaultCheckOutTime: draft.defaultCheckOutTime,
          status: draft.ratePlanStatus,
          validFrom: draft.validFrom,
          validTo: draft.validTo,
        },
      ];
      roomTypes.push({
        id: roomTypeId,
        buildingId: propertyId,
        name: draft.name,
        capacity: draft.capacity,
        parking: draft.parking ?? "",
        direction: draft.direction ?? "",
        area: draft.area,
        furniture: draft.furniture,
        facility: draft.facility,
        floorPlan: draft.floorPlan,
        roomInfo: draft.roomInfo,
        ratePlans,
      });
      draft.rooms.forEach((room, roomIndex) => {
        rooms.push({
          id: `room-${timestamp}-${roomTypeIndex}-${roomIndex}`,
          buildingId: propertyId,
          roomTypeId,
          roomNumber: room.roomNumber,
          floor: room.floor,
          status: room.status,
          isPublished: room.isPublished,
          floorInformation: room.floorInformation,
        });
      });
    });

    property.roomCount = rooms.filter((room) => room.buildingId === propertyId).length;
    if (!("id" in input.building)) properties.unshift(property);
    return {
      building: copyPropertySummary(property),
      roomTypeCount: input.roomTypes.length,
      roomCount: input.roomTypes.reduce((sum, group) => sum + group.rooms.length, 0),
    };
  }

  async listRoomTypes(workspaceSlug: string, buildingId: string) {
    if (!findProperty(workspaceSlug, buildingId)) return [];
    return roomTypes.filter((roomType) => roomType.buildingId === buildingId);
  }

  async getRoomType(
    workspaceSlug: string,
    buildingId: string,
    roomTypeId: string,
  ) {
    if (!findProperty(workspaceSlug, buildingId)) return null;
    return (
      roomTypes.find(
        (roomType) =>
          roomType.buildingId === buildingId && roomType.id === roomTypeId,
      ) ?? null
    );
  }

  async createRoomType(
    input: CreateOperatorRoomTypeInput,
  ): Promise<OperatorRoomType> {
    if (!findProperty(input.workspaceSlug, input.buildingId)) {
      throw new Error("소속 지점을 찾을 수 없습니다.");
    }
    const id = `room-type-${Date.now()}`;
    const roomType: OperatorRoomType = {
      id,
      buildingId: input.buildingId,
      ...input.roomType,
      parking: input.roomType.parking ?? "",
      direction: input.roomType.direction ?? "",
      ratePlans: input.ratePlan
        ? [
            {
              id: `rate-plan-${Date.now()}`,
              roomTypeId: id,
              ...input.ratePlan,
            },
          ]
        : [],
    };
    roomTypes.push(roomType);
    return roomType;
  }

  async updateRoomType(
    input: UpdateOperatorRoomTypeInput,
  ): Promise<OperatorRoomType> {
    const roomType = await this.getRoomType(
      input.workspaceSlug,
      input.buildingId,
      input.roomTypeId,
    );
    if (!roomType) throw new Error("객실 타입을 찾을 수 없습니다.");
    Object.assign(roomType, input.patch);
    return roomType;
  }

  async createRatePlan(
    input: CreateOperatorRatePlanInput,
  ): Promise<OperatorRatePlan> {
    const roomType = roomTypes.find((candidate) => candidate.id === input.roomTypeId);
    if (!roomType) throw new Error("객실 타입을 찾을 수 없습니다.");
    const ratePlan: OperatorRatePlan = {
      id: `rate-plan-${Date.now()}`,
      roomTypeId: input.roomTypeId,
      ...input.ratePlan,
    };
    roomType.ratePlans.push(ratePlan);
    return ratePlan;
  }

  async listRooms(workspaceSlug: string, buildingId: string) {
    if (!findProperty(workspaceSlug, buildingId)) return [];
    return rooms.filter((room) => room.buildingId === buildingId);
  }

  async createRoom(input: CreateOperatorRoomInput): Promise<OperatorRoom> {
    if (!findProperty(input.workspaceSlug, input.buildingId)) {
      throw new Error("지점을 찾을 수 없습니다.");
    }
    const roomType = roomTypes.find(
      (candidate) =>
        candidate.id === input.room.roomTypeId &&
        candidate.buildingId === input.buildingId,
    );
    if (!roomType) throw new Error("이 지점의 객실 타입을 찾을 수 없습니다.");
    const room: OperatorRoom = {
      id: `room-${Date.now()}`,
      buildingId: input.buildingId,
      ...input.room,
      floor: input.room.floor ?? "",
    };
    rooms.push(room);
    const property = findProperty(input.workspaceSlug, input.buildingId);
    if (property) property.roomCount = rooms.filter(
      (candidate) => candidate.buildingId === input.buildingId,
    ).length;
    return room;
  }

  async getRoom(workspaceSlug: string, buildingId: string, roomId: string) {
    if (!findProperty(workspaceSlug, buildingId)) return null;
    return (
      rooms.find(
        (room) => room.buildingId === buildingId && room.id === roomId,
      ) ?? null
    );
  }

  async updateRoom(input: UpdateOperatorRoomInput): Promise<OperatorRoom> {
    const room = await this.getRoom(
      input.workspaceSlug,
      input.buildingId,
      input.roomId,
    );
    if (!room) throw new Error("객실을 찾을 수 없습니다.");
    Object.assign(room, input.patch);
    return room;
  }

  async listReservations(
    workspaceSlug: string,
    status: OperatorReservationListStatus = "ALL",
  ) {
    return reservations.filter(
      (reservation) =>
        reservation.workspaceSlug === workspaceSlug &&
        (status === "ALL" || reservation.status === status),
    );
  }

  async getReservation(workspaceSlug: string, reservationId: string) {
    return (
      reservations.find(
        (reservation) =>
          reservation.workspaceSlug === workspaceSlug &&
          reservation.id === reservationId,
      ) ?? null
    );
  }

  async createReservation(input: CreateOperatorReservationInput) {
    const existing = input.idempotencyKey
      ? reservations.find(
          (reservation) =>
            reservation.workspaceSlug === input.workspaceSlug &&
            reservation.idempotencyKey === input.idempotencyKey,
        )
      : null;
    if (existing) return existing;

    const roomType = roomTypes.find((candidate) => {
      const property = properties.find(
        (item) =>
          item.id === candidate.buildingId &&
          item.workspaceSlug === input.workspaceSlug,
      );
      return Boolean(property) && candidate.id === input.roomTypeId;
    });
    if (!roomType) throw new Error("객실 타입을 찾을 수 없습니다.");
    if (roomType.capacity < input.guests) {
      throw new Error("예약 인원이 객실 타입 정원을 초과합니다.");
    }

    const room = rooms.find(
      (candidate) =>
        candidate.roomTypeId === roomType.id &&
        candidate.status === "AVAILABLE" &&
        candidate.isPublished,
    );
    if (!room) throw new Error("선택한 기간에 예약 가능한 객실이 없습니다.");

    const ratePlan = roomType.ratePlans.find(
      (candidate) =>
        candidate.status === "ACTIVE" &&
        (!input.ratePlanId || candidate.id === input.ratePlanId),
    );
    if (!ratePlan) throw new Error("예약 가능한 요금제를 찾을 수 없습니다.");

    const checkInAt = Date.parse(`${input.checkIn}T00:00:00Z`);
    const checkOutAt = Date.parse(`${input.checkOut}T00:00:00Z`);
    const nights = (checkOutAt - checkInAt) / 86_400_000;
    if (!Number.isInteger(nights) || nights <= 0) {
      throw new Error("퇴실일은 입주일보다 늦어야 합니다.");
    }

    const rentAmount = ratePlan.baseDailyRent * nights;
    const accommodationTotalAmount = rentAmount + ratePlan.defaultCleaningFee;
    const totalChargeAmount = accommodationTotalAmount + ratePlan.defaultDeposit;
    const timestamp = Date.now();
    const reservation: OperatorReservationSummary = {
      id: `reservation-${timestamp}`,
      workspaceSlug: input.workspaceSlug,
      organizationId: `organization-${input.workspaceSlug}`,
      roomId: room.id,
      guestId: `guest-${timestamp}`,
      ratePlanId: ratePlan.id,
      roomScheduleBlockId: `schedule-block-${timestamp}`,
      source: input.source ?? "FLEXIBLE_STAY_MARKETPLACE",
      externalReservationId: input.externalReservationId ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      guestName: input.guest.name,
      roomNumber: room.roomNumber,
      roomTypeName: roomType.name,
      roomName: `${roomType.name} ${room.roomNumber}`,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      checkedInAt: null,
      checkedOutAt: null,
      status: "REQUESTED",
      rentAmount,
      discountAmount: 0,
      managementFeeAmount: 0,
      utilityAmount: 0,
      cleaningFeeAmount: ratePlan.defaultCleaningFee,
      additionalFeeAmount: 0,
      taxAmount: 0,
      depositAmount: ratePlan.defaultDeposit,
      accommodationTotalAmount,
      totalChargeAmount,
      currency: "KRW",
      bookedAt: new Date(timestamp).toISOString(),
      cancelledAt: null,
      cancellationReason: null,
    };
    reservations.push(reservation);
    return reservation;
  }

  async approveReservation(
    workspaceSlug: string,
    reservationId: string,
    _reason?: string,
  ) {
    const reservation = reservations.find(
      (item) => item.workspaceSlug === workspaceSlug && item.id === reservationId,
    );
    if (!reservation) throw new Error("Reservation not found");
    if (reservation.status !== "REQUESTED") {
      throw new Error(`Reservation status is ${reservation.status}`);
    }
    reservation.status = "CONFIRMED";
    return reservation;
  }

  async rejectReservation(
    workspaceSlug: string,
    reservationId: string,
    reason: string,
  ) {
    const reservation = reservations.find(
      (item) => item.workspaceSlug === workspaceSlug && item.id === reservationId,
    );
    if (!reservation) throw new Error("Reservation not found");
    if (reservation.status !== "REQUESTED" && reservation.status !== "CONFIRMED") {
      throw new Error(`Reservation status is ${reservation.status}`);
    }
    reservation.status = "REJECTED";
    reservation.cancelledAt = new Date().toISOString();
    reservation.cancellationReason = reason;
    return reservation;
  }

  async cancelReservation(
    workspaceSlug: string,
    reservationId: string,
    reason: string,
  ) {
    const reservation = reservations.find(
      (item) => item.workspaceSlug === workspaceSlug && item.id === reservationId,
    );
    if (!reservation) throw new Error("Reservation not found");
    if (reservation.status !== "REQUESTED" && reservation.status !== "CONFIRMED") {
      throw new Error(`Reservation status is ${reservation.status}`);
    }
    reservation.status = "CANCELLED";
    reservation.cancelledAt = new Date().toISOString();
    reservation.cancellationReason = reason;
    return reservation;
  }

  async checkInReservation(
    workspaceSlug: string,
    reservationId: string,
    _reason?: string,
  ) {
    const reservation = reservations.find(
      (item) => item.workspaceSlug === workspaceSlug && item.id === reservationId,
    );
    if (!reservation) throw new Error("Reservation not found");
    if (reservation.status !== "CONFIRMED") {
      throw new Error(`Reservation status is ${reservation.status}`);
    }
    reservation.status = "CHECKED_IN";
    reservation.checkedInAt = new Date().toISOString();
    return reservation;
  }

  async checkOutReservation(
    workspaceSlug: string,
    reservationId: string,
    _reason?: string,
  ) {
    const reservation = reservations.find(
      (item) => item.workspaceSlug === workspaceSlug && item.id === reservationId,
    );
    if (!reservation) throw new Error("Reservation not found");
    if (reservation.status !== "CHECKED_IN") {
      throw new Error(`Reservation status is ${reservation.status}`);
    }
    reservation.status = "CHECKED_OUT";
    reservation.checkedOutAt = new Date().toISOString();
    return reservation;
  }

  async expireHolds(workspaceSlug: string) {
    const expirationThreshold = Date.now() - 2 * 60 * 60 * 1000;
    let expiredCount = 0;
    for (const reservation of reservations) {
      if (
        reservation.workspaceSlug === workspaceSlug &&
        reservation.status === "REQUESTED" &&
        Date.parse(reservation.bookedAt) <= expirationThreshold
      ) {
        reservation.status = "EXPIRED";
        expiredCount += 1;
      }
    }
    return { expiredCount };
  }
}

export const mockOperatorAdapter = new MockOperatorAdapter();
