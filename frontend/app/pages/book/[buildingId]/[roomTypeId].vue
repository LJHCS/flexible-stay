<script setup lang="ts">
import type { BookingAdapter } from "~/adapters/consumer/booking-adapter";
import type { StayAdapter } from "~/adapters/consumer/stay-adapter";
import type { Stay } from "~/features/consumer/stays/types";
import { formatWon } from "~/utils/format-currency";

definePageMeta({
  layout: "booking",
});

const route = useRoute();
const { $consumerAdapter } = useNuxtApp() as unknown as {
  $consumerAdapter: BookingAdapter & StayAdapter;
};
const buildingId = computed(() => String(route.params.buildingId));
const roomTypeId = computed(() => String(route.params.roomTypeId));
const stay = ref<Stay | null>(null);

if (false && !stay.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "예약할 객실 유형을 찾을 수 없습니다.",
  });
}

if (false && stay.value?.availability === "closed") {
  throw createError({
    statusCode: 409,
    statusMessage: "선택한 날짜에는 예약할 수 없는 객실입니다.",
  });
}

const queryValue = (value: unknown, fallback: string) =>
  typeof value === "string" && value.trim() ? value : fallback;

const checkIn = computed(() => queryValue(route.query.checkIn, "2026-08-03"));
const checkOut = computed(() => queryValue(route.query.checkOut, "2026-10-03"));
const guests = computed(() => queryValue(route.query.guests, "1"));

const remainingSeconds = ref(15 * 60);
const isSubmitting = ref(false);
const acceptedTerms = ref(false);
const acceptedPrivacy = ref(false);
const marketingConsent = ref(false);
const guest = reactive({
  name: "",
  email: "",
  phone: "",
  message: "",
});

const loadStay = async () => {
  const matches = await $consumerAdapter.listStays({
    buildingId: buildingId.value,
    roomTypeId: roomTypeId.value,
    checkIn: checkIn.value,
    checkOut: checkOut.value,
    guests: Number(guests.value),
  });
  stay.value = matches[0] ?? null;
};

let timer: ReturnType<typeof setInterval> | undefined;

onMounted(() => {
  void loadStay();
  timer = setInterval(() => {
    if (remainingSeconds.value > 0) {
      remainingSeconds.value -= 1;
    }
  }, 1000);
});

onBeforeUnmount(() => {
  if (timer) {
    clearInterval(timer);
  }
});

const timerLabel = computed(() => {
  const minutes = Math.floor(remainingSeconds.value / 60);
  const seconds = remainingSeconds.value % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
});

const submitBooking = async () => {
  if (
    !stay.value ||
    !guest.name ||
    !guest.email ||
    !guest.phone ||
    !acceptedTerms.value ||
    !acceptedPrivacy.value
  ) {
    return;
  }

  isSubmitting.value = true;

  const confirmation = await $consumerAdapter.createBooking({
    buildingSlug: stay.value.buildingSlug,
    roomTypeSlug: stay.value.roomTypeSlug,
    checkIn: checkIn.value,
    checkOut: checkOut.value,
    guests: Number(guests.value),
    guest,
  });
  await navigateTo({
    path: `/booking/${confirmation.publicToken}/confirmation`,
    query: {
      building: stay.value.buildingSlug,
      room: stay.value.roomTypeSlug,
      checkIn: checkIn.value,
      checkOut: checkOut.value,
      guests: guests.value,
    },
  });
};

useSeoMeta({
  title: () => `예약 정보 입력 · ${stay.value?.roomTypeName ?? "Flexible Stay"}`,
  description: "선택한 공간의 조건을 확인하고 예약자 정보를 입력합니다.",
  robots: "noindex",
});
</script>

