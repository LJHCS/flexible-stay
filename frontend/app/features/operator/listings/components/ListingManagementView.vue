<script setup lang="ts">
import type { OperatorListingAdapter } from "~/adapters/operator/listing-adapter";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import type { ListingReviewStatus, OperatorListing } from "../types";
import { operatorRoutes } from "~/routes/operator-routes";
import { managementBuildingId, managementDestination } from "~/routes/operator-management-navigation";

const { workspaceSlug } = useOperatorWorkspaceRoute();
const route = useRoute();
const scopedBuildingId = computed(() => managementBuildingId(route.params, route.query));
const { $listingAdapter } = useNuxtApp() as unknown as {
  $listingAdapter?: OperatorListingAdapter;
};

const statusMeta: Record<
  ListingReviewStatus,
  { label: string; tone: string }
> = {
  DRAFT: { label: "작성 중", tone: "neutral" },
  READY: { label: "제출 가능", tone: "ready" },
  IN_REVIEW: { label: "검수 중", tone: "review" },
  APPROVED: { label: "승인됨", tone: "approved" },
  CHANGES_REQUESTED: { label: "보완 필요", tone: "warning" },
};

const listings = ref<OperatorListing[]>([]);
const visibleListings = computed(() => scopedBuildingId.value
  ? listings.value.filter((listing) => listing.buildingId === scopedBuildingId.value)
  : listings.value);
const submitDestination = computed(() => ({
  path: operatorRoutes.listingSubmit(workspaceSlug.value),
  query: managementDestination(workspaceSlug.value, "listings", scopedBuildingId.value).query,
}));
const isLoading = ref(true);
const loadError = ref("");
let loadSequence = 0;

const loadListings = async () => {
  const sequence = ++loadSequence;
  isLoading.value = true;
  loadError.value = "";
  try {
    if (!$listingAdapter) throw new Error("공개 관리 API 연결이 초기화되지 않았습니다.");
    const loaded = await $listingAdapter.listListings(workspaceSlug.value);
    if (sequence !== loadSequence) return;
    listings.value = [...loaded];
  } catch (error) {
    if (sequence !== loadSequence) return;
    listings.value = [];
    loadError.value =
      error instanceof Error
        ? error.message
        : "숙소 등록 상태를 불러오지 못했습니다.";
  } finally {
    if (sequence === loadSequence) isLoading.value = false;
  }
};

const approvedCount = computed(
  () => visibleListings.value.filter(({ status }) => status === "APPROVED").length,
);
const reviewingCount = computed(
  () => visibleListings.value.filter(({ status }) => status === "IN_REVIEW").length,
);

onMounted(() => void loadListings());
watch(workspaceSlug, () => {
  if (import.meta.client) void loadListings();
});
</script>

