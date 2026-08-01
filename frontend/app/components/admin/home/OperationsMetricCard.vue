<script setup lang="ts">
import { ArrowUpRight } from "@lucide/vue";
import type { DashboardMetric } from "~/pages/admin/dashboard/dashboard-home.types";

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
      <ArrowUpRight :size="15" aria-hidden="true" />
    </span>
    <strong>{{ valueLabel }}</strong>
    <small>{{ metric.detail }}</small>
  </NuxtLink>
</template>

<style scoped>
.metric-card {
  display: flex;
  min-width: 0;
  min-height: 134px;
  flex-direction: column;
  padding: 18px 20px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  color: var(--admin-charcoal);
  background: var(--admin-canvas);
  text-decoration: none;
  transition:
    border-color 160ms ease,
    transform 160ms ease;
}

.metric-card:hover {
  border-color: var(--admin-border-strong);
  transform: translateY(-1px);
}

.metric-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--admin-muted);
  font-size: 12px;
  font-weight: 650;
}

.metric-heading svg {
  flex: 0 0 auto;
}

strong {
  display: block;
  margin: 10px 0 6px;
  color: var(--admin-ink);
  font-size: clamp(27px, 3vw, 32px);
  font-weight: 680;
  letter-spacing: -0.045em;
  font-variant-numeric: tabular-nums;
}

small {
  display: block;
  margin-top: auto;
  overflow: hidden;
  color: var(--admin-muted);
  font-size: 11px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
