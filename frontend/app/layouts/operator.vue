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

<style scoped>
.operator-shell {
  min-height: 100vh;
  color: #17233d;
  background: #f6f8fb;
  --admin-primary: #1769e0;
  --admin-primary-hover: #125bbf;
  --admin-sidebar: #10203d;
  --admin-canvas: #fff;
  --admin-surface: #f1f5fa;
  --admin-surface-soft: #f8fafc;
  --admin-border: #e1e6ed;
  --admin-border-strong: #c8d2df;
  --admin-ink: #10203d;
  --admin-charcoal: #2d3b53;
  --admin-muted: #7c889b;
  --admin-radius-control: 9px;
  --admin-radius-card: 14px;
}

.operator-workspace {
  min-width: 0;
  margin-left: 272px;
}

.operator-content {
  padding: 27px 30px 48px;
}

@media (max-width: 900px) {
  .operator-workspace { margin-left: 0; }
  .operator-content { padding: 22px 16px 40px; }
}
</style>
