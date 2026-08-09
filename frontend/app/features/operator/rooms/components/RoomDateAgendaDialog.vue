<script setup lang="ts">
import {
  Ban,
  CalendarClock,
  ChevronRight,
  Clock3,
  DoorOpen,
  LogIn,
  LogOut,
  Plus,
  Wrench,
  X,
} from "@lucide/vue";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";
import { formatRoomFloor } from "~/adapters/operator/room-operations-adapter";
import type { Component } from "vue";
import type {
  RoomCalendarItem,
  RoomOperationsRoom,
  RoomOperationalStatus,
} from "../types";
import RoomStatusBadge from "./RoomStatusBadge.vue";

type AgendaEntryKind =
  | "move-in"
  | "reservation"
  | "move-out"
  | "hold"
  | "maintenance"
  | "block";

interface AgendaEntry {
  key: string;
  item: RoomCalendarItem;
  room: RoomOperationsRoom;
  kind: AgendaEntryKind;
  typeLabel: string;
  title: string;
  dateLabel: string;
  icon: Component;
  status: RoomOperationalStatus;
}

const props = defineProps<{
  date: string;
  detailOpen: boolean;
  items: RoomCalendarItem[];
  rooms: RoomOperationsRoom[];
  sellableRoomIds: string[];
}>();

const emit = defineEmits<{
  close: [];
  selectItem: [item: RoomCalendarItem];
}>();

const { workspaceSlug } = useOperatorWorkspaceRoute();

const workspace = ref<HTMLElement | null>(null);
const closeButton = ref<HTMLButtonElement | null>(null);
let previousBodyOverflow = "";
let previousActiveElement: HTMLElement | null = null;

const roomById = computed(
  () => new Map(props.rooms.map((room) => [room.id, room])),
);

const dateLabel = computed(() =>
  new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(new Date(`${props.date}T12:00:00`)),
);

const entryKindMeta: Record<
  AgendaEntryKind,
  { typeLabel: string; icon: Component }
> = {
  "move-in": { typeLabel: "입주 예정", icon: LogIn },
  reservation: { typeLabel: "예약·재실", icon: CalendarClock },
  "move-out": { typeLabel: "퇴소 예정", icon: LogOut },
  hold: { typeLabel: "임시 홀드", icon: Clock3 },
  maintenance: { typeLabel: "수리", icon: Wrench },
  block: { typeLabel: "판매 중지", icon: Ban },
};

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "short",
    day: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function createEntry(
  item: RoomCalendarItem,
  room: RoomOperationsRoom,
  kind: AgendaEntryKind,
  key: string,
  title: string,
  dateLabelValue: string,
): AgendaEntry {
  const meta = entryKindMeta[kind];
  return {
    key,
    item,
    room,
    kind,
    typeLabel: meta.typeLabel,
    title,
    dateLabel: dateLabelValue,
    icon: meta.icon,
    status:
      kind === "move-in"
        ? "move_in"
        : kind === "move-out"
          ? "move_out"
          : item.status,
  };
}

const agendaEntries = computed<AgendaEntry[]>(() => {
  const entries = props.items.flatMap<AgendaEntry>((item) => {
    const room = roomById.value.get(item.roomId);
    if (!room) return [];

    if (item.kind === "reservation") {
      const reservationEntries: AgendaEntry[] = [];

      if (item.startAt === props.date) {
        reservationEntries.push(
          createEntry(
            item,
            room,
            "move-in",
            `${item.id}-move-in`,
            item.startLabel ?? `입주일 · ${item.label}`,
            "이날 시작",
          ),
        );
      }

      if (item.endAt === props.date) {
        reservationEntries.push(
          createEntry(
            item,
            room,
            "move-out",
            `${item.id}-move-out`,
            item.endLabel ?? `퇴소일 · ${item.label}`,
            "이날 종료",
          ),
        );
      }

      if (item.startAt < props.date && props.date < item.endAt) {
        reservationEntries.push(
          createEntry(
            item,
            room,
            "reservation",
            `${item.id}-active-${props.date}`,
            item.label,
            `${formatShortDate(item.startAt)} – ${formatShortDate(item.endAt)}`,
          ),
        );
      }

      return reservationEntries;
    }

    const isSingleDay = item.startAt === item.endAt;
    const isActive =
      (props.date >= item.startAt && props.date < item.endAt) ||
      (isSingleDay && props.date === item.startAt);

    if (!isActive) return [];

    const kind = item.kind === "block" ? "block" : item.kind;
    return [
      createEntry(
        item,
        room,
        kind,
        `${item.id}-${props.date}`,
        item.label,
        `${formatShortDate(item.startAt)} – ${formatShortDate(item.endAt)}`,
      ),
    ];
  });

  const kindOrder: AgendaEntryKind[] = [
    "move-in",
    "reservation",
    "move-out",
    "hold",
    "maintenance",
    "block",
  ];

  return entries.sort(
    (entryA, entryB) =>
      kindOrder.indexOf(entryA.kind) - kindOrder.indexOf(entryB.kind) ||
      entryA.room.roomNumber.localeCompare(entryB.room.roomNumber, "ko", {
        numeric: true,
      }),
  );
});

