<script setup lang="ts">
import { Database, RotateCcw } from "@lucide/vue";
import type { OperatorDashboardAdapter } from "~/adapters/operator/dashboard-adapter";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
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

const route = useRoute();
const config = useRuntimeConfig();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $dashboardAdapter } = useNuxtApp() as unknown as {
  $dashboardAdapter?: OperatorDashboardAdapter;
};
const isMockMode = String(config.public.dataMode) !== "api";
const pendingSnapshotAt = useState(
  "operator-dashboard-pending-snapshot-at",
  () => new Date().toISOString(),
);

function toSingleQueryValue(value: unknown) {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" && candidate.trim()
    ? candidate.trim()
    : undefined;
}

const selectedBuildingId = computed(() =>
  toSingleQueryValue(route.query.building_id),
);
const selectedAsOf = computed(() =>
  toSingleQueryValue(route.query.as_of),
);

function dateInSeoul(value: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Seoul",
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function createPendingOverview(): DashboardOverview {
  return {
    buildingId: selectedBuildingId.value ?? null,
    asOf: selectedAsOf.value ?? dateInSeoul(pendingSnapshotAt.value),
    timezone: "Asia/Seoul",
    snapshotAt: pendingSnapshotAt.value,
    generatedAt: pendingSnapshotAt.value,
    dataVersion: "pending",
    sections: {
      alerts: { status: "loading" },
      todayTasks: { status: "loading" },
      metrics: { status: "loading" },
      confirmedInventory: { status: "loading" },
      activity: { status: "loading" },
      roomStateSummary: { status: "loading" },
    },
  };
}

function createErrorOverview(
  current: DashboardOverview,
  message: string,
): DashboardOverview {
  const errorSection = () => ({
    status: "error" as const,
    errorCode: "DASHBOARD_REQUEST_FAILED",
    message,
  });
  return {
    ...current,
    sections: {
      alerts: errorSection(),
      todayTasks: errorSection(),
      metrics: errorSection(),
      confirmedInventory: errorSection(),
      activity: errorSection(),
      roomStateSummary: errorSection(),
    },
  };
}

function requestErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "대시보드 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
}

const overview = ref<DashboardOverview>(createPendingOverview());
const isRefreshing = ref(false);
let requestSequence = 0;

const metrics = computed<DashboardMetric[]>(() =>
  overview.value.sections.metrics.status === "ok"
    ? overview.value.sections.metrics.data
    : [],
);
const showDataNotice = computed(
  () => overview.value.sections.metrics.status === "ok",
);

async function loadDashboard(showLoading: boolean) {
  const sequence = ++requestSequence;
  isRefreshing.value = true;
  if (showLoading) overview.value = createPendingOverview();

  try {
    if (!$dashboardAdapter) {
      throw new Error("대시보드 데이터 연결을 초기화하지 못했습니다.");
    }
    const nextOverview = await $dashboardAdapter.getOverview(
      workspaceSlug.value,
      {
        buildingId: selectedBuildingId.value,
        asOf: selectedAsOf.value,
      },
    );
    if (sequence === requestSequence) overview.value = nextOverview;
  } catch (error) {
    if (sequence === requestSequence) {
      overview.value = createErrorOverview(
        overview.value,
        requestErrorMessage(error),
      );
    }
  } finally {
    if (sequence === requestSequence) isRefreshing.value = false;
  }
}

function refreshDashboard() {
  if (isRefreshing.value) return;
  void loadDashboard(false);
}

onMounted(() => {
  void loadDashboard(true);
});

onBeforeUnmount(() => {
  requestSequence += 1;
});

watch([workspaceSlug, selectedBuildingId, selectedAsOf], () => {
  void loadDashboard(true);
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

    <footer
      v-if="showDataNotice"
      class="area-notice data-notice"
      :data-source="isMockMode ? 'mock' : 'api'"
    >
      <Database :size="15" aria-hidden="true" />
      <span>
        {{ isMockMode ? "개발용 Mock 스냅샷" : "API 집계 스냅샷" }} ·
        기준일 {{ overview.asOf }} ·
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

.data-notice {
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

.data-notice[data-source="api"] {
  border-style: solid;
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
