export type AuthRole = "manager" | "admin";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: AuthRole;
};

export type AuthSession = {
  user: AuthUser;
  expiresAt: number;
};

export type SignInCredentials = {
  email: string;
  password: string;
};

export type AuthAdapter = {
  bootstrap: () => Promise<AuthSession | null>;
  signIn: (credentials: SignInCredentials) => Promise<AuthSession>;
  refresh: () => Promise<AuthSession | null>;
  signOut: () => Promise<void>;
  getAccessToken: () => string | null;
};

export type AuthStatus =
  | "idle"
  | "loading"
  | "authenticated"
  | "anonymous"
  | "error";

export type AuthViewState = {
  status: AuthStatus;
  session: AuthSession | null;
  error: string | null;
};

declare module "#app" {
  interface NuxtApp {
    $authAdapter: AuthAdapter;
  }
}

declare module "vue" {
  interface ComponentCustomProperties {
    $authAdapter: AuthAdapter;
  }
}

export {};
