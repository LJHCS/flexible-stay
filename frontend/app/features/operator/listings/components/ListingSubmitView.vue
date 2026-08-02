<script setup lang="ts">
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import {
  mockListingChecklist,
  mockOperatorListings,
} from "../mocks/listings.mock";
import { operatorRoutes } from "~/routes/operator-routes";

const { workspaceSlug } = useOperatorWorkspaceRoute();
const listingId = ref(mockOperatorListings.find(({ status }) => status !== "APPROVED")?.id ?? "");
const checklist = reactive(mockListingChecklist.map((item) => ({ ...item })));
const acknowledged = ref(false);
const state = ref<"idle" | "submitting" | "submitted">("idle");

const completedCount = computed(() => checklist.filter(({ completed }) => completed).length);
const canSubmit = computed(
  () =>
    Boolean(listingId.value) &&
    checklist.every(({ completed }) => completed) &&
    acknowledged.value &&
    state.value !== "submitting",
);

const submit = async () => {
  if (!canSubmit.value) return;
  state.value = "submitting";
  await new Promise((resolve) => window.setTimeout(resolve, 500));
  state.value = "submitted";
};
</script>

<template>
  <div class="submit-page">
    <header class="page-head">
      <div>
        <NuxtLink :to="operatorRoutes.listings(workspaceSlug)">숙소 등록 관리로 돌아가기</NuxtLink>
        <p class="eyebrow">Review submission</p>
        <h1>숙소 검수 요청</h1>
        <p>고객 공개 전 필수 정보를 마지막으로 확인합니다.</p>
      </div>
    </header>

    <section v-if="state === 'submitted'" class="success" role="status">
      <strong>검수 요청을 준비했습니다.</strong>
      <span>현재는 프론트엔드 Mock 단계이므로 서버에 실제 제출되지는 않습니다.</span>
    </section>

    <form class="submit-layout" @submit.prevent="submit">
      <section class="form-card">
        <label class="field">
          <span>제출할 객실 타입</span>
          <select v-model="listingId">
            <option
              v-for="listing in mockOperatorListings"
              :key="listing.id"
              :value="listing.id"
              :disabled="listing.status === 'APPROVED'"
            >
              {{ listing.buildingName }} · {{ listing.roomTypeName }}
              {{ listing.status === "APPROVED" ? "(승인 완료)" : "" }}
            </option>
          </select>
        </label>

        <div class="checklist-head">
          <div>
            <h2>제출 전 체크리스트</h2>
            <p>{{ completedCount }} / {{ checklist.length }}개 완료</p>
          </div>
        </div>

        <label v-for="item in checklist" :key="item.id" class="check-item">
          <input v-model="item.completed" type="checkbox" />
          <span>
            <strong>{{ item.label }}</strong>
            <small>{{ item.description }}</small>
          </span>
        </label>

        <label class="acknowledge">
          <input v-model="acknowledged" type="checkbox" />
          <span>입력한 정보가 정확하며 운영팀의 검수 보완 요청을 확인하겠습니다.</span>
        </label>
      </section>

      <aside class="summary-card">
        <p class="eyebrow">Submission summary</p>
        <h2>검수 요청 요약</h2>
        <dl>
          <div><dt>대상</dt><dd>객실 타입 1개</dd></div>
          <div><dt>예상 검수 기간</dt><dd>영업일 1–2일</dd></div>
          <div><dt>완료 항목</dt><dd>{{ completedCount }} / {{ checklist.length }}</dd></div>
        </dl>
        <button type="submit" :disabled="!canSubmit">
          {{ state === "submitting" ? "요청 준비 중..." : "검수 요청하기" }}
        </button>
        <p>사진과 설명은 제출 후에도 보완 요청에 따라 수정할 수 있습니다.</p>
      </aside>
    </form>
  </div>
</template>

<style scoped>
.submit-page { display: grid; gap: 22px; }
.page-head a { color: #176b5b; font-size: 11px; font-weight: 800; text-decoration: none; }
.eyebrow { margin: 10px 0 7px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
.page-head p:last-child { margin: 8px 0 0; color: #71807b; font-size: 12px; }
.success { display: flex; gap: 10px; padding: 14px 16px; border: 1px solid #b7ddcf; border-radius: 12px; background: #ecf8f3; color: #176b5b; font-size: 11px; }
.submit-layout { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 18px; align-items: start; }
.form-card, .summary-card { padding: 22px; border: 1px solid #dde5e2; border-radius: 16px; background: #fff; }
.field { display: grid; gap: 8px; }
.field > span { font-size: 11px; font-weight: 800; }
select { min-height: 42px; padding: 0 12px; border: 1px solid #d7e0dd; border-radius: 10px; background: #fff; font: inherit; font-size: 12px; }
.checklist-head { margin-top: 26px; padding-bottom: 13px; border-bottom: 1px solid #e7ecea; }
h2 { margin: 0; font-size: 17px; }
.checklist-head p { margin: 5px 0 0; color: #71807b; font-size: 10px; }
.check-item { display: flex; gap: 12px; padding: 16px 0; border-bottom: 1px solid #edf1ef; cursor: pointer; }
.check-item input, .acknowledge input { width: 17px; height: 17px; accent-color: #176b5b; }
.check-item span { display: grid; gap: 4px; }
.check-item strong { font-size: 12px; }
.check-item small { color: #71807b; font-size: 10px; line-height: 1.5; }
.acknowledge { display: flex; gap: 10px; margin-top: 18px; color: #57645f; font-size: 10px; line-height: 1.6; }
.summary-card { position: sticky; top: 20px; }
.summary-card .eyebrow { margin-top: 0; }
dl { display: grid; gap: 12px; margin: 20px 0; }
dl div { display: flex; justify-content: space-between; gap: 12px; }
dt { color: #71807b; font-size: 10px; }
dd { margin: 0; font-size: 11px; font-weight: 800; }
button { width: 100%; min-height: 43px; border: 0; border-radius: 10px; background: #176b5b; color: #fff; font: inherit; font-size: 11px; font-weight: 850; cursor: pointer; }
button:disabled { background: #c8d1ce; cursor: not-allowed; }
.summary-card > p:last-child { margin: 12px 0 0; color: #7a8783; font-size: 9px; line-height: 1.6; }
@media (max-width: 800px) { .submit-layout { grid-template-columns: 1fr; } .summary-card { position: static; } .success { display: grid; } }
</style>

