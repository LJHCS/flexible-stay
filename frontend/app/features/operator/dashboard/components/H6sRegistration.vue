<script setup lang="ts">
import type { RegistrationHandle } from "@h6s-ai/web/managed";
import type { BankAccount } from "../cash-flow";

const props = defineProps<{ slug: string; branch: string; banks: Record<string, string> }>();
const emit = defineEmits<{
  overlay: [open: boolean];
  accounts: [items: BankAccount[], ticket: string];
}>();
const { $operationsApi: api } = useNuxtApp();
const code = ref("");
const corp = ref("");
const agreed = ref(false);
const progress = ref("");
const error = ref("");
const complete = ref(false);
const digits = computed(() => corp.value.replace(/-/g, ""));
const valid = computed(() => /^[0-9]{10}$/.test(digits.value));
let handle: RegistrationHandle | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let generation = 0;

function reset() {
  generation++;
  clearTimeout(timer);
  handle?.close();
  handle = undefined;
  emit("overlay", false);
  emit("accounts", [], "");
  complete.value = false;
  agreed.value = false;
  error.value = progress.value = "";
}
watch(() => props.branch, reset);
onBeforeUnmount(() => {
  generation++;
  clearTimeout(timer);
  handle?.close();
  emit("overlay", false);
});

async function poll(id: number, ticket: string) {
  if (id !== generation || !api) return;
  try {
    const result = await api.operations<{ accounts: BankAccount[] } | { retryMs: number }>(
      props.slug, "/bank/connections/h6s/accounts", { method: "POST", body: { ticket } },
    );
    if (id !== generation) return;
    if ("retryMs" in result) {
      timer = setTimeout(() => void poll(id, ticket), result.retryMs);
      return;
    }
    progress.value = "";
    if (!result.accounts.length) {
      error.value = "이 은행에서 연결할 수 있는 원화 입출금 계좌를 찾지 못했습니다.";
      return;
    }
    complete.value = true;
    corp.value = "";
    emit("accounts", result.accounts, ticket);
  } catch {
    if (id !== generation) return;
    progress.value = "";
    error.value = "계좌를 불러오지 못했습니다. 은행 인증과 H6S 조회 한도를 확인해 주세요.";
  }
}

async function register() {
  if (!api || !props.branch || !code.value || !valid.value || !agreed.value || progress.value) return;
  const id = ++generation;
  progress.value = "인증 창을 준비하고 있습니다.";
  error.value = "";
  try {
    const { openRegistration } = await import("@h6s-ai/web/managed");
    if (id !== generation) return;
    const { ticket, sessionToken } = await api.operations<{ ticket: string; sessionToken: string }>(
      props.slug, "/bank/connections/h6s/register",
      { method: "POST", body: { buildingId: props.branch, code: code.value, corpNum: digits.value, confirm: true } },
    );
    if (id !== generation) return;
    // A modal <dialog> makes an iframe appended to document.body inert.
    emit("overlay", true);
    await nextTick();
    await nextTick();
    if (id !== generation) return;
    handle = openRegistration({
      sessionToken,
      onSuccess() {
        if (id !== generation) return;
        emit("overlay", false);
        progress.value = "인증한 은행의 계좌 목록을 가져오고 있습니다.";
        void poll(id, ticket);
      },
      onExit(event) {
        if (id !== generation) return;
        emit("overlay", false);
        progress.value = "";
        error.value = event.reason === "expired" ? "인증 시간이 지났습니다. 다시 인증해 주세요."
          : "인증을 완료하지 못했습니다. 다시 시도해 주세요.";
      },
    });
  } catch {
    if (id !== generation) return;
    emit("overlay", false);
    progress.value = "";
    error.value = "H6S 인증 창을 열지 못했습니다. 사업자등록번호와 서비스 설정을 확인해 주세요.";
  }
}
</script>

<template>
  <div class="bank-guide">
    <b>H6S 기업뱅킹 인증</b>
    <template v-if="!complete">
      <p>사업자 명의의 원화 입출금 계좌를 연결합니다. 공동인증서나 은행 로그인 정보는 H6S 인증 창에서만 입력하세요.</p>
      <label>은행
        <select v-model="code" :disabled="!!progress" @change="agreed = false">
          <option value="" disabled>은행 선택</option>
          <option v-for="(name, key) in banks" :key="key" :value="key">{{ name }}</option>
        </select>
      </label>
      <label>사업자등록번호
        <input v-model.trim="corp" inputmode="numeric" autocomplete="off" maxlength="12"
          :disabled="!!progress" placeholder="숫자 10자리" @input="agreed = false" />
      </label>
      <label class="share-consent">
        <input v-model="agreed" type="checkbox" :disabled="!!progress" />
        H6S에 사업자등록번호를 전달하고 인증한 은행의 계좌 목록과 잔액을 조회하는 데 동의합니다.
      </label>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="progress" role="status">{{ progress }}</p>
      <button type="button" v-if="progress" @click="reset">조회 중단</button>
      <button type="button" v-else :disabled="!branch || !code || !valid || !agreed" @click="register">
        {{ branch ? "H6S에서 은행 인증하기" : "먼저 지점을 선택하세요" }}
      </button>
    </template>
    <template v-else>
      <p>{{ banks[code] }} 인증 완료 · 아래에서 연결할 계좌를 선택하세요.</p>
      <button type="button" @click="reset">다른 계좌 인증하기</button>
    </template>
  </div>
</template>

<style scoped>
.bank-guide, label { display: grid; gap: 8px; }
.bank-guide { gap: 14px; }
.share-consent { grid-template-columns: 20px 1fr; align-items: start; }
.share-consent input { width: 18px; height: 18px; margin: 2px 0; }
input, select { min-width: 0; padding: 10px; border: 1px solid var(--op-line, #ccd6d2); border-radius: 8px; }
[role="alert"] { color: #a12626; }
</style>
