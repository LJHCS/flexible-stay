export type OperatorPropertyStatus = "ACTIVE" | "DRAFT" | "PAUSED";

export type OperatorJsonObject = Record<string, unknown>;
export type OperatorJsonList = OperatorJsonObject[];
export type OperatorStructuredValue = OperatorJsonObject | OperatorJsonList;

export type OperatorPropertySummary = {
  id: string;
  workspaceSlug: string;
  name: string;
  region: string;
  address: string;
  roomCount: number;
  status: OperatorPropertyStatus;
};

export type OperatorPropertyDetail = OperatorPropertySummary & {
  timezone: string;
  overview: string;
  overviewImage: string;
  neighborhood: string;
  location: OperatorJsonObject | null;
  infra: OperatorJsonList | null;
  spots: OperatorJsonList | null;
  accommodationPolicy: OperatorJsonObject | null;
  precautions: string;
};

export type OperatorInitialRoomInput = {
  roomNumber: string;
  floor: string;
  status: string;
  isPublished: boolean;
  floorInformation: OperatorJsonObject | null;
};

export type OperatorInitialRoomTypeInput = {
  name: string;
  capacity: number;
  parking: string | null;
  direction: string | null;
  area: number | null;
  furniture: OperatorJsonList | null;
  facility: OperatorJsonList | null;
  floorPlan: OperatorStructuredValue | null;
  roomInfo: OperatorJsonObject | null;
  ratePlanName: string;
  baseDailyRent: number | null;
  defaultDeposit: number;
  defaultCleaningFee: number;
  defaultCheckInTime: string | null;
  defaultCheckOutTime: string | null;
  ratePlanStatus: string;
  validFrom: string | null;
  validTo: string | null;
  stayRules: OperatorStayRuleDraft[];
  rooms: OperatorInitialRoomInput[];
};

export type CreateInitialInventoryInput = {
  workspaceSlug: string;
  building: { id: string } | {
    name: string;
    region: string;
    address: string;
    timezone: string;
    overview: string | null;
    status: OperatorPropertyStatus;
    precautions: string | null;
  };
  roomTypes: OperatorInitialRoomTypeInput[];
};

export type CreateInitialInventoryResult = {
  building: OperatorPropertySummary;
  roomTypeCount: number;
  roomCount: number;
};

export type CreateOperatorPropertyInput = {
  workspaceSlug: string;
  property: {
    name: string;
    address: string;
    timezone: string;
    overview: string | null;
    overviewImage: string | null;
    neighborhood: string | null;
    location: OperatorJsonObject | null;
    infra: OperatorJsonList | null;
    spots: OperatorJsonList | null;
    status: OperatorPropertyStatus;
    accommodationPolicy: OperatorJsonObject | null;
    precautions: string | null;
  };
};

export type UpdateOperatorPropertyInput = {
  workspaceSlug: string;
  propertyId: string;
  patch: Partial<{
    name: string;
    address: string;
    timezone: string;
    overview: string | null;
    overviewImage: string | null;
    neighborhood: string | null;
    location: OperatorJsonObject | null;
    infra: OperatorJsonList | null;
    spots: OperatorJsonList | null;
    status: OperatorPropertyStatus;
    accommodationPolicy: OperatorJsonObject | null;
    precautions: string | null;
  }>;
};

export type OperatorRatePlan = {
  id: string;
  roomTypeId: string;
  name: string;
  baseDailyRent: number;
  defaultDeposit: number;
  defaultCleaningFee: number;
  defaultCheckInTime: string | null;
  defaultCheckOutTime: string | null;
  status: string;
  validFrom: string | null;
  validTo: string | null;
};

export type OperatorStayRuleDraft = {
  name: string;
  minStayDays: number;
  durationUnit?: "NIGHT" | "MONTH";
  durationValue?: number;
  discountRate: number;
  depositOverride: number | null;
  cleaningFeeOverride: number | null;
  checkInTimeOverride: string | null;
  checkOutTimeOverride: string | null;
  status: string;
};

