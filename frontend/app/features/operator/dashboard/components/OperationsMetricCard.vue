<script setup lang="ts">
import { ChevronRight } from "@lucide/vue";
import type { DashboardMetric } from "../types";

const props = defineProps<{
  metric: DashboardMetric;
}>();

const valueLabel = computed(() => {
  if (props.metric.unit === "percent") {
    return `${new Intl.NumberFormat("ko-KR", {
      maximumFractionDigits: 1,
    }).format(props.metric.value)}%`;
  }

  return `${new Intl.NumberFormat("ko-KR").format(props.metric.value)}${
    props.metric.suffix ?? ""
  }`;
});
</script>

<template>
  <NuxtLink
    class="metric-card"
    :to="{
      path: metric.drilldown.path,
      query: metric.drilldown.query,
    }"
    :aria-label="`${metric.label} ${valueLabel}, 상세 보기`"
  >
    <span class="metric-heading">
      <span>{{ metric.label }}</span>
      <ChevronRight :size="15" aria-hidden="true" />
    </span>
    <strong>{{ valueLabel }}</strong>
    <small>{{ metric.detail }}</small>
  </NuxtLink>
</template>

<style scoped>
.metric-card {
  display: flex;
  min-width: 0;
  min-height: 98px;
  flex-direction: column;
  padding: 12px 16px;
  border-right: 1px solid var(--admin-border);
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  text-decoration: none;
  transition: background 160ms ease;
}

.metric-card:hover {
  background: #f8fbfa;
}

.metric-card:last-child {
  border-right: 0;
}

.metric-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--admin-muted);
  font-size: 11px;
  font-weight: 650;
}

.metric-heading svg {
  flex: 0 0 auto;
}

strong {
  display: block;
  margin: 5px 0 3px;
  color: var(--admin-ink);
  font-size: clamp(26px, 3vw, 29px);
  font-weight: 680;
  letter-spacing: -0.045em;
  font-variant-numeric: tabular-nums;
}

small {
  display: block;
  margin-top: auto;
  overflow: hidden;
  color: var(--admin-muted);
  font-size: 10px;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
