<script setup lang="ts">
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

const route = useRoute();
const slug = String(route.params.workspaceSlug);
const source = route.query.source === "first" ? "first" : "additional";
await navigateTo({
  path: source === "first" ? operatorRoutes.dashboard(slug) : operatorRoutes.buildings(slug),
  query: { create_property: source },
}, { replace: true });
</script>

<template>
  <div />
</template>
