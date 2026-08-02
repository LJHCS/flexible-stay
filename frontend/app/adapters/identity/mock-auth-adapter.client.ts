import type { IdentityAdapter, IdentitySession } from "~/types/identity";
import { DEFAULT_OPERATOR_WORKSPACE_SLUG } from "~/types/workspace";
import { normalizeEmail } from "~/utils/normalize-email";
import { MOCK_IDENTITY_DEMO_ACCOUNTS } from "./mock-auth-config";

const PRINCIPAL_STORAGE_KEY = "flexible-stay:mock-principal";
const REGISTERED_CONSUMERS_STORAGE_KEY =
  "flexible-stay:mock-registered-consumers";
const REGISTERED_CONSUMER_PREFIX = "registered-consumer:";
const SESSION_LIFETIME_MS = 15 * 60 * 1000;

type Principal = {
  email: string;
  password: string;
  session: Omit<IdentitySession, "expiresAt">;
};

type StoredConsumerAccount = {
  id: string;
  email: string;
  name: string;
  passwordSalt: string;
  passwordHash: string;
};

const DEMO_PRINCIPALS: Record<string, Principal> = {
  consumer: {
    ...MOCK_IDENTITY_DEMO_ACCOUNTS.consumer,
    session: {
      user: {
        id: "consumer-demo",
        email: MOCK_IDENTITY_DEMO_ACCOUNTS.consumer.email,
        name: "김게스트",
      },
      workspaceMemberships: [],
      opsAccess: null,
    },
  },
  operator: {
    ...MOCK_IDENTITY_DEMO_ACCOUNTS.operator,
    session: {
      user: {
        id: "operator-demo",
        email: MOCK_IDENTITY_DEMO_ACCOUNTS.operator.email,
        name: "김매니저",
      },
      workspaceMemberships: [
        {
          workspace: {
            id: "workspace-jinsung-stay",
            slug: DEFAULT_OPERATOR_WORKSPACE_SLUG,
            name: "진성 스테이",
            kind: "BUSINESS",
            status: "ACTIVE",
          },
          role: "MANAGER",
          joinedAt: "2026-01-01T00:00:00+09:00",
        },
      ],
      opsAccess: null,
    },
  },
  ops: {
    ...MOCK_IDENTITY_DEMO_ACCOUNTS.ops,
    session: {
      user: {
        id: "ops-demo",
        email: MOCK_IDENTITY_DEMO_ACCOUNTS.ops.email,
        name: "이운영",
      },
      workspaceMemberships: [],
      opsAccess: { active: true, role: "OPERATIONS" },
    },
  },
};

const isStoredConsumerAccount = (
  value: unknown,
): value is StoredConsumerAccount => {
  if (!value || typeof value !== "object") return false;
  const account = value as Record<string, unknown>;
  return ["id", "email", "name", "passwordSalt", "passwordHash"].every(
    (key) => typeof account[key] === "string" && account[key].length > 0,
  );
};

const readRegisteredConsumers = (): StoredConsumerAccount[] => {
  try {
    const stored = window.localStorage.getItem(
      REGISTERED_CONSUMERS_STORAGE_KEY,
    );
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed.filter(isStoredConsumerAccount) : [];
  } catch {
    return [];
  }
};

const writeRegisteredConsumers = (accounts: StoredConsumerAccount[]) => {
  window.localStorage.setItem(
    REGISTERED_CONSUMERS_STORAGE_KEY,
    JSON.stringify(accounts),
  );
};

const createRandomId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const hashLocalPassword = async (password: string, salt: string) => {
  if (!globalThis.crypto?.subtle) {
    throw new Error("이 브라우저에서는 로컬 회원가입을 사용할 수 없습니다.");
  }
  const input = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", input);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
};

const toRegisteredPrincipalId = (accountId: string) =>
  `${REGISTERED_CONSUMER_PREFIX}${accountId}`;

const getRegisteredAccount = (principalId: string) => {
  if (!principalId.startsWith(REGISTERED_CONSUMER_PREFIX)) return null;
  const accountId = principalId.slice(REGISTERED_CONSUMER_PREFIX.length);
  return (
    readRegisteredConsumers().find((account) => account.id === accountId) ??
    null
  );
};

