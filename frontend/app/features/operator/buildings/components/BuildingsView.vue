<script setup lang="ts">
import {
  AlertCircle,
  Building2,
  DoorOpen,
  LoaderCircle,
  MapPin,
  Plus,
  RefreshCw,
} from "@lucide/vue";
import type {
  OperatorPropertyAdapter,
  OperatorPropertySummary,
} from "~/adapters/operator/property-adapter";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";
import { managementBuildingId } from "~/routes/operator-management-navigation";

const { workspaceSlug } = useOperatorWorkspaceRoute();
const route = useRoute();
const scopedBuildingId = computed(() => managementBuildingId(route.params, route.query));
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
};
const { replaceProperties } = useOperatorPropertyScope();

const properties = ref<OperatorPropertySummary[]>([]);
const visibleProperties = computed(() => scopedBuildingId.value
  ? properties.value.filter((property) => property.id === scopedBuildingId.value)
  : properties.value);
const isLoading = ref(true);
const loadError = ref("");
const { open: openPropertyRegistration } = usePropertyRegistration();
const registerProperty = () => openPropertyRegistration(properties.value.length ? "additional" : "first");

const statusLabel = (status: OperatorPropertySummary["status"]) =>
  ({ ACTIVE: "운영 중", DRAFT: "작성 중", PAUSED: "운영 중지" })[status];

const toErrorMessage = (error: unknown) =>
  error instanceof Error && error.message
    ? error.message
    : "지점 정보를 불러오지 못했습니다.";

async function loadProperties() {
  isLoading.value = true;
  loadError.value = "";
  properties.value = [];
  try {
    if (!$operatorAdapter) throw new Error("데이터 어댑터를 불러오지 못했습니다.");
    properties.value = [
      ...(await $operatorAdapter.listProperties(workspaceSlug.value)),
    ];
    replaceProperties(properties.value);
  } catch (error) {
    loadError.value = toErrorMessage(error);
  } finally {
    isLoading.value = false;
  }
}

onMounted(loadProperties);
watch(workspaceSlug, loadProperties);
</script>

<template>
  <div class="buildings-page">
    <section class="page-intro">
      <div>
        <p class="eyebrow">Buildings</p>
        <h1>지점 관리</h1>
        <p>지역과 주소, 등록 객실 수를 실제 운영 데이터로 확인합니다.</p>
      </div>
      <button type="button" class="primary-action" @click="registerProperty">
        <Plus :size="16" aria-hidden="true" />
        새 지점 등록
      </button>
    </section>

    <section v-if="isLoading" class="state-panel" aria-live="polite">
      <LoaderCircle class="spin" :size="20" aria-hidden="true" />
      <div>
        <strong>지점을 불러오는 중입니다.</strong>
        <span>건물과 등록 객실 수를 확인하고 있습니다.</span>
      </div>
    </section>

    <section v-else-if="loadError" class="state-panel error-state" role="alert">
      <AlertCircle :size="20" aria-hidden="true" />
      <div>
        <strong>지점 정보를 불러오지 못했습니다.</strong>
        <span>{{ loadError }}</span>
      </div>
      <button type="button" @click="loadProperties">
        <RefreshCw :size="14" aria-hidden="true" />
        다시 시도
      </button>
    </section>

    <section v-else-if="visibleProperties.length" class="building-grid" aria-label="운영 지점 목록">
      <article
        v-for="property in visibleProperties"
        :key="property.id"
        class="building-card"
      >
        <div class="building-icon" aria-hidden="true">
          <Building2 :size="24" />
        </div>
        <div class="building-body">
          <span class="district">
            <MapPin :size="13" aria-hidden="true" />
            {{ property.region || "지역 미입력" }}
          </span>
          <h2>{{ property.name }}</h2>
          <p>{{ property.address }}</p>
          <dl>
            <div>
              <dt>등록 객실</dt>
              <dd>{{ property.roomCount }}개</dd>
            </div>
            <div>
              <dt>상태</dt>
              <dd>{{ statusLabel(property.status) }}</dd>
            </div>
          </dl>
          <div class="card-actions">
            <NuxtLink :to="operatorRoutes.building(workspaceSlug, property.id)">
              상세
            </NuxtLink>
            <NuxtLink
              :to="{ path: operatorRoutes.rooms(workspaceSlug), query: { building_id: property.id } }"
              class="primary"
            >
              <DoorOpen :size="14" aria-hidden="true" />
              객실 현황
            </NuxtLink>
          </div>
        </div>
      </article>
    </section>

    <section v-else class="empty-state">
      <Building2 :size="24" aria-hidden="true" />
      <strong>{{ scopedBuildingId ? '선택한 지점을 찾을 수 없습니다.' : '등록된 지점이 없습니다.' }}</strong>
      <p>{{ scopedBuildingId ? '전체 지점에서 등록된 지점을 확인해 주세요.' : '지점 정보를 등록한 뒤 객실과 요금을 설정해 운영을 시작하세요.' }}</p>
      <NuxtLink v-if="scopedBuildingId" :to="operatorRoutes.buildings(workspaceSlug)">전체 지점 보기</NuxtLink>
      <button v-else type="button" class="primary-action" @click="registerProperty">지점 정보 입력하기</button>
    </section>
  </div>
