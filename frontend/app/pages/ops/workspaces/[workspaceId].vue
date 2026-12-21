<script setup lang="ts">
import type { OpsAdapter } from "~/adapters/ops/mock-ops-adapter";
const { $opsAdapter } = useNuxtApp() as unknown as { $opsAdapter: OpsAdapter };
import type { ManagedWorkspaceStatus } from "~/features/ops/workspace-management/types";
import { opsRoutes } from "~/routes/ops-routes";

definePageMeta({ layout: "ops", middleware: ["ops-auth"] });

const route = useRoute();
const workspaceId = String(route.params.workspaceId);
const { error, pending, data: workspace } = await useAsyncData(`ops-workspace-${workspaceId}`, () =>
  $opsAdapter.getWorkspace(workspaceId), { server: false });
useHead({ title: computed(() => `${workspace.value?.name ?? "워크스페이스"} | Flexible Stay Ops`) });

const statusLabel: Record<ManagedWorkspaceStatus, string> = {
  ACTIVE: "활성",
  ONBOARDING: "온보딩",
  PAUSED: "일시 중지",
  REVIEW_REQUIRED: "확인 필요",
};
const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
</script>

<template>
  <section class="ops-page">
    <p v-if="pending" role="status">불러오는 중입니다.</p>
    <p v-else-if="error" role="alert">조회하지 못했습니다. 내부 운영 권한과 연결을 확인해 주세요.</p>
    <template v-else>
    <NuxtLink :to="opsRoutes.workspaces" class="ops-back">← 워크스페이스 목록</NuxtLink>
    <template v-if="workspace">
      <header class="ops-page-heading">
        <div><h1>{{ workspace.name }}</h1><p>{{ workspace.slug }} · {{ workspace.id }}</p></div>
        <span class="ops-badge" :data-tone="workspace.status === 'ACTIVE' ? 'success' : 'warning'">{{ statusLabel[workspace.status] }}</span>
      </header>

      <div class="ops-grid">
        <article class="ops-card ops-metric"><span>공개·등록 숙소</span><strong>{{ workspace.listingCount }}</strong><small>이 워크스페이스 기준</small></article>
        <article class="ops-card ops-metric"><span>구성원</span><strong>{{ workspace.memberCount }}</strong><small>초대 포함</small></article>
        <article class="ops-card ops-metric"><span>운영 유형</span><strong class="text-metric">{{ workspace.kind === "BUSINESS" ? "회사" : "개인" }}</strong><small>B2B·B2C 공통 구조</small></article>
        <article class="ops-card ops-metric"><span>이용 상태</span><strong class="text-metric">{{ statusLabel[workspace.status] }}</strong><small>내부 운영 기준</small></article>
      </div>

      <div class="ops-detail-grid">
        <article class="ops-card ops-panel">
          <h2>워크스페이스 정보</h2>
          <dl class="ops-definition">
            <dt>소유자</dt><dd>{{ workspace.ownerName }}</dd>
            <dt>소유자 이메일</dt><dd>{{ workspace.ownerEmail }}</dd>
            <dt>가입일</dt><dd>{{ formatDateTime(workspace.createdAt) }}</dd>
            <dt>최근 활동</dt><dd>{{ formatDateTime(workspace.lastActivityAt) }}</dd>
          </dl>
        </article>
        <aside class="ops-card ops-panel">
          <h2>내부 관리</h2>
          <p class="helper">상태 변경 기능은 백엔드 권한 API 연결 후 활성화합니다.</p>
          <button class="ops-button secondary" type="button" disabled>이용 상태 변경</button>
        </aside>
      </div>
    </template>
    <div v-else class="ops-card ops-empty">워크스페이스를 찾을 수 없습니다.</div>
    </template>
  </section>
</template>

<style scoped>
.text-metric { font-size: 20px; }
.helper { margin: 0 0 16px; color: #72817c; font-size: 12px; line-height: 1.7; }
button:disabled { cursor: not-allowed; opacity: .55; }
</style>
