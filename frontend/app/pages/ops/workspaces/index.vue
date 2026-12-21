<script setup lang="ts">
import type { OpsAdapter } from "~/adapters/ops/mock-ops-adapter";
const { $opsAdapter } = useNuxtApp() as unknown as { $opsAdapter: OpsAdapter };
import type { ManagedWorkspaceStatus } from "~/features/ops/workspace-management/types";
import { opsRoutes } from "~/routes/ops-routes";

definePageMeta({ layout: "ops", middleware: ["ops-auth"] });
useHead({ title: "워크스페이스 관리 | Flexible Stay Ops" });

const { error, pending, data: workspaces } = await useAsyncData("ops-workspaces", () =>
  $opsAdapter.listWorkspaces(), { server: false });
const search = ref("");
const status = ref<ManagedWorkspaceStatus | "ALL">("ALL");
const filteredWorkspaces = computed(() => {
  const keyword = search.value.trim().toLocaleLowerCase("ko-KR");
  return (workspaces.value ?? []).filter((workspace) => {
    const matchesKeyword =
      !keyword ||
      workspace.name.toLocaleLowerCase("ko-KR").includes(keyword) ||
      workspace.ownerEmail.toLocaleLowerCase("ko-KR").includes(keyword);
    return matchesKeyword && (status.value === "ALL" || workspace.status === status.value);
  });
});

const statusLabel: Record<ManagedWorkspaceStatus, string> = {
  ACTIVE: "활성",
  ONBOARDING: "온보딩",
  PAUSED: "일시 중지",
  REVIEW_REQUIRED: "확인 필요",
};
const statusTone = (value: ManagedWorkspaceStatus) => {
  if (value === "ACTIVE") return "success";
  if (value === "REVIEW_REQUIRED") return "danger";
  return "warning";
};
const formatDate = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "short", day: "numeric" }).format(new Date(value));
</script>

<template>
  <section class="ops-page">
    <p v-if="pending" role="status">불러오는 중입니다.</p>
    <p v-else-if="error" role="alert">조회하지 못했습니다. 내부 운영 권한과 연결을 확인해 주세요.</p>
    <template v-else>
    <header class="ops-page-heading">
      <div><h1>워크스페이스 관리</h1><p>가입한 개인·회사 운영 계정과 서비스 이용 상태를 조회합니다.</p></div>
      <span class="ops-badge">총 {{ workspaces?.length ?? 0 }}개</span>
    </header>

    <div class="ops-card ops-toolbar">
      <input v-model="search" class="ops-input" type="search" placeholder="이름 또는 소유자 이메일 검색" />
      <select v-model="status" class="ops-select" aria-label="워크스페이스 상태">
        <option value="ALL">전체 상태</option>
        <option value="ACTIVE">활성</option>
        <option value="ONBOARDING">온보딩</option>
        <option value="PAUSED">일시 중지</option>
        <option value="REVIEW_REQUIRED">확인 필요</option>
      </select>
    </div>

    <div class="ops-card ops-table-wrap">
      <table class="ops-table">
        <thead><tr><th>워크스페이스</th><th>소유자</th><th>유형</th><th>숙소 / 구성원</th><th>상태</th><th>가입일</th></tr></thead>
        <tbody>
          <tr v-for="workspace in filteredWorkspaces" :key="workspace.id">
            <td><NuxtLink :to="opsRoutes.workspace(workspace.id)">{{ workspace.name }}</NuxtLink><br /><small>{{ workspace.slug }}</small></td>
            <td>{{ workspace.ownerName }}<br /><small>{{ workspace.ownerEmail }}</small></td>
            <td>{{ workspace.kind === "BUSINESS" ? "회사" : "개인" }}</td>
            <td>{{ workspace.listingCount }}개 / {{ workspace.memberCount }}명</td>
            <td><span class="ops-badge" :data-tone="statusTone(workspace.status)">{{ statusLabel[workspace.status] }}</span></td>
            <td>{{ formatDate(workspace.createdAt) }}</td>
          </tr>
          <tr v-if="filteredWorkspaces.length === 0"><td colspan="6" class="ops-empty">조건에 맞는 워크스페이스가 없습니다.</td></tr>
        </tbody>
      </table>
    </div>
    </template>
  </section>
</template>

<style scoped>
td small { color: #899792; font-size: 10px; }
</style>
