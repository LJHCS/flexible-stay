<script setup lang="ts">
import type { ReviewAdapter } from "~/adapters/ops/review-adapter";
import type { ListingReviewStatus } from "~/features/ops/listing-review/types";
import { opsRoutes } from "~/routes/ops-routes";

definePageMeta({ layout: "ops", middleware: ["ops-auth"] });
useHead({ title: "숙소 공개 심사 | Flexible Stay Ops" });

const { $opsAdapter } = useNuxtApp() as unknown as {
  $opsAdapter: ReviewAdapter;
};
const { data: reviews, error, refresh } = await useAsyncData("ops-listing-reviews", () => $opsAdapter.listListingReviews(), { server: false });
const status = ref<ListingReviewStatus | "ALL">("ALL");
const filteredReviews = computed(() => (reviews.value ?? []).filter(
  (review) => status.value === "ALL" || review.status === status.value,
));
const statusLabel: Record<ListingReviewStatus, string> = {
  PENDING: "접수",
  IN_REVIEW: "검토 중",
  APPROVED: "승인",
  CHANGES_REQUESTED: "수정 요청",
};
const tone = (value: ListingReviewStatus) => value === "APPROVED" ? "success" : value === "CHANGES_REQUESTED" ? "danger" : "warning";
const formatDate = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
</script>

<template>
  <section class="ops-page">
    <header class="ops-page-heading">
      <div><h1>숙소 공개 심사</h1><p>메인 예약 사이트에 노출하기 전 운영 정보와 공개 기준을 검토합니다.</p></div>
      <span class="ops-badge">대기 {{ reviews?.filter((item) => item.status === "PENDING" || item.status === "IN_REVIEW").length ?? 0 }}건</span>
    </header>
    <div class="ops-card ops-toolbar">
      <select v-model="status" class="ops-select" aria-label="심사 상태">
        <option value="ALL">전체 상태</option><option value="PENDING">접수</option><option value="IN_REVIEW">검토 중</option><option value="APPROVED">승인</option><option value="CHANGES_REQUESTED">수정 요청</option>
      </select>
    </div>
    <div class="ops-card ops-table-wrap">
      <div v-if="error" class="ops-empty" role="alert">
        심사 요청을 불러오지 못했습니다.
        <button type="button" class="ops-button" @click="refresh()">다시 시도</button>
      </div>
      <table class="ops-table">
        <thead><tr><th>숙소</th><th>워크스페이스</th><th>제출자</th><th>위험도</th><th>상태</th><th>접수일</th></tr></thead>
        <tbody>
          <tr v-for="review in filteredReviews" :key="review.id">
            <td><NuxtLink :to="opsRoutes.listingReview(review.id)">{{ review.listingName }}</NuxtLink><br /><small>{{ review.address }}</small></td>
            <td><NuxtLink :to="opsRoutes.workspace(review.workspaceId)">{{ review.workspaceName }}</NuxtLink></td>
            <td>{{ review.submittedBy }}</td>
            <td><span class="ops-badge" :data-tone="review.riskLevel === 'HIGH' ? 'danger' : review.riskLevel === 'MEDIUM' ? 'warning' : 'success'">{{ review.riskLevel }}</span></td>
            <td><span class="ops-badge" :data-tone="tone(review.status)">{{ statusLabel[review.status] }}</span></td>
            <td>{{ formatDate(review.submittedAt) }}</td>
          </tr>
          <tr v-if="filteredReviews.length === 0"><td colspan="6" class="ops-empty">조건에 맞는 심사 요청이 없습니다.</td></tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
td small { color: #899792; font-size: 10px; }
</style>
