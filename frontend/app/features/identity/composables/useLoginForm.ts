import type { SignInCredentials } from "~/types/identity";
import type { LoginFormErrors, LoginFormValues } from "../types";
import { validateLogin } from "../validators/credentials";

export function useLoginForm(initial: Partial<LoginFormValues> = {}) {
  const identity = useIdentity();
  const values = reactive<LoginFormValues>({
    email: initial.email ?? "",
    password: initial.password ?? "",
  });
  const errors = reactive<LoginFormErrors>({});

  function clearErrors() {
    delete errors.email;
    delete errors.password;
  }

  async function submit() {
    clearErrors();
    Object.assign(errors, validateLogin(values));
    if (Object.keys(errors).length) return null;

    const credentials: SignInCredentials = {
      email: values.email.trim().toLowerCase(),
      password: values.password,
    };
    return identity.signIn(credentials);
  }

  return {
    values,
    errors,
    isSubmitting: identity.isLoading,
    serverError: identity.error,
    submit,
  };
}
