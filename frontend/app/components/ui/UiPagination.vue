<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    page: number;
    totalPages: number;
    siblingCount?: number;
  }>(),
  { siblingCount: 1 },
);

const emit = defineEmits<{ "update:page": [page: number] }>();

const pages = computed(() => {
  const total = Math.max(1, props.totalPages);
  const start = Math.max(1, props.page - props.siblingCount);
  const end = Math.min(total, props.page + props.siblingCount);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
});
const lastVisiblePage = computed(() => pages.value[pages.value.length - 1] ?? 1);

function moveTo(page: number) {
  emit("update:page", Math.min(Math.max(1, page), Math.max(1, props.totalPages)));
}
</script>

<template>
  <nav class="ui-pagination" aria-label="페이지 이동">
    <button type="button" :disabled="page <= 1" @click="moveTo(page - 1)">이전</button>
    <span v-if="pages[0] && pages[0] > 1" aria-hidden="true">…</span>
    <button
      v-for="item in pages"
      :key="item"
      type="button"
      :class="{ active: item === page }"
      :aria-current="item === page ? 'page' : undefined"
      @click="moveTo(item)"
    >{{ item }}</button>
    <span v-if="lastVisiblePage < totalPages" aria-hidden="true">…</span>
    <button type="button" :disabled="page >= totalPages" @click="moveTo(page + 1)">다음</button>
  </nav>
</template>

<style scoped>
.ui-pagination { display: flex; align-items: center; justify-content: center; gap: 6px; }
button { min-width: 38px; min-height: 38px; padding: 8px 11px; border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--body); background: var(--canvas); cursor: pointer; font: inherit; font-size: 13px; }
button:hover:not(:disabled), button.active { border-color: var(--brand); color: var(--brand-active); background: var(--brand-pale); }
button:disabled { cursor: not-allowed; opacity: .45; }
</style>
