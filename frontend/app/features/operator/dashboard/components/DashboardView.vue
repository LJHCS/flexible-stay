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
import type { Component } from "vue";
import type { OperatorDashboardAdapter } from "~/adapters/operator/dashboard-adapter";
import type {
  OperatorPropertyAdapter,
  OperatorPropertySummary,
} from "~/adapters/operator/property-adapter";
import { operatorRoutes } from "~/routes/operator-routes";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import type { DashboardMetric, DashboardOverview } from "../types";
import DashboardOperationsChart from "./DashboardOperationsChart.vue";

type ScheduleTab = "arrival" | "departure" | "cleaning";

const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { selectedProperty, selectedPropertyId, replaceProperties } =
  useOperatorPropertyScope();
const { $dashboardAdapter, $operatorAdapter } = useNuxtApp() as unknown as {
  $dashboardAdapter?: OperatorDashboardAdapter;
  $operatorAdapter?: OperatorPropertyAdapter;
};
const properties = ref<OperatorPropertySummary[]>([]);
const propertyLoadState = ref<"loading" | "ready" | "error">("loading");
const propertyLoadError = ref("");
const chartRange = ref(7);
const activeScheduleTab = ref<ScheduleTab>("arrival");
const handledExceptions = ref<string[]>([]);

function toSingleQueryValue(value: unknown) {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" && candidate.trim()
    ? candidate.trim()
    : undefined;
}

const selectedBuildingId = computed(() =>
  selectedPropertyId.value === "all"
    ? toSingleQueryValue(route.query.building_id)
    : selectedPropertyId.value,
);
const selectedAsOf = computed(() => toSingleQueryValue(route.query.as_of));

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

async function loadDashboard() {
  if (propertyLoadState.value !== "ready" || !properties.value.length) return;

  const sequence = ++requestSequence;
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
    const message =
      error instanceof Error
        ? error.message
        : "대시보드 데이터를 불러오지 못했습니다.";
    if (sequence === requestSequence) {
      overview.value = createErrorOverview(overview.value, message);
    }
  }
}

async function loadProperties() {
  const sequence = ++propertyRequestSequence;
  requestSequence += 1;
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

watch([workspaceSlug, selectedBuildingId, selectedAsOf], (next, previous) => {
  if (next[0] !== previous[0]) {
    void loadProperties();
    return;
  }
  if (propertyLoadState.value !== "ready" || !properties.value.length) return;
  overview.value = createPendingOverview();
  void loadDashboard();
});

onBeforeUnmount(() => {
  requestSequence += 1;
  propertyRequestSequence += 1;
});

const dateLabel = computed(() =>
  new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone:
      overview.value.timezone === "mixed"
        ? "Asia/Seoul"
        : overview.value.timezone,
  }).format(new Date(overview.value.snapshotAt)),
);

const fallbackMetrics: Array<{
  label: string;
  value: string;
  tone: string;
  icon: Component;
}> = [
  { label: "오늘 입실", value: "8", tone: "blue", icon: LogIn },
  { label: "오늘 퇴실", value: "6", tone: "green", icon: DoorOpen },
  { label: "객실 점유율", value: "87%", tone: "purple", icon: BedDouble },
  { label: "확인 필요", value: "7", tone: "danger", icon: CircleAlert },
];

function findMetric(key: DashboardMetric["key"]) {
  if (overview.value.sections.metrics.status !== "ok") return undefined;
  return overview.value.sections.metrics.data.find(
    (metric) => metric.key === key,
  );
}

