<script setup lang="ts">
import type { BookingAdapter } from "~/adapters/consumer/booking-adapter";
import {
  createDefaultStayPeriod,
  type StayAdapter,
} from "~/adapters/consumer/stay-adapter";
import type { BookingReceipt } from "~/features/consumer/booking/types";
import StayQuoteBreakdown from "~/features/consumer/stays/components/StayQuoteBreakdown.vue";
import {
  clearBookingIdempotencyKey,
  fingerprintBookingRequest,
  getOrCreateBookingIdempotencyKey,
} from "~/features/consumer/booking/idempotency";
import type { Stay } from "~/features/consumer/stays/types";

definePageMeta({
  layout: "booking",
});

const route = useRoute();
const defaultPeriod = createDefaultStayPeriod();
const { $consumerAdapter } = useNuxtApp() as unknown as {
  $consumerAdapter: BookingAdapter & StayAdapter;
};
const buildingId = computed(() => String(route.params.buildingId));
const roomTypeId = computed(() => String(route.params.roomTypeId));
const stay = ref<Stay | null>(null);
const isLoading = ref(true);
const loadError = ref<string | null>(null);
const submitError = ref<string | null>(null);
let loadSequence = 0;
const bookingReceipt = useState<BookingReceipt | null>(
  "consumer-booking-receipt",
  () => null,
);

const queryValue = (value: unknown, fallback: string) =>
  typeof value === "string" && value.trim() ? value : fallback;

const checkIn = computed(() =>
  queryValue(route.query.checkIn, defaultPeriod.checkIn),
);
const checkOut = computed(() =>
  queryValue(route.query.checkOut, defaultPeriod.checkOut),
);
const guests = computed(() => queryValue(route.query.guests, "1"));

const isSubmitting = ref(false);
const acceptedTerms = ref(false);
const acceptedPrivacy = ref(false);
const marketingConsent = ref(false);
const guest = reactive({
  name: "",
  email: "",
  phone: "",
  nationality: "",
  dateOfBirth: "",
  message: "",
});

const loadStay = async () => {
  const sequence = ++loadSequence;
  isLoading.value = true;
  loadError.value = null;
  submitError.value = null;
  try {
    const matches = await $consumerAdapter.listStays({
      buildingId: buildingId.value,
      roomTypeId: roomTypeId.value,
      checkIn: checkIn.value,
      checkOut: checkOut.value,
      guests: Number(guests.value),
    });
    if (sequence !== loadSequence) return;
    stay.value = matches[0] ?? null;
  } catch (error) {
    if (sequence !== loadSequence) return;
    stay.value = null;
    loadError.value =
      error instanceof Error
        ? error.message
        : "객실 재고와 견적을 불러오지 못했습니다.";
  } finally {
    if (sequence === loadSequence) isLoading.value = false;
  }
};

onMounted(() => void loadStay());
watch(() => route.fullPath, () => void loadStay());

const isBookable = computed(
  () =>
    Boolean(stay.value?.quote && stay.value.ratePlanId) &&
    stay.value?.availability !== "closed",
);

const submitBooking = async () => {
  const selectedStay = stay.value;
  if (
    !selectedStay ||
    !selectedStay.quote ||
    !selectedStay.ratePlanId ||
    !guest.name ||
    !guest.email ||
    !guest.phone ||
    !acceptedTerms.value ||
    !acceptedPrivacy.value
  ) {
    return;
  }

  isSubmitting.value = true;
  submitError.value = null;
  try {
    const request = {
      buildingSlug: selectedStay.buildingSlug,
      roomTypeSlug: selectedStay.roomTypeSlug,
      checkIn: checkIn.value,
      checkOut: checkOut.value,
      guests: Number(guests.value),
      ratePlanId: selectedStay.ratePlanId,
      source: "FLEXIBLE_STAY_MARKETPLACE",
      guest: {
        name: guest.name.trim(),
        email: guest.email.trim().toLowerCase(),
        phone: guest.phone.trim(),
        nationality: guest.nationality.trim() || undefined,
        dateOfBirth: guest.dateOfBirth || undefined,
        message: guest.message.trim(),
      },
    };
    const fingerprint = await fingerprintBookingRequest(request);
    const idempotencyKey = getOrCreateBookingIdempotencyKey(fingerprint);
    const confirmation = await $consumerAdapter.createBooking({
      ...request,
      idempotencyKey,
    });
    bookingReceipt.value = {
      confirmation,
      stay: selectedStay,
      checkIn: checkIn.value,
      checkOut: checkOut.value,
      guests: Number(guests.value),
    };
    await navigateTo({
      path: `/booking/${confirmation.reservationId}/confirmation`,
      query: {
        building: selectedStay.buildingSlug,
        room: selectedStay.roomTypeSlug,
        checkIn: checkIn.value,
        checkOut: checkOut.value,
        guests: guests.value,
      },
    });
    clearBookingIdempotencyKey(fingerprint);
  } catch (error) {
    submitError.value =
      error instanceof Error
        ? error.message
        : "예약 요청을 접수하지 못했습니다. 재고를 다시 확인해 주세요.";
  } finally {
    isSubmitting.value = false;
  }
};