export type OperatorRatePlanDraft = {
  name: string;
  baseDailyRent: number;
  defaultDeposit: number;
  defaultCleaningFee: number;
  defaultCheckInTime: string | null;
  defaultCheckOutTime: string | null;
  status: string;
  validFrom: string | null;
  validTo: string | null;
  stayRules: OperatorStayRuleDraft[];
};

export type OperatorRoomType = {
  id: string;
  buildingId: string;
  name: string;
  capacity: number;
  parking: string;
  direction: string;
  area: number | null;
  furniture: OperatorJsonList | null;
  facility: OperatorJsonList | null;
  floorPlan: OperatorStructuredValue | null;
  roomInfo: OperatorJsonObject | null;
  ratePlans: OperatorRatePlan[];
};

export type OperatorRoomTypeDraft = {
  name: string;
  capacity: number;
  parking: string | null;
  direction: string | null;
  area: number | null;
  furniture: OperatorJsonList | null;
  facility: OperatorJsonList | null;
  floorPlan: OperatorStructuredValue | null;
  roomInfo: OperatorJsonObject | null;
};

export type CreateOperatorRoomTypeInput = {
  workspaceSlug: string;
  buildingId: string;
  roomType: OperatorRoomTypeDraft;
  ratePlan: OperatorRatePlanDraft | null;
};

export type UpdateOperatorRoomTypeInput = {
  workspaceSlug: string;
  buildingId: string;
  roomTypeId: string;
  patch: Partial<OperatorRoomTypeDraft>;
};

export type CreateOperatorRatePlanInput = {
  workspaceSlug: string;
  roomTypeId: string;
  ratePlan: OperatorRatePlanDraft;
};

export type OperatorRoom = {
  id: string;
  buildingId: string;
  roomTypeId: string;
  roomNumber: string;
  floor: string;
  status: string;
  isPublished: boolean;
  floorInformation: OperatorJsonObject | null;
};

export type OperatorRoomDraft = {
  roomTypeId: string;
  roomNumber: string;
  floor: string | null;
  status: string;
  isPublished: boolean;
  floorInformation: OperatorJsonObject | null;
};

export type CreateOperatorRoomInput = {
  workspaceSlug: string;
  buildingId: string;
  room: OperatorRoomDraft;
};

export type UpdateOperatorRoomInput = {
  workspaceSlug: string;
  buildingId: string;
  roomId: string;
  patch: Partial<{
    roomTypeId: string;
    roomNumber: string;
    floor: string | null;
    status: string;
    isPublished: boolean;
    floorInformation: OperatorJsonObject | null;
  }>;
};

export interface OperatorPropertyAdapter {
  listProperties(
    workspaceSlug: string,
  ): Promise<readonly OperatorPropertySummary[]>;
  getProperty(
    workspaceSlug: string,
    propertyId: string,
  ): Promise<OperatorPropertyDetail | null>;
  updateProperty(
    input: UpdateOperatorPropertyInput,
  ): Promise<OperatorPropertyDetail>;
  createProperty(
    input: CreateOperatorPropertyInput,
  ): Promise<OperatorPropertyDetail>;
  createInitialInventory(
    input: CreateInitialInventoryInput,
  ): Promise<CreateInitialInventoryResult>;
  listRoomTypes(
    workspaceSlug: string,
    buildingId: string,
  ): Promise<readonly OperatorRoomType[]>;
  getRoomType(
    workspaceSlug: string,
    buildingId: string,
    roomTypeId: string,
  ): Promise<OperatorRoomType | null>;
  createRoomType(input: CreateOperatorRoomTypeInput): Promise<OperatorRoomType>;
  updateRoomType(input: UpdateOperatorRoomTypeInput): Promise<OperatorRoomType>;
  createRatePlan(input: CreateOperatorRatePlanInput): Promise<OperatorRatePlan>;
  listRooms(
    workspaceSlug: string,
    buildingId: string,
  ): Promise<readonly OperatorRoom[]>;
  createRoom(input: CreateOperatorRoomInput): Promise<OperatorRoom>;
  getRoom(
    workspaceSlug: string,
    buildingId: string,
    roomId: string,
  ): Promise<OperatorRoom | null>;
  updateRoom(input: UpdateOperatorRoomInput): Promise<OperatorRoom>;
}
