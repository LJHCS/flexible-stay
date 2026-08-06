import type {
  IdentitySession,
} from "~/types/identity";

export type LoginFormValues = {
  identifier: string;
  password: string;
};
export type LoginFormErrors = Partial<Record<keyof LoginFormValues, string>>;

export type SignupFormValues = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  termsAccepted: boolean;
};

export type SignupFormErrors = Partial<
  Record<keyof SignupFormValues, string>
>;

export type LoginSuccess = IdentitySession;
export type SignupSuccess = IdentitySession;
