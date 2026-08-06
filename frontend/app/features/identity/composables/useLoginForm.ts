import type { SignInCredentials } from "~/types/identity";
import type { Portal } from "~/types/portal";
import type { LoginFormErrors, LoginFormValues } from "../types";
import { validateLogin } from "../validators/credentials";

export function useLoginForm(
  portal: Portal,
  initial: Partial<LoginFormValues> = {},
) {
  const identity = useIdentity();
  const values = reactive<LoginFormValues>({
    identifier: initial.identifier ?? "",
    password: initial.password ?? "",
  });
  const errors = reactive<LoginFormErrors>({});

  function clearErrors() {
    delete errors.identifier;
    delete errors.password;
  }

  async function submit() {
    clearErrors();
    Object.assign(errors, validateLogin(values, portal));
    if (Object.keys(errors).length) return null;

    const credentials: SignInCredentials = {
      identifier: values.identifier.trim().toLowerCase(),
      password: values.password,
      portal,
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
