<script setup lang="ts">
import type { StayAdapter } from "~/adapters/consumer/stay-adapter";
import type { Building, Stay } from "~/features/consumer/stays/types";
import { formatWon } from "~/utils/format-currency";

const route = useRoute();
const { $consumerAdapter } = useNuxtApp() as unknown as {
  $consumerAdapter: StayAdapter;
};
const buildingSlug = computed(() => String(route.params.buildingSlug));
const roomTypeSlug = computed(() => String(route.params.roomTypeSlug));
const stay = ref<Stay | null>(null);
const building = ref<Building | null>(null);

if (false && (!stay.value || !building.value)) {
  throw createError({
    statusCode: 404,
    statusMessage: "객실 유형을 찾을 수 없습니다.",
  });
}

const queryValue = (value: unknown, fallback: string) =>
  typeof value === "string" && value.trim() ? value : fallback;

const bookingQuery = computed(() => ({
  checkIn: queryValue(route.query.checkIn, "2026-08-03"),
  checkOut: queryValue(route.query.checkOut, "2026-10-03"),
  guests: queryValue(route.query.guests, "1"),
}));

const loadStay = async () => {
  const matches = await $consumerAdapter.listStays({
    buildingId: buildingSlug.value,
    roomTypeId: roomTypeSlug.value,
    checkIn: bookingQuery.value.checkIn,
    checkOut: bookingQuery.value.checkOut,
    guests: Number(bookingQuery.value.guests),
  });
  stay.value = matches[0] ?? null;
  building.value =
    (await $consumerAdapter.getBuilding(buildingSlug.value)) ??
    (stay.value
      ? {
          slug: stay.value.buildingSlug,
          name: stay.value.buildingName,
          district: stay.value.district,
          tagline: stay.value.tagline,
          story: stay.value.tagline,
          hero: stay.value.image,
          images: stay.value.gallery,
          nearby: [],
          amenities: stay.value.features,
        }
      : null);
};

onMounted(loadStay);
watch(() => route.fullPath, loadStay);

const bookingRoute = computed(() => ({
  path: `/book/${stay.value?.buildingSlug}/${stay.value?.roomTypeSlug}`,
  query: bookingQuery.value,
}));

const availabilityLabel = computed(() => {
  if (stay.value?.availability === "closed") return "선택한 날짜 예약 마감";
  if (stay.value?.availability === "low") return "남은 객실이 많지 않아요";
  return "선택한 날짜 예약 가능";
});

useSeoMeta({
  title: () =>
    `${stay.value?.roomTypeName ?? "객실"} · ${stay.value?.buildingName ?? ""}`,
  description: () => stay.value?.tagline ?? "Flexible Stay 객실 상세",
});
</script>

