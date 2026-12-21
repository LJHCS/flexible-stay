<script setup lang="ts">
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({ layout: false });
useHead({ title: "조회 계좌 선택 | Flexible Stay", meta: [{ name: "referrer", content: "no-referrer" }] });

const { $operationsApi: api } = useNuxtApp();
const identity = useIdentity();
const details = ref<{ choices: { id: string; label: string }[]; alias: string; days: number }>();
const selected = ref("");
const busy = ref(true);
const error = ref("");
const home = ref<string>(operatorRoutes.base);
let state = "";
let slug = "";

onMounted(async () => {
  const params = new URLSearchParams(location.search);
  history.replaceState(history.state, "", location.pathname);
  try {
    const context = JSON.parse(sessionStorage.getItem("bank-approval") || "null");
    sessionStorage.removeItem("bank-approval");
    if (!context || params.get("state") !== context.state || !context.slug) throw new Error();
    slug = context.slug;
    state = context.state;
    home.value = operatorRoutes.dashboard(slug);
    const code = params.get("code");
    if (!code || !api || !identity.signedInFor("operator")) throw new Error();
    details.value = await api.operations(slug, "/bank/connections/exchange", {
      method: "POST", body: { state, code },
    });
  } catch {
    error.value = "인증이 취소되었거나 유효하지 않습니다. 운영 홈에서 다시 연결하세요.";
  } finally {
    busy.value = false;
  }
});

async function finish(cancel: boolean) {
  if (!api || busy.value || (!cancel && !selected.value)) return;
  busy.value = true;
  error.value = "";
  let activated = false;
  try {
    if (cancel) {
      await api.operations(slug, "/bank/connections/cancel", { method: "POST", body: { state } });
    } else {
      const result = await api.operations<{ id: string }>(slug, "/bank/connections/activate", {
        method: "POST", body: { state, choice: selected.value },
      });
      activated = true;
      await api.operations(slug, "/bank/connections/" + result.id + "/sync", { method: "POST", body: {} });
    }
    await navigateTo(home.value, { replace: true });
  } catch (e) {
    const message = (e as { data?: { detail?: unknown } }).data?.detail;
    if (activated || cancel) details.value = undefined;
    error.value = activated ? "계좌 연결을 마쳤습니다. 운영 홈에서 첫 조회 상태를 확인하세요."
      : typeof message === "string" && /[가-힣]/.test(message)
        ? message : "요청을 완료할 수 없습니다. 운영 홈에서 다시 시도하세요.";
    busy.value = false;
  }
}
</script>

<template>
  <main class="bank-callback">
    <h1>조회할 계좌 선택</h1>
    <p v-if="busy" role="status">계좌 정보를 확인하는 중입니다.</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <form v-if="details" @submit.prevent="finish(false)">
      <p>{{ details.alias }} · 오늘을 포함한 {{ details.days }}일간의 내역부터 가져옵니다.</p>
      <label v-for="account in details.choices" :key="account.id">
        <input v-model="selected" type="radio" name="account" :value="account.id" required />
        {{ account.label }}
      </label>
      <p>연결하면 이 운영 공간의 소유자와 관리자가 계좌 잔액과 입출금 내역을 볼 수 있습니다. 연결을 해제할 때까지 자동으로 조회하며, 해제 후에도 가져온 거래 기록은 남습니다.</p>
      <button type="submit" :disabled="busy || !selected">선택한 계좌 연결 및 자동 조회 시작</button>
      <button type="button" :disabled="busy" @click="finish(true)">취소</button>
    </form>
    <NuxtLink v-else-if="!busy" :to="home">운영 홈으로 돌아가기</NuxtLink>
  </main>
</template>

<style scoped>
.bank-callback { max-width: 480px; margin: 10vh auto; padding: 24px; color: #183a34; line-height: 1.65; }
h1 { font-size: 24px; }
form { display: grid; gap: 14px; }
label, button { border: 1px solid #cedbd7; border-radius: 10px; padding: 14px; cursor: pointer; background: white; }
button[type=submit] { background: #11584c; color: white; }
button:disabled { opacity: .55; cursor: default; }
[role=alert] { color: #993314; }
</style>
