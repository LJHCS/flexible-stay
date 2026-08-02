import type { WorkspaceMembership } from "~/types/workspace";

export const useOperatorWorkspace = () => {
  const identity = useIdentity();
  const activeSlug = useState<string | null>("operator-workspace-slug", () => null);

  const memberships = computed(() => identity.workspaceMemberships.value);
  const activeMembership = computed<WorkspaceMembership | null>(() => {
    const selected = memberships.value.find(
      ({ workspace }) => workspace.slug === activeSlug.value,
    );
    return selected ?? memberships.value[0] ?? null;
  });
  const workspace = computed(() => activeMembership.value?.workspace ?? null);

  const selectWorkspace = (slug: string) => {
    const membership = memberships.value.find(
      ({ workspace: item }) => item.slug === slug,
    );
    if (!membership) return false;
    activeSlug.value = membership.workspace.slug;
    return true;
  };

  watchEffect(() => {
    if (!activeSlug.value && memberships.value[0]) {
      activeSlug.value = memberships.value[0].workspace.slug;
    }
  });

  return {
    memberships,
    activeMembership,
    workspace,
    activeSlug: computed(() => workspace.value?.slug ?? null),
    hasWorkspace: computed(() => memberships.value.length > 0),
    selectWorkspace,
  };
};
