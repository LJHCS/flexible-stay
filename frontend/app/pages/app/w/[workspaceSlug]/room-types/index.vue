<script setup lang="ts">
import {
  AlertCircle,
  BedDouble,
  Building2,
  LoaderCircle,
  Plus,
  RefreshCw,
} from "@lucide/vue";
import type {
  OperatorPropertyAdapter,
  OperatorPropertySummary,
  OperatorRoomType,
} from "~/adapters/operator/property-adapter";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "판매 상품 관리 | Flexible Stay" });

const route = useRoute();
const router = useRouter();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
};

type RoomTypeRow = {
  building: OperatorPropertySummary;
  roomType: OperatorRoomType;
};

const buildings = ref<OperatorPropertySummary[]>([]);
const rows = ref<RoomTypeRow[]>([]);
const scopedBuildingId = computed(() =>
  typeof route.query.buildingId === "string"
    ? route.query.buildingId.trim()
    : "",
);
const isBuildingScoped = computed(() => Boolean(scopedBuildingId.value));
const selectedBuildingId = ref(
  typeof route.query.buildingId === "string" ? route.query.buildingId
    : typeof route.query.building_id === "string" ? route.query.building_id : "all",
);
const isLoading = ref(true);
const loadError = ref("");
let loadSequence = 0;

const scopedBuilding = computed(() =>
  buildings.value.find(
    (building) => building.id === scopedBuildingId.value,
  ) ?? null,
);
const newRoomTypeRoute = computed(() => ({
  path: operatorRoutes.roomTypeNew(workspaceSlug.value),
  query: selectedBuildingId.value !== "all"
    ? {
        buildingId: selectedBuildingId.value,
        ...(route.query.setup === "1" ? { setup: "1" } : {}),
      }
    : undefined,
}));

const visibleRows = computed(() =>
  selectedBuildingId.value === "all"
    ? rows.value
    : rows.value.filter(
        ({ building }) => building.id === selectedBuildingId.value,
      ),
);

const formatNumber = (value: number) =>
  new Intl.NumberFormat("ko-KR").format(value);

const primaryRate = (roomType: OperatorRoomType) =>
  roomType.ratePlans.find((ratePlan) => ratePlan.status === "ACTIVE") ??
  roomType.ratePlans[0] ??
  null;

const dailyRateLabel = (roomType: OperatorRoomType) => {
  const ratePlan = primaryRate(roomType);
  return ratePlan ? `${formatNumber(ratePlan.baseDailyRent)}원` : "상세에서 확인";
};

const toErrorMessage = (error: unknown) =>
  error instanceof Error && error.message
    ? error.message
    : "객실 타입 목록을 불러오지 못했습니다.";

async function loadRoomTypes() {
  const sequence = ++loadSequence;
  const slug = workspaceSlug.value;
  const scopeId = scopedBuildingId.value;
  isLoading.value = true;
  loadError.value = "";
  rows.value = [];
  try {
    if (!$operatorAdapter) throw new Error("데이터 어댑터를 불러오지 못했습니다.");
    const loadedBuildings = [
      ...(await $operatorAdapter.listProperties(slug)),
    ];
    if (sequence !== loadSequence) return;
    if (scopeId) {
      const matchedBuilding = loadedBuildings.find(
        (building) => building.id === scopeId,
      );
      if (!matchedBuilding) {
        throw new Error("선택한 지점을 찾을 수 없습니다.");
      }
      buildings.value = [matchedBuilding];
      selectedBuildingId.value = matchedBuilding.id;
    } else {
      buildings.value = loadedBuildings;
      selectedBuildingId.value = typeof route.query.building_id === "string" ? route.query.building_id : "all";
    }
    const groups = await Promise.all(
      buildings.value.map(async (building) => ({
        building,
        roomTypes: [
          ...(await $operatorAdapter.listRoomTypes(
            slug,
            building.id,
          )),
        ],
      })),
    );
    if (sequence !== loadSequence) return;
    rows.value = groups.flatMap(({ building, roomTypes }) =>
      roomTypes.map((roomType) => ({ building, roomType })),
    );
  } catch (error) {
    if (sequence !== loadSequence) return;
    buildings.value = [];
    loadError.value = toErrorMessage(error);
  } finally {
    if (sequence === loadSequence) isLoading.value = false;
  }
}