const reservationEntryCount = computed(
  () =>
    agendaEntries.value.filter(
      (entry) =>
        entry.kind === "move-in" ||
        entry.kind === "reservation" ||
        entry.kind === "move-out",
    ).length,
);

const operationEntryCount = computed(
  () => agendaEntries.value.length - reservationEntryCount.value,
);

const availableRooms = computed(() => {
  const sellableRoomIds = new Set(props.sellableRoomIds);
  return props.rooms.filter((room) => sellableRoomIds.has(room.id));
});

function newReservationLocation(room: RoomOperationsRoom) {
  return {
    path: operatorRoutes.reservationNew(workspaceSlug.value),
    query: {
      room_id: room.id,
      check_in: props.date,
    },
  };
}

function selectEntry(entry: AgendaEntry) {
  emit("selectItem", entry.item);
}

function closeFromBackdrop() {
  emit("close");
}

function getFocusableElements() {
  if (!workspace.value) return [];

  return Array.from(
    workspace.value.querySelectorAll<HTMLElement>(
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
      class="agenda-overlay"
      :class="{ 'agenda-overlay--detail-open': detailOpen }"
      @click.self="closeFromBackdrop"
    >
      <div
        ref="workspace"
        class="agenda-workspace"
        role="dialog"
        aria-modal="true"
        aria-labelledby="date-agenda-title"
        @keydown="handleKeydown"
      >
        <section class="agenda-panel">
          <header class="agenda-header">
            <div>
              <span>선택 날짜 일정</span>
              <h2 id="date-agenda-title">{{ dateLabel }}</h2>
              <p>
                이날의 예약·입퇴소와 진행 중인 운영 일정을 확인합니다.
              </p>
            </div>
            <button
              ref="closeButton"
              type="button"
              class="agenda-close"
              aria-label="날짜별 일정 닫기"
              @click="emit('close')"
            >
              <X :size="19" aria-hidden="true" />
            </button>
          </header>

          <div class="agenda-summary" aria-label="선택 날짜 일정 요약">
            <span>
              <CalendarClock :size="15" aria-hidden="true" />
              전체 <strong>{{ agendaEntries.length }}</strong>
            </span>
            <span>예약·입퇴소 {{ reservationEntryCount }}</span>
            <span>현장 업무 {{ operationEntryCount }}</span>
          </div>

          <div class="agenda-body">
            <div v-if="agendaEntries.length" class="agenda-list">
              <button
                v-for="entry in agendaEntries"
                :key="entry.key"
                type="button"
                class="agenda-item"
                :data-kind="entry.kind"
                @click="selectEntry(entry)"
              >
                <span class="agenda-item__icon" :data-kind="entry.kind">
                  <component :is="entry.icon" :size="17" aria-hidden="true" />
                </span>
                <span class="agenda-item__content">
                  <span class="agenda-item__eyebrow">{{ entry.typeLabel }}</span>
                  <strong>{{ entry.title }}</strong>
                  <small>
                    <DoorOpen :size="13" aria-hidden="true" />
                    {{ entry.room.buildingName }} · {{ formatRoomFloor(entry.room.floor) }} {{ entry.room.roomNumber }}호 ·
                    {{ entry.room.roomTypeName }}
                    <span aria-hidden="true">·</span>
                    {{ entry.dateLabel }}
                  </small>
                </span>
                <RoomStatusBadge :status="entry.status" compact />
                <ChevronRight
                  class="agenda-item__arrow"
                  :size="17"
                  aria-hidden="true"
                />
              </button>
            </div>

            <div v-else class="agenda-empty">
              <span><CalendarClock :size="22" aria-hidden="true" /></span>
              <strong>등록된 일정이 없습니다.</strong>
              <p>다른 날짜를 선택하거나 예약 일정을 새로 등록할 수 있습니다.</p>
            </div>

            <section
              v-if="availableRooms.length"
              class="available-room-actions"
              aria-labelledby="available-room-title"
            >
              <div>
                <h3 id="available-room-title">이 날짜에 예약 가능한 객실</h3>
                <p>객실을 선택하면 입주일이 적용된 예약 등록 화면으로 이동합니다.</p>
              </div>
              <div>
                <NuxtLink
                  v-for="room in availableRooms"
                  :key="room.id"
                  :to="newReservationLocation(room)"
                >
                  <Plus :size="14" aria-hidden="true" />
                  {{ room.roomNumber }}호 예약
                </NuxtLink>
              </div>
            </section>
          </div>

          <footer class="agenda-footer">
            <span>일정을 선택하면 기존 오른쪽 객실 상세가 열립니다.</span>
            <kbd>Esc</kbd>
            <span>닫기</span>
          </footer>
        </section>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.agenda-overlay {
  --detail-drawer-width: 430px;

  position: fixed;
  z-index: 110;
  inset: 0;
  display: grid;
  padding: 24px;
  place-items: center;
  background: rgb(26 26 26 / 30%);
  backdrop-filter: blur(4px);
  animation: agenda-overlay-in 180ms ease-out;
  transition: padding-right 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.agenda-overlay--detail-open {
  padding-right: calc(var(--detail-drawer-width) + 24px);
}

.agenda-workspace {
  position: relative;
  display: block;
  width: min(680px, calc(100vw - 48px));
  height: min(720px, calc(100dvh - 48px));
  transition: width 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.agenda-overlay--detail-open .agenda-workspace {
  width: min(
    680px,
    calc(100vw - var(--detail-drawer-width) - 48px)
  );
}

.agenda-panel {
  display: flex;
  min-width: 0;
  height: 100%;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--admin-border);
  border-radius: 14px;
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  box-shadow: 0 24px 72px rgb(26 26 26 / 20%);
  animation: agenda-panel-in 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.agenda-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  padding: 24px 26px 20px;
  border-bottom: 1px solid var(--admin-border);
}

.agenda-header > div > span {
  display: block;
  margin-bottom: 5px;
  color: var(--admin-primary);
  font-size: 11px;
  font-weight: 700;
}

.agenda-header h2 {
  margin: 0;
  color: var(--admin-ink);
  font-size: clamp(22px, 3vw, 28px);
  font-weight: 680;
  letter-spacing: -0.035em;
}

.agenda-header p {
  margin: 7px 0 0;
  color: var(--admin-muted);
  font-size: 12px;
}

.agenda-close {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
}

.agenda-close:hover {
  background: var(--admin-surface);
}

.agenda-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  padding: 12px 26px;
  border-bottom: 1px solid var(--admin-border);
  background: var(--admin-surface-soft);
}

.agenda-summary span {
  display: inline-flex;
  min-height: 28px;
  align-items: center;
  gap: 5px;
  padding: 5px 9px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-status);
  color: var(--admin-muted);
  background: var(--admin-canvas);
  font-size: 11px;
  font-weight: 650;
}

.agenda-summary span:first-child {
  border-color: #b9d8d0;
  color: var(--admin-primary);
  background: #edf7f4;
}

.agenda-body {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  padding: 18px;
}

.agenda-list {
  display: grid;
  gap: 9px;
}

.agenda-item {
  display: grid;
  min-height: 82px;
  grid-template-columns: 38px minmax(0, 1fr) auto 18px;
  align-items: center;
  gap: 12px;
  padding: 12px 13px;
  border: 1px solid var(--admin-border);
  border-radius: 11px;
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  text-align: left;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease,
    transform 160ms ease,
    background 160ms ease;
}

.agenda-item:hover {
  border-color: var(--admin-border-strong);
  background: var(--admin-surface-soft);
  box-shadow: 0 8px 22px rgb(26 26 26 / 7%);
  transform: translateY(-1px);
}

.agenda-item__icon {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 10px;
  color: #315f7c;
  background: #edf6fc;
}

.agenda-item__icon[data-kind="move-out"] {
  color: #755d0c;
  background: #fff7d9;
}

.agenda-item__icon[data-kind="hold"] {
  color: #765c14;
  background: #fff8df;
}

.agenda-item__icon[data-kind="maintenance"] {
  color: #97453d;
  background: #fff0ee;
}

.agenda-item__icon[data-kind="block"] {
  color: #5f5d58;
  background: #efeeec;
}

.agenda-item__content {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.agenda-item__eyebrow {
  color: var(--admin-primary);
  font-size: 10px;
  font-weight: 700;
}

.agenda-item__content strong {
  overflow: hidden;
  color: var(--admin-ink);
  font-size: 13px;
  font-weight: 680;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.agenda-item__content small {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 4px;
  overflow: hidden;
  color: var(--admin-muted);
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.agenda-item__arrow {
  color: var(--admin-muted);
  transition: transform 160ms ease;
}

.agenda-item:hover .agenda-item__arrow {
  color: var(--admin-primary);
  transform: translateX(2px);
}

.agenda-empty {
  display: grid;
  min-height: 100%;
  place-content: center;
  justify-items: center;
  padding: 32px;
  color: var(--admin-muted);
  text-align: center;
}

.agenda-empty > span {
  display: grid;
  width: 48px;
  height: 48px;
  margin-bottom: 12px;
  place-items: center;
  border-radius: 14px;
  color: var(--admin-primary);
  background: #edf7f4;
}

.agenda-empty strong {
  color: var(--admin-charcoal);
  font-size: 15px;
}

.agenda-empty p {
  max-width: 300px;
  margin: 7px 0 0;
  font-size: 11px;
  line-height: 1.6;
}

.available-room-actions {
  display: grid;
  gap: 11px;
  margin-top: 16px;
  padding: 14px;
  border: 1px solid var(--admin-border);
  border-radius: 11px;
  background: var(--admin-surface-soft);
}

.available-room-actions h3 {
  margin: 0;
  color: var(--admin-charcoal);
  font-size: 13px;
}

.available-room-actions p {
  margin: 3px 0 0;
  color: var(--admin-muted);
  font-size: 10px;
}

.available-room-actions > div:last-child {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.available-room-actions a {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 5px;
  padding: 0 10px;
  border: 1px solid #b9d8d0;
  border-radius: var(--admin-radius-control);
  color: var(--admin-primary);
  background: var(--admin-canvas);
  font-size: 10px;
  font-weight: 680;
  text-decoration: none;
}

.agenda-footer {
  display: flex;
  min-height: 50px;
  align-items: center;
  gap: 6px;
  padding: 10px 26px;
  border-top: 1px solid var(--admin-border);
  color: var(--admin-muted);
  background: var(--admin-surface-soft);
  font-size: 10px;
}

.agenda-footer > span:first-child {
  margin-right: auto;
}

.agenda-footer kbd {
  padding: 2px 5px;
  border: 1px solid var(--admin-border-strong);
  border-radius: 4px;
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  font: inherit;
  font-weight: 700;
  box-shadow: 0 1px 0 var(--admin-border);
}

@keyframes agenda-overlay-in {
  from {
    background: rgb(26 26 26 / 0%);
    backdrop-filter: blur(0);
  }
}

@keyframes agenda-panel-in {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.985);
  }
}

@media (max-width: 960px) {
  .agenda-overlay--detail-open {
    padding-right: 24px;
  }

  .agenda-overlay--detail-open .agenda-workspace {
    width: min(680px, calc(100vw - 48px));
  }
}

@media (max-width: 720px) {
  .agenda-overlay {
    padding: 0;
  }

  .agenda-workspace {
    width: 100vw;
    height: 100dvh;
  }

  .agenda-panel {
    border: 0;
    border-radius: 0;
  }

  .agenda-header {
    padding: calc(18px + env(safe-area-inset-top)) 18px 16px;
  }

  .agenda-header p {
    display: none;
  }

  .agenda-summary {
    padding: 10px 18px;
  }

  .agenda-body {
    padding: 13px;
  }

  .agenda-item {
    grid-template-columns: 38px minmax(0, 1fr) 18px;
  }

  .agenda-item :deep(.status-badge) {
    display: none;
  }

  .agenda-footer {
    padding-right: 18px;
    padding-left: 18px;
  }

  .agenda-footer > span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

@media (prefers-reduced-motion: reduce) {
  .agenda-overlay,
  .agenda-workspace {
    transition: none;
  }

  .agenda-overlay,
  .agenda-panel {
    animation: none;
  }
}
</style>
