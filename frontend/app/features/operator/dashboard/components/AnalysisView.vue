<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { OperatorDashboardAdapter } from "~/adapters/operator/dashboard-adapter";
import type {
  OperatorPropertyAdapter,
  OperatorPropertySummary,
} from "~/adapters/operator/property-adapter";
import { operatorRoutes } from "~/routes/operator-routes";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import type {
  DashboardActivityPoint,
  DashboardConfirmedInventoryPoint,
  DashboardSection,
} from "../types";
import ConfirmedInventoryChart from "./ConfirmedInventoryChart.vue";
import MoveActivityChart from "./MoveActivityChart.vue";
import MonthlyReport from "./MonthlyReport.vue";

const route = useRoute();
const router = useRouter();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { selectedPropertyId, replaceProperties, selectProperty } = useOperatorPropertyScope();
const { $dashboardAdapter, $operatorAdapter } = useNuxtApp() as unknown as {
  $dashboardAdapter?: OperatorDashboardAdapter;
  $operatorAdapter?: OperatorPropertyAdapter;
};

const properties = ref<OperatorPropertySummary[]>([]);
const propertyLoadState = ref<"loading" | "ready" | "error">("loading");
const propertyLoadError = ref("");
const inventory = ref<DashboardSection<DashboardConfirmedInventoryPoint[]>>({
  status: "loading",
});
const activity = ref<DashboardSection<DashboardActivityPoint[]>>({
  status: "loading",
});

function queryValue(value: unknown) {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" && candidate.trim()
    ? candidate.trim()
    : undefined;
}

const selectedBuildingId = computed(() =>
  selectedPropertyId.value === "all"
    ? undefined
    : selectedPropertyId.value,
);
const selectedAsOf = computed(() => queryValue(route.query.as_of));
const reportAsOf = ref<string | undefined>(selectedAsOf.value);
const scopeLabel = computed(() => {
  if (!selectedBuildingId.value) return "전체 지점";
  return (
    properties.value.find((property) => property.id === selectedBuildingId.value)
      ?.name ?? "선택 지점"
  );
});
const homeLocation = computed(() => ({
  path: operatorRoutes.dashboard(workspaceSlug.value),
  query: {
    ...(selectedBuildingId.value
      ? { building_id: selectedBuildingId.value }
      : {}),
    ...(reportAsOf.value ? { as_of: reportAsOf.value } : {}),
  },
}));

let reportRequest = 0;
let propertyRequest = 0;

function resetReport() {
  inventory.value = { status: "loading" };
  activity.value = { status: "loading" };
  reportAsOf.value = selectedAsOf.value;
}

async function loadReport() {
  if (propertyLoadState.value !== "ready" || !properties.value.length) return;

  const request = ++reportRequest;
  resetReport();
  try {
    if (!$dashboardAdapter) {
      throw new Error("운영 데이터를 불러올 수 없습니다.");
    }
    const overview = await $dashboardAdapter.getOverview(workspaceSlug.value, {
      buildingId: selectedBuildingId.value,
      asOf: selectedAsOf.value,
    });
    // 지점이나 기준일을 바꾼 뒤 도착한 이전 응답은 화면에 반영하지 않습니다.
    if (request !== reportRequest) return;
    inventory.value = overview.sections.confirmedInventory;
    activity.value = overview.sections.activity;
    reportAsOf.value = overview.asOf;
  } catch (error) {
    if (request !== reportRequest) return;
    const message =
      error instanceof Error ? error.message : "운영 데이터를 불러오지 못했습니다.";
    const errorSection = {
      status: "error" as const,
      errorCode: "ANALYSIS_REQUEST_FAILED",
      message,
    };
    inventory.value = errorSection;
    activity.value = errorSection;
  }
}

async function loadProperties() {
  const request = ++propertyRequest;
  reportRequest += 1;
  propertyLoadState.value = "loading";
  propertyLoadError.value = "";
  properties.value = [];
  resetReport();

  try {
    if (!$operatorAdapter) {
      throw new Error("지점 정보를 불러올 수 없습니다.");
    }
    const loaded = await $operatorAdapter.listProperties(workspaceSlug.value);
    if (request !== propertyRequest) return;
    properties.value = [...loaded];
    replaceProperties(loaded);
    const requestedBuilding = queryValue(route.query.building_id);
    if (requestedBuilding && loaded.some((property) => property.id === requestedBuilding)) {
      selectProperty(requestedBuilding);
    }
    propertyLoadState.value = "ready";
    await loadReport();
  } catch (error) {
    if (request !== propertyRequest) return;
    propertyLoadState.value = "error";
    propertyLoadError.value =
      error instanceof Error ? error.message : "지점 정보를 불러오지 못했습니다.";
  }
}

