<script setup lang="ts">
import ExceptionQueueView from "~/features/operator/exceptions/components/ExceptionQueueView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "운영 예외 | Flexible Stay" });
</script>

<template>
  <ExceptionQueueView />
</template>
