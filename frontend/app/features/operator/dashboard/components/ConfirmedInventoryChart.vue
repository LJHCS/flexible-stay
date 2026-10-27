<script setup lang="ts">
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "@lucide/vue";
import { computed, nextTick, ref, useId, watch } from "vue";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";
import type {
  DashboardConfirmedInventoryPoint,
  DashboardSection,
} from "../types";

type InventoryView = "flow" | "composition";

const props = defineProps<{
  section: DashboardSection<DashboardConfirmedInventoryPoint[]>;
  buildingId?: string;
}>();

const emit = defineEmits<{
  retry: [];
}>();

const { workspaceSlug } = useOperatorWorkspaceRoute();
const componentId = useId();
const flowTabId = `${componentId}-flow-tab`;
const flowPanelId = `${componentId}-flow-panel`;
const compositionTabId = `${componentId}-composition-tab`;
const compositionPanelId = `${componentId}-composition-panel`;

const viewMode = ref<InventoryView>("flow");
const focusedIndex = ref(0);
const selectedDate = ref("");
const compositionPanel = ref<HTMLElement | null>(null);

const viewOptions: Array<{ key: InventoryView; label: string }> = [
  { key: "flow", label: "30일 흐름" },
  { key: "composition", label: "선택일 구성" },
];

const emptyPoint: DashboardConfirmedInventoryPoint = {
  date: "",
  saleRestricted: 0,
  confirmedOccupied: 0,
  activeHolds: 0,
  available: 0,
  conflictCount: 0,
  totalInventoryRooms: 0,
};

const points = computed(() =>
  props.section.status === "ok" ? props.section.data : [],
);

const selectedIndex = computed(() => {
  const index = points.value.findIndex((point) => point.date === selectedDate.value);
  return index >= 0 ? index : 0;
});

const selectedPoint = computed(
  () => points.value[selectedIndex.value] ?? emptyPoint,
);

const averageOtb = computed(() => {
  if (props.section.status !== "ok" || !points.value.length) return null;
  const numerator = points.value.reduce(
    (sum, point) => sum + point.confirmedOccupied,
    0,
  );
  const denominator = points.value.reduce(
    (sum, point) => sum + point.totalInventoryRooms - point.saleRestricted,
    0,
  );
  return denominator ? Math.round((numerator / denominator) * 1000) / 10 : null;
});

function scopedQuery(query: Record<string, string | undefined>) {
  return {
    ...query,
    ...(props.buildingId ? { building_id: props.buildingId } : {}),
  };
}

const compositionSegments = computed(() => {
  const point = selectedPoint.value;
  if (!point.date) return [];

  return [
    {
      key: "restricted",
      label: "판매 제한",
      value: point.saleRestricted,
      color: "#676767",
      query: {
        view: "status",
        date: point.date,
        status: "blocked,maintenance",
      },
    },
    {
      key: "occupied",
      label: "확정 점유",
      value: point.confirmedOccupied,
      color: "#176b5b",
      query: {
        view: "calendar",
        date: point.date,
      },
    },
    {
      key: "hold",
      label: "활성 HOLD",
      value: point.activeHolds,
      color: "#f7b23f",
      query: {
        view: "status",
        date: point.date,
        status: "active_hold",
      },
    },
    {
      key: "available",
      label: "판매 가능",
      value: point.available,
      color: "#acd0c6",
      query: {
        view: "status",
        date: point.date,
        sellable: "true",
      },
    },
  ];
});

const donutStyle = computed(() => {
  const total = selectedPoint.value?.totalInventoryRooms ?? 0;
  if (!total) return { background: "#edf1ef" };

  let cursor = 0;
  const stops = compositionSegments.value
    .filter((segment) => segment.value > 0)
    .map((segment) => {
      const start = (cursor / total) * 360;
      cursor += segment.value;
      const end = (cursor / total) * 360;
      return `${segment.color} ${start}deg ${end}deg`;
    });

  return {
    background: stops.length
      ? `conic-gradient(${stops.join(", ")})`
      : "#edf1ef",
  };
});

