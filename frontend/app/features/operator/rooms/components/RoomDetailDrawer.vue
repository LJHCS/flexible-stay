<script setup lang="ts">
import {
  CalendarDays,
  Clock3,
  ExternalLink,
  History,
  UserRound,
  X,
} from "@lucide/vue";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";
import {
  formatRoomFloor,
  type OperatorRoomOperationsAdapter,
} from "~/adapters/operator/room-operations-adapter";
import RoomStatusBadge from "./RoomStatusBadge.vue";
import type {
  RoomCalendarItem,
  RoomOperationsRoom,
} from "../types";

const props = defineProps<{
  room: RoomOperationsRoom;
  selectedDate: string;
  calendarItem?: RoomCalendarItem;
  stacked?: boolean;
}>();

const emit = defineEmits<{
  close: [];
  changed: [];
}>();

const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $roomOperationsAdapter } = useNuxtApp() as unknown as {
  $roomOperationsAdapter?: OperatorRoomOperationsAdapter;
};

const drawerRoot = ref<HTMLElement | null>(null);
const closeButton = ref<HTMLButtonElement | null>(null);
const blockForm = reactive<{
  startDate: string;
  endDate: string;
  blockType: "OWNER_BLOCK" | "MAINTENANCE";
  reason: string;
}>({
  startDate: props.selectedDate,
  endDate: addDays(props.selectedDate, 1),
  blockType: "OWNER_BLOCK",
  reason: "",
});
const blockMutationState = ref<"idle" | "saving">("idle");
const blockMutationError = ref("");
const blockMutationSuccess = ref("");
let previousBodyOverflow = "";
let previousActiveElement: HTMLElement | null = null;

const reservation = computed(
  () => props.room.currentReservation ?? props.room.nextReservation,
);

const reservationTitle = computed(() =>
  props.room.currentReservation ? "현재 예약" : "다음 예약",
);

const linkedReservationId = computed(
  () => props.calendarItem?.reservationId ?? reservation.value?.id ?? null,
);

const blockItems = computed(() =>
  [...(props.room.blocks ?? [])]
    .sort((left, right) => right.sourceStartAt.localeCompare(left.sourceStartAt))
    .slice(0, 6),
);

const primaryActionLabel = computed(() => {
  if (linkedReservationId.value) {
    return props.calendarItem?.kind === "reservation"
      ? "선택 예약 보기"
      : "연결 예약 보기";
  }

  if (props.calendarItem) {
    return "이 객실 일정 보기";
  }

  const labels = {
    available: "이 객실로 예약 등록",
    active_hold: "같은 상태 객실 보기",
    reserved: "예약 목록 보기",
    move_in: "입주 예약 보기",
    occupied: "예약 목록 보기",
    move_out: "퇴실 예약 보기",
    maintenance: "같은 상태 객실 보기",
    blocked: "같은 상태 객실 보기",
  };

  return labels[props.room.status];
});

const primaryActionLocation = computed(() => {
  if (linkedReservationId.value) {
    return operatorRoutes.reservation(
      workspaceSlug.value,
      linkedReservationId.value,
    );
  }

  if (props.calendarItem) {
    return {
      path: operatorRoutes.rooms(workspaceSlug.value),
      query: {
        view: "calendar",
        date: props.selectedDate,
        q: props.room.roomNumber,
      },
    };
  }

  if (props.room.status === "available") {
    return {
      path: operatorRoutes.reservationNew(workspaceSlug.value),
      query: {
        room_id: props.room.id,
        check_in: props.selectedDate,
      },
    };
  }

  if (props.room.status === "move_in") {
    return {
      path: operatorRoutes.reservations(workspaceSlug.value),
      query: { arrival_date: props.selectedDate },
    };
  }

  if (props.room.status === "move_out") {
    return {
      path: operatorRoutes.reservations(workspaceSlug.value),
      query: { departure_date: props.selectedDate },
    };
  }

  if (["reserved", "occupied"].includes(props.room.status)) {
    return { path: operatorRoutes.reservations(workspaceSlug.value) };
  }

  return {
    path: operatorRoutes.rooms(workspaceSlug.value),
    query: {
      view: "status",
      date: props.selectedDate,
      status: props.room.status,
    },
  };
});

const calendarItemKindLabel = computed(() => {
  if (!props.calendarItem) return "";
  return {
    reservation: "예약",
    hold: "활성 HOLD",
    maintenance: "정비 일정",
    block: "판매 중지",
  }[props.calendarItem.kind];
});

