import { createMockAuthAdapter } from "~/adapters/auth/mock-auth-adapter.client";

export default defineNuxtPlugin(async (nuxtApp) => {
  const authAdapter = createMockAuthAdapter();
  nuxtApp.provide("authAdapter", authAdapter);

  await nuxtApp.runWithContext(async () => {
    await useAuth().bootstrap();
  });
});
