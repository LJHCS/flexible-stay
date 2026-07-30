<script setup lang="ts">
type Props = {
  label: string;
  value: string;
  detail: string;
  trend?: "up" | "down" | "neutral";
};

withDefaults(defineProps<Props>(), {
  trend: "neutral",
});
</script>

<template>
  <article class="metric-card">
    <span class="metric-label">{{ label }}</span>
    <strong class="metric-value">{{ value }}</strong>
    <span class="metric-detail" :class="trend">{{ detail }}</span>
  </article>
</template>

<style scoped>
.metric-card {
  min-width: 0;
  padding: 20px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-card);
  background: var(--admin-canvas);
}

.metric-label,
.metric-detail {
  display: block;
}

.metric-label {
  color: var(--admin-muted);
  font-size: 13px;
  font-weight: 600;
}

.metric-value {
  display: block;
  margin: 12px 0 8px;
  color: var(--admin-ink);
  font-size: clamp(26px, 3vw, 31px);
  font-weight: 650;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
}

.metric-detail {
  color: var(--admin-muted);
  font-size: 12px;
}

.metric-detail.up {
  color: var(--admin-primary);
}

.metric-detail.down {
  color: #c3584a;
}
</style>
