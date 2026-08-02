<script setup lang="ts">
import UiButton from "~/components/ui/UiButton.vue";
import UiInput from "~/components/ui/UiInput.vue";
import AccountNavigation from "~/features/consumer/account/components/AccountNavigation.vue";
import { consumerProfileMock } from "~/features/consumer/account/mocks/account.mock";

definePageMeta({ middleware: "consumer-auth" });
useHead({ title: "프로필 | Flexible Stay" });

const identity = useIdentity();
const form = reactive({ ...consumerProfileMock });
const saveState = ref<"idle" | "saving" | "saved">("idle");

onMounted(() => {
  if (!identity.user.value) return;
  form.name = identity.user.value.name;
  form.email = identity.user.value.email;
  form.phone = identity.user.value.phone ?? consumerProfileMock.phone;
});

async function saveProfile() {
  saveState.value = "saving";
  await Promise.resolve();
  saveState.value = "saved";
  window.setTimeout(() => {
    saveState.value = "idle";
  }, 1800);
}
</script>

<template>
  <div class="account-page container">
    <AccountNavigation />
    <main class="profile-content">
      <header>
        <p class="eyebrow">Profile</p>
        <h1>프로필</h1>
        <p>예약 안내에 사용할 기본 연락처를 관리합니다.</p>
      </header>
      <form @submit.prevent="saveProfile">
        <section>
          <h2>기본 정보</h2>
          <div class="field-grid">
            <UiInput v-model="form.name" label="이름" autocomplete="name" required />
            <UiInput v-model="form.phone" label="연락처" type="tel" autocomplete="tel" inputmode="tel" required />
            <UiInput v-model="form.email" label="이메일" type="email" autocomplete="email" disabled hint="이메일 변경은 본인 확인 기능 연동 후 지원됩니다." />
          </div>
        </section>
        <section>
          <h2>알림 동의</h2>
          <label class="consent-row">
            <input v-model="form.marketingConsent" type="checkbox" />
            <span><strong>혜택 및 소식 알림</strong><small>신규 숙소와 프로모션 소식을 이메일로 받습니다.</small></span>
          </label>
        </section>
        <div class="form-actions">
          <span v-if="saveState === 'saved'" role="status">화면에 변경사항을 반영했습니다.</span>
          <UiButton type="submit" :loading="saveState === 'saving'">변경사항 저장</UiButton>
        </div>
        <p class="mock-notice">현재 변경 내용은 브라우저 화면에만 반영되며 새로고침하면 초기화됩니다.</p>
      </form>
    </main>
  </div>
</template>

<style scoped>
.account-page { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 32px; padding-block: 38px 80px; }
.profile-content { display: grid; align-content: start; gap: 24px; }
header h1 { margin: 0; color: var(--ink); font-size: clamp(28px, 4vw, 40px); letter-spacing: -.05em; }
header > p:last-child { margin: 9px 0 0; color: var(--muted); }
form { display: grid; gap: 14px; }
form section { padding: 24px; border: 1px solid var(--border-soft); border-radius: var(--radius-md); background: var(--canvas); }
h2 { margin: 0 0 20px; color: var(--ink); font-size: 18px; }
.field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.field-grid > :last-child { grid-column: 1 / -1; }
.consent-row { display: flex; align-items: flex-start; gap: 11px; }.consent-row input { margin-top: 4px; accent-color: var(--brand); }.consent-row span { display: grid; gap: 5px; }.consent-row strong { color: var(--body); font-size: 13px; }.consent-row small { color: var(--muted); font-size: 12px; }
.form-actions { display: flex; align-items: center; justify-content: flex-end; gap: 14px; margin-top: 6px; }.form-actions span { color: var(--success); font-size: 12px; }
.mock-notice { margin: 0; color: var(--muted); font-size: 11px; text-align: right; }
@media (max-width: 760px) { .account-page { grid-template-columns: 1fr; } .field-grid { grid-template-columns: 1fr; } .field-grid > :last-child { grid-column: auto; } }
</style>
