import { createMockIdentityAdapter } from "~/adapters/identity/mock-auth-adapter.client";

export default defineNuxtPlugin(async (nuxtApp) => {
  const identityAdapter = createMockIdentityAdapter();
  nuxtApp.provide("identityAdapter", identityAdapter);
  nuxtApp.provide("authAdapter", identityAdapter);

  await nuxtApp.runWithContext(async () => {
    await useIdentity().bootstrap();
  });
});
