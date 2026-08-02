<script setup lang="ts">
import DashboardView from "~/features/operator/dashboard/components/DashboardView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "운영 홈 | Flexible Stay" });
</script>

<template>
  <DashboardView />
</template>
