<script setup lang="ts">
import { computed } from "vue";
import { formatWon } from "~/utils/format-currency";
import type { Stay } from "../types";

const props = withDefaults(
  defineProps<{
    stay: Stay;
    query?: Record<string, string>;
  }>(),
  {
    query: () => ({}),
  },
);

const availabilityLabel = computed(() => {
  if (props.stay.unavailableReason === "quote_unavailable") {
    return "예약 가능 요금 없음";
  }
  const labels: Record<Stay["availability"], string> = {
    available: "예약 가능",
    low: "마감 임박",
    closed: "예약 마감",
  };

  return labels[props.stay.availability];
});

const detailRoute = computed(() => ({
  path: `/stays/${props.stay.buildingSlug}/rooms/${props.stay.roomTypeSlug}`,
  query: props.query,
}));
</script>

<template>
  <article class="stay-card">
    <NuxtLink :to="detailRoute" class="stay-card__image-link" tabindex="-1">
      <img
        class="stay-card__image"
        :src="stay.image"
        :alt="`${stay.buildingName} ${stay.roomTypeName} 객실`"
        loading="lazy"
      />
      <span
        class="stay-card__availability"
        :class="`stay-card__availability--${stay.availability}`"
      >
        {{ availabilityLabel }}
      </span>
    </NuxtLink>

    <div class="stay-card__content">
      <p class="stay-card__eyebrow">
        {{ stay.district }}<template v-if="stay.station"> · {{ stay.station }}</template>
      </p>
      <h3>
        <NuxtLink :to="detailRoute">{{ stay.roomTypeName }}</NuxtLink>
      </h3>
      <p class="stay-card__building">{{ stay.buildingName }}</p>
      <p class="stay-card__tagline">{{ stay.tagline }}</p>

      <ul class="stay-card__facts" aria-label="객실 기본 정보">
        <li>최대 {{ stay.capacity }}명</li>
        <li v-if="stay.area !== null">{{ stay.area }}㎡</li>
        <li v-if="stay.bath">{{ stay.bath }}</li>
      </ul>

      <div class="stay-card__price">
        <div v-if="stay.quote">
          <strong>
            {{ stay.quote.nights }}박
            {{ formatWon(stay.quote.accommodationTotalAmount) }}원
          </strong>
          <span>
            보증금 {{ formatWon(stay.quote.depositAmount) }}원 별도 · 기간 견적
          </span>
        </div>
        <div v-else>
          <strong>선택 기간 견적 없음</strong>
          <span>다른 날짜를 검색해 주세요</span>
        </div>
        <NuxtLink :to="detailRoute" class="stay-card__arrow" aria-label="상세 보기">
          →
        </NuxtLink>
      </div>
    </div>
  </article>
</template>