onMounted(loadRoomTypes);
watch([workspaceSlug, scopedBuildingId], loadRoomTypes);
watch(selectedBuildingId, (value) => {
  if (isBuildingScoped.value) return;
  const current = typeof route.query.building_id === "string" ? route.query.building_id : "all";
  if (value === current) return;
  void router.replace({ query: { ...route.query, building_id: value === "all" ? undefined : value } });
});
watch(() => route.query.building_id, (value) => {
  if (!isBuildingScoped.value) selectedBuildingId.value = typeof value === "string" ? value : "all";
});
</script>

<template>
  <div class="room-types-page">
    <header class="page-head">
      <div>
        <NuxtLink
          v-if="scopedBuilding"
          class="back-link"
          :to="operatorRoutes.building(workspaceSlug, scopedBuilding.id)"
        >
          {{ scopedBuilding.name }} 상세로 돌아가기
        </NuxtLink>
        <p class="eyebrow">Room types</p>
        <h1>판매 상품 관리</h1>
        <p v-if="scopedBuilding">{{ scopedBuilding.name }}의 판매 상품, 구조·시설과 요금제를 관리합니다.</p>
        <p v-else>지점별 판매 상품의 구조와 시설, 요금제를 관리합니다.</p>
      </div>
      <NuxtLink :to="newRoomTypeRoute" class="primary-action">
        <Plus :size="16" aria-hidden="true" />새 판매 상품
      </NuxtLink>
    </header>

    <section v-if="isLoading" class="state-panel" aria-live="polite">
      <LoaderCircle class="spin" :size="20" aria-hidden="true" />
      <div><strong>판매 상품을 불러오는 중입니다.</strong><span>{{ isBuildingScoped ? "선택한 지점의 판매 상품을 확인하고 있습니다." : "워크스페이스의 모든 지점을 확인하고 있습니다." }}</span></div>
    </section>

    <section v-else-if="loadError" class="state-panel error-state" role="alert">
      <AlertCircle :size="20" aria-hidden="true" />
      <div><strong>판매 상품을 불러오지 못했습니다.</strong><span>{{ loadError }}</span></div>
      <button type="button" @click="loadRoomTypes"><RefreshCw :size="14" aria-hidden="true" />다시 시도</button>
    </section>

    <template v-else>
      <section class="toolbar" aria-label="객실 타입 필터">
        <div v-if="scopedBuilding" class="fixed-building">
          <span>소속 지점</span>
          <strong><Building2 :size="14" aria-hidden="true" />{{ scopedBuilding.name }}</strong>
        </div>
        <label v-else>
          <span>지점</span>
          <select v-model="selectedBuildingId">
            <option value="all">전체 지점</option>
            <option v-for="building in buildings" :key="building.id" :value="building.id">{{ building.name }}</option>
          </select>
        </label>
        <span>총 {{ visibleRows.length }}개 타입</span>
      </section>

      <section v-if="visibleRows.length" class="type-grid" aria-label="객실 타입 목록">
        <article v-for="row in visibleRows" :key="row.roomType.id" class="type-card">
          <div class="type-icon"><BedDouble :size="21" aria-hidden="true" /></div>
          <div class="type-body">
            <span class="building-name"><Building2 :size="12" aria-hidden="true" />{{ row.building.name }}</span>
            <h2>{{ row.roomType.name }}</h2>
            <dl>
              <div><dt>최대 인원</dt><dd>{{ row.roomType.capacity }}명</dd></div>
              <div><dt>전용 면적</dt><dd>{{ row.roomType.area ?? "-" }}㎡</dd></div>
              <div><dt>기준 일 요금</dt><dd>{{ dailyRateLabel(row.roomType) }}</dd></div>
              <div><dt>요금제</dt><dd>{{ row.roomType.ratePlans.length ? `${row.roomType.ratePlans.length}개` : "상세에서 확인" }}</dd></div>
            </dl>
            <NuxtLink :to="{ path: operatorRoutes.roomType(workspaceSlug, row.roomType.id), query: { buildingId: row.building.id } }">판매 상품 설정</NuxtLink>
          </div>
        </article>
      </section>

      <section v-else class="empty-state">
        <BedDouble :size="25" aria-hidden="true" />
        <strong>{{ rows.length ? "선택한 지점에 판매 상품이 없습니다." : "등록된 판매 상품이 없습니다." }}</strong>
        <p>실제 객실 번호를 등록하기 전에 판매 상품 정보를 먼저 만들어 주세요.</p>
        <NuxtLink :to="newRoomTypeRoute">판매 상품 등록</NuxtLink>
      </section>
    </template>
  </div>
