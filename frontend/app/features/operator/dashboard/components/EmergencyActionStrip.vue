<script setup lang="ts">
import {
  AlertTriangle,
  ArrowRight,
  CircleCheck,
  RotateCcw,
} from "@lucide/vue";
import type {
  DashboardActionItem,
  DashboardSection,
} from "../types";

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
</script>

<template>
  <section class="emergency-strip" aria-labelledby="emergency-title">
    <div class="strip-heading">
      <span class="heading-icon" aria-hidden="true">
        <AlertTriangle :size="17" />
      </span>
      <div>
        <strong id="emergency-title">긴급 조치</strong>
        <small>즉시 확인이 필요한 예외</small>
      </div>
      <b v-if="totalCount">{{ totalCount }}건</b>
    </div>

    <div v-if="section.status === 'loading'" class="strip-status" aria-live="polite">
      <span class="skeleton" />
      <span class="sr-only">긴급 조치를 불러오는 중입니다.</span>
    </div>

    <div v-else-if="section.status === 'error'" class="strip-status strip-status--error">
      <span>{{ section.message }}</span>
      <button type="button" @click="emit('retry')">
        <RotateCcw :size="14" aria-hidden="true" />
        다시 시도
      </button>
    </div>

    <div v-else-if="!items.length" class="strip-status strip-status--clear">
      <CircleCheck :size="18" aria-hidden="true" />
      <span>현재 즉시 처리할 긴급 항목이 없습니다.</span>
    </div>

    <div v-else class="action-list">
      <NuxtLink
        v-for="item in items"
        :key="item.id"
        class="action-item"
        :data-severity="item.severity"
        :to="{ path: item.drilldown.path, query: item.drilldown.query }"
      >
        <span>
          <strong>{{ item.label }}</strong>
          <small>{{ item.detail }}</small>
        </span>
        <b>{{ item.count }}</b>
        <ArrowRight :size="15" aria-hidden="true" />
      </NuxtLink>
    </div>
  </section>
</template>

<style scoped>
.emergency-strip {
  display: grid;
  min-height: 126px;
  gap: 11px;
  padding: 15px;
  border: 1px solid #ecd9a7;
  border-radius: var(--admin-radius-card);
  background: #fefaf3;
}

.strip-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 1px;
}

.heading-icon {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 9px;
  color: #956b16;
  background: #f8e7b7;
}

.strip-heading strong,
.strip-heading small,
.action-item strong,
.action-item small {
  display: block;
}

.strip-heading strong {
  color: #493b1f;
  font-size: 13px;
}

.strip-heading > b {
  margin-left: auto;
  color: #a45436;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.strip-heading small {
  margin-top: 2px;
  color: #8f7a4b;
  font-size: 10px;
}

.strip-status {
  display: flex;
  min-height: 55px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 9px 14px;
  border: 1px solid rgb(151 119 49 / 12%);
  border-radius: 9px;
  color: #705d32;
  background: rgb(255 255 255 / 72%);
  font-size: 12px;
  font-weight: 650;
}

.strip-status--clear {
  justify-content: flex-start;
  color: #42665b;
}

.strip-status--error {
  justify-content: space-between;
  color: #924b43;
}

.strip-status button {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  border: 1px solid #e8cbc7;
  border-radius: 8px;
  background: #fff;
  font-size: 11px;
  font-weight: 700;
}

.action-list {
  display: grid;
  gap: 7px;
}

.action-item {
  display: grid;
  min-width: 0;
  min-height: 56px;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid rgb(151 119 49 / 16%);
  border-radius: 9px;
  color: var(--admin-charcoal);
  background: rgb(255 255 255 / 78%);
}

.action-item > span {
  min-width: 0;
}

.action-item strong,
.action-item small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.action-item strong {
  font-size: 11px;
}

.action-item small {
  margin-top: 2px;
  color: var(--admin-muted);
  font-size: 9px;
}

.action-item b {
  display: grid;
  min-width: 24px;
  height: 24px;
  place-items: center;
  border-radius: 7px;
  color: #9c453c;
  background: #ffe8e4;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.skeleton {
  width: min(100%, 460px);
  height: 16px;
  border-radius: 6px;
  background: linear-gradient(90deg, #f1ead8, #fff, #f1ead8);
  background-size: 200% 100%;
  animation: pulse 1.2s infinite;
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

@keyframes pulse {
  to {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .skeleton {
    animation: none;
  }
}

@media (max-width: 760px) {
  .action-list {
    grid-template-columns: 1fr;
  }
}
</style>
