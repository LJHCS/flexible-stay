const segment = (value: string) => encodeURIComponent(value);
const workspaceBase = (slug: string) => `/app/w/${segment(slug)}`;

export const operatorRoutes = {
  base: "/app",
  login: "/app/login",
  signup: "/app/signup",
  onboarding: "/app/onboarding",
  workspaces: "/app/workspaces",
  dashboard: (slug: string): string => `${workspaceBase(slug)}/dashboard`,
  analysis: (slug: string): string => `${workspaceBase(slug)}/analysis`,
  exceptions: (slug: string): string => `${workspaceBase(slug)}/exceptions`,
  stays: (slug: string): string => `${workspaceBase(slug)}/stays`,
  messages: (slug: string): string => `${workspaceBase(slug)}/messages`,
  receivables: (slug: string): string => `${workspaceBase(slug)}/receivables`,
  settlements: (slug: string): string => `${workspaceBase(slug)}/settlements`,
  reservations: (slug: string): string =>
    `${workspaceBase(slug)}/reservations`,
  reservationNew: (slug: string): string =>
    `${workspaceBase(slug)}/reservations/new`,
  reservation: (slug: string, id: string): string =>
    `${workspaceBase(slug)}/reservations/${segment(id)}`,
  rooms: (slug: string): string => `${workspaceBase(slug)}/rooms`,
  room: (slug: string, id: string): string =>
    `${workspaceBase(slug)}/rooms/${segment(id)}`,
  buildings: (slug: string): string => `${workspaceBase(slug)}/buildings`,
  buildingNew: (slug: string): string =>
    `${workspaceBase(slug)}/buildings/new`,
  building: (slug: string, id: string): string =>
    `${workspaceBase(slug)}/buildings/${segment(id)}`,
  roomTypes: (slug: string): string => `${workspaceBase(slug)}/room-types`,
  roomTypeNew: (slug: string): string =>
    `${workspaceBase(slug)}/room-types/new`,
  roomType: (slug: string, id: string): string =>
    `${workspaceBase(slug)}/room-types/${segment(id)}`,
  rateInventory: (slug: string): string =>
    `${workspaceBase(slug)}/rate-inventory`,
  operationPolicies: (slug: string): string =>
    `${workspaceBase(slug)}/operations/policies`,
  listings: (slug: string): string => `${workspaceBase(slug)}/listings`,
  listingSubmit: (slug: string): string =>
    `${workspaceBase(slug)}/listings/submit`,
  members: (slug: string): string => `${workspaceBase(slug)}/members`,
  settings: (slug: string): string => `${workspaceBase(slug)}/settings`,
  notificationSettings: (slug: string): string =>
    `${workspaceBase(slug)}/settings/notifications`,
  billing: (slug: string): string => `${workspaceBase(slug)}/billing`,
} as const;
