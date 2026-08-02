<script setup lang="ts">
import ListingSubmitView from "~/features/operator/listings/components/ListingSubmitView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "숙소 검수 요청 | Flexible Stay" });
</script>

<template>
  <ListingSubmitView />
</template>

