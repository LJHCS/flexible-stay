import type {
  IdentityAdapter,
  IdentitySession,
  IdentityUser,
  OpsAccess,
  SignInCredentials,
  SignUpInput,
} from "~/types/identity";
import type { WorkspaceMembership } from "~/types/workspace";
import {
  FASTAPI_AUTH_ENDPOINTS,
  type FastApiAccessResponse,
  type FastApiCsrfResponse,
  type FastApiIdentityResponse,
  type FastApiLoginRequest,
  type FastApiSignupRequest,
} from "./fastapi-auth-contract";

type AuthRequestOptions = {
  method?: "GET" | "POST";
  body?: FastApiLoginRequest | FastApiSignupRequest | Record<string, never>;
  headers?: Record<string, string>;
};

type ApiErrorShape = {
  statusCode?: number;
  status?: number;
  data?: unknown;
  response?: {
    status?: number;
    _data?: unknown;
  };
};

class FastApiIdentityError extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
  ) {
    super(message);
    this.name = "FastApiIdentityError";
  }
}

const trimTrailingSlashes = (value: string) => value.replace(/\/+$/, "");
const trimLeadingSlashes = (value: string) => value.replace(/^\/+/, "");

const getErrorDetail = (value: unknown): string | null => {
  if (!value || typeof value !== "object") return null;
  const detail = (value as { detail?: unknown }).detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  return null;
};

const toIdentityError = (error: unknown) => {
  if (error instanceof FastApiIdentityError) return error;

  const apiError = (error ?? {}) as ApiErrorShape;
  const statusCode =
    apiError.response?.status ?? apiError.statusCode ?? apiError.status;
  const detail =
    getErrorDetail(apiError.response?._data) ?? getErrorDetail(apiError.data);
  if (detail) return new FastApiIdentityError(detail, statusCode);

  const fallback =
    statusCode === 401
      ? "이메일 또는 아이디와 비밀번호를 확인해 주세요."
      : statusCode === 403
        ? "이 포털에 접근할 권한이 없습니다."
        : statusCode === 409
          ? "이미 가입된 이메일입니다."
          : statusCode === 422
            ? "입력값을 다시 확인해 주세요."
            : "인증 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.";
  return new FastApiIdentityError(fallback, statusCode);
};

const isAuthenticationFailure = (error: unknown) =>
  error instanceof FastApiIdentityError &&
  (error.statusCode === 401 || error.statusCode === 403);

const mapUser = (identity: FastApiIdentityResponse): IdentityUser => ({
  id: identity.id,
  email: identity.email,
  name: identity.name,
  ...(identity.phone ? { phone: identity.phone } : {}),
});

const mapMemberships = (
  memberships: FastApiIdentityResponse["workspaceMemberships"],
): WorkspaceMembership[] =>
  memberships.map((membership) => ({
    workspace: {
      id: membership.workspace.id,
      slug: membership.workspace.slug,
      name: membership.workspace.name,
      kind: membership.workspace.kind,
      status: membership.workspace.status,
    },
    role: membership.role,
    joinedAt: membership.joinedAt,
  }));

const mapOpsAccess = (opsAccess: OpsAccess | null): OpsAccess | null =>
  opsAccess ? { active: opsAccess.active, role: opsAccess.role } : null;

export class FastApiIdentityAdapter implements IdentityAdapter {
  private readonly apiBaseUrl: string;
  private accessToken: string | null = null;
  private accessTokenExpiresAt = 0;
  private csrfToken: string | null = null;
  private refreshPromise: Promise<IdentitySession | null> | null = null;

  constructor(apiBaseUrl: string) {
    this.apiBaseUrl = trimTrailingSlashes(apiBaseUrl.trim());
    if (!this.apiBaseUrl) {
      throw new Error("API base URL이 설정되지 않았습니다.");
    }
  }

  private endpoint(path: string) {
    return `${this.apiBaseUrl}/${trimLeadingSlashes(path)}`;
  }

  private clearAccessToken() {
    this.accessToken = null;
    this.accessTokenExpiresAt = 0;
  }

