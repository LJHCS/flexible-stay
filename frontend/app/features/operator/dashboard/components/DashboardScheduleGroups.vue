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

function scheduleNoteLines(note: string) {
  const [summary, ...details] = note.split(" · ");
  return details.length ? [summary, details.join(" / ")] : [summary];
}
</script>

<template>
  <section class="schedule-ledger" aria-labelledby="today-schedule-title" :aria-busy="status === 'loading'">
    <header class="schedule-heading">
      <div>
        <h2 id="today-schedule-title">오늘 일정</h2>
        <p><span>{{ dateLabel }}</span><span v-if="isMock">샘플 데이터</span></p>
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

        <div class="schedule-columns" aria-hidden="true"><span>시간</span><span>호실</span><span>상태</span><span>메모</span></div>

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
              <component :is="row.to ? NuxtLink : 'div'" class="schedule-row" :to="row.to" :aria-label="row.to ? `${group.label} ${row.roomLabel}, ${row.statusLabel}, 상세 보기` : undefined">
                <span class="schedule-time">{{ row.timeLabel }}</span>
                <span class="schedule-room">{{ row.roomLabel }}</span>
                <span class="schedule-status" :data-tone="row.statusTone">{{ row.statusLabel }}</span>
                <small><span v-for="(line, index) in scheduleNoteLines(row.note)" :key="index" class="schedule-note-line">{{ line }}</span></small>
              </component>
            </li>
          </ul>
          <div v-else class="schedule-empty"><p>{{ group.unresolvedCount ? '확인된 일정이 없습니다.' : `오늘 ${group.label} 일정이 없습니다.` }}</p></div>
          <p v-if="group.unresolvedCount" class="schedule-incomplete">객실 정보를 확인하지 못한 예약 {{ group.unresolvedCount }}건은 제외했습니다.</p>
        </template>

        <NuxtLink v-if="groupLinks[group.id]" class="group-link" :to="groupLinks[group.id]">{{ group.id === 'cleaning' ? '요청·작업 보기' : '객실 일정 보기' }}</NuxtLink>
      </section>
    </div>
  </section>
</template>

<style scoped src="../../../../assets/css/operator-workspace/schedule.css"></style>
