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
      <p class="stay-card__eyebrow">{{ stay.district }} · {{ stay.station }}</p>
      <h3>
        <NuxtLink :to="detailRoute">{{ stay.roomTypeName }}</NuxtLink>
      </h3>
      <p class="stay-card__building">{{ stay.buildingName }}</p>
      <p class="stay-card__tagline">{{ stay.tagline }}</p>

      <ul class="stay-card__facts" aria-label="객실 기본 정보">
        <li>최대 {{ stay.capacity }}명</li>
        <li>{{ stay.area }}㎡</li>
        <li>{{ stay.bath }}</li>
      </ul>

      <div class="stay-card__price">
        <div>
          <strong>월 {{ formatWon(stay.price) }}원</strong>
          <span>관리비 포함 견적은 상세에서 확인</span>
        </div>
        <NuxtLink :to="detailRoute" class="stay-card__arrow" aria-label="상세 보기">
          →
        </NuxtLink>
      </div>
    </div>
  </article>
</template>
