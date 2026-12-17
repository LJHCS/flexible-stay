<script setup lang="ts">
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Info,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "@lucide/vue";
import OperationsDialog from "../../operations/components/OperationsDialog.vue";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";
import {
  formatRoomFloor,
  getTodayInTimeZone,
  roomOperationsStatusOptions,
  type OperatorRoomOperationsAdapter,
} from "~/adapters/operator/room-operations-adapter";
import type {
  RoomCalendarItem,
  RoomCalendarRange,
  RoomOperationsQueryState,
  RoomOperationsRoom,
  RoomOperationsSort,
  RoomOperationsView,
  RoomOperationalStatus,
} from "../types";
import RoomCalendar from "./RoomCalendar.vue";
import RoomDateAgendaDialog from "./RoomDateAgendaDialog.vue";
import RoomDetailDrawer from "./RoomDetailDrawer.vue";
import RoomMonthCalendar from "./RoomMonthCalendar.vue";
import RoomStatusBoard from "./RoomStatusBoard.vue";

const route = useRoute();
const router = useRouter();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $roomOperationsAdapter } = useNuxtApp() as unknown as {
  $roomOperationsAdapter?: OperatorRoomOperationsAdapter;
};
const defaultOperationsDate = getTodayInTimeZone();

const statusOrder: RoomOperationalStatus[] = [
  "blocked",
  "maintenance",
  "move_out",
  "occupied",
  "move_in",
  "reserved",
  "active_hold",
  "available",
];
const validStatuses = new Set<RoomOperationalStatus>(statusOrder);
const validSorts = new Set<RoomOperationsSort>([
  "room_number",
  "floor",
  "status",
]);
const validRanges = new Set<RoomCalendarRange>(["14d", "month", "60d"]);

function firstQueryValue(value: unknown) {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : "";
  return typeof value === "string" ? value : "";
}

function toISODate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidISODate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && toISODate(date) === value;
}

function parseStatuses(value: unknown) {
  const statuses = firstQueryValue(value)
    .split(",")
    .filter((status): status is RoomOperationalStatus =>
      validStatuses.has(status as RoomOperationalStatus),
    );

  return [...new Set(statuses)].sort(
    (statusA, statusB) =>
      statusOrder.indexOf(statusA) - statusOrder.indexOf(statusB),
  );
}

function parseQuery(query: Record<string, unknown>): RoomOperationsQueryState {
  const rawView = firstQueryValue(query.view);
  const rawDate = firstQueryValue(query.date);
  const rawBuildingId = firstQueryValue(query.building_id).trim().slice(0, 80);
  const rawFloor = firstQueryValue(query.floor).trim().slice(0, 40);
  const rawRoomTypeId = firstQueryValue(query.room_type);
  const rawSort = firstQueryValue(query.sort) as RoomOperationsSort;
  const rawRange = firstQueryValue(query.range) as RoomCalendarRange;

  return {
    view: rawView === "calendar" ? "calendar" : "status",
    date: isValidISODate(rawDate) ? rawDate : defaultOperationsDate,
    buildingId: rawBuildingId,
    floor: rawFloor || null,
    roomTypeId: rawRoomTypeId || "all",
    statuses: parseStatuses(query.status),
    sellableOnly: firstQueryValue(query.sellable) === "true",
    query: firstQueryValue(query.q).trim().slice(0, 80),
    sort: validSorts.has(rawSort) ? rawSort : "room_number",
    range: validRanges.has(rawRange) ? rawRange : "month",
  };
}

function serializeQuery(state: RoomOperationsQueryState) {
  const query: Record<string, string> = {
    view: state.view,
    date: state.date,
  };

  if (state.buildingId) query.building_id = state.buildingId;
  if (state.floor !== null) query.floor = state.floor;
  if (state.roomTypeId !== "all") query.room_type = state.roomTypeId;
  if (state.statuses.length) {
    query.status = [...new Set(state.statuses)]
      .sort(
        (statusA, statusB) =>
          statusOrder.indexOf(statusA) - statusOrder.indexOf(statusB),
      )
      .join(",");
  }
  if (state.sellableOnly) query.sellable = "true";

  const searchQuery = state.query.trim().slice(0, 80);
  if (searchQuery) query.q = searchQuery;
  if (state.sort !== "room_number") query.sort = state.sort;
  if (state.view === "calendar") query.range = state.range;

  return query;
}

function queryKey(query: Record<string, unknown>) {
  return Object.keys(query)
    .sort()
    .map((key) => `${key}=${firstQueryValue(query[key])}`)
    .join("&");
}

