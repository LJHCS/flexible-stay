import type { Portal } from "~/types/portal";
import { PORTAL_DEFINITIONS } from "~/types/portal";

export const usePortalNavigation = () => {
  const openPortal = (portal: Portal) =>
    navigateTo(PORTAL_DEFINITIONS[portal].homePath);
  const openLogin = (portal: Portal, redirect?: string) =>
    navigateTo({
      path: PORTAL_DEFINITIONS[portal].loginPath,
      query: redirect ? { redirect } : undefined,
    });

  return { definitions: PORTAL_DEFINITIONS, openPortal, openLogin };
};
