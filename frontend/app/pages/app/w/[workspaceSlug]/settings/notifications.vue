<script setup lang="ts">
import NotificationSettingsView from "~/features/operator/workspace/components/NotificationSettingsView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "알림 설정 | Flexible Stay" });
</script>

<template>
  <NotificationSettingsView />
</template>

