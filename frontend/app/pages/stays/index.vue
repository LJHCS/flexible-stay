<script setup lang="ts">
import StayCard from "~/features/consumer/stays/components/StayCard.vue";
import StaySearch from "~/features/consumer/stays/components/StaySearch.vue";
import { createDefaultStayPeriod } from "~/adapters/consumer/stay-adapter";
import type { Stay } from "~/features/consumer/stays/types";

useSeoMeta({
  title: "공간 찾기 | Flexible Stay",
  description: "지역, 기간, 인원에 맞는 Flexible Stay 객실 유형을 비교하세요.",
});

const route = useRoute();
const dataMode = String(useRuntimeConfig().public.dataMode ?? "mock");
const supportsLocationSearch = dataMode !== "api";
const defaultPeriod = createDefaultStayPeriod();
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

const location = computed(() =>
  supportsLocationSearch
    ? firstQueryValue(route.query.location, "서울 전체")
    : "서울 전체",
);
const guestCount = computed(() =>
  Number(firstQueryValue(route.query.guests, "1")),
);
const activeAvailability = ref<"all" | Stay["availability"]>("all");
const stayResults = ref<Stay[]>([]);
const isLoading = ref(true);
const loadError = ref<string | null>(null);
let loadSequence = 0;

const queryForCards = computed<Record<string, string>>(() => ({
  location: location.value,
  checkIn: firstQueryValue(route.query.checkIn, defaultPeriod.checkIn),
  checkOut: firstQueryValue(route.query.checkOut, defaultPeriod.checkOut),
  guests: String(guestCount.value),
}));

const loadStays = async () => {
  const sequence = ++loadSequence;
  isLoading.value = true;
  loadError.value = null;
  try {
    const loaded = await $consumerAdapter.listStays({
        location: location.value,
        checkIn: queryForCards.value.checkIn,
        checkOut: queryForCards.value.checkOut,
        guests: guestCount.value,
        availability: activeAvailability.value,
      });
    if (sequence !== loadSequence) return;
    stayResults.value = [...loaded];
  } catch (error) {
    if (sequence !== loadSequence) return;
    stayResults.value = [];
    loadError.value =
      error instanceof Error
        ? error.message
        : "공간과 견적을 불러오지 못했습니다.";
  } finally {
    if (sequence === loadSequence) isLoading.value = false;
  }
};

onMounted(loadStays);
watch(() => route.fullPath, loadStays);
watch(activeAvailability, loadStays);

const matchesLocation = (stay: Stay) => {
  if (!supportsLocationSearch) return true;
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

        <div v-if="isLoading" class="empty-state" aria-live="polite">
          <span aria-hidden="true">…</span>
          <h2>선택한 기간의 공간을 확인하고 있어요</h2>
          <p>객실 재고와 서버 견적을 함께 불러오는 중입니다.</p>
        </div>

        <div v-else-if="loadError" class="empty-state" role="alert">
          <span aria-hidden="true">!</span>
          <h2>공간을 불러오지 못했어요</h2>
          <p>{{ loadError }}</p>
          <button class="button button--outline" type="button" @click="loadStays">
            다시 시도
          </button>
        </div>

        <div v-else-if="filteredStays.length" class="stay-grid">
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
            표시 금액은 선택한 입주일과 퇴실일 전체 기간의 서버 견적입니다.
            보증금은 기간 이용금액과 구분해 표시되며, 예약 요청 시 재고와 가격을
            서버에서 다시 검증합니다.
          </p>
        </aside>
      </div>
    </section>
  </div>
</template>
