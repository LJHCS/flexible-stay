<script setup lang="ts">
import UiButton from "~/components/ui/UiButton.vue";
import UiInput from "~/components/ui/UiInput.vue";
import type { SignupSuccess } from "../types";
import { useSignupForm } from "../composables/useSignupForm";
import PasswordField from "./PasswordField.vue";

const emit = defineEmits<{ success: [input: SignupSuccess] }>();
const config = useRuntimeConfig();
const isMockAuth = computed(
  () => String(config.public.authMode).toLowerCase() !== "api",
);
const { values, errors, isSubmitting, serverError, submit } = useSignupForm();

async function handleSubmit() {
  try {
    const session = await submit();
    if (session) emit("success", session);
  } catch {
    // useIdentity가 중복 이메일 등 사용자용 오류를 제공합니다.
  }
}
</script>

<template>
  <form class="signup-form" novalidate @submit.prevent="handleSubmit">
    <UiInput
      v-model="values.name"
      label="이름"
      autocomplete="name"
      placeholder="홍길동"
      :error="errors.name"
      required
    />
    <UiInput
      v-model="values.email"
      type="email"
      label="이메일"
      autocomplete="email"
      inputmode="email"
      placeholder="name@example.com"
      :error="errors.email"
      required
    />
    <PasswordField
      v-model="values.password"
      label="비밀번호"
      autocomplete="new-password"
      :error="errors.password"
    />
    <PasswordField
      v-model="values.confirmPassword"
      label="비밀번호 확인"
      autocomplete="new-password"
      :error="errors.confirmPassword"
    />
    <label class="signup-form__agreement">
      <input v-model="values.termsAccepted" type="checkbox" />
      <span>
        <NuxtLink to="/terms" target="_blank">이용약관</NuxtLink>과
        <NuxtLink to="/privacy" target="_blank">개인정보 처리방침</NuxtLink>에 동의합니다.
      </span>
    </label>
    <p v-if="errors.termsAccepted" class="signup-form__error" role="alert">{{ errors.termsAccepted }}</p>
    <p v-if="serverError" class="signup-form__server-error" role="alert">{{ serverError }}</p>
    <UiButton type="submit" block :loading="isSubmitting">가입하고 시작하기</UiButton>
    <p v-if="isMockAuth" class="signup-form__notice">
      현재는 프론트엔드 시연 단계로 이 브라우저에만 계정이 저장됩니다.
    </p>
  </form>
</template>

<style scoped>
.signup-form { display: grid; gap: 15px; }
.signup-form__agreement { display: flex; align-items: flex-start; gap: 9px; color: var(--body); font-size: 12px; line-height: 1.6; }
.signup-form__agreement input { margin-top: 3px; accent-color: var(--brand); }
.signup-form__agreement a { color: var(--brand-active); font-weight: 700; }
.signup-form__error { margin: -8px 0 0 25px; color: var(--danger); font-size: 12px; }
.signup-form__server-error { margin: -4px 0 0; padding: 10px 12px; border-radius: var(--radius-sm); color: var(--danger); background: var(--danger-soft); font-size: 12px; }
.signup-form__notice { margin: -2px 0 0; color: var(--muted); font-size: 11px; line-height: 1.6; text-align: center; }
</style>
