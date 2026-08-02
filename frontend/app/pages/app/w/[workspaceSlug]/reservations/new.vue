<script setup lang="ts">
import ReservationCreateView from "~/features/operator/reservations/components/ReservationCreateView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "예약 등록 | Flexible Stay" });
</script>

<template>
  <ReservationCreateView />
</template>