const formatFullDate = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(`${value}T12:00:00`));

const formatExactDateTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "시간 확인 필요";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: props.room.timezone,
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

function addDays(value: string, amount: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + amount);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function resetBlockMessages() {
  blockMutationError.value = "";
  blockMutationSuccess.value = "";
}

async function createManualBlock() {
  resetBlockMessages();
  if (!$roomOperationsAdapter) {
    blockMutationError.value = "객실 운영 API 연결이 초기화되지 않았습니다.";
    return;
  }
  if (blockForm.startDate >= blockForm.endDate) {
    blockMutationError.value = "종료일은 시작일보다 늦어야 합니다.";
    return;
  }
  blockMutationState.value = "saving";
  try {
    await $roomOperationsAdapter.createBlock(workspaceSlug.value, {
      roomId: props.room.id,
      startDate: blockForm.startDate,
      endDate: blockForm.endDate,
      blockType: blockForm.blockType,
      reason: blockForm.reason.trim() || null,
    });
    blockMutationSuccess.value = "수동 블록을 저장했습니다.";
    emit("changed");
  } catch (error) {
    blockMutationError.value =
      error instanceof Error && error.message
        ? error.message
        : "수동 블록을 저장하지 못했습니다.";
  } finally {
    blockMutationState.value = "idle";
  }
}

async function cancelManualBlock(blockId: string) {
  resetBlockMessages();
  if (!$roomOperationsAdapter) {
    blockMutationError.value = "객실 운영 API 연결이 초기화되지 않았습니다.";
    return;
  }
  blockMutationState.value = "saving";
  try {
    await $roomOperationsAdapter.cancelBlock(workspaceSlug.value, {
      blockId,
      reason: "Operator reopened inventory",
    });
    blockMutationSuccess.value = "수동 블록을 해제했습니다.";
    emit("changed");
  } catch (error) {
    blockMutationError.value =
      error instanceof Error && error.message
        ? error.message
        : "수동 블록을 해제하지 못했습니다.";
  } finally {
    blockMutationState.value = "idle";
  }
}

watch(
  () => props.selectedDate,
  (date) => {
    blockForm.startDate = date;
    blockForm.endDate = addDays(date, 1);
    resetBlockMessages();
  },
);