const selectedOtb = computed(() => {
  const point = selectedPoint.value;
  if (!point.date) return null;
  const sellableInventory = point.totalInventoryRooms - point.saleRestricted;
  return sellableInventory
    ? Math.round((point.confirmedOccupied / sellableInventory) * 1000) / 10
    : null;
});

watch(
  points,
  (nextPoints) => {
    const firstPoint = nextPoints.at(0);
    if (!firstPoint) return;
    if (!nextPoints.some((point) => point.date === selectedDate.value)) {
      selectedDate.value = firstPoint.date;
    }
    focusedIndex.value = Math.min(focusedIndex.value, nextPoints.length - 1);
  },
  { immediate: true },
);

function segmentHeight(value: number, total: number) {
  return `${total ? (value / total) * 100 : 0}%`;
}

function segmentPercent(value: number) {
  const total = selectedPoint.value?.totalInventoryRooms ?? 0;
  if (!total) return "0%";
  return `${new Intl.NumberFormat("ko-KR", {
    maximumFractionDigits: 1,
  }).format((value / total) * 100)}%`;
}

function formatShortDate(value: string) {
  const date = new Date(`${value}T12:00:00Z`);
  return `${date.getUTCMonth() + 1}.${String(date.getUTCDate()).padStart(2, "0")}`;
}

function formatLongDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "long",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

function pointLabel(point: DashboardConfirmedInventoryPoint) {
  const conflictLabel = point.conflictCount
    ? `, 충돌 ${point.conflictCount}건`
    : "";
  return `${formatLongDate(point.date)}, 전체 ${point.totalInventoryRooms}실 중 판매 제한 ${point.saleRestricted}실, 확정 점유 ${point.confirmedOccupied}실, 활성 홀드 ${point.activeHolds}실, 판매 가능 ${point.available}실${conflictLabel}. 선택일 구성 보기`;
}

function setViewMode(mode: InventoryView) {
  viewMode.value = mode;
}

function handleViewKeydown(event: KeyboardEvent, index: number) {
  let nextIndex = index;
  if (event.key === "ArrowRight") nextIndex = (index + 1) % viewOptions.length;
  else if (event.key === "ArrowLeft") {
    nextIndex = (index - 1 + viewOptions.length) % viewOptions.length;
  } else if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = viewOptions.length - 1;
  else return;

  event.preventDefault();
  const nextOption = viewOptions.at(nextIndex);
  if (!nextOption) return;
  const nextMode = nextOption.key;
  setViewMode(nextMode);
  const tablist = (event.currentTarget as HTMLElement).closest("[role='tablist']");
  tablist?.querySelectorAll<HTMLButtonElement>("[role='tab']")[nextIndex]?.focus();
}

function moveFocus(event: KeyboardEvent, index: number, amount: number) {
  if (!points.value.length) return;
  const nextIndex =
    (index + amount + points.value.length) % points.value.length;
  focusedIndex.value = nextIndex;
  const chart = (event.currentTarget as HTMLElement).closest(".inventory-bars");
  chart?.querySelectorAll<HTMLButtonElement>(".inventory-bar")[nextIndex]?.focus();
}

function focusBoundary(event: KeyboardEvent, index: number) {
  if (!points.value.length) return;
  focusedIndex.value = index;
  const chart = (event.currentTarget as HTMLElement).closest(".inventory-bars");
  chart?.querySelectorAll<HTMLButtonElement>(".inventory-bar")[index]?.focus();
}

async function selectPoint(
  point: DashboardConfirmedInventoryPoint,
  index: number,
  focusPanel = false,
) {
  selectedDate.value = point.date;
  focusedIndex.value = index;
  viewMode.value = "composition";
  if (focusPanel) {
    await nextTick();
    compositionPanel.value?.focus({ preventScroll: true });
  }
}

function changeSelectedPoint(amount: number) {
  if (!points.value.length) return;
  const nextIndex = Math.min(
    Math.max(selectedIndex.value + amount, 0),
    points.value.length - 1,
  );
  const nextPoint = points.value.at(nextIndex);
  if (nextPoint) selectedDate.value = nextPoint.date;
}
</script>

