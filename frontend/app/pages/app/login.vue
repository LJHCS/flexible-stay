<script setup lang="ts">
import { MOCK_AUTH_DEMO_ACCOUNT } from "~/adapters/identity/mock-auth-config";
import { operatorRoutes } from "~/routes/operator-routes";
import { resolveSafeRedirect } from "~/utils/safe-redirect";
import type { SignInCredentials } from "~/types/identity";

definePageMeta({
  layout: false,
  middleware: ["safe-redirect"],
});

useHead({
  title: "운영자 로그인 | Flexible Stay",
});

const route = useRoute();
const config = useRuntimeConfig();
const identity = useIdentity();
const isMockAuth = computed(
  () => String(config.public.authMode).toLowerCase() !== "api",
);
const credentials = reactive<SignInCredentials>({
  identifier: isMockAuth.value ? MOCK_AUTH_DEMO_ACCOUNT.email : "",
  password: isMockAuth.value ? MOCK_AUTH_DEMO_ACCOUNT.password : "",
  portal: "operator",
});
const showPassword = ref(false);

const redirectPath = computed(() =>
  resolveSafeRedirect(
    route.query.redirect,
    operatorRoutes.base,
    ["/app"],
  ),
);

const handleSubmit = async () => {
  try {
    const session = await identity.signIn(credentials);
    if (session.workspaceMemberships.length === 0) {
      await navigateTo(operatorRoutes.onboarding);
      return;
    }
    await navigateTo(redirectPath.value);
  } catch {
    // useIdentity가 사용자용 오류 상태를 제공합니다.
  }
};

onMounted(async () => {
  if (
    identity.signedInFor("operator") &&
    identity.workspaceMemberships.value.length > 0
  ) {
    await navigateTo(redirectPath.value);
  }
});
</script>

<template>
  <main class="login-page">
    <section class="login-story">
      <NuxtLink to="/" class="login-brand">
        <span aria-hidden="true">F</span>
        <strong>Flexible Stay</strong>
      </NuxtLink>
      <div class="story-copy">
        <p class="eyebrow">Operations workspace</p>
        <h1>공간 운영의 흐름을<br />한눈에 관리하세요.</h1>
        <p>
          객실 타입과 예약 현황을 확인하고, 고객에게 보여줄 정보를 한 곳에서
          정리합니다.
        </p>
      </div>
      <div class="story-status">
        <span>현재 실행 모드</span>
        <strong>{{ isMockAuth ? "Frontend mock" : "FastAPI + PostgreSQL" }}</strong>
        <p>{{ isMockAuth ? "브라우저 데모 세션" : "서버 인증 및 DB 계정 연동" }}</p>
      </div>
    </section>

    <section class="login-panel">
      <form class="login-card" @submit.prevent="handleSubmit">
        <div class="mobile-brand">
          <span aria-hidden="true">F</span>
          <strong>Flexible Stay</strong>
        </div>
        <p class="eyebrow">Manager sign in</p>
        <h2>운영자 로그인</h2>
        <p class="login-description">
          {{ isMockAuth
            ? "데모 계정으로 운영자 화면을 바로 확인할 수 있습니다."
            : "가입한 이메일 또는 개발용 관리자 아이디로 로그인하세요." }}
        </p>

        <label class="field">
          <span>이메일 또는 아이디</span>
          <input
            v-model="credentials.identifier"
            type="text"
            autocomplete="username"
            required
          />
        </label>

        <label class="field">
          <span>비밀번호</span>
          <div class="password-field">
            <input
              v-model="credentials.password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              required
            />
            <button
              type="button"
              :aria-label="showPassword ? '비밀번호 숨기기' : '비밀번호 보기'"
              @click="showPassword = !showPassword"
            >
              {{ showPassword ? "숨김" : "보기" }}
            </button>
          </div>
        </label>

        <p v-if="identity.error.value" class="form-error" role="alert">
          {{ identity.error.value }}
        </p>

        <button class="login-button" type="submit" :disabled="identity.isLoading.value">
          {{ identity.isLoading.value ? "확인 중..." : "운영자 화면으로 이동" }}
        </button>

        <div v-if="isMockAuth" class="demo-account">
          <span>데모 계정</span>
          <code>{{ MOCK_AUTH_DEMO_ACCOUNT.email }}</code>
          <code>{{ MOCK_AUTH_DEMO_ACCOUNT.password }}</code>
        </div>

        <p v-if="isMockAuth" class="security-note">
          데모 access token은 브라우저 메모리에만 있고 새로고침 시 다시
          생성됩니다. localStorage에는 principal ID만 저장합니다.
        </p>
        <p v-else class="security-note">
          Access token은 브라우저 메모리에만 유지되며 로그인 갱신 정보는
          HttpOnly 쿠키로 보호됩니다.
        </p>
      </form>
    </section>
  </main>
</template>

<style scoped>
.login-page {
  display: grid;
  min-height: 100vh;
  grid-template-columns: minmax(360px, 0.9fr) minmax(480px, 1.1fr);
  background: #f5f7f5;
  color: #1d2925;
}

