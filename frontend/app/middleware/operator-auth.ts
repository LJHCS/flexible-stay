import { operatorRoutes } from "~/routes/operator-routes";

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return;
  const identity = useIdentity();
  await identity.bootstrap();
  if (!identity.signedInFor("operator")) {
    return navigateTo({
      path: operatorRoutes.login,
      query: { redirect: to.fullPath },
    });
  }
  if (
    identity.workspaceMemberships.value.length === 0 &&
    to.path !== operatorRoutes.onboarding
  ) {
    return navigateTo(operatorRoutes.onboarding);
  }
});
