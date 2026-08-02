<script setup lang="ts">
import { buildings, stays } from "~/features/consumer/stays/mocks/public-stays.mock";
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

const route = useRoute();
const { workspaceSlug } = useOperatorWorkspaceRoute();
const buildingId = computed(() => String(route.params.buildingId));
const building = computed(() => buildings.find(({ slug }) => slug === buildingId.value) ?? null);
const roomTypeCount = computed(() => stays.filter(({ buildingSlug }) => buildingSlug === buildingId.value).length);

useHead(() => ({ title: `${building.value?.name ?? "지점 상세"} | Flexible Stay` }));
</script>

<template>
  <div class="building-page">
    <header class="page-head">
      <div>
        <NuxtLink :to="operatorRoutes.buildings(workspaceSlug)">지점 관리로 돌아가기</NuxtLink>
        <p class="eyebrow">Building detail</p>
        <h1>{{ building?.name ?? "지점 정보를 찾을 수 없습니다" }}</h1>
        <p>{{ building?.district ?? buildingId }}</p>
      </div>
      <span v-if="building" class="status">운영 중</span>
    </header>

    <template v-if="building">
      <section class="hero"><img :src="building.hero" :alt="building.name" /><div><strong>{{ building.tagline }}</strong><p>{{ building.story }}</p></div></section>
      <section class="summary-grid">
        <article><span>등록 객실 타입</span><strong>{{ roomTypeCount }}개</strong><NuxtLink :to="operatorRoutes.roomTypes(workspaceSlug)">객실 타입 관리</NuxtLink></article>
        <article><span>운영 객실</span><strong>12개</strong><NuxtLink :to="operatorRoutes.rooms(workspaceSlug)">객실 운영 보기</NuxtLink></article>
        <article><span>편의시설</span><strong>{{ building.amenities.length }}개</strong><NuxtLink :to="`/stays/${building.slug}`">고객 화면 보기</NuxtLink></article>
      </section>
      <section class="amenity-card"><h2>공용 편의시설</h2><ul><li v-for="amenity in building.amenities" :key="amenity">{{ amenity }}</li></ul></section>
    </template>

    <section v-else class="empty-state"><strong>{{ buildingId }}에 해당하는 Mock 지점이 없습니다.</strong><NuxtLink :to="operatorRoutes.buildings(workspaceSlug)">지점 목록 보기</NuxtLink></section>
  </div>
</template>

<style scoped>
.building-page { display: grid; gap: 20px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.page-head a { color: #176b5b; font-size: 10px; font-weight: 800; text-decoration: none; }
.eyebrow { margin: 10px 0 7px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
.page-head p:last-child { margin: 6px 0 0; color: #74817d; font-size: 11px; }
.status { padding: 7px 10px; border-radius: 99px; background: #e7f4ef; color: #176b5b; font-size: 9px; font-weight: 850; }
.hero { display: grid; grid-template-columns: minmax(280px, .85fr) 1fr; overflow: hidden; border: 1px solid #dde5e2; border-radius: 17px; background: #fff; }
.hero img { width: 100%; height: 100%; min-height: 240px; object-fit: cover; }
.hero div { display: grid; align-content: center; gap: 10px; padding: 26px; }
.hero strong { font-size: 19px; line-height: 1.4; letter-spacing: -.03em; }
.hero p { margin: 0; color: #66746f; font-size: 11px; line-height: 1.75; }
.summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.summary-grid article { display: grid; gap: 8px; padding: 18px; border: 1px solid #dde5e2; border-radius: 14px; background: #fff; }
.summary-grid span { color: #75827e; font-size: 10px; }
.summary-grid strong { font-size: 20px; }
.summary-grid a { color: #176b5b; font-size: 9px; font-weight: 800; }
.amenity-card, .empty-state { padding: 22px; border: 1px solid #dde5e2; border-radius: 16px; background: #fff; }
.amenity-card h2 { margin: 0; font-size: 16px; }
.amenity-card ul { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 0; padding: 0; list-style: none; }
.amenity-card li { padding: 7px 9px; border-radius: 8px; background: #f1f5f3; color: #596762; font-size: 10px; }
.empty-state { display: grid; justify-items: start; gap: 12px; }
.empty-state a { color: #176b5b; font-size: 10px; font-weight: 800; }
@media (max-width: 720px) { .hero { grid-template-columns: 1fr; } .summary-grid { grid-template-columns: 1fr; } }
</style>