<template>
  <div v-if="stay && building" class="room-detail-page">
    <div class="container room-breadcrumb">
      <NuxtLink :to="`/stays/${building.slug}`">{{ building.name }}</NuxtLink>
      <span aria-hidden="true">/</span>
      <span>{{ stay.roomTypeName }}</span>
    </div>

    <section class="room-gallery" aria-label="객실 사진">
      <div class="container room-gallery__grid">
        <img
          v-for="(image, index) in stay.gallery"
          :key="image"
          :class="{ 'room-gallery__image--main': index === 0 }"
          :src="image"
          :alt="`${stay.roomTypeName} 사진 ${index + 1}`"
        />
      </div>
    </section>

    <section class="section room-detail">
      <div class="container room-detail__layout">
        <div class="room-detail__content">
          <header class="room-title">
            <p class="eyebrow">{{ building.district }} · {{ stay.station }}</p>
            <h1>{{ stay.roomTypeName }}</h1>
            <p>{{ stay.tagline }}</p>
            <ul aria-label="객실 기본 정보">
              <li>최대 {{ stay.capacity }}명</li>
              <li>{{ stay.area }}㎡</li>
              <li>{{ stay.bath }}</li>
            </ul>
          </header>

          <section class="room-content-section">
            <p class="eyebrow">Private space</p>
            <h2>내 리듬에 집중하는 개인 공간</h2>
            <p>
              잠들고, 일하고, 쉬는 일상의 기본이 한 공간 안에서 자연스럽게
              이어지도록 구성했습니다. 사진 속 소품은 실제 제공 품목과 다를 수
              있습니다.
            </p>
            <ul class="feature-list">
              <li v-for="feature in stay.features" :key="feature">
                <span aria-hidden="true">✓</span>
                {{ feature }}
              </li>
            </ul>
          </section>

          <section class="room-content-section">
            <p class="eyebrow">Shared space</p>
            <h2>필요할 때 자연스럽게 연결되는 공간</h2>
            <p>
              {{ building.name }}의 공용 공간은 생활의 번거로움을 줄이고,
              원할 때 이웃과 느슨하게 연결될 수 있도록 운영됩니다.
            </p>
            <ul class="feature-list feature-list--muted">
              <li v-for="amenity in building.amenities" :key="amenity">
                {{ amenity }}
              </li>
            </ul>
          </section>

          <section class="room-content-section room-policy-summary">
            <p class="eyebrow">Policies</p>
            <h2>예약 전에 확인해 주세요</h2>
            <div class="room-policy-summary__items">
              <div>
                <strong>최소 계약 기간</strong>
                <span>30박부터 예약할 수 있습니다.</span>
              </div>
              <div>
                <strong>입주 안내</strong>
                <span>입주 전 본인 확인과 이용 안내가 진행됩니다.</span>
              </div>
              <div>
                <strong>취소 및 환불</strong>
                <span>입주일까지 남은 기간에 따라 환불 기준이 달라집니다.</span>
              </div>
            </div>
            <NuxtLink to="/cancellation-policy" class="text-link">
              취소 및 환불 정책 전체 보기 →
            </NuxtLink>
          </section>
        </div>

        <aside class="quote-card">
          <div class="quote-card__status" :class="`is-${stay.availability}`">
            <span />
            {{ availabilityLabel }}
          </div>
          <div class="quote-card__price">
            <strong>월 {{ formatWon(stay.price) }}원</strong>
            <span>2개월 예시 견적</span>
          </div>
          <dl class="quote-card__conditions">
            <div>
              <dt>입주일</dt>
              <dd>{{ bookingQuery.checkIn }}</dd>
            </div>
            <div>
              <dt>퇴실일</dt>
              <dd>{{ bookingQuery.checkOut }}</dd>
            </div>
            <div>
              <dt>인원</dt>
              <dd>{{ bookingQuery.guests }}명</dd>
            </div>
          </dl>
          <dl class="quote-card__breakdown">
            <div>
              <dt>월 이용료 × 2개월</dt>
              <dd>{{ formatWon(stay.price * 2) }}원</dd>
            </div>
            <div>
              <dt>관리·서비스 비용</dt>
              <dd>{{ formatWon(stay.totalPrice - stay.price * 2) }}원</dd>
            </div>
            <div class="quote-card__total">
              <dt>예상 총액</dt>
              <dd>{{ formatWon(stay.totalPrice) }}원</dd>
            </div>
          </dl>
          <NuxtLink
            v-if="stay.availability !== 'closed'"
            :to="bookingRoute"
            class="button button--primary button--block"
          >
            예약 정보 입력하기
          </NuxtLink>
          <button v-else class="button button--disabled button--block" disabled>
            현재 예약할 수 없어요
          </button>
          <p>
            아직 결제되지 않습니다. 최종 가격과 실제 재고는 향후 서버 연결 후
            예약 직전에 검증됩니다.
          </p>
        </aside>
      </div>
    </section>

    <div v-if="stay.availability !== 'closed'" class="mobile-booking-bar">
      <div>
        <strong>월 {{ formatWon(stay.price) }}원</strong>
        <span>{{ availabilityLabel }}</span>
      </div>
      <NuxtLink :to="bookingRoute" class="button button--primary">
        예약하기
      </NuxtLink>
    </div>
  </div>
</template>
