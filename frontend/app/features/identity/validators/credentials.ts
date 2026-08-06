import type {
  LoginFormErrors,
  LoginFormValues,
  SignupFormErrors,
  SignupFormValues,
} from "../types";
import type { Portal } from "~/types/portal";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!email) return "이메일을 입력해 주세요.";
  if (!EMAIL_PATTERN.test(email)) return "올바른 이메일 형식으로 입력해 주세요.";
  return "";
}

export function validatePassword(value: string) {
  if (!value) return "비밀번호를 입력해 주세요.";
  if (value.length < 8) return "비밀번호는 8자 이상이어야 합니다.";
  return "";
}

export function validateLogin(
  values: LoginFormValues,
  portal: Portal,
): LoginFormErrors {
  const errors: LoginFormErrors = {};
  const identifier = values.identifier.trim();
  if (!identifier) {
    errors.identifier =
      portal === "consumer"
        ? "이메일을 입력해 주세요."
        : "이메일 또는 아이디를 입력해 주세요.";
  } else if (portal === "consumer") {
    const emailError = validateEmail(identifier);
    if (emailError) errors.identifier = emailError;
  }
  if (!values.password) errors.password = "비밀번호를 입력해 주세요.";
  return errors;
}

export function validateSignup(values: SignupFormValues): SignupFormErrors {
  const errors: SignupFormErrors = {};
  if (!values.name.trim()) errors.name = "이름을 입력해 주세요.";
  else if (values.name.trim().length < 2) errors.name = "이름은 2자 이상 입력해 주세요.";

  const emailError = validateEmail(values.email);
  const passwordError = validatePassword(values.password);
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;
  if (!values.confirmPassword) errors.confirmPassword = "비밀번호를 한 번 더 입력해 주세요.";
  else if (values.password !== values.confirmPassword) errors.confirmPassword = "비밀번호가 서로 일치하지 않습니다.";
  if (!values.termsAccepted) errors.termsAccepted = "이용약관과 개인정보 처리방침에 동의해 주세요.";
  return errors;
}
