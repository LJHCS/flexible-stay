<script setup lang="ts">
import {
  BellRing,
  Bot,
  CalendarClock,
  Check,
  ClipboardCheck,
  Clock3,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
} from "@lucide/vue";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

type PolicyTab = "booking" | "automation";

const { workspaceSlug } = useOperatorWorkspaceRoute();
const activeTab = ref<PolicyTab>("booking");
const savedNotice = ref("");
let savedNoticeTimer: ReturnType<typeof setTimeout> | undefined;

const defaults = {
  checkInTime: "15:00",
  checkOutTime: "11:00",
  approvalMode: "review" as "review" | "auto",
  requireRefundApproval: true,
  exceptionRefresh: true,
  cleaningTaskAutomation: true,
  paymentReminder: true,
};

const form = reactive({ ...defaults });
const savedSnapshot = ref(JSON.stringify(form));
const isDirty = computed(() => JSON.stringify(form) !== savedSnapshot.value);

function toggle(field: "requireRefundApproval" | "exceptionRefresh" | "cleaningTaskAutomation" | "paymentReminder") {
  form[field] = !form[field];
}

function resetPolicy() {
  Object.assign(form, defaults);
}

function savePolicy() {
  savedSnapshot.value = JSON.stringify(form);
  savedNotice.value = "운영 정책 변경사항을 프런트 시안에 반영했습니다.";
  if (savedNoticeTimer) clearTimeout(savedNoticeTimer);
  savedNoticeTimer = setTimeout(() => {
    savedNotice.value = "";
  }, 2600);
}

onBeforeUnmount(() => {
  if (savedNoticeTimer) clearTimeout(savedNoticeTimer);
});
</script>

