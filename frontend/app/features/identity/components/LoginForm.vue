<script setup lang="ts">
import UiButton from "~/components/ui/UiButton.vue";
import UiInput from "~/components/ui/UiInput.vue";
import type { LoginSuccess } from "../types";
import { useLoginForm } from "../composables/useLoginForm";
import PasswordField from "./PasswordField.vue";
import type { Portal } from "~/types/portal";

const props = withDefaults(
  defineProps<{
    portal?: Portal;
    initialIdentifier?: string;
    initialPassword?: string;
    submitLabel?: string;
    demoLabel?: string;
  }>(),
  {
    portal: "consumer",
    initialIdentifier: "",
    initialPassword: "",
    submitLabel: "로그인",
    demoLabel: undefined,
  },
);

const emit = defineEmits<{ success: [session: LoginSuccess] }>();
const { values, errors, isSubmitting, serverError, submit } = useLoginForm(
  props.portal,
  {
    identifier: props.initialIdentifier,
    password: props.initialPassword,
  },
);

const acceptsAlias = computed(() => props.portal !== "consumer");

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
      v-model="values.identifier"
      :type="acceptsAlias ? 'text' : 'email'"
      :label="acceptsAlias ? '이메일 또는 아이디' : '이메일'"
      autocomplete="username"
      :inputmode="acceptsAlias ? 'text' : 'email'"
      :placeholder="acceptsAlias ? 'name@example.com 또는 admin' : 'name@example.com'"
      :error="errors.identifier"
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
