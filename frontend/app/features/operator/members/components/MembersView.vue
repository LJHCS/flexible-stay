<script setup lang="ts">
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import type { OperatorWorkspaceAdapter } from "~/adapters/operator/workspace-adapter";
import type {
  InviteWorkspaceMemberInput,
  WorkspaceMember,
} from "../types";
import type { WorkspaceRole } from "~/types/workspace";

const config = useRuntimeConfig();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $workspaceAdapter } = useNuxtApp() as unknown as {
  $workspaceAdapter?: OperatorWorkspaceAdapter;
};
const isApiMode = computed(() => String(config.public.dataMode) === "api");
const members = ref<WorkspaceMember[]>([]);
const inviteOpen = ref(false);
const inviteError = ref("");
const loadError = ref("");
const isLoading = ref(false);
const isInviting = ref(false);
const invite = reactive<InviteWorkspaceMemberInput>({
  email: "",
  role: "STAFF",
});

const roleLabels: Record<WorkspaceRole, string> = {
  OWNER: "소유자",
  ADMIN: "관리자",
  MANAGER: "매니저",
  STAFF: "스태프",
  VIEWER: "조회 전용",
};

const statusLabels = {
  ACTIVE: "활성",
  INVITED: "초대 대기",
  SUSPENDED: "중지",
} as const;

const visibleMembers = computed(() => members.value);

