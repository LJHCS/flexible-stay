<template>
  <div class="admin-shell">
    <AdminSidebar />
    <div class="admin-workspace">
      <main class="admin-content">
        <slot />
      </main>
    </div>
  </div>
</template>

<style scoped>
.admin-shell {
  min-height: 100vh;
  background: var(--admin-surface);
  color: var(--admin-ink);
}

.admin-workspace {
  min-width: 0;
  margin-left: 224px;
}

.admin-content {
  padding: 30px 32px 48px;
}

@media (max-width: 900px) {
  .admin-workspace {
    margin-left: 0;
  }

  .admin-content {
    padding: 24px 18px 40px;
  }
}
</style>
