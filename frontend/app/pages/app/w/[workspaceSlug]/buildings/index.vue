<script setup lang="ts">
import BuildingsView from "~/features/operator/buildings/components/BuildingsView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "지점 관리 | Flexible Stay" });
</script>

<template>
  <BuildingsView />
</template>
