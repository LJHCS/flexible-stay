<script setup lang="ts">
import { formatRoomFloor } from "~/adapters/operator/room-operations-adapter";
import { CalendarDays, ChevronLeft, ChevronRight } from "@lucide/vue";
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";
import type {
  RoomCalendarItem,
  RoomCalendarRange,
  RoomOperationsRoom,
} from "../types";

const props = defineProps<{
  rooms: RoomOperationsRoom[];
  items: RoomCalendarItem[];
  selectedDate: string;
  range: RoomCalendarRange;
}>();

const { workspaceSlug } = useOperatorWorkspaceRoute();

const emit = defineEmits<{
  "update:selectedDate": [value: string];
  selectDate: [value: string];
  selectItem: [item: RoomCalendarItem];
}>();

type TimelineBarType =
  | "reserved"
  | "occupied"
  | "hold"
  | "maintenance"
  | "block";

interface TimelineBar {
  key: string;
  item: RoomCalendarItem;
  type: TimelineBarType;
  label: string;
  startColumn: number;
  span: number;
  lane: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
  showsStart: boolean;
  showsEnd: boolean;
  visibleStartAt: string;
}

interface TimelineRow {
  room: RoomOperationsRoom;
  bars: TimelineBar[];
  laneCount: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ROOM_COLUMN_WIDTH = 152;
const TIMELINE_LANE_HEIGHT = 44;
const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];

const todayISO = ref("");
const calendarScroll = ref<HTMLElement | null>(null);

onMounted(async () => {
  todayISO.value = toISODate(new Date());
  await scrollSelectedDateIntoView();
});

