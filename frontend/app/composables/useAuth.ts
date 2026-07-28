import type {
  AuthAdapter,
  AuthSession,
  AuthViewState,
  SignInCredentials,
} from "~/types/auth";

let bootstrapPromise: Promise<AuthSession | null> | null = null;

const resolveAdapter = (): AuthAdapter => {
  const { $authAdapter } = useNuxtApp();
  if (!$authAdapter) {
    throw new Error("인증 어댑터가 아직 준비되지 않았습니다.");
  }
  return $authAdapter;
};

export const useAuth = () => {
  const state = useState<AuthViewState>("auth", () => ({
    status: "idle",
    session: null,
    error: null,
  }));

  const setSession = (session: AuthSession | null) => {
    state.value.session = session;
    state.value.status = session ? "authenticated" : "anonymous";
    state.value.error = null;
  };

  const bootstrap = async () => {
    if (state.value.status !== "idle" && state.value.status !== "error") {
      if (bootstrapPromise) {
        return bootstrapPromise;
      }
      return state.value.session;
    }

    if (!bootstrapPromise) {
      state.value.status = "loading";
      bootstrapPromise = (async () => {
        try {
          const session = await resolveAdapter().bootstrap();
          setSession(session);
          return session;
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : "로그인 상태를 확인하지 못했습니다.";
          state.value.status = "error";
          state.value.error = message;
          state.value.session = null;
          return null;
        } finally {
          bootstrapPromise = null;
        }
      })();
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
      const message =
        error instanceof Error ? error.message : "로그인에 실패했습니다.";
      state.value.status = "anonymous";
      state.value.session = null;
      state.value.error = message;
      throw error;
    }
  };

  const refresh = async () => {
    const session = await resolveAdapter().refresh();
    setSession(session);
    return session;
  };

  const signOut = async () => {
    await resolveAdapter().signOut();
    setSession(null);
  };

  return {
    state: readonly(state),
    status: computed(() => state.value.status),
    session: computed(() => state.value.session),
    user: computed(() => state.value.session?.user ?? null),
    isAuthenticated: computed(
      () => state.value.status === "authenticated" && !!state.value.session,
    ),
    isLoading: computed(() => state.value.status === "loading"),
    error: computed(() => state.value.error),
    bootstrap,
    signIn,
    refresh,
    signOut,
  };
};
