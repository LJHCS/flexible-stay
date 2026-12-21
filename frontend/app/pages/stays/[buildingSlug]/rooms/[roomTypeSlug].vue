<script setup lang="ts">
import type { StayAdapter } from "~/adapters/consumer/stay-adapter";
import { createDefaultStayPeriod } from "~/adapters/consumer/stay-adapter";
import StayQuoteBreakdown from "~/features/consumer/stays/components/StayQuoteBreakdown.vue";
import type { Building, Stay } from "~/features/consumer/stays/types";
import { formatWon } from "~/utils/format-currency";

const route = useRoute();
const isApiDataMode = String(useRuntimeConfig().public.dataMode ?? "mock") === "api";
const defaultPeriod = createDefaultStayPeriod();
const { $consumerAdapter } = useNuxtApp() as unknown as {
  $consumerAdapter: StayAdapter;
};
const buildingSlug = computed(() => String(route.params.buildingSlug));
const roomTypeSlug = computed(() => String(route.params.roomTypeSlug));
const stay = ref<Stay | null>(null);
const building = ref<Building | null>(null);
const isLoading = ref(true);
const loadError = ref<string | null>(null);
let loadSequence = 0;

const queryValue = (value: unknown, fallback: string) =>
  typeof value === "string" && value.trim() ? value : fallback;

const bookingQuery = computed(() => ({
  checkIn: queryValue(route.query.checkIn, defaultPeriod.checkIn),
  checkOut: queryValue(route.query.checkOut, defaultPeriod.checkOut),
  guests: queryValue(route.query.guests, "1"),
}));

const loadStay = async () => {
  const sequence = ++loadSequence;
  isLoading.value = true;
  loadError.value = null;
  try {
    const matches = await $consumerAdapter.listStays({
      buildingId: buildingSlug.value,
      roomTypeId: roomTypeSlug.value,
      checkIn: bookingQuery.value.checkIn,
      checkOut: bookingQuery.value.checkOut,
      guests: Number(bookingQuery.value.guests),
    });
    if (sequence !== loadSequence) return;
    stay.value = matches[0] ?? null;
    building.value = stay.value
      ? {
          slug: stay.value.buildingSlug,
          name: stay.value.buildingName,
          district: stay.value.district,
          tagline: stay.value.tagline,
          story: stay.value.tagline,
          hero: stay.value.image,
          images: stay.value.gallery,
          nearby: [],
          amenities: [],
        }
      : null;
  } catch (error) {
    if (sequence !== loadSequence) return;
    stay.value = null;
    building.value = null;
    loadError.value =
      error instanceof Error
        ? error.message
        : "객실과 견적을 불러오지 못했습니다.";
  } finally {
    if (sequence === loadSequence) isLoading.value = false;
  }
};

onMounted(loadStay);
watch(() => route.fullPath, loadStay);

const bookingRoute = computed(() => ({
  path: `/book/${stay.value?.buildingSlug}/${stay.value?.roomTypeSlug}`,
  query: bookingQuery.value,
}));

const availabilityLabel = computed(() => {
  if (stay.value?.unavailableReason === "quote_unavailable") {
    return "선택한 기간에 예약 가능한 요금이 없어요";
  }
  if (stay.value?.availability === "closed") return "선택한 날짜 예약 마감";
  if (stay.value?.availability === "low") return "남은 객실이 많지 않아요";
  return "선택한 날짜 예약 가능";
});

const isBookable = computed(
  () =>
    Boolean(stay.value?.quote && stay.value.ratePlanId) &&
    stay.value?.availability !== "closed",
);

useSeoMeta({
  title: () =>
    `${stay.value?.roomTypeName ?? "객실"} · ${stay.value?.buildingName ?? ""}`,
  description: () => stay.value?.tagline ?? "Flexible Stay 객실 상세",
});
</script>

