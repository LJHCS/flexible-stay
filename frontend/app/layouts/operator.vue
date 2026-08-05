<template>
  <div class="operator-shell">
    <OperatorSidebar />
    <div class="operator-workspace">
      <OperatorHeader />
      <main class="operator-content"><slot /></main>
    </div>
  </div>
</template>

<style scoped>
.operator-shell { min-height: 100vh; background: #f6f8f7; color: #1d2925; }
.operator-workspace { min-width: 0; margin-left: 224px; }
.operator-content { padding: 16px 22px 40px; }
@media (max-width: 900px) { .operator-workspace { margin-left: 0; } .operator-content { padding: 24px 18px 40px; } }
</style>
