<script setup lang="ts">
import {
  AlertTriangle,
  Banknote,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  DoorOpen,
  ExternalLink,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  Wrench,
  X,
} from "@lucide/vue";
import DashboardCalendar from "~/components/admin/dashboard/DashboardCalendar.vue";
import DashboardDateAgendaDialog from "~/components/admin/dashboard/DashboardDateAgendaDialog.vue";
import DashboardRoomBoard from "~/components/admin/dashboard/DashboardRoomBoard.vue";
import DashboardRoomDrawer from "~/components/admin/dashboard/DashboardRoomDrawer.vue";
import {
  DEFAULT_DASHBOARD_DATE,
  dashboardAlerts,
  dashboardCalendarItems,
  dashboardMetrics,
  dashboardRooms,
  dashboardStatusOptions,
  dashboardTasks,
} from "./dashboard.data";
import type {
  DashboardCalendarItem,
  DashboardRoom,
  DashboardView,
  RoomOperationalStatus,
} from "./dashboard.types";

definePageMeta({
  layout: "admin",
  middleware: "admin",
});

useHead({
  title: "진성빌딩 운영 현황 | Flexible Stay",
});

const selectedDate = ref(DEFAULT_DASHBOARD_DATE);
const activeView = ref<DashboardView>("rooms");
const selectedFloor = ref<number | null>(null);
const selectedRoomType = ref("all");
const selectedStatuses = ref<RoomOperationalStatus[]>([]);
const searchQuery = ref("");
const sortBy = ref<"room_asc" | "floor_desc" | "status">("room_asc");
const selectedRoom = ref<DashboardRoom | null>(null);
const isDateAgendaOpen = ref(false);
const previousTrigger = ref<HTMLElement | null>(null);

const statusOrder: RoomOperationalStatus[] = [
  "maintenance",
  "blocked",
  "cleaning",
  "move_out",
  "occupied",
  "move_in",
  "reserved",
  "available",
];

const floors = computed(() =>
  [...new Set(dashboardRooms.map((room) => room.floor))].sort((a, b) => b - a),
);

const roomTypes = computed(() =>
  [...new Set(dashboardRooms.map((room) => room.roomTypeName))].sort((a, b) =>
    a.localeCompare(b, "ko"),
  ),
);

