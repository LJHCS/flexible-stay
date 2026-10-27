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
import DashboardFinanceCard from "./DashboardFinanceCard.vue";
import DashboardScheduleGroups from "./DashboardScheduleGroups.vue";

const route = useRoute();
const router = useRouter();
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
      value: values.alerts,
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
        <span class="onboarding-eyebrow">운영 준비 · 1단계</span>
        <h1 id="first-property-title">
          <span>첫 지점을 등록하고</span>
          <span>운영 준비를 시작하세요</span>
        </h1>
        <p id="first-property-description">
          지점명과 주소만 입력하면 지점이 생성됩니다.<br />
          판매 상품과 객실, 요금은 다음 단계에서 설정할 수 있어요.
        </p>
        <div class="onboarding-meta" aria-label="지점 등록 안내">
          <span><ClipboardCheck :size="16" aria-hidden="true" />필수 항목 3개</span>
          <span><Clock3 :size="16" aria-hidden="true" />약 2분</span>
          <span><Pencil :size="16" aria-hidden="true" />나중에 수정 가능</span>
        </div>
        <NuxtLink
          :to="{ path: operatorRoutes.buildingNew(workspaceSlug), query: { source: 'first' } }"
          class="onboarding-action"
        >
          지점 정보 입력하기
          <ArrowRight :size="17" aria-hidden="true" />
        </NuxtLink>
      </div>

      <ol class="onboarding-steps" aria-label="운영 시작 단계">
        <li class="active" aria-current="step">
          <span>1</span>
          <div><strong>지점 정보 등록</strong><small>지점명과 주소를 입력해요.</small></div>
        </li>
        <li>
          <span>2</span>
          <div><strong>객실 설정</strong><small>지금 등록하거나 나중에 추가할 수 있어요.</small></div>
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
        <span class="scope-label">{{ scopeLabel }}</span>
        <h1>운영 홈</h1>
        <p>{{ scopeLabel }}의 오늘 운영 현황과 우선 처리 업무입니다.</p>
      </div>
      <div class="header-actions">
        <span class="date-label">{{ dateLabel }}</span>
        <NuxtLink :to="operatorRoutes.reservationNew(workspaceSlug)" class="reservation-action">
          <Plus :size="17" aria-hidden="true" />
          예약 등록
        </NuxtLink>
      </div>
    </header>

    <section class="metrics-grid" aria-label="오늘의 운영 지표">
      <article v-for="metric in metrics" :key="metric.label" class="metric-card" :data-tone="metric.tone">
        <span class="metric-icon" aria-hidden="true"><component :is="metric.icon" :size="25" /></span>
        <span><small>{{ metric.label }}</small><strong>{{ metric.value }}</strong></span>
      </article>
    </section>

    <div class="dashboard-grid">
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
            <span class="exception-icon" aria-hidden="true"><component :is="item.icon" :size="18" /></span>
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