<template>
  <section class="chart-card" aria-labelledby="inventory-chart-title">
    <header class="card-header">
      <div>
        <h2 id="inventory-chart-title">향후 30일 확정 예약·가용 재고</h2>
        <p>확정된 예약 스냅샷이며 수요 예측이 아닙니다.</p>
      </div>

      <div class="header-controls">
        <div class="view-switch" role="tablist" aria-label="재고 그래프 보기">
          <button
            v-for="(option, index) in viewOptions"
            :id="option.key === 'flow' ? flowTabId : compositionTabId"
            :key="option.key"
            type="button"
            role="tab"
            :aria-selected="viewMode === option.key"
            :aria-controls="option.key === 'flow' ? flowPanelId : compositionPanelId"
            :tabindex="viewMode === option.key ? 0 : -1"
            @click="setViewMode(option.key)"
            @keydown="handleViewKeydown($event, index)"
          >
            {{ option.label }}
          </button>
        </div>
        <span class="summary-badge">
          <small>평균 OTB</small>
          <strong>{{ averageOtb === null ? "—" : `${averageOtb}%` }}</strong>
        </span>
      </div>
    </header>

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

    <div v-else-if="!points.length" class="chart-empty">
      표시할 재고 데이터가 없습니다.
    </div>

    <template v-else>
      <div class="inventory-view-stage">
        <div
          :id="flowPanelId"
          class="flow-panel inventory-view-panel"
          :class="{ 'is-active': viewMode === 'flow' }"
          role="tabpanel"
          :aria-labelledby="flowTabId"
          :aria-hidden="viewMode !== 'flow'"
          :inert="viewMode !== 'flow'"
        >
        <ul class="chart-legend" aria-label="재고 상태 범례">
          <li><span data-series="restricted" />판매 제한</li>
          <li><span data-series="occupied" />확정 점유</li>
          <li><span data-series="hold" />활성 HOLD</li>
          <li><span data-series="available" />판매 가능</li>
        </ul>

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
                :class="{ selected: selectedDate === point.date }"
                :tabindex="focusedIndex === index ? 0 : -1"
                :aria-label="pointLabel(point)"
                :title="pointLabel(point)"
                @focus="focusedIndex = index"
                @keydown.left.prevent="moveFocus($event, index, -1)"
                @keydown.right.prevent="moveFocus($event, index, 1)"
                @keydown.home.prevent="focusBoundary($event, 0)"
                @keydown.end.prevent="focusBoundary($event, points.length - 1)"
                @keydown.enter.prevent="selectPoint(point, index, true)"
                @keydown.space.prevent="selectPoint(point, index, true)"
                @click="selectPoint(point, index, $event.detail === 0)"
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
          <span>← → · Home · End 키로 날짜 이동</span>
          <span>막대를 선택하면 해당 날짜의 구성을 보여줍니다.</span>
        </div>
        </div>

        <div
          :id="compositionPanelId"
          ref="compositionPanel"
          class="composition-panel inventory-view-panel"
          :class="{ 'is-active': viewMode === 'composition' }"
          role="tabpanel"
          :aria-labelledby="compositionTabId"
          :aria-hidden="viewMode !== 'composition'"
          :inert="viewMode !== 'composition'"
          tabindex="-1"
        >
        <div class="composition-date-nav">
          <button
            type="button"
            :disabled="selectedIndex === 0"
            :aria-label="`${formatLongDate(selectedPoint.date)} 이전 날짜`"
            @click="changeSelectedPoint(-1)"
          >
            <ChevronLeft :size="17" aria-hidden="true" />
          </button>
          <div aria-live="polite">
            <strong>{{ formatLongDate(selectedPoint.date) }}</strong>
            <span>선택일 확정 재고 구성</span>
          </div>
          <button
            type="button"
            :disabled="selectedIndex === points.length - 1"
            :aria-label="`${formatLongDate(selectedPoint.date)} 다음 날짜`"
            @click="changeSelectedPoint(1)"
          >
            <ChevronRight :size="17" aria-hidden="true" />
          </button>
        </div>

        <div class="composition-body">
          <div class="donut-column">
            <div
              class="inventory-donut"
              :style="donutStyle"
              role="img"
              :aria-label="`${formatLongDate(selectedPoint.date)} 전체 ${selectedPoint.totalInventoryRooms}실 중 ${compositionSegments.map((segment) => `${segment.label} ${segment.value}실`).join(', ')}`"
            >
              <span class="donut-center">
                <small>전체 객실</small>
                <strong>{{ selectedPoint.totalInventoryRooms }}<b>실</b></strong>
              </span>
            </div>
            <p class="donut-caption">
              운영 가능 {{ selectedPoint.totalInventoryRooms - selectedPoint.saleRestricted }}실 ·
              선택일 OTB {{ selectedOtb === null ? "—" : `${selectedOtb}%` }}
            </p>
          </div>

          <div class="composition-details">
            <template v-for="segment in compositionSegments" :key="segment.key">
              <NuxtLink
                v-if="segment.value"
                class="composition-row"
                :to="{ path: operatorRoutes.rooms(workspaceSlug), query: scopedQuery(segment.query) }"
                :aria-label="segment.key === 'occupied'
                  ? `${segment.label} ${segment.value}실, 선택 날짜 예약 달력 보기`
                  : `${segment.label} ${segment.value}실, ${segmentPercent(segment.value)}, 객실 보기`"
                :title="segment.key === 'occupied' ? '선택 날짜 예약 달력 보기' : undefined"
              >
                <span class="segment-dot" :style="{ backgroundColor: segment.color }" aria-hidden="true" />
                <span>{{ segment.label }}</span>
                <strong>{{ segment.value }}실</strong>
                <small>{{ segmentPercent(segment.value) }}</small>
                <ChevronRight :size="15" aria-hidden="true" />
              </NuxtLink>
              <div v-else class="composition-row composition-row--disabled">
                <span class="segment-dot" :style="{ backgroundColor: segment.color }" aria-hidden="true" />
                <span>{{ segment.label }}</span>
                <strong>0실</strong>
                <small>0%</small>
                <ChevronRight :size="15" aria-hidden="true" />
              </div>
            </template>

            <p
              class="conflict-note"
              :class="{ 'conflict-note--empty': !selectedPoint.conflictCount }"
              :aria-hidden="!selectedPoint.conflictCount"
              aria-live="polite"
            >
              <template v-if="selectedPoint.conflictCount">
                이 날짜에 재고 충돌 {{ selectedPoint.conflictCount }}건이 있습니다.
              </template>
              <span v-else aria-hidden="true">&nbsp;</span>
            </p>

            <NuxtLink
              class="calendar-link"
              :to="{
                path: operatorRoutes.rooms(workspaceSlug),
                query: scopedQuery({ view: 'calendar', date: selectedPoint.date, range: 'month' }),
              }"
            >
              <CalendarDays :size="15" aria-hidden="true" />
              선택 날짜 예약 달력 보기
              <ArrowUpRight :size="14" aria-hidden="true" />
            </NuxtLink>
          </div>
        </div>
        </div>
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
  padding: 16px;
  overflow-anchor: none;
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