function getFocusableElements() {
  if (!drawerRoot.value) return [];

  return Array.from(
    drawerRoot.value.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter(
    (element) =>
      element.getAttribute("aria-hidden") !== "true" &&
      element.getClientRects().length > 0,
  );
}

function trapFocus(event: KeyboardEvent) {
  const focusableElements = getFocusableElements();
  if (!focusableElements.length) return;

  const firstElement = focusableElements[0]!;
  const lastElement = focusableElements[focusableElements.length - 1]!;
  const activeElement = document.activeElement;

  if (event.shiftKey && activeElement === firstElement) {
    event.preventDefault();
    lastElement.focus();
  } else if (!event.shiftKey && activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus();
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    emit("close");
    return;
  }

  if (event.key === "Tab") trapFocus(event);
}

onMounted(async () => {
  previousActiveElement = document.activeElement as HTMLElement | null;
  previousBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  await nextTick();
  closeButton.value?.focus();
});

onBeforeUnmount(() => {
  document.body.style.overflow = previousBodyOverflow;
  previousActiveElement?.focus();
});
</script>

<template>
  <Teleport to="body">
    <div
      class="drawer-overlay"
      :class="{ 'drawer-overlay--stacked': stacked }"
      @click.self="emit('close')"
    >
      <aside
        ref="drawerRoot"
        class="room-drawer"
        role="dialog"
        :aria-modal="stacked ? 'false' : 'true'"
        :aria-labelledby="`drawer-title-${room.id}`"
        @keydown="handleKeydown"
      >
        <header class="drawer-header">
          <div>
            <span>{{ room.buildingName }} · {{ formatRoomFloor(room.floor) }} · {{ room.roomTypeName }}</span>
            <h2 :id="`drawer-title-${room.id}`">{{ room.roomNumber }}호</h2>
          </div>
          <button
            ref="closeButton"
            type="button"
            class="drawer-close"
            aria-label="객실 상세 닫기"
            @click="emit('close')"
          >
            <X :size="19" aria-hidden="true" />
          </button>
        </header>

        <div class="drawer-body">
          <section class="drawer-status">
            <div>
              <span>현재 운영 상태</span>
              <RoomStatusBadge :status="room.status" />
            </div>
            <p>{{ room.nextAction }}</p>
          </section>

          <section class="drawer-section">
            <header>
              <CalendarDays :size="17" aria-hidden="true" />
              <h3>수동 판매 제한</h3>
            </header>
            <form class="block-form" @submit.prevent="createManualBlock">
              <label>
                <span>시작일</span>
                <input v-model="blockForm.startDate" type="date" required />
              </label>
              <label>
                <span>종료일</span>
                <input v-model="blockForm.endDate" type="date" :min="addDays(blockForm.startDate, 1)" required />
              </label>
              <label>
                <span>유형</span>
                <select v-model="blockForm.blockType">
                  <option value="OWNER_BLOCK">판매 중지</option>
                  <option value="MAINTENANCE">정비 일정</option>
                </select>
              </label>
              <label>
                <span>사유</span>
                <input v-model.trim="blockForm.reason" maxlength="120" placeholder="내부 점검, 소유자 사용" />
              </label>
              <p v-if="blockMutationError" class="block-error">{{ blockMutationError }}</p>
              <p v-else-if="blockMutationSuccess" class="block-success">{{ blockMutationSuccess }}</p>
              <button type="submit" :disabled="blockMutationState === 'saving'">
                {{ blockMutationState === "saving" ? "저장 중" : "블록 저장" }}
              </button>
            </form>
          </section>

          <section v-if="calendarItem" class="drawer-section">
            <header>
              <CalendarDays :size="17" aria-hidden="true" />
              <h3>선택 일정</h3>
            </header>
            <div class="selected-schedule">
              <span>{{ calendarItemKindLabel }}</span>
              <strong>{{ calendarItem.label }}</strong>
              <p>
                {{ formatFullDate(calendarItem.startAt) }} –
                {{ formatFullDate(calendarItem.endAt) }}
              </p>
              <dl v-if="calendarItem.backendStatus || calendarItem.blockType">
                <div v-if="calendarItem.backendStatus">
                  <dt>서버 상태</dt>
                  <dd>{{ calendarItem.backendStatus }}</dd>
                </div>
                <div v-if="calendarItem.blockType">
                  <dt>블록 유형</dt>
                  <dd>{{ calendarItem.blockType }}</dd>
                </div>
                <div v-if="calendarItem.expiresAt">
                  <dt>HOLD 만료</dt>
                  <dd>{{ formatExactDateTime(calendarItem.expiresAt) }}</dd>
                </div>
                <div v-if="calendarItem.reservationId">
                  <dt>연결 예약</dt>
                  <dd>
                    <NuxtLink :to="operatorRoutes.reservation(workspaceSlug, calendarItem.reservationId)">
                      {{ calendarItem.reservationId }}
                    </NuxtLink>
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          <section class="drawer-section">
            <header>
              <CalendarDays :size="17" aria-hidden="true" />
              <h3>{{ reservationTitle }}</h3>
            </header>

            <div v-if="reservation" class="reservation-summary">
              <dl>
                <div>
                  <dt><UserRound :size="14" aria-hidden="true" />고객</dt>
                  <dd>{{ reservation.guestName }}</dd>
                </div>
                <div>
                  <dt><CalendarDays :size="14" aria-hidden="true" />이용 기간</dt>
                  <dd>
                    {{ formatFullDate(reservation.startDate) }} –
                    {{ formatFullDate(reservation.endDate) }}
                  </dd>
                </div>
              </dl>
            </div>
            <p v-else class="drawer-empty">현재 연결된 예약이 없습니다.</p>
          </section>

          <section class="drawer-section">
            <header>
              <Clock3 :size="17" aria-hidden="true" />
              <h3>다음 운영 업무</h3>
            </header>
            <div class="next-action">
              <strong>{{ room.nextAction }}</strong>
              <span>담당자가 상태를 확인하면 관련 화면에서 완료 처리합니다.</span>
            </div>
          </section>

          <section class="drawer-section">
            <header>
              <History :size="17" aria-hidden="true" />
              <h3>연결 일정</h3>
            </header>
            <ol class="activity-list">
              <li v-for="(activity, index) in room.activity" :key="activity">
                <span aria-hidden="true">{{ index + 1 }}</span>
                <p>{{ activity }}</p>
              </li>
            </ol>
          </section>

          <section v-if="blockItems.length" class="drawer-section">
            <header>
              <History :size="17" aria-hidden="true" />
              <h3>서버 일정 블록</h3>
            </header>
            <ul class="block-list">
              <li v-for="block in blockItems" :key="block.id">
                <div>
                  <span>{{ block.blockType }}</span>
                  <strong>{{ block.reason || "사유 없음" }}</strong>
                  <small>{{ formatFullDate(block.startDate) }} – {{ formatFullDate(block.endDate) }}</small>
                </div>
                <div class="block-meta">
                  <span :data-active="block.isActive">{{ block.backendStatus }}</span>
                  <small v-if="block.expiresAt">{{ formatExactDateTime(block.expiresAt) }} 만료</small>
                  <button
                    v-if="block.isActive && !block.reservationId"
                    type="button"
                    :disabled="blockMutationState === 'saving'"
                    @click="cancelManualBlock(block.id)"
                  >
                    블록 해제
                  </button>
                  <NuxtLink
                    v-if="block.reservationId"
                    :to="operatorRoutes.reservation(workspaceSlug, block.reservationId)"
                  >
                    연결 예약
                  </NuxtLink>
                </div>
              </li>
            </ul>
          </section>
        </div>

        <footer class="drawer-footer">
          <button type="button" class="drawer-secondary" @click="emit('close')">
            닫기
          </button>
          <NuxtLink :to="primaryActionLocation" class="drawer-primary">
            {{ primaryActionLabel }}
            <ExternalLink :size="15" aria-hidden="true" />
          </NuxtLink>
        </footer>
      </aside>
    </div>
  </Teleport>
</template>

<style scoped>
.drawer-overlay {
  position: fixed;
  z-index: 100;
  inset: 0;
  display: flex;
  justify-content: flex-end;
  background: rgb(26 26 26 / 30%);
  backdrop-filter: blur(2px);
}

.drawer-overlay--stacked {
  z-index: 120;
  pointer-events: none;
  background: transparent;
  backdrop-filter: none;
}

.drawer-overlay--stacked .room-drawer {
  pointer-events: auto;
}

.room-drawer {
  display: flex;
  width: min(430px, 100%);
  height: 100%;
  flex-direction: column;
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  box-shadow: -18px 0 44px rgb(26 26 26 / 14%);
  animation: drawer-in 180ms ease-out;
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 20px 22px;
  border-bottom: 1px solid var(--admin-border);
}

.drawer-header span {
  color: var(--admin-muted);
  font-size: 11px;
}

.drawer-header h2 {
  margin: 2px 0 0;
  color: var(--admin-ink);
  font-size: 24px;
  font-weight: 680;
}

.drawer-close {
  display: grid;
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
}

.drawer-close:hover {
  background: var(--admin-surface);
}

.drawer-body {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  padding: 20px 22px;
}

.drawer-status {
  padding: 16px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-surface-soft);
}

