<script setup lang="ts">
import StayCard from "~/features/consumer/stays/components/StayCard.vue";
import {
  buildings,
  stays,
} from "~/features/consumer/stays/mocks/public-stays.mock";

const route = useRoute();
const buildingSlug = computed(() => String(route.params.buildingSlug));
const building = computed(() =>
  buildings.find((item) => item.slug === buildingSlug.value),
);
const roomTypes = computed(() =>
  stays.filter((stay) => stay.buildingSlug === buildingSlug.value),
);

if (!building.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "공간을 찾을 수 없습니다.",
  });
}

const queryForCards = computed<Record<string, string>>(() =>
  Object.fromEntries(
    Object.entries(route.query)
      .filter(([, value]) => typeof value === "string")
      .map(([key, value]) => [key, String(value)]),
  ),
);

useSeoMeta({
  title: () => `${building.value?.name ?? "공간"} | Flexible Stay`,
  description: () => building.value?.tagline ?? "Flexible Stay 공간 소개",
});
</script>

<template>
  <div v-if="building" class="building-page">
    <section class="building-hero">
      <img :src="building.hero" :alt="`${building.name} 전경`" />
      <div class="building-hero__shade" />
      <div class="container building-hero__content">
        <p>{{ building.district }}</p>
        <h1>{{ building.name }}</h1>
        <span>{{ building.tagline }}</span>
      </div>
    </section>

    <section class="section building-story">
      <div class="container building-story__grid">
        <div>
          <p class="eyebrow">About this place</p>
          <h2>{{ building.tagline }}</h2>
        </div>
        <div class="building-story__body">
          <p>{{ building.story }}</p>
          <ul class="building-story__nearby">
            <li v-for="place in building.nearby" :key="place">
              <span aria-hidden="true">↗</span>
              {{ place }}
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section class="building-gallery" aria-label="공간 사진">
      <div class="container building-gallery__grid">
        <img
          v-for="(image, index) in building.images"
          :key="image"
          :src="image"
          :alt="`${building.name} 공간 사진 ${index + 1}`"
          loading="lazy"
        />
      </div>
    </section>

    <section class="section section--tinted building-amenities">
      <div class="container">
        <div class="section-heading section-heading--split">
          <div>
            <p class="eyebrow">Shared amenities</p>
            <h2>생활에 필요한 것들이<br />준비되어 있어요</h2>
          </div>
          <p>
            개인 공간은 온전히 지키고, 필요한 생활 기능은 이웃과 나눕니다.
            공용부 운영 범위는 지점별로 다를 수 있습니다.
          </p>
        </div>
        <ul class="amenity-grid">
          <li v-for="(amenity, index) in building.amenities" :key="amenity">
            <span>0{{ index + 1 }}</span>
            <strong>{{ amenity }}</strong>
          </li>
        </ul>
      </div>
    </section>

    <section class="section building-rooms">
      <div class="container">
        <div class="section-heading">
          <p class="eyebrow">Rooms</p>
          <h2>나에게 맞는 객실을 선택하세요</h2>
          <p>같은 건물 안에서도 공간의 크기와 구성, 가격이 다릅니다.</p>
        </div>
        <div class="stay-grid">
          <StayCard
            v-for="stay in roomTypes"
            :key="stay.id"
            :stay="stay"
            :query="queryForCards"
          />
        </div>
      </div>
    </section>

    <section class="building-policy">
      <div class="container building-policy__grid">
        <div>
          <p class="eyebrow eyebrow--light">Living together</p>
          <h2>편안한 공동생활을 위한 약속</h2>
        </div>
        <ul>
          <li>
            <strong>입주와 퇴실</strong>
            <span>입주 15:00 이후 · 퇴실 11:00 이전</span>
          </li>
          <li>
            <strong>조용한 시간</strong>
            <span>매일 22:00–08:00에는 서로의 휴식을 존중합니다.</span>
          </li>
          <li>
            <strong>공용 공간</strong>
            <span>사용한 물건과 공간은 다음 사람을 위해 정리합니다.</span>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>
