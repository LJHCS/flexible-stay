<script setup lang="ts">
const model = defineModel<string>({ required: true });
const props = withDefaults(
  defineProps<{
    id?: string;
    label?: string;
    autocomplete?: string;
    error?: string;
    required?: boolean;
  }>(),
  {
    id: undefined,
    label: "비밀번호",
    autocomplete: "current-password",
    error: undefined,
    required: true,
  },
);
const generatedId = useId();
const inputId = computed(() => props.id ?? generatedId);
const visible = ref(false);
</script>

<template>
  <label class="password-field" :for="inputId">
    <span>{{ label }}<b v-if="required" aria-hidden="true">*</b></span>
    <div>
      <input
        :id="inputId"
        v-model="model"
        :type="visible ? 'text' : 'password'"
        :autocomplete="autocomplete"
        :required="required"
        :aria-invalid="Boolean(error)"
        :aria-describedby="error ? `${inputId}-error` : undefined"
      />
      <button
        type="button"
        :aria-label="visible ? '비밀번호 숨기기' : '비밀번호 보기'"
        @click="visible = !visible"
      >{{ visible ? "숨김" : "보기" }}</button>
    </div>
    <small v-if="error" :id="`${inputId}-error`" role="alert">{{ error }}</small>
  </label>
</template>

<style scoped>
.password-field { display: grid; gap: 7px; }
.password-field > span { color: var(--body); font-size: 13px; font-weight: 720; }
.password-field b { margin-left: 3px; color: var(--danger); }
.password-field > div { position: relative; }
input { width: 100%; min-height: 46px; box-sizing: border-box; padding: 10px 62px 10px 12px; border: 1px solid var(--border); border-radius: var(--radius-sm); color: var(--ink); background: var(--canvas); font: inherit; }
input:focus { border-color: var(--brand); outline: 3px solid rgb(23 107 91 / 12%); }
input[aria-invalid="true"] { border-color: var(--danger); }
button { position: absolute; top: 50%; right: 7px; padding: 7px 8px; border: 0; border-radius: 7px; color: var(--brand-active); background: var(--brand-pale); cursor: pointer; transform: translateY(-50%); font: inherit; font-size: 11px; font-weight: 750; }
small { color: var(--danger); font-size: 12px; }
</style>
