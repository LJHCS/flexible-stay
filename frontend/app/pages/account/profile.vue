<script setup lang="ts">
import UiBadge from "~/components/ui/UiBadge.vue";
import AccountNavigation from "~/features/consumer/account/components/AccountNavigation.vue";

definePageMeta({ middleware: "consumer-auth" });
useHead({ title: "프로필 | Flexible Stay" });

const identity = useIdentity();
const config = useRuntimeConfig();
const isMockIdentity = String(config.public.authMode ?? "mock") !== "api";
const isClientReady = ref(false);
const displayName = computed(() =>
  isClientReady.value ? identity.user.value?.name || "—" : "—",
);
const displayEmail = computed(() =>
  isClientReady.value ? identity.user.value?.email || "—" : "—",
);

onMounted(() => {
  isClientReady.value = true;
});
</script>

<template>
  <div class="account-page container">
    <AccountNavigation />
    <main class="profile-content">
      <header class="page-heading">
        <div>
          <p class="eyebrow">Profile</p>
          <h1>프로필</h1>
          <p>현재 인증 시스템에서 확인할 수 있는 계정 정보입니다.</p>
        </div>
        <UiBadge :tone="isMockIdentity ? 'warning' : 'info'" size="small">
          {{ isMockIdentity ? "Mock identity" : "API · 읽기 전용" }}
        </UiBadge>
      </header>

      <section class="profile-card" aria-labelledby="identity-information-title">
        <div class="section-heading">
          <div>
            <h2 id="identity-information-title">기본 정보</h2>
            <p>{{ isMockIdentity ? "Mock 인증 세션" : "/auth/me 응답" }}에서 제공된 값만 표시합니다.</p>
          </div>
          <span>읽기 전용</span>
        </div>
        <dl>
          <div><dt>이름</dt><dd>{{ displayName }}</dd></div>
          <div><dt>이메일</dt><dd>{{ displayEmail }}</dd></div>
        </dl>
      </section>

      <section class="unsupported-card" aria-labelledby="unsupported-profile-title">
        <h2 id="unsupported-profile-title">연락처 및 알림 설정</h2>
        <p>현재 백엔드 계약에는 소비자 프로필 수정과 마케팅 수신 동의 조회·저장 API가 없습니다.</p>
        <dl>
          <div><dt>연락처</dt><dd>인증 API에서 제공하지 않음</dd></div>
          <div><dt>혜택 및 소식 알림</dt><dd>설정 기능 미지원</dd></div>
        </dl>
      </section>

      <aside class="read-only-notice">
        이름·이메일은 로그인 계정 정보와 동기화되며, 이 화면에서는 변경하거나 저장하지 않습니다.
      </aside>
    </main>
  </div>
</template>

<style scoped>
.account-page { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 32px; padding-block: 38px 80px; }
.profile-content { display: grid; align-content: start; gap: 24px; }
.page-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; }
.page-heading h1 { margin: 0; color: var(--ink); font-size: clamp(28px, 4vw, 40px); letter-spacing: -.05em; }
.page-heading > div > p:last-child { margin: 9px 0 0; color: var(--muted); }
.profile-card,
.unsupported-card { padding: 24px; border: 1px solid var(--border-soft); border-radius: var(--radius-md); background: var(--canvas); }
.section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
h2 { margin: 0; color: var(--ink); font-size: 18px; }
.section-heading p,
.unsupported-card > p { margin: 7px 0 0; color: var(--muted); font-size: 12px; line-height: 1.65; }
.section-heading > span { flex: 0 0 auto; padding: 6px 9px; border-radius: var(--radius-full); color: var(--muted); background: var(--surface); font-size: 10px; font-weight: 750; }
dl { display: grid; gap: 0; margin: 20px 0 0; }
dl div { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 14px 0; border-bottom: 1px solid var(--border-soft); }
dl div:last-child { border-bottom: 0; }
dt { color: var(--muted); font-size: 12px; }
dd { margin: 0; color: var(--body); font-size: 13px; font-weight: 720; text-align: right; }
.unsupported-card { border-style: dashed; background: var(--surface); }
.unsupported-card dd { color: var(--muted); font-weight: 650; }
.read-only-notice { padding: 14px 16px; border: 1px solid #d8e8e2; border-radius: var(--radius-sm); color: #45665d; background: #f3f8f6; font-size: 12px; line-height: 1.65; }
@media (max-width: 760px) { .account-page { grid-template-columns: 1fr; } .page-heading, .section-heading { flex-direction: column; } dl div { align-items: flex-start; flex-direction: column; gap: 6px; } dd { text-align: left; } }
</style>
