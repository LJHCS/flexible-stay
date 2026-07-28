/**
 * FastAPI 백엔드가 준비될 때 맞출 계약 문서입니다.
 *
 * 이 파일은 타입과 경로만 선언합니다. `$fetch`, axios, 쿠키 쓰기 등 실제 연결
 * 코드는 의도적으로 포함하지 않으며 현재 앱의 런타임에서도 사용하지 않습니다.
 */
export const FASTAPI_AUTH_ENDPOINTS = {
  csrf: "/api/v1/auth/csrf",
  login: "/api/v1/auth/login",
  refresh: "/api/v1/auth/refresh",
  me: "/api/v1/auth/me",
  logout: "/api/v1/auth/logout",
} as const;

export type FastApiLoginRequest = {
  email: string;
  password: string;
};

export type FastApiAuthUserResponse = {
  id: string;
  email: string;
  name: string;
  role: "manager" | "admin";
};

export type FastApiAccessResponse = {
  accessToken: string;
  tokenType: "bearer";
  expiresIn: number;
  user: FastApiAuthUserResponse;
};

export const FASTAPI_AUTH_POLICY = {
  accessTokenStorage: "memory",
  refreshTokenStorage: "httpOnly-secure-same-site-cookie",
  csrfProtection: "double-submit-token",
  browserJwtSigning: false,
} as const;
