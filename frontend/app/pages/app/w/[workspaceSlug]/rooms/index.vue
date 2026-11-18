<script setup lang="ts">
import RoomsView from "~/features/operator/rooms/components/RoomsView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "객실 현황 | Flexible Stay" });
</script>

<template>
  <RoomsView />
</template>
