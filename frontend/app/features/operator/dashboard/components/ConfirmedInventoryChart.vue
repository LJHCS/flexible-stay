<script setup lang="ts">
import { ArrowUpRight, RotateCcw } from "@lucide/vue";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";
import type {
  DashboardConfirmedInventoryPoint,
  DashboardSection,
} from "../types";

const props = defineProps<{
  section: DashboardSection<DashboardConfirmedInventoryPoint[]>;
}>();

const emit = defineEmits<{
  retry: [];
}>();

const { workspaceSlug } = useOperatorWorkspaceRoute();

const activeIndex = ref(0);

const points = computed(() =>
  props.section.status === "ok" ? props.section.data : [],
);

const averageOtb = computed(() => {
  const numerator = points.value.reduce(
    (sum, point) => sum + point.confirmedOccupied,
    0,
  );
  const denominator = points.value.reduce(
    (sum, point) =>
      sum + point.totalInventoryRooms - point.saleRestricted,
    0,
  );
  return denominator ? Math.round((numerator / denominator) * 1000) / 10 : 0;
});

function segmentHeight(value: number, total: number) {
  return `${total ? (value / total) * 100 : 0}%`;
}

function formatShortDate(value: string) {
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

function pointLabel(point: DashboardConfirmedInventoryPoint) {
  const conflictLabel = point.conflictCount
    ? `, 충돌 ${point.conflictCount}건`
    : "";
  return `${formatLongDate(point.date)}, 전체 ${point.totalInventoryRooms}실 중 판매 제한 ${point.saleRestricted}실, 확정 점유 ${point.confirmedOccupied}실, 활성 홀드 ${point.activeHolds}실, 판매 가능 ${point.available}실${conflictLabel}. 예약 달력 보기`;
}

function openDate(date: string) {
  return navigateTo({
    path: operatorRoutes.rooms(workspaceSlug.value),
    query: { view: "calendar", date },
  });
}

function moveFocus(event: KeyboardEvent, index: number, amount: number) {
  if (!points.value.length) return;
  const nextIndex =
    (index + amount + points.value.length) % points.value.length;
  activeIndex.value = nextIndex;
  const chart = (event.currentTarget as HTMLElement).closest(".inventory-bars");
  const buttons = chart?.querySelectorAll<HTMLButtonElement>(".inventory-bar");
  buttons?.[nextIndex]?.focus();
}
</script>

<template>
  <section class="chart-card" aria-labelledby="inventory-chart-title">
    <header class="card-header">
      <div>
        <span class="section-kicker">Current confirmed bookings</span>
        <h2 id="inventory-chart-title">향후 30일 확정 예약·가용 재고</h2>
        <p>현재 확정된 예약 스냅샷이며 수요 예측이 아닙니다.</p>
      </div>
      <span class="summary-badge">
        <small>평균 OTB 점유율</small>
        <strong>{{ averageOtb }}%</strong>
      </span>
    </header>

    <ul class="chart-legend" aria-label="재고 상태 범례">
      <li><span data-series="restricted" />판매 제한</li>
      <li><span data-series="occupied" />확정 점유</li>
      <li><span data-series="hold" />활성 HOLD</li>
      <li><span data-series="available" />판매 가능</li>
    </ul>

    <div v-if="section.status === 'loading'" class="chart-loading" aria-live="polite">
      <span v-for="index in 16" :key="index" :style="{ height: `${36 + (index % 5) * 11}%` }" />
      <b class="sr-only">30일 재고 데이터를 불러오는 중입니다.</b>
    </div>

    <div v-else-if="section.status === 'error'" class="chart-error">
      <p>{{ section.message }}</p>
      <button type="button" @click="emit('retry')">
        <RotateCcw :size="14" aria-hidden="true" />
        다시 시도
      </button>
    </div>

    <template v-else>
      <div class="chart-scroll" tabindex="0" aria-label="30일 재고 그래프, 가로로 스크롤 가능">
        <div class="inventory-plot">
          <div class="scale-labels" aria-hidden="true">
            <span>{{ points[0]?.totalInventoryRooms ?? 0 }}실</span>
            <span>0</span>
          </div>
          <div class="inventory-bars">
            <button
              v-for="(point, index) in points"
              :key="point.date"
              type="button"
              class="inventory-bar"
              :tabindex="activeIndex === index ? 0 : -1"
              :aria-label="pointLabel(point)"
              :title="pointLabel(point)"
              @focus="activeIndex = index"
              @keydown.left.prevent="moveFocus($event, index, -1)"
              @keydown.right.prevent="moveFocus($event, index, 1)"
              @click="openDate(point.date)"
            >
              <span class="bar-stack" aria-hidden="true">
                <span
                  v-if="point.available"
                  data-series="available"
                  :style="{ height: segmentHeight(point.available, point.totalInventoryRooms) }"
                />
                <span
                  v-if="point.activeHolds"
                  data-series="hold"
                  :style="{ height: segmentHeight(point.activeHolds, point.totalInventoryRooms) }"
                />
                <span
                  v-if="point.confirmedOccupied"
                  data-series="occupied"
                  :style="{ height: segmentHeight(point.confirmedOccupied, point.totalInventoryRooms) }"
                />
                <span
                  v-if="point.saleRestricted"
                  data-series="restricted"
                  :style="{ height: segmentHeight(point.saleRestricted, point.totalInventoryRooms) }"
                />
              </span>
              <span
                v-if="point.conflictCount"
                class="conflict-marker"
                aria-hidden="true"
              >
                {{ point.conflictCount }}
              </span>
              <small v-if="index === 0 || index === points.length - 1 || index % 5 === 0">
                {{ formatShortDate(point.date) }}
              </small>
              <small v-else aria-hidden="true">&nbsp;</small>
            </button>
          </div>
        </div>
      </div>

      <div class="chart-help">
        <span>← → 키로 날짜 이동</span>
        <span>막대를 선택하면 예약 달력이 열립니다.</span>
      </div>

      <details class="data-details">
        <summary>
          날짜별 수치 보기
          <ArrowUpRight :size="14" aria-hidden="true" />
        </summary>
        <div>
          <table>
            <thead>
              <tr>
                <th>날짜</th>
                <th>판매 제한</th>
                <th>확정 점유</th>
                <th>HOLD</th>
                <th>판매 가능</th>
                <th>충돌</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="point in points" :key="`table-${point.date}`">
                <td>{{ formatLongDate(point.date) }}</td>
                <td>{{ point.saleRestricted }}</td>
                <td>{{ point.confirmedOccupied }}</td>
                <td>{{ point.activeHolds }}</td>
                <td>{{ point.available }}</td>
                <td>{{ point.conflictCount }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </template>
  </section>
</template>

<style scoped>
.chart-card {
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
  gap: 18px;
}

.section-kicker {
  display: block;
  margin-bottom: 5px;
  color: var(--admin-primary);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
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

.summary-badge {
  display: grid;
  min-width: 116px;
  gap: 2px;
  padding: 9px 11px;
  border-radius: 9px;
  background: var(--admin-surface-soft);
  text-align: right;
}

.summary-badge small {
  color: var(--admin-muted);
  font-size: 9px;
}

.summary-badge strong {
  color: var(--admin-primary);
  font-size: 17px;
  font-variant-numeric: tabular-nums;
}

.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 13px;
  margin: 16px 0 13px;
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

.chart-legend li > span {
  width: 9px;
  height: 9px;
  border-radius: 3px;
}

[data-series="restricted"] {
  background: #77736c;
}

[data-series="occupied"] {
  background: var(--admin-primary);
}

[data-series="hold"] {
  background: #d3a83b;
}

[data-series="available"] {
  background: #cfe7df;
}

.chart-scroll {
  overflow-x: auto;
  padding: 4px 0 2px;
}

.inventory-plot {
  display: grid;
  min-width: 690px;
  grid-template-columns: 31px minmax(0, 1fr);
  gap: 9px;
}

.scale-labels {
  display: flex;
  height: 206px;
  justify-content: space-between;
  flex-direction: column;
  padding-bottom: 24px;
  color: var(--admin-muted);
  font-size: 9px;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.inventory-bars {
  display: grid;
  height: 206px;
  grid-template-columns: repeat(30, minmax(15px, 1fr));
  gap: 4px;
  padding-top: 1px;
  background: repeating-linear-gradient(
    to bottom,
    transparent 0,
    transparent 44px,
    var(--admin-border) 45px,
    transparent 46px
  );
}

.inventory-bar {
  position: relative;
  display: grid;
  min-width: 0;
  height: 206px;
  grid-template-rows: 178px 20px;
  gap: 6px;
  padding: 0;
  border: 0;
  background: transparent;
}

.conflict-marker {
  position: absolute;
  top: -7px;
  left: 50%;
  display: grid;
  min-width: 16px;
  height: 16px;
  place-items: center;
  padding: 0 4px;
  border: 2px solid #fff;
  border-radius: 999px;
  color: #fff;
  background: #b4483d;
  font-size: 8px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  transform: translateX(-50%);
}

.bar-stack {
  display: flex;
  width: 100%;
  height: 178px;
  min-width: 8px;
  overflow: hidden;
  align-self: end;
  flex-direction: column-reverse;
  border-radius: 4px 4px 2px 2px;
  background: #f0efed;
  transition: filter 150ms ease;
}

.inventory-bar:hover .bar-stack,
.inventory-bar:focus-visible .bar-stack {
  filter: saturate(1.18) brightness(0.97);
}

.bar-stack > span {
  display: block;
  width: 100%;
  min-height: 0;
}

.inventory-bar small {
  color: var(--admin-muted);
  font-size: 8px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transform: translateX(-4px);
}

.chart-help {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-top: 7px;
  color: var(--admin-muted);
  font-size: 9px;
}

.data-details {
  margin-top: 13px;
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

.data-details > div {
  max-height: 220px;
  overflow: auto;
  border: 1px solid var(--admin-border);
  border-radius: 8px;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

th,
td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--admin-border);
  text-align: right;
  white-space: nowrap;
}

th:first-child,
td:first-child {
  text-align: left;
}

th {
  position: sticky;
  top: 0;
  background: var(--admin-surface-soft);
  color: var(--admin-muted);
}

.chart-loading {
  display: flex;
  height: 210px;
  align-items: flex-end;
  gap: 6px;
  padding: 24px 8px 0;
}

.chart-loading span {
  flex: 1;
  border-radius: 4px 4px 0 0;
  background: var(--admin-surface);
}

.chart-error {
  display: grid;
  min-height: 220px;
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
  .card-header {
    flex-direction: column;
  }

  .summary-badge {
    width: 100%;
    text-align: left;
  }

  .inventory-plot {
    min-width: 1380px;
  }

  .chart-help {
    flex-direction: column;
    gap: 2px;
  }
}
</style>
