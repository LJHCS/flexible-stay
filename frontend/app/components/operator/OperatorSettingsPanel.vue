<script setup lang="ts">
import {
  Bell,
  Check,
  CreditCard,
  Mail,
  PlugZap,
  Save,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
} from "@lucide/vue";
import type { Component } from "vue";
import type { OperatorWorkspaceAdapter, WorkspaceBillingSnapshot } from "~/adapters/operator/workspace-adapter";
import type { WorkspaceNotificationPreference } from "~/features/operator/workspace/types";
import type { WorkspaceMember } from "~/features/operator/members/types";
import { operatorRoutes } from "~/routes/operator-routes";
import { canManageWorkspace } from "~/types/workspace";
import ChangePasswordDialog from "~/features/identity/components/ChangePasswordDialog.vue";

type SettingsTab =
  | "account"
  | "members"
  | "notifications"
  | "integrations"
  | "system";

type SettingsNavigationItem = {
  id: SettingsTab;
  label: string;
  subtitle: string;
  icon: Component;
};

const settingsOpen = useState<boolean>("operator-settings-open", () => false);
const activeTab = ref<SettingsTab>("account");
const closeButton = ref<HTMLButtonElement | null>(null);
const savedNotice = ref("");
let savedNoticeTimer: ReturnType<typeof setTimeout> | undefined;

const settingsNavigation: SettingsNavigationItem[] = [
  {
    id: "account",
    label: "관리자 계정",
    subtitle: "프로필과 보안 정보",
    icon: UserRound,
  },
  {
    id: "members",
    label: "구성원·권한",
    subtitle: "역할별 접근 범위",
    icon: UsersRound,
  },
  {
    id: "notifications",
    label: "알림 설정",
    subtitle: "관리자 수신 채널",
    icon: Bell,
  },
  {
    id: "integrations",
    label: "외부 연동",
    subtitle: "결제·채널·회계 연결",
    icon: PlugZap,
  },
  {
    id: "system",
    label: "구독·시스템",
    subtitle: "플랜과 시스템 기록",
    icon: CreditCard,
  },
];

const identity = useIdentity();
const { activeMembership } = useOperatorWorkspace();
const slug = computed(() => activeMembership.value?.workspace.slug ?? "");
const canEdit = computed(() => !!activeMembership.value && canManageWorkspace(activeMembership.value.role));
const isApi = useRuntimeConfig().public.dataMode === "api";
const { $workspaceAdapter: api } = useNuxtApp() as unknown as { $workspaceAdapter?: OperatorWorkspaceAdapter };
const form = reactive({ contactName: "", contactEmail: "", contactPhone: "" });
const members = ref<readonly WorkspaceMember[]>([]);
const notifications = ref<WorkspaceNotificationPreference[]>([]);
const billing = ref<WorkspaceBillingSnapshot>();
const loading = ref(false);
const saving = ref(false);
const contactForm = ref<HTMLFormElement>();
const passwordOpen = ref(false);
const loadError = ref("");
const saveError = ref("");
const roleLabels = { OWNER: "소유자", ADMIN: "관리자", MANAGER: "매니저", STAFF: "스태프", VIEWER: "조회 전용" };
const statusLabels = { ACTIVE: "활성", INVITED: "초대 대기", SUSPENDED: "중지" };
let request = 0;
const editable = computed(() => canEdit.value && ["account", "notifications"].includes(activeTab.value));
async function load() {
  const id = ++request;
  savedNotice.value = saveError.value = loadError.value = "";
  loading.value = true;
  try {
    if (!api || !slug.value) throw new Error();
    if (activeTab.value === "account") {
      const { contactName, contactEmail, contactPhone } = await api.getProfile(slug.value);
      if (id === request) Object.assign(form, { contactName, contactEmail, contactPhone });
    } else if (activeTab.value === "members") {
      const rows = await api.listMembers(slug.value);
      if (id === request) members.value = rows;
    } else if (activeTab.value === "notifications") {
      const rows = await api.getNotificationPreferences(slug.value);
      if (id === request) notifications.value = [...rows];
    } else if (activeTab.value === "system") {
      const result = await api.getBilling(slug.value);
      if (id === request) billing.value = result;
    }
  } catch {
    if (id === request) loadError.value = "설정을 불러오지 못했습니다. 지점과 계정 권한을 확인해 주세요.";
  } finally {
    if (id === request) loading.value = false;
  }
}
watch([settingsOpen, slug, activeTab], ([open]) => {
  if (open) void load();
  else ++request;
});

