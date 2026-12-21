<script setup lang="ts">
import type { OpsAdapter } from "~/adapters/ops/mock-ops-adapter";
const { $opsAdapter } = useNuxtApp() as unknown as { $opsAdapter: OpsAdapter };
import type { SupportUserStatus } from "~/features/ops/user-support/types";
import { opsRoutes } from "~/routes/ops-routes";

definePageMeta({ layout: "ops", middleware: ["ops-auth"] });
useHead({ title: "사용자 지원 | Flexible Stay Ops" });

const { error, pending, data: users } = await useAsyncData("ops-users", () => $opsAdapter.listUsers(), { server: false });
const search = ref("");
const status = ref<SupportUserStatus | "ALL">("ALL");
const filteredUsers = computed(() => {
  const keyword = search.value.trim().toLocaleLowerCase("ko-KR");
  return (users.value ?? []).filter((user) => {
    const matchesKeyword = !keyword || `${user.name} ${user.email}`.toLocaleLowerCase("ko-KR").includes(keyword);
    return matchesKeyword && (status.value === "ALL" || user.status === status.value);
  });
});
const statusLabel: Record<SupportUserStatus, string> = { ACTIVE: "활성", INVITED: "초대", BLOCKED: "차단" };
const tone = (value: SupportUserStatus) => value === "ACTIVE" ? "success" : value === "BLOCKED" ? "danger" : "warning";
const formatLastSeen = (value: string | null) => value
  ? new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value))
  : "접속 전";
</script>

<template>
  <section class="ops-page">
    <p v-if="pending" role="status">불러오는 중입니다.</p>
    <p v-else-if="error" role="alert">조회하지 못했습니다. 내부 운영 권한과 연결을 확인해 주세요.</p>
    <template v-else>
    <header class="ops-page-heading">
      <div><h1>사용자 지원</h1><p>일반회원과 운영자 계정을 검색하고 지원 상태를 확인합니다.</p></div>
      <span class="ops-badge">총 {{ users?.length ?? 0 }}명</span>
    </header>
    <div class="ops-card ops-toolbar">
      <input v-model="search" class="ops-input" type="search" placeholder="이름 또는 이메일 검색" />
      <select v-model="status" class="ops-select" aria-label="사용자 상태">
        <option value="ALL">전체 상태</option><option value="ACTIVE">활성</option><option value="INVITED">초대</option><option value="BLOCKED">차단</option>
      </select>
    </div>
    <div class="ops-card ops-table-wrap">
      <table class="ops-table">
        <thead><tr><th>사용자</th><th>접근 포털</th><th>워크스페이스</th><th>상태</th><th>최근 접속</th></tr></thead>
        <tbody>
          <tr v-for="user in filteredUsers" :key="user.id">
            <td><NuxtLink :to="opsRoutes.user(user.id)">{{ user.name }}</NuxtLink><br /><small>{{ user.email }}</small></td>
            <td>{{ user.portalAccess.join(" · ") }}</td>
            <td>{{ user.workspaceCount }}개</td>
            <td><span class="ops-badge" :data-tone="tone(user.status)">{{ statusLabel[user.status] }}</span></td>
            <td>{{ formatLastSeen(user.lastSeenAt) }}</td>
          </tr>
          <tr v-if="filteredUsers.length === 0"><td colspan="5" class="ops-empty">조건에 맞는 사용자가 없습니다.</td></tr>
        </tbody>
      </table>
    </div>
    </template>
  </section>
</template>

<style scoped>
td small { color: #899792; font-size: 10px; }
</style>