const queryState = reactive<RoomOperationsQueryState>(
  parseQuery(route.query as Record<string, unknown>),
);
const activeView = toRef(queryState, "view");
const selectedDate = toRef(queryState, "date");
const selectedBuildingId = toRef(queryState, "buildingId");
const { properties, selectedPropertyId } = useOperatorPropertyScope();
const branches = computed(() => properties.value.filter(p => p.id !== "all"));
const pickingBranch = ref(false);
const registrationMode = ref<"1" | "bulk">("1");
function registerRoom(id: string) {
  pickingBranch.value = false;
  return router.push({ path: operatorRoutes.building(workspaceSlug.value, id), query: { create_room: registrationMode.value } });
}
function startRegistration(mode: "1" | "bulk") {
  registrationMode.value = mode;
  const id = selectedBuildingId.value || selectedPropertyId.value;
  const branch = branches.value.find(p => p.id === id);
  if (branch) return registerRoom(branch.id);
  if (branches.value.length === 1) return registerRoom(branches.value[0]!.id);
  if (!branches.value.length) return router.push(operatorRoutes.buildingNew(workspaceSlug.value));
  pickingBranch.value = true;
}
const selectedFloor = toRef(queryState, "floor");
const selectedRoomTypeId = toRef(queryState, "roomTypeId");
const selectedStatuses = toRef(queryState, "statuses");
const sellableOnly = toRef(queryState, "sellableOnly");
const searchQuery = toRef(queryState, "query");
const sortBy = toRef(queryState, "sort");
const calendarRange = toRef(queryState, "range");

const selectedRoom = ref<RoomOperationsRoom | null>(null);
const selectedCalendarItem = ref<RoomCalendarItem | null>(null);
const isDateAgendaOpen = ref(false);
const previousTrigger = ref<HTMLElement | null>(null);
const statusTab = ref<HTMLButtonElement | null>(null);
const calendarTab = ref<HTMLButtonElement | null>(null);
const sourceRooms = ref<RoomOperationsRoom[]>([]);
const sourceCalendarItems = ref<RoomCalendarItem[]>([]);
const loadState = ref<"loading" | "ready" | "error">("loading");
const loadError = ref("");
let replaceScheduled = false;
let loadSequence = 0;

async function syncRoute(mode: "push" | "replace") {
  const query = serializeQuery(queryState);
  if (queryKey(route.query as Record<string, unknown>) === queryKey(query)) return;

  const location = { path: operatorRoutes.rooms(workspaceSlug.value), query };
  if (mode === "push") {
    await router.push(location);
  } else {
    await router.replace(location);
  }
}

function scheduleQueryReplace() {
  if (!import.meta.client || replaceScheduled) return;
  replaceScheduled = true;
  queueMicrotask(() => {
    replaceScheduled = false;
    void syncRoute("replace");
  });
}

watch(
  () => route.query,
  (query) => {
    const parsed = parseQuery(query as Record<string, unknown>);
    const didViewChange = parsed.view !== queryState.view;
    Object.assign(queryState, parsed);

    if (didViewChange) {
      selectedRoom.value = null;
      selectedCalendarItem.value = null;
      isDateAgendaOpen.value = false;
    }

    scheduleQueryReplace();
  },
  { deep: true },
);

watch(
  () => [
    queryState.date,
    queryState.buildingId,
    queryState.floor,
    queryState.roomTypeId,
    queryState.statuses.join(","),
    queryState.sellableOnly,
    queryState.query,
    queryState.sort,
    queryState.range,
  ],
  scheduleQueryReplace,
);

onMounted(scheduleQueryReplace);

function addDays(value: string, amount: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return toISODate(date);
}

async function loadOperations() {
  const sequence = ++loadSequence;
  loadState.value = "loading";
  loadError.value = "";
  try {
    if (!$roomOperationsAdapter) {
      throw new Error("객실 운영 데이터 연결을 초기화하지 못했습니다.");
    }
    const snapshot = await $roomOperationsAdapter.getOperations(
      workspaceSlug.value,
      {
        selectedDate: selectedDate.value,
        fromDate: addDays(selectedDate.value, -62),
        toDate: addDays(selectedDate.value, 63),
        buildingId: selectedBuildingId.value || undefined,
      },
    );
    if (sequence !== loadSequence) return;
    sourceRooms.value = [...snapshot.rooms];
    sourceCalendarItems.value = [...snapshot.calendarItems];
    if (selectedRoom.value) {
      selectedRoom.value =
        sourceRooms.value.find((room) => room.id === selectedRoom.value?.id) ??
        null;
    }
    if (selectedCalendarItem.value) {
      selectedCalendarItem.value =
        sourceCalendarItems.value.find(
          (item) => item.id === selectedCalendarItem.value?.id,
        ) ?? null;
    }
    loadState.value = "ready";
  } catch (error) {
    if (sequence !== loadSequence) return;
    sourceRooms.value = [];
    sourceCalendarItems.value = [];
    loadError.value =
      error instanceof Error
        ? error.message
        : "객실 운영 데이터를 불러오지 못했습니다.";
    loadState.value = "error";
  }
}

