<script setup lang="ts">
import ListingManagementView from "~/features/operator/listings/components/ListingManagementView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "공개·심사 | Flexible Stay" });
</script>

<template>
  <ListingManagementView />
</template>