onMounted(() => void loadProperties());
watch(() => queryValue(route.query.building_id), (buildingId) => {
  if (route.path !== operatorRoutes.analysis(workspaceSlug.value) || propertyLoadState.value !== "ready") return;
  if (!buildingId) selectProperty("all");
  else if (properties.value.some((property) => property.id === buildingId)) selectProperty(buildingId);
});
watch([workspaceSlug, selectedBuildingId, selectedAsOf], (next, previous) => {
  if (route.path !== operatorRoutes.analysis(workspaceSlug.value)) return;
  if (next[0] !== previous[0]) {
    void loadProperties();
    return;
  }
  if (propertyLoadState.value !== "ready") return;
  if (next[1] !== previous[1] && queryValue(route.query.building_id) !== selectedBuildingId.value) {
    const query = { ...route.query };
    if (selectedBuildingId.value) query.building_id = selectedBuildingId.value;
    else delete query.building_id;
    void router.replace({ path: route.path, query });
  }
  void loadReport();
}, { flush: "sync" });
onBeforeUnmount(() => {
  reportRequest += 1;
  propertyRequest += 1;
});
</script>

<template>
  <div class="analysis-view">
    <header class="analysis-heading">
      <div>
        <h1>분석·보고서</h1>
        <p>선택한 지점의 월별 수납과 지급, 객실 재고와 입퇴실 일정을 확인합니다.</p>
      </div>
      <NuxtLink class="home-link" :to="homeLocation">운영 홈으로</NuxtLink>
    </header>

    <div v-if="propertyLoadState === 'loading'" class="analysis-status" role="status">
      지점 정보를 불러오는 중입니다.
    </div>
    <div v-else-if="propertyLoadState === 'error'" class="analysis-status" role="alert">
      <p>{{ propertyLoadError }}</p>
      <button type="button" @click="loadProperties">다시 시도</button>
    </div>
    <section v-else-if="!properties.length" class="analysis-status">
      <h2>등록된 지점이 없습니다.</h2>
      <p>지점을 등록하면 운영 데이터를 확인할 수 있습니다.</p>
      <NuxtLink :to="operatorRoutes.buildingNew(workspaceSlug)">지점 등록</NuxtLink>
    </section>
    <template v-else>
      <dl class="analysis-scope" aria-label="보고서 조회 범위">
        <div><dt>조회 지점</dt><dd>{{ scopeLabel }}</dd></div>
        <div><dt>기준일</dt><dd>{{ reportAsOf ?? (inventory.status === 'error' ? '조회 실패' : '확인 중') }}</dd></div>
      </dl>

      <div v-if="!reportAsOf && inventory.status === 'error'" class="analysis-status" role="alert">
        월별 보고서의 기준일을 가져오지 못했습니다.
        <button type="button" @click="loadReport">다시 시도</button>
      </div>
      <MonthlyReport v-else :slug="workspaceSlug" :building-id="selectedBuildingId" :as-of="reportAsOf" />

      <ConfirmedInventoryChart
        :key="`inventory-${workspaceSlug}-${selectedBuildingId ?? 'all'}-${selectedAsOf ?? 'today'}`"
        :section="inventory"
        :building-id="selectedBuildingId"
        @retry="loadReport"
      />
      <MoveActivityChart
        :section="activity"
        :building-id="selectedBuildingId"
        @retry="loadReport"
      />
    </template>
  </div>
</template>

<style scoped>
.analysis-view {
  --analysis-ink: #10203d;
  --analysis-muted: #68768b;
  --analysis-accent: #1769e0;
  --analysis-border: #e0e6ed;
  --analysis-surface: #ffffff;
  --analysis-warm: #fcfbf8;
  display: grid;
  width: min(100%, 1440px);
  gap: 20px;
  margin-inline: auto;
  color: var(--analysis-ink);
}
.analysis-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}
.analysis-heading h1 {
  margin: 0;
  font-size: clamp(28px, 3vw, 34px);
  letter-spacing: -.04em;
}
.analysis-heading p {
  margin: 8px 0 0;
  color: var(--analysis-muted);
  font-size: 14px;
  line-height: 1.6;
}
.home-link,
.analysis-status a,
.analysis-status button {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  padding: 0 14px;
  border: 1px solid var(--analysis-border);
  border-radius: 8px;
  color: var(--analysis-accent);
  background: var(--analysis-surface);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
.home-link:hover,
.analysis-status a:hover,
.analysis-status button:hover { border-color: var(--analysis-accent); }
.analysis-view :is(a, button):focus-visible {
  outline: 2px solid var(--analysis-accent);
  outline-offset: 3px;
}
.analysis-scope {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 32px;
  margin: 0;
  padding: 16px 0;
  border-block: 1px solid var(--analysis-border);
  font-size: 13px;
}
.analysis-scope div { display: flex; gap: 10px; }
.analysis-scope dt { color: var(--analysis-muted); }
.analysis-scope dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
.financial-pending,
.analysis-status {
  min-width: 0;
  padding: 24px;
  border: 1px solid var(--analysis-border);
  border-radius: 12px;
  background: var(--analysis-warm);
}
.financial-pending h2,
.analysis-status h2 { margin: 0; font-size: 17px; }
.financial-pending p,
.analysis-status p { margin: 8px 0 0; color: var(--analysis-muted); font-size: 14px; line-height: 1.6; }
.analysis-status :is(a, button) { margin-top: 16px; }
@media (max-width: 680px) {
  .analysis-heading { align-items: flex-start; flex-direction: column; gap: 14px; }
  .financial-pending,
  .analysis-status { padding: 20px; }
}
</style>
