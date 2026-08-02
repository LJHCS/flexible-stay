<script setup lang="ts">
withDefaults(
  defineProps<{
    type?: "button" | "submit" | "reset";
    variant?: "primary" | "secondary" | "ghost" | "danger";
    size?: "small" | "medium" | "large";
    block?: boolean;
    loading?: boolean;
    disabled?: boolean;
  }>(),
  {
    type: "button",
    variant: "primary",
    size: "medium",
    block: false,
    loading: false,
    disabled: false,
  },
);
</script>

<template>
  <button
    :type="type"
    class="ui-button"
    :class="[
      `ui-button--${variant}`,
      `ui-button--${size}`,
      { 'ui-button--block': block },
    ]"
    :disabled="disabled || loading"
    :aria-busy="loading"
  >
    <span v-if="loading" class="ui-button__spinner" aria-hidden="true" />
    <slot name="leading" />
    <span><slot>{{ loading ? "처리 중" : "확인" }}</slot></span>
    <slot name="trailing" />
  </button>
</template>

<style scoped>
.ui-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font: inherit;
  font-weight: 750;
  transition: 160ms ease;
}

.ui-button:hover:not(:disabled) { transform: translateY(-1px); }
.ui-button:focus-visible { outline: 3px solid rgb(23 107 91 / 24%); outline-offset: 2px; }
.ui-button:disabled { cursor: not-allowed; opacity: 0.56; }
.ui-button--small { min-height: 38px; padding: 8px 14px; font-size: 13px; }
.ui-button--medium { min-height: 46px; padding: 11px 18px; font-size: 14px; }
.ui-button--large { min-height: 52px; padding: 13px 22px; font-size: 15px; }
.ui-button--block { width: 100%; }
.ui-button--primary { color: #fff; background: var(--brand); }
.ui-button--primary:hover:not(:disabled) { background: var(--brand-active); }
.ui-button--secondary { border-color: var(--border); color: var(--ink); background: var(--canvas); }
.ui-button--ghost { color: var(--brand-active); background: transparent; }
.ui-button--danger { color: var(--danger); background: var(--danger-soft); }
.ui-button__spinner { width: 14px; height: 14px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin .7s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
