<script setup lang="ts">
const identity = useIdentity();
const operatorWorkspace = useOperatorWorkspace();
</script>

<template>
  <header class="operator-header">
    <div>
      <strong>{{ operatorWorkspace.workspace.value?.name ?? "워크스페이스" }}</strong>
      <span>운영 콘솔</span>
    </div>
    <span>{{ identity.user.value?.name }}</span>
  </header>
</template>

<style scoped>
.operator-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 28px; border-bottom: 1px solid #e2e9e7; background: #fff; }
.operator-header div { display: grid; gap: 2px; }
.operator-header span { color: #71807b; font-size: 12px; }
</style>
