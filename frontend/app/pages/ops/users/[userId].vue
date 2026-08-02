<script setup lang="ts">
import { mockOpsAdapter } from "~/adapters/ops/mock-ops-adapter";
import type { SupportUserStatus } from "~/features/ops/user-support/types";
import { opsRoutes } from "~/routes/ops-routes";

definePageMeta({ layout: "ops", middleware: ["ops-auth"] });

const route = useRoute();
const userId = String(route.params.userId);
const { data: user } = await useAsyncData(`ops-user-${userId}`, () => mockOpsAdapter.getUser(userId));
useHead({ title: computed(() => `${user.value?.name ?? "사용자"} | Flexible Stay Ops`) });

const statusLabel: Record<SupportUserStatus, string> = { ACTIVE: "활성", INVITED: "초대", BLOCKED: "차단" };
const formatDateTime = (value: string | null) => value
  ? new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
  : "기록 없음";
</script>

<template>
  <section class="ops-page">
    <NuxtLink :to="opsRoutes.users" class="ops-back">← 사용자 목록</NuxtLink>
    <template v-if="user">
      <header class="ops-page-heading">
        <div><h1>{{ user.name }}</h1><p>{{ user.email }} · {{ user.id }}</p></div>
        <span class="ops-badge" :data-tone="user.status === 'ACTIVE' ? 'success' : user.status === 'BLOCKED' ? 'danger' : 'warning'">{{ statusLabel[user.status] }}</span>
      </header>
      <div class="ops-detail-grid">
        <article class="ops-card ops-panel">
          <h2>계정 정보</h2>
          <dl class="ops-definition">
            <dt>이메일</dt><dd>{{ user.email }}</dd>
            <dt>휴대전화</dt><dd>{{ user.phone ?? "미등록" }}</dd>
            <dt>접근 포털</dt><dd>{{ user.portalAccess.join(" · ") }}</dd>
            <dt>워크스페이스</dt><dd>{{ user.workspaceCount }}개</dd>
            <dt>가입일</dt><dd>{{ formatDateTime(user.createdAt) }}</dd>
            <dt>최근 접속</dt><dd>{{ formatDateTime(user.lastSeenAt) }}</dd>
          </dl>
        </article>
        <aside class="ops-card ops-panel">
          <h2>지원 현황</h2>
          <p class="ticket-count">{{ user.openTicketCount }}<small>열린 요청</small></p>
          <p class="helper">상담 이력과 계정 제어 기능은 고객 지원 API 연결 후 제공됩니다.</p>
          <button class="ops-button secondary" type="button" disabled>지원 이력 열기</button>
        </aside>
      </div>
    </template>
    <div v-else class="ops-card ops-empty">사용자를 찾을 수 없습니다.</div>
  </section>
</template>

<style scoped>
.ticket-count { display: flex; align-items: baseline; gap: 8px; margin: 0 0 15px; color: #176b5b; font-size: 32px; font-weight: 850; }
.ticket-count small, .helper { color: #74847e; font-size: 12px; font-weight: 500; }
.helper { margin: 0 0 16px; line-height: 1.7; }
button:disabled { cursor: not-allowed; opacity: .55; }
</style>