h2 {
  margin: 0;
  color: var(--admin-ink);
  font-size: 16px;
  font-weight: 700;
}

.card-header p {
  margin: 5px 0 0;
  color: var(--admin-muted);
  font-size: 10px;
}

.header-controls {
  display: flex;
  align-items: center;
  gap: 9px;
}

.summary-badge {
  display: flex;
  min-width: 84px;
  min-height: 40px;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 6px 8px;
  border: 1px solid #d4e8e2;
  border-radius: 8px;
  background: #edf7f4;
  white-space: nowrap;
}

.summary-badge small {
  color: var(--admin-muted);
  font-size: 8px;
}

.summary-badge strong {
  color: var(--admin-primary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.view-switch {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  padding: 3px;
  border: 1px solid var(--admin-border);
  border-radius: 9px;
  background: #f4f6f5;
}

.view-switch button {
  min-height: 34px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  color: var(--admin-muted);
  background: transparent;
  font-size: 10px;
  font-weight: 720;
  white-space: nowrap;
}

.view-switch button[aria-selected="true"] {
  color: #fff;
  background: var(--admin-primary);
  box-shadow: none;
}

.view-switch button:focus-visible,
.composition-date-nav button:focus-visible,
.composition-panel:focus-visible {
  outline: 2px solid var(--admin-primary);
  outline-offset: 2px;
}

.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 13px;
  margin: 17px 0 13px;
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

.chart-legend li > span,
.segment-dot {
  width: 9px;
  height: 9px;
  border-radius: 3px;
}

[data-series="restricted"] { background: #676767; }
[data-series="occupied"] { background: var(--admin-primary); }
[data-series="hold"] { background: #f7b23f; }
[data-series="available"] { background: #acd0c6; }

.inventory-view-stage {
  display: grid;
  min-width: 0;
}

.inventory-view-panel {
  grid-area: 1 / 1;
  min-width: 0;
  visibility: hidden;
  pointer-events: none;
}

.inventory-view-panel.is-active {
  visibility: visible;
  pointer-events: auto;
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
  height: 220px;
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
  height: 220px;
  grid-template-columns: repeat(30, minmax(15px, 1fr));
  gap: 4px;
  padding-top: 1px;
  background: repeating-linear-gradient(
    to bottom,
    transparent 0,
    transparent 47px,
    var(--admin-border) 48px,
    transparent 49px
  );
}

.inventory-bar {
  position: relative;
  display: grid;
  min-width: 0;
  height: 220px;
  grid-template-rows: 192px 20px;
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
  transform: translateX(-50%);
}

.bar-stack {
  display: flex;
  width: 100%;
  height: 192px;
  min-width: 8px;
  overflow: hidden;
  align-self: end;
  flex-direction: column-reverse;
  border-radius: 4px 4px 2px 2px;
  background: #f0efed;
  transition: filter 150ms ease, box-shadow 150ms ease;
}

.inventory-bar:hover .bar-stack,
.inventory-bar:focus-visible .bar-stack {
  filter: saturate(1.15) brightness(.97);
  box-shadow: 0 0 0 2px rgb(23 107 91 / 20%);
}

.inventory-bar.selected .bar-stack {
  box-shadow: 0 0 0 2px var(--admin-primary);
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
  margin-top: 8px;
  color: var(--admin-muted);
  font-size: 9px;
}

.composition-panel {
  margin-top: 12px;
}

.composition-date-nav {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) 32px;
  align-items: center;
  gap: 10px;
  padding: 4px 8px;
  border: 1px solid var(--admin-border);
  border-radius: 9px;
  background: #f8faf9;
}

.composition-date-nav button {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  padding: 0;
  border: 1px solid var(--admin-border);
  border-radius: 8px;
  color: var(--admin-charcoal);
  background: #fff;
}

.composition-date-nav button:disabled {
  color: #bcc4c1;
  background: #f3f5f4;
}

.composition-date-nav div {
  display: grid;
  min-width: 0;
  gap: 2px;
  text-align: center;
}

.composition-date-nav strong,
.composition-date-nav span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.composition-date-nav strong {
  color: var(--admin-ink);
  font-size: 13px;
}

.composition-date-nav span {
  color: var(--admin-muted);
  font-size: 9px;
}

.composition-body {
  display: grid;
  grid-template-columns: minmax(190px, .85fr) minmax(250px, 1.15fr);
  align-items: center;
  gap: 24px;
  min-height: 190px;
  padding: 10px 10px 0;
}

.donut-column {
  display: grid;
  justify-items: center;
  gap: 14px;
}

.inventory-donut {
  position: relative;
  display: grid;
  width: clamp(154px, 14vw, 170px);
  aspect-ratio: 1;
  place-items: center;
  border-radius: 50%;
}

.inventory-donut::after {
  position: absolute;
  width: 58%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #fff;
  content: "";
}

.donut-center {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 1px;
  text-align: center;
}

.donut-center small {
  color: var(--admin-muted);
  font-size: 9px;
}

.donut-center strong {
  color: var(--admin-sidebar);
  font-size: 29px;
  letter-spacing: -.05em;
  font-variant-numeric: tabular-nums;
}

.donut-center b {
  margin-left: 2px;
  font-size: 12px;
  letter-spacing: 0;
}

.donut-caption {
  margin: 0;
  color: var(--admin-muted);
  font-size: 9px;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.composition-details {
  display: grid;
}

.composition-row {
  display: grid;
  min-height: 36px;
  grid-template-columns: 10px minmax(0, 1fr) 46px 44px 15px;
  align-items: center;
  gap: 9px;
  border-bottom: 1px solid var(--admin-border);
  color: var(--admin-charcoal);
  font-size: 11px;
  text-decoration: none;
}

.composition-row:hover {
  color: var(--admin-primary);
}

.composition-row strong,
.composition-row small {
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.composition-row strong {
  color: var(--admin-ink);
  font-size: 13px;
}

.composition-row small {
  color: var(--admin-muted);
  font-size: 9px;
}

.composition-row--disabled {
  color: #a8afac;
}

.composition-row--disabled strong,
.composition-row--disabled small,
.composition-row--disabled svg {
  color: #a8afac;
}

.conflict-note {
  box-sizing: border-box;
  min-height: 32px;
  margin: 9px 0 0;
  padding: 8px 10px;
  border-radius: 7px;
  color: #93443c;
  background: #fff0ee;
  font-size: 9px;
}

.conflict-note--empty {
  visibility: hidden;
}

.calendar-link {
  display: flex;
  min-height: 34px;
  align-items: center;
  justify-content: center;
  gap: 7px;
  margin-top: 8px;
  border: 1px solid #c9ded8;
  border-radius: 8px;
  color: var(--admin-primary);
  background: #eef7f4;
  font-size: 10px;
  font-weight: 750;
  text-decoration: none;
}

.calendar-link:hover {
  border-color: var(--admin-primary);
  background: #e4f2ed;
}

.data-details {
  margin-top: 12px;
  border-top: 1px solid var(--admin-border);
}

.data-details summary {
  display: flex;
  min-height: 36px;
  align-items: center;
  gap: 6px;
  color: var(--admin-muted);
  font-size: 10px;
  font-weight: 700;
  list-style: none;
}

.data-details summary::-webkit-details-marker { display: none; }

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
}

th:first-child,
td:first-child { text-align: left; }
th { color: var(--admin-muted); background: var(--admin-surface-soft); }

.chart-loading {
  display: flex;
  height: 260px;
  align-items: flex-end;
  gap: 7px;
  margin-top: 18px;
}

.chart-loading span {
  flex: 1;
  border-radius: 4px 4px 0 0;
  background: var(--admin-surface);
}

.chart-error,
.chart-empty {
  display: grid;
  min-height: 270px;
  place-items: center;
  align-content: center;
  gap: 12px;
  color: var(--admin-muted);
  font-size: 12px;
  text-align: center;
}

.chart-error { color: #97453d; }
.chart-error p { margin: 0; }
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

@media (max-width: 760px) {
  .card-header,
  .header-controls {
    align-items: stretch;
    flex-direction: column;
  }

  .header-controls {
    width: 100%;
    gap: 7px;
  }

  .summary-badge {
    text-align: left;
  }

  .view-switch button {
    min-height: 42px;
  }

  .inventory-plot {
    min-width: 930px;
  }

  .composition-body {
    grid-template-columns: minmax(92px, .72fr) minmax(120px, 1.28fr);
    gap: 12px;
    padding-inline: 4px;
  }

  .donut-column {
    gap: 8px;
  }

  .inventory-donut {
    width: clamp(92px, 29vw, 152px);
  }

  .composition-row {
    grid-template-columns: 10px minmax(0, 1fr) 42px 15px;
    gap: 7px;
  }

  .composition-row > span:nth-child(2) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .composition-row small {
    display: none;
  }

  .chart-help {
    align-items: flex-start;
    flex-direction: column;
    gap: 4px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bar-stack { transition: none; }
}
</style>
