<script setup lang="ts">
import { MOCK_IDENTITY_DEMO_ACCOUNTS } from "~/adapters/identity/mock-auth-config";
import LoginForm from "~/features/identity/components/LoginForm.vue";
import { consumerRoutes } from "~/routes/consumer-routes";
import { resolveSafeRedirect } from "~/utils/safe-redirect";

definePageMeta({ layout: "auth", middleware: ["safe-redirect"] });
useHead({ title: "로그인 | Flexible Stay" });

const route = useRoute();
const config = useRuntimeConfig();
const identity = useIdentity();
const isMockAuth = computed(
  () => String(config.public.authMode).toLowerCase() !== "api",
);
const redirectPath = computed(() =>
  resolveSafeRedirect(route.query.redirect, consumerRoutes.account, [
    "/account",
    "/book",
  ]),
);
async function handleSuccess() {
  await navigateTo(redirectPath.value);
}

onMounted(async () => {
  await identity.bootstrap();
  if (identity.signedInFor("consumer")) await navigateTo(redirectPath.value);
});
</script>

<template>
  <section class="auth-card" aria-labelledby="login-title">
    <p class="auth-card__eyebrow">Guest account</p>
    <h1 id="login-title">예약 서비스 로그인</h1>
    <p class="auth-card__description">예약 내역과 프로필을 한 곳에서 확인하세요.</p>
    <LoginForm
      portal="consumer"
      :initial-identifier="isMockAuth ? MOCK_IDENTITY_DEMO_ACCOUNTS.consumer.email : ''"
      :initial-password="isMockAuth ? MOCK_IDENTITY_DEMO_ACCOUNTS.consumer.password : ''"
      submit-label="내 계정으로 이동"
      :demo-label="isMockAuth ? `데모 계정: ${MOCK_IDENTITY_DEMO_ACCOUNTS.consumer.email}` : undefined"
      @success="handleSuccess"
    />
    <div class="auth-card__links">
      <span>처음 방문하셨나요? <NuxtLink :to="consumerRoutes.signup">계정 만들기</NuxtLink></span>
      <NuxtLink to="/app/login">숙소 운영자 로그인</NuxtLink>
    </div>
  </section>
</template>

<style scoped>
.auth-card { width: min(100%, 440px); box-sizing: border-box; padding: clamp(26px, 5vw, 40px); border: 1px solid var(--border-soft); border-radius: var(--radius-lg); background: var(--canvas); box-shadow: var(--shadow-sm); }
.auth-card__eyebrow { margin: 0 0 8px; color: var(--brand); font-size: 10px; font-weight: 800; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; color: var(--ink); font-size: clamp(27px, 4vw, 34px); letter-spacing: -.045em; }
.auth-card__description { margin: 10px 0 26px; color: var(--muted); font-size: 14px; }
.auth-card__links { display: grid; gap: 10px; margin-top: 22px; color: var(--muted); font-size: 12px; text-align: center; }
.auth-card__links a { color: var(--brand-active); font-weight: 750; }
</style>
