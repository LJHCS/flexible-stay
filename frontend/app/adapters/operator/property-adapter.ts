export type OperatorPropertySummary = {
  id: string;
  workspaceSlug: string;
  name: string;
  region: string;
  address: string;
  roomCount: number;
  status: "ACTIVE" | "DRAFT" | "PAUSED";
};

export type OperatorInitialRoomInput = {
  roomNumber: string;
  floor: string;
  isPublished: boolean;
};

export type OperatorInitialRoomTypeInput = {
  name: string;
  capacity: number;
  area: number | null;
  baseDailyRent: number | null;
  rooms: OperatorInitialRoomInput[];
};

export type CreateInitialInventoryInput = {
  workspaceSlug: string;
  building: {
    name: string;
    region: string;
    address: string;
    timezone: string;
  };
  roomTypes: OperatorInitialRoomTypeInput[];
};

export type CreateInitialInventoryResult = {
  building: OperatorPropertySummary;
  roomTypeCount: number;
  roomCount: number;
};

export interface OperatorPropertyAdapter {
  listProperties(
    workspaceSlug: string,
  ): Promise<readonly OperatorPropertySummary[]>;
  getProperty(
    workspaceSlug: string,
    propertyId: string,
  ): Promise<OperatorPropertySummary | null>;
  createInitialInventory(
    input: CreateInitialInventoryInput,
  ): Promise<CreateInitialInventoryResult>;
}
