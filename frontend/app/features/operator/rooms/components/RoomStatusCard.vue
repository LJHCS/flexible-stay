<script setup lang="ts">
import { CalendarDays, ChevronRight, UserRound } from "@lucide/vue";
import RoomStatusBadge from "./RoomStatusBadge.vue";
import type { RoomOperationsRoom } from "../types";

const props = defineProps<{
  room: RoomOperationsRoom;
}>();

const emit = defineEmits<{
  select: [room: RoomOperationsRoom];
}>();

const reservation = computed(
  () => props.room.currentReservation ?? props.room.nextReservation,
);

const reservationLabel = computed(() =>
  props.room.currentReservation ? "현재 입주자" : "다음 예약",
);

const statusLabels = {
  available: "판매 가능",
  active_hold: "활성 HOLD",
  reserved: "예약 완료",
  move_in: "입주 예정",
  occupied: "재실 중",
  move_out: "체크아웃 예정",
  maintenance: "수리 중",
  blocked: "판매 중지",
} as const;

const formatDateRange = (startDate: string, endDate: string) => {
  const format = (value: string) => {
    const date = new Date(`${value}T12:00:00`);
    return `${date.getMonth() + 1}.${String(date.getDate()).padStart(2, "0")}`;
  };

  return `${format(startDate)}–${format(endDate)}`;
};
</script>

<template>
  <button
    type="button"
    class="room-card"
    :data-status="room.status"
    :aria-label="`${room.buildingName} ${room.roomNumber}호 ${room.roomTypeName}, ${statusLabels[room.status]}, ${room.nextAction}, 상세 보기`"
    @click="emit('select', room)"
  >
    <span class="room-card__status-line" aria-hidden="true" />

    <span class="room-card__header">
      <span>
        <strong>{{ room.roomNumber }}호</strong>
        <small>{{ room.roomTypeName }}</small>
      </span>
      <RoomStatusBadge :status="room.status" compact />
    </span>

    <span v-if="reservation" class="room-card__reservation">
      <span>
        <UserRound :size="14" aria-hidden="true" />
        <small>{{ reservationLabel }}</small>
        <strong>{{ reservation.guestName }}</strong>
      </span>
      <span>
        <CalendarDays :size="14" aria-hidden="true" />
        <small>이용 기간</small>
        <strong>
          {{ formatDateRange(reservation.startDate, reservation.endDate) }}
        </strong>
      </span>
    </span>
    <span v-else class="room-card__empty">현재 연결된 예약이 없습니다.</span>

    <span class="room-card__footer">
      <span>
        <small>다음 업무</small>
        <strong>{{ room.nextAction }}</strong>
      </span>
      <ChevronRight :size="18" aria-hidden="true" />
    </span>
  </button>
</template>

<style scoped>
.room-card {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 210px;
  overflow: hidden;
  flex-direction: column;
  padding: 17px 16px 15px 19px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  text-align: left;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease,
    transform 160ms ease;
}

.room-card:hover {
  border-color: var(--admin-border-strong);
  box-shadow: 0 8px 22px rgb(55 53 47 / 8%);
  transform: translateY(-1px);
}

.room-card:focus-visible {
  border-color: var(--admin-primary);
}

.room-card__status-line {
  position: absolute;
  inset: 0 auto 0 0;
  width: 4px;
  background: #b8b5af;
}

.room-card[data-status="available"] .room-card__status-line {
  background: #3f9a7e;
}

.room-card[data-status="active_hold"] .room-card__status-line {
  background: #b9912e;
}

.room-card[data-status="reserved"] .room-card__status-line {
  background: #6ea2c7;
}

.room-card[data-status="move_in"] .room-card__status-line {
  background: #8a74ba;
}

.room-card[data-status="occupied"] .room-card__status-line {
  background: var(--admin-primary);
}

.room-card[data-status="move_out"] .room-card__status-line {
  background: #c79b2c;
}

.room-card[data-status="maintenance"] .room-card__status-line {
  background: #c56054;
}

.room-card[data-status="blocked"] .room-card__status-line {
  background: #77736c;
}

.room-card__header,
.room-card__footer,
.room-card__reservation > span {
  display: flex;
  align-items: center;
}

.room-card__header {
  justify-content: space-between;
  gap: 12px;
}

.room-card__header > span:first-child {
  min-width: 0;
}

.room-card__header strong,
.room-card__header small {
  display: block;
}

.room-card__header strong {
  color: var(--admin-ink);
  font-size: 18px;
  font-weight: 680;
  letter-spacing: -0.025em;
}

.room-card__header small {
  margin-top: 2px;
  color: var(--admin-muted);
  font-size: 12px;
}

.room-card__reservation {
  display: grid;
  gap: 8px;
  margin-top: 19px;
}

.room-card__reservation > span {
  min-width: 0;
  gap: 7px;
  color: var(--admin-muted);
}

.room-card__reservation small {
  min-width: 54px;
  font-size: 11px;
}

.room-card__reservation strong {
  overflow: hidden;
  color: var(--admin-charcoal);
  font-size: 12px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.room-card__empty {
  display: flex;
  min-height: 58px;
  align-items: center;
  margin-top: 14px;
  color: var(--admin-muted);
  font-size: 12px;
}

.room-card__footer {
  justify-content: space-between;
  gap: 10px;
  margin-top: auto;
  padding-top: 13px;
  border-top: 1px solid var(--admin-border);
}

.room-card__footer > span {
  min-width: 0;
}

.room-card__footer small,
.room-card__footer strong {
  display: block;
}

.room-card__footer small {
  color: var(--admin-muted);
  font-size: 10px;
}

.room-card__footer strong {
  margin-top: 2px;
  overflow: hidden;
  font-size: 12px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