watch([workspaceSlug, selectedDate, selectedBuildingId], () => {
  if (import.meta.client) void loadOperations();
});

onMounted(() => void loadOperations());

const datedRooms = computed(() => sourceRooms.value);

const floors = computed(() =>
  [...new Set(sourceRooms.value.map((room) => room.floor))].sort((floorA, floorB) =>
    floorB.localeCompare(floorA, "ko", { numeric: true }),
  ),
);

const roomTypes = computed(() => {
  const roomTypeById = new Map(
    sourceRooms.value.map((room) => [
      room.roomTypeId,
      { id: room.roomTypeId, name: room.roomTypeName },
    ]),
  );
  return [...roomTypeById.values()].sort((roomTypeA, roomTypeB) =>
    roomTypeA.name.localeCompare(roomTypeB.name, "ko"),
  );
});

const filteredRooms = computed(() => {
  const normalizedSearchQuery = searchQuery.value
    .trim()
    .toLocaleLowerCase("ko");
  const rooms = datedRooms.value.filter((room) => {
    if (selectedFloor.value !== null && room.floor !== selectedFloor.value) {
      return false;
    }
    if (
      selectedRoomTypeId.value !== "all" &&
      room.roomTypeId !== selectedRoomTypeId.value
    ) {
      return false;
    }
    if (
      selectedStatuses.value.length &&
      !selectedStatuses.value.includes(room.status)
    ) {
      return false;
    }
    if (
      sellableOnly.value &&
      !room.isSellable
    ) {
      return false;
    }
    if (
      normalizedSearchQuery &&
      !`${room.buildingName} ${room.roomNumber} ${room.roomTypeName}`
        .toLocaleLowerCase("ko")
        .includes(normalizedSearchQuery)
    ) {
      return false;
    }
    return true;
  });

  return [...rooms].sort((roomA, roomB) => {
    if (sortBy.value === "floor") {
      return (
        roomB.floor.localeCompare(roomA.floor, "ko", { numeric: true }) ||
        roomA.roomNumber.localeCompare(roomB.roomNumber, "ko", { numeric: true })
      );
    }
    if (sortBy.value === "status") {
      return (
        statusOrder.indexOf(roomA.status) - statusOrder.indexOf(roomB.status) ||
        roomA.roomNumber.localeCompare(roomB.roomNumber, "ko", { numeric: true })
      );
    }
    return roomA.roomNumber.localeCompare(roomB.roomNumber, "ko", {
      numeric: true,
    });
  });
});

const visibleCalendarItems = computed(() => {
  const visibleRoomIds = new Set(filteredRooms.value.map((room) => room.id));
  return sourceCalendarItems.value.filter((item) =>
    visibleRoomIds.has(item.roomId),
  );
});

const visibleSellableRoomIds = computed(() =>
  filteredRooms.value
    .filter((room) => room.isSellable)
    .map((room) => room.id),
);

const activeFilterCount = computed(
  () =>
    Number(selectedFloor.value !== null) +
    Number(selectedRoomTypeId.value !== "all") +
    selectedStatuses.value.length +
    Number(sellableOnly.value) +
    Number(Boolean(searchQuery.value.trim())),
);

function formatFullDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(`${value}T12:00:00`));
}

const selectedDateLabel = computed(() => formatFullDate(selectedDate.value));

function moveDate(amount: number) {
  const date = new Date(`${selectedDate.value}T12:00:00`);
  date.setDate(date.getDate() + amount);
  selectedDate.value = toISODate(date);
}

function statusLabel(status: RoomOperationalStatus) {
  return (
    roomOperationsStatusOptions.find((option) => option.value === status)
      ?.label ?? status
  );
}

function roomTypeLabel(roomTypeId: string) {
  return (
    roomTypes.value.find((roomType) => roomType.id === roomTypeId)?.name ??
    roomTypeId
  );
}

function toggleStatus(status: RoomOperationalStatus) {
  selectedStatuses.value = selectedStatuses.value.includes(status)
    ? selectedStatuses.value.filter((item) => item !== status)
    : [...selectedStatuses.value, status].sort(
        (statusA, statusB) =>
          statusOrder.indexOf(statusA) - statusOrder.indexOf(statusB),
      );
}

