import type {
  Building,
  Stay,
  StayAvailability,
} from "~/features/consumer/stays/types";

export type StaySearchCriteria = {
  location?: string;
  buildingId?: string;
  roomTypeId?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  availability?: StayAvailability | "all";
};

export interface StayAdapter {
  listStays(criteria?: StaySearchCriteria): Promise<readonly Stay[]>;
  getBuilding(buildingSlug: string): Promise<Building | null>;
  getStay(buildingSlug: string, roomTypeSlug: string): Promise<Stay | null>;
}
