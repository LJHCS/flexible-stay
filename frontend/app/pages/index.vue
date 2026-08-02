<script setup lang="ts">
import StayCard from "~/features/consumer/stays/components/StayCard.vue";
import StaySearch from "~/features/consumer/stays/components/StaySearch.vue";
import {
  buildings,
  heroImage,
  stays,
} from "~/features/consumer/stays/mocks/public-stays.mock";

useSeoMeta({
  title: "Flexible Stay | 한 달부터 시작하는 코리빙",
  description:
    "서울의 성수, 연남, 신림에서 한 달부터 머물 수 있는 코리빙 공간을 찾아보세요.",
});

const recommendedStays = stays.filter((stay) => stay.availability !== "closed").slice(0, 3);
</script>

<template>
  <div class="home-page">
    <section class="home-hero">
      <img
        class="home-hero__image"
        :src="heroImage"
        alt="햇살이 드는 Flexible Stay의 거실"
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
        <StaySearch />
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

        <div class="stay-grid stay-grid--featured">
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

    <section id="locations" class="section section--tinted">
      <div class="container">
        <div class="section-heading">
          <p class="eyebrow">Our neighborhoods</p>
          <h2>내 생활과 닮은 동네를 고르세요</h2>
          <p>일과 취향, 이동 방식에 따라 세 가지 서울 생활을 준비했습니다.</p>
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
