<script setup lang="ts">
import {
  ArrowRight,
  BedDouble,
  Check,
  CircleAlert,
  ClipboardCheck,
  Clock3,
  CreditCard,
  DoorOpen,
  LoaderCircle,
  LogIn,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
} from "@lucide/vue";
import type { OperatorDashboardAdapter } from "~/adapters/operator/dashboard-adapter";
import type {
  OperatorPropertyAdapter,
  OperatorPropertySummary,
  OperatorRoom,
} from "~/adapters/operator/property-adapter";
import type { OperatorReservationAdapter } from "~/adapters/operator/reservation-adapter";
import type { OperatorReservationSummary } from "../../reservations/types";
import { operatorRoutes } from "~/routes/operator-routes";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import type { DashboardOverview } from "../types";
import { getDashboardMetricValues } from "../metric-values";
import { buildDashboardScheduleGroups } from "../schedule-groups";
import { createDashboardPreview } from "../mocks/dashboard-preview.mock";
import CashOverview from "./CashOverview.vue";
import type { OperationTask } from "../../operations/types";
import DashboardFinanceCard from "./DashboardFinanceCard.vue";
import DashboardScheduleGroups from "./DashboardScheduleGroups.vue";

const route = useRoute();
const router = useRouter();
const { open: openPropertyRegistration } = usePropertyRegistration();
const isMockDashboard = useRuntimeConfig().public.dataMode === "mock";
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { selectedPropertyId, replaceProperties, selectProperty } =
  useOperatorPropertyScope();
const { $dashboardAdapter, $operatorAdapter } = useNuxtApp() as unknown as {
  $dashboardAdapter?: OperatorDashboardAdapter;
  $operatorAdapter?: OperatorPropertyAdapter & OperatorReservationAdapter;
};
const properties = ref<OperatorPropertySummary[]>([]);
const propertyLoadState = ref<"loading" | "ready" | "error">("loading");
const propertyLoadError = ref("");
const handledExceptions = ref<string[]>([]);
const scheduleLoadState = ref<"loading" | "ready" | "error">("loading");
const scheduleLoadError = ref("");
const scheduleReservations = ref<OperatorReservationSummary[]>([]);
const scheduleRooms = ref<OperatorRoom[]>([]);
const operationsTasks = ref<OperationTask[] | null>();

