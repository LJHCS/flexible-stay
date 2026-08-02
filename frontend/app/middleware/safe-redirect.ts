import { isSafeInternalRedirect } from "~/utils/safe-redirect";

export default defineNuxtRouteMiddleware((to) => {
  const redirect = Array.isArray(to.query.redirect)
    ? to.query.redirect[0]
    : to.query.redirect;
  if (typeof redirect !== "string" || isSafeInternalRedirect(redirect)) return;

  const query = { ...to.query };
  delete query.redirect;
  return navigateTo({ path: to.path, query }, { replace: true });
});
