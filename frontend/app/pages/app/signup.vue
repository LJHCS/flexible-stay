<script setup lang="ts">
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "auth",
});

useHead({ title: "운영자 회원가입 | Flexible Stay" });

const form = reactive({
  name: "",
  email: "",
  password: "",
  passwordConfirm: "",
  agreed: false,
});
const identity = useIdentity();
const error = ref("");
const isSubmitting = ref(false);

const submit = async () => {
  error.value = "";
  if (!form.name.trim()) {
    error.value = "이름을 입력해 주세요.";
    return;
  }
  if (form.name.trim().length < 2) {
    error.value = "이름은 2자 이상 입력해 주세요.";
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    error.value = "올바른 이메일 주소를 입력해 주세요.";
    return;
  }
  if (form.password.length < 8) {
    error.value = "비밀번호는 8자 이상 입력해 주세요.";
    return;
  }
  if (form.password !== form.passwordConfirm) {
    error.value = "비밀번호가 서로 일치하지 않습니다.";
    return;
  }
  if (!form.agreed) {
    error.value = "서비스 약관과 개인정보 처리방침에 동의해 주세요.";
    return;
  }
  isSubmitting.value = true;
  try {
    await identity.signUp({
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      password: form.password,
      portal: "operator",
      termsAccepted: true,
      privacyAccepted: true,
    });
    await navigateTo(operatorRoutes.base);
  } catch {
    // 서버 오류는 useIdentity의 사용자용 오류 상태로 표시합니다.
  } finally {
    isSubmitting.value = false;
  }
};
</script>

<template>
  <main class="signup-page">
    <section class="signup-card">
      <NuxtLink to="/" class="brand">Flexible Stay <small>Operator</small></NuxtLink>

      <form novalidate @submit.prevent="submit">
        <p class="eyebrow">Create operator account</p>
        <h1>운영자 회원가입</h1>
        <p class="description">개인 집주인과 사업자 운영사 모두 같은 계정으로 시작할 수 있습니다.</p>

        <label><span>이름</span><input v-model="form.name" autocomplete="name" /></label>
        <label><span>이메일</span><input v-model="form.email" type="email" autocomplete="email" /></label>
        <label><span>비밀번호</span><input v-model="form.password" type="password" autocomplete="new-password" /><small>영문, 숫자를 포함해 8자 이상을 권장합니다.</small></label>
        <label><span>비밀번호 확인</span><input v-model="form.passwordConfirm" type="password" autocomplete="new-password" /></label>
        <label class="agreement">
          <input v-model="form.agreed" type="checkbox" />
          <span>
            <NuxtLink to="/terms" target="_blank">서비스 이용약관</NuxtLink>과
            <NuxtLink to="/privacy" target="_blank">개인정보 처리방침</NuxtLink>에 동의합니다.
          </span>
        </label>

        <p v-if="error || identity.error.value" class="error" role="alert">{{ error || identity.error.value }}</p>
        <button type="submit" :disabled="isSubmitting || identity.isLoading.value">
          {{ isSubmitting ? "가입 중..." : "가입하고 운영 시작하기" }}
        </button>

        <p class="login-link">이미 계정이 있나요? <NuxtLink :to="operatorRoutes.login">운영자 로그인</NuxtLink></p>
      </form>
    </section>
  </main>
</template>

<style scoped>
.signup-page { display: grid; min-height: 100vh; padding: 36px 20px; place-items: center; box-sizing: border-box; background: #f3f7f5; color: #1d2925; }
.signup-card { width: min(430px, 100%); box-sizing: border-box; padding: 30px; border: 1px solid #dce5e2; border-radius: 20px; background: #fff; box-shadow: 0 18px 60px rgb(27 60 50 / 9%); }
.brand { display: inline-flex; align-items: baseline; gap: 7px; margin-bottom: 30px; color: #123f37; font-size: 16px; font-weight: 900; text-decoration: none; }
.brand small { color: #81908b; font-size: 9px; letter-spacing: .08em; text-transform: uppercase; }
.eyebrow { margin: 0 0 8px; color: #176b5b; font-size: 9px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: 27px; line-height: 1.25; letter-spacing: -.05em; }
.description { margin: 10px 0 24px; color: #71807b; font-size: 11px; line-height: 1.7; }
form { display: grid; gap: 15px; }
form .description { margin-bottom: 7px; }
label:not(.agreement) { display: grid; gap: 7px; }
label > span { font-size: 10px; font-weight: 800; }
input { min-height: 42px; box-sizing: border-box; padding: 0 12px; border: 1px solid #d4dfdb; border-radius: 10px; font: inherit; font-size: 11px; }
label small { color: #83908c; font-size: 9px; }
.agreement { display: flex; align-items: flex-start; gap: 8px; color: #65736e; line-height: 1.5; }
.agreement input { min-height: auto; margin-top: 1px; accent-color: #176b5b; }
.agreement span { font-weight: 500; }
.agreement a { color: #176b5b; font-weight: 800; }
.error { margin: 0; padding: 10px 12px; border-radius: 9px; background: #fff0ef; color: #a6413b; font-size: 10px; }
form > button { display: grid; min-height: 44px; place-items: center; border: 0; border-radius: 11px; background: #176b5b; color: #fff; font: inherit; font-size: 11px; font-weight: 850; cursor: pointer; }
form > button:disabled { cursor: wait; opacity: .65; }
.login-link { margin: 2px 0 0; color: #76837f; font-size: 10px; text-align: center; }
.login-link a { color: #176b5b; font-weight: 800; }
</style>

