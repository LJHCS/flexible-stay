<script setup lang="ts">
import WorkspaceSettingsView from "~/features/operator/workspace/components/WorkspaceSettingsView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "워크스페이스 설정 | Flexible Stay" });
</script>

<template>
  <WorkspaceSettingsView />
</template>

