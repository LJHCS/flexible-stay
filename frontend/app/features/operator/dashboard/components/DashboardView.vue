<script setup lang="ts">
import { Database, RotateCcw } from "@lucide/vue";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import {
  dashboardHomeSource,
} from "../mocks/dashboard-home.mock";
import { createDashboardOverview } from "../mappers/dashboard-home.mapper";
import type {
  DashboardMetric,
  DashboardOverview,
} from "../types";
import ConfirmedInventoryChart from "./ConfirmedInventoryChart.vue";
import EmergencyActionStrip from "./EmergencyActionStrip.vue";
import MoveActivityChart from "./MoveActivityChart.vue";
import OperationsHomeHeader from "./OperationsHomeHeader.vue";
import OperationsMetricCard from "./OperationsMetricCard.vue";
import RoomStateSummary from "./RoomStateSummary.vue";
import TodayTaskPanel from "./TodayTaskPanel.vue";

const { workspaceSlug } = useOperatorWorkspaceRoute();
const overview = ref<DashboardOverview>(
  createDashboardOverview(dashboardHomeSource, workspaceSlug.value),
);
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
    overview.value = createDashboardOverview(
      dashboardHomeSource,
      workspaceSlug.value,
    );
    isRefreshing.value = false;
  }, 320);
}

onBeforeUnmount(() => {
  if (refreshTimer) clearTimeout(refreshTimer);
});

watch(workspaceSlug, () => {
  overview.value = createDashboardOverview(
    dashboardHomeSource,
    workspaceSlug.value,
  );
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

    <div class="dashboard-main">
      <aside class="dashboard-rail" aria-label="오늘 우선 확인할 운영 항목">
        <EmergencyActionStrip
          :section="overview.sections.alerts"
          @retry="refreshDashboard"
        />

        <TodayTaskPanel
          :section="overview.sections.todayTasks"
          @retry="refreshDashboard"
        />

        <RoomStateSummary
          :section="overview.sections.roomStateSummary"
          @retry="refreshDashboard"
        />
      </aside>

      <div class="dashboard-primary">
        <ConfirmedInventoryChart
          :section="overview.sections.confirmedInventory"
          @retry="refreshDashboard"
        />

        <MoveActivityChart
          :section="overview.sections.activity"
          @retry="refreshDashboard"
        />
      </div>
    </div>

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
  width: min(100%, 1420px);
  gap: 12px;
  margin-inline: auto;
  color: var(--admin-charcoal);
}

.area-header {
  margin-bottom: 2px;
}

.area-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  overflow: hidden;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
}

.dashboard-main {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(320px, 2fr);
  grid-template-areas: "primary rail";
  align-items: start;
  gap: 12px;
}

.dashboard-primary {
  display: grid;
  grid-area: primary;
  min-width: 0;
  gap: 12px;
}

.dashboard-rail {
  display: grid;
  grid-area: rail;
  min-width: 0;
  gap: 12px;
}

.metric-skeleton {
  min-height: 98px;
  border-right: 1px solid var(--admin-border);
  background: linear-gradient(
    100deg,
    var(--admin-canvas) 25%,
    var(--admin-surface) 45%,
    var(--admin-canvas) 65%
  );
  background-size: 200% 100%;
  animation: skeleton 1.2s infinite;
}

.metric-skeleton:last-child {
  border-right: 0;
}

.metric-error {
  display: flex;
  min-height: 98px;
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
  justify-content: flex-start;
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
  .area-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .area-metrics > :nth-child(2n) {
    border-right: 0;
  }

  .area-metrics > :nth-child(-n + 2) {
    border-bottom: 1px solid var(--admin-border);
  }

  .dashboard-main {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "rail"
      "primary";
  }

  .dashboard-rail {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dashboard-rail > :last-child {
    grid-column: 1 / -1;
  }
}

@media (max-width: 760px) {
  .dashboard-home {
    gap: 14px;
  }

  .area-header {
    margin-bottom: 4px;
  }

  .area-metrics {
    grid-template-columns: minmax(0, 1fr);
  }

  .area-metrics > * {
    border-right: 0;
    border-bottom: 1px solid var(--admin-border);
  }

  .area-metrics > :last-child {
    border-bottom: 0;
  }

  .dashboard-rail {
    grid-template-columns: minmax(0, 1fr);
  }

  .dashboard-rail > :last-child {
    grid-column: auto;
  }
}
</style>
