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

const toIsoDate = (date: Date): string => date.toISOString().slice(0, 10);

const seoulDateParts = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
  };
};

export const createDefaultStayPeriod = (
  referenceDate = new Date(),
): { checkIn: string; checkOut: string } => {
  const today = seoulDateParts(referenceDate);
  const checkIn = new Date(
    Date.UTC(today.year, today.month - 1, today.day + 1),
  );
  const checkOut = new Date(checkIn);
  checkOut.setUTCDate(checkOut.getUTCDate() + 30);

  return {
    checkIn: toIsoDate(checkIn),
    checkOut: toIsoDate(checkOut),
  };
};

export const countStayNights = (checkIn: string, checkOut: string): number => {
  const checkInAt = Date.parse(`${checkIn}T00:00:00Z`);
  const checkOutAt = Date.parse(`${checkOut}T00:00:00Z`);
  const nights = (checkOutAt - checkInAt) / 86_400_000;
  if (!Number.isInteger(nights) || nights <= 0) {
    throw new RangeError("Check-out must be after check-in.");
  }
  return nights;
};

export interface StayAdapter {
  listStays(criteria?: StaySearchCriteria): Promise<readonly Stay[]>;
  getBuilding(buildingSlug: string): Promise<Building | null>;
  getStay(buildingSlug: string, roomTypeSlug: string): Promise<Stay | null>;
}
