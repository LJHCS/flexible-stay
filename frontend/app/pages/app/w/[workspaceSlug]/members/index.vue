<script setup lang="ts">
import MembersView from "~/features/operator/members/components/MembersView.vue";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "멤버와 권한 | Flexible Stay" });
</script>

<template>
  <MembersView />
</template>

