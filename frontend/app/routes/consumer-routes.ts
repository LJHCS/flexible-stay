const segment = (value: string) => encodeURIComponent(value);

export const consumerRoutes = {
  home: "/",
  login: "/login",
  signup: "/signup",
  stays: "/stays",
  stay: (buildingSlug: string): string =>
    `/stays/${segment(buildingSlug)}`,
  room: (buildingSlug: string, roomTypeSlug: string): string =>
    `/stays/${segment(buildingSlug)}/rooms/${segment(roomTypeSlug)}`,
  book: (buildingId: string, roomTypeId: string): string =>
    `/book/${segment(buildingId)}/${segment(roomTypeId)}`,
  confirmation: (publicToken: string): string =>
    `/booking/${segment(publicToken)}/confirmation`,
  account: "/account",
  bookings: "/account/bookings",
  booking: (bookingId: string): string =>
    `/account/bookings/${segment(bookingId)}`,
  profile: "/account/profile",
  host: "/host",
  terms: "/terms",
  privacy: "/privacy",
  cancellationPolicy: "/cancellation-policy",
} as const;
