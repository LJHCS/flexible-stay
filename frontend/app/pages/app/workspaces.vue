<script setup lang="ts">
import WorkspaceListView from "~/features/operator/workspace/components/WorkspaceListView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth"],
});

useHead({ title: "워크스페이스 선택 | Flexible Stay" });
</script>

<template>
  <WorkspaceListView />
</template>