function parseDate(value: string) {
  const [year = 1970, month = 1, day = 1] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

function toISODate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function dateSerial(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function differenceInDays(later: Date, earlier: Date) {
  return Math.round((dateSerial(later) - dateSerial(earlier)) / DAY_MS);
}

function itemEndExclusive(item: RoomCalendarItem) {
  const start = parseDate(item.startAt);
  const end = parseDate(item.endAt);
  return end > start ? end : addDays(start, 1);
}

const rangeStart = computed(() => {
  const selected = parseDate(props.selectedDate);

  if (props.range === "month") {
    return new Date(selected.getFullYear(), selected.getMonth(), 1, 12);
  }

  return selected;
});

const rangeEndExclusive = computed(() => {
  if (props.range === "month") {
    return new Date(
      rangeStart.value.getFullYear(),
      rangeStart.value.getMonth() + 1,
      1,
      12,
    );
  }

  return addDays(rangeStart.value, props.range === "14d" ? 14 : 60);
});

const timelineDates = computed(() => {
  const count = differenceInDays(rangeEndExclusive.value, rangeStart.value);
  return Array.from({ length: count }, (_, index) =>
    addDays(rangeStart.value, index),
  );
});

const dayColumnWidth = computed(() => (props.range === "14d" ? 64 : 44));

const gridTemplate = computed(
  () =>
    `${ROOM_COLUMN_WIDTH}px repeat(${timelineDates.value.length}, ${dayColumnWidth.value}px)`,
);

const timelineWidth = computed(
  () => ROOM_COLUMN_WIDTH + timelineDates.value.length * dayColumnWidth.value,
);

const displayPeriodLabel = computed(() => {
  if (props.range === "month") {
    return new Intl.DateTimeFormat("ko-KR", {
      year: "numeric",
      month: "long",
    }).format(rangeStart.value);
  }

  const end = addDays(rangeEndExclusive.value, -1);
  const startLabel = new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(rangeStart.value);
  const endLabel = new Intl.DateTimeFormat("ko-KR", {
    month: "short",
    day: "numeric",
  }).format(end);
  return `${startLabel} – ${endLabel}`;
});

const periodStepLabel = computed(() => {
  if (props.range === "month") return "한 달";
  return props.range === "14d" ? "14일" : "60일";
});

function classifyItem(item: RoomCalendarItem): TimelineBarType {
  if (item.kind === "hold") return "hold";
  if (item.kind === "maintenance") return "maintenance";
  if (item.kind === "block") return "block";
  return item.status === "reserved" || item.status === "move_in"
    ? "reserved"
    : "occupied";
}

const timelineRows = computed<TimelineRow[]>(() => {
  const itemMap = new Map<string, RoomCalendarItem[]>();

  for (const item of props.items) {
    const roomItems = itemMap.get(item.roomId) ?? [];
    roomItems.push(item);
    itemMap.set(item.roomId, roomItems);
  }

  return props.rooms.map((room) => {
    const candidates = (itemMap.get(room.id) ?? [])
      .filter(
        (item) =>
          parseDate(item.startAt) < rangeEndExclusive.value &&
          itemEndExclusive(item) > rangeStart.value,
      )
      .sort((left, right) => {
        const startDifference =
          dateSerial(parseDate(left.startAt)) -
          dateSerial(parseDate(right.startAt));
        if (startDifference !== 0) return startDifference;
        return (
          dateSerial(itemEndExclusive(right)) -
          dateSerial(itemEndExclusive(left))
        );
      });

    const laneEndIndexes: number[] = [];
    const bars = candidates.map<TimelineBar>((item) => {
      const rawStartIndex = differenceInDays(
        parseDate(item.startAt),
        rangeStart.value,
      );
      const rawEndIndex = differenceInDays(
        itemEndExclusive(item),
        rangeStart.value,
      );
      const clippedStartIndex = Math.max(0, rawStartIndex);
      const clippedEndIndex = Math.min(timelineDates.value.length, rawEndIndex);
      let lane = laneEndIndexes.findIndex(
        (laneEndIndex) => laneEndIndex <= clippedStartIndex,
      );

      if (lane === -1) {
        lane = laneEndIndexes.length;
        laneEndIndexes.push(clippedEndIndex);
      } else {
        laneEndIndexes[lane] = clippedEndIndex;
      }

      return {
        key: `${item.kind}-${item.id}`,
        item,
        type: classifyItem(item),
        label: item.label,
        startColumn: clippedStartIndex + 2,
        span: Math.max(1, clippedEndIndex - clippedStartIndex),
        lane,
        continuesBefore: rawStartIndex < 0,
        continuesAfter: rawEndIndex > timelineDates.value.length,
        showsStart: rawStartIndex >= 0,
        showsEnd: rawEndIndex <= timelineDates.value.length,
        visibleStartAt: toISODate(
          rawStartIndex < 0 ? rangeStart.value : parseDate(item.startAt),
        ),
      };
    });

    return {
      room,
      bars,
      laneCount: Math.max(1, laneEndIndexes.length),
    };
  });
});

const visibleItemCount = computed(() =>
  timelineRows.value.reduce((total, row) => total + row.bars.length, 0),
);

const occupiedCellKeys = computed(() => {
  const keys = new Set<string>();
  const visibleRoomIds = new Set(props.rooms.map((room) => room.id));

  for (const item of props.items) {
    if (!visibleRoomIds.has(item.roomId)) continue;

    const startIndex = Math.max(
      0,
      differenceInDays(parseDate(item.startAt), rangeStart.value),
    );
    const endIndex = Math.min(
      timelineDates.value.length,
      differenceInDays(itemEndExclusive(item), rangeStart.value),
    );

    for (let index = startIndex; index < endIndex; index += 1) {
      const date = timelineDates.value[index];
      if (date) keys.add(`${item.roomId}:${toISODate(date)}`);
    }
  }

  return keys;
});

const todayColumnIndex = computed(() => {
  if (!todayISO.value) return -1;
  return timelineDates.value.findIndex(
    (date) => toISODate(date) === todayISO.value,
  );
});

const todayMarkerStyle = computed(() => ({
  left: `${
    ROOM_COLUMN_WIDTH +
    todayColumnIndex.value * dayColumnWidth.value +
    dayColumnWidth.value / 2
  }px`,
}));

function isWeekend(date: Date) {
  return date.getDay() === 0 || date.getDay() === 6;
}

function isSelected(date: Date) {
  return toISODate(date) === props.selectedDate;
}

function isToday(date: Date) {
  return Boolean(todayISO.value) && toISODate(date) === todayISO.value;
}

function timelineCellHasItem(roomId: string, date: Date) {
  return occupiedCellKeys.value.has(`${roomId}:${toISODate(date)}`);
}

function rowStyle(row: TimelineRow) {
  return {
    gridTemplateColumns: gridTemplate.value,
    gridTemplateRows: `repeat(${row.laneCount}, ${TIMELINE_LANE_HEIGHT}px)`,
    minHeight: `${row.laneCount * TIMELINE_LANE_HEIGHT}px`,
  };
}

function cellStyle(index: number, laneCount: number) {
  return {
    gridColumn: `${index + 2}`,
    gridRow: `1 / span ${laneCount}`,
  };
}

function barStyle(bar: TimelineBar) {
  return {
    gridColumn: `${bar.startColumn} / span ${bar.span}`,
    gridRow: `${bar.lane + 1}`,
  };
}

function selectDate(date: Date) {
  const value = toISODate(date);
  emit("update:selectedDate", value);
  emit("selectDate", value);
}

function selectTimelineItem(bar: TimelineBar) {
  emit("update:selectedDate", bar.visibleStartAt);
  emit("selectItem", bar.item);
}

function movePeriod(direction: -1 | 1) {
  const current = parseDate(props.selectedDate);

  if (props.range === "month") {
    const target = new Date(
      current.getFullYear(),
      current.getMonth() + direction,
      1,
      12,
    );
    const lastDay = new Date(
      target.getFullYear(),
      target.getMonth() + 1,
      0,
      12,
    ).getDate();
    target.setDate(Math.min(current.getDate(), lastDay));
    emit("update:selectedDate", toISODate(target));
    return;
  }

  const dayCount = props.range === "14d" ? 14 : 60;
  emit("update:selectedDate", toISODate(addDays(current, dayCount * direction)));
}

function goToToday() {
  emit("update:selectedDate", toISODate(new Date()));
}

async function scrollSelectedDateIntoView() {
  await nextTick();
  const scrollContainer = calendarScroll.value;
  if (!scrollContainer) return;

  const selectedIndex = timelineDates.value.findIndex(
    (date) => toISODate(date) === props.selectedDate,
  );
  if (selectedIndex < 0) return;

  const selectedCenter =
    ROOM_COLUMN_WIDTH +
    selectedIndex * dayColumnWidth.value +
    dayColumnWidth.value / 2;
  const availableTimelineWidth = Math.max(
    dayColumnWidth.value,
    scrollContainer.clientWidth - ROOM_COLUMN_WIDTH,
  );

  scrollContainer.scrollTo({
    left: Math.max(
      0,
      selectedCenter - ROOM_COLUMN_WIDTH - availableTimelineWidth / 2,
    ),
    behavior: "auto",
  });
}

watch(
  () => [props.selectedDate, props.range],
  () => {
    void scrollSelectedDateIntoView();
  },
);

function newReservationLocation(roomId: string, date: Date) {
  return {
    path: operatorRoutes.reservationNew(workspaceSlug.value),
    query: {
      room_id: roomId,
      check_in: toISODate(date),
    },
  };
}

function dateAriaLabel(date: Date) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(date);
}

function barAriaLabel(bar: TimelineBar, room: RoomOperationsRoom) {
  const continuation = [
    bar.continuesBefore ? "이전 기간부터 계속" : "",
    bar.continuesAfter ? "다음 기간까지 계속" : "",
  ]
    .filter(Boolean)
    .join(", ");
  return [
    `${room.roomNumber}호`,
    bar.label,
    `${bar.item.startAt}부터 ${bar.item.endAt}까지`,
    continuation,
    "상세 보기",
  ]
    .filter(Boolean)
    .join(", ");
}
</script>

<template>
  <section class="calendar-card" aria-labelledby="room-calendar-title">
    <div class="calendar-toolbar">
      <div class="calendar-heading">
        <div class="calendar-heading-icon" aria-hidden="true">
          <CalendarDays :size="20" />
        </div>
        <div>
          <p>객실 운영 타임라인</p>
          <h3 id="room-calendar-title">{{ displayPeriodLabel }}</h3>
        </div>
      </div>

      <div class="calendar-summary" aria-live="polite">
        객실 {{ rooms.length }}개 · 일정 {{ visibleItemCount }}건
      </div>

      <div class="calendar-navigation">
        <button class="today-button" type="button" @click="goToToday">
          오늘
        </button>
        <button
          class="icon-button"
          type="button"
          :aria-label="`이전 ${periodStepLabel} 보기`"
          @click="movePeriod(-1)"
        >
          <ChevronLeft :size="18" aria-hidden="true" />
        </button>
        <button
          class="icon-button"
          type="button"
          :aria-label="`다음 ${periodStepLabel} 보기`"
          @click="movePeriod(1)"
        >
          <ChevronRight :size="18" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div class="timeline-legend" aria-label="일정 상태 범례">
      <span><i class="legend-dot legend-dot--reserved" />예약·입주 예정</span>
      <span><i class="legend-dot legend-dot--occupied" />재실·퇴실 예정</span>
      <span><i class="legend-dot legend-dot--hold" />임시 홀드</span>
      <span><i class="legend-dot legend-dot--maintenance" />정비</span>
      <span><i class="legend-dot legend-dot--block" />판매 중지</span>
      <small>빈 날짜의 +를 누르면 예약 등록 화면으로 이동합니다.</small>
    </div>

    <div
      ref="calendarScroll"
      class="calendar-scroll"
      tabindex="0"
      aria-label="객실 일정 가로 스크롤 영역"
    >
      <div
        class="timeline-calendar"
        role="grid"
        :aria-colcount="timelineDates.length + 1"
        :aria-rowcount="rooms.length + 1"
        aria-labelledby="room-calendar-title"
        :style="{ width: `${timelineWidth}px` }"
      >
        <div
          v-if="todayColumnIndex >= 0"
          class="today-marker"
          :style="todayMarkerStyle"
          aria-hidden="true"
        >
          <span>오늘</span>
        </div>

        <div
          class="timeline-header"
          role="row"
          :style="{ gridTemplateColumns: gridTemplate }"
        >
          <div class="room-column timeline-corner" role="columnheader">
            객실
          </div>
          <div
            v-for="date in timelineDates"
            :key="`header-${toISODate(date)}`"
            class="timeline-date-header"
            :class="{
              'is-weekend': isWeekend(date),
              'is-selected': isSelected(date),
              'is-today': isToday(date),
            }"
            role="columnheader"
          >
            <button
              type="button"
              :aria-label="`${dateAriaLabel(date)} 일정 보기`"
              :aria-current="isToday(date) ? 'date' : undefined"
              @click="selectDate(date)"
            >
              <strong>{{ date.getMonth() + 1 }}.{{ date.getDate() }}</strong>
              <span>{{ WEEKDAY_LABELS[date.getDay()] }}</span>
            </button>
          </div>
        </div>

        <div v-if="timelineRows.length" class="timeline-body" role="rowgroup">
          <div
            v-for="row in timelineRows"
            :key="row.room.id"
            class="timeline-row"
            role="row"
            :style="rowStyle(row)"
          >
            <div class="room-column timeline-room" role="rowheader">
              <strong>{{ row.room.roomNumber }}호</strong>
              <span>{{ row.room.buildingName }} · {{ formatRoomFloor(row.room.floor) }} · {{ row.room.roomTypeName }}</span>
            </div>

            <div
              v-for="(date, dateIndex) in timelineDates"
              :key="`${row.room.id}-${toISODate(date)}`"
              class="timeline-cell"
              :class="{
                'is-weekend': isWeekend(date),
                'is-selected': isSelected(date),
                'is-today': isToday(date),
              }"
              role="gridcell"
              :aria-selected="isSelected(date)"
              :aria-label="`${row.room.roomNumber}호 ${dateAriaLabel(date)}`"
              :style="cellStyle(dateIndex, row.laneCount)"
            >
              <span
                v-if="timelineCellHasItem(row.room.id, date)"
                class="sr-only"
              >일정 있음</span>
              <NuxtLink
                v-else
                class="empty-cell-link"
                :to="newReservationLocation(row.room.id, date)"
                :aria-label="`${row.room.roomNumber}호 ${dateAriaLabel(date)} 예약 등록`"
              >
                <span aria-hidden="true">+</span>
              </NuxtLink>
            </div>

            <button
              v-for="bar in row.bars"
              :key="bar.key"
              class="timeline-bar"
              :class="[
                `timeline-bar--${bar.type}`,
                {
                  'continues-before': bar.continuesBefore,
                  'continues-after': bar.continuesAfter,
                },
              ]"
              type="button"
              :style="barStyle(bar)"
              :aria-label="barAriaLabel(bar, row.room)"
              :title="`${bar.label} · ${bar.item.startAt} ~ ${bar.item.endAt}`"
              @click="selectTimelineItem(bar)"
            >
              <span
                v-if="bar.item.kind === 'reservation' && bar.showsStart"
                class="bar-boundary"
                aria-hidden="true"
              >입</span>
              <span v-if="bar.span >= 2" class="bar-label">{{ bar.label }}</span>
              <span
                v-if="bar.item.kind === 'reservation' && bar.showsEnd"
                class="bar-boundary bar-boundary--end"
                aria-hidden="true"
              >퇴</span>
            </button>
          </div>
        </div>

        <div v-else class="timeline-empty" role="row">
          <div role="gridcell">조건에 맞는 객실이 없습니다.</div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.calendar-card {
  width: 100%;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-surface);
  box-shadow: 0 12px 34px rgb(15 23 42 / 5%);
}

