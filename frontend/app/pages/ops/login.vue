<script setup lang="ts">
import { MOCK_IDENTITY_DEMO_ACCOUNTS } from "~/adapters/identity/mock-auth-config";
import { opsRoutes } from "~/routes/ops-routes";
import { resolveSafeRedirect } from "~/utils/safe-redirect";
import type { SignInCredentials } from "~/types/identity";

definePageMeta({ layout: false, middleware: ["safe-redirect"] });
useHead({ title: "내부 운영 로그인 | Flexible Stay" });

const route = useRoute();
const config = useRuntimeConfig();
const identity = useIdentity();
const isMockAuth = computed(
  () => String(config.public.authMode).toLowerCase() !== "api",
);
const credentials = reactive<SignInCredentials>({
  identifier: isMockAuth.value ? MOCK_IDENTITY_DEMO_ACCOUNTS.ops.email : "",
  password: isMockAuth.value ? MOCK_IDENTITY_DEMO_ACCOUNTS.ops.password : "",
  portal: "ops",
});
const accessError = ref("");
const submit = async () => {
  accessError.value = "";
  try {
    const session = await identity.signIn(credentials);
    if (!session.opsAccess?.active) {
      accessError.value = "내부 운영 권한이 없는 계정입니다.";
      await identity.signOut();
      return;
    }
    await navigateTo(resolveSafeRedirect(route.query.redirect, opsRoutes.dashboard, ["/ops"]));
  } catch {
    // useIdentity가 사용자용 오류 상태를 제공합니다.
  }
};
</script>

<template>
  <main class="ops-login">
    <form @submit.prevent="submit">
      <p>Flexible Stay Ops</p>
      <h1>내부 운영 로그인</h1>
      <label>이메일 또는 아이디<input v-model="credentials.identifier" type="text" autocomplete="username" required /></label>
      <label>비밀번호<input v-model="credentials.password" type="password" required /></label>
      <p v-if="accessError || identity.error.value" class="error" role="alert">{{ accessError || identity.error.value }}</p>
      <button type="submit" :disabled="identity.isLoading.value">로그인</button>
    </form>
  </main>
</template>

<style scoped>
.ops-login { display: grid; min-height: 100vh; place-items: center; padding: 24px; background: #101815; color: #17221e; }
form { display: grid; width: min(100%, 400px); box-sizing: border-box; gap: 16px; padding: 32px; border-radius: 16px; background: #fff; }
form > p, h1 { margin: 0; }
label { display: grid; gap: 7px; font-size: 13px; font-weight: 700; }
input { padding: 12px; border: 1px solid #ccd8d4; border-radius: 8px; }
button { padding: 12px; border: 0; border-radius: 8px; background: #176b5b; color: white; font-weight: 800; }
.error { color: #b42318; }
</style>
