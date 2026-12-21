<script setup lang="ts">
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({ layout: false });
const identity = useIdentity();

onMounted(async () => {
  await identity.bootstrap();
  if (!identity.signedInFor("operator")) {
    await navigateTo(operatorRoutes.login);
    return;
  }
  const memberships = identity.workspaceMemberships.value;
  if (memberships.length === 0) {
    await navigateTo(operatorRoutes.onboarding);
  } else if (memberships.length === 1 && memberships[0]) {
    await navigateTo(operatorRoutes.dashboard(memberships[0].workspace.slug));
  } else {
    await navigateTo(operatorRoutes.workspaces);
  }
});
</script>

<template><main class="portal-loading" aria-live="polite">운영자 화면을 준비하고 있습니다.</main></template>

<style scoped>.portal-loading { display: grid; min-height: 100vh; place-items: center; color: #52615c; }</style>
