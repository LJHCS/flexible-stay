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

import { defaultPolicy } from "../../workspace/types";
import { canManageWorkspace } from "~/types/workspace";
import type { OperatorWorkspaceAdapter } from "~/adapters/operator/workspace-adapter";

type PolicyTab = "booking" | "automation";

const { workspaceSlug } = useOperatorWorkspaceRoute();
const activeTab = ref<PolicyTab>("booking");
const savedNotice = ref("");
let savedNoticeTimer: ReturnType<typeof setTimeout> | undefined;

const { $workspaceAdapter: api } = useNuxtApp() as unknown as { $workspaceAdapter?: OperatorWorkspaceAdapter };
const { activeMembership } = useOperatorWorkspace();
const canEdit = computed(() => !!activeMembership.value && canManageWorkspace(activeMembership.value.role));
const form = reactive({ ...defaultPolicy });
const savedSnapshot = ref(JSON.stringify(form));
const isDirty = computed(() => JSON.stringify(form) !== savedSnapshot.value);
const loading = ref(true);
const saving = ref(false);
const error = ref("");
const loaded = ref(false);
let sequence = 0;

function toggle(field: "exceptionRefresh" | "cleaningTaskAutomation" | "paymentReminder") {
  form[field] = !form[field];
}
function resetPolicy() {
  Object.assign(form, JSON.parse(savedSnapshot.value));
  error.value = savedNotice.value = "";
}
async function loadPolicy() {
  const id = ++sequence;
  error.value = savedNotice.value = "";
  loaded.value = false;
  loading.value = true;
  saving.value = false;
  try {
    if (!api?.getPolicy) throw new Error();
    const result = await api.getPolicy(workspaceSlug.value);
    if (id !== sequence) return;
    Object.assign(form, result);
    savedSnapshot.value = JSON.stringify(form);
    loaded.value = true;
  } catch {
    if (id === sequence) error.value = api?.getPolicy ? "정책을 불러오지 못했습니다." : "운영 정책은 API 연결 환경에서 관리할 수 있습니다.";
  } finally {
    if (id === sequence) loading.value = false;
  }
}
async function savePolicy() {
  if (!api?.savePolicy || !loaded.value || !canEdit.value || saving.value || !isDirty.value) return;
  const id = sequence;
  error.value = savedNotice.value = "";
  saving.value = true;
  try {
    const result = await api.savePolicy(workspaceSlug.value, { ...form });
    if (id !== sequence) return;
    Object.assign(form, result);
    savedSnapshot.value = JSON.stringify(form);
    savedNotice.value = "운영 정책을 저장했습니다.";
    clearTimeout(savedNoticeTimer);
    savedNoticeTimer = setTimeout(() => { savedNotice.value = ""; }, 2600);
  } catch {
    if (id === sequence) error.value = "정책을 저장하지 못했습니다. 시간과 권한을 확인해 주세요.";
  } finally {
    if (id === sequence) saving.value = false;
  }
}
onMounted(loadPolicy);
watch(workspaceSlug, loadPolicy);
onBeforeUnmount(() => { ++sequence; clearTimeout(savedNoticeTimer); });
</script>

<template>
  <div class="policy-page">
    <header class="page-header">
      <div>
        <span class="eyebrow">통합 관리 · 운영 기준</span>
        <h1>운영 정책·자동화</h1>
        <p>예약 승인부터 입퇴실, 반복 업무 자동화까지 실제 운영에 적용할 기준을 관리합니다.</p>
      </div>
      <div v-if="loaded && canEdit" class="header-actions">
        <button type="button" class="reset-button" :disabled="!isDirty || saving" @click="resetPolicy">
          <RotateCcw :size="15" aria-hidden="true" /> 변경 취소
        </button>
        <button type="button" class="save-button" :disabled="!isDirty || saving" @click="savePolicy">
          <Save :size="16" aria-hidden="true" /> 변경사항 적용
        </button>
      </div>
    </header>

    <aside class="scope-note">
      <ShieldCheck :size="19" aria-hidden="true" />
      <div>
        <strong>운영 업무에 직접 적용되는 기준입니다.</strong>
        <span>기본 시간은 새 요금제에 적용됩니다. 기존 요금제와 예약은 변경되지 않습니다.</span>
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

    <p v-if="loading" role="status">운영 정책을 불러오는 중입니다.</p>
    <p v-if="error" role="alert">{{ error }} <button v-if="!loaded" type="button" @click="loadPolicy">다시 시도</button></p>
    <fieldset v-if="loaded" class="policy-content" :disabled="!canEdit || saving" style="border:0;padding:0;margin:0;min-width:0">
      <template v-if="activeTab === 'booking'">
        <section class="policy-card">
          <header>
            <span class="section-icon"><CalendarClock :size="19" /></span>
            <div><h2>입실·퇴실 시간</h2><p>새 객실 요금제에 사용할 기본 시간입니다.</p></div>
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
          <p>관리자 확인 후 승인합니다. 자동 승인과 환불 처리는 지원하지 않습니다.</p>
        </section>
      </template>

      <template v-else>
        <section class="policy-card automation-card">
          <div class="automation-row">
            <span class="section-icon"><Clock3 :size="19" /></span>
            <div><h2>예외 큐 자동 갱신</h2><p>요청·작업 화면을 열 때 예외 목록을 갱신합니다.</p></div>
            <button type="button" class="switch" :class="{ on: form.exceptionRefresh }" :aria-pressed="form.exceptionRefresh" @click="toggle('exceptionRefresh')"><span /></button>
          </div>
          <div class="automation-row">
            <span class="section-icon"><Sparkles :size="19" /></span>
            <div><h2>퇴실 후 청소 업무 준비</h2><p>퇴실을 완료하면 해당 객실의 청소 작업을 자동 등록합니다.</p></div>
            <button type="button" class="switch" :class="{ on: form.cleaningTaskAutomation }" :aria-pressed="form.cleaningTaskAutomation" @click="toggle('cleaningTaskAutomation')"><span /></button>
          </div>
          <div class="automation-row">
            <span class="section-icon"><BellRing :size="19" /></span>
            <div><h2>결제 기한 알림 생성</h2><p>목록 갱신 시 납부 기한이 지난 예약 청구를 작업에 추가합니다.</p></div>
            <button type="button" class="switch" :class="{ on: form.paymentReminder }" :aria-pressed="form.paymentReminder" @click="toggle('paymentReminder')"><span /></button>
          </div>
        </section>

        <section class="workflow-links">
          <div><strong>관련 운영 화면</strong><span>정책의 결과를 실제 업무 화면에서 확인할 수 있습니다.</span></div>
          <nav aria-label="관련 운영 화면 바로가기">
            <NuxtLink :to="operatorRoutes.reservations(workspaceSlug)">예약 관리</NuxtLink>
            <NuxtLink :to="operatorRoutes.exceptions(workspaceSlug)">요청·작업</NuxtLink>
            <NuxtLink :to="operatorRoutes.rooms(workspaceSlug)">객실 현황</NuxtLink>
          </nav>
        </section>
      </template>
    </fieldset>

    <Transition name="notice">
      <p v-if="savedNotice" class="saved-notice" role="status"><Check :size="15" />{{ savedNotice }}</p>
    </Transition>

    <p v-if="loaded && !canEdit">정책 변경은 관리자만 가능합니다.</p>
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
