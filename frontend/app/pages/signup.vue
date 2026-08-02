<script setup lang="ts">
import SignupForm from "~/features/identity/components/SignupForm.vue";
import { consumerRoutes } from "~/routes/consumer-routes";

definePageMeta({ layout: "auth" });
useHead({ title: "회원가입 | Flexible Stay" });

async function handleSuccess() {
  await navigateTo(consumerRoutes.account);
}
</script>

<template>
  <section class="auth-card" aria-labelledby="signup-title">
    <p class="auth-card__eyebrow">Create account</p>
    <h1 id="signup-title">예약 계정 만들기</h1>
    <p>내 예약과 프로필을 관리할 정보를 입력해 주세요.</p>
    <SignupForm @success="handleSuccess" />
    <span class="login-link">이미 계정이 있나요? <NuxtLink :to="consumerRoutes.login">로그인</NuxtLink></span>
  </section>
</template>

<style scoped>
.auth-card { width: min(100%, 460px); box-sizing: border-box; padding: clamp(25px, 4vw, 38px); border: 1px solid var(--border-soft); border-radius: var(--radius-lg); background: var(--canvas); box-shadow: var(--shadow-sm); }
.auth-card__eyebrow { margin: 0 0 8px; color: var(--brand); font-size: 10px; font-weight: 800; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; color: var(--ink); font-size: clamp(27px, 4vw, 34px); letter-spacing: -.045em; }
.auth-card > p:not(.auth-card__eyebrow) { margin: 10px 0 24px; color: var(--muted); font-size: 14px; }
.login-link { display: block; margin-top: 20px; color: var(--muted); font-size: 12px; text-align: center; }
.login-link a { color: var(--brand-active); font-weight: 750; }
</style>
