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
  padding: 22px;
  border: 1px solid #dde3e0;
  border-radius: 18px;
  background: #fff;
  box-shadow: 0 1px 0 rgb(26 53 45 / 3%);
}

.metric-label,
.metric-detail {
  display: block;
}

.metric-label {
  color: #68736f;
  font-size: 13px;
  font-weight: 700;
}

.metric-value {
  display: block;
  margin: 12px 0 8px;
  color: #1d2925;
  font-size: clamp(24px, 3vw, 32px);
  font-weight: 850;
  letter-spacing: -0.04em;
}

.metric-detail {
  color: #78827f;
  font-size: 12px;
}

.metric-detail.up {
  color: #176b5b;
}

.metric-detail.down {
  color: #c3584a;
}
</style>