function removeStatus(status: RoomOperationalStatus) {
  selectedStatuses.value = selectedStatuses.value.filter(
    (item) => item !== status,
  );
}

function resetFilters() {
  selectedFloor.value = null;
  selectedRoomTypeId.value = "all";
  selectedStatuses.value = [];
  sellableOnly.value = false;
  searchQuery.value = "";
  sortBy.value = "room_number";
}

async function setView(view: RoomOperationsView) {
  if (view === activeView.value) return;
  selectedRoom.value = null;
  isDateAgendaOpen.value = false;
  activeView.value = view;
  await syncRoute("push");
}

async function handleTabKeydown(
  event: KeyboardEvent,
  view: RoomOperationsView,
) {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();

  const nextView =
    event.key === "ArrowLeft" || event.key === "Home"
      ? "status"
      : event.key === "ArrowRight" || event.key === "End"
        ? "calendar"
        : view;
  await setView(nextView);
  await nextTick();
  (nextView === "status" ? statusTab.value : calendarTab.value)?.focus();
}

function handleMobileViewChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  if (value === "status" || value === "calendar") void setView(value);
}

function openRoom(
  room: RoomOperationsRoom,
  calendarItem: RoomCalendarItem | null = null,
) {
  if (import.meta.client) {
    previousTrigger.value = document.activeElement as HTMLElement;
  }
  selectedCalendarItem.value = calendarItem;
  selectedRoom.value = room;
}

function openCalendarItem(item: RoomCalendarItem) {
  const room = datedRooms.value.find((candidate) => candidate.id === item.roomId);
  if (room) openRoom(room, item);
}

function openDateAgenda(date: string) {
  selectedDate.value = date;
  isDateAgendaOpen.value = true;
}

function openDateAgendaItem(item: RoomCalendarItem) {
  openCalendarItem(item);
}

async function closeRoom() {
  selectedRoom.value = null;
  selectedCalendarItem.value = null;
  await nextTick();
  previousTrigger.value?.focus();
}

async function handleRoomOperationChanged() {
  await loadOperations();
}

async function closeDateAgenda() {
  if (selectedRoom.value) {
    await closeRoom();
  }
  isDateAgendaOpen.value = false;
}
</script>

