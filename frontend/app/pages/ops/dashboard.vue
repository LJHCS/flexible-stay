<script setup lang="ts">
import { listingReviewRequests } from "~/features/ops/listing-review/mocks/listing-reviews.mock";
import { managedWorkspaces } from "~/features/ops/workspace-management/mocks/workspaces.mock";
import { supportUsers } from "~/features/ops/user-support/mocks/users.mock";
import { opsRoutes } from "~/routes/ops-routes";

definePageMeta({ layout: "ops", middleware: ["ops-auth"] });
useHead({ title: "서비스 운영 현황 | Flexible Stay Ops" });

const pendingReviews = listingReviewRequests.filter(
  (review) => review.status === "PENDING" || review.status === "IN_REVIEW",
);
const workspacesNeedingAttention = managedWorkspaces.filter(
  (workspace) => workspace.status === "REVIEW_REQUIRED",
);
const openTickets = supportUsers.reduce(
  (total, user) => total + user.openTicketCount,
  0,
);

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
</script>

<template>
  <section class="ops-page">
    <header class="ops-page-heading">
      <div>
        <h1>서비스 운영 현황</h1>
        <p>고객 운영 상태와 내부 처리 대기 항목을 한곳에서 확인합니다.</p>
      </div>
    </header>

    <div class="ops-grid">
      <article class="ops-card ops-metric">
        <span>전체 워크스페이스</span>
        <strong>{{ managedWorkspaces.length }}</strong>
        <small>활성 {{ managedWorkspaces.filter((item) => item.status === "ACTIVE").length }}개</small>
      </article>
      <article class="ops-card ops-metric">
        <span>심사 처리 대기</span>
        <strong>{{ pendingReviews.length }}</strong>
        <small>신규 공개 요청 포함</small>
      </article>
      <article class="ops-card ops-metric">
        <span>확인 필요 워크스페이스</span>
        <strong>{{ workspacesNeedingAttention.length }}</strong>
        <small>사업자·운영 정보 확인</small>
      </article>
      <article class="ops-card ops-metric">
        <span>열린 지원 요청</span>
        <strong>{{ openTickets }}</strong>
        <small>담당자 배정 필요</small>
      </article>
    </div>

    <div class="ops-detail-grid">
      <article class="ops-card ops-panel">
        <div class="panel-heading">
          <h2>최근 숙소 공개 심사</h2>
          <NuxtLink :to="opsRoutes.listingReviews">전체 보기</NuxtLink>
        </div>
        <div class="ops-table-wrap">
          <table class="ops-table">
            <thead><tr><th>숙소</th><th>워크스페이스</th><th>상태</th><th>접수</th></tr></thead>
            <tbody>
              <tr v-for="review in listingReviewRequests.slice(0, 3)" :key="review.id">
                <td><NuxtLink :to="opsRoutes.listingReview(review.id)">{{ review.listingName }}</NuxtLink></td>
                <td>{{ review.workspaceName }}</td>
                <td><span class="ops-badge">{{ review.status }}</span></td>
                <td>{{ formatDateTime(review.submittedAt) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>

      <aside class="ops-card ops-panel">
        <h2>빠른 이동</h2>
        <div class="quick-links">
          <NuxtLink :to="opsRoutes.workspaces">고객 워크스페이스 조회 <span>→</span></NuxtLink>
          <NuxtLink :to="opsRoutes.users">사용자·지원 이력 조회 <span>→</span></NuxtLink>
          <NuxtLink :to="opsRoutes.listingReviews">공개 심사 처리 <span>→</span></NuxtLink>
        </div>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.panel-heading a { color: #176b5b; font-size: 12px; font-weight: 750; text-decoration: none; }
.quick-links { display: grid; gap: 8px; }
.quick-links a { display: flex; justify-content: space-between; padding: 12px; border: 1px solid #e1e8e5; border-radius: 9px; color: #3c514a; font-size: 12px; text-decoration: none; }
.quick-links a:hover { border-color: #82aa9f; background: #f7fbf9; color: #176b5b; }
</style>