const integrations = [
  { name: "가상계좌·결제", description: "입금 확인과 대사 자동화", status: "연결 전" },
  { name: "iCal·예약 채널", description: "외부 예약 일정 동기화", status: "연결 전" },
  { name: "메시지 알림", description: "문자·카카오 알림 발송", status: "연결 전" },
  { name: "회계 시스템", description: "매출·비용·정산 내보내기", status: "연결 전" },
];

const activeTabLabel = computed(
  () => settingsNavigation.find((item) => item.id === activeTab.value)?.label ?? "설정",
);

function closeSettings() {
  if (!saving.value && !passwordOpen.value) settingsOpen.value = false;
}

async function saveSettings() {
  if (!api || saving.value || !editable.value || loading.value || loadError.value) return;
  const id = request;
  saving.value = true;
  savedNotice.value = saveError.value = "";
  try {
    if (activeTab.value === "account") {
      const result = await api.updateProfile({ workspaceSlug: slug.value, patch: { ...form } });
      if (id !== request) return;
      Object.assign(form, { contactName: result.contactName, contactEmail: result.contactEmail, contactPhone: result.contactPhone });
    } else {
      const rows = await api.updateNotificationPreferences(slug.value, notifications.value);
      if (id !== request) return;
      notifications.value = [...rows];
    }
    savedNotice.value = isApi ? activeTabLabel.value + " 설정을 저장했습니다." : "데모에만 적용했습니다.";
    if (savedNoticeTimer) clearTimeout(savedNoticeTimer);
    savedNoticeTimer = setTimeout(() => { savedNotice.value = ""; }, 2600);
  } catch {
    if (id === request) saveError.value = "저장하지 못했습니다. 입력값과 계정 권한을 확인해 주세요.";
  } finally {
    saving.value = false;
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && settingsOpen.value) closeSettings();
}

watch(settingsOpen, async (open) => {
  if (!import.meta.client) return;
  document.body.style.overflow = open ? "hidden" : "";
  if (open) {
    await nextTick();
    closeButton.value?.focus();
  }
});

onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  if (savedNoticeTimer) clearTimeout(savedNoticeTimer);
  if (import.meta.client) document.body.style.overflow = "";
});
</script>