function toSingleQueryValue(value: unknown) {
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
const selectedAsOf = computed(() =>
  toSingleQueryValue(route.query.as_of)
    ?? (isMockDashboard ? dateInSeoul(new Date().toISOString()) : undefined),
);

const dashboardPreview = computed(() => isMockDashboard
  ? createDashboardPreview(properties.value.filter((property) =>
      !selectedBuildingId.value || property.id === selectedBuildingId.value,
    ))
  : null,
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
  const now = new Date().toISOString();
  return {
    buildingId: selectedBuildingId.value ?? null,
    asOf: selectedAsOf.value ?? dateInSeoul(now),
    timezone: "Asia/Seoul",
    snapshotAt: now,
    generatedAt: now,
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

const overview = ref<DashboardOverview>(createPendingOverview());
let requestSequence = 0;
let propertyRequestSequence = 0;
let scheduleRequestSequence = 0;

async function loadSchedules() {
  if (propertyLoadState.value !== "ready" || !properties.value.length) return;
  const sequence = ++scheduleRequestSequence;
  const slug = workspaceSlug.value;
  const buildings = [...properties.value];
  scheduleLoadState.value = "loading";
  scheduleLoadError.value = "";
  scheduleReservations.value = [];
  scheduleRooms.value = [];

  if (isMockDashboard) {
    scheduleLoadState.value = "ready";
    return;
  }

  try {
    if (!$operatorAdapter) throw new Error("일정 데이터 연결을 초기화하지 못했습니다.");
    const adapter = $operatorAdapter;
    // 예약 목록에는 지점 ID가 없으므로 객실의 소속으로 범위를 확인합니다.
    // 일부 지점 조회 실패를 완전한 일정 목록처럼 표시하지 않습니다.
    const [reservations, roomsByBuilding] = await Promise.all([
      adapter.listReservations(slug, "ALL"),
      Promise.all(buildings.map((building) => adapter.listRooms(slug, building.id))),
    ]);
    if (sequence !== scheduleRequestSequence) return;
    scheduleReservations.value = [...reservations];
    scheduleRooms.value = roomsByBuilding.flat();
    scheduleLoadState.value = "ready";
  } catch (error) {
    if (sequence !== scheduleRequestSequence) return;
    scheduleLoadError.value = error instanceof Error
      ? error.message
      : "오늘 일정을 불러오지 못했습니다.";
    scheduleLoadState.value = "error";
  }
}

async function loadDashboard() {
  if (propertyLoadState.value !== "ready" || !properties.value.length) return;

  const sequence = ++requestSequence;
  scheduleRequestSequence += 1;
  scheduleLoadState.value = "loading";
  scheduleReservations.value = [];
  scheduleRooms.value = [];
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
    if (sequence !== requestSequence) return;
    overview.value = nextOverview;
    await loadSchedules();
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "대시보드 데이터를 불러오지 못했습니다.";
    if (sequence === requestSequence) {
      overview.value = createErrorOverview(overview.value, message);
      scheduleLoadState.value = "error";
      scheduleLoadError.value = message;
    }
  }
}

async function loadProperties() {
  const sequence = ++propertyRequestSequence;
  requestSequence += 1;
  scheduleRequestSequence += 1;
  propertyLoadState.value = "loading";
  propertyLoadError.value = "";
  properties.value = [];

  try {
    if (!$operatorAdapter) {
      throw new Error("지점 데이터 연결을 초기화하지 못했습니다.");
    }
    const loadedProperties = [
      ...(await $operatorAdapter.listProperties(workspaceSlug.value)),
    ];
    if (sequence !== propertyRequestSequence) return;

    properties.value = loadedProperties;
    replaceProperties(loadedProperties);
    const queryBuildingId = toSingleQueryValue(route.query.building_id);
    if (queryBuildingId && loadedProperties.some((property) => property.id === queryBuildingId)) {
      selectProperty(queryBuildingId);
    }
    propertyLoadState.value = "ready";

    if (loadedProperties.length) {
      overview.value = createPendingOverview();
      await loadDashboard();
    }
  } catch (error) {
    if (sequence !== propertyRequestSequence) return;
    propertyLoadError.value =
      error instanceof Error
        ? error.message
        : "지점 정보를 불러오지 못했습니다.";
    propertyLoadState.value = "error";
  }
}

onMounted(() => {
  void loadProperties();
});

watch(() => route.query.building_id, (value) => {
  const buildingId = toSingleQueryValue(value);
  if (buildingId && properties.value.some((property) => property.id === buildingId)) {
    selectProperty(buildingId);
  }
});

watch(selectedPropertyId, () => {
  if (propertyLoadState.value !== "ready") return;
  if (toSingleQueryValue(route.query.building_id) === selectedBuildingId.value) return;
  const query = { ...route.query };
  if (selectedBuildingId.value) query.building_id = selectedBuildingId.value;
  else delete query.building_id;
  void router.replace({ query });
}, { flush: "sync" });

watch([workspaceSlug, selectedBuildingId, selectedAsOf], (next, previous) => {
  if (next[0] !== previous[0]) {
    void loadProperties();
    return;
  }
  if (propertyLoadState.value !== "ready" || !properties.value.length) return;
  overview.value = createPendingOverview();
  void loadDashboard();
}, { flush: "sync" });

onBeforeUnmount(() => {
  requestSequence += 1;
  propertyRequestSequence += 1;
  scheduleRequestSequence += 1;
});

const dateLabel = computed(() =>
  new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${overview.value.asOf}T00:00:00Z`)),
);

const metrics = computed(() => {
  const values = getDashboardMetricValues(overview.value);

  return [
    { label: "오늘 입실", value: dashboardPreview.value?.groups[0]?.count ?? values.arrivals, tone: "blue", icon: LogIn },
    { label: "오늘 퇴실", value: dashboardPreview.value?.groups[1]?.count ?? values.departures, tone: "green", icon: DoorOpen },
    {
      label: "객실 점유율",
      value: values.occupancy,
      tone: "purple",
      icon: BedDouble,
    },
    {
      label: "확인 필요",
      value: isMockDashboard ? visibleExceptions.value.reduce((sum, item) => sum + item.count, 0) : values.alerts,
      tone: "danger",
      icon: CircleAlert,
    },
  ];
});

const exceptions = [
  {
    id: "reservation-approval",
    title: "예약 승인 대기",
    detail: "신규 요청을 확인해 주세요.",
    severity: "P1",
    count: 3,
    sla: "15분 초과",
    tone: "danger",
    icon: ClipboardCheck,
  },
  {
    id: "payment-review",
    title: "결제 확인 필요",
    detail: "입금 정보 매칭이 필요합니다.",
    severity: "P2",
    count: 2,
    sla: "30분 초과",
    tone: "warning",
    icon: CreditCard,
  },
  {
    id: "cleaning-delay",
    title: "청소 완료 지연",
    detail: "예정 시간을 지난 작업입니다.",
    severity: "P2",
    count: 2,
    sla: "45분 초과",
    tone: "warning",
    icon: Sparkles,
  },
];

const visibleExceptions = computed(() =>
  exceptions.filter((item) => !handledExceptions.value.includes(item.id)),
);

const scopeLabel = computed(() => {
  if (!selectedBuildingId.value) return "전체 지점";
  return properties.value.find((property) => property.id === selectedBuildingId.value)?.name
    ?? "선택 지점";
});

const scheduleDateLabel = computed(() => {
  const date = new Date(`${overview.value.asOf}T12:00:00Z`);
  if (!Number.isFinite(date.getTime())) return "기준일 확인 필요";
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long", day: "numeric", weekday: "long", timeZone: "UTC",
  }).format(date);
});

const calendarQuery = computed(() => ({
  view: "calendar",
  date: overview.value.asOf,
  ...(selectedBuildingId.value ? { building_id: selectedBuildingId.value } : {}),
}));

const allScheduleRoute = computed(() => ({
  path: operatorRoutes.rooms(workspaceSlug.value),
  query: calendarQuery.value,
}));

const scheduleGroupLinks = computed(() => ({
  // 객실 대표 상태로 필터링하면 같은 날 입퇴실하는 예약이 숨겨질 수 있습니다.
  arrival: allScheduleRoute.value,
  departure: allScheduleRoute.value,
    cleaning: operatorRoutes.exceptions(workspaceSlug.value),
}));

const reportRoute = computed(() => ({
  path: operatorRoutes.analysis(workspaceSlug.value),
  query: {
    as_of: overview.value.asOf,
    ...(selectedBuildingId.value ? { building_id: selectedBuildingId.value } : {}),
  },
}));

const scheduleGroups = computed(() => dashboardPreview.value?.groups ?? buildDashboardScheduleGroups({
  workspaceSlug: workspaceSlug.value,
  asOf: overview.value.asOf,
  reservations: scheduleReservations.value,
  rooms: scheduleRooms.value,
  tasks: operationsTasks.value,
  buildingId: selectedBuildingId.value,
}));

function handleException(id: string) {
  handledExceptions.value = [...handledExceptions.value, id];
}
</script>

<template>
  <div
    class="dashboard-home"
    :class="{ 'dashboard-home--onboarding': propertyLoadState === 'ready' && !properties.length }"
  >
    <section v-if="propertyLoadState === 'loading'" class="home-status-card" aria-live="polite">
      <LoaderCircle class="spin" :size="22" aria-hidden="true" />
      <div>
        <strong>운영 홈을 준비하고 있습니다.</strong>
        <span>등록된 지점을 확인하고 있어요.</span>
      </div>
    </section>

    <section v-else-if="propertyLoadState === 'error'" class="home-status-card error-state" role="alert">
      <CircleAlert :size="22" aria-hidden="true" />
      <div>
        <strong>지점 정보를 불러오지 못했습니다.</strong>
        <span>{{ propertyLoadError }}</span>
      </div>
      <button type="button" @click="loadProperties">
        <RefreshCw :size="15" aria-hidden="true" />
        다시 시도
      </button>
    </section>

    <section
      v-else-if="!properties.length"
      class="onboarding-stage"
      aria-labelledby="first-property-title"
      aria-describedby="first-property-description"
    >
      <div class="onboarding-copy">

        <h1 id="first-property-title">
          <span>첫 지점을 등록하고</span>
          <span>운영 준비를 시작하세요</span>
        </h1>
        <p id="first-property-description">
          지점명과 주소만 입력하면 지점이 생성됩니다.<br />
          판매 상품과 객실, 요금은 다음 단계에서 설정할 수 있어요.
        </p>
        <div class="onboarding-meta" aria-label="지점 등록 안내">
          <span><ClipboardCheck :size="16" aria-hidden="true" />필수 항목 2개</span>
          <span><Clock3 :size="16" aria-hidden="true" />약 2분</span>
          <span><Pencil :size="16" aria-hidden="true" />나중에 수정 가능</span>
        </div>
        <button type="button" class="onboarding-action" @click="openPropertyRegistration('first')">
          지점 정보 입력하기
          <ArrowRight :size="17" aria-hidden="true" />
        </button>
      </div>

      <ol class="onboarding-steps" aria-label="운영 시작 단계">
        <li class="active" aria-current="step">
          <span>1</span>
          <div><strong>지점 정보 등록</strong><small>지점명과 주소를 입력해요.</small></div>
        </li>
        <li>
          <span>2</span>
          <div><strong>객실 설정</strong><small>지점을 만든 뒤 객실과 요금을 설정해요.</small></div>
        </li>
        <li>
          <span><Check :size="15" aria-hidden="true" /></span>
          <div><strong>운영 시작</strong><small>예약과 객실 운영을 시작해요.</small></div>
        </li>
      </ol>
    </section>

    <template v-else>
    <header class="dashboard-header">
      <div>

        <h1>운영 홈</h1>
        <p><span class="scope-label">{{ scopeLabel }}</span><span>오늘 운영 현황과 우선 처리 업무입니다.</span></p>
      </div>
      <div class="header-actions">
        <span class="date-label">{{ dateLabel }}</span>
        <NuxtLink :to="operatorRoutes.reservationNew(workspaceSlug)" class="reservation-action">
          <Plus :size="17" aria-hidden="true" />
          예약 등록
        </NuxtLink>
      </div>
    </header>

    <CashOverview v-if="!isMockDashboard" :key="workspaceSlug" :slug="workspaceSlug" :building-id="selectedBuildingId" :properties="properties" :as-of="overview.asOf" @tasks="operationsTasks = $event" />
    <section class="metrics-grid" aria-label="오늘의 운영 지표">
      <article v-for="metric in metrics" :key="metric.label" class="metric-card" :data-tone="metric.tone">

        <span><small>{{ metric.label }}</small><strong>{{ metric.value }}</strong></span>
      </article>
    </section>

    <div v-if="isMockDashboard" class="dashboard-grid">
      <DashboardFinanceCard
        :as-of="overview.asOf"
        :scope-label="scopeLabel"
        :report-to="reportRoute"
        :summary="dashboardPreview?.summary"
        :status="dashboardPreview ? 'ready' : 'unavailable'"
        :is-mock="isMockDashboard"
      />

      <section class="exception-card" aria-labelledby="exception-preview-title">
        <header>
          <div><h2 id="exception-preview-title">예외·할 일</h2><p>우선 확인이 필요한 운영 업무입니다.</p></div>
          <NuxtLink :to="operatorRoutes.exceptions(workspaceSlug)">전체 보기</NuxtLink>
        </header>

        <div v-if="visibleExceptions.length" class="exception-list">
          <article v-for="item in visibleExceptions" :key="item.id" class="exception-row" :data-tone="item.tone">

            <span class="exception-copy"><strong>{{ item.title }}</strong><small>{{ item.detail }}</small></span>
            <b class="severity">{{ item.severity }}</b>
            <span class="count">{{ item.count }}건</span>
            <span class="sla">{{ item.sla }}</span>
            <button type="button" @click="handleException(item.id)">확인</button>
          </article>
        </div>
        <div v-else class="exception-clear">
          <ClipboardCheck :size="24" aria-hidden="true" />
          <strong>현재 확인할 예외가 없습니다.</strong>
          <button type="button" @click="handledExceptions = []">목록 다시 보기</button>
        </div>
      </section>
    </div>

    <DashboardScheduleGroups
      :status="scheduleLoadState"
      :groups="scheduleGroups"
      :date-label="scheduleDateLabel"
      :all-schedule-to="allScheduleRoute"
      :group-links="scheduleGroupLinks"
      :error-message="scheduleLoadError"
      :is-mock="isMockDashboard"
      @retry="loadDashboard"
    />
    </template>
  </div>
</template>

<style scoped src="../../../../assets/css/operator-workspace/home.css"></style>
