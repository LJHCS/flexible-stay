<script setup lang="ts">
import { ArrowUpRight, RotateCcw } from "@lucide/vue";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";
import type {
  DashboardActivityPoint,
  DashboardSection,
} from "../types";

const props = defineProps<{
  section: DashboardSection<DashboardActivityPoint[]>;
  buildingId?: string;
}>();

const emit = defineEmits<{
  retry: [];
}>();

const { workspaceSlug } = useOperatorWorkspaceRoute();

const points = computed(() =>
  props.section.status === "ok" ? props.section.data : [],
);

const scaleMax = computed(() =>
  Math.max(
    4,
    ...points.value.flatMap((point) => [point.moveIns, point.moveOuts]),
  ),
);

const totalMoveIns = computed(() =>
  props.section.status === "ok" && points.value.length
    ? points.value.reduce((sum, point) => sum + point.moveIns, 0)
    : null,
);

const totalMoveOuts = computed(() =>
  props.section.status === "ok" && points.value.length
    ? points.value.reduce((sum, point) => sum + point.moveOuts, 0)
    : null,
);

const busiestPoint = computed(() =>
  points.value.reduce<DashboardActivityPoint | undefined>((current, point) => {
    if (!current) return point;
    return point.moveIns + point.moveOuts > current.moveIns + current.moveOuts
      ? point
      : current;
  }, undefined),
);

function barHeight(value: number) {
  if (!value) return "3px";
  return `${Math.max(8, (value / scaleMax.value) * 100)}%`;
}

function formatDate(value: string) {
  const date = new Date(`${value}T12:00:00Z`);
  return `${date.getUTCMonth() + 1}.${String(date.getUTCDate()).padStart(2, "0")}`;
}

function formatLongDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