.drawer-status > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.drawer-status > div > span {
  color: var(--admin-muted);
  font-size: 11px;
  font-weight: 650;
}

.drawer-status p {
  margin: 13px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--admin-border);
  color: var(--admin-charcoal);
  font-size: 13px;
  font-weight: 650;
}

.drawer-section {
  padding: 22px 0;
  border-bottom: 1px solid var(--admin-border);
}

.drawer-section:last-child {
  border-bottom: 0;
}

.drawer-section > header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  color: var(--admin-muted);
}

.drawer-section h3 {
  margin: 0;
  color: var(--admin-charcoal);
  font-size: 14px;
  font-weight: 680;
}

.reservation-summary dl {
  display: grid;
  gap: 13px;
  margin: 0;
}

.reservation-summary dl > div {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: 12px;
}

.reservation-summary dt {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--admin-muted);
  font-size: 11px;
}

.reservation-summary dd {
  margin: 0;
  color: var(--admin-charcoal);
  font-size: 12px;
  font-weight: 600;
  text-align: right;
}

.drawer-empty {
  margin: 0;
  padding: 14px;
  border-radius: 8px;
  color: var(--admin-muted);
  background: var(--admin-surface);
  font-size: 12px;
}

.selected-schedule {
  display: grid;
  gap: 5px;
  padding: 14px;
  border: 1px solid var(--admin-border);
  border-radius: 9px;
  background: var(--admin-surface-soft);
}

.selected-schedule span {
  color: var(--admin-primary);
  font-size: 11px;
  font-weight: 750;
}

.selected-schedule strong {
  color: var(--admin-charcoal);
  font-size: 13px;
}

.selected-schedule p {
  margin: 0;
  color: var(--admin-muted);
  font-size: 12px;
}

