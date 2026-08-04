<script setup lang="ts">
import StayCard from "~/features/consumer/stays/components/StayCard.vue";
import StaySearch from "~/features/consumer/stays/components/StaySearch.vue";
import { stays } from "~/features/consumer/stays/mocks/public-stays.mock";
import type { Stay } from "~/features/consumer/stays/types";

useSeoMeta({
  title: "공간 찾기 | Flexible Stay",
  description: "지역, 기간, 인원에 맞는 Flexible Stay 객실 유형을 비교하세요.",
});

const route = useRoute();
const { $consumerAdapter } = useNuxtApp() as unknown as {
  $consumerAdapter: {
    listStays: (criteria: {
      location?: string;
      checkIn?: string;
      checkOut?: string;
      guests?: number;
      availability?: Stay["availability"] | "all";
    }) => Promise<readonly Stay[]>;
  };
};

const firstQueryValue = (value: unknown, fallback: string) =>
  typeof value === "string" && value.trim() ? value : fallback;

const location = computed(() => firstQueryValue(route.query.location, "서울 전체"));
const guestCount = computed(() =>
  Number(firstQueryValue(route.query.guests, "1")),
);
const activeAvailability = ref<"all" | Stay["availability"]>("all");
const stayResults = ref<Stay[]>(stays);

const queryForCards = computed<Record<string, string>>(() => ({
  location: location.value,
  checkIn: firstQueryValue(route.query.checkIn, "2026-08-03"),
  checkOut: firstQueryValue(route.query.checkOut, "2026-10-03"),
  guests: String(guestCount.value),
}));

const loadStays = async () => {
  try {
    stayResults.value = [
      ...(await $consumerAdapter.listStays({
        location: location.value,
        checkIn: queryForCards.value.checkIn,
        checkOut: queryForCards.value.checkOut,
        guests: guestCount.value,
        availability: activeAvailability.value,
      })),
    ];
  } catch {
    stayResults.value = stays;
  }
};

onMounted(loadStays);
watch(() => route.fullPath, loadStays);
watch(activeAvailability, loadStays);

const matchesLocation = (stay: Stay) => {
  if (location.value === "서울 전체") {
    return true;
  }

  return (
    stay.district.includes(location.value) ||
    stay.buildingName.includes(location.value)
  );
};

const filteredStays = computed(() =>
  stayResults.value.filter((stay) => {
    const matchesGuests = stay.capacity >= guestCount.value;
    const matchesStatus =
      activeAvailability.value === "all" ||
      stay.availability === activeAvailability.value;
    return matchesLocation(stay) && matchesGuests && matchesStatus;
  }),
);
</script>

<template>
  <div class="search-results-page">
    <section class="search-results-hero">
      <div class="container">
        <div class="search-results-hero__heading">
          <div>
            <p class="eyebrow">Find your stay</p>
            <h1>내 생활에 맞는 공간 찾기</h1>
          </div>
          <p>
            검색 결과는 실제 호실이 아닌 객실 유형 기준입니다.<br />
            실제 재고와 최종 금액은 예약 단계에서 다시 확인됩니다.
          </p>
        </div>
        <StaySearch variant="compact" />
      </div>
    </section>

    <section class="section section--results">
      <div class="container">
        <div class="result-toolbar">
          <p>
            <strong>{{ location }}</strong> · {{ guestCount }}명 ·
            <strong>{{ filteredStays.length }}개 공간</strong>
          </p>
          <div class="filter-chips" aria-label="예약 상태 필터">
            <button
              type="button"
              :class="{ active: activeAvailability === 'all' }"
              @click="activeAvailability = 'all'"
            >
              전체
            </button>
            <button
              type="button"
              :class="{ active: activeAvailability === 'available' }"
              @click="activeAvailability = 'available'"
            >
              예약 가능
            </button>
            <button
              type="button"
              :class="{ active: activeAvailability === 'low' }"
              @click="activeAvailability = 'low'"
            >
              마감 임박
            </button>
            <button
              type="button"
              :class="{ active: activeAvailability === 'closed' }"
              @click="activeAvailability = 'closed'"
            >
              마감
            </button>
          </div>
        </div>

        <div v-if="filteredStays.length" class="stay-grid">
          <StayCard
            v-for="stay in filteredStays"
            :key="stay.id"
            :stay="stay"
            :query="queryForCards"
          />
        </div>

        <div v-else class="empty-state">
          <span aria-hidden="true">⌕</span>
          <h2>조건에 맞는 공간이 없어요</h2>
          <p>지역이나 인원, 예약 상태 조건을 조금 넓혀보세요.</p>
          <button
            class="button button--outline"
            type="button"
            @click="activeAvailability = 'all'"
          >
            필터 초기화
          </button>
        </div>

        <aside class="result-notice">
          <strong>알아두세요</strong>
          <p>
            이 화면은 프론트엔드 목업입니다. 표시된 예약 가능 여부와 가격은
            예시이며, 실제 객실을 확보하거나 결제를 처리하지 않습니다.
          </p>
        </aside>
      </div>
    </section>
  </div>
</template>