<template>
  <div class="policy-page">
    <header class="page-header">
      <div>
        <span class="eyebrow">통합 관리 · 운영 기준</span>
        <h1>운영 정책·자동화</h1>
        <p>예약 승인부터 입퇴실, 반복 업무 자동화까지 실제 운영에 적용할 기준을 관리합니다.</p>
      </div>
      <div class="header-actions">
        <button type="button" class="reset-button" :disabled="!isDirty" @click="resetPolicy">
          <RotateCcw :size="15" aria-hidden="true" /> 초기화
        </button>
        <button type="button" class="save-button" :disabled="!isDirty" @click="savePolicy">
          <Save :size="16" aria-hidden="true" /> 변경사항 적용
        </button>
      </div>
    </header>

    <aside class="scope-note">
      <ShieldCheck :size="19" aria-hidden="true" />
      <div>
        <strong>운영 업무에 직접 적용되는 기준입니다.</strong>
        <span>계정, 구성원, 알림 수신, 외부 연동과 구독 정보는 왼쪽 하단의 톱니바퀴에서 관리합니다.</span>
      </div>
    </aside>

    <nav class="policy-tabs" aria-label="운영 정책 항목">
      <button type="button" :class="{ active: activeTab === 'booking' }" @click="activeTab = 'booking'">
        <ClipboardCheck :size="17" aria-hidden="true" />
        <span><strong>예약·입퇴실 기준</strong><small>승인 방식과 기본 시간</small></span>
      </button>
      <button type="button" :class="{ active: activeTab === 'automation' }" @click="activeTab = 'automation'">
        <Bot :size="17" aria-hidden="true" />
        <span><strong>운영 자동화</strong><small>예외·청소·결제 규칙</small></span>
      </button>
    </nav>

    <main class="policy-content">
      <template v-if="activeTab === 'booking'">
        <section class="policy-card">
          <header>
            <span class="section-icon"><CalendarClock :size="19" /></span>
            <div><h2>입실·퇴실 시간</h2><p>새 예약과 현장 일정에 표시할 기본 운영 시간입니다.</p></div>
          </header>
          <div class="field-grid">
            <label><span>기본 입실 시간</span><input v-model="form.checkInTime" type="time" /></label>
            <label><span>기본 퇴실 시간</span><input v-model="form.checkOutTime" type="time" /></label>
          </div>
        </section>

        <section class="policy-card">
          <header>
            <span class="section-icon"><ClipboardCheck :size="19" /></span>
            <div><h2>예약 승인 방식</h2><p>새 예약 요청이 접수됐을 때의 기본 처리 흐름입니다.</p></div>
          </header>
          <div class="choice-grid">
            <button type="button" :class="{ selected: form.approvalMode === 'review' }" @click="form.approvalMode = 'review'">
              <span><strong>관리자 확인 후 승인</strong><small>예외·할 일에서 검토한 뒤 예약을 확정합니다.</small></span>
              <Check v-if="form.approvalMode === 'review'" :size="18" />
            </button>
            <button type="button" :class="{ selected: form.approvalMode === 'auto' }" @click="form.approvalMode = 'auto'">
              <span><strong>조건 충족 시 자동 승인</strong><small>재고와 결제 조건을 통과하면 자동으로 확정합니다.</small></span>
              <Check v-if="form.approvalMode === 'auto'" :size="18" />
            </button>
          </div>
        </section>

        <section class="policy-card toggle-card">
          <span class="section-icon"><ShieldCheck :size="19" /></span>
          <div><h2>환불 관리자 승인</h2><p>환불과 보증금 정산을 완료하기 전에 관리자 확인을 요청합니다.</p></div>
          <button type="button" class="switch" :class="{ on: form.requireRefundApproval }" :aria-pressed="form.requireRefundApproval" @click="toggle('requireRefundApproval')"><span /></button>
        </section>
      </template>

      <template v-else>
        <section class="policy-card automation-card">
          <div class="automation-row">
            <span class="section-icon"><Clock3 :size="19" /></span>
            <div><h2>예외 큐 자동 갱신</h2><p>예약, 수납, 청소와 시설 상태를 주기적으로 확인합니다.</p></div>
            <button type="button" class="switch" :class="{ on: form.exceptionRefresh }" :aria-pressed="form.exceptionRefresh" @click="toggle('exceptionRefresh')"><span /></button>
          </div>
          <div class="automation-row">
            <span class="section-icon"><Sparkles :size="19" /></span>
            <div><h2>퇴실 후 청소 업무 준비</h2><p>체크아웃 완료 시 청소 업무를 생성할 준비 상태를 표시합니다.</p></div>
            <button type="button" class="switch" :class="{ on: form.cleaningTaskAutomation }" :aria-pressed="form.cleaningTaskAutomation" @click="toggle('cleaningTaskAutomation')"><span /></button>
          </div>
          <div class="automation-row">
            <span class="section-icon"><BellRing :size="19" /></span>
            <div><h2>결제 기한 알림 생성</h2><p>기한 임박과 미납 상태를 예외·할 일에 표시합니다.</p></div>
            <button type="button" class="switch" :class="{ on: form.paymentReminder }" :aria-pressed="form.paymentReminder" @click="toggle('paymentReminder')"><span /></button>
          </div>
        </section>

        <section class="workflow-links">
          <div><strong>관련 운영 화면</strong><span>정책의 결과를 실제 업무 화면에서 확인할 수 있습니다.</span></div>
          <nav aria-label="관련 운영 화면 바로가기">
            <NuxtLink :to="operatorRoutes.reservations(workspaceSlug)">예약 관리</NuxtLink>
            <NuxtLink :to="operatorRoutes.exceptions(workspaceSlug)">예외·할 일</NuxtLink>
            <NuxtLink :to="operatorRoutes.rooms(workspaceSlug)">객실·작업</NuxtLink>
          </nav>
        </section>
      </template>
    </main>

    <Transition name="notice">
      <p v-if="savedNotice" class="saved-notice" role="status"><Check :size="15" />{{ savedNotice }}</p>
    </Transition>

    <p class="frontend-note">현재는 프런트 UI 단계이며 변경사항은 서버에 저장되지 않습니다.</p>
  </div>
</template>