.calendar-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 16px;
  padding: 18px 20px;
  border-bottom: 1px solid var(--admin-border);
}

.calendar-heading {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.calendar-heading-icon {
  display: grid;
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 11px;
  color: var(--admin-primary);
  background: color-mix(in srgb, var(--admin-primary) 10%, white);
}

.calendar-heading p,
.calendar-heading h3 {
  margin: 0;
}

.calendar-heading p {
  margin-bottom: 2px;
  color: var(--admin-muted);
  font-size: 0.75rem;
  font-weight: 700;
}

.calendar-heading h3 {
  overflow: hidden;
  color: var(--admin-ink);
  font-size: 1rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.calendar-summary {
  color: var(--admin-muted);
  font-size: 0.78rem;
  font-weight: 700;
  white-space: nowrap;
}

.calendar-navigation {
  display: flex;
  align-items: center;
  gap: 6px;
}

.today-button,
.icon-button {
  min-height: 36px;
  border: 1px solid var(--admin-border-strong);
  border-radius: var(--admin-radius-control);
  color: var(--admin-ink);
  background: var(--admin-surface);
  cursor: pointer;
}

.today-button {
  padding: 0 13px;
  font-size: 0.78rem;
  font-weight: 800;
}

.icon-button {
  display: grid;
  width: 36px;
  padding: 0;
  place-items: center;
}

.today-button:hover,
.icon-button:hover {
  border-color: var(--admin-primary);
  color: var(--admin-primary);
}

.timeline-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 11px 20px;
  border-bottom: 1px solid var(--admin-border);
  color: var(--admin-muted);
  background: var(--admin-surface-soft);
  font-size: 0.72rem;
}

.timeline-legend > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
}