<template>
  <div class="listing-page">
    <header class="page-head">
      <div>
        <p class="eyebrow">Marketplace listings</p>
        <h1>공개·심사</h1>
        <p>고객에게 공개할 객실 정보를 준비하고 운영팀 검수 상태를 확인합니다.</p>
      </div>
      <NuxtLink :to="submitDestination">
        검수 요청 준비
      </NuxtLink>
    </header>

    <section class="summary-grid" aria-label="숙소 등록 현황">
      <article>
        <span>전체 등록 항목</span>
        <strong>{{ visibleListings.length }}</strong>
      </article>
      <article>
        <span>승인 완료</span>
        <strong>{{ approvedCount }}</strong>
      </article>
      <article>
        <span>검수 진행 중</span>
        <strong>{{ reviewingCount }}</strong>
      </article>
    </section>

    <section class="listing-table" aria-labelledby="listing-table-title">
      <div class="section-head">
        <div>
          <h2 id="listing-table-title">등록 항목</h2>
          <p>객실 타입별 작성률과 최근 검수 결과입니다.</p>
        </div>
      </div>

      <div v-if="isLoading" class="listing-state" aria-live="polite">
        숙소 등록 상태를 불러오고 있습니다.
      </div>
      <div v-else-if="loadError" class="listing-state error" role="alert">
        <span>{{ loadError }}</span>
        <button type="button" @click="loadListings">다시 시도</button>
      </div>
      <div class="table-scroll">
        <table v-if="!isLoading && !loadError">
          <thead>
            <tr>
              <th>객실 타입</th>
              <th>작성률</th>
              <th>검수 상태</th>
              <th>최근 수정</th>
              <th><span class="sr-only">관리</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="listing in visibleListings" :key="listing.id">
              <td>
                <strong>{{ listing.roomTypeName }}</strong>
                <span>{{ listing.buildingName }}</span>
                <small v-if="listing.reviewNote">{{ listing.reviewNote }}</small>
              </td>
              <td>
                <div class="progress" :aria-label="`작성률 ${listing.completeness}%`">
                  <span :style="{ width: `${listing.completeness}%` }" />
                </div>
                <small>{{ listing.completeness }}%</small>
              </td>
              <td>
                <span class="status" :class="statusMeta[listing.status].tone">
                  {{ statusMeta[listing.status].label }}
                </span>
              </td>
              <td>{{ listing.updatedAt }}</td>
              <td>
                <NuxtLink
                  :to="{ path: operatorRoutes.roomType(workspaceSlug, listing.roomTypeId ?? listing.id), query: listing.buildingId ? { buildingId: listing.buildingId } : {} }"
                  class="table-link"
                >
                  정보 편집
                </NuxtLink>
              </td>
            </tr>
            <tr v-if="visibleListings.length === 0">
              <td colspan="5" class="empty-row">{{ scopedBuildingId ? '선택한 지점에 등록된 판매 상품이 없습니다.' : '등록된 판매 상품이 없습니다.' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.listing-page { display: grid; gap: 22px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; }
.eyebrow { margin: 0 0 8px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
.page-head p:last-child, .section-head p { margin: 8px 0 0; color: #71807b; font-size: 12px; }
.page-head > a { display: grid; min-height: 42px; padding: 0 16px; place-items: center; border-radius: 11px; background: #176b5b; color: #fff; font-size: 12px; font-weight: 800; text-decoration: none; }
.summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.summary-grid article { display: grid; gap: 9px; padding: 18px; border: 1px solid #dde5e2; border-radius: 14px; background: #fff; }
.summary-grid span { color: #71807b; font-size: 11px; }
.summary-grid strong { font-size: 25px; }
.listing-table { overflow: hidden; border: 1px solid #dde5e2; border-radius: 16px; background: #fff; }
.section-head { padding: 20px 22px; border-bottom: 1px solid #e8eeec; }
.section-head h2 { margin: 0; font-size: 17px; }
.listing-state { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 18px 22px; color: #71807b; font-size: 12px; }
.listing-state.error { color: #9b463a; background: #fff8f6; }
.listing-state button { min-height: 34px; padding: 0 12px; border: 1px solid #d7e0dd; border-radius: 9px; background: #fff; color: #176b5b; cursor: pointer; font: inherit; font-size: 11px; font-weight: 800; }
.table-scroll { position: relative; overflow-x: auto; }
table { width: 100%; min-width: 740px; border-collapse: collapse; }
th, td { padding: 15px 18px; border-bottom: 1px solid #edf1ef; text-align: left; font-size: 11px; }
th { color: #7c8985; font-size: 9px; letter-spacing: .06em; text-transform: uppercase; }
td:first-child { display: grid; gap: 3px; }
td:first-child strong { color: #26332f; font-size: 12px; }
td:first-child span, td:first-child small { color: #7c8985; }
td:first-child small { max-width: 320px; color: #a06031; }
.progress { width: 84px; height: 5px; overflow: hidden; border-radius: 99px; background: #e9eeec; }
.progress span { display: block; height: 100%; border-radius: inherit; background: #176b5b; }
td > small { display: block; margin-top: 5px; color: #7c8985; }
.status { display: inline-flex; padding: 5px 8px; border-radius: 99px; background: #eef1f0; color: #596762; font-size: 9px; font-weight: 800; }
.status.approved { background: #e7f4ef; color: #176b5b; }
.status.review { background: #eaf0fb; color: #3a6095; }
.status.warning { background: #fff1df; color: #995c27; }
.status.ready { background: #f1edff; color: #604aa0; }
.table-link { color: #176b5b; font-weight: 800; text-decoration: none; }
.empty-row { color: #71807b; text-align: center; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
@media (max-width: 700px) { .page-head { align-items: flex-start; } .summary-grid { grid-template-columns: 1fr; } }
</style>