<template>
  <div v-if="stay" class="booking-page">
    <div class="container booking-page__heading">
      <NuxtLink
        :to="{
          path: `/stays/${stay.buildingSlug}/rooms/${stay.roomTypeSlug}`,
          query: { checkIn, checkOut, guests },
        }"
        class="booking-page__back"
      >
        ← 객실 상세로 돌아가기
      </NuxtLink>
      <p class="eyebrow">Booking details</p>
      <h1>예약 정보를 확인해 주세요</h1>
      <p>
        아직 실제 예약이나 결제가 진행되지는 않습니다. 아래 내용은 프론트엔드
        흐름을 확인하기 위한 예시입니다.
      </p>
    </div>

    <div class="container booking-page__layout">
      <form class="booking-form" @submit.prevent="submitBooking">
        <section class="booking-form__section">
          <div class="booking-form__section-heading">
            <span>01</span>
            <div>
              <h2>예약자 정보</h2>
              <p>입주 안내를 받을 분의 정보를 입력해 주세요.</p>
            </div>
          </div>

          <div class="form-grid">
            <label class="form-field">
              <span>이름 <em>필수</em></span>
              <input
                v-model.trim="guest.name"
                type="text"
                name="name"
                autocomplete="name"
                placeholder="홍길동"
                required
              />
            </label>
            <label class="form-field">
              <span>휴대폰 번호 <em>필수</em></span>
              <input
                v-model.trim="guest.phone"
                type="tel"
                name="phone"
                autocomplete="tel"
                placeholder="010-1234-5678"
                required
              />
            </label>
            <label class="form-field form-field--wide">
              <span>이메일 <em>필수</em></span>
              <input
                v-model.trim="guest.email"
                type="email"
                name="email"
                autocomplete="email"
                placeholder="stay@example.com"
                required
              />
            </label>
            <label class="form-field form-field--wide">
              <span>전달할 내용 <small>선택</small></span>
              <textarea
                v-model.trim="guest.message"
                name="message"
                rows="4"
                placeholder="입주와 관련해 미리 알려주실 내용이 있다면 남겨주세요."
              />
            </label>
          </div>
        </section>

        <section class="booking-form__section">
          <div class="booking-form__section-heading">
            <span>02</span>
            <div>
              <h2>약관 동의</h2>
              <p>예약 진행에 필요한 항목을 확인해 주세요.</p>
            </div>
          </div>

          <div class="consent-list">
            <label>
              <input v-model="acceptedTerms" type="checkbox" required />
              <span>[필수] Flexible Stay 이용약관에 동의합니다.</span>
              <NuxtLink to="/terms" target="_blank">보기</NuxtLink>
            </label>
            <label>
              <input v-model="acceptedPrivacy" type="checkbox" required />
              <span>[필수] 개인정보 수집 및 이용에 동의합니다.</span>
              <NuxtLink to="/privacy" target="_blank">보기</NuxtLink>
            </label>
            <label>
              <input v-model="marketingConsent" type="checkbox" />
              <span>[선택] 새로운 공간과 혜택 소식을 받아봅니다.</span>
            </label>
          </div>
        </section>

        <div class="booking-form__submit">
          <p>
            버튼을 누르면 실제 결제 없이 화면용 예약 확인 단계로 이동합니다.
          </p>
          <button
            class="button button--primary button--large"
            type="submit"
            :disabled="isSubmitting || remainingSeconds === 0"
          >
            {{ isSubmitting ? "확인 중…" : "예약 내용 확인하기" }}
          </button>
        </div>
      </form>

      <aside class="booking-summary">
        <div class="booking-summary__timer">
          <span>화면 유지 시간</span>
          <strong>{{ timerLabel }}</strong>
        </div>
        <p class="booking-summary__demo-note">
          실제 재고를 점유하는 타이머가 아닌 UI 데모입니다.
        </p>

        <div class="booking-summary__stay">
          <img :src="stay.image" :alt="`${stay.roomTypeName} 객실`" />
          <div>
            <span>{{ stay.buildingName }}</span>
            <strong>{{ stay.roomTypeName }}</strong>
            <small>{{ stay.area }}㎡ · 최대 {{ stay.capacity }}명</small>
          </div>
        </div>

        <dl class="booking-summary__conditions">
          <div>
            <dt>입주일</dt>
            <dd>{{ checkIn }}</dd>
          </div>
          <div>
            <dt>퇴실일</dt>
            <dd>{{ checkOut }}</dd>
          </div>
          <div>
            <dt>인원</dt>
            <dd>{{ guests }}명</dd>
          </div>
        </dl>

        <dl class="booking-summary__price">
          <div>
            <dt>월 이용료 × 2개월</dt>
            <dd>{{ formatWon(stay.price * 2) }}원</dd>
          </div>
          <div>
            <dt>관리·서비스 비용</dt>
            <dd>{{ formatWon(stay.totalPrice - stay.price * 2) }}원</dd>
          </div>
          <div class="booking-summary__total">
            <dt>예상 총액</dt>
            <dd>{{ formatWon(stay.totalPrice) }}원</dd>
          </div>
        </dl>

        <NuxtLink to="/cancellation-policy" class="text-link">
          취소 및 환불 정책 확인 →
        </NuxtLink>
      </aside>
    </div>
  </div>
</template>