.login-story {
  position: relative;
  display: flex;
  min-height: 100vh;
  box-sizing: border-box;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  padding: 40px clamp(32px, 5vw, 72px);
  background:
    linear-gradient(150deg, rgb(14 66 56 / 93%), rgb(12 50 43 / 98%)),
    url("https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1400&q=84")
      center / cover;
  color: #fff;
}

.login-story::after {
  position: absolute;
  right: -140px;
  bottom: 80px;
  width: 360px;
  height: 360px;
  border: 1px solid rgb(255 255 255 / 14%);
  border-radius: 50%;
  content: "";
}

.login-brand,
.mobile-brand {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 11px;
  color: inherit;
  text-decoration: none;
}

.login-brand > span,
.mobile-brand > span {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 12px;
  background: #f2c96d;
  color: #123f37;
  font-weight: 900;
}

.story-copy {
  position: relative;
  z-index: 1;
  max-width: 500px;
}

.eyebrow {
  margin: 0 0 10px;
  color: #176b5b;
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.story-copy .eyebrow {
  color: #f2c96d;
}

.story-copy h1 {
  margin: 0;
  font-size: clamp(38px, 5vw, 66px);
  line-height: 1.12;
  letter-spacing: -0.055em;
}

.story-copy > p:last-child {
  max-width: 420px;
  margin: 24px 0 0;
  color: rgb(255 255 255 / 72%);
  font-size: 15px;
  line-height: 1.8;
}

.story-status {
  position: relative;
  z-index: 1;
  width: fit-content;
  padding: 16px 18px;
  border: 1px solid rgb(255 255 255 / 16%);
  border-radius: 14px;
  background: rgb(255 255 255 / 7%);
  backdrop-filter: blur(8px);
}

.story-status span,
.story-status strong,
.story-status p {
  display: block;
}

.story-status span {
  color: rgb(255 255 255 / 54%);
  font-size: 9px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.story-status strong {
  margin-top: 6px;
  font-size: 14px;
}

.story-status p {
  margin: 4px 0 0;
  color: rgb(255 255 255 / 62%);
  font-size: 10px;
}

.login-panel {
  display: grid;
  min-height: 100vh;
  place-items: center;
  padding: 32px;
}

.login-card {
  width: min(100%, 420px);
  box-sizing: border-box;
  padding: 34px;
  border: 1px solid #dce2df;
  border-radius: 22px;
  background: #fff;
  box-shadow: 0 20px 70px rgb(27 55 46 / 9%);
}

.mobile-brand {
  display: none;
  margin-bottom: 30px;
  color: #153c34;
}

.login-card h2 {
  margin: 0;
  font-size: 29px;
  letter-spacing: -0.045em;
}

.login-description {
  margin: 10px 0 27px;
  color: #707b77;
  font-size: 13px;
  line-height: 1.65;
}

.field {
  display: grid;
  gap: 8px;
  margin-top: 16px;
}

.field > span {
  color: #34423d;
  font-size: 12px;
  font-weight: 800;
}

.field input {
  width: 100%;
  min-height: 47px;
  box-sizing: border-box;
  padding: 0 13px;
  border: 1px solid #d5ddda;
  border-radius: 11px;
  outline: none;
  background: #fff;
  color: #1d2925;
  font: inherit;
  font-size: 14px;
}

.field input:focus {
  border-color: #176b5b;
  box-shadow: 0 0 0 3px rgb(23 107 91 / 10%);
}

.password-field {
  position: relative;
}

.password-field input {
  padding-right: 57px;
}

.password-field button {
  position: absolute;
  top: 50%;
  right: 8px;
  padding: 6px 7px;
  border: 0;
  background: transparent;
  color: #176b5b;
  cursor: pointer;
  font-size: 10px;
  font-weight: 800;
  transform: translateY(-50%);
}

.form-error {
  margin: 14px 0 0;
  padding: 10px 12px;
  border-radius: 9px;
  background: #fff0ed;
  color: #a24034;
  font-size: 11px;
}

.login-button {
  width: 100%;
  min-height: 49px;
  margin-top: 22px;
  border: 0;
  border-radius: 11px;
  background: #176b5b;
  color: #fff;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 850;
}

.login-button:hover {
  background: #0f584b;
}

.login-button:disabled {
  cursor: wait;
  opacity: 0.6;
}

.demo-account {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 10px;
  margin-top: 18px;
  padding: 13px;
  border-radius: 10px;
  background: #f5f7f5;
}

.demo-account span {
  grid-row: 1 / 3;
  align-self: center;
  color: #75807c;
  font-size: 10px;
  font-weight: 800;
}

.demo-account code {
  color: #3a4943;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
}

.security-note {
  margin: 14px 0 0;
  color: #8a9390;
  font-size: 10px;
  line-height: 1.6;
}

@media (max-width: 850px) {
  .login-page {
    display: block;
  }

  .login-story {
    display: none;
  }

  .login-panel {
    padding: 22px;
  }

  .mobile-brand {
    display: flex;
  }
}

@media (max-width: 500px) {
  .login-panel {
    align-items: start;
    padding: 14px;
  }

  .login-card {
    margin-top: 20px;
    padding: 25px 21px;
    border-radius: 18px;
  }
}
</style>
