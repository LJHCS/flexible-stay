<script setup lang="ts">
import StaysView from "~/features/operator/operations/components/StaysView.vue";
definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});
useHead({ title: "입주·퇴실 | Flexible Stay" });
</script>
<template><StaysView /></template>
