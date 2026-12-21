<script setup lang="ts">
import type { ReviewAdapter } from "~/adapters/ops/review-adapter";
import type {
  ListingReviewDecision,
  ListingReviewStatus,
} from "~/features/ops/listing-review/types";
import { opsRoutes } from "~/routes/ops-routes";

definePageMeta({ layout: "ops", middleware: ["ops-auth"] });

const route = useRoute();
const requestId = String(route.params.requestId);
const { $opsAdapter } = useNuxtApp() as unknown as {
  $opsAdapter: ReviewAdapter;
};
const { data: review } = await useAsyncData(`ops-listing-review-${requestId}`, () =>
  $opsAdapter.getListingReview(requestId), { server: false },
);
useHead({ title: computed(() => `${review.value?.listingName ?? "숙소 심사"} | Flexible Stay Ops`) });

const note = ref(review.value?.reviewerNote ?? "");
const isSaving = ref(false);
const feedback = ref("");
const statusLabel: Record<ListingReviewStatus, string> = {
  PENDING: "접수",
  IN_REVIEW: "검토 중",
  APPROVED: "승인",
  CHANGES_REQUESTED: "수정 요청",
};
const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

const decide = async (status: ListingReviewDecision["status"]) => {
  if (status === "CHANGES_REQUESTED" && !note.value.trim()) {
    feedback.value = "수정 요청 사유를 입력해 주세요.";
    return;
  }
  isSaving.value = true;
  feedback.value = "";
  try {
    review.value = await $opsAdapter.decideListingReview(requestId, {
      status,
      note: note.value.trim() || "공개 기준 검토를 완료했습니다.",
    });
    feedback.value = status === "APPROVED" ? "숙소 공개를 승인했습니다." : "수정 요청을 전달했습니다.";
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : "심사 결과를 저장하지 못했습니다.";
  } finally {
    isSaving.value = false;
  }
};
</script>

<template>
  <section class="ops-page">
    <NuxtLink :to="opsRoutes.listingReviews" class="ops-back">← 심사 요청 목록</NuxtLink>
    <template v-if="review">
      <header class="ops-page-heading">
        <div><h1>{{ review.listingName }}</h1><p>{{ review.workspaceName }} · {{ review.id }}</p></div>
        <span class="ops-badge" :data-tone="review.status === 'APPROVED' ? 'success' : review.status === 'CHANGES_REQUESTED' ? 'danger' : 'warning'">{{ statusLabel[review.status] }}</span>
      </header>

      <div class="ops-detail-grid">
        <div class="content-column">
          <article class="ops-card ops-panel">
            <h2>제출 정보</h2>
            <dl class="ops-definition">
              <dt>워크스페이스</dt><dd><NuxtLink :to="opsRoutes.workspace(review.workspaceId)">{{ review.workspaceName }}</NuxtLink></dd>
              <dt>주소</dt><dd>{{ review.address }}</dd>
              <dt>제출자</dt><dd>{{ review.submittedBy }}</dd>
              <dt>접수일</dt><dd>{{ formatDateTime(review.submittedAt) }}</dd>
              <dt>위험도</dt><dd>{{ review.riskLevel }}</dd>
            </dl>
          </article>
          <article class="ops-card ops-panel">
            <h2>공개 기준 점검</h2>
            <ul class="check-list">
              <li v-for="check in review.checks" :key="check.id">
                <span :class="{ passed: check.passed }">{{ check.passed ? "✓" : "!" }}</span>
                {{ check.label }}
                <strong>{{ check.passed ? "확인" : "보완 필요" }}</strong>
              </li>
            </ul>
          </article>
        </div>

        <aside class="ops-card ops-panel decision-panel">
          <h2>심사 결과</h2>
          <label for="review-note">검토 메모</label>
          <textarea id="review-note" v-model="note" class="ops-textarea" placeholder="승인 메모 또는 수정 요청 사유를 입력하세요." />
          <p v-if="feedback" class="feedback" role="status">{{ feedback }}</p>
          <div class="decision-actions">
            <button class="ops-button" type="button" :disabled="isSaving" @click="decide('APPROVED')">공개 승인</button>
            <button class="ops-button danger" type="button" :disabled="isSaving" @click="decide('CHANGES_REQUESTED')">수정 요청</button>
          </div>
        </aside>
      </div>
    </template>
    <div v-else class="ops-card ops-empty">심사 요청을 찾을 수 없습니다.</div>
  </section>
</template>

<style scoped>
.content-column { display: grid; gap: 16px; }
.ops-definition a { color: #176b5b; text-decoration: none; }
.check-list { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
.check-list li { display: grid; grid-template-columns: 25px 1fr auto; align-items: center; gap: 10px; padding: 11px 0; border-bottom: 1px solid #edf1f0; color: #40534c; font-size: 13px; }
.check-list li:last-child { border-bottom: 0; }
.check-list li > span { display: grid; width: 23px; height: 23px; place-items: center; border-radius: 50%; background: #fdebea; color: #ad332c; font-weight: 850; }
.check-list li > span.passed { background: #e7f5ef; color: #13705b; }
.check-list strong { color: #788781; font-size: 10px; }
.decision-panel { align-self: start; }
.decision-panel label { display: block; margin-bottom: 7px; color: #52645e; font-size: 11px; font-weight: 750; }
.decision-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
.feedback { margin: 10px 0 0; color: #176b5b; font-size: 11px; line-height: 1.5; }
button:disabled { cursor: wait; opacity: .55; }
@media (max-width: 480px) { .decision-actions { grid-template-columns: 1fr; } }
</style>
