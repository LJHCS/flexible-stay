<script setup lang="ts">
import { Plus, RefreshCw } from "@lucide/vue";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

const props = defineProps<{
  snapshotAt: string;
  timezone: string;
  isRefreshing: boolean;
}>();

const emit = defineEmits<{
  refresh: [];
}>();

const { workspaceSlug } = useOperatorWorkspaceRoute();

const snapshotLabel = computed(() =>
  new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: props.timezone,
  }).format(new Date(props.snapshotAt)),
);
</script>

<template>
  <header class="operations-home-header">
    <div>
      <span class="page-kicker">Operations</span>
      <h1>운영 홈</h1>
      <p>오늘 처리할 업무와 향후 객실 흐름을 확인하세요.</p>
    </div>

    <div class="header-actions">
      <span class="snapshot-label">
        <small>Mock 데이터 기준</small>
        <strong>{{ snapshotLabel }}</strong>
      </span>
      <button
        type="button"
        class="refresh-button"
        :disabled="isRefreshing"
        @click="emit('refresh')"
      >
        <RefreshCw
          :size="16"
          :class="{ spinning: isRefreshing }"
          aria-hidden="true"
        />
        {{ isRefreshing ? "확인 중" : "새로고침" }}
      </button>
      <NuxtLink
        :to="operatorRoutes.reservationNew(workspaceSlug)"
        class="primary-action"
      >
        <Plus :size="17" aria-hidden="true" />
        예약 등록
      </NuxtLink>
    </div>
  </header>
</template>

<style scoped>
.operations-home-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
}

.page-kicker {
  display: block;
  margin-bottom: 5px;
  color: var(--admin-primary);
  font-size: 11px;
  font-weight: 750;
}

h1 {
  margin: 0;
  color: var(--admin-ink);
  font-size: clamp(26px, 3vw, 34px);
  font-weight: 680;
  letter-spacing: -0.045em;
}

p {
  margin: 7px 0 0;
  color: var(--admin-muted);
  font-size: 13px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.snapshot-label {
  display: grid;
  margin-right: 3px;
  text-align: right;
}

.snapshot-label small {
  color: var(--admin-muted);
  font-size: 10px;
}

.snapshot-label strong {
  color: var(--admin-charcoal);
  font-size: 11px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.refresh-button,
.primary-action {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 14px;
  border-radius: var(--admin-radius-control);
  font-size: 12px;
  font-weight: 700;
}

.refresh-button {
  border: 1px solid var(--admin-border);
  background: var(--admin-canvas);
}

.refresh-button:hover:not(:disabled) {
  border-color: var(--admin-border-strong);
  background: var(--admin-surface-soft);
}

.refresh-button:disabled {
  color: var(--admin-muted);
}

.primary-action {
  border: 1px solid var(--admin-primary);
  color: #fff;
  background: var(--admin-primary);
  text-decoration: none;
}

.primary-action:hover {
  background: var(--admin-primary-hover);
}

.spinning {
  animation: spin 700ms linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .spinning {
    animation: none;
  }
}

@media (max-width: 760px) {
  .operations-home-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .header-actions {
    width: 100%;
    flex-wrap: wrap;
  }

  .snapshot-label {
    width: 100%;
    margin: 0 0 2px;
    text-align: left;
  }

  .refresh-button,
  .primary-action {
    flex: 1 1 140px;
  }
}
</style>
