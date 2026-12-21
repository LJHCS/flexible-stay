import type { Portal } from "./portal";
import type { WorkspaceMembership } from "./workspace";

export type IdentityUser = {
  id: string;
  email: string;
  name: string;
  phone?: string;
};

export type OpsRole = "SUPER_ADMIN" | "OPERATIONS" | "SUPPORT" | "REVIEWER";

export type OpsAccess = {
  active: boolean;
  role: OpsRole;
};

export type IdentitySession = {
  portal?: Portal;
  user: IdentityUser;
  workspaceMemberships: WorkspaceMembership[];
  opsAccess: OpsAccess | null;
  expiresAt: number;
};

export type SignInCredentials = {
  identifier: string;
  password: string;
  portal: Portal;
};

export type SignUpInput = {
  name: string;
  email: string;
  password: string;
  portal: Exclude<Portal, "ops">;
  termsAccepted: true;
  privacyAccepted: true;
};

export type PasswordChange = {
  currentPassword: string;
  newPassword: string;
};

export type IdentityAdapter = {
  bootstrap: () => Promise<IdentitySession | null>;
  signIn: (credentials: SignInCredentials) => Promise<IdentitySession>;
  signUp: (input: SignUpInput) => Promise<IdentitySession>;
  changePassword?: (
    input: PasswordChange,
    userId: string,
  ) => Promise<IdentitySession>;
  refresh: () => Promise<IdentitySession | null>;
  signOut: () => Promise<void>;
  getAccessToken: () => string | null;
};

export type IdentityStatus =
  "idle" | "loading" | "authenticated" | "anonymous" | "error";

export type IdentityViewState = {
  status: IdentityStatus;
  session: IdentitySession | null;
  error: string | null;
};

declare module "#app" {
  interface NuxtApp {
    $identityAdapter: IdentityAdapter;
    $authAdapter: IdentityAdapter;
  }
}

declare module "vue" {
  interface ComponentCustomProperties {
    $identityAdapter: IdentityAdapter;
    $authAdapter: IdentityAdapter;
  }
}

export {};
