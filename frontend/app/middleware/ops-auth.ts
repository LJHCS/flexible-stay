import { opsRoutes } from "~/routes/ops-routes";

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return;
  const identity = useIdentity();
  await identity.bootstrap();
  if (!identity.isAuthenticated.value || !identity.opsAccess.value?.active) {
    return navigateTo({
      path: opsRoutes.login,
      query: { redirect: to.fullPath },
    });
  }
});
