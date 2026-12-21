export type StayAvailability = "available" | "low" | "closed";

export type StayUnavailableReason = "sold_out" | "quote_unavailable";

export type StayQuote = {
  nights: number;
  rentAmount: number;
  discountAmount: number;
  managementFeeAmount: number;
  utilityAmount: number;
  cleaningFeeAmount: number;
  additionalFeeAmount: number;
  taxAmount: number;
  depositAmount: number;
  accommodationTotalAmount: number;
  totalChargeAmount: number;
  currency: string;
};

export type Stay = {
  checkInTime?: string;
  checkOutTime?: string;
  id: string;
  buildingSlug: string;
  buildingName: string;
  district: string;
  roomTypeSlug: string;
  roomTypeName: string;
  tagline: string;
  capacity: number;
  area: number | null;
  bath: "전용 욕실" | "공용 욕실" | null;
  station: string | null;
  availableRoomCount: number;
  ratePlanId: string | null;
  quote: StayQuote | null;
  availableFrom: string;
  availability: StayAvailability;
  unavailableReason: StayUnavailableReason | null;
  image: string;
  gallery: string[];
  features: string[];
};

export type Building = {
  slug: string;
  name: string;
  district: string;
  tagline: string;
  story: string;
  hero: string;
  images: string[];
  nearby: string[];
  amenities: string[];
};
