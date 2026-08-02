<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string;
    description?: string;
    retryLabel?: string;
    retryable?: boolean;
  }>(),
  {
    title: "문제가 발생했습니다.",
    description: "잠시 후 다시 시도해 주세요.",
    retryLabel: "다시 시도",
    retryable: false,
  },
);
const emit = defineEmits<{ retry: [] }>();
</script>

<template>
  <section class="ui-error" role="alert">
    <strong aria-hidden="true">!</strong>
    <h2>{{ title }}</h2>
    <p>{{ description }}</p>
    <button v-if="retryable" type="button" @click="emit('retry')">{{ retryLabel }}</button>
    <slot name="action" />
  </section>
</template>

<style scoped>
.ui-error { display: grid; min-height: 220px; place-items: center; align-content: center; gap: 9px; padding: 32px; border: 1px solid #f0d7d2; border-radius: var(--radius-md); background: #fffafa; text-align: center; }
.ui-error > strong { display: grid; width: 42px; height: 42px; place-items: center; border-radius: 50%; color: var(--danger); background: var(--danger-soft); }
.ui-error h2 { margin: 4px 0 0; color: var(--ink); font-size: 17px; }
.ui-error p { margin: 0; color: var(--muted); font-size: 13px; }
.ui-error button { margin-top: 7px; padding: 9px 14px; border: 0; border-radius: var(--radius-sm); color: #fff; background: var(--brand); cursor: pointer; font: inherit; font-weight: 700; }
</style>
