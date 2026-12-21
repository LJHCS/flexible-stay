<script setup lang="ts">
import { ref } from "vue";
import { createDefaultStayPeriod } from "~/adapters/consumer/stay-adapter";

type SearchVariant = "hero" | "compact";

const props = withDefaults(
  defineProps<{
    variant?: SearchVariant;
    stays?: readonly { district: string; buildingName: string }[];
  }>(),
  {
    variant: "hero",
  },
);

const route = useRoute();
const locations = computed(() => [...new Set((props.stays ?? []).map(stay =>
  stay.district && stay.district !== "위치 정보 미제공" ? stay.district : stay.buildingName,
))]);
const supportsLocationSearch = computed(() => locations.value.length > 0 || location.value !== "전체 지역");
const defaultPeriod = createDefaultStayPeriod();

const queryValue = (value: unknown, fallback: string) => {
  if (typeof value === "string" && value.trim()) {
    return value;
  }

  return fallback;
};

const location = ref(queryValue(route.query.location, "전체 지역"));
watch(() => route.query.location, value => { location.value = queryValue(value, "전체 지역"); });
const checkIn = ref(queryValue(route.query.checkIn, defaultPeriod.checkIn));
const checkOut = ref(queryValue(route.query.checkOut, defaultPeriod.checkOut));
const guests = ref(queryValue(route.query.guests, "1"));

const minimumCheckOut = computed(() => {
  const date = new Date(`${checkIn.value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return defaultPeriod.checkOut;
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
});

const submitSearch = async () => {
  await navigateTo({
    path: "/stays",
    query: {
      location: location.value === "전체 지역" ? undefined : location.value,
      checkIn: checkIn.value,
      checkOut: checkOut.value,
      guests: guests.value,
    },
  });
};
</script>

<template>
  <form
    class="stay-search"
    :class="`stay-search--${props.variant}`"
    aria-label="공간 검색"
    @submit.prevent="submitSearch"
  >
    <label class="stay-search__field stay-search__field--location">
      <span>지역</span>
      <select
        v-model="location"
        name="location"
        aria-label="지역 선택"
        :disabled="!supportsLocationSearch"
      >
        <option>전체 지역</option>
        <option v-if="location !== '전체 지역' && !locations.includes(location)">{{ location }}</option>
        <option v-for="place in locations" :key="place">{{ place }}</option>
      </select>
    </label>

    <label class="stay-search__field">
      <span>입주일</span>
      <input
        v-model="checkIn"
        name="checkIn"
        type="date"
        :min="defaultPeriod.checkIn"
        required
      />
    </label>

    <label class="stay-search__field">
      <span>퇴실일</span>
      <input
        v-model="checkOut"
        name="checkOut"
        type="date"
        :min="minimumCheckOut"
        required
      />
    </label>

    <label class="stay-search__field stay-search__field--guests">
      <span>인원</span>
      <select v-model="guests" name="guests" aria-label="인원 선택">
        <option value="1">1명</option>
        <option value="2">2명</option>
      </select>
    </label>

    <button class="stay-search__submit button button--primary" type="submit">
      <span aria-hidden="true">⌕</span>
      검색
    </button>
  </form>
</template>
