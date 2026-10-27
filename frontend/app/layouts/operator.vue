<script setup lang="ts">
const settingsOpen = useState<boolean>("operator-settings-open", () => false);
</script>

<template>
  <div class="operator-shell" :inert="settingsOpen || undefined">
    <OperatorSidebar />
    <div class="operator-workspace">
      <main class="operator-content"><slot /></main>
    </div>
  </div>
  <OperatorSettingsPanel />
</template>

<style scoped src="../assets/css/operator-workspace/layout.css"></style>