<template>
  <div class="room-operations-page">
    <header class="page-header">
      <div class="page-heading">
        <span class="page-kicker">객실 재고 · 운영 보드</span>
        <h1>객실 현황</h1>
        <p>날짜별 객실 상태를 확인하고 예약·현장 일정을 이어서 처리하세요.</p>
        <span class="data-badge">
          <Info :size="13" aria-hidden="true" />
          {{ selectedDateLabel }} · 예약과 판매 제한에서 계산
        </span>
      </div>

      <div class="page-actions">
        <div class="date-navigation" aria-label="객실 운영 기준 날짜">
          <button
            type="button"
            class="icon-button"
            aria-label="이전 날짜"
            @click="moveDate(-1)"
          >
            <ChevronLeft :size="17" aria-hidden="true" />
          </button>
          <label class="date-picker">
            <CalendarDays :size="16" aria-hidden="true" />
            <span>{{ selectedDateLabel }}</span>
            <input v-model="selectedDate" type="date" aria-label="기준 날짜 선택" />
          </label>
          <button
            type="button"
            class="icon-button"
            aria-label="다음 날짜"
            @click="moveDate(1)"
          >
            <ChevronRight :size="17" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="base-date-button"
            :disabled="selectedDate === defaultOperationsDate"
            @click="selectedDate = defaultOperationsDate"
          >
            오늘
          </button>
        </div>

        <button class="register-room" @click="startRegistration('1')">
          <DoorOpen :size="16" aria-hidden="true"/> 객실 등록
        </button>
        <button v-if="branches.length" class="register-room" @click="startRegistration('bulk')">
          <Plus :size="16" aria-hidden="true"/> 객실 일괄 등록
        </button>
        <NuxtLink
          :to="operatorRoutes.reservationNew(workspaceSlug)"
          class="primary-action"
        >
          <Plus :size="17" aria-hidden="true" />
          예약 등록
        </NuxtLink>
      </div>
    </header>

    <OperationsDialog :open="pickingBranch" title="객실을 등록할 지점 선택" @close="pickingBranch = false">
      <div class="branch-picker">
        <button v-for="branch in branches" :key="branch.id" class="register-room" @click="registerRoom(branch.id)">
          {{ branch.name }} · {{ branch.description }}
        </button>
      </div>
    </OperationsDialog>

    <section class="operations-section" aria-labelledby="operations-title">
      <header class="operations-header">
        <div>
          <h2 id="operations-title">
            {{ selectedBuildingId ? "선택 숙소 객실" : "전체 숙소 객실" }}
          </h2>
          <p aria-live="polite">
            <template v-if="loadState === 'loading'">객실 데이터를 불러오는 중입니다.</template>
            <template v-else>
              전체 {{ datedRooms.length }}실 중 {{ filteredRooms.length }}실이
              표시됩니다.
            </template>
          </p>
        </div>

        <div class="view-tabs" role="tablist" aria-label="객실 운영 보기 전환">
          <button
            id="room-status-tab"
            ref="statusTab"
            type="button"
            role="tab"
            aria-controls="room-status-panel"
            :aria-selected="activeView === 'status'"
            :tabindex="activeView === 'status' ? 0 : -1"
            :class="{ active: activeView === 'status' }"
            @click="setView('status')"
            @keydown="handleTabKeydown($event, 'status')"
          >
            <DoorOpen :size="16" aria-hidden="true" />
            객실 현황
          </button>
          <button
            id="room-calendar-tab"
            ref="calendarTab"
            type="button"
            role="tab"
            aria-controls="room-calendar-panel"
            :aria-selected="activeView === 'calendar'"
            :tabindex="activeView === 'calendar' ? 0 : -1"
            :class="{ active: activeView === 'calendar' }"
            @click="setView('calendar')"
            @keydown="handleTabKeydown($event, 'calendar')"
          >
            <CalendarDays :size="16" aria-hidden="true" />
            예약 달력
          </button>
        </div>

        <label class="view-select">
          <span>보기 방식</span>
          <select :value="activeView" @change="handleMobileViewChange">
            <option value="status">객실 현황</option>
            <option value="calendar">예약 달력</option>
          </select>
        </label>
      </header>

      <div class="filter-panel">
        <div class="filter-row">
          <div class="floor-filter" role="group" aria-label="층 선택">
            <button
              type="button"
              :aria-pressed="selectedFloor === null"
              :class="{ active: selectedFloor === null }"
              @click="selectedFloor = null"
            >
              전체 층
            </button>
            <button
              v-for="floor in floors"
              :key="floor"
              type="button"
              :aria-pressed="selectedFloor === floor"
              :class="{ active: selectedFloor === floor }"
              @click="selectedFloor = floor"
            >
              {{ formatRoomFloor(floor) }}
            </button>
          </div>

          <label class="select-control">
            <span class="sr-only">객실 타입</span>
            <select v-model="selectedRoomTypeId">
              <option value="all">전체 객실 타입</option>
              <option
                v-for="roomType in roomTypes"
                :key="roomType.id"
                :value="roomType.id"
              >
                {{ roomType.name }}
              </option>
            </select>
          </label>

          <details class="status-filter">
            <summary>
              <SlidersHorizontal :size="15" aria-hidden="true" />
              객실 상태
              <span v-if="selectedStatuses.length">
                {{ selectedStatuses.length }}
              </span>
            </summary>
            <div class="status-menu">
              <label
                v-for="option in roomOperationsStatusOptions"
                :key="option.value"
              >
                <input
                  type="checkbox"
                  :checked="selectedStatuses.includes(option.value)"
                  @change="toggleStatus(option.value)"
                />
                <span>{{ option.label }}</span>
              </label>
            </div>
          </details>

          <label class="search-control">
            <Search :size="16" aria-hidden="true" />
            <span class="sr-only">객실 번호 또는 타입 검색</span>
            <input
              v-model="searchQuery"
              type="search"
              maxlength="80"
              placeholder="숙소·객실 번호 검색"
            />
          </label>

          <label class="select-control select-control--sort">
            <span class="sr-only">객실 정렬</span>
            <select v-model="sortBy">
              <option value="room_number">객실 번호순</option>
              <option value="floor">높은 층순</option>
              <option value="status">조치 우선순</option>
            </select>
          </label>
        </div>

        <div v-if="activeFilterCount" class="active-filters">
          <span>적용된 필터 {{ activeFilterCount }}</span>
          <button
            v-if="selectedFloor !== null"
            type="button"
            @click="selectedFloor = null"
          >
            {{ formatRoomFloor(selectedFloor) }} <X :size="12" aria-hidden="true" />
          </button>
          <button
            v-if="selectedRoomTypeId !== 'all'"
            type="button"
            @click="selectedRoomTypeId = 'all'"
          >
            {{ roomTypeLabel(selectedRoomTypeId) }}
            <X :size="12" aria-hidden="true" />
          </button>
          <button
            v-if="sellableOnly"
            type="button"
            @click="sellableOnly = false"
          >
            판매 가능 재고 <X :size="12" aria-hidden="true" />
          </button>
          <button
            v-for="status in selectedStatuses"
            :key="status"
            type="button"
            @click="removeStatus(status)"
          >
            {{ statusLabel(status) }} <X :size="12" aria-hidden="true" />
          </button>
          <button v-if="searchQuery" type="button" @click="searchQuery = ''">
            “{{ searchQuery }}” <X :size="12" aria-hidden="true" />
          </button>
          <button type="button" class="reset-filter" @click="resetFilters">
            모두 초기화
          </button>
        </div>
      </div>

      <div v-if="activeView === 'calendar'" class="calendar-range-row">
        <label class="calendar-range-control">
          <span>달력 범위</span>
          <select v-model="calendarRange">
            <option value="month">월간</option>
            <option value="14d">14일 타임라인</option>
            <option value="60d">60일 타임라인</option>
          </select>
        </label>
      </div>

      <section
        v-if="loadState === 'loading'"
        class="data-state"
        aria-live="polite"
      >
        <span class="data-state__spinner" aria-hidden="true" />
        <strong>객실 운영 데이터를 불러오고 있습니다.</strong>
        <p>예약, HOLD, 판매 제한 일정을 선택 날짜에 맞춰 계산합니다.</p>
      </section>

      <section v-else-if="loadState === 'error'" class="data-state data-state--error" role="alert">
        <strong>객실 운영 데이터를 불러오지 못했습니다.</strong>
        <p>{{ loadError }}</p>
        <button type="button" @click="loadOperations">다시 시도</button>
      </section>

      <section v-else-if="datedRooms.length === 0" class="data-state">
        <DoorOpen :size="24" aria-hidden="true" />
        <strong>등록된 객실이 없습니다.</strong>
        <p>지점에 판매 상품을 만들고 객실 번호를 등록해 주세요.</p>
        <button class="register-room" @click="startRegistration('1')">{{ branches.length ? "객실 등록" : "지점 등록" }}</button>
      </section>

      <div
        v-else-if="activeView === 'status'"
        id="room-status-panel"
        role="tabpanel"
        aria-labelledby="room-status-tab"
        tabindex="0"
      >
        <RoomStatusBoard
          :rooms="filteredRooms"
          @select="openRoom"
          @reset="resetFilters"
        />
      </div>

      <div
        v-else
        id="room-calendar-panel"
        role="tabpanel"
        aria-labelledby="room-calendar-tab"
        tabindex="0"
      >
        <RoomMonthCalendar
          v-if="calendarRange === 'month'"
          :rooms="filteredRooms"
          :items="visibleCalendarItems"
          :selected-date="selectedDate"
          @update:selected-date="selectedDate = $event"
          @select-date="openDateAgenda"
          @select-item="openCalendarItem"
        />
        <RoomCalendar
          v-else
          :rooms="filteredRooms"
          :items="visibleCalendarItems"
          :selected-date="selectedDate"
          :range="calendarRange"
          @update:selected-date="selectedDate = $event"
          @select-date="openDateAgenda"
          @select-item="openCalendarItem"
        />
      </div>
    </section>

    <footer class="data-notice">
      <Info :size="15" aria-hidden="true" />
      객실 상태는 저장값이 아니라 자산 상태, 판매 설정, 예약과 일정 블록을 조합한
      화면 표시값입니다. 미래 예약은 시작일 전 객실을 점유 상태로 바꾸지 않습니다.
    </footer>

    <RoomDetailDrawer
      v-if="selectedRoom"
      :room="selectedRoom"
      :calendar-item="selectedCalendarItem ?? undefined"
      :selected-date="selectedDate"
      :stacked="isDateAgendaOpen"
      @close="closeRoom"
      @changed="handleRoomOperationChanged"
    />

    <RoomDateAgendaDialog
      v-if="isDateAgendaOpen"
      :date="selectedDate"
      :detail-open="Boolean(selectedRoom)"
      :items="visibleCalendarItems"
      :rooms="filteredRooms"
      :sellable-room-ids="visibleSellableRoomIds"
      @close="closeDateAgenda"
      @select-item="openDateAgendaItem"
    />
  </div>
