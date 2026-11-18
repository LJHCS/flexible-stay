<script setup lang="ts">
import OperationsFinanceView from "~/features/operator/operations/components/OperationsFinanceView.vue";
definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});
useHead({ title: "정산·지출 | Flexible Stay" });
</script>
<template><OperationsFinanceView mode="settlements" /></template>
