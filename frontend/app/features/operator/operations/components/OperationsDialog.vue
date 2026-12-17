<script setup lang="ts">
import { X } from "@lucide/vue";

const props = defineProps<{
  open: boolean;
  title: string;
  busy?: boolean;
  error?: string;
}>();
const emit = defineEmits<{ close: [] }>();
const dialog = ref<HTMLDialogElement | null>(null);
const titleId = useId();
const alert = ref<HTMLElement | null>(null);
watch(
  () => props.error,
  () => {
    if (props.open && props.error) alert.value?.focus();
  },
  { flush: "post" },
);

watch(
  () => props.open,
  async (open) => {
    await nextTick();
    if (open && !dialog.value?.open) dialog.value?.showModal();
    else if (!open && dialog.value?.open) dialog.value.close();
  },
  { immediate: true },
);

function close() {
  if (!props.busy) emit("close");
}
onBeforeUnmount(() => dialog.value?.close());
</script>

<template>
  <dialog
    ref="dialog"
    class="ops-dialog"
    :aria-labelledby="titleId"
    @cancel.prevent="close"
    @click="$event.target === dialog && close()"
  >
    <header>
      <h2 :id="titleId">{{ title }}</h2>
      <button type="button" aria-label="닫기" :disabled="busy" @click="close">
        <X :size="20" />
      </button>
    </header>
    <div class="ops-dialog-body">
      <fieldset :disabled="busy" :aria-busy="busy"><slot /></fieldset>
      <p v-if="busy" role="status">저장 중…</p>
      <p
        v-else-if="error"
        ref="alert"
        class="ops-notice error"
        role="alert"
        tabindex="-1"
      >
        {{ error }}
      </p>
    </div>
  </dialog>
</template>

<style scoped>
fieldset {
  padding: 0;
  border: 0;
  margin: 0;
  min-width: 0;
}
.ops-dialog {
  width: min(620px, calc(100vw - 32px));
  max-height: calc(100dvh - 48px);
  padding: 0;
  border: 1px solid var(--op-rule);
  border-radius: var(--op-radius);
  background: var(--op-surface);
  color: var(--op-ink);
  font-family: var(--op-font);
}
.ops-dialog::backdrop {
  background: rgb(20 44 41 / 38%);
}
.ops-dialog > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 24px;
  border-bottom: 1px solid var(--op-rule);
}
.ops-dialog h2 {
  margin: 0;
  font-size: 20px;
}
.ops-dialog > header button {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  background: transparent;
  color: var(--op-muted);
  cursor: pointer;
}
.ops-dialog-body {
  padding: 24px;
}
</style>
