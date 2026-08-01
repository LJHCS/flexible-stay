<script setup lang="ts">
import { CalendarDays, ChevronLeft, ChevronRight } from "@lucide/vue";
import type {
  RoomCalendarItem,
  RoomOperationsRoom,
} from "~/types/room-operations";

const props = defineProps<{
  rooms: RoomOperationsRoom[];
  items: RoomCalendarItem[];
  selectedDate: string;
}>();

const emit = defineEmits<{
  "update:selectedDate": [value: string];
  selectDate: [value: string];
  selectItem: [item: RoomCalendarItem];
}>();

type CalendarDisplayType =
  | "move-in"
  | "move-out"
  | "hold"
  | "maintenance"
  | "block";

interface CalendarDisplayItem {
  key: string;
  item: RoomCalendarItem;
  label: string;
  startAt: string;
  endAt: string;
  displayType: CalendarDisplayType;
  isRange: boolean;
}

interface CalendarSegment extends CalendarDisplayItem {
  room: RoomOperationsRoom;
  startColumn: number;
  span: number;
  lane: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
}

interface CalendarWeek {
  dates: Date[];
  segments: CalendarSegment[];
  laneCount: number;
}

const DAY_MS = 86_400_000;
const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];
const todayISO = ref("");

onMounted(() => {
  todayISO.value = toISODate(new Date());
});

function parseDate(value: string) {
  const [year = 1970, month = 1, day = 1] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function addDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function toISODate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateSerial(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function differenceInDays(date: Date, baseDate: Date) {
  return Math.round((dateSerial(date) - dateSerial(baseDate)) / DAY_MS);
}

const displayMonth = computed(() => {
  const selected = parseDate(props.selectedDate);
  return new Date(selected.getFullYear(), selected.getMonth(), 1, 12);
});

const monthLabel = computed(() =>
  new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
  }).format(displayMonth.value),
);

const roomById = computed(
  () => new Map(props.rooms.map((room) => [room.id, room])),
);

/**
 * 예약은 체류 기간 막대로 채우지 않고 입주일과 퇴소일을 각각 표시한다.
 * 운영 일정(HOLD/수리)은 기간을 이어서 보여 주고, 판매 중지는 일 단위로
 * 분리해 월 경계에서 잘리거나 다른 날짜를 가리는 문제를 막는다.
 */
const calendarDisplayItems = computed<CalendarDisplayItem[]>(() =>
  props.items.flatMap<CalendarDisplayItem>((item) => {
    if (item.kind === "reservation") {
      const moveInDate = parseDate(item.startAt);
      const moveOutDate = parseDate(item.endAt);

      return [
        {
          key: `${item.id}-move-in`,
          item,
          label: item.startLabel ?? `입주일 · ${item.label}`,
          startAt: item.startAt,
          endAt: toISODate(addDays(moveInDate, 1)),
          displayType: "move-in",
          isRange: false,
        },
        {
          key: `${item.id}-move-out`,
          item,
          label: item.endLabel ?? `퇴소일 · ${item.label}`,
          startAt: item.endAt,
          endAt: toISODate(addDays(moveOutDate, 1)),
          displayType: "move-out",
          isRange: false,
        },
      ];
    }

    if (item.kind === "hold" || item.kind === "maintenance") {
      return [
        {
          key: item.id,
          item,
          label: item.label,
          startAt: item.startAt,
          endAt: item.endAt,
          displayType: item.kind,
          isRange: true,
        },
      ];
    }

    const start = parseDate(item.startAt);
    const end = parseDate(item.endAt);
    const dayCount = Math.max(differenceInDays(end, start), 1);

    return Array.from({ length: dayCount }, (_, dayIndex) => {
      const date = addDays(start, dayIndex);
      return {
        key: `${item.id}-${toISODate(date)}`,
        item,
        label: item.label,
        startAt: toISODate(date),
        endAt: toISODate(addDays(date, 1)),
        displayType: "block",
        isRange: false,
      };
    });
  }),
);

