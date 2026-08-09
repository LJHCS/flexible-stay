<script setup lang="ts">
import { mockWorkspaceMembers } from "../mocks/members.mock";
import type {
  InviteWorkspaceMemberInput,
  WorkspaceMember,
} from "../types";
import type { WorkspaceRole } from "~/types/workspace";

const config = useRuntimeConfig();
const route = useRoute();
const identity = useIdentity();
const isApiMode = computed(() => String(config.public.authMode) === "api");
const workspaceSlug = computed(() => {
  const value = Array.isArray(route.params.workspaceSlug)
    ? route.params.workspaceSlug[0]
    : route.params.workspaceSlug;
  return typeof value === "string" ? value : "";
});
const members = ref<WorkspaceMember[]>(mockWorkspaceMembers.map((member) => ({ ...member })));
const inviteOpen = ref(false);
const inviteError = ref("");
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

const apiMember = computed<WorkspaceMember | null>(() => {
  const user = identity.user.value;
  const membership = identity.workspaceMemberships.value.find(
    ({ workspace }) => workspace.slug === workspaceSlug.value,
  );
  if (!user || !membership) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: membership.role,
    status: "ACTIVE",
    lastActiveAt: null,
  };
});
const visibleMembers = computed(() =>
  isApiMode.value ? (apiMember.value ? [apiMember.value] : []) : members.value,
);

const formatLastActive = (value: string | null) => {
  if (isApiMode.value) return "활동 정보 API 없음";
  if (!value) return "아직 접속하지 않음";
  return new Intl.DateTimeFormat("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

const submitInvite = () => {
  if (isApiMode.value) return;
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

  members.value.push({
    id: `member-${members.value.length + 1}`,
    name: "초대 대기",
    email,
    role: invite.role,
    status: "INVITED",
    lastActiveAt: null,
  });
  invite.email = "";
  invite.role = "STAFF";
  inviteOpen.value = false;
};
</script>

<template>
  <div class="members-page">
    <header class="page-head">
      <div>
        <p class="eyebrow">Workspace members</p>
        <h1>멤버와 권한</h1>
        <p>함께 운영하는 멤버를 초대하고 워크스페이스 역할을 확인합니다.</p>
      </div>
      <button type="button" :disabled="isApiMode" @click="inviteOpen = !inviteOpen">
        {{ isApiMode ? "초대 API 미지원" : inviteOpen ? "초대 닫기" : "멤버 초대" }}
      </button>
    </header>

    <section v-if="isApiMode" class="api-notice" role="status">
      <strong>현재 로그인한 멤버만 표시합니다.</strong>
      <span>백엔드에 워크스페이스 멤버 목록·초대·역할 변경 endpoint가 없어 가상의 멤버를 대신 보여주지 않습니다.</span>
    </section>

    <form v-if="inviteOpen && !isApiMode" class="invite-card" @submit.prevent="submitInvite">
      <div>
        <h2>새 멤버 초대</h2>
        <p>초대 메일 발송은 API 연결 후 동작합니다.</p>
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
      <button type="submit">초대 추가</button>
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
          </tbody>
        </table>
      </div>
    </section>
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

