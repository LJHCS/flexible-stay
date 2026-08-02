<script setup lang="ts">
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

const route = useRoute();
const workspaceSlug = String(route.params.workspaceSlug);

await navigateTo(
  operatorRoutes.roomType(workspaceSlug, "room-standard-seongsu"),
  { replace: true },
);
</script>

<template>
  <div />
</template>