<style scoped>
.policy-page { display: grid; width: min(100%, 1180px); gap: 18px; margin-inline: auto; color: #24324b; }
.page-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; }
.eyebrow { display: block; margin-bottom: 5px; color: #1769e0; font-size: 9px; font-weight: 800; letter-spacing: .08em; }
h1 { margin: 0; color: #10203d; font-size: clamp(28px, 3vw, 34px); letter-spacing: -.045em; }
.page-header p { margin: 7px 0 0; color: #768296; font-size: 11px; }
.header-actions { display: flex; gap: 8px; }
.header-actions button { display: inline-flex; min-height: 42px; align-items: center; gap: 7px; padding: 0 14px; border-radius: 9px; font: inherit; font-size: 10px; font-weight: 750; }
.reset-button { border: 1px solid #dce3eb; color: #5a687d; background: #fff; }
.save-button { border: 1px solid #1769e0; color: #fff; background: #1769e0; }
.header-actions button:disabled { cursor: not-allowed; opacity: .45; }
.scope-note { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border: 1px solid #d6e3f4; border-radius: 12px; color: #315f99; background: #eef5ff; }
.scope-note div { display: grid; gap: 3px; }
.scope-note strong { font-size: 10px; }
.scope-note span { color: #6d83a0; font-size: 9px; }
.policy-tabs { display: flex; gap: 8px; padding-bottom: 1px; border-bottom: 1px solid #dde4ed; }
.policy-tabs button { display: flex; min-width: 220px; align-items: center; gap: 10px; padding: 13px 15px; border: 0; border-radius: 11px 11px 0 0; color: #69758a; background: transparent; text-align: left; }
.policy-tabs button.active { color: #155bbc; background: #fff; box-shadow: 0 -1px 0 #dfe5ed, 1px 0 0 #dfe5ed, -1px 0 0 #dfe5ed; }
.policy-tabs strong, .policy-tabs small { display: block; }
.policy-tabs strong { font-size: 11px; }
.policy-tabs small { margin-top: 3px; color: #8b96a7; font-size: 9px; }
.policy-content { display: grid; gap: 13px; }
.policy-card { padding: 20px; border: 1px solid #e0e6ed; border-radius: 15px; background: #fff; box-shadow: 0 6px 24px rgb(18 43 79 / 3%); }
.policy-card > header, .toggle-card, .automation-row { display: flex; align-items: center; gap: 12px; }
.policy-card > header { margin-bottom: 18px; }
.section-icon { display: grid; width: 40px; height: 40px; flex: 0 0 auto; place-items: center; border-radius: 10px; color: #1769e0; background: #edf4ff; }
h2 { margin: 0; color: #22304a; font-size: 13px; }
.policy-card p { margin: 4px 0 0; color: #8490a2; font-size: 9px; }
.field-grid, .choice-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.field-grid label { display: grid; gap: 7px; }
.field-grid label span { color: #657187; font-size: 10px; font-weight: 700; }
.field-grid input { min-height: 43px; padding: 0 12px; border: 1px solid #dce3ec; border-radius: 9px; color: #23324e; background: #fbfcfe; font: inherit; }
.choice-grid > button { display: flex; min-height: 76px; align-items: center; justify-content: space-between; gap: 14px; padding: 14px; border: 1px solid #dde4ed; border-radius: 11px; color: #34425a; background: #fbfcfe; text-align: left; }
.choice-grid > button.selected { border-color: #8eb6ee; color: #155bbc; background: #f0f6ff; }
.choice-grid strong, .choice-grid small { display: block; }
.choice-grid strong { font-size: 11px; }
.choice-grid small { margin-top: 4px; color: #8490a2; font-size: 9px; }
.toggle-card > div, .automation-row > div { min-width: 0; flex: 1; }
.switch { position: relative; width: 42px; height: 24px; flex: 0 0 auto; padding: 0; border: 0; border-radius: 999px; background: #c9d1dc; }
.switch span { position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; box-shadow: 0 2px 5px rgb(20 40 70 / 25%); transition: transform 160ms ease; }
.switch.on { background: #1769e0; }
.switch.on span { transform: translateX(18px); }
.automation-card { padding-block: 0; }
.automation-row { min-height: 82px; border-bottom: 1px solid #e8ecf1; }
.automation-row:last-child { border-bottom: 0; }
.workflow-links { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 17px 19px; border: 1px solid #e0e6ed; border-radius: 14px; background: #fff; }
.workflow-links > div { display: grid; gap: 4px; }
.workflow-links strong { color: #2d3a52; font-size: 10px; }
.workflow-links span { color: #8994a5; font-size: 9px; }
.workflow-links nav { display: flex; gap: 7px; }
.workflow-links a { padding: 9px 11px; border: 1px solid #dce3eb; border-radius: 8px; color: #506078; font-size: 9px; font-weight: 700; text-decoration: none; }
.saved-notice { display: inline-flex; justify-self: end; align-items: center; gap: 6px; margin: 0; color: #27704f; font-size: 10px; font-weight: 700; }
.frontend-note { margin: 0; color: #8a95a6; font-size: 9px; text-align: right; }
.notice-enter-active, .notice-leave-active { transition: opacity 140ms ease; }
.notice-enter-from, .notice-leave-to { opacity: 0; }
@media (max-width: 760px) {
  .page-header, .workflow-links { align-items: flex-start; flex-direction: column; }
  .header-actions { width: 100%; }
  .header-actions button { flex: 1; justify-content: center; }
  .policy-tabs { overflow-x: auto; }
  .field-grid, .choice-grid { grid-template-columns: 1fr; }
  .workflow-links nav { width: 100%; overflow-x: auto; }
  .workflow-links a { flex: 0 0 auto; }
}
</style>