  private async request<T>(
    endpoint: string,
    options: AuthRequestOptions = {},
  ): Promise<T> {
    try {
      return await $fetch<T>(this.endpoint(endpoint), {
        ...options,
        credentials: "include",
      });
    } catch (error) {
      throw toIdentityError(error);
    }
  }

  private async loadCsrfToken() {
    const response = await this.request<FastApiCsrfResponse>(
      FASTAPI_AUTH_ENDPOINTS.csrf,
    );
    if (!response.csrfToken) {
      throw new FastApiIdentityError("CSRF 토큰을 발급받지 못했습니다.");
    }
    this.csrfToken = response.csrfToken;
    return response.csrfToken;
  }

  private async requestWithCsrf<T>(
    endpoint: string,
    body: AuthRequestOptions["body"] = {},
  ) {
    const csrfToken = await this.loadCsrfToken();
    const headers: Record<string, string> = {
      "X-CSRF-Token": csrfToken,
    };
    const accessToken = this.getAccessToken();
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    return this.request<T>(endpoint, {
      method: "POST",
      body,
      headers,
    });
  }

  private toSession(
    identity: FastApiIdentityResponse,
    expiresAt = this.accessTokenExpiresAt,
  ): IdentitySession {
    return {
      user: mapUser(identity),
      workspaceMemberships: mapMemberships(identity.workspaceMemberships),
      opsAccess: mapOpsAccess(identity.opsAccess),
      expiresAt,
    };
  }

  private openSession(response: FastApiAccessResponse) {
    this.accessToken = response.accessToken;
    this.accessTokenExpiresAt = Date.now() + response.expiresIn * 1000;
    return this.toSession(response.identity);
  }

  private async getCurrentIdentity() {
    const accessToken = this.getAccessToken();
    if (!accessToken) return null;
    const identity = await this.request<FastApiIdentityResponse>(
      FASTAPI_AUTH_ENDPOINTS.me,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    return this.toSession(identity);
  }

  async bootstrap(): Promise<IdentitySession | null> {
    if (this.getAccessToken()) {
      try {
        return await this.getCurrentIdentity();
      } catch (error) {
        if (!isAuthenticationFailure(error)) throw error;
        this.clearAccessToken();
      }
    }
    return this.refresh();
  }

  async signIn(credentials: SignInCredentials): Promise<IdentitySession> {
    const request: FastApiLoginRequest = {
      identifier: credentials.identifier.trim().toLowerCase(),
      password: credentials.password,
      portal: credentials.portal,
    };
    const response = await this.requestWithCsrf<FastApiAccessResponse>(
      FASTAPI_AUTH_ENDPOINTS.login,
      request,
    );
    return this.openSession(response);
  }

  async signUp(input: SignUpInput): Promise<IdentitySession> {
    const request: FastApiSignupRequest = {
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      password: input.password,
      portal: input.portal,
      termsAccepted: input.termsAccepted,
      privacyAccepted: input.privacyAccepted,
    };
    const response = await this.requestWithCsrf<FastApiAccessResponse>(
      FASTAPI_AUTH_ENDPOINTS.signup,
      request,
    );
    return this.openSession(response);
  }

  async refresh(): Promise<IdentitySession | null> {
    if (!this.refreshPromise) {
      this.refreshPromise = this.performRefresh().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }

  private async performRefresh(): Promise<IdentitySession | null> {
    try {
      const response = await this.requestWithCsrf<FastApiAccessResponse>(
        FASTAPI_AUTH_ENDPOINTS.refresh,
      );
      return this.openSession(response);
    } catch (error) {
      if (!isAuthenticationFailure(error)) throw error;
      this.clearAccessToken();
      return null;
    }
  }

  async signOut(): Promise<void> {
    try {
      await this.requestWithCsrf<void>(FASTAPI_AUTH_ENDPOINTS.logout);
    } catch (error) {
      if (!isAuthenticationFailure(error)) throw error;
    } finally {
      this.clearAccessToken();
      this.csrfToken = null;
    }
  }

  getAccessToken(): string | null {
    if (this.accessTokenExpiresAt <= Date.now()) {
      this.clearAccessToken();
      return null;
    }
    return this.accessToken;
  }
}
