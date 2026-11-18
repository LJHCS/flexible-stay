<script setup lang="ts">
import RequestsTasksView from "~/features/operator/operations/components/RequestsTasksView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "요청·작업 | Flexible Stay" });
</script>

<template>
  <RequestsTasksView />
</template>