</template>

<style scoped>
.branch-picker {display:grid;gap:10px}
.register-room {display:inline-flex; align-items:center; justify-content:center;gap:6px;min-height:44px;border:1px solid var(--admin-primary);background:var(--admin-canvas);color:var(--admin-primary);border-radius:var(--admin-radius-control);padding:0 14px;font:inherit;font-size:13px;font-weight:650;cursor:pointer}
.page-actions {flex-wrap:wrap}
@media(max-width:760px){.register-room{width:100%}}
.room-operations-page {
  display: grid;
  min-width: 0;
  gap: 24px;
  color: var(--admin-charcoal);
}

.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
}

.page-kicker {
  display: block;
  margin-bottom: 5px;
  color: var(--admin-primary);
  font-size: 11px;
  font-weight: 700;
}

.page-heading h1 {
  margin: 0;
  color: var(--admin-ink);
  font-size: clamp(26px, 3vw, 34px);
  font-weight: 680;
  letter-spacing: -0.045em;
}

.page-heading p {
  margin: 7px 0 0;
  color: var(--admin-muted);
  font-size: 13px;
}

.data-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 10px;
  padding: 4px 8px;
  border-radius: var(--admin-radius-status);
  color: #5d635f;
  background: var(--admin-surface-soft);
  font-size: 10px;
}