const calendarWeeks = computed<CalendarWeek[]>(() => {
  const gridStart = new Date(displayMonth.value);
  gridStart.setDate(gridStart.getDate() - gridStart.getDay());
  const daysInMonth = new Date(
    displayMonth.value.getFullYear(),
    displayMonth.value.getMonth() + 1,
    0,
    12,
  ).getDate();
  // 고정 6주가 아니라 실제 필요한 주만 생성한다. 짧은 달의 빈 마지막 줄과
  // 일정 레이어가 셀 밖으로 잘리는 문제를 해결한 기존 커밋의 핵심 로직이다.
  const weekCount = Math.ceil(
    (displayMonth.value.getDay() + daysInMonth) / 7,
  );

  return Array.from({ length: weekCount }, (_, weekIndex) => {
    const weekStart = addDays(gridStart, weekIndex * 7);
    const weekEnd = addDays(weekStart, 7);
    const dates = Array.from({ length: 7 }, (_, dayIndex) =>
      addDays(weekStart, dayIndex),
    );

    const overlappingItems = calendarDisplayItems.value
      .filter((displayItem) => {
        if (!roomById.value.has(displayItem.item.roomId)) return false;
        const itemStart = parseDate(displayItem.startAt);
        const itemEnd = parseDate(displayItem.endAt);
        return itemStart < weekEnd && itemEnd > weekStart;
      })
      .sort((itemA, itemB) => {
        const startDifference =
          parseDate(itemA.startAt).getTime() -
          parseDate(itemB.startAt).getTime();
        if (startDifference !== 0) return startDifference;

        const durationA =
          parseDate(itemA.endAt).getTime() -
          parseDate(itemA.startAt).getTime();
        const durationB =
          parseDate(itemB.endAt).getTime() -
          parseDate(itemB.startAt).getTime();
        return durationB - durationA;
      });

    const laneOccupancy: boolean[][] = [];
    const segments = overlappingItems.flatMap<CalendarSegment>(
      (displayItem) => {
        const room = roomById.value.get(displayItem.item.roomId);
        if (!room) return [];

        const originalStart = parseDate(displayItem.startAt);
        const originalEnd = parseDate(displayItem.endAt);
        const clippedStart =
          originalStart < weekStart ? weekStart : originalStart;
        const clippedEnd = originalEnd > weekEnd ? weekEnd : originalEnd;
        const startIndex = differenceInDays(clippedStart, weekStart);
        const span = Math.max(differenceInDays(clippedEnd, clippedStart), 1);

        let lane = laneOccupancy.findIndex((occupiedDays) =>
          Array.from({ length: span }, (_, offset) => startIndex + offset).every(
            (dayIndex) => !occupiedDays[dayIndex],
          ),
        );

        if (lane === -1) {
          lane = laneOccupancy.length;
          laneOccupancy.push(Array.from({ length: 7 }, () => false));
        }

        for (let offset = 0; offset < span; offset += 1) {
          laneOccupancy[lane]![startIndex + offset] = true;
        }

        return [
          {
            ...displayItem,
            room,
            startColumn: startIndex + 1,
            span,
            lane,
            continuesBefore: displayItem.isRange && originalStart < weekStart,
            continuesAfter: displayItem.isRange && originalEnd > weekEnd,
          },
        ];
      },
    );

    return { dates, segments, laneCount: laneOccupancy.length };
  });
});

const visibleItemCount = computed(() => {
  const monthStart = displayMonth.value;
  const monthEnd = new Date(
    monthStart.getFullYear(),
    monthStart.getMonth() + 1,
    1,
    12,
  );

  return calendarDisplayItems.value.filter((displayItem) => {
    if (!roomById.value.has(displayItem.item.roomId)) return false;
    return (
      parseDate(displayItem.startAt) < monthEnd &&
      parseDate(displayItem.endAt) > monthStart
    );
  }).length;
});

function moveMonth(amount: number) {
  const selected = parseDate(props.selectedDate);
  const preferredDay = selected.getDate();
  const targetMonth = new Date(
    selected.getFullYear(),
    selected.getMonth() + amount,
    1,
    12,
  );
  const lastDay = new Date(
    targetMonth.getFullYear(),
    targetMonth.getMonth() + 1,
    0,
    12,
  ).getDate();
  targetMonth.setDate(Math.min(preferredDay, lastDay));
  emit("update:selectedDate", toISODate(targetMonth));
}

function goToToday() {
  emit("update:selectedDate", toISODate(new Date()));
}

function selectDate(date: Date) {
  const value = toISODate(date);
  emit("update:selectedDate", value);
  emit("selectDate", value);
}

