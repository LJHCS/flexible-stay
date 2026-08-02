<script setup lang="ts">
import OperatorOnboardingView from "~/features/operator/workspace/components/OperatorOnboardingView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth"],
});

useHead({ title: "운영 시작하기 | Flexible Stay" });
</script>

<template>
  <OperatorOnboardingView />
</template>

