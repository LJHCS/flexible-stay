<script setup lang="ts">
import BillingView from "~/features/operator/billing/components/BillingView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "요금제와 결제 | Flexible Stay" });
</script>

<template>
  <BillingView />
</template>