.page-actions,
.date-navigation {
  display: flex;
  align-items: center;
}

.page-actions {
  gap: 10px;
}

.date-navigation {
  gap: 5px;
}

.icon-button,
.base-date-button,
.date-picker,
.primary-action {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  border-radius: var(--admin-radius-control);
  font-size: 12px;
  font-weight: 650;
}

.icon-button,
.base-date-button,
.date-picker {
  border: 1px solid var(--admin-border);
  background: var(--admin-canvas);
}

.icon-button {
  width: 44px;
  padding: 0;
}

.base-date-button {
  padding: 0 13px;
}

.base-date-button:disabled {
  color: var(--admin-muted);
  background: var(--admin-surface);
}

.date-picker {
  position: relative;
  min-width: 176px;
  gap: 8px;
  padding: 0 13px;
}

.date-picker:focus-within {
  outline: 3px solid rgb(23 107 91 / 28%);
  outline-offset: 3px;
}

.date-picker input {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
}

.primary-action {
  gap: 7px;
  padding: 0 16px;
  border: 1px solid var(--admin-primary);
  color: #fff;
  background: var(--admin-primary);
  text-decoration: none;
}

.primary-action:hover {
  background: var(--admin-primary-hover);
}

.operations-section {
  display: grid;
  min-width: 0;
  gap: 14px;
}

#room-calendar-panel {
  min-width: 0;
}

.operations-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  border-bottom: 1px solid var(--admin-border);
}

.operations-header h2 {
  margin: 0;
  color: var(--admin-ink);
  font-size: 17px;
  font-weight: 680;
}

.operations-header p {
  margin: 3px 0 12px;
  color: var(--admin-muted);
  font-size: 11px;
}

.view-tabs {
  display: flex;
  gap: 18px;
}

.view-tabs button {
  position: relative;
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  gap: 7px;
  padding: 0 1px;
  border: 0;
  color: var(--admin-muted);
  background: transparent;
  font-size: 12px;
  font-weight: 650;
}

.view-tabs button::after {
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  background: transparent;
  content: "";
}

.view-tabs button.active {
  color: var(--admin-ink);
}

.view-tabs button.active::after {
  background: var(--admin-primary);
}

.view-select {
  display: none;
}

.filter-panel {
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
}

.filter-row {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 11px;
}

.floor-filter {
  display: inline-flex;
  align-items: center;
  padding: 3px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-surface);
}

.floor-filter button {
  min-height: 34px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  color: var(--admin-muted);
  background: transparent;
  font-size: 11px;
  font-weight: 650;
}

.floor-filter button.active {
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  box-shadow: 0 1px 3px rgb(55 53 47 / 10%);
}

.select-control,
.search-control,
.status-filter summary {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
}

.select-control select {
  min-height: 40px;
  padding: 0 30px 0 11px;
  border: 0;
  outline: 0;
  background: transparent;
  font-size: 11px;
  font-weight: 600;
}

.select-control--sort {
  margin-left: auto;
}

.search-control {
  min-width: 154px;
  gap: 7px;
  padding: 0 10px;
  color: var(--admin-muted);
}

.search-control input {
  width: 112px;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  font-size: 11px;
}

.status-filter {
  position: relative;
}

.status-filter summary {
  gap: 7px;
  padding: 0 11px;
  font-size: 11px;
  font-weight: 600;
  list-style: none;
}

.status-filter summary::-webkit-details-marker {
  display: none;
}

.status-filter summary > span {
  display: grid;
  min-width: 20px;
  height: 20px;
  place-items: center;
  border-radius: 6px;
  color: #fff;
  background: var(--admin-primary);
  font-size: 9px;
}

