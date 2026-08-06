import type { SignupFormErrors, SignupFormValues } from "../types";
import { validateSignup } from "../validators/credentials";

export function useSignupForm(initial: Partial<SignupFormValues> = {}) {
  const identity = useIdentity();
  const values = reactive<SignupFormValues>({
    name: initial.name ?? "",
    email: initial.email ?? "",
    password: initial.password ?? "",
    confirmPassword: initial.confirmPassword ?? "",
    termsAccepted: initial.termsAccepted ?? false,
  });
  const errors = reactive<SignupFormErrors>({});
  const isSubmitting = ref(false);

  function clearErrors() {
    for (const key of Object.keys(errors) as (keyof SignupFormErrors)[]) {
      delete errors[key];
    }
  }

  async function submit() {
    clearErrors();
    Object.assign(errors, validateSignup(values));
    if (Object.keys(errors).length) return null;

    isSubmitting.value = true;
    try {
      return await identity.signUp({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        portal: "consumer",
        termsAccepted: true,
        privacyAccepted: true,
      });
    } finally {
      isSubmitting.value = false;
    }
  }

  return {
    values,
    errors,
    isSubmitting: readonly(isSubmitting),
    serverError: identity.error,
    submit,
  };
}