.timeline-legend small {
  margin-left: auto;
  font-size: inherit;
}

.legend-dot {
  width: 9px;
  height: 9px;
  border-radius: 3px;
}

.legend-dot--reserved {
  background: #2563eb;
}

.legend-dot--occupied {
  background: #0f766e;
}

.legend-dot--hold {
  border: 1px dashed #8b5cf6;
  background: #ede9fe;
}

.legend-dot--maintenance {
  background: #d97706;
}

.legend-dot--block {
  background: #64748b;
}

.calendar-scroll {
  position: relative;
  width: 100%;
  max-width: 100%;
  max-height: min(70vh, 720px);
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.timeline-calendar {
  position: relative;
  min-width: 100%;
  background: var(--admin-surface);
}

.timeline-header {
  position: sticky;
  z-index: 20;
  top: 0;
  display: grid;
  min-height: 56px;
  border-bottom: 1px solid var(--admin-border-strong);
  background: var(--admin-surface);
}

.room-column {
  position: sticky;
  left: 0;
  width: 152px;
  border-right: 1px solid var(--admin-border-strong);
  background: var(--admin-surface);
}

.timeline-corner {
  z-index: 23;
  display: flex;
  align-items: center;
  padding: 0 16px;
  color: var(--admin-muted);
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.timeline-date-header {
  min-width: 0;
  border-right: 1px solid var(--admin-border);
  background: var(--admin-surface);
}

.timeline-date-header.is-weekend {
  background: #f8fafc;
}

.timeline-date-header.is-selected {
  background: color-mix(in srgb, var(--admin-primary) 8%, white);
}

.timeline-date-header button {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 56px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 4px 2px;
  border: 0;
  color: var(--admin-ink);
  background: transparent;
  cursor: pointer;
}

.timeline-date-header strong {
  font-size: 0.72rem;
  line-height: 1;
  white-space: nowrap;
}

.timeline-date-header span {
  color: var(--admin-muted);
  font-size: 0.66rem;
}

.timeline-date-header.is-today strong {
  color: var(--admin-primary);
}

.timeline-body {
  position: relative;
}

.timeline-row {
  position: relative;
  display: grid;
  isolation: isolate;
  border-bottom: 1px solid var(--admin-border);
}

.timeline-row:last-child {
  border-bottom: 0;
}

.timeline-room {
  z-index: 12;
  display: flex;
  grid-column: 1;
  grid-row: 1 / -1;
  flex-direction: column;
  justify-content: center;
  min-height: 34px;
  padding: 7px 12px 7px 16px;
  box-shadow: 6px 0 12px -12px rgb(15 23 42 / 55%);
}

.timeline-room strong,
.timeline-room span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.timeline-room strong {
  color: var(--admin-ink);
  font-size: 0.78rem;
}

.timeline-room span {
  margin-top: 2px;
  color: var(--admin-muted);
  font-size: 0.65rem;
}

.timeline-cell {
  position: relative;
  z-index: 1;
  min-width: 0;
  border-right: 1px solid var(--admin-border);
  background: var(--admin-surface);
}

.timeline-cell.is-weekend {
  background: #fafbfc;
}

.timeline-cell.is-selected {
  background: color-mix(in srgb, var(--admin-primary) 5%, white);
}

.empty-cell-link {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: transparent;
  text-decoration: none;
}

.empty-cell-link span {
  display: grid;
  width: 20px;
  height: 20px;
  place-items: center;
  border-radius: 6px;
  font-size: 0.9rem;
  font-weight: 800;
}

.timeline-cell:hover .empty-cell-link,
.empty-cell-link:focus-visible {
  color: var(--admin-primary);
  background: color-mix(in srgb, var(--admin-primary) 5%, transparent);
}

.timeline-bar {
  position: relative;
  z-index: 5;
  align-self: center;
  display: flex;
  height: 32px;
  min-width: 0;
  align-items: center;
  gap: 4px;
  margin: 2px;
  padding: 0 7px;
  overflow: hidden;
  border: 0;
  border-radius: 6px;
  color: white;
  box-shadow: 0 2px 6px rgb(15 23 42 / 12%);
  cursor: pointer;
}

.timeline-bar:hover {
  filter: brightness(0.95);
  transform: translateY(-1px);
}

.timeline-bar--reserved {
  background: #2563eb;
}

.timeline-bar--occupied {
  background: #0f766e;
}

.timeline-bar--hold {
  border: 1px dashed #7c3aed;
  color: #5b21b6;
  background: #ede9fe;
  box-shadow: none;
}

.timeline-bar--maintenance {
  background: #d97706;
}

.timeline-bar--block {
  background: #64748b;
}

.timeline-bar.continues-before {
  margin-left: 0;
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}

.timeline-bar.continues-after {
  margin-right: 0;
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.timeline-bar.continues-before::before,
.timeline-bar.continues-after::after {
  flex: 0 0 auto;
  font-size: 0.78rem;
  font-weight: 900;
}

.timeline-bar.continues-before::before {
  content: "‹";
}

.timeline-bar.continues-after::after {
  content: "›";
}

.bar-boundary {
  display: inline-grid;
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  place-items: center;
  border-radius: 4px;
  color: currentcolor;
  background: rgb(255 255 255 / 22%);
  font-size: 0.62rem;
  font-weight: 900;
  line-height: 1;
}

.bar-boundary--end {
  margin-left: auto;
}

.bar-label {
  min-width: 0;
  overflow: hidden;
  font-size: 0.68rem;
  font-weight: 800;
  line-height: 1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.today-marker {
  position: absolute;
  z-index: 10;
  top: 0;
  bottom: 0;
  width: 2px;
  pointer-events: none;
  background: #ef4444;
  box-shadow: 0 0 0 1px rgb(255 255 255 / 60%);
}

.today-marker span {
  position: sticky;
  top: 3px;
  display: block;
  width: max-content;
  padding: 2px 5px;
  border-radius: 999px;
  color: white;
  background: #ef4444;
  font-size: 0.6rem;
  font-weight: 900;
  transform: translateX(-50%);
}

.timeline-empty {
  display: grid;
  min-height: 132px;
  place-items: center;
  color: var(--admin-muted);
  font-size: 0.82rem;
}

.today-button:focus-visible,
.icon-button:focus-visible,
.timeline-date-header button:focus-visible,
.timeline-bar:focus-visible,
.calendar-scroll:focus-visible {
  position: relative;
  z-index: 30;
  outline: 3px solid color-mix(in srgb, var(--admin-primary) 28%, transparent);
  outline-offset: -3px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

@media (max-width: 760px) {
  .calendar-toolbar {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 12px;
    padding: 16px;
  }

  .calendar-summary {
    grid-column: 1 / -1;
    grid-row: 2;
  }

  .timeline-legend {
    padding: 10px 16px;
  }

  .timeline-legend small {
    flex-basis: 100%;
    margin-left: 0;
  }

  .calendar-scroll {
    max-height: 68vh;
  }
}

@media (pointer: coarse) {
  .timeline-bar {
    height: 44px;
    margin-block: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .timeline-bar:hover {
    transform: none;
  }
}
</style>