const formatLastActive = (value: string | null) => {
  if (!value) return "아직 접속하지 않음";
  return new Intl.DateTimeFormat("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

const loadMembers = async () => {
  if (!$workspaceAdapter) {
    loadError.value = "멤버 데이터 연결을 초기화하지 못했습니다.";
    return;
  }
  isLoading.value = true;
  loadError.value = "";
  try {
    members.value = [...(await $workspaceAdapter.listMembers(workspaceSlug.value))];
  } catch (error) {
    loadError.value =
      error instanceof Error ? error.message : "멤버 목록을 불러오지 못했습니다.";
    members.value = [];
  } finally {
    isLoading.value = false;
  }
};

const submitInvite = async () => {
  if (!$workspaceAdapter || isInviting.value) return;
  inviteError.value = "";
  const email = invite.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    inviteError.value = "올바른 이메일 주소를 입력해 주세요.";
    return;
  }
  if (members.value.some((member) => member.email.toLowerCase() === email)) {
    inviteError.value = "이미 멤버이거나 초대된 이메일입니다.";
    return;
  }

  isInviting.value = true;
  try {
    const created = await $workspaceAdapter.inviteMember(workspaceSlug.value, {
      email,
      role: invite.role,
    });
    members.value = [...members.value, created];
    invite.email = "";
    invite.role = "STAFF";
    inviteOpen.value = false;
  } catch (error) {
    inviteError.value =
      error instanceof Error ? error.message : "멤버 초대를 생성하지 못했습니다.";
  } finally {
    isInviting.value = false;
  }
};

onMounted(() => {
  void loadMembers();
});

watch(workspaceSlug, () => {
  void loadMembers();
});
</script>

<template>
  <div class="members-page">
    <header class="page-head">
      <div>
        <p class="eyebrow">Workspace members</p>
        <h1>멤버와 권한</h1>
        <p>함께 운영하는 멤버를 초대하고 워크스페이스 역할을 확인합니다.</p>
      </div>
      <button type="button" :disabled="isLoading" @click="inviteOpen = !inviteOpen">
        {{ inviteOpen ? "초대 닫기" : "멤버 초대" }}
      </button>
    </header>

    <section class="api-notice" role="status">
      <strong>{{ isApiMode ? "API 연결" : "Mock 멤버 데이터" }}</strong>
      <span>{{ isApiMode ? "워크스페이스 멤버 목록과 초대 상태를 서버에서 조회합니다." : "초대 상태는 Mock 어댑터 메모리에 유지됩니다." }}</span>
    </section>

    <form v-if="inviteOpen" class="invite-card" @submit.prevent="submitInvite">
      <div>
        <h2>새 멤버 초대</h2>
        <p>초대 대상은 워크스페이스 멤버십에 초대 대기 상태로 등록됩니다.</p>
      </div>
      <label>
        <span>이메일</span>
        <input v-model="invite.email" type="email" placeholder="member@example.com" />
      </label>
      <label>
        <span>역할</span>
        <select v-model="invite.role">
          <option value="ADMIN">관리자</option>
          <option value="MANAGER">매니저</option>
          <option value="STAFF">스태프</option>
          <option value="VIEWER">조회 전용</option>
        </select>
      </label>
      <button type="submit" :disabled="isInviting">{{ isInviting ? "초대 중..." : "초대 추가" }}</button>
      <p v-if="inviteError" class="error" role="alert">{{ inviteError }}</p>
    </form>

    <section class="member-card" aria-labelledby="member-list-title">
      <div class="card-head">
        <div>
          <h2 id="member-list-title">현재 멤버</h2>
          <p>{{ isApiMode ? `현재 세션에서 확인 가능한 멤버 ${visibleMembers.length}명` : `소유자 1명을 포함해 ${visibleMembers.length}명이 등록되어 있습니다.` }}</p>
        </div>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr><th>멤버</th><th>역할</th><th>상태</th><th>최근 활동</th></tr>
          </thead>
          <tbody>
            <tr v-for="member in visibleMembers" :key="member.id">
              <td>
                <span class="avatar" aria-hidden="true">{{ member.name.slice(0, 1) }}</span>
                <span><strong>{{ member.name }}</strong><small>{{ member.email }}</small></span>
              </td>
              <td><span class="role">{{ roleLabels[member.role] }}</span></td>
              <td><span class="status" :class="member.status.toLowerCase()">{{ statusLabels[member.status] }}</span></td>
              <td>{{ formatLastActive(member.lastActiveAt) }}</td>
            </tr>
            <tr v-if="!isLoading && visibleMembers.length === 0">
              <td colspan="4">표시할 멤버가 없습니다.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <p v-if="loadError" class="error" role="alert">{{ loadError }}</p>
  </div>
</template>

<style scoped>
.members-page { display: grid; gap: 22px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.eyebrow { margin: 0 0 8px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
.page-head p:last-child, .card-head p, .invite-card > div p { margin: 8px 0 0; color: #71807b; font-size: 11px; }
.page-head > button, .invite-card > button { min-height: 42px; padding: 0 16px; border: 0; border-radius: 11px; background: #176b5b; color: #fff; font: inherit; font-size: 11px; font-weight: 850; cursor: pointer; }
.page-head > button:disabled { background: #c7d0cd; cursor: not-allowed; }
.api-notice { display: flex; flex-wrap: wrap; gap: 7px 12px; padding: 14px 16px; border: 1px solid #cfe0da; border-radius: 13px; background: #f0f8f5; color: #41645a; font-size: 10px; }
.api-notice strong { color: #176b5b; }
.invite-card { display: grid; grid-template-columns: minmax(180px, 1fr) minmax(190px, 1.5fr) 160px auto; gap: 14px; align-items: end; padding: 20px; border: 1px solid #cfe1db; border-radius: 15px; background: #f4fbf8; }
.invite-card h2, .card-head h2 { margin: 0; font-size: 16px; }
.invite-card label { display: grid; gap: 7px; }
.invite-card label span { font-size: 10px; font-weight: 800; }
input, select { min-height: 40px; box-sizing: border-box; padding: 0 11px; border: 1px solid #d4dfdb; border-radius: 9px; background: #fff; font: inherit; font-size: 11px; }
.error { grid-column: 2 / -1; margin: 0; color: #af4b45; font-size: 10px; }
.member-card { overflow: hidden; border: 1px solid #dde5e2; border-radius: 16px; background: #fff; }
.card-head { padding: 20px 22px; border-bottom: 1px solid #e8eeec; }
.table-scroll { overflow-x: auto; }
table { width: 100%; min-width: 650px; border-collapse: collapse; }
th, td { padding: 15px 20px; border-bottom: 1px solid #edf1ef; text-align: left; color: #55625e; font-size: 10px; }
th { color: #7c8985; font-size: 9px; letter-spacing: .06em; text-transform: uppercase; }
td:first-child { display: flex; align-items: center; gap: 10px; }
.avatar { display: grid; width: 34px; height: 34px; flex: 0 0 auto; place-items: center; border-radius: 50%; background: #e9f3ef; color: #176b5b; font-weight: 850; }
td:first-child > span:last-child { display: grid; gap: 3px; }
td strong { color: #26332f; font-size: 11px; }
td small { color: #7c8985; }
.role { font-weight: 750; }
.status { display: inline-flex; padding: 5px 8px; border-radius: 99px; background: #e7f4ef; color: #176b5b; font-size: 9px; font-weight: 800; }
.status.invited { background: #fff1df; color: #995c27; }
.status.suspended { background: #f5e8e7; color: #9b4841; }
@media (max-width: 900px) { .invite-card { grid-template-columns: 1fr 1fr; } .invite-card > div { grid-column: 1 / -1; } .error { grid-column: 1 / -1; } }
@media (max-width: 600px) { .page-head { align-items: flex-start; } .invite-card { grid-template-columns: 1fr; } .invite-card > div, .error { grid-column: auto; } }
</style>

