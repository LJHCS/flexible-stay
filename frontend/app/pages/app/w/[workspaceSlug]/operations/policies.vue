<script setup lang="ts">
import OperationsPolicyView from "~/features/operator/operations/components/OperationsPolicyView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "운영 정책·자동화 | Flexible Stay" });
</script>

<template>
  <OperationsPolicyView />
</template>
