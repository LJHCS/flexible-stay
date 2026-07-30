<script setup lang="ts">
import {
  Ban,
  CalendarClock,
  CircleCheck,
  DoorOpen,
  LogIn,
  LogOut,
  Sparkles,
  Wrench,
} from "@lucide/vue";
import type { Component } from "vue";
import type { RoomOperationalStatus } from "~/pages/admin/dashboard/dashboard.types";

const props = withDefaults(
  defineProps<{
    status: RoomOperationalStatus;
    compact?: boolean;
  }>(),
  {
    compact: false,
  },
);

const statusMeta: Record<
  RoomOperationalStatus,
  { label: string; icon: Component }
> = {
  available: { label: "판매 가능", icon: CircleCheck },
  reserved: { label: "예약 완료", icon: CalendarClock },
  move_in: { label: "입주 예정", icon: LogIn },
  occupied: { label: "재실 중", icon: DoorOpen },
  move_out: { label: "체크아웃 예정", icon: LogOut },
  cleaning: { label: "청소 중", icon: Sparkles },
  maintenance: { label: "수리 중", icon: Wrench },
  blocked: { label: "판매 중지", icon: Ban },
};

const meta = computed(() => statusMeta[props.status]);
</script>

<template>
  <span
    class="status-badge"
    :class="{ 'status-badge--compact': compact }"
    :data-status="status"
  >
    <component :is="meta.icon" :size="compact ? 13 : 14" :stroke-width="2" />
    <span>{{ meta.label }}</span>
  </span>
</template>

<style scoped>
.status-badge {
  display: inline-flex;
  min-height: 28px;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  border: 1px solid transparent;
  border-radius: var(--admin-radius-status);
  color: var(--admin-charcoal);
  background: var(--admin-surface-soft);
  font-size: 12px;
  font-weight: 650;
  line-height: 1;
  white-space: nowrap;
}

.status-badge--compact {
  min-height: 24px;
  gap: 4px;
  padding: 4px 7px;
  font-size: 11px;
}

.status-badge[data-status="available"] {
  border-color: #bfe1d6;
  color: #12604f;
  background: #e9f6f1;
}

.status-badge[data-status="reserved"] {
  border-color: #c7dced;
  color: #315f7c;
  background: #edf6fc;
}

.status-badge[data-status="move_in"] {
  border-color: #d9cff1;
  color: #66518d;
  background: #f4f0fb;
}

.status-badge[data-status="occupied"] {
  border-color: #b9d8d0;
  color: #0f584b;
  background: #deeee9;
}

.status-badge[data-status="move_out"] {
  border-color: #eadb9b;
  color: #755d0c;
  background: #fff7d9;
}

.status-badge[data-status="cleaning"] {
  border-color: #d9cff0;
  color: #6b538f;
  background: #f4effb;
}

.status-badge[data-status="maintenance"] {
  border-color: #efc9c3;
  color: #97453d;
  background: #fff0ee;
}

.status-badge[data-status="blocked"] {
  border-color: #d6d4d0;
  color: #5f5d58;
  background: #efeeec;
}
</style>
