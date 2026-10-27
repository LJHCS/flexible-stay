<script setup lang="ts">
import AnalysisView from "~/features/operator/dashboard/components/AnalysisView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "분석·보고서 | Flexible Stay" });
</script>

<template>
  <AnalysisView />
</template>
