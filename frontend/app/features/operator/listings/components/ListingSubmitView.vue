<script setup lang="ts">
import type { OperatorListingAdapter } from "~/adapters/operator/listing-adapter";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import type { OperatorListing } from "../types";
import { operatorRoutes } from "~/routes/operator-routes";
import { managementBuildingId, managementDestination } from "~/routes/operator-management-navigation";

const { workspaceSlug } = useOperatorWorkspaceRoute();
const route = useRoute();
const scopedBuildingId = computed(() => managementBuildingId(route.params, route.query));
const listDestination = computed(() => managementDestination(workspaceSlug.value, "listings", scopedBuildingId.value));
const { $listingAdapter } = useNuxtApp() as unknown as {
  $listingAdapter?: OperatorListingAdapter;
};

const listings = ref<OperatorListing[]>([]);
const listingId = ref("");
const acknowledged = ref(false);
const state = ref<"loading" | "idle" | "submitting" | "submitted" | "error">("loading");
const errorMessage = ref("");
let loadSequence = 0;

const eligibleListings = computed(() =>
  listings.value.filter((listing) => listing.status !== "APPROVED"),
);
const selectedListing = computed(
  () => eligibleListings.value.find((listing) => listing.id === listingId.value) ?? null,
);
const checklist = computed(() => selectedListing.value?.checks ?? []);
const completedCount = computed(
  () => checklist.value.filter(({ completed }) => completed).length,
);
const canSubmit = computed(
  () =>
    Boolean(selectedListing.value) &&
    selectedListing.value?.status !== "IN_REVIEW" &&
    selectedListing.value?.status !== "DRAFT" &&
    checklist.value.every(({ completed }) => completed) &&
    acknowledged.value &&
    state.value !== "submitting",
);

const loadListings = async () => {
  const sequence = ++loadSequence;
  state.value = "loading";
  errorMessage.value = "";
  try {
    if (!$listingAdapter) throw new Error("공개 관리 API 연결이 초기화되지 않았습니다.");
    const loaded = [...(await $listingAdapter.listListings(workspaceSlug.value))];
    if (sequence !== loadSequence) return;
    listings.value = scopedBuildingId.value
      ? loaded.filter((listing) => listing.buildingId === scopedBuildingId.value)
      : loaded;
    listingId.value =
      eligibleListings.value.find((listing) => listing.status === "READY")?.id ??
      eligibleListings.value[0]?.id ??
      "";
    state.value = "idle";
  } catch (error) {
    if (sequence !== loadSequence) return;
    listings.value = [];
    listingId.value = "";
    errorMessage.value =
      error instanceof Error
        ? error.message
        : "검수 요청 대상을 불러오지 못했습니다.";
    state.value = "error";
  }
};

const submit = async () => {
  if (!canSubmit.value) return;
  state.value = "submitting";
  errorMessage.value = "";
  try {
    if (!$listingAdapter || !selectedListing.value) {
      throw new Error("검수 요청 API 연결이 초기화되지 않았습니다.");
    }
    const updated = await $listingAdapter.submitReview(workspaceSlug.value, {
      roomTypeId: selectedListing.value.roomTypeId ?? selectedListing.value.id,
    });
    const index = listings.value.findIndex((listing) => listing.id === updated.id);
    if (index >= 0) listings.value.splice(index, 1, updated);
    state.value = "submitted";
    acknowledged.value = false;
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : "검수 요청을 제출하지 못했습니다.";
    state.value = "idle";
  }
};

onMounted(() => void loadListings());
watch([workspaceSlug, scopedBuildingId], () => {
  if (import.meta.client) void loadListings();
});
</script>

<template>
  <div class="submit-page">
    <header class="page-head">
      <div>
        <NuxtLink :to="listDestination">공개·심사로 돌아가기</NuxtLink>
        <p class="eyebrow">Review submission</p>
        <h1>숙소 검수 요청</h1>
        <p>고객 공개 전 필수 정보를 마지막으로 확인합니다.</p>
      </div>
    </header>

    <section v-if="state === 'submitted'" class="success" role="status">
      <strong>검수 요청을 제출했습니다.</strong>
      <span>운영팀 심사 목록에서 공개 승인 또는 보완 요청을 처리할 수 있습니다.</span>
    </section>

    <section v-if="state === 'loading'" class="success loading" aria-live="polite">
      <strong>검수 요청 대상을 불러오고 있습니다.</strong>
      <span>객실 타입의 공개 필수 정보를 확인하는 중입니다.</span>
    </section>

    <section v-else-if="state === 'error'" class="success error" role="alert">
      <strong>검수 요청 화면을 준비하지 못했습니다.</strong>
      <span>{{ errorMessage }}</span>
      <button type="button" @click="loadListings">다시 시도</button>
    </section>

    <form v-else class="submit-layout" @submit.prevent="submit">
      <section class="form-card">
        <label class="field">
          <span>제출할 객실 타입</span>
          <select v-model="listingId">
            <option
              v-for="listing in listings"
              :key="listing.id"
              :value="listing.id"
              :disabled="listing.status === 'APPROVED' || listing.status === 'IN_REVIEW'"
            >
              {{ listing.buildingName }} · {{ listing.roomTypeName }}
              {{ listing.status === "APPROVED" ? "(승인 완료)" : listing.status === "IN_REVIEW" ? "(검수 중)" : "" }}
            </option>
          </select>
        </label>

        <div class="checklist-head">
          <div>
            <h2>제출 전 체크리스트</h2>
            <p>{{ completedCount }} / {{ checklist.length }}개 통과</p>
          </div>
        </div>

        <label v-for="item in checklist" :key="item.id" class="check-item">
          <input :checked="item.completed" type="checkbox" disabled />
          <span>
            <strong>{{ item.label }}</strong>
            <small>{{ item.description }}</small>
          </span>
        </label>
        <p v-if="selectedListing?.status === 'DRAFT'" class="inline-error">
          공개 필수 정보가 부족해 아직 제출할 수 없습니다.
        </p>
        <p v-else-if="selectedListing?.status === 'IN_REVIEW'" class="inline-error">
          이미 검수 중인 항목입니다.
        </p>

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
          {{ state === "submitting" ? "요청 제출 중..." : "검수 요청하기" }}
        </button>
        <p v-if="errorMessage" class="inline-error" role="alert">{{ errorMessage }}</p>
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
.success.loading { border-color: #d5e2de; background: #f7faf9; color: #586761; }
.success.error { border-color: #e8c3bc; background: #fff8f6; color: #9b463a; }
.success button { width: auto; min-height: 32px; padding: 0 10px; border: 1px solid currentColor; border-radius: 8px; background: #fff; color: inherit; cursor: pointer; font: inherit; font-size: 10px; font-weight: 800; }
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
.check-item input:disabled { cursor: default; }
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
.inline-error { margin: 0; color: #9b463a; font-size: 10px; line-height: 1.55; }
.summary-card > p:last-child { margin: 12px 0 0; color: #7a8783; font-size: 9px; line-height: 1.6; }
@media (max-width: 800px) { .submit-layout { grid-template-columns: 1fr; } .summary-card { position: static; } .success { display: grid; } }
</style>

