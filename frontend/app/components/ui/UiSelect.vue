<script setup lang="ts">
export type UiSelectOption = {
  label: string;
  value: string | number;
  disabled?: boolean;
};

const model = defineModel<string | number>({ required: true });
const generatedId = useId();
const props = withDefaults(
  defineProps<{
    id?: string;
    label?: string;
    options: UiSelectOption[];
    placeholder?: string;
    error?: string;
    required?: boolean;
    disabled?: boolean;
  }>(),
  {
    id: undefined,
    label: undefined,
    placeholder: "선택해 주세요",
    error: undefined,
    required: false,
    disabled: false,
  },
);
const selectId = computed(() => props.id ?? generatedId);
</script>

<template>
  <label class="ui-select" :for="selectId">
    <span v-if="label" class="ui-select__label">{{ label }}</span>
    <select
      :id="selectId"
      v-model="model"
      :required="required"
      :disabled="disabled"
      :aria-invalid="Boolean(error)"
    >
      <option value="" disabled>{{ placeholder }}</option>
      <option
        v-for="option in options"
        :key="option.value"
        :value="option.value"
        :disabled="option.disabled"
      >{{ option.label }}</option>
    </select>
    <span v-if="error" class="ui-select__error">{{ error }}</span>
  </label>
</template>

<style scoped>
.ui-select { display: grid; gap: 7px; }
.ui-select__label { color: var(--body); font-size: 13px; font-weight: 720; }
select { width: 100%; min-height: 46px; padding: 10px 38px 10px 12px; border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--ink); background: var(--canvas); font: inherit; }
select:focus { border-color: var(--brand); outline: 3px solid rgb(23 107 91 / 12%); }
.ui-select__error { color: var(--danger); font-size: 12px; }
</style>
