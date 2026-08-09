<script setup lang="ts">
import RateInventoryView from "~/features/operator/rate-inventory/components/RateInventoryView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "요금·재고 | Flexible Stay" });
</script>

<template>
  <RateInventoryView />
</template>
