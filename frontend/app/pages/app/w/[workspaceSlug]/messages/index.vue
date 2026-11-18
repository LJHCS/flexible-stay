<script setup lang="ts">
import MessagesView from "~/features/operator/operations/components/MessagesView.vue";
definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});
useHead({ title: "메시지·문의 | Flexible Stay" });
</script>
<template><MessagesView /></template>
