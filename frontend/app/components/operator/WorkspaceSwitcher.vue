<script setup lang="ts">
import { operatorRoutes } from "~/routes/operator-routes";

const operatorWorkspace = useOperatorWorkspace();

const selectedSlug = computed({
  get: () => operatorWorkspace.activeSlug.value ?? "",
  set: (slug: string) => {
    if (operatorWorkspace.selectWorkspace(slug)) {
      void navigateTo(operatorRoutes.dashboard(slug));
    }
  },
});
</script>

<template>
  <label class="workspace-switcher">
    <span>현재 워크스페이스</span>
    <select v-model="selectedSlug">
      <option
        v-for="membership in operatorWorkspace.memberships.value"
        :key="membership.workspace.id"
        :value="membership.workspace.slug"
      >
        {{ membership.workspace.name }}
      </option>
    </select>
  </label>
</template>

<style scoped>
.workspace-switcher { display: grid; gap: 6px; }
.workspace-switcher span { color: #70807b; font-size: 11px; }
.workspace-switcher select { width: 100%; padding: 9px 10px; border: 1px solid #d8e1de; border-radius: 9px; background: #fff; }
</style>
