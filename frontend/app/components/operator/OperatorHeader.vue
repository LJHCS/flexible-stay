<script setup lang="ts">
import { ChevronDown } from "@lucide/vue";

const identity = useIdentity();
const operatorWorkspace = useOperatorWorkspace();
</script>

<template>
  <header class="operator-header">
    <div class="workspace-title">
      <ClientOnly>
        <strong>{{ operatorWorkspace.workspace.value?.name ?? "워크스페이스" }}</strong>
        <template #fallback><strong>워크스페이스</strong></template>
      </ClientOnly>
      <span aria-hidden="true">·</span>
      <span>운영 콘솔</span>
    </div>
    <ClientOnly>
      <button type="button" class="user-menu" aria-label="사용자 메뉴">
        <span>{{ identity.user.value?.name ?? "운영 담당자" }}</span>
        <ChevronDown :size="14" aria-hidden="true" />
      </button>
      <template #fallback>
        <button type="button" class="user-menu" disabled aria-label="사용자 정보 확인 중">
          <span>운영 담당자</span>
        </button>
      </template>
    </ClientOnly>
  </header>
</template>

<style scoped>
.operator-header {
  display: flex;
  min-height: 58px;
  box-sizing: border-box;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 30px;
  border-bottom: 1px solid #e2e9e7;
  background: #fff;
}

.workspace-title {
  display: flex;
  align-items: center;
  gap: 6px;
}

.workspace-title strong {
  color: var(--admin-charcoal);
  font-size: 12px;
}

.workspace-title span {
  color: #83908c;
  font-size: 11px;
}

.user-menu {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 5px;
  padding: 0 8px 0 10px;
  border: 0;
  border-radius: 8px;
  color: #66736f;
  background: transparent;
  font-size: 11px;
}

.user-menu:hover {
  color: var(--admin-primary);
  background: var(--admin-surface-soft);
}

@media (max-width: 900px) {
  .operator-header {
    min-height: 52px;
    padding: 0 18px;
  }
}
</style>
