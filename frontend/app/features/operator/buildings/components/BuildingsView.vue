<script setup lang="ts">
import { Building2, DoorOpen, MapPin, Plus } from "@lucide/vue";
import type {
  OperatorPropertyAdapter,
  OperatorPropertySummary,
} from "~/adapters/operator/property-adapter";
import { buildings, stays } from "~/features/consumer/stays/mocks/public-stays.mock";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

const { workspaceSlug } = useOperatorWorkspaceRoute();
const { $operatorAdapter } = useNuxtApp() as unknown as {
  $operatorAdapter?: OperatorPropertyAdapter;
};

const properties = ref<OperatorPropertySummary[]>([]);
const isLoading = ref(true);
const loadError = ref("");

const getMockRoomCount = (slug: string) =>
  stays.filter((stay) => stay.buildingSlug === slug).length;

const fallbackProperties = computed<OperatorPropertySummary[]>(() =>
  buildings.map((building) => ({
    id: building.slug,
    workspaceSlug: workspaceSlug.value,
    name: building.name,
    region: building.district,
    address: building.district,
    roomCount: getMockRoomCount(building.slug),
    status: "ACTIVE",
  })),
);

const visibleProperties = computed(() =>
  properties.value.length ? properties.value : fallbackProperties.value,
);

async function loadProperties() {
  isLoading.value = true;
  loadError.value = "";
  try {
    properties.value = $operatorAdapter
      ? [...(await $operatorAdapter.listProperties(workspaceSlug.value))]
      : [];
  } catch {
    properties.value = [];
    loadError.value = "지점 정보를 불러오지 못해 샘플 데이터를 표시합니다.";
  } finally {
    isLoading.value = false;
  }
}

onMounted(loadProperties);
</script>

<template>
  <div class="buildings-page">
    <section class="page-intro">
      <div>
        <p class="eyebrow">Buildings</p>
        <h1>지점 관리</h1>
        <p>지역, 객실 타입, 객실 번호가 등록된 운영 지점을 확인합니다.</p>
      </div>
      <NuxtLink :to="operatorRoutes.buildingNew(workspaceSlug)" class="primary-action">
        <Plus :size="16" aria-hidden="true" />
        새 지점 등록
      </NuxtLink>
    </section>

    <div v-if="loadError" class="notice" role="status">
      <strong>{{ loadError }}</strong>
    </div>

    <section class="building-grid" aria-label="운영 지점 목록">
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
              <dt>운영 객실</dt>
              <dd>{{ property.roomCount }}개</dd>
            </div>
            <div>
              <dt>상태</dt>
              <dd>{{ property.status }}</dd>
            </div>
          </dl>
          <div class="card-actions">
            <NuxtLink :to="operatorRoutes.building(workspaceSlug, property.id)">
              상세
            </NuxtLink>
            <NuxtLink :to="operatorRoutes.rooms(workspaceSlug)" class="primary">
              <DoorOpen :size="14" aria-hidden="true" />
              객실 운영
            </NuxtLink>
          </div>
        </div>
      </article>
    </section>

    <section v-if="!isLoading && visibleProperties.length === 0" class="empty-state">
      <strong>등록된 지점이 없습니다.</strong>
      <NuxtLink :to="operatorRoutes.buildingNew(workspaceSlug)">초기 등록 시작</NuxtLink>
    </section>
  </div>
</template>

<style scoped>
.buildings-page {
  display: grid;
  gap: 22px;
}

.page-intro {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
}

.eyebrow {
  margin: 0 0 7px;
  color: var(--admin-primary);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0;
  text-transform: uppercase;
}

.page-intro h1 {
  margin: 0;
  color: var(--admin-ink);
  font-size: 32px;
  font-weight: 720;
  letter-spacing: 0;
}

.page-intro p:last-child {
  margin: 9px 0 0;
  color: var(--admin-muted);
  font-size: 13px;
}

.primary-action {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 15px;
  border: 1px solid var(--admin-primary);
  border-radius: var(--admin-radius-control);
  background: var(--admin-primary);
  color: #fff;
  font: inherit;
  font-size: 12px;
  font-weight: 750;
  text-decoration: none;
}

.primary-action:hover {
  background: var(--admin-primary-hover);
}

.notice {
  padding: 12px 14px;
  border: 1px solid #ead7aa;
  border-radius: var(--admin-radius-control);
  background: #fff8e8;
  color: #765f28;
  font-size: 12px;
}

.building-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.building-card {
  display: grid;
  grid-template-columns: 54px minmax(0, 1fr);
  gap: 14px;
  padding: 16px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
}

.building-icon {
  display: grid;
  width: 54px;
  height: 54px;
  place-items: center;
  border-radius: var(--admin-radius-control);
  color: var(--admin-primary);
  background: #e8f3ef;
}

.building-body {
  display: grid;
  min-width: 0;
  gap: 10px;
}

.district {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 4px;
  color: var(--admin-primary);
  font-size: 11px;
  font-weight: 700;
}

.district svg {
  flex: 0 0 auto;
}

.district,
.building-body h2,
.building-body > p {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.building-body h2 {
  margin: 0;
  color: var(--admin-ink);
  font-size: 18px;
  font-weight: 720;
  letter-spacing: 0;
}

.building-body > p {
  margin: 0;
  color: var(--admin-muted);
  font-size: 12px;
}

dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin: 0;
}

dl > div {
  padding: 10px;
  border-radius: var(--admin-radius-control);
  background: var(--admin-surface-soft);
}

dt {
  color: var(--admin-muted);
  font-size: 10px;
}

dd {
  margin: 4px 0 0;
  color: var(--admin-charcoal);
  font-size: 12px;
  font-weight: 750;
}

.card-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.card-actions a,
.empty-state a {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  color: var(--admin-charcoal);
  font-size: 11px;
  font-weight: 750;
  text-decoration: none;
}

.card-actions a.primary,
.empty-state a {
  border-color: var(--admin-primary);
  background: var(--admin-primary);
  color: #fff;
}

.empty-state {
  display: grid;
  justify-items: start;
  gap: 12px;
  padding: 20px;
  border: 1px solid var(--admin-border);
  border-radius: var(--admin-radius-control);
  background: var(--admin-canvas);
}

.empty-state strong {
  color: var(--admin-ink);
  font-size: 14px;
}

.empty-state a {
  padding: 0 13px;
}

@media (max-width: 1080px) {
  .building-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .page-intro {
    align-items: flex-start;
    flex-direction: column;
  }

  .primary-action {
    width: 100%;
  }

  .building-grid,
  .building-card {
    grid-template-columns: 1fr;
  }
}
</style>
