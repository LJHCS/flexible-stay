<script setup lang="ts">
import ReservationsView from "~/features/operator/reservations/components/ReservationsView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "예약 관리 | Flexible Stay" });
</script>

<template>
  <ReservationsView />
</template>