.status-menu {
  position: absolute;
  z-index: 20;
  top: calc(100% + 6px);
  left: 0;
  display: grid;
  width: 190px;
  gap: 2px;
  padding: 7px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
  box-shadow: 0 14px 34px rgb(55 53 47 / 14%);
}

.status-menu label {
  display: flex;
  min-height: 34px;
  align-items: center;
  gap: 9px;
  padding: 0 8px;
  border-radius: 6px;
  font-size: 11px;
}

.status-menu label:hover {
  background: var(--admin-surface);
}

.status-menu input {
  width: 15px;
  height: 15px;
  accent-color: var(--admin-primary);
}

.active-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 9px 11px;
  border-top: 1px solid var(--admin-border);
  background: var(--admin-surface-soft);
}

.active-filters > span {
  margin-right: 2px;
  color: var(--admin-muted);
  font-size: 10px;
}

.active-filters button {
  display: inline-flex;
  min-height: 28px;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-status);
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  font-size: 10px;
}

.active-filters .reset-filter {
  border-color: transparent;
  color: var(--admin-primary);
  background: transparent;
  font-weight: 650;
}

.calendar-range-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

.calendar-range-control {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  gap: 7px;
  padding: 0 9px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
}

.calendar-range-control span {
  color: var(--admin-muted);
  font-size: 10px;
}

.calendar-range-control select {
  border: 0;
  outline: 0;
  background: transparent;
  font-size: 11px;
  font-weight: 650;
}

.data-notice {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  color: var(--admin-muted);
  font-size: 10px;
}

.data-notice svg {
  flex: 0 0 auto;
  margin-top: 1px;
}

.data-state {
  display: grid;
  min-height: 280px;
  place-items: center;
  align-content: center;
  gap: 9px;
  padding: 32px;
  border: 1px dashed var(--admin-border-strong);
  border-radius: var(--admin-radius-card);
  color: var(--admin-muted);
  background: var(--admin-canvas);
  text-align: center;
}

.data-state strong {
  color: var(--admin-ink);
  font-size: 15px;
}

.data-state p {
  max-width: 480px;
  margin: 0;
  font-size: 12px;
}

.data-state button,
.data-state a {
  min-height: 40px;
  margin-top: 5px;
  padding: 0 14px;
  border: 1px solid var(--admin-primary);
  border-radius: var(--admin-radius-control);
  color: #fff;
  background: var(--admin-primary);
  font-size: 12px;
  font-weight: 650;
  line-height: 38px;
  text-decoration: none;
}

.data-state--error {
  border-color: #dfb5aa;
  background: #fff9f7;
}

.data-state__spinner {
  width: 26px;
  height: 26px;
  border: 3px solid #d9e8e3;
  border-top-color: var(--admin-primary);
  border-radius: 50%;
  animation: room-data-spin 0.8s linear infinite;
}

@keyframes room-data-spin {
  to {
    transform: rotate(360deg);
  }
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

@media (max-width: 1180px) {
  .page-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .page-actions {
    width: 100%;
    justify-content: space-between;
  }
}

@media (max-width: 760px) {
  .page-actions,
  .operations-header {
    align-items: stretch;
    flex-direction: column;
  }

  .date-navigation {
    width: 100%;
  }

  .date-picker {
    min-width: 0;
    flex: 1;
  }

  .primary-action {
    width: 100%;
  }

  .view-tabs {
    display: none;
  }

  .view-select {
    display: grid;
    gap: 5px;
    margin-bottom: 12px;
  }

  .view-select span {
    color: var(--admin-muted);
    font-size: 10px;
    font-weight: 650;
  }

  .view-select select {
    width: 100%;
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid var(--admin-border);
    border-radius: var(--admin-radius-control);
    background: var(--admin-canvas);
    font-size: 12px;
    font-weight: 650;
  }

  .filter-row {
    align-items: stretch;
    flex-direction: column;
  }

  .floor-filter {
    overflow-x: auto;
  }

  .floor-filter button {
    flex: 0 0 auto;
  }

  .select-control,
  .search-control,
  .status-filter summary,
  .select-control select,
  .search-control input {
    width: 100%;
  }

  .select-control--sort {
    margin-left: 0;
  }

  .status-menu {
    width: 100%;
  }

  .calendar-range-row {
    align-items: stretch;
    flex-direction: column;
  }

  .calendar-range-control {
    justify-content: space-between;
  }
}

@media (max-width: 560px) {
  .base-date-button {
    display: none;
  }

  .date-picker span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
