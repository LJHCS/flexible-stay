<script setup lang="ts">
withDefaults(
  defineProps<{
    tone?: "neutral" | "success" | "warning" | "danger" | "info";
    size?: "small" | "medium";
  }>(),
  {
    tone: "neutral",
    size: "medium",
  },
);
</script>

<template>
  <span class="ui-badge" :class="[`ui-badge--${tone}`, `ui-badge--${size}`]">
    <slot />
  </span>
</template>

<style scoped>
.ui-badge { display: inline-flex; align-items: center; width: fit-content; border-radius: var(--radius-full); font-weight: 750; line-height: 1; white-space: nowrap; }
.ui-badge--small { padding: 5px 8px; font-size: 10px; }
.ui-badge--medium { padding: 7px 10px; font-size: 12px; }
.ui-badge--neutral { color: var(--body); background: var(--surface); }
.ui-badge--success { color: var(--success); background: var(--brand-soft); }
.ui-badge--warning { color: var(--warning); background: var(--warning-soft); }
.ui-badge--danger { color: var(--danger); background: var(--danger-soft); }
.ui-badge--info { color: #255a91; background: #edf5ff; }
</style>
