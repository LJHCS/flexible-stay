<script setup lang="ts">
import {
  createDefaultStayPeriod,
  type StayAdapter,
} from "~/adapters/consumer/stay-adapter";
import StayCard from "~/features/consumer/stays/components/StayCard.vue";
import type { Building, Stay } from "~/features/consumer/stays/types";

const route = useRoute();
const isApiDataMode = String(useRuntimeConfig().public.dataMode ?? "mock") === "api";
const { $consumerAdapter } = useNuxtApp() as unknown as {
  $consumerAdapter: StayAdapter;
};
const defaultPeriod = createDefaultStayPeriod();
const buildingSlug = computed(() => String(route.params.buildingSlug));
const building = ref<Building | null>(null);
const roomTypes = ref<Stay[]>([]);
const isLoading = ref(true);
const loadError = ref<string | null>(null);
let loadSequence = 0;

const queryValue = (value: unknown, fallback: string) =>
  typeof value === "string" && value.trim() ? value : fallback;

const queryForCards = computed<Record<string, string>>(() => ({
  checkIn: queryValue(route.query.checkIn, defaultPeriod.checkIn),
  checkOut: queryValue(route.query.checkOut, defaultPeriod.checkOut),
  guests: queryValue(route.query.guests, "1"),
}));

const buildingFromStay = (stay: Stay): Building => ({
  slug: stay.buildingSlug,
  name: stay.buildingName,
  district: stay.district,
  tagline: stay.tagline,
  story: stay.tagline,
  hero: stay.image,
  images: stay.gallery,
  nearby: [],
  amenities: stay.features,
});

const loadBuilding = async () => {
  const sequence = ++loadSequence;
  isLoading.value = true;
  loadError.value = null;
  try {
    const [stays, buildingDetail] = await Promise.all([
      $consumerAdapter.listStays({
        buildingId: buildingSlug.value,
        checkIn: queryForCards.value.checkIn,
        checkOut: queryForCards.value.checkOut,
        guests: Number(queryForCards.value.guests),
      }),
      $consumerAdapter.getBuilding(buildingSlug.value),
    ]);
    if (sequence !== loadSequence) return;
    roomTypes.value = [...stays];
    building.value = buildingDetail ?? (stays[0] ? buildingFromStay(stays[0]) : null);
  } catch (error) {
    if (sequence !== loadSequence) return;
    building.value = null;
    roomTypes.value = [];
    loadError.value =
      error instanceof Error
        ? error.message
        : "공간과 객실 견적을 불러오지 못했습니다.";
  } finally {
    if (sequence === loadSequence) isLoading.value = false;
  }
};

onMounted(() => void loadBuilding());
watch(() => route.fullPath, () => void loadBuilding());

const pageTitle = computed(
  () => `${building.value?.name ?? "공간"} | Flexible Stay`,
);

useSeoMeta({
  title: pageTitle,
  description: () => building.value?.tagline ?? "Flexible Stay 공간 소개",
});
</script>

<template>
  <div v-if="isLoading" class="container empty-state" aria-live="polite">
    <span aria-hidden="true">…</span>
    <h1>공간과 객실 견적을 불러오고 있어요</h1>
    <p>선택한 날짜의 객실 재고를 확인하는 중입니다.</p>
  </div>

  <div v-else-if="loadError" class="container empty-state" role="alert">
    <span aria-hidden="true">!</span>
    <h1>공간을 불러오지 못했어요</h1>
    <p>{{ loadError }}</p>
    <button class="button button--outline" type="button" @click="loadBuilding">
      다시 시도
    </button>
  </div>

  <div v-else-if="building" class="building-page">
    <section class="building-hero">
      <img :src="building.hero" :alt="isApiDataMode ? '기본 이미지' : `${building.name} 전경`" />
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

    <section v-if="!isApiDataMode" class="building-gallery" aria-label="공간 사진">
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

    <section v-if="building.amenities.length" class="section section--tinted building-amenities">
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
        <div v-if="roomTypes.length" class="stay-grid">
          <StayCard
            v-for="stay in roomTypes"
            :key="stay.id"
            :stay="stay"
            :query="queryForCards"
          />
        </div>
        <div v-else class="empty-state">
          <span aria-hidden="true">⌕</span>
          <h3>선택한 기간에 예약 가능한 객실이 없어요</h3>
          <p>입주일, 퇴실일 또는 인원 조건을 바꿔 다시 검색해 주세요.</p>
          <NuxtLink to="/stays" class="button button--outline">
            검색 조건 바꾸기
          </NuxtLink>
        </div>
      </div>
    </section>

    <section v-if="!isApiDataMode" class="building-policy">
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
    <section v-else class="section section--tinted">
      <div class="container section-heading">
        <p class="eyebrow">API information</p>
        <h2>위치·편의시설·운영 정책 정보는 아직 제공되지 않습니다</h2>
        <p>현재 화면은 공개 API의 건물명, 객실 타입, 기간별 재고와 서버 견적만 표시합니다.</p>
      </div>
    </section>
  </div>

  <div v-else class="container empty-state">
    <span aria-hidden="true">⌕</span>
    <h1>공간을 찾을 수 없어요</h1>
    <p>공간이 없거나 현재 공개된 객실 유형이 없습니다.</p>
    <NuxtLink to="/stays" class="button button--outline">공간 다시 찾기</NuxtLink>
  </div>
</template>
