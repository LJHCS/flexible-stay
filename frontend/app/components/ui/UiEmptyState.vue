<script setup lang="ts">
withDefaults(
  defineProps<{ title?: string; description?: string }>(),
  {
    title: "표시할 내용이 없습니다.",
    description: "조건을 바꾸거나 새 항목을 추가해 보세요.",
  },
);
</script>

<template>
  <section class="ui-empty" aria-live="polite">
    <div aria-hidden="true">○</div>
    <h2>{{ title }}</h2>
    <p>{{ description }}</p>
    <slot name="action" />
  </section>
</template>

<style scoped>
.ui-empty { display: grid; min-height: 220px; place-items: center; align-content: center; gap: 9px; padding: 32px; border: 1px dashed var(--border); border-radius: var(--radius-md); color: var(--muted); text-align: center; }
.ui-empty div { display: grid; width: 42px; height: 42px; place-items: center; border-radius: 50%; color: var(--brand); background: var(--brand-pale); font-size: 22px; }
.ui-empty h2 { margin: 4px 0 0; color: var(--ink); font-size: 17px; }
.ui-empty p { max-width: 420px; margin: 0; font-size: 13px; line-height: 1.65; }
</style>
