import { operatorRoutes } from "~/routes/operator-routes";

export default defineNuxtRouteMiddleware((to) => {
  if (import.meta.server) return;
  const rawSlug = to.params.workspaceSlug;
  const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;
  if (!slug) return navigateTo(operatorRoutes.workspaces);

  const operatorWorkspace = useOperatorWorkspace();
  if (!operatorWorkspace.selectWorkspace(slug)) {
    return navigateTo(operatorRoutes.workspaces);
  }
});
