<script setup lang="ts">
import UiButton from "~/components/ui/UiButton.vue";
import UiInput from "~/components/ui/UiInput.vue";
import type { LoginSuccess } from "../types";
import { useLoginForm } from "../composables/useLoginForm";
import PasswordField from "./PasswordField.vue";

const props = withDefaults(
  defineProps<{
    initialEmail?: string;
    initialPassword?: string;
    submitLabel?: string;
    demoLabel?: string;
  }>(),
  {
    initialEmail: "",
    initialPassword: "",
    submitLabel: "로그인",
    demoLabel: undefined,
  },
);

const emit = defineEmits<{ success: [session: LoginSuccess] }>();
const { values, errors, isSubmitting, serverError, submit } = useLoginForm({
  email: props.initialEmail,
  password: props.initialPassword,
});

async function handleSubmit() {
  try {
    const session = await submit();
    if (session) emit("success", session);
  } catch {
    // 사용자용 메시지는 useIdentity의 error 상태에서 제공합니다.
  }
}
</script>

<template>
  <form class="login-form" novalidate @submit.prevent="handleSubmit">
    <UiInput
      v-model="values.email"
      type="email"
      label="이메일"
      autocomplete="username"
      inputmode="email"
      placeholder="name@example.com"
      :error="errors.email"
      required
    />
    <PasswordField
      v-model="values.password"
      autocomplete="current-password"
      :error="errors.password"
    />
    <p v-if="serverError" class="login-form__error" role="alert">{{ serverError }}</p>
    <UiButton type="submit" block :loading="isSubmitting">{{ submitLabel }}</UiButton>
    <p v-if="demoLabel" class="login-form__demo">{{ demoLabel }}</p>
  </form>
</template>

<style scoped>
.login-form { display: grid; gap: 16px; }
.login-form__error { margin: -3px 0 0; padding: 10px 12px; border-radius: var(--radius-sm); color: var(--danger); background: var(--danger-soft); font-size: 12px; line-height: 1.5; }
.login-form__demo { margin: -3px 0 0; color: var(--muted); font-size: 11px; line-height: 1.6; text-align: center; }
</style>