const getSessionDefinition = (
  principalId: string,
): Omit<IdentitySession, "expiresAt"> | null => {
  const demo = DEMO_PRINCIPALS[principalId];
  if (demo) return demo.session;

  const account = getRegisteredAccount(principalId);
  if (!account) return null;
  return {
    user: {
      id: account.id,
      email: account.email,
      name: account.name,
    },
    workspaceMemberships: [],
    opsAccess: null,
  };
};

const createOpaqueAccessToken = () => {
  return `mock-access:${createRandomId()}`;
};

export const createMockIdentityAdapter = (): IdentityAdapter => {
  let accessToken: string | null = null;
  let activePrincipalId: string | null = null;
  let expiresAt = 0;

  const clearSession = () => {
    accessToken = null;
    activePrincipalId = null;
    expiresAt = 0;
  };

  const openSession = (principalId: string): IdentitySession | null => {
    const sessionDefinition = getSessionDefinition(principalId);
    if (!sessionDefinition) return null;

    activePrincipalId = principalId;
    accessToken = createOpaqueAccessToken();
    expiresAt = Date.now() + SESSION_LIFETIME_MS;
    return structuredClone({ ...sessionDefinition, expiresAt });
  };

  return {
    async bootstrap() {
      const principalId = window.localStorage.getItem(PRINCIPAL_STORAGE_KEY);
      if (!principalId) return null;

      const session = openSession(principalId);
      if (!session) window.localStorage.removeItem(PRINCIPAL_STORAGE_KEY);
      return session;
    },

    async signIn(credentials) {
      const normalizedEmail = normalizeEmail(credentials.email);
      const demoEntry = Object.entries(DEMO_PRINCIPALS).find(
        ([, principal]) =>
          principal.email === normalizedEmail &&
          principal.password === credentials.password,
      );
      let principalId = demoEntry?.[0] ?? null;

      if (!principalId) {
        const account = readRegisteredConsumers().find(
          (candidate) => candidate.email === normalizedEmail,
        );
        if (account) {
          const passwordHash = await hashLocalPassword(
            credentials.password,
            account.passwordSalt,
          );
          if (passwordHash === account.passwordHash) {
            principalId = toRegisteredPrincipalId(account.id);
          }
        }
      }

      if (!principalId) {
        clearSession();
        window.localStorage.removeItem(PRINCIPAL_STORAGE_KEY);
        throw new Error("이메일 또는 비밀번호가 올바르지 않습니다.");
      }

      const session = openSession(principalId);
      if (!session) throw new Error("계정 정보를 불러오지 못했습니다.");

      window.localStorage.setItem(PRINCIPAL_STORAGE_KEY, principalId);
      return session;
    },

    async signUp(input) {
      if (input.portal !== "consumer") {
        throw new Error("현재 로컬 회원가입은 개인회원만 지원합니다.");
      }

      const email = normalizeEmail(input.email);
      const name = input.name.trim();
      if (!name || input.password.length < 8) {
        throw new Error("이름과 8자 이상의 비밀번호를 확인해 주세요.");
      }

      const accounts = readRegisteredConsumers();
      const emailExists =
        Object.values(DEMO_PRINCIPALS).some(
          (principal) => principal.email === email,
        ) || accounts.some((account) => account.email === email);
      if (emailExists) throw new Error("이미 가입된 이메일입니다.");

      const id = `consumer-${createRandomId()}`;
      const passwordSalt = createRandomId();
      const account: StoredConsumerAccount = {
        id,
        email,
        name,
        passwordSalt,
        passwordHash: await hashLocalPassword(input.password, passwordSalt),
      };
      writeRegisteredConsumers([...accounts, account]);

      const principalId = toRegisteredPrincipalId(id);
      const session = openSession(principalId);
      if (!session) throw new Error("가입한 계정 정보를 불러오지 못했습니다.");
      window.localStorage.setItem(PRINCIPAL_STORAGE_KEY, principalId);
      return session;
    },

    async refresh() {
      return activePrincipalId ? openSession(activePrincipalId) : null;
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

/** 기존 import가 남아 있는 동안만 유지합니다. */
export const createMockAuthAdapter = createMockIdentityAdapter;
