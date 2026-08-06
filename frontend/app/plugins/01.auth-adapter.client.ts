import { FastApiIdentityAdapter } from "~/adapters/identity/fastapi-identity-adapter.client";
import { createMockIdentityAdapter } from "~/adapters/identity/mock-auth-adapter.client";

export default defineNuxtPlugin(async (nuxtApp) => {
  const config = useRuntimeConfig();
  const authMode = String(config.public.authMode).toLowerCase();
  const apiBaseUrl = String(config.public.apiBaseUrl);
  const identityAdapter =
    authMode === "api"
      ? new FastApiIdentityAdapter(apiBaseUrl)
      : createMockIdentityAdapter();
  nuxtApp.provide("identityAdapter", identityAdapter);
  nuxtApp.provide("authAdapter", identityAdapter);

  await nuxtApp.runWithContext(async () => {
    await useIdentity().bootstrap();
  });
});
