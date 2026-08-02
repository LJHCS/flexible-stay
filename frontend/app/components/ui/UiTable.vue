<script setup lang="ts">
withDefaults(
  defineProps<{
    caption?: string;
    minWidth?: string;
  }>(),
  {
    caption: undefined,
    minWidth: "640px",
  },
);
</script>

<template>
  <div class="ui-table" tabindex="0" role="region" :aria-label="caption">
    <table :style="{ minWidth }">
      <caption v-if="caption" class="sr-only">{{ caption }}</caption>
      <slot />
    </table>
  </div>
</template>

<style scoped>
.ui-table { width: 100%; overflow-x: auto; border: 1px solid var(--border-soft); border-radius: var(--radius-md); background: var(--canvas); }
table { width: 100%; border-collapse: collapse; }
:deep(th), :deep(td) { padding: 14px 16px; border-bottom: 1px solid var(--border-soft); text-align: left; }
:deep(th) { color: var(--muted); background: var(--surface); font-size: 12px; font-weight: 780; }
:deep(td) { color: var(--body); font-size: 14px; }
:deep(tbody tr:last-child td) { border-bottom: 0; }
</style>
