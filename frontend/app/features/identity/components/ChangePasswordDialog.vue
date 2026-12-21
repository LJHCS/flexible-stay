<script setup lang="ts">
import { Check, KeyRound, X } from "@lucide/vue";
import PasswordField from "./PasswordField.vue";

const emit = defineEmits<{ close: [] }>();
const identity = useIdentity();
const dialog = ref<HTMLDialogElement>();
const doneButton = ref<HTMLButtonElement>();
const current = ref("");
const next = ref("");
const confirmation = ref("");
const pending = ref(false);
const saved = ref(false);
const submitted = ref(false);
const error = ref("");
const nextError = computed(() => {
  if (!submitted.value) return "";
  const length = Array.from(next.value).length;
  if (!next.value.trim() || length < 8 || length > 1024)
    return "새 비밀번호는 8자 이상 1024자 이하로 입력해 주세요.";
  if (next.value === current.value)
    return "현재 비밀번호와 다르게 입력해 주세요.";
  return "";
});
const mismatch = computed(() =>
  submitted.value && next.value !== confirmation.value
    ? "새 비밀번호가 일치하지 않습니다."
    : "",
);

onMounted(() => dialog.value?.showModal());
onBeforeUnmount(() => dialog.value?.close());

async function submit() {
  if (pending.value || saved.value) return;
  submitted.value = true;
  error.value = "";
  if (!current.value || nextError.value || mismatch.value) {
    await nextTick();
    dialog.value
      ?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')
      ?.focus();
    return;
  }
  pending.value = true;
  try {
    await identity.changePassword({
      currentPassword: current.value,
      newPassword: next.value,
    });
    current.value = next.value = confirmation.value = "";
    saved.value = true;
    await nextTick();
    doneButton.value?.focus();
  } catch (reason) {
    error.value =
      reason instanceof Error
        ? reason.message
        : "비밀번호를 변경하지 못했습니다.";
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="password-dialog"
      aria-labelledby="change-password-title"
      @cancel="pending && $event.preventDefault()"
      @close="emit('close')"
    >
      <header>
        <span class="symbol"
          ><component
            :is="saved ? Check : KeyRound"
            :size="20"
            aria-hidden="true"
        /></span>
        <h2 id="change-password-title">
          {{ saved ? "비밀번호를 변경했습니다" : "비밀번호 변경" }}
        </h2>
        <button
          type="button"
          class="close"
          aria-label="닫기"
          :disabled="pending"
          @click="dialog?.close()"
        >
          <X :size="19" aria-hidden="true" />
        </button>
      </header>
      <template v-if="saved">
        <p role="status">
          이 기기에서는 계속 사용할 수 있습니다. 다른 기기에서는 새 비밀번호로
          로그인해 주세요.
        </p>
        <footer>
          <button
            ref="doneButton"
            type="button"
            class="primary"
            @click="dialog?.close()"
          >
            확인
          </button>
        </footer>
      </template>
      <form v-else novalidate @submit.prevent="submit" @input="error = ''">
        <p class="email">{{ identity.user.value?.email }}</p>
        <input
          type="hidden"
          autocomplete="username"
          :value="identity.user.value?.email"
        />
        <fieldset :disabled="pending">
          <PasswordField
            v-model="current"
            label="현재 비밀번호"
            :error="
              submitted && !current ? '현재 비밀번호를 입력해 주세요.' : ''
            "
          />
          <PasswordField
            v-model="next"
            label="새 비밀번호 (8자 이상)"
            autocomplete="new-password"
            :error="nextError"
          />
          <PasswordField
            v-model="confirmation"
            label="새 비밀번호 확인"
            autocomplete="new-password"
            :error="mismatch"
          />
        </fieldset>
        <p v-if="error" role="alert">{{ error }}</p>
        <p>변경하면 다른 기기에서는 로그아웃됩니다.</p>
        <footer>
          <button type="button" :disabled="pending" @click="dialog?.close()">
            취소
          </button>
          <button type="submit" class="primary" :disabled="pending">
            {{ pending ? "변경 중…" : "비밀번호 변경" }}
          </button>
        </footer>
      </form>
    </dialog>
  </Teleport>
</template>

<style scoped>
.password-dialog {
  width: min(428px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px);
  box-sizing: border-box;
  margin: auto;
  padding: clamp(18px, 5vw, 28px);
  border: 0;
  border-radius: 20px;
  color: var(--ink);
  background: var(--canvas);
  box-shadow: 0 22px 70px #0e302537;
  overscroll-behavior: contain;
}
.password-dialog::backdrop {
  background: rgb(10 27 23 / 48%);
}
header,
footer,
.symbol,
button {
  display: flex;
  align-items: center;
  gap: 10px;
}
h2 {
  margin: 0;
  font-size: 19px;
  letter-spacing: -0.04em;
}
.symbol {
  padding: 9px;
  border-radius: 12px;
  color: var(--brand);
  background: var(--brand-pale);
}
button {
  justify-content: center;
  padding: 11px 16px;
  border: 1px solid var(--border);
  border-radius: 10px;
  color: var(--body);
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 14px;
  font-weight: 700;
}
.close {
  margin-left: auto;
  padding: 8px;
  border: 0;
}
button:hover {
  background: var(--brand-pale);
}
button.primary {
  background: var(--brand);
  color: white;
  border-color: transparent;
}
button.primary:hover {
  background: var(--brand-active);
}
button:disabled {
  opacity: 0.6;
  cursor: wait;
}
fieldset {
  display: grid;
  gap: 16px;
  margin: 22px 0 0;
  padding: 0;
  border: 0;
  min-width: 0;
}
p {
  margin: 16px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--muted);
  word-break: keep-all;
}
.email {
  margin-top: 9px;
  overflow-wrap: anywhere;
}
[role="alert"] {
  color: var(--danger);
}
footer {
  justify-content: flex-end;
  margin-top: 22px;
}
</style>