<template>
  <div v-if="isLoading" class="container empty-state" aria-live="polite">
    <span aria-hidden="true">…</span>
    <h1>객실과 기간 견적을 불러오고 있어요</h1>
    <p>선택한 날짜의 실제 재고를 확인하는 중입니다.</p>
  </div>

  <div v-else-if="loadError" class="container empty-state" role="alert">
    <span aria-hidden="true">!</span>
    <h1>객실을 불러오지 못했어요</h1>
    <p>{{ loadError }}</p>
    <button class="button button--outline" type="button" @click="loadStay">
      다시 시도
    </button>
  </div>

  <div v-else-if="stay && building" class="room-detail-page">
    <div class="container room-breadcrumb">
      <NuxtLink :to="`/stays/${building.slug}`">{{ building.name }}</NuxtLink>
      <span aria-hidden="true">/</span>
      <span>{{ stay.roomTypeName }}</span>
    </div>

    <section v-if="!isApiDataMode" class="room-gallery" aria-label="객실 사진">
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
            <p class="eyebrow">
              {{ building.district }}<template v-if="stay.station"> · {{ stay.station }}</template>
            </p>
            <h1>{{ stay.roomTypeName }}</h1>
            <p>{{ stay.tagline }}</p>
            <ul aria-label="객실 기본 정보">
              <li>최대 {{ stay.capacity }}명</li>
              <li v-if="stay.area !== null">{{ stay.area }}㎡</li>
              <li v-if="stay.bath">{{ stay.bath }}</li>
            </ul>
          </header>

          <template v-if="!isApiDataMode">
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
          </template>

          <section v-else class="room-content-section room-policy-summary">
            <h2>입주·퇴실 안내</h2>
            <p v-if="stay.checkInTime || stay.checkOutTime">
              입주 {{ stay.checkInTime || "별도 문의" }} · 퇴실 {{ stay.checkOutTime || "별도 문의" }}
            </p>
            <p>예약 요청 후 운영자가 승인하면 예약이 확정됩니다.</p>
            <div class="room-policy-summary__items">
              <div>
                <strong>선택 숙박 기간</strong>
                <span>{{ stay.quote?.nights ?? "-" }}박</span>
              </div>
              <div>
                <strong>전 기간 가용 객실</strong>
                <span>{{ stay.availableRoomCount }}실</span>
              </div>
              <div>
                <strong>상세 정책</strong>
                <span>예약 확정 전 운영팀 안내를 확인해 주세요.</span>
              </div>
            </div>
          </section>
        </div>

        <aside class="quote-card">
          <div class="quote-card__status" :class="`is-${stay.availability}`">
            <span />
            {{ availabilityLabel }}
          </div>
          <div class="quote-card__price">
            <strong v-if="stay.quote">
              {{ formatWon(stay.quote.accommodationTotalAmount) }}원
            </strong>
            <strong v-else>견적 없음</strong>
            <span v-if="stay.quote">{{ stay.quote.nights }}박 기간 이용금액</span>
            <span v-else>다른 날짜를 검색해 주세요</span>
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
          <StayQuoteBreakdown v-if="stay.quote" :quote="stay.quote" />
          <NuxtLink
            v-if="isBookable"
            :to="bookingRoute"
            class="button button--primary button--block"
          >
            예약 정보 입력하기
          </NuxtLink>
          <button v-else class="button button--disabled button--block" disabled>
            현재 예약할 수 없어요
          </button>
          <p>
            아직 결제되지 않습니다. 예약 요청을 보내면 서버가 가격을 다시 계산하고
            배정 객실을 임시 HOLD합니다. 보증금 반환 조건은 계약 전에 안내됩니다.
          </p>
        </aside>
      </div>
    </section>

    <div v-if="isBookable && stay.quote" class="mobile-booking-bar">
      <div>
        <strong>{{ stay.quote.nights }}박 {{ formatWon(stay.quote.accommodationTotalAmount) }}원</strong>
        <span>{{ availabilityLabel }}</span>
      </div>
      <NuxtLink :to="bookingRoute" class="button button--primary">
        예약하기
      </NuxtLink>
    </div>
  </div>

  <div v-else class="container empty-state">
    <span aria-hidden="true">⌕</span>
    <h1>선택한 기간에 예약 가능한 객실이 없어요</h1>
    <p>검색 조건을 바꿔 다른 입주일과 퇴실일을 확인해 주세요.</p>
    <NuxtLink to="/stays" class="button button--outline">공간 다시 찾기</NuxtLink>
  </div>
</template>