.selected-schedule dl {
  display: grid;
  gap: 7px;
  margin: 7px 0 0;
  padding-top: 10px;
  border-top: 1px solid var(--admin-border);
}

.selected-schedule dl > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.selected-schedule dt,
.selected-schedule dd {
  margin: 0;
  font-size: 10px;
}

.selected-schedule dt { color: var(--admin-muted); }
.selected-schedule dd { overflow-wrap: anywhere; color: var(--admin-charcoal); text-align: right; }
.selected-schedule a { color: var(--admin-primary); font-weight: 750; text-decoration: none; }

.next-action {
  display: grid;
  gap: 4px;
  padding-left: 13px;
  border-left: 3px solid var(--admin-primary);
}

.next-action strong {
  color: var(--admin-charcoal);
  font-size: 13px;
}

.next-action span {
  color: var(--admin-muted);
  font-size: 11px;
}

.block-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.block-form label {
  display: grid;
  gap: 5px;
  color: var(--admin-muted);
  font-size: 10px;
  font-weight: 750;
}

.block-form input,
.block-form select {
  min-height: 36px;
  box-sizing: border-box;
  padding: 0 9px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  color: var(--admin-ink);
  background: #fff;
  font: inherit;
  font-size: 12px;
}

.block-form button {
  min-height: 36px;
  border: 1px solid var(--admin-primary);
  border-radius: var(--admin-radius-control);
  color: #fff;
  background: var(--admin-primary);
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
}

.block-form button:disabled {
  cursor: progress;
  opacity: .62;
}

.block-error,
.block-success {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 11px;
  line-height: 1.4;
}

.block-error { color: #a33d32; }
.block-success { color: var(--admin-primary); }

.activity-list {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.activity-list li {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  align-items: center;
  gap: 9px;
}

.activity-list li > span {
  display: grid;
  width: 24px;
  height: 24px;
  place-items: center;
  border-radius: 50%;
  color: var(--admin-primary);
  background: #e9f3f0;
  font-size: 9px;
  font-weight: 700;
}

.activity-list p {
  margin: 0;
  color: var(--admin-charcoal);
  font-size: 12px;
}

.block-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.block-list li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  padding: 11px;
  border: 1px solid var(--admin-border);
  border-radius: 9px;
  background: var(--admin-surface-soft);
}

.block-list li > div { display: grid; gap: 3px; }
.block-list li span { color: var(--admin-muted); font-size: 9px; font-weight: 800; }
.block-list li strong { color: var(--admin-charcoal); font-size: 11px; }
.block-list li small { color: var(--admin-muted); font-size: 9px; }
.block-meta { justify-items: end; text-align: right; }
.block-meta > span { padding: 3px 6px; border-radius: 999px; background: #ecefed; }
.block-meta > span[data-active="true"] { color: var(--admin-primary); background: #e4f2ed; }
.block-meta a { color: var(--admin-primary); font-size: 9px; font-weight: 800; text-decoration: none; }
.block-meta button { padding: 4px 7px; border: 1px solid var(--admin-border); border-radius: 999px; color: var(--admin-primary); background: #fff; cursor: pointer; font: inherit; font-size: 9px; font-weight: 800; }
.block-meta button:disabled { cursor: progress; opacity: .62; }

.drawer-footer {
  display: grid;
  grid-template-columns: 0.7fr 1.3fr;
  gap: 9px;
  padding: 14px 22px calc(14px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--admin-border);
  background: var(--admin-canvas);
}

.drawer-secondary,
.drawer-primary {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 14px;
  border-radius: var(--admin-radius-control);
  font-size: 12px;
  font-weight: 680;
}

.drawer-secondary {
  border: 1px solid var(--admin-border);
  background: var(--admin-canvas);
}

.drawer-primary {
  border: 1px solid var(--admin-primary);
  color: #fff;
  background: var(--admin-primary);
  text-decoration: none;
}

.drawer-primary:hover {
  background: var(--admin-primary-hover);
}

@keyframes drawer-in {
  from {
    opacity: 0;
    transform: translateX(24px);
  }
}

@media (max-width: 960px) {
  .drawer-overlay--stacked {
    pointer-events: auto;
    background: rgb(26 26 26 / 30%);
    backdrop-filter: blur(2px);
  }
}

@media (max-width: 560px) {
  .room-drawer {
    width: 100%;
  }

  .block-form {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .room-drawer {
    animation: none;
  }
}
</style>