function isInDisplayMonth(date: Date) {
  return (
    date.getFullYear() === displayMonth.value.getFullYear() &&
    date.getMonth() === displayMonth.value.getMonth()
  );
}

function weekStyle(week: CalendarWeek) {
  let leadingOutsideDayCount = 0;
  let trailingOutsideDayCount = 0;

  while (
    leadingOutsideDayCount < week.dates.length &&
    !isInDisplayMonth(week.dates[leadingOutsideDayCount]!)
  ) {
    leadingOutsideDayCount += 1;
  }

  while (
    trailingOutsideDayCount < week.dates.length - leadingOutsideDayCount &&
    !isInDisplayMonth(
      week.dates[week.dates.length - 1 - trailingOutsideDayCount]!,
    )
  ) {
    trailingOutsideDayCount += 1;
  }

  return {
    height: `${Math.max(132, 62 + week.laneCount * 24)}px`,
    "--outside-month-leading-width": `${(leadingOutsideDayCount / 7) * 100}%`,
    "--outside-month-trailing-width": `${(trailingOutsideDayCount / 7) * 100}%`,
  };
}

function segmentStyle(segment: CalendarSegment) {
  return {
    gridColumn: `${segment.startColumn} / span ${segment.span}`,
    marginTop: `${42 + segment.lane * 24}px`,
  };
}

function eventLabel(segment: CalendarSegment) {
  return `${segment.room.roomNumber}호 · ${segment.label}`;
}

function eventAriaLabel(segment: CalendarSegment) {
  if (!segment.isRange) {
    return `${segment.room.floor}층 ${eventLabel(segment)}, ${segment.startAt}`;
  }

  return `${segment.room.floor}층 ${eventLabel(segment)}, ${segment.startAt}부터 ${segment.endAt}까지`;
}

function dateAriaLabel(date: Date) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(date);
}
</script>

<template>
  <section class="calendar-card" aria-label="객실 예약 월간 달력">
    <header class="calendar-toolbar">
      <div class="calendar-navigation">
        <button
          type="button"
          class="today-button"
          :disabled="todayISO === selectedDate"
          @click="goToToday"
        >
          오늘
        </button>
        <div class="month-buttons" aria-label="표시 월 이동">
          <button type="button" aria-label="이전 달" @click="moveMonth(-1)">
            <ChevronLeft :size="17" aria-hidden="true" />
          </button>
          <button type="button" aria-label="다음 달" @click="moveMonth(1)">
            <ChevronRight :size="17" aria-hidden="true" />
          </button>
        </div>
        <h3>{{ monthLabel }}</h3>
      </div>

      <div class="calendar-summary">
        <span>{{ rooms.length }}개 객실</span>
        <span>{{ visibleItemCount }}개 표시 일정</span>
      </div>
    </header>

    <div class="calendar-legend">
      <p>
        <CalendarDays :size="15" aria-hidden="true" />
        날짜를 누르면 그날의 일정이 열리고, 일정을 누르면 객실 상세를 확인할 수 있습니다.
      </p>
      <ul aria-label="일정 범례">
        <li><span class="legend legend--move-in" />입주일</li>
        <li><span class="legend legend--move-out" />퇴소일</li>
        <li><span class="legend legend--hold" />임시 HOLD</li>
        <li><span class="legend legend--maintenance" />수리</li>
        <li><span class="legend legend--block" />판매 중지</li>
      </ul>
    </div>

    <div class="calendar-scroll">
      <div
        class="month-calendar"
        role="grid"
        :aria-label="`${monthLabel} 객실 운영 일정`"
      >
        <div class="weekday-row" role="row">
          <div
            v-for="(weekday, index) in WEEKDAY_LABELS"
            :key="weekday"
            role="columnheader"
            :class="{ weekend: index === 0 || index === 6 }"
          >
            {{ weekday }}
          </div>
        </div>

        <div
          v-for="(week, weekIndex) in calendarWeeks"
          :key="toISODate(week.dates[0]!)"
          class="calendar-week"
          :style="weekStyle(week)"
          role="row"
        >
          <div class="week-days">
            <div
              v-for="date in week.dates"
              :key="toISODate(date)"
              class="day-cell"
              :class="{
                'outside-month': !isInDisplayMonth(date),
                weekend: date.getDay() === 0 || date.getDay() === 6,
                selected: toISODate(date) === selectedDate,
                today: toISODate(date) === todayISO,
              }"
              role="gridcell"
            >
              <button
                type="button"
                class="date-number"
                :aria-label="`${dateAriaLabel(date)} 선택`"
                :aria-current="toISODate(date) === todayISO ? 'date' : undefined"
                :aria-pressed="toISODate(date) === selectedDate"
                @click="selectDate(date)"
              >
                <span v-if="date.getDate() === 1">
                  {{ date.getMonth() + 1 }}월
                </span>
                {{ date.getDate() }}
              </button>
            </div>
          </div>

          <div class="calendar-event-layer">
            <button
              v-for="segment in week.segments"
              :key="`${segment.key}-${weekIndex}`"
              type="button"
              class="calendar-event"
              :class="[
                `calendar-event--${segment.displayType}`,
                {
                  'continues-before': segment.continuesBefore,
                  'continues-after': segment.continuesAfter,
                },
              ]"
              :style="segmentStyle(segment)"
              :aria-label="eventAriaLabel(segment)"
              @click.stop="emit('selectItem', segment.item)"
            >
              <span>{{ eventLabel(segment) }}</span>
            </button>
          </div>
        </div>

        <div v-if="rooms.length === 0" class="calendar-empty">
          선택한 조건에 맞는 객실과 일정이 없습니다.
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.calendar-card {
  overflow: hidden;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
}

