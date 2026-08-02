<script setup lang="ts">
import { ref } from "vue";

type SearchVariant = "hero" | "compact";

const props = withDefaults(
  defineProps<{
    variant?: SearchVariant;
  }>(),
  {
    variant: "hero",
  },
);

const route = useRoute();

const queryValue = (value: unknown, fallback: string) => {
  if (typeof value === "string" && value.trim()) {
    return value;
  }

  return fallback;
};

const location = ref(queryValue(route.query.location, "서울 전체"));
const checkIn = ref(queryValue(route.query.checkIn, "2026-08-03"));
const checkOut = ref(queryValue(route.query.checkOut, "2026-10-03"));
const guests = ref(queryValue(route.query.guests, "1"));

const submitSearch = async () => {
  await navigateTo({
    path: "/stays",
    query: {
      location: location.value,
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
      <select v-model="location" name="location" aria-label="지역 선택">
        <option>서울 전체</option>
        <option>성수</option>
        <option>연남</option>
        <option>신림</option>
      </select>
    </label>

    <label class="stay-search__field">
      <span>입주일</span>
      <input v-model="checkIn" name="checkIn" type="date" required />
    </label>

    <label class="stay-search__field">
      <span>퇴실일</span>
      <input
        v-model="checkOut"
        name="checkOut"
        type="date"
        :min="checkIn"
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
