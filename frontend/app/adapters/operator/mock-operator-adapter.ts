import type {
  CreateInitialInventoryInput,
  CreateInitialInventoryResult,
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
  OperatorReservationSummary,
} from "~/features/operator/reservations/types";

const properties: OperatorPropertyDetail[] = [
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

const roomTypes: OperatorRoomType[] = [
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

const rooms: OperatorRoom[] = [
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

const reservations: OperatorReservationSummary[] = [
  {
    id: "reservation-401",
    workspaceSlug: "jinsung-stay",
    guestName: "이서준",
    roomName: "진성빌딩 · 401호",
    checkIn: "2026-07-10",
    checkOut: "2026-08-15",
    status: "IN_HOUSE",
  },
];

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
    const timestamp = Date.now();
    const propertyId = `building-${timestamp}`;
    const property: OperatorPropertyDetail = {
      id: propertyId,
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

    input.roomTypes.forEach((draft, roomTypeIndex) => {
      const roomTypeId = `room-type-${timestamp}-${roomTypeIndex}`;
      const ratePlans: OperatorRatePlan[] = [
        {
          id: `rate-plan-${timestamp}-${roomTypeIndex}`,
          roomTypeId,
          name: "Default",
          baseDailyRent: Number(draft.baseDailyRent),
          defaultDeposit: 0,
          defaultCleaningFee: 0,
          defaultCheckInTime: "15:00",
          defaultCheckOutTime: "11:00",
          status: "ACTIVE",
          validFrom: null,
          validTo: null,
        },
      ];
      roomTypes.push({
        id: roomTypeId,
        buildingId: propertyId,
        name: draft.name,
        capacity: draft.capacity,
        parking: "",
        direction: "",
        area: draft.area,
        furniture: null,
        facility: null,
        floorPlan: null,
        roomInfo: { initial_registration: true },
        ratePlans,
      });
      draft.rooms.forEach((room, roomIndex) => {
        rooms.push({
          id: `room-${timestamp}-${roomTypeIndex}-${roomIndex}`,
          buildingId: propertyId,
          roomTypeId,
          roomNumber: room.roomNumber,
          floor: room.floor,
          status: "AVAILABLE",
          isPublished: room.isPublished,
          floorInformation: null,
        });
      });
    });

    property.roomCount = rooms.filter((room) => room.buildingId === propertyId).length;
    properties.unshift(property);
    return {
      building: copyPropertySummary(property),
      roomTypeCount: input.roomTypes.length,
      roomCount: property.roomCount,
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

  async listReservations(workspaceSlug: string) {
    return reservations.filter(
      (reservation) => reservation.workspaceSlug === workspaceSlug,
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
    const reservation: OperatorReservationSummary = {
      ...input,
      id: `reservation-${Date.now()}`,
      status: "CONFIRMED",
    };
    reservations.push(reservation);
    return reservation;
  }

  async approveReservation(workspaceSlug: string, reservationId: string) {
    const reservation = reservations.find(
      (item) => item.workspaceSlug === workspaceSlug && item.id === reservationId,
    );
    if (!reservation) throw new Error("Reservation not found");
    reservation.status = "CONFIRMED";
    return reservation;
  }
}

export const mockOperatorAdapter = new MockOperatorAdapter();