<template>
  <Teleport to="body">
    <Transition name="settings-panel">
      <div
        v-if="settingsOpen"
        class="settings-backdrop"
        @mousedown.self="closeSettings"
      >
        <section
          class="settings-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="operator-settings-title"
          @mousedown.stop
        >
          <header class="settings-header">
            <div>
              <span>Admin &amp; system settings</span>
              <h2 id="operator-settings-title">설정</h2>
              <p>관리자 계정과 권한, 알림, 외부 연동 및 구독 정보를 관리합니다.</p>
            </div>
            <button
              ref="closeButton"
              type="button"
              class="close-button"
              aria-label="설정 닫기"
              @click="closeSettings"
            >
              <X :size="21" aria-hidden="true" />
            </button>
          </header>

          <div class="settings-body">
            <nav class="settings-navigation" aria-label="설정 항목">
              <button
                v-for="item in settingsNavigation"
                :key="item.id"
                type="button"
                :class="{ active: activeTab === item.id }"
                :disabled="saving" @click="activeTab = item.id"
              >
                <span class="navigation-icon" aria-hidden="true">
                  <component :is="item.icon" :size="18" />
                </span>
                <span>
                  <strong>{{ item.label }}</strong>
                  <small>{{ item.subtitle }}</small>
                </span>
              </button>

              <div class="settings-note">
                <ShieldCheck :size="18" aria-hidden="true" />
                <strong>{{ activeMembership?.workspace.name }}</strong>
                <p>{{ isApi ? "로그인한 계정의 운영 공간" : "데모 환경" }} · {{ activeMembership && roleLabels[activeMembership.role] }}</p>
              </div>
            </nav>

            <main class="settings-content">
              <p v-if="loading" role="status">설정을 불러오는 중입니다.</p>
              <p v-else-if="loadError" role="alert">{{ loadError }} <button type="button" @click="load">다시 시도</button></p>
              <template v-else-if="activeTab === 'account'">
                <div class="content-heading">
                  <span class="heading-icon"><UserRound :size="20" /></span>
                  <div><h3>{{ identity.user.value?.name }}</h3><p>{{ identity.user.value?.email }}</p></div>
                </div>
                <section class="settings-card account-actions" v-if="identity.canChangePassword">
                  <div><span class="row-icon"><ShieldCheck :size="18" /></span><div><h4>로그인 보안</h4><p>현재 계정의 비밀번호를 변경합니다.</p></div></div>
                  <button type="button" @click="passwordOpen = true">비밀번호 변경</button>
                </section>
                <section class="settings-card">
                  <div class="card-heading"><h4>운영 공간 담당자</h4><p>구성원과 공유하는 업무 연락처입니다. 로그인 이메일은 바뀌지 않습니다.</p></div>
                  <form ref="contactForm" class="field-grid" @submit.prevent="saveSettings">
                    <label><span>담당자 이름</span><input v-model="form.contactName" maxlength="200" :disabled="!canEdit || saving" /></label>
                    <label><span>연락처</span><input v-model="form.contactPhone" maxlength="80" type="tel" :disabled="!canEdit || saving" /></label>
                    <label class="full-field"><span>담당자 이메일</span><input v-model="form.contactEmail" maxlength="320" type="email" :disabled="!canEdit || saving" /></label>
                  </form>
                </section>
                <NuxtLink class="secondary-action" :to="operatorRoutes.settings(slug)" @click="closeSettings">운영 공간 정보 보기</NuxtLink>
              </template>
              <template v-else-if="activeTab === 'members'">
                <div class="content-heading"><h3>구성원·권한 {{ members.length }}명</h3></div>
                <section class="settings-card role-list">
                  <div v-for="member in members" :key="member.id" class="role-row">
                    <span class="role-dot" data-tone="primary" />
                    <div><strong>{{ member.name }}</strong><small>{{ member.email }}</small></div>
                    <span>{{ roleLabels[member.role] }} · {{ statusLabels[member.status] }}</span>
                  </div>
                </section>
                <NuxtLink class="secondary-action" :to="operatorRoutes.members(slug)" @click="closeSettings">구성원 관리 화면 열기</NuxtLink>
              </template>
              <template v-else-if="activeTab === 'notifications'">
                <div class="content-heading"><div><h3>알림 설정</h3><p>운영 공간의 수신 설정을 저장합니다. 실제 발송은 외부 서비스 연결이 필요합니다.</p></div></div>
                <section v-for="item in notifications" :key="item.id" class="settings-card">
                  <div class="card-heading"><h4>{{ item.label }}</h4><p>{{ item.description }}</p></div>
                  <div class="channel-grid">
                    <button type="button" :disabled="!canEdit || saving" :aria-pressed="item.email" :class="{ selected: item.email }" @click="item.email = !item.email"><span><Mail :size="15" /> 이메일</span><Check v-if="item.email" :size="16" /></button>
                    <button type="button" :disabled="!canEdit || saving" :aria-pressed="item.sms" :class="{ selected: item.sms }" @click="item.sms = !item.sms"><span><Bell :size="15" /> 문자</span><Check v-if="item.sms" :size="16" /></button>
                  </div>
                </section>
              </template>
              <template v-else-if="activeTab === 'integrations'">
                <div class="content-heading">
                  <span class="heading-icon"><PlugZap :size="20" /></span>
                  <div><h3>외부 연동</h3><p>별도 계약과 인증이 필요한 외부 서비스입니다.</p></div>
                </div>
                <div class="integration-grid">
                  <article v-for="integration in integrations" :key="integration.name" class="integration-card">
                    <span class="integration-icon"><PlugZap :size="18" /></span>
                    <div><h4>{{ integration.name }}</h4><p>{{ integration.description }}</p></div>
                    <span class="connection-status">{{ integration.status }}</span>

                  </article>
                </div>
              </template>

              <template v-else>
                <div class="content-heading">
                  <span class="heading-icon"><CreditCard :size="20" /></span>
                  <div><h3>구독·시스템</h3><p>이용 범위와 시스템 활동 기록을 확인합니다.</p></div>
                </div>
                <section v-if="billing" class="plan-card">
                  <span>운영 공간 이용 현황</span>
                  <strong>{{ billing.subscription.planName }}</strong>
                  <p>활성 객실 {{ billing.subscription.activeRooms }}실 · 청구서 {{ billing.invoices.length }}건</p>
                  <p>실제 결제는 연결되어 있지 않습니다.</p>
                </section>
                <NuxtLink class="secondary-action" :to="operatorRoutes.billing(slug)" @click="closeSettings">구독 상세 보기</NuxtLink>
              </template>
            </main>
          </div>

          <footer class="settings-footer">
            <Transition name="notice"><span v-if="savedNotice" class="saved-notice"><Check :size="15" />{{ savedNotice }}</span></Transition>
            <span v-if="saveError" role="alert">{{ saveError }}</span>
            <span v-else-if="!savedNotice" class="footer-hint">{{ canEdit ? activeMembership?.workspace.name : "조회 전용" }}</span>
            <div>
              <button type="button" class="cancel-button" :disabled="saving" @click="closeSettings">닫기</button>
              <button v-if="editable && !loadError" type="button" class="save-button" :disabled="loading || saving" @click="activeTab === 'account' ? contactForm?.requestSubmit() : saveSettings()"><Save :size="16" /> {{ saving ? "저장 중…" : "저장" }}</button>
            </div>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
  <ChangePasswordDialog v-if="passwordOpen" @close="passwordOpen = false" />