</template>

<style scoped>
.room-types-page { display: grid; gap: 20px; color: var(--admin-charcoal); }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; }
.eyebrow { margin: 0 0 7px; color: var(--admin-primary); font-size: 10px; font-weight: 800; text-transform: uppercase; }
h1,
h2,
p { margin: 0; }
h1 { color: var(--admin-ink); font-size: 32px; font-weight: 720; }
.page-head p:last-child { margin-top: 8px; color: var(--admin-muted); font-size: 12px; }
.back-link { display: inline-flex; margin-bottom: 7px; color: var(--admin-primary); font-size: 11px; font-weight: 750; text-decoration: none; }
.primary-action,
.state-panel button,
.type-card a,
.empty-state a { display: inline-flex; min-height: 40px; box-sizing: border-box; align-items: center; justify-content: center; gap: 7px; padding: 0 14px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-charcoal); background: var(--admin-canvas); font: inherit; font-size: 11px; font-weight: 750; text-decoration: none; }
.primary-action,
.empty-state a { border-color: var(--admin-primary); color: #fff; background: var(--admin-primary); }
.state-panel { display: flex; min-height: 110px; align-items: center; gap: 12px; padding: 20px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); color: var(--admin-primary); background: var(--admin-canvas); }
.state-panel div { display: grid; flex: 1; gap: 4px; }
.state-panel strong { color: var(--admin-ink); }
.state-panel span { color: var(--admin-muted); font-size: 11px; }
.error-state { border-color: #e9c9c2; color: #a33d32; background: #fff8f6; }
.state-panel button { cursor: pointer; }
.spin { animation: spin .9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.toolbar { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; padding: 13px 15px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); background: var(--admin-canvas); }
.toolbar label { display: grid; gap: 5px; }
.fixed-building { display: grid; gap: 5px; }
.fixed-building > span { color: var(--admin-muted); font-size: 10px; font-weight: 700; }
.fixed-building strong { display: inline-flex; min-height: 38px; align-items: center; gap: 7px; color: var(--admin-ink); font-size: 12px; }
.toolbar label span,
.toolbar > span { color: var(--admin-muted); font-size: 10px; font-weight: 700; }
.toolbar select { min-width: 220px; min-height: 38px; padding: 0 10px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-ink); background: #fff; font: inherit; font-size: 11px; }
.type-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 13px; }
.type-card { display: grid; grid-template-columns: 50px minmax(0, 1fr); gap: 14px; padding: 17px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); background: var(--admin-canvas); }
.type-icon { display: grid; width: 50px; height: 50px; place-items: center; border-radius: var(--admin-radius-control); color: var(--admin-primary); background: var(--admin-surface-soft); }
.type-body { display: grid; min-width: 0; gap: 10px; }
.building-name { display: inline-flex; align-items: center; gap: 5px; color: var(--admin-primary); font-size: 10px; font-weight: 750; }
.type-body h2 { overflow: hidden; color: var(--admin-ink); font-size: 17px; text-overflow: ellipsis; white-space: nowrap; }
dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; margin: 0; }
dl > div { padding: 9px; border-radius: var(--admin-radius-control); background: var(--admin-surface-soft); }
dt { color: var(--admin-muted); font-size: 9px; }
dd { margin: 4px 0 0; color: var(--admin-charcoal); font-size: 11px; font-weight: 750; }
.type-card a { min-height: 36px; color: var(--admin-primary); }
.empty-state { display: grid; justify-items: start; gap: 9px; padding: 28px; border: 1px dashed var(--admin-border-strong); border-radius: var(--admin-radius-card); color: var(--admin-primary); background: var(--admin-canvas); }
.empty-state strong { color: var(--admin-ink); }
.empty-state p { color: var(--admin-muted); font-size: 11px; }
@media (max-width: 820px) { .type-grid { grid-template-columns: 1fr; } }
@media (max-width: 620px) {
  .page-head,
  .toolbar,
  .state-panel { align-items: flex-start; flex-direction: column; }
  .primary-action,
  .state-panel button,
  .toolbar label,
  .toolbar select { width: 100%; }
  .type-card { grid-template-columns: 1fr; }
}
</style>