</template>

<style scoped>
.buildings-page { display: grid; gap: 22px; }
.page-intro { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.eyebrow { margin: 0 0 7px; color: var(--admin-primary); font-size: 10px; font-weight: 800; text-transform: uppercase; }
.page-intro h1 { margin: 0; color: var(--admin-ink); font-size: 32px; font-weight: 720; }
.page-intro p:last-child { margin: 9px 0 0; color: var(--admin-muted); font-size: 13px; }
.primary-action,
.state-panel button,
.card-actions a,
.empty-state a { display: inline-flex; min-height: 40px; box-sizing: border-box; align-items: center; justify-content: center; gap: 7px; padding: 0 14px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-charcoal); background: var(--admin-canvas); font: inherit; font-size: 11px; font-weight: 750; text-decoration: none; }
.primary-action,
.card-actions a.primary,
.empty-state a { border-color: var(--admin-primary); color: #fff; background: var(--admin-primary); }
.primary-action { cursor: pointer; }
.primary-action:hover,
.card-actions a.primary:hover,
.empty-state a:hover { background: var(--admin-primary-hover); }
.state-panel { display: flex; min-height: 110px; align-items: center; gap: 12px; padding: 20px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-card); color: var(--admin-primary); background: var(--admin-canvas); }
.state-panel div { display: grid; flex: 1; gap: 4px; }
.state-panel strong { color: var(--admin-ink); font-size: 14px; }
.state-panel span { color: var(--admin-muted); font-size: 11px; }
.error-state { border-color: #e9c9c2; color: #a33d32; background: #fff8f6; }
.state-panel button { flex: 0 0 auto; cursor: pointer; }
.spin { animation: spin 0.9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.building-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.building-card { display: grid; grid-template-columns: 54px minmax(0, 1fr); gap: 14px; padding: 16px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); background: var(--admin-canvas); }
.building-icon { display: grid; width: 54px; height: 54px; place-items: center; border-radius: var(--admin-radius-control); color: var(--admin-primary); background: var(--admin-surface-soft); }
.building-body { display: grid; min-width: 0; gap: 10px; }
.district { display: inline-flex; min-width: 0; align-items: center; gap: 4px; color: var(--admin-primary); font-size: 11px; font-weight: 700; }
.district svg { flex: 0 0 auto; }
.district,
.building-body h2,
.building-body > p { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.building-body h2 { margin: 0; color: var(--admin-ink); font-size: 18px; font-weight: 720; }
.building-body > p { margin: 0; color: var(--admin-muted); font-size: 12px; }
dl { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 0; }
dl > div { padding: 10px; border-radius: var(--admin-radius-control); background: var(--admin-surface-soft); }
dt { color: var(--admin-muted); font-size: 10px; }
dd { margin: 4px 0 0; color: var(--admin-charcoal); font-size: 12px; font-weight: 750; }
.card-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.card-actions a { min-height: 36px; padding: 0 8px; }
.empty-state { display: grid; justify-items: start; gap: 9px; padding: 28px; border: 1px dashed var(--admin-border-strong); border-radius: var(--admin-radius-card); color: var(--admin-primary); background: var(--admin-canvas); }
.empty-state strong { color: var(--admin-ink); font-size: 15px; }
.empty-state p { margin: 0 0 5px; color: var(--admin-muted); font-size: 11px; }
@media (max-width: 1080px) { .building-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) {
  .page-intro { align-items: flex-start; flex-direction: column; }
  .primary-action { width: 100%; }
  .building-grid,
  .building-card { grid-template-columns: 1fr; }
  .state-panel { align-items: flex-start; flex-direction: column; }
  .state-panel button { width: 100%; }
}
</style>