const filteredRooms = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase("ko");

  const rooms = dashboardRooms.filter((room) => {
    if (selectedFloor.value && room.floor !== selectedFloor.value) return false;
    if (
      selectedRoomType.value !== "all" &&
      room.roomTypeName !== selectedRoomType.value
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
      query &&
      !`${room.roomNumber} ${room.roomTypeName}`
        .toLocaleLowerCase("ko")
        .includes(query)
    ) {
      return false;
    }

    return true;
  });

  return [...rooms].sort((roomA, roomB) => {
    if (sortBy.value === "floor_desc") {
      return (
        roomB.floor - roomA.floor ||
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
  const roomIds = new Set(filteredRooms.value.map((room) => room.id));
  return dashboardCalendarItems.filter((item) => roomIds.has(item.roomId));
});

const activeFilterCount = computed(
  () =>
    Number(selectedFloor.value !== null) +
    Number(selectedRoomType.value !== "all") +
    selectedStatuses.value.length +
    Number(Boolean(searchQuery.value.trim())),
);

const selectedDateLabel = computed(() =>
  new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(`${selectedDate.value}T12:00:00`)),
);

const parseDate = (value: string) => new Date(`${value}T12:00:00`);

const toISODate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const moveDate = (amount: number) => {
  const date = parseDate(selectedDate.value);
  date.setDate(date.getDate() + amount);
  selectedDate.value = toISODate(date);
};

const statusLabel = (status: RoomOperationalStatus) =>
  dashboardStatusOptions.find((option) => option.value === status)?.label ??
  status;

const toggleStatus = (status: RoomOperationalStatus) => {
  selectedStatuses.value = selectedStatuses.value.includes(status)
    ? selectedStatuses.value.filter((item) => item !== status)
    : [...selectedStatuses.value, status];
};

const applyStatusFilter = (status: RoomOperationalStatus) => {
  activeView.value = "rooms";
  selectedStatuses.value = [status];
};

const removeStatus = (status: RoomOperationalStatus) => {
  selectedStatuses.value = selectedStatuses.value.filter(
    (item) => item !== status,
  );
};

const resetFilters = () => {
  selectedFloor.value = null;
  selectedRoomType.value = "all";
  selectedStatuses.value = [];
  searchQuery.value = "";
  sortBy.value = "room_asc";
};

const openRoom = (room: DashboardRoom) => {
  if (import.meta.client) {
    previousTrigger.value = document.activeElement as HTMLElement;
  }
  selectedRoom.value = room;
};

const openCalendarItem = (item: DashboardCalendarItem) => {
  const room = dashboardRooms.find((candidate) => candidate.id === item.roomId);
  if (room) openRoom(room);
};

const openDateAgenda = (date: string) => {
  selectedDate.value = date;
  isDateAgendaOpen.value = true;
};

const closeDateAgenda = () => {
  isDateAgendaOpen.value = false;
};

const openDateAgendaItem = (item: DashboardCalendarItem) => {
  openCalendarItem(item);
};

const closeRoom = async () => {
  selectedRoom.value = null;
  await nextTick();
  previousTrigger.value?.focus();
};

const quickActions = [
  {
    label: "예약 등록",
    detail: "새 입주 일정 만들기",
    to: "/admin/reservations",
    icon: Plus,
  },
  {
    label: "고객 확인",
    detail: "예약 고객과 서류 보기",
    to: "/admin/reservations",
    icon: UserPlus,
  },
  {
    label: "객실 설정",
    detail: "객실 타입과 요금 관리",
    to: "/admin/room-types/room-standard-seongsu",
    icon: DoorOpen,
  },
  {
    label: "건물 관리",
    detail: "지점 기본 정보 확인",
    to: "/admin/buildings",
    icon: Building2,
  },
];
</script>

<template>
  <div class="dashboard-page">
    <header class="page-header">
      <div class="page-heading">
        <span class="page-kicker">진성빌딩 · 운영 홈</span>
        <h1>진성빌딩 운영 현황</h1>
        <p>선택한 날짜의 객실 상태와 오늘 처리할 예약 업무를 확인하세요.</p>
      </div>

      <div class="page-actions">
        <div class="date-navigation" aria-label="대시보드 기준 날짜">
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
            class="today-button"
            :disabled="selectedDate === DEFAULT_DASHBOARD_DATE"
            @click="selectedDate = DEFAULT_DASHBOARD_DATE"
          >
            오늘
          </button>
        </div>

        <NuxtLink to="/admin/reservations" class="primary-action">
          <Plus :size="17" aria-hidden="true" />
          예약 등록
        </NuxtLink>
      </div>
    </header>

    <section class="alert-strip" aria-labelledby="alert-title">
      <div class="alert-strip__title">
        <span><AlertTriangle :size="17" aria-hidden="true" /></span>
        <div>
          <strong id="alert-title">긴급 알림</strong>
          <small>즉시 확인이 필요한 업무</small>
        </div>
      </div>

      <div class="alert-list">
        <template v-for="alert in dashboardAlerts" :key="alert.id">
          <NuxtLink
            v-if="alert.href"
            :to="alert.href"
            class="alert-item"
            :data-tone="alert.tone"
          >
            <span>
              <strong>{{ alert.label }}</strong>
              <small>{{ alert.detail }}</small>
            </span>
            <b>{{ alert.count }}</b>
            <ChevronRight :size="15" aria-hidden="true" />
          </NuxtLink>
          <button
            v-else
            type="button"
            class="alert-item"
            :data-tone="alert.tone"
            @click="alert.filterStatus && applyStatusFilter(alert.filterStatus)"
          >
            <span>
              <strong>{{ alert.label }}</strong>
              <small>{{ alert.detail }}</small>
            </span>
            <b>{{ alert.count }}</b>
            <ChevronRight :size="15" aria-hidden="true" />
          </button>
        </template>
      </div>
    </section>

    <section class="task-section" aria-labelledby="task-title">
      <div class="section-heading">
        <div>
          <h2 id="task-title">오늘의 할 일</h2>
          <p>항목을 선택하면 객실 상태가 바로 필터링됩니다.</p>
        </div>
        <span>{{ dashboardTasks.reduce((sum, task) => sum + task.count, 0) }}건</span>
      </div>
      <div class="task-grid">
        <button
          v-for="task in dashboardTasks"
          :key="task.id"
          type="button"
          class="task-card"
          :data-status="task.status"
          @click="applyStatusFilter(task.status)"
        >
          <span class="task-card__icon" aria-hidden="true">
            <ClipboardCheck v-if="task.status === 'move_in'" :size="17" />
            <DoorOpen v-else-if="task.status === 'move_out'" :size="17" />
            <Sparkles v-else-if="task.status === 'cleaning'" :size="17" />
            <Wrench v-else :size="17" />
          </span>
          <span>
            <strong>{{ task.label }}</strong>
            <small>{{ task.detail }}</small>
          </span>
          <b>{{ task.count }}</b>
        </button>
      </div>
    </section>

    <section class="metrics-grid" aria-label="핵심 운영 지표">
      <AdminMetric
        v-for="metric in dashboardMetrics"
        :key="metric.label"
        v-bind="metric"
      />
    </section>

    <section class="operations-section" aria-labelledby="operations-title">
      <header class="operations-header">
        <div>
          <h2 id="operations-title">객실 운영</h2>
          <p>
            전체 {{ dashboardRooms.length }}실 중
            {{ filteredRooms.length }}실이 표시됩니다.
          </p>
        </div>
        <div class="view-tabs" role="tablist" aria-label="객실 운영 보기 전환">
          <button
            type="button"
            role="tab"
            :aria-selected="activeView === 'rooms'"
            :class="{ active: activeView === 'rooms' }"
            @click="activeView = 'rooms'"
          >
            <DoorOpen :size="16" aria-hidden="true" />
            객실 현황
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="activeView === 'calendar'"
            :class="{ active: activeView === 'calendar' }"
            @click="activeView = 'calendar'"
          >
            <CalendarDays :size="16" aria-hidden="true" />
            예약 달력
          </button>
        </div>
      </header>

      <div class="filter-panel">
        <div class="filter-row">
          <div class="floor-filter" aria-label="층 선택">
            <button
              type="button"
              :class="{ active: selectedFloor === null }"
              @click="selectedFloor = null"
            >
              전체 층
            </button>
            <button
              v-for="floor in floors"
              :key="floor"
              type="button"
              :class="{ active: selectedFloor === floor }"
              @click="selectedFloor = floor"
            >
              {{ floor }}층
            </button>
          </div>

          <label class="select-control">
            <span class="sr-only">객실 타입</span>
            <select v-model="selectedRoomType">
              <option value="all">전체 객실 타입</option>
              <option v-for="roomType in roomTypes" :key="roomType" :value="roomType">
                {{ roomType }}
              </option>
            </select>
          </label>

          <details class="status-filter">
            <summary>
              <SlidersHorizontal :size="15" aria-hidden="true" />
              객실 상태
              <span v-if="selectedStatuses.length">{{ selectedStatuses.length }}</span>
            </summary>
            <div class="status-menu">
              <label
                v-for="option in dashboardStatusOptions"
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
            <span class="sr-only">객실 번호 검색</span>
            <input
              v-model="searchQuery"
              type="search"
              placeholder="객실 번호 검색"
            />
          </label>

          <label class="select-control select-control--sort">
            <span class="sr-only">객실 정렬</span>
            <select v-model="sortBy">
              <option value="room_asc">객실 번호순</option>
              <option value="floor_desc">높은 층순</option>
              <option value="status">조치 우선순</option>
            </select>
          </label>

        </div>

        <div v-if="activeFilterCount" class="active-filters">
          <span>적용된 필터 {{ activeFilterCount }}</span>
          <button v-if="selectedFloor !== null" type="button" @click="selectedFloor = null">
            {{ selectedFloor }}층 <X :size="12" aria-hidden="true" />
          </button>
          <button
            v-if="selectedRoomType !== 'all'"
            type="button"
            @click="selectedRoomType = 'all'"
          >
            {{ selectedRoomType }} <X :size="12" aria-hidden="true" />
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

      <DashboardRoomBoard
        v-if="activeView === 'rooms'"
        :rooms="filteredRooms"
        @select="openRoom"
        @reset="resetFilters"
      />
      <DashboardCalendar
        v-else
        :rooms="filteredRooms"
        :items="visibleCalendarItems"
        :selected-date="selectedDate"
        @update:selected-date="selectedDate = $event"
        @select-date="openDateAgenda"
        @select-item="openCalendarItem"
      />
    </section>

    <section class="quick-actions" aria-labelledby="quick-title">
      <div class="section-heading">
        <div>
          <h2 id="quick-title">빠른 작업</h2>
          <p>자주 사용하는 등록·관리 화면으로 이동합니다.</p>
        </div>
      </div>
      <div class="quick-action-grid">
        <NuxtLink
          v-for="action in quickActions"
          :key="action.label"
          :to="action.to"
          class="quick-action"
        >
          <span><component :is="action.icon" :size="18" aria-hidden="true" /></span>
          <span>
            <strong>{{ action.label }}</strong>
            <small>{{ action.detail }}</small>
          </span>
          <ExternalLink :size="15" aria-hidden="true" />
        </NuxtLink>
      </div>
    </section>

    <footer class="mock-notice">
      <Banknote :size="15" aria-hidden="true" />
      현재 객실·예약 일정은 개발용 Mock 데이터이며, API 응답 형태에 맞춰 분리되어 있습니다.
    </footer>

    <DashboardRoomDrawer
      v-if="selectedRoom"
      :room="selectedRoom"
      :stacked="isDateAgendaOpen"
      @close="closeRoom"
    />

    <DashboardDateAgendaDialog
      v-if="isDateAgendaOpen"
      :date="selectedDate"
      :detail-open="Boolean(selectedRoom)"
      :items="visibleCalendarItems"
      :rooms="filteredRooms"
      @close="closeDateAgenda"
      @select-item="openDateAgendaItem"
    />
  </div>
</template>

<style scoped>
.dashboard-page {
  display: grid;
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
.today-button,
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
.today-button,
.date-picker {
  border: 1px solid var(--admin-border);
  background: var(--admin-canvas);
}

.icon-button {
  width: 44px;
  padding: 0;
}

.today-button {
  padding: 0 13px;
}

.today-button:disabled {
  color: var(--admin-muted);
  background: var(--admin-surface);
}

.date-picker {
  position: relative;
  min-width: 176px;
  gap: 8px;
  padding: 0 13px;
  color: var(--admin-charcoal);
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

.alert-strip {
  display: grid;
  grid-template-columns: 168px minmax(0, 1fr);
  gap: 10px;
  padding: 10px;
  border: 1px solid #eadfbd;
  border-radius: var(--admin-radius-card);
  background: #fffaf0;
}

.alert-strip__title {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 3px 7px;
}

.alert-strip__title > span {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 9px;
  color: #956b16;
  background: #f8e7b7;
}

.alert-strip__title strong,
.alert-strip__title small {
  display: block;
}

.alert-strip__title strong {
  color: #493b1f;
  font-size: 13px;
}

.alert-strip__title small {
  margin-top: 2px;
  color: #8f7a4b;
  font-size: 10px;
}

.alert-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.alert-item {
  display: grid;
  min-width: 0;
  min-height: 58px;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 7px;
  padding: 8px 10px;
  border: 1px solid rgb(151 119 49 / 16%);
  border-radius: 9px;
  color: var(--admin-charcoal);
  background: rgb(255 255 255 / 72%);
  text-align: left;
  text-decoration: none;
}

.alert-item:hover {
  border-color: rgb(151 119 49 / 36%);
  background: #fff;
}

.alert-item > span {
  min-width: 0;
}

.alert-item strong,
.alert-item small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.alert-item strong {
  font-size: 11px;
  font-weight: 680;
}

.alert-item small {
  margin-top: 2px;
  color: var(--admin-muted);
  font-size: 9px;
}

.alert-item b {
  display: grid;
  min-width: 24px;
  height: 24px;
  place-items: center;
  border-radius: 7px;
  color: #8e5b13;
  background: #fff1ca;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.alert-item[data-tone="critical"] b {
  color: #a33f35;
  background: #ffe8e4;
}

.alert-item[data-tone="info"] b {
  color: #355e78;
  background: #e6f2f8;
}

.section-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 12px;
}

.section-heading h2,
.operations-header h2 {
  margin: 0;
  color: var(--admin-ink);
  font-size: 17px;
  font-weight: 680;
}

.section-heading p,
.operations-header p {
  margin: 3px 0 0;
  color: var(--admin-muted);
  font-size: 11px;
}

.section-heading > span {
  color: var(--admin-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.task-grid,
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.task-card {
  display: grid;
  min-width: 0;
  min-height: 76px;
  grid-template-columns: 36px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  text-align: left;
}

.task-card:hover {
  border-color: var(--admin-border-strong);
  background: var(--admin-surface-soft);
}

.task-card__icon {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border-radius: 9px;
  color: var(--admin-primary);
  background: #e9f3f0;
}

.task-card[data-status="move_out"] .task-card__icon {
  color: #876812;
  background: #fff5d7;
}

.task-card[data-status="cleaning"] .task-card__icon {
  color: #6b538f;
  background: #f1ecf9;
}

.task-card[data-status="maintenance"] .task-card__icon {
  color: #a84f45;
  background: #ffefed;
}

.task-card > span:nth-child(2) {
  min-width: 0;
}

.task-card strong,
.task-card small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-card strong {
  font-size: 12px;
  font-weight: 680;
}

.task-card small {
  margin-top: 2px;
  color: var(--admin-muted);
  font-size: 9px;
}

.task-card b {
  min-width: 24px;
  color: var(--admin-ink);
  font-size: 18px;
  font-weight: 650;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.operations-section {
  display: grid;
  gap: 14px;
}

.operations-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  border-bottom: 1px solid var(--admin-border);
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

.quick-action-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  overflow: hidden;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-border);
  gap: 1px;
}

.quick-action {
  display: grid;
  min-width: 0;
  min-height: 84px;
  grid-template-columns: 38px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 14px;
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  text-decoration: none;
}

.quick-action:hover {
  background: var(--admin-surface-soft);
}

.quick-action > span:first-child {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 9px;
  color: var(--admin-primary);
  background: #e9f3f0;
}

.quick-action strong,
.quick-action small {
  display: block;
}

.quick-action strong {
  font-size: 12px;
}

.quick-action small {
  margin-top: 2px;
  overflow: hidden;
  color: var(--admin-muted);
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.quick-action > svg {
  color: var(--admin-muted);
}

.mock-notice {
  display: flex;
  align-items: center;
  gap: 7px;
  padding-top: 2px;
  color: var(--admin-muted);
  font-size: 10px;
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

  .alert-strip {
    grid-template-columns: 1fr;
  }

  .alert-strip__title {
    padding-bottom: 0;
  }

  .task-grid,
  .metrics-grid,
  .quick-action-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .page-actions {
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

  .alert-list {
    grid-template-columns: 1fr;
  }

  .operations-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .view-tabs {
    width: 100%;
  }

  .view-tabs button {
    flex: 1;
    justify-content: center;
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

  .select-control select,
  .search-control input {
    width: 100%;
  }

  .select-control,
  .search-control,
  .status-filter summary {
    width: 100%;
  }

  .select-control--sort {
    margin-left: 0;
  }

  .status-menu {
    width: 100%;
  }

}

@media (max-width: 560px) {
  .task-grid,
  .metrics-grid,
  .quick-action-grid {
    grid-template-columns: 1fr;
  }

  .date-picker span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .today-button {
    display: none;
  }

  .section-heading {
    align-items: flex-start;
  }
}
</style>
