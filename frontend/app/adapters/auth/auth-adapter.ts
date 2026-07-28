export type {
  AuthAdapter,
  AuthRole,
  AuthSession,
  AuthUser,
  SignInCredentials,
} from "~/types/auth";

/**
 * 인증 구현이 바뀌어도 페이지와 컴포저블이 같은 인터페이스를 사용하도록 하는 경계입니다.
 *
 * 현재는 MockAuthAdapter만 실행됩니다. FastAPI 전환 시 이 계약을 구현한 어댑터를
 * 플러그인에서 교체하며, 화면 코드는 변경하지 않습니다.
 */
export const AUTH_ADAPTER_VERSION = "v1" as const;
