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

const effectiveTimezone = computed(() => {
  if (props.timezone === "mixed") return "UTC";
  try {
    new Intl.DateTimeFormat("ko-KR", { timeZone: props.timezone }).format();
    return props.timezone;
  } catch {
    return undefined;
  }
});

const dateLabel = computed(() =>
  new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
    timeZone: effectiveTimezone.value,
  }).format(new Date(props.snapshotAt)),
);

const snapshotTimeLabel = computed(() =>
  new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: effectiveTimezone.value,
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
        <strong>{{ dateLabel }}</strong>
        <small>최근 업데이트 {{ snapshotTimeLabel }}</small>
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
  margin-bottom: 3px;
  color: var(--admin-primary);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: .1em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  color: var(--admin-ink);
  font-size: clamp(26px, 3vw, 31px);
  font-weight: 680;
  letter-spacing: -0.045em;
}

p {
  margin: 4px 0 0;
  color: var(--admin-muted);
  font-size: 12px;
}

.snapshot-label {
  display: grid;
  min-width: 142px;
  gap: 2px;
  margin-right: 4px;
  text-align: right;
}

.snapshot-label strong {
  color: var(--admin-charcoal);
  font-size: 11px;
  font-weight: 680;
}

.snapshot-label small {
  color: var(--admin-muted);
  font-size: 9px;
  font-variant-numeric: tabular-nums;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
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
    margin: 0 0 3px;
    text-align: left;
  }

  .refresh-button,
  .primary-action {
    flex: 1 1 140px;
  }

}
</style>