.calendar-toolbar {
  display: flex;
  min-height: 68px;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--admin-border);
}

.calendar-navigation,
.month-buttons,
.calendar-summary {
  display: flex;
  align-items: center;
}

.calendar-navigation {
  gap: 10px;
}

.calendar-navigation h3 {
  min-width: 112px;
  margin: 0 0 0 3px;
  color: var(--admin-ink);
  font-size: 18px;
  font-weight: 680;
  letter-spacing: -0.025em;
}

.today-button,
.month-buttons button {
  display: inline-grid;
  height: 36px;
  place-items: center;
  border: 1px solid var(--admin-border);
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
}

.today-button {
  padding: 0 13px;
  border-radius: var(--admin-radius-control);
  font-size: 11px;
  font-weight: 650;
}

.today-button:disabled {
  color: var(--admin-muted);
  background: var(--admin-surface);
}

.month-buttons {
  overflow: hidden;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
}

.month-buttons button {
  width: 36px;
  border: 0;
  border-right: 1px solid var(--admin-border);
}

.month-buttons button:last-child {
  border-right: 0;
}

.today-button:not(:disabled):hover,
.month-buttons button:hover {
  color: var(--admin-primary);
  background: var(--admin-surface-soft);
}

.calendar-summary {
  gap: 6px;
}

.calendar-summary span {
  padding: 5px 8px;
  border-radius: var(--admin-radius-status);
  color: var(--admin-muted);
  background: var(--admin-surface);
  font-size: 10px;
  font-weight: 650;
}

.calendar-legend {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 9px 16px;
  border-bottom: 1px solid var(--admin-border);
  background: var(--admin-surface-soft);
}

.calendar-legend p {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: var(--admin-muted);
  font-size: 10px;
}

.calendar-legend ul {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 13px;
  margin: 0;
  padding: 0;
  color: var(--admin-muted);
  font-size: 10px;
  list-style: none;
}