useSeoMeta({
  title: () => `예약 정보 입력 · ${stay.value?.roomTypeName ?? "Flexible Stay"}`,
  description: "선택한 공간의 조건을 확인하고 예약자 정보를 입력합니다.",
  robots: "noindex",
});
</script>

<template>
  <div v-if="isLoading" class="container empty-state" aria-live="polite">
    <span aria-hidden="true">…</span>
    <h1>예약 가능한 재고와 견적을 확인하고 있어요</h1>
    <p>서버에서 선택한 기간의 최신 정보를 불러오는 중입니다.</p>
  </div>

  <div v-else-if="loadError" class="container empty-state" role="alert">
    <span aria-hidden="true">!</span>
    <h1>예약 정보를 불러오지 못했어요</h1>
    <p>{{ loadError }}</p>
    <button class="button button--outline" type="button" @click="loadStay">
      다시 시도
    </button>
  </div>

  <div v-else-if="stay" class="booking-page">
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
        요청을 보내면 서버가 최신 가격을 다시 계산하고 배정 객실을 임시
        HOLD합니다. 운영팀 승인과 결제는 아직 완료되지 않은 상태입니다.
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
            <label class="form-field">
              <span>국적 <small>선택</small></span>
              <input
                v-model.trim="guest.nationality"
                type="text"
                name="nationality"
                autocomplete="country-name"
                placeholder="예: 대한민국"
              />
            </label>
            <label class="form-field">
              <span>생년월일 <small>선택</small></span>
              <input
                v-model="guest.dateOfBirth"
                type="date"
                name="dateOfBirth"
                autocomplete="bday"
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
            버튼을 누르면 실제 예약 요청이 접수되고 객실 재고가 임시 확보됩니다.
            중복 제출이나 가격·재고 변경은 서버에서 다시 검증합니다.
          </p>
          <button
            class="button button--primary button--large"
            type="submit"
            :disabled="isSubmitting || !isBookable"
          >
            {{ isSubmitting ? "요청 접수 중…" : "예약 요청 보내기" }}
          </button>
        </div>
        <p v-if="submitError" class="result-notice" role="alert">
          {{ submitError }}
        </p>
      </form>

      <aside class="booking-summary">
        <p class="booking-summary__demo-note">
          이 화면에서는 아직 재고를 확보하지 않습니다. 요청이 성공한 시점부터
          서버 HOLD가 시작됩니다.
        </p>

        <div class="booking-summary__stay">
          <img :src="stay.image" :alt="`${stay.roomTypeName} 객실`" />
          <div>
            <span>{{ stay.buildingName }}</span>
            <strong>{{ stay.roomTypeName }}</strong>
            <small>
              <template v-if="stay.area !== null">{{ stay.area }}㎡ · </template>
              최대 {{ stay.capacity }}명
            </small>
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

        <StayQuoteBreakdown
          v-if="stay.quote"
          :quote="stay.quote"
          variant="booking-summary"
        />
        <p v-else class="booking-summary__demo-note" role="alert">
          선택한 기간에 예약 가능한 요금제가 없어 요청을 보낼 수 없습니다.
        </p>

        <NuxtLink to="/cancellation-policy" class="text-link">
          취소 및 환불 정책 확인 →
        </NuxtLink>
      </aside>
    </div>
  </div>

  <div v-else class="container empty-state">
    <span aria-hidden="true">⌕</span>
    <h1>선택한 기간에 예약할 수 있는 객실이 없어요</h1>
    <p>재고가 마감됐거나 적용 가능한 요금제가 없습니다.</p>
    <NuxtLink to="/stays" class="button button--outline">공간 다시 찾기</NuxtLink>
  </div>
</template>
