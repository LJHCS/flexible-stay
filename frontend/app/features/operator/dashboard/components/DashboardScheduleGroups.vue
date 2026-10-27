<script setup lang="ts">
import { resolveComponent } from "vue";
import type { RouteLocationRaw } from "vue-router";
import {
  getScheduleCountLabel,
  type DashboardScheduleGroup,
  type DashboardScheduleKind,
  type DashboardScheduleLoadState,
} from "../schedule-groups";

withDefaults(defineProps<{
  status: DashboardScheduleLoadState;
  groups: readonly DashboardScheduleGroup[];
  dateLabel: string;
  allScheduleTo: RouteLocationRaw;
  groupLinks?: Partial<Record<DashboardScheduleKind, RouteLocationRaw>>;
  errorMessage?: string;
  isMock?: boolean;
}>(), {
  groupLinks: () => ({}),
  errorMessage: "입퇴실 일정을 불러오지 못했습니다.",
  isMock: false,
});

const NuxtLink = resolveComponent("NuxtLink");
const emit = defineEmits<{ retry: [] }>();
</script>

<template>
  <section class="schedule-ledger" aria-labelledby="today-schedule-title" :aria-busy="status === 'loading'">
    <header class="schedule-heading">
      <div>
        <h2 id="today-schedule-title">오늘 일정</h2>
        <p>{{ dateLabel }}<span v-if="isMock"> · 샘플 데이터</span></p>
      </div>
      <NuxtLink class="all-schedules" :to="allScheduleTo">전체 일정 보기</NuxtLink>
    </header>

    <div v-if="status === 'error'" class="schedule-error" role="alert">
      <span>{{ errorMessage }}</span>
      <button type="button" @click="emit('retry')">다시 시도</button>
    </div>

    <div class="schedule-groups">
      <section v-for="group in groups" :key="group.id" class="schedule-group" :aria-labelledby="`schedule-${group.id}-title`">
        <h3 :id="`schedule-${group.id}-title`">
          {{ group.label }}
          <strong>{{ getScheduleCountLabel(group, status) }}</strong>
          <small v-if="status === 'ready' && group.unresolvedCount">확인된 일정</small>
        </h3>

        <div class="schedule-columns" aria-hidden="true"><span>시간</span><span>호실</span><span>상태</span></div>

        <div v-if="group.unavailable" class="schedule-empty">
          <p>{{ group.unavailableMessage }}</p>
        </div>
        <div v-else-if="status === 'loading'" class="schedule-loading" role="status">
          <span class="loading-row" aria-hidden="true" />
          <span class="loading-row" aria-hidden="true" />
          <span class="screen-reader-only">{{ group.label }} 일정을 불러오는 중입니다.</span>
        </div>
        <div v-else-if="status === 'error'" class="schedule-empty">
          <p>일정을 확인할 수 없습니다.</p>
        </div>
        <template v-else>
          <ul v-if="group.rows.length" class="schedule-rows">
            <li v-for="row in group.rows" :key="row.id">
              <component :is="row.to ? NuxtLink : 'div'" class="schedule-row" :to="row.to" :aria-label="row.to ? `${group.label} ${row.roomLabel}, ${row.statusLabel}, 예약 상세 보기` : undefined">
                <span class="schedule-time">{{ row.timeLabel }}</span>
                <span class="schedule-room">{{ row.roomLabel }}</span>
                <span class="schedule-status" :data-tone="row.statusTone">{{ row.statusLabel }}</span>
                <small>{{ row.note }}</small>
              </component>
            </li>
          </ul>
          <div v-else class="schedule-empty"><p>{{ group.unresolvedCount ? '확인된 일정이 없습니다.' : `오늘 ${group.label} 일정이 없습니다.` }}</p></div>
          <p v-if="group.unresolvedCount" class="schedule-incomplete">객실 정보를 확인하지 못한 예약 {{ group.unresolvedCount }}건은 제외했습니다.</p>
        </template>

        <NuxtLink v-if="groupLinks[group.id]" class="group-link" :to="groupLinks[group.id]">객실 일정 보기</NuxtLink>
      </section>
    </div>
  </section>
</template>

