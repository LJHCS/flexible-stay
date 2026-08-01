<script setup lang="ts">
import { ArrowRight, RotateCcw } from "@lucide/vue";
import type {
  DashboardRoomState,
  DashboardSection,
} from "~/pages/admin/dashboard/dashboard-home.types";

const props = defineProps<{
  section: DashboardSection<DashboardRoomState[]>;
}>();

const emit = defineEmits<{
  retry: [];
}>();

const states = computed(() =>
  props.section.status === "ok" ? props.section.data : [],
);

const totalRooms = computed(() =>
  states.value.reduce((sum, state) => sum + state.count, 0),
);

const distributionLabel = computed(() =>
  states.value.map((state) => `${state.label} ${state.count}실`).join(", "),
);

function segmentWidth(count: number) {
  return `${totalRooms.value ? (count / totalRooms.value) * 100 : 0}%`;
}
</script>

<template>
  <section class="state-card" aria-labelledby="room-state-title">
    <header class="card-header">
      <div>
        <span class="section-kicker">Current room state</span>
        <h2 id="room-state-title">현재 객실 상태 요약</h2>
        <p>현재 운영 상태별 객실 구성입니다.</p>
      </div>
      <strong>{{ totalRooms }}실</strong>
    </header>

    <div v-if="section.status === 'loading'" class="state-loading" aria-live="polite">
      <span /><span /><span />
      <b class="sr-only">객실 상태를 불러오는 중입니다.</b>
    </div>

    <div v-else-if="section.status === 'error'" class="state-error">
      <p>{{ section.message }}</p>
      <button type="button" @click="emit('retry')">
        <RotateCcw :size="14" aria-hidden="true" />
        다시 시도
      </button>
    </div>

    <template v-else>
      <div
        class="distribution"
        role="img"
        :aria-label="`전체 ${totalRooms}실. ${distributionLabel}`"
      >
        <span
          v-for="state in states"
          v-show="state.count"
          :key="state.key"
          :data-tone="state.tone"
          :style="{ width: segmentWidth(state.count) }"
        />
      </div>

      <div class="state-list">
        <NuxtLink
          v-for="state in states"
          :key="state.key"
          class="state-row"
          :to="{ path: state.drilldown.path, query: state.drilldown.query }"
        >
          <span class="state-dot" :data-tone="state.tone" aria-hidden="true" />
          <span>{{ state.label }}</span>
          <strong>{{ state.count }}실</strong>
          <ArrowRight :size="14" aria-hidden="true" />
        </NuxtLink>
      </div>
    </template>
  </section>
</template>

<style scoped>
.state-card {
  min-width: 0;
  padding: 20px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
}

.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.section-kicker {
  display: block;
  margin-bottom: 5px;
  color: var(--admin-primary);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

h2 {
  margin: 0;
  color: var(--admin-ink);
  font-size: 17px;
  font-weight: 680;
}

.card-header p {
  margin: 5px 0 0;
  color: var(--admin-muted);
  font-size: 11px;
}

.card-header > strong {
  color: var(--admin-primary);
  font-size: 17px;
  font-variant-numeric: tabular-nums;
}

.distribution {
  display: flex;
  height: 16px;
  overflow: hidden;
  gap: 2px;
  margin: 21px 0 13px;
  border-radius: 5px;
  background: var(--admin-surface);
}

.distribution > span {
  min-width: 3px;
}

.state-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 14px;
}

.state-row {
  display: grid;
  min-width: 0;
  min-height: 48px;
  grid-template-columns: 10px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid var(--admin-border);
  color: var(--admin-charcoal);
  font-size: 11px;
}

.state-row:hover > span:nth-child(2) {
  color: var(--admin-primary);
}

.state-row strong {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.state-dot {
  width: 9px;
  height: 9px;
  border-radius: 3px;
}

[data-tone="available"] {
  background: #8fc7b5;
}

[data-tone="hold"] {
  background: #d3a83b;
}

[data-tone="occupied"] {
  background: var(--admin-primary);
}

[data-tone="arrival"] {
  background: #789fc7;
}

[data-tone="departure"] {
  background: #d4a72c;
}

[data-tone="restricted"] {
  background: #77736c;
}

.state-loading {
  display: grid;
  gap: 10px;
  margin-top: 20px;
}

.state-loading span {
  height: 42px;
  border-radius: 8px;
  background: var(--admin-surface);
}

.state-error {
  display: grid;
  min-height: 185px;
  place-items: center;
  align-content: center;
  gap: 12px;
  color: #97453d;
  text-align: center;
}

.state-error p {
  margin: 0;
  font-size: 12px;
}

.state-error button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  gap: 6px;
  padding: 0 11px;
  border: 1px solid #efc9c3;
  border-radius: 8px;
  background: #fff;
  font-size: 11px;
  font-weight: 700;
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

@media (max-width: 600px) {
  .state-list {
    grid-template-columns: 1fr;
  }
}
</style>