</template>

<style scoped>
[role="alert"] { color: #ac342b; }
.settings-dialog :disabled { opacity: .6; }
.role-row, .content-heading { overflow-wrap: anywhere; }
.settings-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 34px;
  background: rgb(15 29 52 / 34%);
  backdrop-filter: blur(10px) saturate(.85);
}

.settings-dialog {
  display: grid;
  width: min(1120px, calc(100vw - 68px));
  height: min(760px, calc(100vh - 68px));
  overflow: hidden;
  grid-template-rows: auto minmax(0, 1fr) auto;
  border: 1px solid rgb(255 255 255 / 70%);
  border-radius: 22px;
  background: #f7f9fc;
  box-shadow: 0 36px 100px rgb(9 23 45 / 35%);
}

.settings-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  padding: 25px 28px 21px;
  border-bottom: 1px solid #e0e6ef;
  background: #fff;
}

.settings-header span {
  color: #1769e0;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: .11em;
  text-transform: uppercase;
}

.settings-header h2 { margin: 3px 0 0; color: #10203d; font-size: 26px; letter-spacing: -.04em; }
.settings-header p { margin: 5px 0 0; color: #778399; font-size: 11px; }

.close-button {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  padding: 0;
  border: 1px solid #dfe5ed;
  border-radius: 11px;
  color: #56647a;
  background: #fff;
}

.close-button:hover { color: #1769e0; background: #f2f7ff; }

.settings-body { display: grid; min-height: 0; grid-template-columns: 250px minmax(0, 1fr); }

.settings-navigation {
  display: flex;
  min-height: 0;
  flex-direction: column;
  gap: 6px;
  padding: 20px 14px;
  border-right: 1px solid #e1e7ef;
  background: #f2f5f9;
}

.settings-navigation > button {
  display: grid;
  min-height: 58px;
  grid-template-columns: 36px minmax(0, 1fr);
  align-items: center;
  gap: 9px;
  padding: 8px 10px;
  border: 0;
  border-radius: 11px;
  color: #5c687b;
  background: transparent;
  text-align: left;
}

.settings-navigation > button:hover { background: rgb(255 255 255 / 70%); }
.settings-navigation > button.active { color: #1459bb; background: #fff; box-shadow: 0 5px 16px rgb(20 66 125 / 7%); }

.navigation-icon,
.heading-icon,
.row-icon,
.integration-icon {
  display: grid;
  place-items: center;
  border-radius: 9px;
  color: #38679f;
  background: #e7f0fc;
}

.navigation-icon { width: 36px; height: 36px; }
.settings-navigation strong,
.settings-navigation small { display: block; }
.settings-navigation strong { font-size: 11px; font-weight: 760; }
.settings-navigation small { margin-top: 3px; color: #8c97a8; font-size: 9px; }

.settings-note {
  margin-top: auto;
  padding: 13px;
  border: 1px solid #d8e2f0;
  border-radius: 12px;
  color: #426387;
  background: #edf4fc;
}

.settings-note strong { margin-top: 8px; color: #294d79; font-size: 10px; }
.settings-note p { margin: 4px 0 0; color: #6f86a1; font-size: 9px; line-height: 1.5; }

.settings-content { min-width: 0; overflow-y: auto; padding: 25px 28px 30px; }
.content-heading { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.heading-icon { width: 42px; height: 42px; color: #1769e0; background: #edf4ff; }
.content-heading h3 { margin: 0; color: #14233f; font-size: 20px; letter-spacing: -.025em; }
.content-heading p { margin: 4px 0 0; color: #808b9c; font-size: 10px; }

.settings-card {
  margin-bottom: 13px;
  padding: 18px;
  border: 1px solid #e0e6ed;
  border-radius: 14px;
  background: #fff;
}

.card-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; margin-bottom: 15px; }
h4 { margin: 0; color: #22304a; font-size: 13px; }
.card-heading p,
.compact-card p,
.toggle-row p { margin: 4px 0 0; color: #8490a2; font-size: 10px; }

.field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.field-grid label { display: grid; gap: 7px; }
.field-grid label.full-field { grid-column: 1 / -1; }
.field-grid label span { color: #657187; font-size: 10px; font-weight: 700; }
.field-grid input {
  min-height: 43px;
  padding: 0 12px;
  border: 1px solid #dce3ec;
  border-radius: 9px;
  color: #23324e;
  background: #fbfcfe;
  font: inherit;
}

.choice-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.choice-grid button {
  display: flex;
  min-height: 70px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px;
  border: 1px solid #dde4ed;
  border-radius: 11px;
  color: #34425a;
  background: #fbfcfe;
  text-align: left;
}
.choice-grid button.selected { border-color: #8eb6ee; color: #155bbc; background: #f0f6ff; }
.choice-grid strong,
.choice-grid small { display: block; }
.choice-grid strong { font-size: 11px; }
.choice-grid small { margin-top: 4px; color: #8490a2; font-size: 9px; line-height: 1.45; }

.compact-card,
.toggle-row { display: flex; align-items: center; justify-content: space-between; gap: 18px; }
.switch {
  position: relative;
  width: 42px;
  height: 24px;
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: #c9d1dc;
  transition: background 160ms ease;
}
.switch span { position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; box-shadow: 0 2px 5px rgb(20 40 70 / 25%); transition: transform 160ms ease; }
.switch.on { background: #1769e0; }
.switch.on span { transform: translateX(18px); }

.automation-list { padding: 0 18px; }
.toggle-row { min-height: 76px; border-bottom: 1px solid #e8ecf1; }
.toggle-row:last-child { border-bottom: 0; }
.row-icon { width: 38px; height: 38px; flex: 0 0 auto; }
.toggle-row > div { min-width: 0; flex: 1; }

.channel-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
.channel-grid button { display: flex; min-height: 42px; align-items: center; justify-content: space-between; padding: 0 12px; border: 1px solid #dce3eb; border-radius: 9px; color: #5f6c80; background: #fbfcfe; font-size: 11px; }
.channel-grid button.selected { border-color: #95baf0; color: #155bbc; background: #eff6ff; }
.channel-grid button > span { display: inline-flex; align-items: center; gap: 7px; }

.account-actions { display: flex; align-items: center; justify-content: space-between; gap: 18px; }
.account-actions > div { display: flex; min-width: 0; align-items: center; gap: 11px; }
.account-actions p { margin: 4px 0 0; color: #8490a2; font-size: 10px; }
.account-actions > button { min-height: 36px; padding: 0 11px; border: 1px solid #dce3eb; border-radius: 8px; color: #516077; background: #fff; font-size: 10px; font-weight: 700; }

.role-list { padding-block: 4px; }
.role-row { display: grid; min-height: 65px; grid-template-columns: 10px minmax(0, 1fr) auto; align-items: center; gap: 11px; border-bottom: 1px solid #e8ecf1; }
.role-row:last-child { border-bottom: 0; }
.role-dot { width: 9px; height: 9px; border-radius: 50%; background: #1769e0; }
.role-dot[data-tone="blue"] { background: #5e91d6; }
.role-dot[data-tone="green"] { background: #27a06f; }
.role-dot[data-tone="amber"] { background: #d69a2f; }
.role-row strong,
.role-row small { display: block; }
.role-row strong { color: #2c3a53; font-size: 11px; }
.role-row small { margin-top: 3px; color: #8a95a6; font-size: 9px; }
.role-row button,
.secondary-action { min-height: 34px; padding: 0 11px; border: 1px solid #dce3eb; border-radius: 8px; color: #516077; background: #fff; font-size: 10px; font-weight: 700; }
.secondary-action { display: inline-flex; align-items: center; gap: 7px; }

.integration-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.integration-card { display: grid; min-height: 154px; grid-template-columns: 40px minmax(0, 1fr); gap: 10px; padding: 16px; border: 1px solid #e0e6ee; border-radius: 14px; background: #fff; }
.integration-icon { width: 40px; height: 40px; }
.integration-card h4 { margin-top: 2px; }
.integration-card p { margin: 5px 0 0; color: #8691a2; font-size: 9px; line-height: 1.45; }
.connection-status { align-self: end; color: #a17225; font-size: 9px; font-weight: 750; }
.integration-card button { align-self: end; justify-self: end; min-height: 32px; padding: 0 10px; border: 1px solid #dce3eb; border-radius: 8px; color: #506078; background: #fff; font-size: 9px; font-weight: 700; }

.plan-card { margin-bottom: 13px; padding: 22px; border-radius: 15px; color: #fff; background: #163a71; }
.plan-card > span { color: #afc9ed; font-size: 9px; font-weight: 700; }
.plan-card > strong { display: block; margin-top: 6px; font-size: 21px; }
.plan-card > p { margin: 6px 0 18px; color: #c8d8ee; font-size: 10px; }
.plan-card > div { display: flex; gap: 30px; padding-top: 14px; border-top: 1px solid rgb(255 255 255 / 18%); }
.plan-card > div span { color: #b9cbe4; font-size: 9px; }
.plan-card b { display: block; margin-top: 4px; color: #fff; font-size: 12px; }
.system-list { padding-block: 4px; }
.system-list button { display: flex; width: 100%; min-height: 66px; align-items: center; justify-content: space-between; padding: 0; border: 0; border-bottom: 1px solid #e8ecf1; color: #7d899b; background: transparent; text-align: left; }
.system-list button:last-child { border-bottom: 0; }
.system-list strong,
.system-list small { display: block; }
.system-list strong { color: #2f3d55; font-size: 11px; }
.system-list small { margin-top: 4px; color: #8d97a7; font-size: 9px; }

.settings-footer { display: flex; min-height: 72px; align-items: center; justify-content: space-between; gap: 18px; padding: 13px 22px 13px 28px; border-top: 1px solid #dfe5ed; background: #fff; }
.settings-footer > div { display: flex; gap: 8px; }
.footer-hint { color: #8994a5; font-size: 9px; }
.saved-notice { display: inline-flex; align-items: center; gap: 7px; color: #26714f; font-size: 10px; font-weight: 700; }
.cancel-button,
.save-button { display: inline-flex; min-height: 42px; align-items: center; justify-content: center; gap: 7px; padding: 0 15px; border-radius: 9px; font-size: 11px; font-weight: 750; }
.cancel-button { border: 1px solid #dce3eb; color: #526178; background: #fff; }
.save-button { border: 1px solid #1769e0; color: #fff; background: #1769e0; }
.save-button:hover { background: #125bbf; }

.settings-panel-enter-active,
.settings-panel-leave-active { transition: opacity 180ms ease; }
.settings-panel-enter-active .settings-dialog,
.settings-panel-leave-active .settings-dialog { transition: transform 180ms ease, opacity 180ms ease; }
.settings-panel-enter-from,
.settings-panel-leave-to { opacity: 0; }
.settings-panel-enter-from .settings-dialog,
.settings-panel-leave-to .settings-dialog { opacity: 0; transform: translateY(14px) scale(.985); }
.notice-enter-active,
.notice-leave-active { transition: opacity 120ms ease; }
.notice-enter-from,
.notice-leave-to { opacity: 0; }

@media (max-width: 760px) {
  .settings-backdrop { padding: 10px; }
  .settings-dialog { width: calc(100vw - 20px); height: calc(100vh - 20px); border-radius: 16px; }
  .settings-header { padding: 18px; }
  .settings-body { grid-template-columns: 1fr; }
  .settings-navigation { flex-direction: row; overflow-x: auto; padding: 10px; border-right: 0; border-bottom: 1px solid #e1e7ef; }
  .settings-navigation > button { min-width: max-content; grid-template-columns: 32px auto; }
  .settings-note { display: none; }
  .settings-content { padding: 19px 16px 24px; }
  .field-grid,
  .choice-grid,
  .integration-grid { grid-template-columns: 1fr; }
  .settings-footer { padding: 11px 14px; }
  .footer-hint,
  .saved-notice { display: none; }
  .settings-footer > div { width: 100%; }
  .cancel-button,
  .save-button { flex: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .settings-panel-enter-active,
  .settings-panel-leave-active,
  .settings-panel-enter-active .settings-dialog,
  .settings-panel-leave-active .settings-dialog,
  .switch,
  .switch span { transition: none; }
}
</style>
