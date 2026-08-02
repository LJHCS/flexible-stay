<script setup lang="ts">
withDefaults(defineProps<{ label?: string }>(), { label: "불러오는 중입니다." });
</script>

<template>
  <div class="ui-loading" role="status" aria-live="polite">
    <span aria-hidden="true" />
    <p>{{ label }}</p>
  </div>
</template>

<style scoped>
.ui-loading { display: grid; min-height: 180px; place-items: center; align-content: center; gap: 12px; padding: 28px; color: var(--muted); text-align: center; }
.ui-loading span { width: 28px; height: 28px; border: 3px solid var(--brand-soft); border-top-color: var(--brand); border-radius: 50%; animation: spin .7s linear infinite; }
.ui-loading p { margin: 0; font-size: 13px; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
