export type StayAvailability = "available" | "low" | "closed";

export type Stay = {
  id: string;
  buildingSlug: string;
  buildingName: string;
  district: string;
  roomTypeSlug: string;
  roomTypeName: string;
  tagline: string;
  capacity: number;
  area: number;
  bath: "전용 욕실" | "공용 욕실";
  station: string;
  price: number;
  totalPrice: number;
  availableFrom: string;
  availability: StayAvailability;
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
