<script setup lang="ts">
import { buildings, stays } from "~/features/consumer/stays/mocks/public-stays.mock";
import { useOperatorWorkspaceRoute } from "../../composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

const { workspaceSlug } = useOperatorWorkspaceRoute();

const getRoomCount = (slug: string) =>
  stays.filter((stay) => stay.buildingSlug === slug).length;
</script>

<template>
  <div class="buildings-page">
    <section class="page-intro">
      <div>
        <p class="eyebrow">Buildings</p>
        <h1>지점 관리</h1>
        <p>고객 화면에 노출할 지점 정보와 객실 타입을 확인합니다.</p>
      </div>
      <button type="button" disabled>새 지점 추가</button>
    </section>

    <div class="notice">
      <strong>프론트엔드 시연 상태</strong>
      <span>지점 추가와 수정 내용은 아직 DB에 저장되지 않습니다.</span>
    </div>

    <section class="building-grid">
      <article v-for="building in buildings" :key="building.slug" class="building-card">
        <div class="building-image">
          <img :src="building.hero" :alt="building.name" />
          <span>운영 중</span>
        </div>
        <div class="building-body">
          <span class="district">{{ building.district }}</span>
          <h2>{{ building.name }}</h2>
          <p>{{ building.tagline }}</p>
          <dl>
            <div>
              <dt>등록 객실 타입</dt>
              <dd>{{ getRoomCount(building.slug) }}개</dd>
            </div>
            <div>
              <dt>공용 편의시설</dt>
              <dd>{{ building.amenities.length }}개</dd>
            </div>
          </dl>
          <div class="card-actions">
            <NuxtLink :to="`/stays/${building.slug}`">고객 화면</NuxtLink>
            <NuxtLink
              v-if="stays.find((stay) => stay.buildingSlug === building.slug)"
              :to="operatorRoutes.roomType(
                workspaceSlug,
                stays.find((stay) => stay.buildingSlug === building.slug)?.id ?? '',
              )"
              class="primary"
            >
              객실 편집
            </NuxtLink>
          </div>
        </div>
      </article>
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
  color: #176b5b;
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.page-intro h1 {
  margin: 0;
  font-size: clamp(28px, 3.4vw, 40px);
  letter-spacing: -0.05em;
}

.page-intro p:last-child {
  margin: 9px 0 0;
  color: #6f7a76;
  font-size: 13px;
}

.page-intro button {
  min-height: 42px;
  padding: 0 16px;
  border: 0;
  border-radius: 11px;
  background: #cbd4d1;
  color: #fff;
  font: inherit;
  font-size: 12px;
  font-weight: 800;
}

.notice {
  display: flex;
  gap: 9px;
  padding: 13px 15px;
  border: 1px solid #ecdfbd;
  border-radius: 12px;
  background: #fff9ea;
  color: #796635;
  font-size: 11px;
}

.notice strong {
  flex: 0 0 auto;
}

.building-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.building-card {
  overflow: hidden;
  border: 1px solid #dde3e0;
  border-radius: 18px;
  background: #fff;
}

.building-image {
  position: relative;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: #e7ebe9;
}

.building-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 300ms ease;
}

.building-card:hover .building-image img {
  transform: scale(1.025);
}

.building-image span {
  position: absolute;
  top: 12px;
  right: 12px;
  padding: 6px 9px;
  border-radius: 99px;
  background: rgb(255 255 255 / 90%);
  color: #176b5b;
  font-size: 9px;
  font-weight: 850;
}

.building-body {
  padding: 19px;
}

.district {
  color: #176b5b;
  font-size: 10px;
  font-weight: 800;
}

.building-body h2 {
  margin: 7px 0;
  font-size: 19px;
  letter-spacing: -0.04em;
}

.building-body > p {
  min-height: 40px;
  margin: 0;
  color: #707b77;
  font-size: 11px;
  line-height: 1.65;
}

dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 18px 0;
}

dl > div {
  padding: 11px;
  border-radius: 10px;
  background: #f5f7f5;
}

dt {
  color: #89928f;
  font-size: 9px;
}

dd {
  margin: 4px 0 0;
  color: #34423d;
  font-size: 12px;
  font-weight: 800;
}

.card-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.card-actions a {
  display: grid;
  min-height: 38px;
  place-items: center;
  border: 1px solid #d7dedb;
  border-radius: 9px;
  color: #5c6863;
  font-size: 10px;
  font-weight: 800;
  text-decoration: none;
}

.card-actions a.primary {
  border-color: #176b5b;
  background: #176b5b;
  color: #fff;
}

@media (max-width: 1100px) {
  .building-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .page-intro {
    align-items: flex-start;
  }

  .page-intro button {
    display: none;
  }

  .notice {
    display: grid;
  }

  .building-grid {
    grid-template-columns: 1fr;
  }
}
</style>
