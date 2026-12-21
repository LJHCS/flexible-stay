import { consumerRoutes } from "~/routes/consumer-routes";

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return;
  const identity = useIdentity();
  await identity.bootstrap();
  if (!identity.signedInFor("consumer")) {
    return navigateTo({
      path: consumerRoutes.login,
      query: { redirect: to.fullPath },
    });
  }
});