<style scoped>
.schedule-ledger {
  --schedule-paper: #fcfbf8;
  --schedule-ink: #292726;
  --schedule-muted: #77736e;
  --schedule-rule: #dfdcd6;
  --schedule-rule-soft: #e9e6e1;
  --schedule-accent: var(--admin-primary, #1769e0);
  --schedule-hover: #f1efeb;
  --schedule-error-ink: #9e3931;
  --schedule-error-paper: #fff4f1;
  --schedule-skeleton: #ece9e3;
  --schedule-shadow: 0 2px 7px rgb(41 39 38 / 2%);
  min-width: 0;
  padding: 20px 22px 18px;
  border: 1px solid var(--schedule-rule-soft);
  border-radius: 14px;
  color: var(--schedule-ink);
  background: var(--schedule-paper);
  box-shadow: var(--schedule-shadow);
}

.schedule-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.schedule-heading h2 { margin: 0; font-size: 22px; font-weight: 700; line-height: 1.3; letter-spacing: -.025em; }
.schedule-heading p { margin: 4px 0 0; color: var(--schedule-muted); font-size: 12px; line-height: 1.5; }
.all-schedules { display: inline-flex; min-height: 34px; align-items: center; padding: 0 11px; border: 1px solid var(--schedule-rule); border-radius: 8px; color: var(--schedule-ink); font-size: 12px; font-weight: 600; text-decoration: none; white-space: nowrap; }
.all-schedules:hover { background: var(--schedule-hover); }
.schedule-groups { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
.schedule-group { display: flex; min-width: 0; flex-direction: column; }
.schedule-group + .schedule-group { padding-left: 20px; border-left: 1px solid var(--schedule-rule-soft); }
.schedule-group h3 { display: flex; align-items: baseline; gap: 10px; margin: 0 0 9px; font-size: 20px; font-weight: 680; line-height: 1.4; letter-spacing: -.02em; }
.schedule-group h3 strong { font-size: 18px; font-weight: 650; font-variant-numeric: tabular-nums; }
.schedule-group h3 small { color: var(--schedule-muted); font-size: 10px; font-weight: 400; }
.schedule-columns, .schedule-row { display: grid; min-width: 0; grid-template-columns: minmax(0, .9fr) minmax(0, 1fr) minmax(0, .8fr); column-gap: 10px; }
.schedule-columns { padding: 0 0 8px; border-bottom: 1px solid var(--schedule-rule); color: var(--schedule-muted); font-size: 11px; }
.schedule-rows { margin: 0; padding: 0; list-style: none; }
.schedule-rows li { border-bottom: 1px solid var(--schedule-rule-soft); }
.schedule-row { padding: 11px 0 10px; color: var(--schedule-ink); font-size: 13px; line-height: 1.4; text-decoration: none; }
a.schedule-row:hover { background: var(--schedule-hover); }
.schedule-row > span { min-width: 0; overflow-wrap: anywhere; }
.schedule-time, .schedule-room { font-variant-numeric: tabular-nums; }
.schedule-time { color: var(--schedule-muted); }
.schedule-status { color: var(--schedule-muted); }
.schedule-status[data-tone="complete"] { color: var(--schedule-ink); }
.schedule-status[data-tone="in-progress"] { color: var(--schedule-accent); }
.schedule-row small { grid-column: 1 / -1; margin-top: 5px; color: var(--schedule-muted); font-size: 11px; }
.schedule-empty { display: flex; min-height: 115px; align-items: center; padding: 12px 0; }
.schedule-empty p { margin: 0; color: var(--schedule-muted); font-size: 13px; line-height: 1.6; overflow-wrap: anywhere; }
.group-link { align-self: flex-start; margin-top: auto; padding-top: 12px; color: var(--schedule-accent); font-size: 12px; line-height: 1.5; text-underline-offset: 3px; }
.schedule-incomplete { margin: 10px 0 0; color: var(--schedule-muted); font-size: 11px; line-height: 1.5; }
.schedule-error { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 18px; padding: 10px 12px; border-radius: 6px; color: var(--schedule-error-ink); background: var(--schedule-error-paper); font-size: 13px; }
.schedule-error button { min-height: 34px; padding: 0 10px; border: 1px solid currentColor; border-radius: 6px; color: inherit; background: transparent; font: inherit; font-size: 12px; cursor: pointer; }
.schedule-loading { display: grid; gap: 12px; padding: 13px 0; }
.loading-row { display: block; height: 42px; border-radius: 4px; background: var(--schedule-skeleton); }
.schedule-ledger a:focus-visible, .schedule-ledger button:focus-visible { outline: 2px solid var(--schedule-accent); outline-offset: 4px; }
.screen-reader-only { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

@media (max-width: 780px) {
  .schedule-ledger { padding: 18px; }
  .schedule-groups { grid-template-columns: minmax(0, 1fr); gap: 22px; }
  .schedule-group + .schedule-group { padding-top: 20px; padding-left: 0; border-top: 1px solid var(--schedule-rule); border-left: 0; }
  .schedule-empty { min-height: 74px; }
  .schedule-columns { font-size: 12px; }
  .schedule-row { font-size: 14px; }
}

@media (max-width: 420px) {
  .schedule-heading { flex-wrap: wrap; gap: 12px; }
  .all-schedules { min-height: 36px; }
}
</style>
