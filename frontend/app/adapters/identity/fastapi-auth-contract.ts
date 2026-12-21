import type { OpsAccess } from "~/types/identity";
import type { Portal } from "~/types/portal";
import type { WorkspaceMembership } from "~/types/workspace";

export const FASTAPI_AUTH_ENDPOINTS = {
  csrf: "auth/csrf",
  login: "auth/login",
  signup: "auth/signup",
  changePassword: "auth/change-password",
  refresh: "auth/refresh",
  me: "auth/me",
  logout: "auth/logout",
} as const;

export type FastApiLoginRequest = {
  identifier: string;
  password: string;
  portal: Portal;
};
export type FastApiSignupRequest = {
  name: string;
  email: string;
  password: string;
  portal: "consumer" | "operator";
  termsAccepted: true;
  privacyAccepted: true;
};

export type FastApiIdentityResponse = {
  portal: Portal;
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  workspaceMemberships: WorkspaceMembership[];
  opsAccess: OpsAccess | null;
};

export type FastApiAccessResponse = {
  accessToken: string;
  tokenType: "bearer";
  expiresIn: number;
  identity: FastApiIdentityResponse;
};

export type FastApiCsrfResponse = {
  csrfToken: string;
};

export const FASTAPI_AUTH_POLICY = {
  accessTokenStorage: "memory",
  refreshTokenStorage: "httpOnly-secure-same-site-cookie",
  csrfProtection: "double-submit-token",
  browserJwtSigning: false,
} as const;
