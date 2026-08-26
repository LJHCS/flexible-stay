<script setup lang="ts">
import type { RoomOperationsRoom } from "../types";

const props = defineProps<{
  room: RoomOperationsRoom;
}>();

const emit = defineEmits<{
  select: [room: RoomOperationsRoom];
}>();

const statusLabels = {
  available: "판매 가능",
  active_hold: "활성 HOLD",
  reserved: "예약 완료",
  move_in: "입주 예정",
  occupied: "재실 중",
  move_out: "퇴실 예정",
  maintenance: "수리 중",
  blocked: "판매 중지",
} as const;

const guestName = computed(() => {
  if (props.room.currentReservation) {
    return props.room.currentReservation.guestName;
  }

  if (["active_hold", "reserved", "move_in"].includes(props.room.status)) {
    return props.room.nextReservation?.guestName ?? "—";
  }

  return "—";
});
</script>

<template>
  <button
    type="button"
    class="room-card"
    :data-status="room.status"
    :aria-label="`${room.buildingName} ${room.roomNumber}호 ${room.roomTypeName}, ${statusLabels[room.status]}, ${guestName === '—' ? '이름 없음' : guestName}, 상세 보기`"
    @click="emit('select', room)"
  >
    <span class="room-card__status">
      <strong>{{ statusLabels[room.status] }}</strong>
      <span aria-hidden="true" />
    </span>

    <span class="room-card__body">
      <strong class="room-card__number">{{ room.roomNumber }}호</strong>
      <span class="room-card__type">{{ room.roomTypeName }}</span>
      <span
        class="room-card__guest"
        :class="{ 'room-card__guest--empty': guestName === '—' }"
      >
        {{ guestName }}
      </span>
    </span>
  </button>
</template>

<style scoped>
.room-card {
  --room-status-color: #77736c;

  position: relative;
  display: flex;
  min-width: 0;
  min-height: 148px;
  overflow: hidden;
  flex-direction: column;
  padding: 0;
  border: 1px solid var(--admin-border);
  border-top: 3px solid var(--room-status-color);
  border-radius: 6px;
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  text-align: left;
  transition:
    border-color 150ms ease,
    background-color 150ms ease;
}

.room-card:hover {
  border-right-color: var(--admin-border-strong);
  border-bottom-color: var(--admin-border-strong);
  border-left-color: var(--admin-border-strong);
  background: var(--admin-surface-soft);
}

.room-card:focus-visible {
  outline: 2px solid var(--admin-primary);
  outline-offset: 2px;
}

.room-card[data-status="available"] {
  --room-status-color: #3f9a7e;
}

.room-card[data-status="active_hold"] {
  --room-status-color: #b9912e;
}

.room-card[data-status="reserved"] {
  --room-status-color: #6e8fae;
}

.room-card[data-status="move_in"] {
  --room-status-color: #8068ad;
}

.room-card[data-status="occupied"] {
  --room-status-color: var(--admin-primary);
}

.room-card[data-status="move_out"] {
  --room-status-color: #c48812;
}

.room-card[data-status="maintenance"] {
  --room-status-color: #c56054;
}

.room-card[data-status="blocked"] {
  --room-status-color: #b44940;
}

.room-card__status {
  display: flex;
  min-height: 34px;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 12px;
  border-bottom: 1px solid var(--admin-border);
  color: var(--room-status-color);
}

.room-card__status strong {
  overflow: hidden;
  font-size: 11px;
  font-weight: 720;
  letter-spacing: -0.01em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.room-card__status > span {
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--room-status-color);
}

.room-card__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  padding: 13px 13px 12px;
}

.room-card__number {
  overflow: hidden;
  color: var(--admin-ink);
  font-size: 21px;
  font-weight: 720;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.035em;
  line-height: 1.15;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.room-card__type {
  margin-top: 3px;
  overflow: hidden;
  color: var(--admin-muted);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.room-card__guest {
  margin-top: auto;
  overflow: hidden;
  padding-top: 12px;
  color: var(--admin-charcoal);
  font-size: 13px;
  font-weight: 650;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.room-card__guest--empty {
  color: var(--admin-muted);
  font-weight: 500;
}
</style>
