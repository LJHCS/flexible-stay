<script setup lang="ts">
import StayCard from "~/features/consumer/stays/components/StayCard.vue";
import StaySearch from "~/features/consumer/stays/components/StaySearch.vue";
import type { StayAdapter } from "~/adapters/consumer/stay-adapter";
import type { Stay } from "~/features/consumer/stays/types";

const { $consumerAdapter } = useNuxtApp() as unknown as { $consumerAdapter: StayAdapter };
const stays = ref<readonly Stay[]>([]);
const loading = ref(true);
const failed = ref(false);
async function load() {
  loading.value = true;
  failed.value = false;
  try {
    stays.value = await $consumerAdapter.listStays();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}
onMounted(load);
const buildings = computed(() => [...new Map(stays.value.map(stay => [stay.buildingSlug, {
  slug: stay.buildingSlug, name: stay.buildingName, hero: stay.image, district: stay.district,
  tagline: stay.tagline,
}])).values()]);
const heroImage = computed(() => stays.value.find(s => s.image !== "/og.png")?.image
  ?? "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1800&q=88");

useSeoMeta({
  title: "Flexible Stay | 한 달부터 시작하는 코리빙",
  description:
    "한 달부터 머물 수 있는 코리빙 공간의 재고와 요금을 확인하세요.",
});

const recommendedStays = computed(() => stays.value.filter((stay) => stay.availability !== "closed").slice(0, 3));
</script>

<template>
  <div class="home-page">
    <section class="home-hero">
      <img
        class="home-hero__image"
        :src="heroImage"
        alt="Flexible Stay 공간"
      />
      <div class="home-hero__shade" />
      <div class="container home-hero__content">
        <p class="eyebrow eyebrow--light">한 달부터 시작하는 서울 생활</p>
        <h1>
          머무는 기간도,<br />
          사는 방식도 유연하게.
        </h1>
        <p class="home-hero__lead">
          가구와 생활 서비스가 준비된 집에서<br />
          계약 부담 없이 오늘의 생활을 시작하세요.
        </p>
        <StaySearch :stays="stays" />
      </div>
    </section>

    <section class="section section--intro">
      <div class="container">
        <div class="section-heading section-heading--split">
          <div>
            <p class="eyebrow">Featured stays</p>
            <h2>지금 시작하기 좋은 공간</h2>
          </div>
          <p>
            실제 호실 번호가 아닌 공간 유형을 먼저 둘러보세요.<br />
            원하는 기간과 인원을 선택하면 예상 비용을 확인할 수 있어요.
          </p>
        </div>

        <p v-if="loading" role="status">예약 가능한 공간을 찾고 있어요.</p>
        <p v-else-if="failed" role="alert">공간 목록을 불러오지 못했어요. <button type="button" @click="load">다시 시도</button></p>
        <p v-else-if="!recommendedStays.length">현재 기본 일정에 예약 가능한 공간이 없습니다. 날짜를 바꿔 검색해 주세요.</p>
        <div v-else class="stay-grid stay-grid--featured">
          <StayCard v-for="stay in recommendedStays" :key="stay.id" :stay="stay" />
        </div>

        <div class="section-action">
          <NuxtLink to="/stays" class="button button--outline">
            모든 공간 둘러보기
            <span aria-hidden="true">→</span>
          </NuxtLink>
        </div>
      </div>
    </section>

    <section v-if="buildings.length" id="locations" class="section section--tinted">
      <div class="container">
        <div class="section-heading">
          <p class="eyebrow">Our neighborhoods</p>
          <h2>내 생활과 닮은 동네를 고르세요</h2>
          <p>현재 예약 가능한 지점의 위치와 객실을 확인하세요.</p>
        </div>

        <div class="location-grid">
          <NuxtLink
            v-for="(building, index) in buildings"
            :key="building.slug"
            :to="`/stays/${building.slug}`"
            class="location-card"
          >
            <img
              :src="building.hero"
              :alt="`${building.name} 공용 공간`"
              loading="lazy"
            />
            <span class="location-card__index">0{{ index + 1 }}</span>
            <div class="location-card__content">
              <p>{{ building.district }}</p>
              <h3>{{ building.name.replace("플렉시블 스테이 ", "") }}</h3>
              <span>{{ building.tagline }}</span>
            </div>
          </NuxtLink>
        </div>
      </div>
    </section>

    <section id="how-it-works" class="section section--process">
      <div class="container">
        <div class="section-heading section-heading--center">
          <p class="eyebrow">How it works</p>
          <h2>복잡한 집 구하기를 가볍게</h2>
        </div>

        <ol class="process-list">
          <li>
            <span class="process-list__number">01</span>
            <div class="process-list__icon" aria-hidden="true">⌕</div>
            <h3>조건을 선택하세요</h3>
            <p>지역과 입주 날짜, 인원을 선택해 가능한 공간을 확인합니다.</p>
          </li>
          <li>
            <span class="process-list__number">02</span>
            <div class="process-list__icon" aria-hidden="true">□</div>
            <h3>공간을 비교하세요</h3>
            <p>객실 구조와 공용 공간, 월 비용과 운영 정책을 비교합니다.</p>
          </li>
          <li>
            <span class="process-list__number">03</span>
            <div class="process-list__icon" aria-hidden="true">✓</div>
            <h3>예약 정보를 입력하세요</h3>
            <p>최종 조건을 확인하고 예약자 정보를 입력하면 준비가 끝납니다.</p>
          </li>
        </ol>
      </div>
    </section>

    <section class="home-cta">
      <div class="container home-cta__inner">
        <div>
          <p class="eyebrow eyebrow--light">Ready when you are</p>
          <h2>서울에서의 다음 생활을<br />가볍게 시작해 보세요.</h2>
        </div>
        <NuxtLink to="/stays" class="button button--light">
          내 공간 찾기
          <span aria-hidden="true">→</span>
        </NuxtLink>
      </div>
    </section>
  </div>
</template>
