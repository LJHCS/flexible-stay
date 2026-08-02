<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    description?: string;
    closeLabel?: string;
    persistent?: boolean;
  }>(),
  {
    description: undefined,
    closeLabel: "닫기",
    persistent: false,
  },
);

const emit = defineEmits<{ close: [] }>();
const titleId = useId();
const descriptionId = `${titleId}-description`;

function requestClose() {
  if (!props.persistent) emit("close");
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && props.open) requestClose();
}

watch(
  () => props.open,
  (open) => {
    if (!import.meta.client) return;
    document.body.style.overflow = open ? "hidden" : "";
  },
  { immediate: true },
);

onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  document.body.style.overflow = "";
});
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="open" class="ui-modal" @mousedown.self="requestClose">
        <section
          class="ui-modal__panel"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          :aria-describedby="description ? descriptionId : undefined"
        >
          <header>
            <div>
              <h2 :id="titleId">{{ title }}</h2>
              <p v-if="description" :id="descriptionId">{{ description }}</p>
            </div>
            <button type="button" :aria-label="closeLabel" @click="emit('close')">×</button>
          </header>
          <div class="ui-modal__body"><slot /></div>
          <footer v-if="$slots.footer"><slot name="footer" /></footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.ui-modal { position: fixed; z-index: 1000; inset: 0; display: grid; place-items: center; padding: 20px; background: rgb(16 28 23 / 52%); }
.ui-modal__panel { width: min(100%, 560px); max-height: min(760px, calc(100vh - 40px)); overflow: auto; border-radius: var(--radius-lg); background: var(--canvas); box-shadow: var(--shadow-md); }
header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; padding: 24px 24px 18px; border-bottom: 1px solid var(--border-soft); }
h2, p { margin: 0; }
h2 { color: var(--ink); font-size: 21px; }
p { margin-top: 7px; color: var(--muted); font-size: 13px; }
header button { width: 36px; height: 36px; border: 0; border-radius: 50%; color: var(--body); background: var(--surface); cursor: pointer; font-size: 23px; }
.ui-modal__body { padding: 24px; }
footer { display: flex; justify-content: flex-end; gap: 10px; padding: 18px 24px 24px; }
.modal-enter-active, .modal-leave-active { transition: opacity .16s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
</style>
