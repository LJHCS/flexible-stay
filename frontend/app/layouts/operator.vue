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
.operator-shell { min-height: 100vh; background: #f4f7f6; color: #1d2925; }
.operator-workspace { min-width: 0; margin-left: 224px; }
.operator-content { padding: 30px 32px 48px; }
@media (max-width: 900px) { .operator-workspace { margin-left: 0; } .operator-content { padding: 24px 18px 40px; } }
</style>
