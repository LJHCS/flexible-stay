<script setup lang="ts">
import {
  ArrowRight,
  Ban,
  DoorOpen,
  LogIn,
  RotateCcw,
} from "@lucide/vue";
import type { Component } from "vue";
import type {
  DashboardActionItem,
  DashboardActionKind,
  DashboardSection,
} from "~/pages/admin/dashboard/dashboard-home.types";

const props = defineProps<{
  section: DashboardSection<DashboardActionItem[]>;
}>();

const emit = defineEmits<{
  retry: [];
}>();

const items = computed(() =>
  props.section.status === "ok" ? props.section.data : [],
);

const totalCount = computed(() =>
  items.value.reduce((sum, item) => sum + item.count, 0),
);

const icons: Record<DashboardActionKind, Component> = {
  conflict: Ban,
  arrival: LogIn,
  departure: DoorOpen,
  block_start: Ban,
  block_end: Ban,
};
</script>

<template>
  <section class="task-panel" aria-labelledby="today-task-title">
    <header class="panel-header">
      <div>
        <h2 id="today-task-title">오늘의 할 일</h2>
        <p>기준일에 처리할 운영 업무입니다.</p>
      </div>
      <strong>{{ totalCount }}건</strong>
    </header>

    <div v-if="section.status === 'loading'" class="panel-loading" aria-live="polite">
      <span v-for="index in 4" :key="index" />
      <b class="sr-only">오늘의 할 일을 불러오는 중입니다.</b>
    </div>

    <div v-else-if="section.status === 'error'" class="panel-error">
      <p>{{ section.message }}</p>
      <button type="button" @click="emit('retry')">
        <RotateCcw :size="14" aria-hidden="true" />
        다시 시도
      </button>
    </div>

    <div v-else class="task-list">
      <NuxtLink
        v-for="item in items"
        :key="item.id"
        class="task-row"
        :data-kind="item.kind"
        :to="{ path: item.drilldown.path, query: item.drilldown.query }"
      >
        <span class="task-icon" aria-hidden="true">
          <component :is="icons[item.kind]" :size="16" />
        </span>
        <span class="task-copy">
          <strong>{{ item.label }}</strong>
          <small>{{ item.detail }}</small>
        </span>
        <b>{{ item.count }}</b>
        <ArrowRight :size="14" aria-hidden="true" />
      </NuxtLink>
    </div>
  </section>
</template>

<style scoped>
.task-panel {
  min-width: 0;
  padding: 18px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
}

.panel-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 13px;
  border-bottom: 1px solid var(--admin-border);
}

h2 {
  margin: 0;
  color: var(--admin-ink);
  font-size: 17px;
  font-weight: 680;
}

.panel-header p {
  margin: 4px 0 0;
  color: var(--admin-muted);
  font-size: 11px;
}

.panel-header > strong {
  color: var(--admin-primary);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.task-list {
  display: grid;
  margin-top: 4px;
}

.task-row {
  display: grid;
  min-width: 0;
  min-height: 61px;
  grid-template-columns: 32px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 9px;
  padding: 8px 2px;
  border-bottom: 1px solid var(--admin-border);
  color: var(--admin-charcoal);
  text-decoration: none;
}

.task-row:last-child {
  border-bottom: 0;
}

.task-row:hover .task-copy strong {
  color: var(--admin-primary);
}

.task-icon {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border-radius: 8px;
  color: var(--admin-primary);
  background: #e9f3f0;
}

.task-row[data-kind="departure"] .task-icon {
  color: #876812;
  background: #fff5d7;
}

.task-row[data-kind^="block"] .task-icon {
  color: #a84f45;
  background: #ffefed;
}

.task-copy {
  min-width: 0;
}

.task-copy strong,
.task-copy small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-copy strong {
  font-size: 11px;
  font-weight: 680;
}

.task-copy small {
  margin-top: 2px;
  color: var(--admin-muted);
  font-size: 9px;
}

.task-row > b {
  min-width: 22px;
  color: var(--admin-ink);
  font-size: 16px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.panel-loading {
  display: grid;
  gap: 9px;
  padding-top: 13px;
}

.panel-loading span {
  height: 48px;
  border-radius: 8px;
  background: var(--admin-surface);
}

.panel-error {
  display: grid;
  min-height: 220px;
  place-items: center;
  align-content: center;
  gap: 12px;
  color: #97453d;
  text-align: center;
}

.panel-error p {
  margin: 0;
  font-size: 12px;
}

.panel-error button {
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
</style>
