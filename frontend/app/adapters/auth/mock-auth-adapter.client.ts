import type {
  AuthAdapter,
  AuthSession,
  AuthUser,
  SignInCredentials,
} from "~/types/auth";
import { MOCK_AUTH_DEMO_ACCOUNT } from "./mock-auth-config";

const PRINCIPAL_STORAGE_KEY = "flexible-stay:mock-principal";
const SESSION_LIFETIME_MS = 15 * 60 * 1000;

const DEMO_PRINCIPALS: Record<
  string,
  { user: AuthUser; email: string; password: string }
> = {
  manager: {
    user: {
      id: "manager",
      email: "manager@flexiblestay.co.kr",
      name: "김매니저",
      role: "manager",
    },
    email: MOCK_AUTH_DEMO_ACCOUNT.email,
    password: MOCK_AUTH_DEMO_ACCOUNT.password,
  },
};

const createOpaqueAccessToken = () => {
  const randomId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return `mock-access:${randomId}`;
};

/**
 * 프론트엔드 시연 전용 인증 어댑터입니다.
 *
 * - opaque access token은 이 factory closure 안의 메모리에만 보관합니다.
 * - localStorage에는 재진입 시 사용할 principal ID만 보관합니다.
 * - JWT를 발급하거나 서명하지 않습니다.
 */
export const createMockAuthAdapter = (): AuthAdapter => {
  let accessToken: string | null = null;
  let activePrincipalId: string | null = null;
  let expiresAt = 0;

  const openSession = (principalId: string): AuthSession | null => {
    const principal = DEMO_PRINCIPALS[principalId];
    if (!principal) {
      return null;
    }

    activePrincipalId = principalId;
    accessToken = createOpaqueAccessToken();
    expiresAt = Date.now() + SESSION_LIFETIME_MS;

    return {
      user: { ...principal.user },
      expiresAt,
    };
  };

  const clearSession = () => {
    activePrincipalId = null;
    accessToken = null;
    expiresAt = 0;
  };

  return {
    async bootstrap() {
      const principalId = window.localStorage.getItem(PRINCIPAL_STORAGE_KEY);
      if (!principalId) {
        return null;
      }

      const session = openSession(principalId);
      if (!session) {
        window.localStorage.removeItem(PRINCIPAL_STORAGE_KEY);
      }
      return session;
    },

    async signIn(credentials: SignInCredentials) {
      const normalizedEmail = credentials.email.trim().toLowerCase();
      const entry = Object.entries(DEMO_PRINCIPALS).find(
        ([, principal]) =>
          principal.email === normalizedEmail &&
          principal.password === credentials.password,
      );

      if (!entry) {
        clearSession();
        window.localStorage.removeItem(PRINCIPAL_STORAGE_KEY);
        throw new Error("이메일 또는 비밀번호가 올바르지 않습니다.");
      }

      const [principalId] = entry;
      const session = openSession(principalId);
      if (!session) {
        throw new Error("데모 계정을 불러오지 못했습니다.");
      }

      window.localStorage.setItem(PRINCIPAL_STORAGE_KEY, principalId);
      return session;
    },

    async refresh() {
      if (!activePrincipalId) {
        return null;
      }
      return openSession(activePrincipalId);
    },

    async signOut() {
      clearSession();
      window.localStorage.removeItem(PRINCIPAL_STORAGE_KEY);
    },

    getAccessToken() {
      if (expiresAt <= Date.now()) {
        clearSession();
        return null;
      }
      return accessToken;
    },
  };
};