.calendar-legend li {
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.legend {
  width: 8px;
  height: 8px;
  border-radius: 3px;
}

.legend--move-in {
  background: #4f83b2;
}

.legend--move-out {
  background: #c18d25;
}

.legend--hold {
  background: #9277bc;
}

.legend--maintenance {
  background: #c56054;
}

.legend--block {
  background: #77736c;
}

.calendar-scroll {
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-inline: contain;
}

.month-calendar {
  position: relative;
  min-width: 840px;
}

.weekday-row,
.week-days,
.calendar-event-layer {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.weekday-row {
  min-height: 38px;
  border-bottom: 1px solid var(--admin-border);
  background: var(--admin-canvas);
}

.weekday-row > div {
  display: grid;
  place-items: center;
  border-right: 1px solid var(--admin-border);
  color: var(--admin-muted);
  font-size: 10px;
  font-weight: 680;
}

.weekday-row > div:last-child {
  border-right: 0;
}

.weekday-row > div.weekend:first-child {
  color: #b15a50;
}

.weekday-row > div.weekend:last-child {
  color: #55799a;
}

.calendar-week {
  position: relative;
  min-height: 132px;
  border-bottom: 1px solid var(--admin-border);
}

.calendar-week:last-child {
  border-bottom: 0;
}

.week-days {
  position: absolute;
  inset: 0;
}

.day-cell {
  min-width: 0;
  padding: 6px 7px;
  border-right: 1px solid var(--admin-border);
  background: var(--admin-canvas);
}

.day-cell:last-child {
  border-right: 0;
}

.day-cell.weekend {
  background: #fbfaf8;
}

.day-cell.outside-month {
  background: #f7f6f4;
}

.day-cell.selected {
  background: #f0f7f4;
  box-shadow: inset 0 0 0 1px #b8d9d0;
}

.date-number {
  display: inline-flex;
  min-width: 26px;
  height: 26px;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 0 6px;
  border: 0;
  border-radius: 13px;
  color: var(--admin-charcoal);
  background: transparent;
  font-size: 11px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.date-number span {
  font-size: 9px;
  font-weight: 700;
}

.date-number:hover {
  color: var(--admin-primary);
  background: #e8f2ef;
}

.outside-month .date-number {
  color: #aaa69f;
}

.today .date-number {
  color: #fff;
  background: var(--admin-primary);
}

.calendar-event-layer {
  position: absolute;
  z-index: 2;
  inset: 0;
  grid-template-rows: minmax(0, 1fr);
  overflow: hidden;
  pointer-events: none;
}

.calendar-event-layer::before,
.calendar-event-layer::after {
  position: absolute;
  z-index: 4;
  top: 36px;
  bottom: 0;
  background: rgb(247 246 244 / 58%);
  content: "";
  pointer-events: none;
}

.calendar-event-layer::before {
  left: 0;
  width: var(--outside-month-leading-width);
}

.calendar-event-layer::after {
  right: 0;
  width: var(--outside-month-trailing-width);
}

.calendar-event {
  position: relative;
  display: block;
  height: 20px;
  min-width: 0;
  grid-row: 1;
  align-self: start;
  overflow: hidden;
  margin-right: 3px;
  margin-left: 3px;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: 5px;
  color: #fff;
  pointer-events: auto;
  text-align: left;
  white-space: nowrap;
}

.calendar-event span {
  display: block;
  overflow: hidden;
  font-size: 9px;
  font-weight: 680;
  line-height: 18px;
  text-overflow: ellipsis;
}

.calendar-event--move-in {
  border-color: #3d719f;
  background: #4f83b2;
}

.calendar-event--move-out {
  border-color: #a97518;
  background: #c18d25;
}

.calendar-event--hold {
  border-color: #8065aa;
  background: #9277bc;
}

.calendar-event--maintenance {
  border-color: #ad5147;
  background: #c56054;
}

.calendar-event--block {
  border-color: #625f59;
  background: #77736c;
}

.calendar-event.continues-before {
  margin-left: 0;
  border-left-color: transparent;
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}

.calendar-event.continues-after {
  margin-right: 0;
  border-right-color: transparent;
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.calendar-event:hover {
  z-index: 3;
  filter: brightness(0.94);
  box-shadow: 0 2px 6px rgb(45 44 40 / 18%);
}

.calendar-event:focus-visible,
.date-number:focus-visible,
.today-button:focus-visible,
.month-buttons button:focus-visible {
  outline: 2px solid var(--admin-primary);
  outline-offset: 2px;
}

.calendar-empty {
  position: absolute;
  z-index: 4;
  inset: 38px 0 0;
  display: grid;
  min-height: 340px;
  place-items: center;
  color: var(--admin-muted);
  background: rgb(255 255 255 / 86%);
  font-size: 12px;
}

@media (max-width: 900px) {
  .calendar-legend {
    align-items: flex-start;
    flex-direction: column;
    gap: 7px;
  }
}

@media (max-width: 620px) {
  .calendar-toolbar {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;
  }

  .calendar-summary {
    padding-left: 1px;
  }

  .calendar-legend p {
    align-items: flex-start;
  }
}
</style>
