<script setup lang="ts">
import { RotateCcw } from "@lucide/vue";
import { formatRoomFloor } from "~/adapters/operator/room-operations-adapter";
import RoomStatusCard from "./RoomStatusCard.vue";
import type { RoomOperationsRoom } from "../types";

const props = defineProps<{
  rooms: RoomOperationsRoom[];
}>();

const emit = defineEmits<{
  select: [room: RoomOperationsRoom];
  reset: [];
}>();

const floorGroups = computed(() => {
  const groups = new Map<
    string,
    {
      buildingId: string;
      buildingName: string;
      floor: string;
      rooms: RoomOperationsRoom[];
    }
  >();

  props.rooms.forEach((room) => {
    const key = `${room.buildingId}:${room.floor}`;
    const group = groups.get(key) ?? {
      buildingId: room.buildingId,
      buildingName: room.buildingName,
      floor: room.floor,
      rooms: [],
    };
    group.rooms.push(room);
    groups.set(key, group);
  });

  return [...groups.values()]
    .sort((groupA, groupB) =>
      groupA.buildingName.localeCompare(groupB.buildingName, "ko") ||
      groupB.floor.localeCompare(groupA.floor, "ko", { numeric: true }),
    )
    .map((group) => ({
      ...group,
      occupied: group.rooms.filter((room) =>
        ["occupied", "move_in", "move_out"].includes(room.status),
      ).length,
      available: group.rooms.filter((room) => room.isSellable).length,
      service: group.rooms.filter((room) =>
        ["maintenance", "blocked"].includes(room.status),
      ).length,
      hold: group.rooms.filter((room) =>
        ["active_hold", "reserved"].includes(room.status),
      ).length,
    }));
});
</script>

<template>
  <div v-if="floorGroups.length" class="room-board">
    <section
      v-for="group in floorGroups"
      :key="`${group.buildingId}:${group.floor}`"
      class="floor-section"
      :aria-labelledby="`floor-${group.buildingId}-${group.floor}`"
    >
      <header class="floor-header">
        <div>
          <h3 :id="`floor-${group.buildingId}-${group.floor}`">
            {{ group.buildingName }} · {{ formatRoomFloor(group.floor) }}
          </h3>
          <span>객실 {{ group.rooms.length }}실</span>
        </div>
        <dl>
          <div>
            <dt>재실·입퇴실</dt>
            <dd>{{ group.occupied }}</dd>
          </div>
          <div>
            <dt>판매 가능</dt>
            <dd>{{ group.available }}</dd>
          </div>
          <div>
            <dt>현장 조치</dt>
            <dd>{{ group.service }}</dd>
          </div>
          <div>
            <dt>예약·홀드</dt>
            <dd>{{ group.hold }}</dd>
          </div>
        </dl>
      </header>

      <div class="room-grid">
        <RoomStatusCard
          v-for="room in group.rooms"
          :key="room.id"
          :room="room"
          @select="emit('select', $event)"
        />
      </div>
    </section>
  </div>

  <section v-else class="empty-state" aria-live="polite">
    <span class="empty-state__icon" aria-hidden="true">
      <RotateCcw :size="22" />
    </span>
    <h3>조건에 맞는 객실이 없습니다.</h3>
    <p>선택한 층, 객실 타입, 상태 또는 검색어를 다시 확인해 주세요.</p>
    <button type="button" @click="emit('reset')">
      <RotateCcw :size="15" aria-hidden="true" />
      필터 초기화
    </button>
  </section>
</template>

<style scoped>
.room-board {
  display: grid;
  gap: 22px;
}

.floor-section {
  overflow: hidden;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
}

.floor-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 15px 18px;
  border-bottom: 1px solid var(--admin-border);
  background: var(--admin-surface-soft);
}

.floor-header > div:first-child {
  display: flex;
  align-items: baseline;
  gap: 9px;
}

.floor-header h3 {
  margin: 0;
  color: var(--admin-ink);
  font-size: 16px;
  font-weight: 680;
}

.floor-header > div span {
  color: var(--admin-muted);
  font-size: 11px;
}

.floor-header dl {
  display: flex;
  gap: 18px;
  margin: 0;
}

.floor-header dl > div {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.floor-header dt {
  color: var(--admin-muted);
  font-size: 11px;
}

.floor-header dd {
  margin: 0;
  color: var(--admin-charcoal);
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.room-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  padding: 14px;
}

.empty-state {
  display: flex;
  min-height: 330px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 40px;
  border: 1px dashed var(--admin-border-strong);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
  text-align: center;
}

.empty-state__icon {
  display: grid;
  width: 48px;
  height: 48px;
  margin-bottom: 16px;
  place-items: center;
  border-radius: 12px;
  color: var(--admin-primary);
  background: #e9f3f0;
}

.empty-state h3 {
  margin: 0;
  font-size: 17px;
}

.empty-state p {
  max-width: 420px;
  margin: 8px 0 20px;
  color: var(--admin-muted);
  font-size: 13px;
}

.empty-state button {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  gap: 7px;
  padding: 0 13px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
  font-size: 12px;
  font-weight: 650;
}

@media (max-width: 1280px) {
  .room-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1020px) {
  .room-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .floor-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;
  }

  .floor-header dl {
    width: 100%;
    justify-content: space-between;
    gap: 8px;
  }

  .floor-header dl > div {
    align-items: flex-start;
    flex-direction: column;
    gap: 1px;
  }

  .room-grid {
    grid-template-columns: 1fr;
  }
}
</style>