const metrics = computed(() => {
  if (
    overview.value.sections.metrics.status !== "ok" ||
    overview.value.sections.todayTasks.status !== "ok"
  ) {
    return fallbackMetrics;
  }

  const arrivals =
    overview.value.sections.todayTasks.data.find(
      (item) => item.kind === "arrival",
    )?.count ?? 0;
  const departures =
    overview.value.sections.todayTasks.data.find(
      (item) => item.kind === "departure",
    )?.count ?? 0;
  const occupancy = findMetric("current_occupancy")?.value ?? 0;
  const alertCount =
    overview.value.sections.alerts.status === "ok"
      ? overview.value.sections.alerts.data.reduce(
          (sum, item) => sum + item.count,
          0,
        )
      : 0;

  return [
    { label: "오늘 입실", value: String(arrivals), tone: "blue", icon: LogIn },
    { label: "오늘 퇴실", value: String(departures), tone: "green", icon: DoorOpen },
    {
      label: "객실 점유율",
      value: `${Math.round(occupancy)}%`,
      tone: "purple",
      icon: BedDouble,
    },
    {
      label: "확인 필요",
      value: String(alertCount),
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

const scheduleTabs: Array<{ id: ScheduleTab; label: string; count: number }> = [
  { id: "arrival", label: "입실 예정", count: 8 },
  { id: "departure", label: "퇴실 예정", count: 6 },
  { id: "cleaning", label: "청소 작업", count: 12 },
];

const scheduleRows = {
  arrival: [
    { time: "14:00", type: "입실", room: "101호", guest: "이서연", reference: "RSV-260825-0012", memo: "비대면 입실" },
    { time: "15:00", type: "입실", room: "305호", guest: "박지훈", reference: "RSV-260825-0013", memo: "주차 요청" },
    { time: "16:30", type: "입실", room: "402호", guest: "최유진", reference: "RSV-260825-0017", memo: "장기 투숙" },
  ],
  departure: [
    { time: "11:00", type: "퇴실", room: "202호", guest: "최민수", reference: "RSV-260821-0098", memo: "연장 없음" },
    { time: "11:00", type: "퇴실", room: "304호", guest: "김하늘", reference: "RSV-260819-0084", memo: "보증금 확인" },
    { time: "12:00", type: "퇴실", room: "506호", guest: "정서윤", reference: "RSV-260817-0069", memo: "짐 보관 요청" },
  ],
  cleaning: [
    { time: "11:30", type: "청소", room: "202호", guest: "담당 A", reference: "CLN-260825-0021", memo: "일반 청소" },
    { time: "12:00", type: "청소", room: "304호", guest: "담당 B", reference: "CLN-260825-0022", memo: "침구 교체" },
    { time: "13:30", type: "청소", room: "506호", guest: "미배정", reference: "CLN-260825-0024", memo: "담당자 필요" },
  ],
};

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
        <span class="scope-label">{{ selectedProperty.name }}</span>
        <h1>운영 홈</h1>
        <p>{{ selectedProperty.name }}의 오늘 운영 현황과 우선 처리 업무입니다.</p>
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
      <DashboardOperationsChart v-model="chartRange" />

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

    <section class="schedule-card" aria-labelledby="today-schedule-title">
      <header>
        <div><h2 id="today-schedule-title">오늘 일정</h2><p>입실·퇴실·청소 업무를 시간순으로 확인합니다.</p></div>
        <NuxtLink :to="operatorRoutes.rooms(workspaceSlug)">전체 일정 보기</NuxtLink>
      </header>

      <div class="schedule-tabs" role="tablist" aria-label="오늘 일정 종류">
        <button
          v-for="tab in scheduleTabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeScheduleTab === tab.id"
          :class="{ active: activeScheduleTab === tab.id }"
          @click="activeScheduleTab = tab.id"
        >
          {{ tab.label }} <strong>{{ tab.count }}</strong>
        </button>
      </div>

      <div class="schedule-table-wrap" role="tabpanel">
        <table>
          <thead><tr><th>시간</th><th>유형</th><th>객실</th><th>{{ activeScheduleTab === 'cleaning' ? '담당자' : '예약자' }}</th><th>관리번호</th><th>메모</th></tr></thead>
          <tbody>
            <tr v-for="row in scheduleRows[activeScheduleTab]" :key="row.reference">
              <td>{{ row.time }}</td>
              <td><span class="type-badge" :data-type="activeScheduleTab">{{ row.type }}</span></td>
              <td><strong>{{ row.room }}</strong></td>
              <td>{{ row.guest }}</td>
              <td>{{ row.reference }}</td>
              <td>{{ row.memo }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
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
.exception-card,
.schedule-card { min-width: 0; border: 1px solid #e0e6ed; border-radius: 15px; background: #fff; box-shadow: 0 6px 24px rgb(18 43 79 / 3%); }
.exception-card { padding: 20px; }
.exception-card > header,
.schedule-card > header { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; }
.exception-card h2,
.schedule-card h2 { margin: 0; color: #13223e; font-size: 17px; letter-spacing: -.02em; }
.exception-card header p,
.schedule-card header p { margin: 5px 0 0; color: #8792a4; font-size: 10px; }
.exception-card header a,
.schedule-card header a { min-height: 32px; padding: 0 10px; border: 1px solid #dfe5ed; border-radius: 8px; color: #5d6a7e; font-size: 9px; font-weight: 700; line-height: 32px; text-decoration: none; white-space: nowrap; }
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

.schedule-card { overflow: hidden; }
.schedule-card > header { padding: 19px 20px 10px; }
.schedule-tabs { display: flex; gap: 18px; padding: 0 20px; border-bottom: 1px solid #e3e8ef; }
.schedule-tabs button { position: relative; min-height: 44px; padding: 0 6px; border: 0; color: #5f6b80; background: transparent; font-size: 10px; }
.schedule-tabs button::after { position: absolute; inset: auto 0 -1px; height: 2px; background: transparent; content: ""; }
.schedule-tabs button.active { color: #1769e0; font-weight: 750; }
.schedule-tabs button.active::after { background: #1769e0; }
.schedule-tabs strong { margin-left: 4px; font-variant-numeric: tabular-nums; }
.schedule-table-wrap { overflow-x: auto; }
table { width: 100%; min-width: 760px; border-collapse: collapse; color: #536078; font-size: 10px; }
th,
td { height: 42px; padding: 0 18px; border-bottom: 1px solid #e7ebf0; text-align: left; white-space: nowrap; }
th { height: 36px; color: #7d899b; background: #f8fafc; font-size: 9px; font-weight: 650; }
tbody tr:last-child td { border-bottom: 0; }
td strong { color: #2d3b53; }
.type-badge { display: inline-grid; min-width: 38px; height: 24px; place-items: center; border-radius: 6px; color: #1769e0; background: #eaf2ff; font-size: 9px; font-weight: 750; }
.type-badge[data-type="departure"] { color: #258557; background: #e7f6ee; }
.type-badge[data-type="cleaning"] { color: #b26b12; background: #fff2dd; }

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
