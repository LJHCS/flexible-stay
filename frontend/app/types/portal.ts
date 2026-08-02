export const PORTALS = ["consumer", "operator", "ops"] as const;

export type Portal = (typeof PORTALS)[number];

export type PortalDefinition = {
  id: Portal;
  label: string;
  homePath: string;
  loginPath: string;
};

export const PORTAL_DEFINITIONS: Record<Portal, PortalDefinition> = {
  consumer: {
    id: "consumer",
    label: "예약 서비스",
    homePath: "/",
    loginPath: "/login",
  },
  operator: {
    id: "operator",
    label: "운영자 서비스",
    homePath: "/app",
    loginPath: "/app/login",
  },
  ops: {
    id: "ops",
    label: "내부 운영",
    homePath: "/ops/dashboard",
    loginPath: "/ops/login",
  },
};
