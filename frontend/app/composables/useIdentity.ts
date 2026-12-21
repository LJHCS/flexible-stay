import type {
  IdentityAdapter,
  IdentitySession,
  IdentityViewState,
  PasswordChange,
  SignInCredentials,
  SignUpInput,
} from "~/types/identity";

let bootstrapPromise: Promise<IdentitySession | null> | null = null;

const resolveAdapter = (): IdentityAdapter => {
  const { $identityAdapter, $authAdapter } = useNuxtApp();
  const adapter = $identityAdapter ?? $authAdapter;
  if (!adapter) throw new Error("인증 어댑터가 아직 준비되지 않았습니다.");
  return adapter;
};

export const useIdentity = () => {
  const state = useState<IdentityViewState>("identity", () => ({
    status: "idle",
    session: null,
    error: null,
  }));

  const setSession = (session: IdentitySession | null) => {
    state.value.session = session;
    state.value.status = session ? "authenticated" : "anonymous";
    state.value.error = null;
  };

  const bootstrap = async () => {
    if (state.value.status !== "idle" && state.value.status !== "error") {
      return bootstrapPromise ?? state.value.session;
    }
    if (!bootstrapPromise) {
      state.value.status = "loading";
      bootstrapPromise = resolveAdapter()
        .bootstrap()
        .then((session) => {
          setSession(session);
          return session;
        })
        .catch((error: unknown) => {
          state.value.status = "error";
          state.value.session = null;
          state.value.error =
            error instanceof Error
              ? error.message
              : "로그인 상태를 확인하지 못했습니다.";
          return null;
        })
        .finally(() => {
          bootstrapPromise = null;
        });
    }
    return bootstrapPromise;
  };

  const signIn = async (credentials: SignInCredentials) => {
    state.value.status = "loading";
    state.value.error = null;
    try {
      const session = await resolveAdapter().signIn(credentials);
      setSession(session);
      return session;
    } catch (error) {
      state.value.status = "anonymous";
      state.value.session = null;
      state.value.error =
        error instanceof Error ? error.message : "로그인에 실패했습니다.";
      throw error;
    }
  };

  const refresh = async () => {
    const session = await resolveAdapter().refresh();
    setSession(session);
    return session;
  };

  const signUp = async (input: SignUpInput) => {
    state.value.status = "loading";
    state.value.error = null;
    try {
      const session = await resolveAdapter().signUp(input);
      setSession(session);
      return session;
    } catch (error) {
      state.value.status = "anonymous";
      state.value.session = null;
      state.value.error =
        error instanceof Error ? error.message : "회원가입에 실패했습니다.";
      throw error;
    }
  };

  const canChangePassword =
    String(useRuntimeConfig().public.authMode).toLowerCase() === "api";
  const changePassword = async (input: PasswordChange) => {
    const adapter = resolveAdapter();
    if (!adapter.changePassword || !state.value.session) {
      throw new Error("로그인 상태를 확인해 주세요.");
    }
    setSession(
      await adapter.changePassword(input, state.value.session.user.id),
    );
  };

  const signOut = async () => {
    try {
      await resolveAdapter().signOut();
    } finally {
      setSession(null);
    }
  };

  return {
    state: readonly(state),
    status: computed(() => state.value.status),
    session: computed(() => state.value.session),
    user: computed(() => state.value.session?.user ?? null),
    workspaceMemberships: computed(
      () => state.value.session?.workspaceMemberships ?? [],
    ),
    opsAccess: computed(() => state.value.session?.opsAccess ?? null),
    signedInFor: (portal: SignInCredentials["portal"]) => {
      const session = state.value.session;
      return state.value.status === "authenticated" && !!session &&
        (!session.portal || session.portal === portal);
    },
    isAuthenticated: computed(
      () => state.value.status === "authenticated" && !!state.value.session,
    ),
    isLoading: computed(() => state.value.status === "loading"),
    error: computed(() => state.value.error),
    bootstrap,
    signIn,
    signUp,
    canChangePassword,
    changePassword,
    refresh,
    signOut,
  };
};
