import type { OpsAccess } from "~/types/identity";
import type { WorkspaceMembership } from "~/types/workspace";

export const FASTAPI_AUTH_ENDPOINTS = {
  csrf: "/api/v1/auth/csrf",
  login: "/api/v1/auth/login",
  signup: "/api/v1/auth/signup",
  refresh: "/api/v1/auth/refresh",
  me: "/api/v1/auth/me",
  logout: "/api/v1/auth/logout",
} as const;

export type FastApiLoginRequest = { email: string; password: string };
export type FastApiSignupRequest = {
  name: string;
  email: string;
  password: string;
  portal: "consumer" | "operator";
};

export type FastApiIdentityResponse = {
  id: string;
  email: string;
  name: string;
  workspaceMemberships: WorkspaceMembership[];
  opsAccess: OpsAccess | null;
};

export type FastApiAccessResponse = {
  accessToken: string;
  tokenType: "bearer";
  expiresIn: number;
  identity: FastApiIdentityResponse;
};

export const FASTAPI_AUTH_POLICY = {
  accessTokenStorage: "memory",
  refreshTokenStorage: "httpOnly-secure-same-site-cookie",
  csrfProtection: "double-submit-token",
  browserJwtSigning: false,
} as const;
