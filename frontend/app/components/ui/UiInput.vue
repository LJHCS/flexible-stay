<script setup lang="ts">
const model = defineModel<string | number>({ required: true });
const generatedId = useId();

const props = withDefaults(
  defineProps<{
    id?: string;
    label?: string;
    type?: string;
    name?: string;
    placeholder?: string;
    autocomplete?: string;
    inputmode?: "none" | "text" | "decimal" | "numeric" | "tel" | "search" | "email" | "url";
    hint?: string;
    error?: string;
    required?: boolean;
    disabled?: boolean;
  }>(),
  {
    id: undefined,
    label: undefined,
    type: "text",
    name: undefined,
    placeholder: undefined,
    autocomplete: undefined,
    inputmode: undefined,
    hint: undefined,
    error: undefined,
    required: false,
    disabled: false,
  },
);

const inputId = computed(() => props.id ?? generatedId);
const descriptionId = computed(() =>
  props.error || props.hint ? `${inputId.value}-description` : undefined,
);
</script>

<template>
  <label class="ui-input" :for="inputId">
    <span v-if="label" class="ui-input__label">
      {{ label }}<b v-if="required" aria-hidden="true">*</b>
    </span>
    <input
      :id="inputId"
      v-model="model"
      :type="type"
      :name="name"
      :placeholder="placeholder"
      :autocomplete="autocomplete"
      :inputmode="inputmode"
      :required="required"
      :disabled="disabled"
      :aria-invalid="Boolean(error)"
      :aria-describedby="descriptionId"
    />
    <span
      v-if="error || hint"
      :id="descriptionId"
      class="ui-input__description"
      :class="{ 'ui-input__description--error': error }"
    >{{ error || hint }}</span>
  </label>
</template>

<style scoped>
.ui-input { display: grid; gap: 7px; }
.ui-input__label { color: var(--body); font-size: 13px; font-weight: 720; }
.ui-input__label b { margin-left: 3px; color: var(--danger); }
input { width: 100%; min-height: 46px; box-sizing: border-box; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--ink); background: var(--canvas); font: inherit; }
input:focus { border-color: var(--brand); outline: 3px solid rgb(23 107 91 / 12%); }
input[aria-invalid="true"] { border-color: var(--danger); }
input:disabled { cursor: not-allowed; background: var(--surface); opacity: .7; }
.ui-input__description { color: var(--muted); font-size: 12px; }
.ui-input__description--error { color: var(--danger); }
</style>