<style scoped>
.dashboard-home { display: grid; width: min(100%, 1440px); gap: 17px; margin-inline: auto; color: #24324b; }
.dashboard-home--onboarding { width: 100%; max-width: none; min-height: calc(100vh - 75px); }
.home-status-card { display: flex; min-height: 140px; align-items: center; gap: 13px; padding: 22px; border: 1px solid #e0e6ed; border-radius: 15px; color: #1769e0; background: #fff; box-shadow: 0 6px 24px rgb(18 43 79 / 3%); }
.home-status-card > div { display: grid; flex: 1; gap: 5px; }
.home-status-card strong { color: #10203d; font-size: 14px; }
.home-status-card span { color: #768296; font-size: 11px; }
.home-status-card button { display: inline-flex; min-height: 38px; align-items: center; gap: 7px; padding: 0 12px; border: 1px solid #dfe5ed; border-radius: 9px; color: #45536a; background: #fff; font: inherit; font-size: 10px; font-weight: 750; cursor: pointer; }
.home-status-card button:hover { border-color: #b7c8e4; color: #1769e0; background: #f5f8fd; }
.home-status-card.error-state { border-color: #efc9c4; color: #c33e35; background: #fff9f8; }
.spin { animation: spin 0.9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.onboarding-stage { display: grid; width: 100%; min-height: calc(100vh - 75px); grid-template-columns: minmax(0, 620px) minmax(320px, 400px); align-items: center; justify-content: center; gap: clamp(64px, 7vw, 112px); padding: 56px clamp(24px, 4vw, 64px); box-sizing: border-box; }
.onboarding-copy { display: grid; justify-items: start; }
.onboarding-eyebrow { margin-bottom: 24px; color: #1769e0; font-size: 12px; font-weight: 800; letter-spacing: -.01em; }
.onboarding-copy h1 { max-width: 620px; margin: 0; color: #10203d; font-size: clamp(36px, 3.2vw, 48px); font-weight: 780; line-height: 1.28; letter-spacing: -.045em; }
.onboarding-copy h1 span { display: block; }
.onboarding-copy p { max-width: 620px; margin: 24px 0 0; color: #68768b; font-size: 15px; line-height: 1.8; }
.onboarding-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 18px; margin-top: 31px; color: #66758c; font-size: 13px; }
.onboarding-meta span { display: inline-flex; align-items: center; gap: 7px; white-space: nowrap; }
.onboarding-action { display: inline-flex; min-width: 230px; min-height: 60px; align-items: center; justify-content: space-between; gap: 12px; margin-top: 36px; padding: 0 24px; border-radius: 9px; box-sizing: border-box; color: #fff; background: #1769e0; font-size: 15px; font-weight: 780; text-decoration: none; box-shadow: 0 10px 22px rgb(23 105 224 / 20%); transition: background-color .18s ease, box-shadow .18s ease, transform .18s ease; }
.onboarding-action:hover { background: #125bbf; box-shadow: 0 12px 26px rgb(23 105 224 / 24%); transform: translateY(-1px); }
.onboarding-action:focus-visible { outline: 3px solid rgb(23 105 224 / 24%); outline-offset: 3px; }
.onboarding-steps { display: grid; width: 100%; min-height: 355px; align-content: center; gap: 0; margin: 0; padding: 30px; border: 1px solid #e1e7ef; border-radius: 15px; box-sizing: border-box; background: #fff; list-style: none; box-shadow: 0 8px 26px rgb(18 43 79 / 4%); }
.onboarding-steps li { position: relative; display: grid; min-height: 98px; grid-template-columns: 38px minmax(0, 1fr); align-items: center; gap: 15px; color: #8a95a7; }
.onboarding-steps li:not(:last-child)::after { position: absolute; top: calc(50% + 19px); left: 18px; width: 1px; height: 60px; background: #dfe5ed; content: ""; }
.onboarding-steps li > span { display: grid; width: 38px; height: 38px; place-items: center; border: 1px solid #dfe5ed; border-radius: 50%; color: #758196; background: #fff; font-size: 11px; font-weight: 800; }
.onboarding-steps li.active > span { border-color: #1769e0; color: #fff; background: #1769e0; box-shadow: 0 6px 16px rgb(23 105 224 / 18%); }
.onboarding-steps li > div { display: grid; gap: 5px; }
.onboarding-steps strong { color: #32415a; font-size: 12px; }
.onboarding-steps li.active strong { color: #1769e0; }
.onboarding-steps small { color: #8a95a7; font-size: 10px; line-height: 1.5; }
.dashboard-header { display: flex; min-height: 72px; align-items: flex-end; justify-content: space-between; gap: 24px; }
.scope-label { display: block; margin-bottom: 3px; color: #1769e0; font-size: 9px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
h1 { margin: 0; color: #10203d; font-size: clamp(28px, 3vw, 34px); font-weight: 780; letter-spacing: -.045em; }
.dashboard-header p { margin: 6px 0 0; color: #768296; font-size: 12px; }
.header-actions { display: flex; align-items: center; gap: 13px; }
.date-label { color: #25344d; font-size: 12px; font-weight: 650; white-space: nowrap; }
.reservation-action { display: inline-flex; min-height: 44px; align-items: center; gap: 7px; padding: 0 15px; border-radius: 10px; color: #fff; background: #1769e0; font-size: 11px; font-weight: 750; text-decoration: none; box-shadow: 0 8px 18px rgb(23 105 224 / 18%); }
.reservation-action:hover { background: #125bbf; }

.metrics-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.metric-card { display: flex; min-height: 116px; align-items: center; gap: 17px; padding: 16px 19px; border: 1px solid #e0e6ed; border-radius: 15px; background: #fff; box-shadow: 0 6px 24px rgb(18 43 79 / 3%); }
.metric-icon { display: grid; width: 54px; height: 54px; flex: 0 0 auto; place-items: center; border-radius: 50%; color: #1769e0; background: #eaf2ff; }
.metric-card small,
.metric-card strong { display: block; }
.metric-card small { color: #536078; font-size: 11px; }
.metric-card strong { margin-top: 6px; color: #10203d; font-size: 28px; line-height: 1; letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
.metric-card[data-tone="green"] .metric-icon { color: #17814d; background: #e8f7ef; }
.metric-card[data-tone="purple"] .metric-icon { color: #6c42c9; background: #f0eafd; }
.metric-card[data-tone="danger"] .metric-icon { color: #d73c32; background: #fff0e9; }
.metric-card[data-tone="danger"] strong { color: #d73c32; }

.dashboard-grid { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(460px, 1fr); gap: 14px; }
.exception-card { min-width: 0; border: 1px solid #e0e6ed; border-radius: 15px; background: #fff; box-shadow: 0 6px 24px rgb(18 43 79 / 3%); }
.exception-card { padding: 20px; }
.exception-card > header { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; }
.exception-card h2 { margin: 0; color: #13223e; font-size: 17px; letter-spacing: -.02em; }
.exception-card header p { margin: 5px 0 0; color: #8792a4; font-size: 10px; }
.exception-card header a { min-height: 32px; padding: 0 10px; border: 1px solid #dfe5ed; border-radius: 8px; color: #5d6a7e; font-size: 9px; font-weight: 700; line-height: 32px; text-decoration: none; white-space: nowrap; }
.exception-list { display: grid; margin-top: 17px; border: 1px solid #e3e8ef; border-radius: 12px; }
.exception-row { display: grid; min-height: 66px; grid-template-columns: 38px minmax(120px, 1fr) 35px 36px 64px 48px; align-items: center; gap: 9px; padding: 8px 10px; border-bottom: 1px solid #e7ebf0; }
.exception-row:last-child { border-bottom: 0; }
.exception-icon { display: grid; width: 36px; height: 36px; place-items: center; border-radius: 50%; color: #df4239; background: #ffeae7; }
.exception-row[data-tone="warning"] .exception-icon { color: #dd7d10; background: #fff0dd; }
.exception-copy { min-width: 0; }
.exception-copy strong,
.exception-copy small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.exception-copy strong { color: #27344c; font-size: 11px; }
.exception-copy small { margin-top: 3px; color: #8994a5; font-size: 8px; }
.severity { display: grid; min-width: 34px; height: 24px; place-items: center; border-radius: 6px; color: #fff; background: #e53935; font-size: 9px; }
.exception-row[data-tone="warning"] .severity { background: #f08a18; }
.count,
.sla { color: #56647a; font-size: 9px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.exception-row > button { min-height: 32px; padding: 0 9px; border: 1px solid #1769e0; border-radius: 8px; color: #1769e0; background: #fff; font-size: 9px; font-weight: 750; }
.exception-row > button:hover { color: #fff; background: #1769e0; }
.exception-clear { display: grid; min-height: 210px; place-items: center; align-content: center; gap: 9px; color: #4f9a77; text-align: center; }
.exception-clear strong { color: #405169; font-size: 11px; }
.exception-clear button { border: 0; color: #1769e0; background: transparent; font-size: 9px; font-weight: 700; }

@media (max-width: 1260px) {
  .dashboard-grid { grid-template-columns: 1fr; }
}

@media (max-width: 1020px) {
  .dashboard-home--onboarding,
  .onboarding-stage { min-height: auto; }
  .onboarding-stage { width: min(100%, 720px); grid-template-columns: 1fr; gap: 42px; margin-inline: auto; padding-block: 56px; }
  .metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 680px) {
  .home-status-card { align-items: flex-start; flex-direction: column; }
  .home-status-card button { width: 100%; justify-content: center; }
  .onboarding-stage { padding: 36px 6px 48px; }
  .onboarding-eyebrow { margin-bottom: 16px; }
  .onboarding-copy h1 { font-size: clamp(31px, 10vw, 40px); }
  .onboarding-copy p br { display: none; }
  .onboarding-meta { gap: 12px 16px; margin-top: 24px; font-size: 12px; }
  .onboarding-action { width: 100%; box-sizing: border-box; justify-content: center; }
  .onboarding-steps { width: 100%; box-sizing: border-box; padding: 20px; }
  .dashboard-header { align-items: flex-start; flex-direction: column; }
  .header-actions { width: 100%; justify-content: space-between; }
  .metrics-grid { grid-template-columns: 1fr; }
  .metric-card { min-height: 94px; }
  .exception-row { grid-template-columns: 36px minmax(0, 1fr) 34px 44px; }
  .exception-row .count,
  .exception-row .sla { display: none; }
}
</style>
