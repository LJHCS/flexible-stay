<script setup lang="ts">
import InitialInventorySetupView from "~/features/operator/buildings/components/InitialInventorySetupView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "숙소 초기 등록 | Flexible Stay" });
</script>

<template>
  <InitialInventorySetupView />
</template>
