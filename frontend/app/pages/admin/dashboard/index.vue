<script setup lang="ts">
import { Database, RotateCcw } from "@lucide/vue";
import ConfirmedInventoryChart from "~/components/admin/home/ConfirmedInventoryChart.vue";
import EmergencyActionStrip from "~/components/admin/home/EmergencyActionStrip.vue";
import MoveActivityChart from "~/components/admin/home/MoveActivityChart.vue";
import OperationsHomeHeader from "~/components/admin/home/OperationsHomeHeader.vue";
import OperationsMetricCard from "~/components/admin/home/OperationsMetricCard.vue";
import RoomStateSummary from "~/components/admin/home/RoomStateSummary.vue";
import TodayTaskPanel from "~/components/admin/home/TodayTaskPanel.vue";
import {
  dashboardHomeOverview,
  dashboardHomeSource,
} from "./dashboard-home.data";
import { createDashboardOverview } from "./dashboard-home.mapper";
import type {
  DashboardMetric,
  DashboardOverview,
} from "./dashboard-home.types";

definePageMeta({
  layout: "admin",
  middleware: "admin",
});

useHead({
  title: "운영 홈 | Flexible Stay",
});

const overview = ref<DashboardOverview>(dashboardHomeOverview);
const isRefreshing = ref(false);
let refreshTimer: ReturnType<typeof setTimeout> | undefined;

const metrics = computed<DashboardMetric[]>(() =>
  overview.value.sections.metrics.status === "ok"
    ? overview.value.sections.metrics.data
    : [],
);

function refreshDashboard() {
  if (isRefreshing.value) return;
  isRefreshing.value = true;
  if (refreshTimer) clearTimeout(refreshTimer);

  // API 연결 전에는 같은 원천으로 집계를 다시 실행해 계산·표시 경계를 검증한다.
  refreshTimer = setTimeout(() => {
    overview.value = createDashboardOverview(dashboardHomeSource);
    isRefreshing.value = false;
  }, 320);
}

onBeforeUnmount(() => {
  if (refreshTimer) clearTimeout(refreshTimer);
});
</script>

<template>
  <div class="dashboard-home">
    <OperationsHomeHeader
      class="area-header"
      :snapshot-at="overview.snapshotAt"
      :timezone="overview.timezone"
      :is-refreshing="isRefreshing"
      @refresh="refreshDashboard"
    />

    <EmergencyActionStrip
      class="area-alerts"
      :section="overview.sections.alerts"
      @retry="refreshDashboard"
    />

    <TodayTaskPanel
      class="area-tasks"
      :section="overview.sections.todayTasks"
      @retry="refreshDashboard"
    />

    <section class="area-metrics" aria-label="핵심 운영 지표">
      <template v-if="overview.sections.metrics.status === 'ok'">
        <OperationsMetricCard
          v-for="metric in metrics"
          :key="metric.key"
          :metric="metric"
        />
      </template>
      <template v-else-if="overview.sections.metrics.status === 'loading'">
        <div v-for="index in 4" :key="index" class="metric-skeleton" />
        <span class="sr-only">핵심 운영 지표를 불러오는 중입니다.</span>
      </template>
      <div v-else class="metric-error">
        <span>{{ overview.sections.metrics.message }}</span>
        <button type="button" @click="refreshDashboard">
          <RotateCcw :size="14" aria-hidden="true" />
          다시 시도
        </button>
      </div>
    </section>

    <ConfirmedInventoryChart
      class="area-inventory"
      :section="overview.sections.confirmedInventory"
      @retry="refreshDashboard"
    />

    <MoveActivityChart
      class="area-activity"
      :section="overview.sections.activity"
      @retry="refreshDashboard"
    />

    <RoomStateSummary
      class="area-states"
      :section="overview.sections.roomStateSummary"
      @retry="refreshDashboard"
    />

    <footer class="area-notice mock-notice">
      <Database :size="15" aria-hidden="true" />
      <span>
        개발용 Mock 스냅샷 · 기준일 {{ overview.asOf }} ·
        {{ overview.timezone }} · {{ overview.dataVersion }}
      </span>
    </footer>
  </div>
</template>

<style scoped>
.dashboard-home {
  display: grid;
  width: min(100%, 1440px);
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-template-areas:
    "header header header header header header header header header header header header"
    "alerts alerts alerts alerts alerts alerts alerts alerts alerts alerts alerts alerts"
    "metrics metrics metrics metrics metrics metrics metrics metrics metrics metrics metrics metrics"
    "inventory inventory inventory inventory inventory inventory inventory inventory tasks tasks tasks tasks"
    "activity activity activity activity activity activity states states states states states states"
    "notice notice notice notice notice notice notice notice notice notice notice notice";
  gap: 16px;
  margin-inline: auto;
  color: var(--admin-charcoal);
}

.area-header {
  grid-area: header;
  margin-bottom: 8px;
}

.area-alerts {
  grid-area: alerts;
}

.area-tasks {
  grid-area: tasks;
}

.area-metrics {
  display: grid;
  grid-area: metrics;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.area-inventory {
  grid-area: inventory;
}

.area-activity {
  grid-area: activity;
}

.area-states {
  grid-area: states;
}

.area-notice {
  grid-area: notice;
}

.metric-skeleton {
  min-height: 134px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: linear-gradient(
    100deg,
    var(--admin-canvas) 25%,
    var(--admin-surface) 45%,
    var(--admin-canvas) 65%
  );
  background-size: 200% 100%;
  animation: skeleton 1.2s infinite;
}

.metric-error {
  display: flex;
  min-height: 134px;
  grid-column: 1 / -1;
  align-items: center;
  justify-content: center;
  gap: 12px;
  border: 1px solid #efc9c3;
  border-radius: var(--admin-radius-card);
  color: #97453d;
  background: #fff;
  font-size: 12px;
}

.metric-error button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  gap: 6px;
  padding: 0 11px;
  border: 1px solid #efc9c3;
  border-radius: var(--admin-radius-control);
  background: #fff;
  font-size: 11px;
  font-weight: 700;
}

.mock-notice {
  display: flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 9px 12px;
  border: 1px dashed var(--admin-border-strong);
  border-radius: var(--admin-radius-control);
  color: var(--admin-muted);
  font-size: 10px;
  text-align: center;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  clip-path: inset(50%);
  white-space: nowrap;
}

@keyframes skeleton {
  to {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .metric-skeleton {
    animation: none;
  }
}

@media (max-width: 1180px) {
  .dashboard-home {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    grid-template-areas:
      "header header header header header header"
      "alerts alerts alerts alerts alerts alerts"
      "metrics metrics metrics metrics metrics metrics"
      "inventory inventory inventory inventory inventory inventory"
      "tasks tasks tasks activity activity activity"
      "states states states states states states"
      "notice notice notice notice notice notice";
  }

  .area-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .dashboard-home {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "header"
      "alerts"
      "tasks"
      "metrics"
      "inventory"
      "activity"
      "states"
      "notice";
    gap: 14px;
  }

  .area-header {
    margin-bottom: 4px;
  }

  .area-metrics {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