function formatWeekday(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

function activityLocation(date: string, kind: "arrival" | "departure") {
  // 예약 목록은 지점 필터를 지원하지 않으므로 선택 지점의 객실 달력으로 연결합니다.
  if (props.buildingId) {
    return {
      path: operatorRoutes.rooms(workspaceSlug.value),
      query: {
        building_id: props.buildingId,
        view: "calendar",
        date,
      },
    };
  }
  return {
    path: operatorRoutes.reservations(workspaceSlug.value),
    query: { [`${kind}_date`]: date },
  };
}

function activityLabel(date: string, kind: "arrival" | "departure", count: number) {
  const label = kind === "arrival" ? "입주" : "퇴실";
  const destination = props.buildingId ? "선택 지점 객실 달력 보기" : "예약 목록 보기";
  return `${formatLongDate(date)} ${label} ${count}건, ${destination}`;
}
</script>

<template>
  <section class="activity-card" aria-labelledby="activity-chart-title">
    <header class="card-header">
      <div>
        <h2 id="activity-chart-title">향후 7일 입주·퇴실</h2>
        <p v-if="busiestPoint && busiestPoint.moveIns + busiestPoint.moveOuts > 0">
          {{ formatLongDate(busiestPoint.date) }}에 총
          {{ busiestPoint.moveIns + busiestPoint.moveOuts }}건으로 가장 많습니다.
        </p>
        <p v-else-if="points.length">이 기간에 예정된 입주·퇴실이 없습니다.</p>
        <p v-else>업무가 몰리는 날짜를 미리 확인하세요.</p>
      </div>
      <div class="totals" aria-label="7일 이동 합계">
        <span><small>입주</small><strong>{{ totalMoveIns ?? "—" }}</strong></span>
        <span><small>퇴실</small><strong>{{ totalMoveOuts ?? "—" }}</strong></span>
      </div>
    </header>

    <ul class="chart-legend" aria-label="입퇴실 범례">
      <li><span data-series="move-in" />입주</li>
      <li><span data-series="move-out" />퇴실</li>
    </ul>

    <div v-if="section.status === 'loading'" class="chart-loading" aria-live="polite">
      <span v-for="index in 7" :key="index" />
      <b class="sr-only">입퇴실 추이를 불러오는 중입니다.</b>
    </div>

    <div v-else-if="section.status === 'error'" class="chart-error">
      <p>{{ section.message }}</p>
      <button type="button" @click="emit('retry')">
        <RotateCcw :size="14" aria-hidden="true" />
        다시 시도
      </button>
    </div>

    <p v-else-if="!points.length" class="chart-empty">표시할 입퇴실 데이터가 없습니다.</p>

    <template v-else>
      <div class="activity-plot">
        <div
          v-for="point in points"
          :key="point.date"
          class="activity-day"
        >
          <div class="activity-bars">
            <NuxtLink
              :to="activityLocation(point.date, 'arrival')"
              class="activity-bar-target"
              :aria-label="activityLabel(point.date, 'arrival', point.moveIns)"
              :title="`${formatLongDate(point.date)} 입주 ${point.moveIns}건`"
            >
              <span
                class="activity-bar"
                data-series="move-in"
                :style="{ height: barHeight(point.moveIns) }"
              >
                <b v-if="point.moveIns">{{ point.moveIns }}</b>
              </span>
            </NuxtLink>
            <NuxtLink
              :to="activityLocation(point.date, 'departure')"
              class="activity-bar-target"
              :aria-label="activityLabel(point.date, 'departure', point.moveOuts)"
              :title="`${formatLongDate(point.date)} 퇴실 ${point.moveOuts}건`"
            >
              <span
                class="activity-bar"
                data-series="move-out"
                :style="{ height: barHeight(point.moveOuts) }"
              >
                <b v-if="point.moveOuts">{{ point.moveOuts }}</b>
              </span>
            </NuxtLink>
          </div>
          <small>
            <b>{{ formatDate(point.date) }}</b>
            <span>{{ formatWeekday(point.date) }}</span>
          </small>
        </div>
      </div>

      <details class="data-details">
        <summary>
          날짜별 수치 보기
          <ArrowUpRight :size="14" aria-hidden="true" />
        </summary>
        <table>
          <thead>
            <tr><th>날짜</th><th>입주</th><th>퇴실</th></tr>
          </thead>
          <tbody>
            <tr v-for="point in points" :key="`row-${point.date}`">
              <td>{{ formatLongDate(point.date) }}</td>
              <td>{{ point.moveIns }}</td>
              <td>{{ point.moveOuts }}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </template>
  </section>
</template>

<style scoped>
.chart-empty {
  display: grid;
  min-height: 180px;
  place-items: center;
  margin: 0;
  color: var(--admin-muted);
  font-size: 13px;
}

.activity-card {
  min-width: 0;
  padding: 20px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
}

.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

h2 {
  margin: 0;
  color: var(--admin-ink);
  font-size: 17px;
  font-weight: 680;
}

.card-header p {
  margin: 5px 0 0;
  color: var(--admin-muted);
  font-size: 11px;
}

.totals {
  display: flex;
  gap: 5px;
}

.totals > span {
  display: grid;
  min-width: 54px;
  gap: 1px;
  padding: 7px 9px;
  border-radius: 8px;
  background: var(--admin-surface-soft);
  text-align: right;
}

.totals small {
  color: var(--admin-muted);
  font-size: 9px;
}

.totals strong {
  color: var(--admin-ink);
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}

.chart-legend {
  display: flex;
  gap: 14px;
  margin: 15px 0 10px;
  padding: 0;
  color: var(--admin-muted);
  font-size: 10px;
  list-style: none;
}

.chart-legend li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.chart-legend span {
  width: 9px;
  height: 9px;
  border-radius: 3px;
}

[data-series="move-in"] {
  background: var(--admin-primary);
}

[data-series="move-out"] {
  background: #acd0c6;
}

.activity-plot {
  display: grid;
  min-height: 185px;
  grid-template-columns: repeat(7, minmax(40px, 1fr));
  gap: 8px;
  padding: 10px 6px 0;
  background: repeating-linear-gradient(
    to bottom,
    transparent 0,
    transparent 43px,
    var(--admin-border) 44px,
    transparent 45px
  );
}

.activity-day {
  display: grid;
  min-width: 0;
  grid-template-rows: 146px 30px;
  gap: 7px;
}

.activity-bars {
  display: flex;
  height: 146px;
  align-items: flex-end;
  justify-content: center;
  gap: 4px;
}

.activity-bar-target {
  display: flex;
  width: 42%;
  height: 146px;
  align-items: flex-end;
  justify-content: center;
  background: transparent;
}

.activity-bar {
  display: flex;
  width: min(24px, 100%);
  min-height: 3px;
  align-items: flex-start;
  justify-content: center;
  border-radius: 4px 4px 2px 2px;
  transition: filter 150ms ease;
}

.activity-bar-target:hover .activity-bar,
.activity-bar-target:focus-visible .activity-bar {
  filter: saturate(1.2) brightness(0.94);
}

.activity-bar b {
  margin-top: 4px;
  color: #fff;
  font-size: 9px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.activity-day > small {
  display: grid;
  gap: 1px;
  color: var(--admin-muted);
  font-size: 9px;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.activity-day > small b {
  color: var(--admin-charcoal);
  font-size: 9px;
  font-weight: 650;
}

.activity-day > small span {
  font-size: 8px;
}

.data-details {
  margin-top: 10px;
  border-top: 1px solid var(--admin-border);
}

.data-details summary {
  display: flex;
  min-height: 38px;
  align-items: center;
  gap: 6px;
  color: var(--admin-muted);
  font-size: 10px;
  font-weight: 700;
  list-style: none;
}

.data-details summary::-webkit-details-marker {
  display: none;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

th,
td {
  padding: 7px 9px;
  border-bottom: 1px solid var(--admin-border);
  text-align: right;
}

th:first-child,
td:first-child {
  text-align: left;
}

th {
  color: var(--admin-muted);
  background: var(--admin-surface-soft);
}

.chart-loading {
  display: flex;
  height: 185px;
  align-items: flex-end;
  gap: 9px;
}

.chart-loading span {
  height: 54%;
  flex: 1;
  border-radius: 5px 5px 0 0;
  background: var(--admin-surface);
}

.chart-error {
  display: grid;
  min-height: 185px;
  place-items: center;
  align-content: center;
  gap: 12px;
  color: #97453d;
  text-align: center;
}

.chart-error p {
  margin: 0;
  font-size: 12px;
}

.chart-error button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  gap: 6px;
  padding: 0 11px;
  border: 1px solid #efc9c3;
  border-radius: 8px;
  background: #fff;
  font-size: 11px;
  font-weight: 700;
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

@media (max-width: 600px) {
  .activity-card {
    overflow: hidden;
  }

  .card-header {
    flex-direction: column;
  }

  .activity-plot {
    overflow-x: auto;
    grid-template-columns: repeat(7, 104px);
  }
}
</style>
